// mods/control-bar-tweaks/client.mjs
// Folium entry point. One settings section, five pieces:
//
//   - `src/buttons.mjs` registers this mod's own `progress.trailing` buttons
//     through the public registry, one per switch;
//   - `src/foreign.mjs` watches the same slot for buttons other mods put there
//     and hides the ones switched off with a `styles` entry;
//   - `src/stretch.mjs` writes `--folium-player-bar-extra` from the width of
//     the managed button list, so the capsule grows by what the buttons take;
//   - `src/hostSlots.mjs` hides either of the host's two customizable control
//     buttons (`[data-ponder-slots]`), by position;
//   - `src/look.mjs` restyles the time labels and the capsule background.
//
// All wiring lives here: the section owns the values, the sets are rebuilt from
// them on every change, and the disposer hands the host back everything it
// registered.
//
// The trailing-button count is computed here, from `OWN_BUTTONS` and the
// manager's catalogue, instead of asking the modules for it. The host keys the
// ES module cache by URL and only versions the client entry (not its imports),
// so after a mod update a submodule can still be the previous build; this file
// must not depend on anything a previous build did not export.

import { L } from './src/text.mjs?v=2.5.15';
import { OWN_BUTTONS, createOwnButtons } from './src/buttons.mjs?v=2.5.15';
import { KEY, createSettingsSchema } from './src/schema.mjs?v=2.5.15';
import { createForeignManager, parseStringArray } from './src/foreign.mjs?v=2.5.15';
import { createSettingsPanel } from './src/panel.mjs?v=2.5.15';
import { createStretch } from './src/stretch.mjs?v=2.5.15';
import { createHostSlots } from './src/hostSlots.mjs?v=2.5.15';
import { createLook } from './src/look.mjs?v=2.5.15';
import { createOrder } from './src/order.mjs?v=2.5.15';
import { createPalettePosition } from './src/palette.mjs?v=2.5.15';
import { createSideTabsManager } from './src/sideTabs.mjs?v=2.5.15';
import { createQuickRows } from './src/quickRows.mjs?v=2.5.15';
import { HIDE_MS } from './src/motion.mjs?v=2.5.15';

