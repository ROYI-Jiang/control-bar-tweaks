// mods/control-bar-tweaks/src/sideTabs.mjs
// The side panel's bottom tabs (host cover / source / controls / queue / account,
// the source-dependent ones such as the local folder, and every tab another mod
// registered through `playerPanelTabs`). The host API has no way to list those
// tabs, so this half reads the host's own button attributes
// (`data-ponder-panel-tab-button`) inside the side panel's tab group and keeps a
// catalogue of what it has seen, the same way foreign.mjs does for
// `progress.trailing` buttons.
//
// Everything degrades quietly: if a host ever renames the attribute the scan
// simply finds nothing and no error reaches the player.

import { parseCatalogue, mergeCatalogue } from './foreign.mjs?v=2.5.15';

export const SIDE_PANEL_SELECTOR = '[data-testid="unified-panel-surface"]';
export const SIDE_TAB_GROUP = `${SIDE_PANEL_SELECTOR} [role="group"]`;
export const SIDE_TAB_SELECTOR = `${SIDE_TAB_GROUP} [data-ponder-panel-tab-button]`;

/** The built-in tabs that are always there, with ids the host gives them. */
export const BUILTIN_TAB_IDS = ['cover', 'controls', 'queue', 'account'];

/** `folium:<mod>:<local>` tabs belong to a mod; built-in tabs have plain ids. */
export const ownerOfTab = (key) => {
    if (typeof key !== 'string' || !key.startsWith('folium:')) return '';
    const rest = key.slice('folium:'.length);
    const cut = rest.indexOf(':');
    return cut > 0 ? rest.slice(0, cut) : '';
};

const attribute = (element, name) => {
    if (!element || typeof element.getAttribute !== 'function') return '';
    return String(element.getAttribute(name) ?? '').trim();
};

/** One tab button as the manager understands it, or null when it has no id. */
export const readTab = (element) => {
    const key = attribute(element, 'data-ponder-panel-tab-button');
    if (!key || key.length > 160) return null;
    let label = '';
    if (!BUILTIN_TAB_IDS.includes(key)) {
        const text = String(element.textContent ?? '').trim();
        label = (text || attribute(element, 'aria-label') || attribute(element, 'title')).slice(0, 120);
    }
    return { key, owner: ownerOfTab(key), label };
};

/** Every tab button currently mounted in the side panel's tab group. */
export const scanTabs = (root) => {
    if (!root || typeof root.querySelectorAll !== 'function') return [];
    const out = [];
    for (const element of root.querySelectorAll(SIDE_TAB_SELECTOR)) {
        const tab = readTab(element);
        if (tab && !out.some((entry) => entry.key === tab.key)) out.push(tab);
    }
    return out;
};

/**
 * Watches the side panel's tab bar, keeps the catalogue up to date and tells
 * the settings panel when it changed. `access` is a getter: the settings handle
 * only exists after the section is registered.
 */
export const createSideTabsManager = ({ folium, access }) => {
    let catalogue = [];
    let timer = null;
    let started = false;
    const listeners = new Set();
    const offEvents = [];

    const values = () => access()?.get?.() ?? {};
    const notify = () => {
        for (const listener of [...listeners]) {
            try {
                listener();
            } catch (error) {
                folium.log.warn(`control-bar-tweaks: side-tab catalogue listener failed (${String(error?.message ?? error)})`);
            }
        }
    };
    const persist = () => {
        try {
            access()?.set?.({ sideTabCatalog: JSON.stringify(catalogue) });
        } catch (error) {
            folium.log.warn(`control-bar-tweaks: could not save the side-tab catalogue (${String(error?.message ?? error)})`);
        }
    };

    /** One look at the side panel: merge what is mounted into the catalogue. */
    const scanNow = () => {
        if (!started) return;
        const found = scanTabs(typeof document === 'undefined' ? null : document);
        const merged = mergeCatalogue(catalogue, found);
        // The host sorts its tabs (order, then id) and the source tab appears
        // and disappears with the song, so the DOM order is the truth for the
        // default order; keep the catalogue in the order the tabs are rendered.
        const domKeys = found.map((tab) => tab.key);
        const ordered = [];
        for (const key of domKeys) {
            const entry = merged.catalogue.find((candidate) => candidate.key === key);
            if (entry) ordered.push(entry);
        }
        for (const entry of merged.catalogue) if (!domKeys.includes(entry.key)) ordered.push(entry);
        const previousKeys = catalogue.map((entry) => entry.key).join('|');
        const nextKeys = ordered.map((entry) => entry.key).join('|');
        if (merged.changed || previousKeys !== nextKeys) {
            catalogue = ordered;
            persist();
            notify();
        }
    };

    const start = () => {
        if (started) return;
        started = true;
        catalogue = parseCatalogue(values().sideTabCatalog);
        scanNow();
        timer = folium.every(1500, scanNow);
        for (const type of ['app.viewChanged', 'playback.songChanged', 'playback.stateChanged', 'theme.changed']) {
            offEvents.push(folium.events.on(type, scanNow));
        }
    };

    const stop = () => {
        if (!started) return;
        started = false;
        timer?.();
        timer = null;
        offEvents.splice(0).forEach((off) => off());
    };

    return {
        start,
        stop,
        scanNow,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        catalogue: () => catalogue,
    };
};
