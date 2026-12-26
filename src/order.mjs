// mods/control-bar-tweaks/src/order.mjs
// Button order on the right end of the bar, for every entry that lives there —
// ours and the ones other mods register. Their registration order is not
// writable, but the slot is a flex row, so a stylesheet `order` per entry
// rearranges them without touching any mod's registration.
//
// The order list is stored as a JSON array of entry keys (`mod-id:local-id`,
// the same value as the container's `data-folium-entry`). While the list is
// empty the mod writes no order CSS at all and the host's own order stands;
// the first move in the settings panel materialises the list.

import { OWN_BUTTONS } from './buttons.mjs?v=2.5.15';
import { KEY } from './schema.mjs?v=2.5.15';

export const TRAILING_SLOT = '[data-folium-slot="progress.trailing"]';
export const ORDER_SELECTOR = `${TRAILING_SLOT} > [data-folium-entry]`;

const cssString = (value) => `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** The entry keys this mod itself puts on the bar. */
export const ownEntryKeys = (modId) => OWN_BUTTONS.map((def) => `${modId}:${def.id}`);

const unique = (values) => {
    const out = [];
    for (const value of values) if (typeof value === 'string' && value && !out.includes(value)) out.push(value);
    return out;
};

/** The stored keys that still name a known entry, in stored order. */
export const readStoredOrder = (raw, known) => {
    let parsed;
    try {
        parsed = JSON.parse(String(raw ?? '[]'));
    } catch {
        return [];
    }
    if (!Array.isArray(parsed)) return [];
    return unique(parsed).filter((key) => known.includes(key));
};

/** The entry keys mounted right now, in DOM order (empty when the bar is collapsed). */
export const scanTrailingOrder = (root) => {
    if (!root || typeof root.querySelectorAll !== 'function') return [];
    return Array.from(root.querySelectorAll(ORDER_SELECTOR))
        .map((element) => element.getAttribute('data-folium-entry'))
        .filter((key) => typeof key === 'string' && key.length > 0);
};

/**
 * The order the panel shows: the stored one when there is one, otherwise the
 * current DOM order (falling back to catalogue-then-ours when the bar is not
 * mounted). Known entries missing from either source are appended.
 */
export const resolveOrder = ({ values = {}, catalogue = [], modId, root = null }) => {
    // Catalogue first, ours last: that is the order the host's registrations
    // produce in practice (samples use 400–520, this mod uses 600–650), so the
    // fallback list matches the bar even before any DOM order is read.
    const known = unique([...catalogue.map((entry) => entry?.key), ...ownEntryKeys(modId)]);
    const stored = readStoredOrder(values[KEY.order], known);
    const mounted = stored.length > 0 ? [] : unique(scanTrailingOrder(root)).filter((key) => known.includes(key));
    const base = stored.length > 0 ? stored : mounted;
    return [...base, ...known.filter((key) => !base.includes(key))];
};

/**
 * Reorders one shown key from `fromIndex` to `toIndex` while keeping every
 * switched-off key in its existing slot in `list`. Returns `null` when nothing
 * moved or the indices are invalid.
 */
export const reorderVisible = (list, shownKeys, fromIndex, toIndex) => {
    if (!Array.isArray(list) || !Array.isArray(shownKeys)) return null;
    if (
        !Number.isInteger(fromIndex) ||
        !Number.isInteger(toIndex) ||
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= shownKeys.length ||
        toIndex >= shownKeys.length
    ) {
        return null;
    }
    const reorderedShown = [...shownKeys];
    const [moved] = reorderedShown.splice(fromIndex, 1);
    reorderedShown.splice(toIndex, 0, moved);

    const shownSet = new Set(shownKeys);
    let cursor = 0;
    return list.map((key) => (shownSet.has(key) ? reorderedShown[cursor++] : key));
};

/**
 * The stylesheet for one order. `enabled` is false while the stored list is
 * empty, so an untouched install keeps the host's registration order.
 */
export const buildOrderCss = (keys, enabled) => {
    if (!enabled || !Array.isArray(keys) || keys.length === 0) return '';
    const rules = [`${TRAILING_SLOT} > [data-folium-entry] { order: 1000; }`];
    keys.forEach((key, index) => {
        if (typeof key !== 'string' || !key) return;
        rules.push(`${TRAILING_SLOT} > [data-folium-entry=${cssString(key)}] { order: ${index}; }`);
    });
    return rules.join('\n');
};

/** Registers the order stylesheet, re-registering only when its text changes. */
export const createOrder = ({ folium, access, catalogue, modId }) => {
    let style = null;
    let seq = 0;
    let applied = null;

    const sync = () => {
        const values = access().get();
        const known = unique([...catalogue().map((entry) => entry?.key), ...ownEntryKeys(modId)]);
        const stored = readStoredOrder(values[KEY.order], known);
        const keys = [...stored, ...known.filter((key) => !stored.includes(key))];
        const css = buildOrderCss(keys, stored.length > 0);
        if (css === applied) return;
        applied = css;
        style?.unregister();
        style = null;
        if (!css) return;
        seq += 1;
        style = folium.registries.styles.register({ id: `order-${seq}`, css });
    };

    const dispose = () => {
        style?.unregister();
        style = null;
        applied = null;
    };

    return { sync, dispose };
};
