// mods/control-bar-tweaks/src/look.mjs
// The appearance side, all through public `data-folium-part`s and CSS:
//
//   - the two time labels: title colour at 80% opacity. The host draws the
//     title (and the progress fill) in `primaryColor`, which the progress root
//     exposes as `--folium-progress-fill`, so that is the title colour here;
//   - the floating capsule background: a colour and an opacity of your own.
//     The capsule is `[data-ponder="player-bar"]`; the host paints it with
//     Tailwind background utilities, so the override is `!important`.
//
// The CSS is rebuilt from the schema values on every change and registered as
// one stylesheet; an empty string removes it.

import { KEY } from './schema.mjs?v=2.4.3';
import { MOTION_CSS } from './motion.mjs?v=2.4.3';

const HEX = /^#[0-9a-f]{6}$/;

const clampRange = (value, min, max, fallback) => {
    const raw = Math.round(Number(value));
    return Number.isFinite(raw) ? Math.min(max, Math.max(min, raw)) : fallback;
};

const blurRule = (px) => {
    const value = px > 0 ? `blur(${px}px)` : 'none';
    return `backdrop-filter: ${value} !important; -webkit-backdrop-filter: ${value} !important;`;
};

/** A `#rrggbb` value in lower case, or the fallback. */
export const normalizeHex = (value, fallback = '#000000') => {
    const text = String(value ?? '').trim().toLowerCase();
    return HEX.test(text) ? text : fallback;
};

/** The stylesheet the current values ask for; empty when both switches are off. */
export const buildLookCss = (values = {}) => {
    const rules = [];

    if (values[KEY.timeColor] !== false) {
        const percent = clampRange(values[KEY.timeColorOpacity], 0, 100, 80);
        rules.push(
            '[data-folium-part="progress.time"], [data-folium-part="progress.duration"] {'
                + ` color: color-mix(in srgb, var(--folium-progress-fill, currentColor) ${percent}%, transparent);`
                + ' opacity: 1; }',
        );
    }

    if (values[KEY.barTintEnabled] === true) {
        const tint = normalizeHex(values[KEY.barTint]);
        const alpha = clampRange(values[KEY.barTintOpacity], 0, 100, 0);
        const blur = clampRange(values[KEY.barBlur], 0, 40, 16);
        const colour = `color-mix(in srgb, ${tint} ${alpha}%, transparent)`;
        rules.push(`[data-ponder="player-bar"] { background-color: ${colour} !important; ${blurRule(blur)} }`);
        // The buttons that float above the capsule ("浮岛") use the same glass.
        // `.rounded-full` keeps the inline variant (compact capsule row) alone:
        // there the row sits inside the capsule and needs no surface of its own.
        if (values[KEY.islandTint] !== false) {
            rules.push(`[data-testid="capsule-quick-actions"] > [role="group"].rounded-full { background-color: ${colour} !important; }`);
        }
    }

    if (values[KEY.palettePinnedVisible] === false) {
        rules.push('[data-testid="command-palette-pinned-row"] { display: none !important; }');
    }

    if (values[KEY.paletteTintEnabled] === true) {
        const tint = normalizeHex(values[KEY.paletteTint]);
        const alpha = clampRange(values[KEY.paletteTintOpacity], 0, 100, 70);
        // One blur value for the bar, the palette card and the pinned row: the
        // glass of the whole control surface stays identical.
        const blur = clampRange(values[KEY.barBlur], 0, 40, 16);
        const colour = `color-mix(in srgb, ${tint} ${alpha}%, transparent)`;
        const surface = `background-color: ${colour} !important; ${blurRule(blur)}`;

        // The panel's entrance wrapper carries a permanent clip-path after the
        // framer animation; that makes it a backdrop root and kills the card's
        // own backdrop-filter. Drop the clip so the glass can blur the page.
        rules.push('[data-palette-frame] :has(> [data-testid="command-palette-panel"]) { clip-path: none !important; }');
        rules.push(`[data-testid="command-palette-panel"], [data-testid="command-palette-body"] { ${surface} }`);
        if (values[KEY.palettePinnedTint] !== false) {
            // Descendant, not child: the host renders the pinned row's buttons
            // directly today, but a wrapper must not silently drop the surface.
            rules.push(`[data-testid="command-palette-pinned-row"] button { ${surface} }`);
        }
    }

    // The scrim is its own switch: it can be removed without recolouring the
    // palette. Its opacity / blur only apply while the palette tint is on (the
    // host default stands otherwise).
    if (values[KEY.paletteBackdropEnabled] === false) {
        rules.push(
            `[data-folia-keyboard-window="true"]:has([data-testid="command-palette-panel"]) { background-color: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }`,
        );
    } else if (values[KEY.paletteTintEnabled] === true) {
        const backdropAlpha = clampRange(values[KEY.paletteBackdropOpacity], 0, 100, 50);
        const backdropColour = `color-mix(in srgb, #000000 ${backdropAlpha}%, transparent)`;
        rules.push(
            `[data-folia-keyboard-window="true"]:has([data-testid="command-palette-panel"]) { background-color: ${backdropColour} !important; }`,
        );
    }

    return [MOTION_CSS, ...rules].join('\n');
};

/** Registers the look stylesheet, re-registering only when its text changes. */
export const createLook = ({ folium, access }) => {
    let style = null;
    let seq = 0;
    let applied = null;

    const sync = () => {
        const css = buildLookCss(access().get());
        if (css === applied) return;
        applied = css;
        style?.unregister();
        style = null;
        if (!css) return;
        seq += 1;
        style = folium.registries.styles.register({ id: `look-${seq}`, css });
    };

    const dispose = () => {
        style?.unregister();
        style = null;
        applied = null;
    };

    return { sync, dispose };
};
