// mods/control-bar-tweaks/src/foreign.mjs
// The second half of the mod: the buttons *other* mods put on
// `progress.trailing`. The mod API has no way to list or remove another mod's
// entries, so this half reads the host's documented container attributes
// (`data-folium-*`, the ones ponder anchors use) and hides an entry with a
// stylesheet of its own.
//
// Everything here degrades quietly: if a host ever renames the attributes the
// scan simply finds nothing, and no error reaches the player.

import { L } from './text.mjs?v=2.5.15';
import { FADE_BODY, createFadeHider } from './motion.mjs?v=2.5.15';

// The slot the host draws the buttons in, and the container kind the host puts
// around every single entry.
export const TRAILING_SLOT = '[data-folium-slot="progress.trailing"]';
export const BUTTON_KIND = '[data-folium-kind="progress-button"]';
export const ENTRY_SELECTOR = `${TRAILING_SLOT} ${BUTTON_KIND}`;

const MAX_ENTRIES = 64;
const MAX_KEY_LENGTH = 160;

/** What the settings hold: the catalogue is opaque JSON, hidden is a JSON list. */
export const EMPTY_CATALOGUE = '[]';
export const EMPTY_HIDDEN = '[]';

/** Parses a JSON string array, ignoring anything that is not a short string. */
export const parseStringArray = (text) => {
    let value;
    try {
        value = JSON.parse(String(text ?? '[]'));
    } catch {
        return [];
    }
    if (!Array.isArray(value)) return [];
    const out = [];
    for (const item of value) {
        if (typeof item !== 'string') continue;
        const key = item.trim();
        if (!key || key.length > MAX_KEY_LENGTH || out.includes(key)) continue;
        out.push(key);
    }
    return out;
};

/**
 * Parses the stored catalogue. Older values may be plain entry ids, so both
 * `"mod:id"` strings and `{ key, owner, label }` objects are accepted.
 */
export const parseCatalogue = (text) => {
    let value;
    try {
        value = JSON.parse(String(text ?? '[]'));
    } catch {
        return [];
    }
    if (!Array.isArray(value)) return [];
    const out = [];
    const seen = new Set();
    for (const item of value) {
        const entry = typeof item === 'string' ? { key: item } : item;
        if (!entry || typeof entry !== 'object') continue;
        const key = typeof entry.key === 'string' ? entry.key.trim() : '';
        if (!key || key.length > MAX_KEY_LENGTH || seen.has(key)) continue;
        seen.add(key);
        out.push({
            key,
            owner: typeof entry.owner === 'string' ? entry.owner.slice(0, 80) : '',
            label: typeof entry.label === 'string' ? entry.label.slice(0, 120) : '',
        });
    }
    return out.slice(0, MAX_ENTRIES);
};

const textAttribute = (element, name) => {
    if (!element || typeof element.getAttribute !== 'function') return '';
    return String(element.getAttribute(name) ?? '').trim();
};

/**
 * The first usable label a mod left on its own button. Most mods set `title`
 * or `aria-label` on the inner <button>, which lives in the entry's (open)
 * ShadowRoot; a few set it on the container instead.
 */
const readLabel = (element) => {
    const shadow = element.shadowRoot;
    if (shadow && typeof shadow.querySelector === 'function') {
        const titled = shadow.querySelector('[title]');
        const fromTitle = textAttribute(titled, 'title');
        if (fromTitle) return fromTitle.slice(0, 120);
        const labelled = shadow.querySelector('[aria-label]');
        const fromLabel = textAttribute(labelled, 'aria-label');
        if (fromLabel) return fromLabel.slice(0, 120);
    }
    return textAttribute(element, 'title').slice(0, 120) || textAttribute(element, 'aria-label').slice(0, 120);
};

/** One host entry as the manager understands it, or null for our own entries. */
export const readEntry = (element, selfId) => {
    const owner = textAttribute(element, 'data-folium-owner');
    if (!owner || owner === selfId) return null;
    const entry = textAttribute(element, 'data-folium-entry') || owner;
    if (!entry || entry.length > MAX_KEY_LENGTH) return null;
    return { key: entry, owner, entry, label: readLabel(element) };
};

/** Every foreign entry currently mounted on a progress.trailing slot. */
export const scanEntries = (root, selfId) => {
    if (!root || typeof root.querySelectorAll !== 'function') return [];
    const out = [];
    for (const element of root.querySelectorAll(ENTRY_SELECTOR)) {
        const entry = readEntry(element, selfId);
        if (entry) out.push(entry);
    }
    return out;
};

/**
 * Adds what the scan found to the stored catalogue. Entries stay after their
 * button goes away (a disabled mod still gets a switch), and later scans fill
 * in a label that was missing before.
 */
