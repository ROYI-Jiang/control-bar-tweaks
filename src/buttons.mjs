// mods/control-bar-tweaks/src/buttons.mjs
// The buttons this mod adds to the right of the host progress bar
// (`progress.trailing`). Each one is a plain `progressButtons` entry, so the
// fully documented API is all this half of the mod uses.
//
// A button's drawn state is derived, never stored twice: `view()` reads the
// player (like / volume / loop mode) every time it paints, and the paint runs
// again from the host events that can change that reading.

import { L, documentLocale, pick } from './text.mjs?v=2.3.5';
import { FADE_BODY, createFadeHider } from './motion.mjs?v=2.3.5';

// Same box as the samples and the host's own 22px slot rows.
const BUTTON_PX = 22;
// Ours sit after every entry the samples use (400–520).
const FIRST_ORDER = 600;

const toast = (folium, label, locale, type = 'info') => {
    folium.ui.toast(pick(label, locale), { type, durationMs: 1600 });
};

const LOOP_ORDER = ['off', 'all', 'one'];
const LOOP_TEXT = {
    off: L('循环：关闭', 'Repeat: off'),
    all: L('循环：列表循环', 'Repeat: all'),
    one: L('循环：单曲循环', 'Repeat: one'),
};

/**
 * Every button this mod can put on the bar.
 *
 *   run()   performs the action behind the click;
 *   view()  reads the player and returns { icon, title, active, disabled };
 *   events  host events after which view() should be read again.
 */
export const OWN_BUTTONS = [
    {
        id: 'shuffle',
        order: FIRST_ORDER,
        setting: 'showShuffle',
        defaultOn: true,
        label: L('打乱队列', 'Shuffle queue'),
        description: L('打乱播放队列，当前歌曲留在最前。', 'Shuffle the play queue, keeping the current song first.'),
        defaultIcon: 'shuffle',
        icon: 'shuffle',
        events: [],
        title: L('打乱队列', 'Shuffle queue'),
        run(folium, locale) {
            // The host confirms a shuffle itself; only say why nothing happened.
            if (!folium.playback.shuffleQueue()) {
                toast(folium, L('当前队列无法打乱', 'This queue cannot be shuffled'), locale);
            }
        },
        view() {
            return { icon: 'shuffle', title: L('打乱队列', 'Shuffle queue') };
        },
    },
    {
        id: 'loop',
        order: FIRST_ORDER + 10,
        setting: 'showLoop',
        defaultOn: true,
        label: L('循环模式', 'Repeat mode'),
        description: L('在关闭、列表循环、单曲循环之间切换。', 'Cycle off, repeat all and repeat one.'),
        defaultIcon: 'repeat',
        icon: 'repeat',
        events: ['playback.loopModeChanged'],
        title: L('循环模式', 'Repeat mode'),
        run(folium) {
            const current = folium.playback.getLoopMode();
            const index = LOOP_ORDER.indexOf(current);
            folium.playback.setLoopMode(LOOP_ORDER[(index + 1) % LOOP_ORDER.length]);
        },
        view(folium) {
            const mode = folium.playback.getLoopMode();
            return {
                icon: mode === 'one' ? 'repeat-1' : 'repeat',
                title: LOOP_TEXT[mode] ?? L('循环模式', 'Repeat mode'),
                active: mode !== 'off',
            };
        },
    },
    {
        id: 'volume',
        order: FIRST_ORDER + 20,
        setting: 'showVolume',
        defaultOn: true,
        label: L('音量', 'Volume'),
        description: L('打开宿主的音量面板。', 'Open the host volume panel.'),
        defaultIcon: 'volume-2',
        icon: 'volume-2',
        events: [],
        title: L('音量', 'Volume'),
        run(folium) {
            folium.ui.openVolume();
        },
        view() {
            return { icon: 'volume-2', title: L('音量', 'Volume') };
        },
    },
    {
        id: 'mute',
        order: FIRST_ORDER + 30,
        setting: 'showMute',
        defaultOn: false,
        label: L('静音', 'Mute'),
        description: L('静音或取消静音，和宿主的静音按钮一致。', 'Mute or unmute, like the host mute button.'),
        defaultIcon: 'volume-2',
        icon: 'volume-2',
        events: ['playback.volumeChanged'],
        title: L('静音', 'Mute'),
        run(folium) {
            const { muted } = folium.playback.getVolume();
            folium.playback.setMuted(!muted);
        },
        view(folium) {
            const { muted } = folium.playback.getVolume();
            return {
                icon: muted ? 'volume-x' : 'volume-2',
                title: muted ? L('取消静音', 'Unmute') : L('静音', 'Mute'),
                active: muted,
            };
        },
    },
    {
        id: 'like',
        order: FIRST_ORDER + 40,
        setting: 'showLike',
        defaultOn: true,
        label: L('喜爱', 'Like'),
        description: L('喜爱或取消喜爱正在显示的歌。', 'Like or unlike the song on screen.'),
        defaultIcon: 'heart',
        icon: 'heart',
        events: ['playback.likeChanged', 'playback.songChanged', 'playback.stateChanged'],
        title: L('喜爱', 'Like'),
        run(folium) {
            // The host reports the result itself; nothing to add.
            folium.playback.toggleLike();
        },
        view(folium) {
            const { liked, canLike } = folium.playback.getState();
            return {
                icon: 'heart',
                title: liked ? L('取消喜爱', 'Unlike') : L('喜爱', 'Like'),
                active: liked,
                disabled: !canLike,
                filled: liked,
            };
        },
    },
    {
        id: 'panel',
        order: FIRST_ORDER + 50,
        setting: 'showPanel',
        defaultOn: false,
        label: L('播放器面板', 'Player panel'),
        description: L('打开播放器面板（停在它上次打开的标签）。', 'Open the player panel on the tab it last showed.'),
        defaultIcon: 'list-music',
        icon: 'list-music',
        events: [],
        title: L('播放器面板', 'Player panel'),
        run(folium) {
            folium.ui.openPlayerPanel();
        },
        view() {
            return { icon: 'list-music', title: L('播放器面板', 'Player panel') };
        },
    },
];

