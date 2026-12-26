// mods/control-bar-tweaks/src/hostSlots.mjs
// The two customizable buttons the host itself puts on the right of the bar
// (repeat + lyrics timeline by default). They live in `[data-ponder-slots]` as
// direct <button data-ponder-slot="…"> children; `data-ponder-slot` is the
// *action*, which the user can change, so the panel labels rows by action and
// hiding matches both the position and the action:
//
//   - the position rule keeps working while the action is still unknown;
//   - the action rule is the robust half: it matches the button wherever the
//     host nests it, and it survives the host restructuring the grid.
//
// The host only renders those buttons in the expanded capsule. The action each
// slot holds is therefore remembered in the settings, so the panel can label
// the rows (and hide by action) while the capsule is collapsed.
//
// Nothing here removes a button: the stylesheet hides it, and the host keeps
// working as if it were there (its shortcuts and state stay).

import { KEY } from './schema.mjs?v=2.5.15';
import { FADE_BODY, createFadeHider } from './motion.mjs?v=2.5.15';

export const SLOTS_CONTAINER = '[data-ponder-slots]';
export const SLOT_BUTTON_SELECTOR = `${SLOTS_CONTAINER} > button[data-ponder-slot]`;

const ACTION_KEYS = [KEY.slotPrimaryAction, KEY.slotSecondaryAction];

const cssString = (value) => `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** The two slot buttons in host order: [{ index: 0, action }, { index: 1, action }]. */
export const scanHostSlots = (root) => {
    if (!root || typeof root.querySelectorAll !== 'function') return [];
    const buttons = Array.from(root.querySelectorAll(SLOT_BUTTON_SELECTOR)).slice(0, 2);
    return buttons.map((button, index) => ({ index, action: String(button.getAttribute('data-ponder-slot') || '') }));
};

/** The selectors that reach one slot: by position, and by the action it shows. */
export const slotSelectors = (index, action = '') => {
    const selectors = [`${SLOTS_CONTAINER} > button:nth-of-type(${index + 1})`];
    if (typeof action === 'string' && action.length > 0) {
        selectors.push(`${SLOTS_CONTAINER} [data-ponder-slot=${cssString(action)}]`);
    }
    return selectors;
};

/** One hide rule for the slot at `index`; `mode` is 'hide' or 'leaving'. */
export const buildSlotRule = ({ index, action = '', mode = 'hide' }) => {
    const body = mode === 'leaving' ? FADE_BODY : 'display: none !important;';
    return `${slotSelectors(index, action).join(', ')} { ${body} }`;
};

/** The stylesheet for the two hide switches (position rules; actions optional). */
export const buildSlotCss = ({ primary = false, secondary = false, primaryAction = '', secondaryAction = '' } = {}) => [
    primary ? buildSlotRule({ index: 0, action: primaryAction }) : '',
    secondary ? buildSlotRule({ index: 1, action: secondaryAction }) : '',
].filter(Boolean).join('\n');

/**
 * Applies the two hide switches, watches which action sits in each slot and
 * remembers it, so the settings rows can say "循环模式" instead of
 * "当前布局没有这个槽位".
 */
export const createHostSlots = ({ folium, access }) => {
    let live = [];
    const listeners = new Set();
    let timer = null;
    const events = [];
    let started = false;
    let firstSync = true;

    const storedAction = (index) => {
        const value = access()?.get?.()?.[ACTION_KEYS[index]];
        return typeof value === 'string' ? value : '';
    };

    const notify = () => {
        for (const listener of [...listeners]) {
            try {
                listener();
            } catch (error) {
                folium.log.warn(`control-bar-tweaks: slot listener failed (${String(error?.message ?? error)})`);
            }
        }
    };

    const hider = createFadeHider({
        folium,
        id: 'slots',
        buildCss: (settled, leaving) => {
            const actions = [storedAction(0), storedAction(1)];
            // Two slots holding the same action: match by position only, or the
            // rule for one would hide both.
            const actionFor = (index) => (actions[index] === actions[1 - index] ? '' : actions[index]);
            const rules = [];
            for (const key of settled) rules.push(buildSlotRule({ index: Number(key), action: actionFor(Number(key)), mode: 'hide' }));
            for (const key of leaving) rules.push(buildSlotRule({ index: Number(key), action: actionFor(Number(key)), mode: 'leaving' }));
            return rules.join('\n');
        },
    });

    const hiddenIndexes = () => {
        const values = access()?.get?.() ?? {};
        const indexes = [];
        if (values[KEY.slotPrimaryVisible] === false) indexes.push(0);
        if (values[KEY.slotSecondaryVisible] === false) indexes.push(1);
        return indexes;
    };

    /** Writes the hide stylesheet; used on every settings change. */
    const sync = () => {
        hider.apply(hiddenIndexes(), { immediate: firstSync });
        firstSync = false;
    };

    const scan = () => {
        const found = scanHostSlots(typeof document === 'undefined' ? null : document);
        live = found;
        // Remember what the host shows now; only write when it actually changed.
        const patch = {};
        found.forEach((entry, index) => {
            if (entry.action && entry.action !== storedAction(index)) patch[ACTION_KEYS[index]] = entry.action;
        });
        if (Object.keys(patch).length > 0) {
            try {
                access()?.set?.(patch);
                // The rule matched by action is now stale; rebuild it.
                firstSync = false;
                hider.apply(hiddenIndexes());
            } catch (error) {
                folium.log.warn(`control-bar-tweaks: could not remember the slot actions (${String(error?.message ?? error)})`);
            }
        }
        notify();
    };

    const start = () => {
        if (started) return;
        started = true;
        sync();
        scan();
        timer = folium.every(1500, scan);
        for (const type of ['app.viewChanged', 'playback.songChanged', 'playback.stateChanged']) {
            events.push(folium.events.on(type, scan));
        }
    };

    const stop = () => {
        if (!started) return;
        started = false;
        timer?.();
        timer = null;
        events.splice(0).forEach((off) => off());
        hider.dispose();
    };

    return {
        start,
        stop,
        sync,
        scanNow: scan,
        /** The action of each slot: what is on the bar now, else what was last seen. */
        actions: () => [0, 1].map((index) => ({ index, action: live[index]?.action || storedAction(index) })),
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
};