export default function activate(folium) {
    // UI-only mod: the export window has no bar to put buttons on.
    if (folium.env.context !== 'main') return undefined;

    if (typeof folium.registries?.progressButtons?.register !== 'function') {
        folium.log.error('control-bar-tweaks needs a host with folium.registries.progressButtons (Folium 2)');
        return undefined;
    }

    // The settings handle only exists once the section is registered, while the
    // panel and the watchers are created before it. They take a getter instead.
    let access = null;
    const manager = createForeignManager({ folium, access: () => access });
    const slots = createHostSlots({ folium, access: () => access });
    const sideTabs = createSideTabsManager({ folium, access: () => access });
    const quickRows = createQuickRows({ folium, access: () => access });

    const settingsPanel = createSettingsPanel({ folium, manager, slots, sideTabs, access: () => access });
    const section = folium.registries.settingsSections.register({
        id: 'controls',
        label: L('播放页设置', 'Playback settings'),
        description: L('', ''),
        settings: createSettingsSchema(),
        settingsPanel,
    });

    access = section.settings;
    if (!access) {
        folium.log.error('control-bar-tweaks needs a host that exposes settingsSections handles with .settings (Folium 2)');
        return undefined;
    }

    // The same panel is also a player-panel tab, so the bar's 本模组设置 button
    // can open these settings without going through Settings → Mods. The tab's
    // mount context has no `settings`; the panel falls back to this handle.
    // The tab only exists while the setting is on, and the settings button is
    // hidden in the same breath (see buttons.mjs).
    let tab = null;
    const syncTab = () => {
        const want = access.get()[KEY.playerPanelSettings] !== false;
        if (want && tab === null) {
            tab = folium.registries.playerPanelTabs?.register?.({
                id: 'settings',
                label: L('播放页设置', 'Playback settings'),
                mount: settingsPanel,
            }) ?? null;
        } else if (!want && tab !== null) {
            tab.unregister?.();
            tab = null;
        }
    };

    /**
     * How many trailing buttons the width should cover.
     *
     * This counts the *managed list* — our switches plus the catalogue entries
     * that are not hidden — and not the buttons mounted right now. The host
     * unmounts every trailing entry while the capsule is collapsed, so a
     * presence-based count would drop on collapse and the width would jump
     * after the next scan. The host sizes the collapsed capsule from the same
     * single variable on purpose (`60% of outer + 40% of extra`), so one static
     * value keeps both states compensated.
     */
    const countTrailing = () => {
        const values = access.get();
        const hidden = new Set(parseStringArray(values[KEY.hidden]));
        let count = OWN_BUTTONS.filter((def) => values[def.setting] !== false).length;
        for (const entry of manager.catalogue()) if (!hidden.has(entry.key)) count += 1;
        return count;
    };

    const own = createOwnButtons({ folium, access: () => access });
    const stretch = createStretch({ folium, access: () => access, count: countTrailing });
    // The theme background colour for "主题色跟随全局主题": read through the
    // public theme helper (Theme Park backgroundColor), and follow theme.changed below.
    const themeAccent = () => {
        try {
            const theme = folium.theme?.getCurrent?.();
            return theme?.backgroundColor ?? '';
        } catch {
            return '';
        }
    };
    const themeDaylight = () => {
        try {
            return folium.theme?.getCurrent?.()?.isDaylight === true;
        } catch {
            return false;
        }
    };
    const look = createLook({ folium, access: () => access, themeAccent, themeDaylight });
    const order = createOrder({ folium, access: () => access, catalogue: () => manager.catalogue(), modId: folium.modId });
    const palette = createPalettePosition({ folium, access: () => access });
    let lastCount = null;
    let shrinkTimer = null;
    // A button that is fading out still occupies its slot: wait for the fade
    // before the width compensation narrows the bar, or the two would tear.
    const applyStretch = () => {
        const count = countTrailing();
        const stretchOff = access.get()[KEY.stretchBar] === false;
        if (lastCount !== null && count < lastCount && !stretchOff) {
            if (shrinkTimer !== null) clearTimeout(shrinkTimer);
            shrinkTimer = setTimeout(() => {
                shrinkTimer = null;
                stretch.sync();
            }, HIDE_MS);
            lastCount = count;
            return;
        }
        if (shrinkTimer !== null) {
            if (count <= lastCount && !stretchOff) {
                // Same count: this change is about something else (extra width,
                // the switch itself); the deferred sync will pick it up.
                lastCount = count;
                return;
            }
            clearTimeout(shrinkTimer);
            shrinkTimer = null;
        }
        lastCount = count;
        stretch.sync();
    };
    const apply = () => {
        own.sync();
        applyStretch();
        manager.syncStyles();
        slots.sync();
        look.sync();
        order.sync();
        palette.sync();
        syncTab();
    };
    const offSettings = access.onChange(apply);
    // The background colour only changes with the theme; rebuild the look sheet
    // so "主题色跟随全局主题" tracks it.
    const offTheme = folium.events?.on?.('theme.changed', () => {
        look.sync();
    });
    // A new foreign button can be discovered between settings changes, and that
    // also changes the width; the scan is the only writer of the catalogue.
    const offCatalogue = manager.subscribe(() => {
        applyStretch();
        order.sync();
    });

    apply();
    manager.start();
    slots.start();
    sideTabs.start();
    quickRows.start();

    return () => {
        if (shrinkTimer !== null) clearTimeout(shrinkTimer);
        shrinkTimer = null;
        tab?.unregister?.();
        tab = null;
        offCatalogue?.();
        offSettings?.();
        offTheme?.();
        manager.stop();
        slots.stop();
        sideTabs.stop();
        quickRows.stop();
        own.dispose();
        stretch.dispose();
        look.dispose();
        order.dispose();
        palette.dispose();
    };
}
