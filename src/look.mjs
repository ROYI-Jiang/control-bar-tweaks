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

import { KEY } from './schema.mjs?v=2.3.5';
import { MOTION_CSS } from './motion.mjs?v=2.3.5';

const HEX = /^#[0-9a-f]{6}$/;

/** A `#rrggbb` value in lower case, or the fallback. */
export const normalizeHex = (value, fallback = '#000000') => {
    const text = String(value ?? '').trim().toLowerCase();
    return HEX.test(text) ? text : fallback;
};

/** The stylesheet the current values ask for; empty when both switches are off. */
export const buildLookCss = (values = {}) => {
    const rules = [];

    if (values[KEY.timeColor] !== false) {
        const raw = Math.round(Number(values[KEY.timeColorOpacity]));
        const percent = Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : 80;
        rules.push(
            '[data-folium-part="progress.time"], [data-folium-part="progress.duration"] {'
                + ` color: color-mix(in srgb, var(--folium-progress-fill, currentColor) ${percent}%, transparent);`
                + ' opacity: 1; }',
        );
    }

    if (values[KEY.barTintEnabled] === true) {
        const tint = normalizeHex(values[KEY.barTint]);
        const raw = Math.round(Number(values[KEY.barTintOpacity]));
        const alpha = Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : 0;
        const colour = `color-mix(in srgb, ${tint} ${alpha}%, transparent)`;
        rules.push(`[data-ponder="player-bar"] { background-color: ${colour} !important; }`);
        // The buttons that float above the capsule ("浮岛") use the same glass.
        // `.rounded-full` keeps the inline variant (compact capsule row) alone:
        // there the row sits inside the capsule and needs no surface of its own.
        if (values[KEY.islandTint] !== false) {
            rules.push(`[data-testid="capsule-quick-actions"] > [role="group"].rounded-full { background-color: ${colour} !important; }`);
        }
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
