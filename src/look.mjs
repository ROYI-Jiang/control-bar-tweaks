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

import { KEY } from './schema.mjs?v=2.5.15';
import { parseStringArray } from './foreign.mjs?v=2.5.15';
import { MOTION_CSS } from './motion.mjs?v=2.5.15';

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
    // background colour; an unreadable colour falls back to each picked colour.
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

    if (values[KEY.hideOptionThumbnails] === true) {
        // The host's option grids (lyrics style / background type / scene /
        // random pool, in the settings sheet and the side-panel dropdown) are
        // `button[data-value][role=radio|checkbox]`. The thumbnail slot's box is
        // made transparent and its preview picture is dropped, but the small
        // icon that sat on the thumbnail (the visualizer / background / scene
        // glyph, or the random-pool icon) is kept, next to the label in a
        // compact chip.
        rules.push(
            // Inside the slot keep only the picture box; drop the host's rings and marker.
            'button[data-value][role="radio"] > span:first-child > span:not([class*="bg-[var(--st-pv)]"]), button[data-value][role="checkbox"] > span:first-child > span:not([class*="bg-[var(--st-pv)]"]) { display: none !important; }',
            'button[data-value][role="radio"] > span:first-child, button[data-value][role="checkbox"] > span:first-child { flex: 0 0 auto !important; width: 26px !important; height: 26px !important; aspect-ratio: auto !important; overflow: hidden !important; background: transparent !important; }',
            // The thumbnail box and its glyph surface become transparent; the preview
            // image and the text that sat inside the thumbnail are dropped.
            'button[data-value] > span:first-child > span[class*="bg-[var(--st-pv)]"] { background: transparent !important; box-shadow: none !important; border-radius: 0 !important; }',
            'button[data-value] > span:first-child [data-picture] { display: none !important; }',
            'button[data-value] > span:first-child > span[class*="bg-[var(--st-pv)]"] > div { background: transparent !important; font-size: 0 !important; gap: 0 !important; }',
            'button[data-value] > span:first-child > span[class*="bg-[var(--st-pv)]"] > span { font-size: 9px !important; }',
            'button[data-value][role="radio"], button[data-value][role="checkbox"] { flex-direction: row !important; align-items: center !important; gap: 6px !important; padding: 6px 8px !important; border: 1px solid var(--st-line) !important; border-radius: 8px !important; background: var(--st-fill) !important; text-align: left !important; }',
            'button[data-value][role="radio"] > span:last-child, button[data-value][role="checkbox"] > span:last-child { margin-top: 0 !important; flex: 1 1 0% !important; min-width: 0 !important; width: auto !important; padding: 0 !important; border: 0 !important; background: transparent !important; text-align: left !important; line-height: 16px !important; }',
            'button[data-value][role="radio"][aria-checked="true"], button[data-value][role="checkbox"][aria-checked="true"] { border-color: var(--st-accent) !important; background: color-mix(in srgb, var(--st-accent) 14%, transparent) !important; color: var(--st-t1) !important; }',
            'button[data-value][role="checkbox"][aria-checked="true"] { position: relative !important; }',
            'button[data-value][role="checkbox"][aria-checked="true"]::after { content: "✓"; position: absolute; top: 3px; right: 5px; font-size: 9px; line-height: 1; font-weight: 700; color: var(--st-accent); }',
            '[role="radiogroup"]:has(> button[data-value]), [role="group"]:has(> button[data-value][role="checkbox"]) { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; gap: 8px !important; }',
        );
    }

    if (values[KEY.mergeQuickRows] === true) {
        // The player menu's three picker rows (lyrics style / background type /
        // scene: stepper + dropdown) are hidden; quickRows.mjs inserts one row
        // of three tiles styled like the host's quick-control buttons.
        rules.push(
            '[data-ponder="lyric-style"] > .py-1 { display: none !important; }',
            '.cbt-qrow { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 4px 0 8px; }',
            '.cbt-qtile { display: flex; flex-direction: column; justify-content: space-between; gap: 8px; min-height: 4rem; min-width: 0; width: 100%; padding: 10px 10px 9px; border: 0; border-radius: 10px; text-align: left; font: inherit; font-size: 12px; line-height: 16px; background: var(--st-fill); color: var(--st-t2); transition: background-color .15s, color .15s, box-shadow .15s, transform .15s; cursor: pointer; }',
            '.cbt-qtile:hover { background: var(--st-fill2); color: var(--st-t1); }',
            '.cbt-qtile:active { transform: scale(.96); }',
            '.cbt-qtile-top { display: flex; align-items: center; justify-content: space-between; color: var(--st-t3); }',
            '.cbt-qtile-top svg { width: 18px; height: 18px; }',
            '.cbt-qtile-chevron { display: inline-flex; opacity: .7; }',
            '.cbt-qtile-chevron svg { width: 14px; height: 14px; }',
            '.cbt-qtile-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
        );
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