export const ownButtonSettings = () => OWN_BUTTONS.map((def) => def.setting);

/**
 * The mount function for one button. The host creates the container inside a
 * ShadowRoot and calls the returned disposer when it removes it.
 */
const mountButton = (folium, def) => (container, ctx) => {
    const locale = documentLocale();
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', pick(def.title, locale));
    button.style.cssText = [
        'all: unset',
        'box-sizing: border-box',
        'display: flex',
        'align-items: center',
        'justify-content: center',
        `width: ${BUTTON_PX}px`,
        `height: ${BUTTON_PX}px`,
        'border-radius: 6px',
        'cursor: pointer',
        'opacity: 0.7',
        'transition: opacity 120ms ease, background-color 120ms ease',
    ].join(';');

    // Both variants of a stateful icon are loaded up front and toggled, so a
    // state change never waits on `folium.ui.icon`.
    const icons = new Map();
    let disposed = false;
    let hovered = false;

    const iconFor = (name) => {
        if (!name || icons.has(name)) return;
        icons.set(name, null);
        void folium.ui.icon(name, { size: 15 }).then((svg) => {
            if (disposed || !svg) return;
            svg.style.display = 'none';
            svg.setAttribute('aria-hidden', 'true');
            button.appendChild(svg);
            icons.set(name, svg);
            paint();
        });
    };

    const showIcon = (name) => {
        iconFor(name);
        icons.forEach((svg, key) => {
            if (svg) svg.style.display = key === name ? '' : 'none';
        });
    };

    // Re-read the player and repaint. Safe to call from any event.
    const paint = () => {
        if (disposed) return;
        let view;
        try {
            view = def.view(folium, locale);
        } catch (error) {
            folium.log.warn(`control-bar-tweaks: ${def.id} state unavailable (${String(error?.message ?? error)})`);
            return;
        }
        const title = pick(view.title, locale);
        button.title = title;
        button.setAttribute('aria-label', title);
        button.setAttribute('aria-pressed', String(Boolean(view.active)));
        button.style.color = ctx.getColors().text;
        button.style.cursor = view.disabled ? 'not-allowed' : 'pointer';
        button.style.opacity = view.disabled ? '0.3' : view.active || hovered ? '1' : '0.7';
        showIcon(view.icon);
        if (def.id === 'like') {
            const svg = icons.get(view.icon);
            if (svg) svg.setAttribute('fill', view.filled ? 'currentColor' : 'none');
        }
    };

    button.addEventListener('mouseenter', () => {
        hovered = true;
        button.style.backgroundColor = 'color-mix(in srgb, currentColor 14%, transparent)';
        paint();
    });
    button.addEventListener('mouseleave', () => {
        hovered = false;
        button.style.backgroundColor = '';
        paint();
    });
    button.addEventListener('click', () => {
        if (disposed) return;
        try {
            def.run(folium, locale);
        } catch (error) {
            folium.log.error(`control-bar-tweaks: ${def.id} failed (${String(error?.message ?? error)})`);
        }
    });

    container.appendChild(button);
    const offColors = ctx.onChange(paint);
    const offEvents = def.events.map((type) => folium.events.on(type, paint));
    paint();

    return () => {
        disposed = true;
        offColors();
        offEvents.forEach((off) => off());
        button.remove();
    };
};

/**
 * Registers the six buttons once and keeps them registered; a switch turns one
 * invisible through the stylesheet instead of unregistering it, so the button
 * can fade out before it leaves the layout (unregistering unmounts at once and
 * the bar would snap).
 *
 * `hideWhenCollapsed` is part of a button's definition, so changing it needs a
 * fresh registration; everything else only changes the stylesheet. Width
 * compensation lives in `stretch.mjs`, because it has to count the buttons of
 * other mods too.
 */
export const createOwnButtons = ({ folium, access }) => {
    const handles = new Map();
    let collapse = null;
    let firstSync = true;

    const cssString = (value) => `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
    const entrySelector = (id) => `[data-folium-entry=${cssString(`${folium.modId}:${id}`)}]`;

    const hider = createFadeHider({
        folium,
        id: 'own',
        buildCss: (settled, leaving) => [
            ...settled.map((id) => `${entrySelector(id)} { display: none !important; }`),
            ...leaving.map((id) => `${entrySelector(id)} { ${FADE_BODY} }`),
        ].join('\n'),
    });

    const dropAll = () => {
        for (const handle of handles.values()) handle.unregister();
        handles.clear();
    };

    const registerAll = () => {
        const hide = access().get().hideWhenCollapsed === true;
        dropAll();
        for (const def of OWN_BUTTONS) {
            handles.set(
                def.id,
                folium.registries.progressButtons.register({
                    id: def.id,
                    slot: 'progress.trailing',
                    order: def.order,
                    hideWhenCollapsed: hide,
                    mount: mountButton(folium, def),
                }),
            );
        }
        collapse = hide;
    };

    const sync = () => {
        const values = access().get();
        const hide = values.hideWhenCollapsed === true;
        if (collapse === null || collapse !== hide || handles.size === 0) registerAll();
        const hidden = OWN_BUTTONS.filter((def) => values[def.setting] === false).map((def) => def.id);
        hider.apply(hidden, { immediate: firstSync });
        firstSync = false;
    };

    const dispose = () => {
        hider.dispose();
        dropAll();
    };

    return { sync, dispose };
};
