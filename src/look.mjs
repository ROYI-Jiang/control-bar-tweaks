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

import { KEY } from './schema.mjs?v=2.5.8';
import { parseStringArray } from './foreign.mjs?v=2.5.8';
import { MOTION_CSS } from './motion.mjs?v=2.5.8';

const HEX = /^#[0-9a-f]{6}$/;

const clampRange = (value, min, max, fallback) => {
    const raw = Math.round(Number(value));
    return Number.isFinite(raw) ? Math.min(max, Math.max(min, raw)) : fallback;
};

const blurRule = (px, extra = '') => {
    const value = px > 0 ? `blur(${px}px)${extra ? ` ${extra}` : ''}` : 'none';
    return `backdrop-filter: ${value} !important; -webkit-backdrop-filter: ${value} !important;`;
};

/** A `#rrggbb` value in lower case, or the fallback. */
export const normalizeHex = (value, fallback = '#000000') => {
    const text = String(value ?? '').trim().toLowerCase();
    return HEX.test(text) ? text : fallback;
};

/** The stylesheet the current values ask for; empty when both switches are off. */
export const buildLookCss = (values = {}, themeAccent = '', themeDaylight = false) => {
    const rules = [];
    // With the global switch on, every custom background uses the theme's
    // accent colour; an unreadable accent falls back to each picked colour.
    const followTheme = values[KEY.followThemeColor] === true;
    const accent = followTheme ? normalizeHex(themeAccent, '') : '';
    const tintColour = (raw) => accent || normalizeHex(raw);

    if (values[KEY.timeColor] !== false) {
        const percent = clampRange(values[KEY.timeColorOpacity], 0, 100, 80);
        rules.push(
            '[data-folium-part="progress.time"], [data-folium-part="progress.duration"] {'
                + ` color: color-mix(in srgb, var(--folium-progress-fill, currentColor) ${percent}%, transparent);`
                + ' opacity: 1; }',
        );
    }

    if (values[KEY.barTintEnabled] === true) {
        const tint = tintColour(values[KEY.barTint]);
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
        const tint = tintColour(values[KEY.paletteTint]);
        const alpha = clampRange(values[KEY.paletteTintOpacity], 0, 100, 70);
        const blur = clampRange(values[KEY.paletteBlur], 0, 40, 16);
        const colour = `color-mix(in srgb, ${tint} ${alpha}%, transparent)`;
        const surface = `background-color: ${colour} !important; ${blurRule(blur)}`;

        // In capsule morph mode the direct wrapper animates `clip-path`, which
        // creates a backdrop root in Chromium and kills child `backdrop-filter`
        // during the animation. Lifting the blur onto that wrapper keeps the
        // glass live on every animation frame without dropping the clip motion.
        rules.push(`[data-testid="command-palette-panel"] { ${surface} }`);
        rules.push(
            `[data-palette-frame="capsule"] > div > div:has(> [data-testid="command-palette-panel"]) { ${blurRule(blur)} border-radius: 24px !important; }`,
        );
        rules.push(
            '[data-palette-frame="capsule"] [data-testid="command-palette-panel"] { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
        );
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

    // Side panel bottom tabs (host tabs, source tabs and other mods' tabs):
    // hidden keys are display:none; a stored order drives flex `order` on the
    // wrapper around each tab button.
    const cssString = (value) => `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
    for (const key of parseStringArray(values[KEY.sideTabHidden])) {
        const selector = cssString(key);
        rules.push(
            `[data-testid="unified-panel-surface"] [role="group"] > :has(> [data-ponder-panel-tab-button=${selector}]) { display: none !important; }`,
        );
        rules.push(`[data-ponder-panel-tab-button=${selector}] { display: none !important; }`);
    }
    const storedTabOrder = parseStringArray(values[KEY.sideTabOrder]);
    if (storedTabOrder.length > 0) {
        storedTabOrder.forEach((key, index) => {
            rules.push(
                `[data-testid="unified-panel-surface"] [role="group"] > :has(> [data-ponder-panel-tab-button=${cssString(key)}]) { order: ${index}; }`,
            );
        });
    }

    if (values[KEY.panelToggleHideHint] === true) {
        rules.push('[data-testid="panel-toggle"] > div > div { opacity: 0 !important; display: none !important; }');
    }

    if (values[KEY.panelToggleTintEnabled] === true) {
        const tint = tintColour(values[KEY.panelToggleTint]);
        const alpha = clampRange(values[KEY.panelToggleTintOpacity], 0, 100, 0);
        const blur = clampRange(values[KEY.panelToggleBlur], 0, 40, 16);
        const colour = `color-mix(in srgb, ${tint} ${alpha}%, transparent)`;
        const shadow = alpha === 0 && blur === 0 ? ' box-shadow: none !important;' : '';
        // The same 1px edge as the control bar capsule: the host gives the bar
        // `border-white/5` in dark and `border-white/20` in daylight.
        const edge = themeDaylight ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.05)';
        // The toggle sits under an animated wrapper (transform + opacity). Lifting
        // the blur onto that wrapper (same trick as the command palette) keeps
        // the glass live while the collapsed state has opacity < 1.
        rules.push(
            `[data-testid="panel-toggle"] > div { ${blurRule(blur)} border-radius: 9999px !important; }`,
        );
        rules.push(
            `[data-testid="panel-toggle"] > div > button { background-color: ${colour} !important; border: 1px solid ${edge} !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important;${shadow} }`,
        );
        rules.push('[data-testid="panel-toggle"] > div > button.bg-white { color: #ffffff !important; }');
    }

    if (values[KEY.sidePanelWidthEnabled] === true) {
        const width = clampRange(values[KEY.sidePanelWidth], 280, 640, 360);
        rules.push(`[data-testid="unified-panel-surface"] { width: min(${width}px, calc(100vw - 2rem)) !important; }`);
    }

    if (values[KEY.sidePanelTintEnabled] === true) {
        const tint = tintColour(values[KEY.sidePanelTint]);
        const alpha = clampRange(values[KEY.sidePanelTintOpacity], 0, 100, 70);
        // Same blur rule as the control bar (plain blur), the side panel's own
        // slider supplies the value.
        const blur = clampRange(values[KEY.sidePanelBlur], 0, 40, 16);
        const colour = `color-mix(in srgb, ${tint} ${alpha}%, transparent)`;
        rules.push(`[data-testid="unified-panel-surface"] { background-color: ${colour} !important; ${blurRule(blur)} }`);
    }

    return [MOTION_CSS, ...rules].join('\n');
};

/** Registers the look stylesheet, re-registering only when its text changes. */
export const createLook = ({ folium, access, themeAccent = () => '', themeDaylight = () => false }) => {
    let style = null;
    let seq = 0;
    let applied = null;

    const sync = () => {
        const css = buildLookCss(access().get(), themeAccent(), themeDaylight() === true);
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
