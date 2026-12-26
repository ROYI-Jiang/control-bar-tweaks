// mods/control-bar-tweaks/src/palette.mjs
// Keeps the floating player bar visible when the command palette opens from
// the capsule, and anchors the palette right above the bar instead of covering
// it in place.
//
// How the host normally behaves:
//   - when the capsule anchor is visible, CommandPalette renders inside
//     `[data-palette-frame="capsule"]` with inline `paddingBottom = bottomGap`
//     (the capsule's bottom distance), placing the panel directly over the bar;
//   - at the same time `useCapsulePaletteStore.isMorphed` fades the bar wrapper
//     (`> div` inside the `z-60` outer wrapper) to `opacity: 0; pointer-events: none`.
//
// When enabled, a stylesheet lifts the bar above the backdrop (`z-index: 151`),
// restores its visibility/pointer-events, hides the quick-actions island while
// the palette is open so it does not overlap the palette input, and shifts the
// palette frame's `padding-bottom` above the bar (`--pbm-palette-bottom`).

import { KEY } from './schema.mjs?v=2.5.15';

export const PALETTE_FRAME_SELECTOR = '[data-palette-frame="capsule"]';
export const PLAYER_BAR_SELECTOR = '[data-ponder="player-bar"]';
export const PALETTE_GAP_PX = 12;
export const FALLBACK_PALETTE_BOTTOM_PX = 148;
const VAR_NAME = '--pbm-palette-bottom';

/**
 * Computes the palette's bottom padding in px so its lower edge sits `gap` px
 * above the player bar's top edge. Returns `null` when the bar is not laid out.
 */
export const computePaletteBottom = (rect, viewportHeight, gap = PALETTE_GAP_PX) => {
    if (!rect || !(rect.height > 0) || !Number.isFinite(rect.top)) return null;
    if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) return null;
    return Math.max(0, Math.round(viewportHeight - rect.top + gap));
};

/** Builds the stylesheet for keeping the bar visible under the palette. */
export const buildPaletteCss = (enabled) => {
    if (!enabled) return '';
    const fallback = `${FALLBACK_PALETTE_BOTTOM_PX}px`;
    return [
        `${PALETTE_FRAME_SELECTOR} { padding-bottom: var(${VAR_NAME}, ${fallback}) !important; }`,
        `${PALETTE_FRAME_SELECTOR} [data-testid="command-palette-body"] { max-height: calc(100vh - var(${VAR_NAME}, ${fallback}) - 148px) !important; }`,
        `html:has(${PALETTE_FRAME_SELECTOR}) [class*="z-60"]:has(${PLAYER_BAR_SELECTOR}) { z-index: 151 !important; }`,
        `html:has(${PALETTE_FRAME_SELECTOR}) [class*="z-60"]:has(${PLAYER_BAR_SELECTOR}) > div:has(${PLAYER_BAR_SELECTOR}) { opacity: 1 !important; pointer-events: auto !important; transform: none !important; }`,
        `html:has(${PALETTE_FRAME_SELECTOR}) [data-testid="capsule-quick-actions"] { opacity: 0 !important; pointer-events: none !important; }`,
    ].join('\n');
};

/**
 * Registers the palette positioning stylesheet and keeps `--pbm-palette-bottom`
 * synced with the player bar's live top edge while enabled.
 */
export const createPalettePosition = ({ folium, access }) => {
    let style = null;
    let seq = 0;
    let applied = null;
    let enabled = false;
    let observedBar = null;
    let resizeObserver = null;
    let timer = null;
    let lastValue = null;
    const listeners = [];

    const writeVar = (value) => {
        if (typeof document === 'undefined' || !document.documentElement?.style) return;
        const next = value === null ? null : `${value}px`;
        if (next === lastValue) return;
        lastValue = next;
        if (next === null) document.documentElement.style.removeProperty(VAR_NAME);
        else document.documentElement.style.setProperty(VAR_NAME, next);
    };

    const measure = () => {
        if (!enabled || typeof document === 'undefined') return;
        const bar = document.querySelector?.(PLAYER_BAR_SELECTOR) ?? null;
        if (bar !== observedBar) {
            resizeObserver?.disconnect();
            observedBar = bar;
            if (bar && resizeObserver) resizeObserver.observe(bar);
        }
        if (!bar || typeof bar.getBoundingClientRect !== 'function') return;
        const viewportHeight =
            (typeof window !== 'undefined' && Number(window.innerHeight)) ||
            Number(document.documentElement?.clientHeight) ||
            0;
        const next = computePaletteBottom(bar.getBoundingClientRect(), viewportHeight);
        if (next !== null) writeVar(next);
    };

    const attachTrackers = () => {
        if (listeners.length > 0 || typeof document === 'undefined') return;
        if (typeof ResizeObserver === 'function') {
            resizeObserver = new ResizeObserver(measure);
        }
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            for (const type of ['resize', 'pointerdown', 'keydown']) {
                window.addEventListener(type, measure, true);
                listeners.push(() => window.removeEventListener(type, measure, true));
            }
        }
        for (const type of ['app.viewChanged', 'playback.songChanged', 'playback.stateChanged']) {
            const off = folium.events?.on?.(type, measure);
            if (typeof off === 'function') listeners.push(off);
        }
        if (typeof folium.every === 'function') {
            timer = folium.every(1500, measure);
        }
        measure();
    };

    const detachTrackers = () => {
        timer?.();
        timer = null;
        resizeObserver?.disconnect();
        resizeObserver = null;
        observedBar = null;
        listeners.splice(0).forEach((off) => off());
        writeVar(null);
    };

    const sync = () => {
        const nextEnabled = access().get()[KEY.paletteAboveBar] === true;
        enabled = nextEnabled;
        const css = buildPaletteCss(nextEnabled);
        if (css !== applied) {
            applied = css;
            style?.unregister();
            style = null;
            if (css) {
                seq += 1;
                style = folium.registries.styles.register({ id: `palette-${seq}`, css });
            }
        }
        if (nextEnabled) {
            attachTrackers();
            measure();
        } else {
            detachTrackers();
        }
    };

    const dispose = () => {
        enabled = false;
        detachTrackers();
        style?.unregister();
        style = null;
        applied = null;
    };

    return { sync, dispose };
};