export const mergeCatalogue = (current, found) => {
    const byKey = new Map(current.map((entry) => [entry.key, entry]));
    let changed = false;
    for (const entry of found) {
        if (!entry || typeof entry.key !== 'string' || !entry.key) continue;
        if (entry.key.length > MAX_KEY_LENGTH) continue;
        const existing = byKey.get(entry.key);
        if (!existing) {
            if (byKey.size >= MAX_ENTRIES) continue;
            byKey.set(entry.key, { key: entry.key, owner: entry.owner || '', label: entry.label || '' });
            changed = true;
        } else if (!existing.label && entry.label) {
            byKey.set(entry.key, { ...existing, label: entry.label });
            changed = true;
        } else if (!existing.owner && entry.owner) {
            byKey.set(entry.key, { ...existing, owner: entry.owner });
            changed = true;
        }
    }
    const catalogue = [...byKey.values()].slice(0, MAX_ENTRIES);
    return { catalogue, changed: changed || catalogue.length !== current.length };
};

const cssString = (value) => `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** The stylesheet that hides every entry in `keys`; empty when nothing is hidden. */
export const hiddenCss = (keys) => {
    const unique = [];
    for (const key of keys) {
        if (typeof key !== 'string') continue;
        const trimmed = key.trim();
        if (!trimmed || trimmed.length > MAX_KEY_LENGTH || unique.includes(trimmed)) continue;
        unique.push(trimmed);
    }
    return unique
        .map((key) => `[data-folium-kind="progress-button"][data-folium-entry=${cssString(key)}] { display: none !important; }`)
        .join('\n');
};

/**
 * Watches the bar, keeps the catalogue up to date and reapplies the hiding
 * stylesheet. `access` is a getter: the settings handle only exists after the
 * section is registered.
 */
export const createForeignManager = ({ folium, access, selfId = folium.modId }) => {
    let catalogue = [];
    let present = new Set();
    // Entries seen mounted at least once this session. The panel marks a row
    // from this, not from present: the host unmounts hideWhenCollapsed rows
    // whenever the capsule collapses, which is not the same as a mod going away.
    const seen = new Set();
    let timer = null;
    let started = false;
    const listeners = new Set();
    const offEvents = [];

    const values = () => access()?.get?.() ?? {};
    const hiddenKeys = () => parseStringArray(values().foreignHidden);
    const notify = () => {
        for (const listener of [...listeners]) {
            try {
                listener();
            } catch (error) {
                folium.log.warn(`control-bar-tweaks: catalogue listener failed (${String(error?.message ?? error)})`);
            }
        }
    };

    const persist = () => {
        try {
            access()?.set?.({ foreignCatalog: JSON.stringify(catalogue) });
        } catch (error) {
            folium.log.warn(`control-bar-tweaks: could not save the button catalogue (${String(error?.message ?? error)})`);
        }
    };

    /** Replaces the hiding stylesheet with the one the settings ask for. */
    const hider = createFadeHider({
        folium,
        id: 'hide',
        buildCss: (settled, leaving) => [
            settled.length > 0 ? hiddenCss(settled) : '',
            ...leaving.map((key) => `[data-folium-kind="progress-button"][data-folium-entry=${cssString(key)}] { ${FADE_BODY} }`),
        ].filter(Boolean).join('\n'),
    });
    let firstSync = true;
    const syncStyles = () => {
        // Restored settings must not flash for a frame; only later changes fade.
        hider.apply(hiddenKeys(), { immediate: firstSync });
        firstSync = false;
    };

    /** One look at the bar: refresh presence, merge new entries, tell the panel. */
    const scanNow = () => {
        if (!started) return;
        const found = scanEntries(typeof document === 'undefined' ? null : document, selfId);
        present = new Set(found.map((entry) => entry.key));
        for (const entry of found) seen.add(entry.key);
        const merged = mergeCatalogue(catalogue, found);
        if (merged.changed) {
            catalogue = merged.catalogue;
            persist();
        }
        notify();
    };

    const start = () => {
        if (started) return;
        started = true;
        catalogue = parseCatalogue(values().foreignCatalog);
        syncStyles();
        scanNow();
        timer = folium.every(1500, scanNow);
        for (const type of ['app.viewChanged', 'playback.songChanged', 'playback.stateChanged']) {
            offEvents.push(folium.events.on(type, scanNow));
        }
    };

    const stop = () => {
        if (!started) return;
        started = false;
        timer?.();
        timer = null;
        offEvents.splice(0).forEach((off) => off());
        hider.dispose();
    };

    return {
        start,
        stop,
        scanNow,
        syncStyles,
        hiddenKeys,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        catalogue: () => catalogue,
        present: () => present,
        seen: () => seen,
    };
};

/** Text shown next to the foreign list while it is empty. */
export const EMPTY_FOREIGN_HINT = L(
    '还没有发现其它模组放在进度条尾部的按钮。播放一首歌，等进度条出现后再回来看看。',
    'No buttons from other mods yet. Play a song, then come back once the progress bar has appeared.',
);
