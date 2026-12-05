// mods/control-bar-tweaks/src/motion.mjs
// Shared motion: the entry pop for trailing buttons, the floating island's
// enter animation, and the two-phase "fade, then leave the layout" hider used
// by every switch that hides a button.
//
// The host unmounts the whole trailing row when the capsule collapses, so a
// removed element cannot animate out. What this file can do is make the two
// cases a mod owns animate properly: buttons appearing when the bar expands
// (CSS entry animation) and buttons switched off in the panel (fade first, take
// them out of the layout after 160ms).

/** How long a hiding button keeps its box before `display: none`. */
export const HIDE_MS = 160;

/** The fade a leaving button plays while it still occupies its slot. */
export const FADE_BODY = 'opacity: 0; transform: scale(.6); transition: opacity 140ms ease, transform 140ms ease; pointer-events: none;';

/**
 * Animations that are always on while the mod runs:
 *
 *   - every entry on progress.trailing pops in when it mounts (the host mounts
 *     the row as the capsule expands, so the buttons grow with the bar instead
 *     of appearing all at once);
 *   - the floating quick-actions island fades/scales in as one piece instead of
 *     framer's separate 6px slide, so it reads as part of the same expansion.
 *     `backwards` fill only covers the entry; framer's own exit fade is left
 *     alone.
 */
export const MOTION_CSS = `@keyframes pbm-entry-in { from { opacity: 0; transform: scale(.72); } to { opacity: 1; transform: none; } }
@keyframes pbm-island-in { from { opacity: 0; transform: translateY(4px) scale(.96); } to { opacity: 1; transform: none; } }
[data-folium-slot="progress.trailing"] > [data-folium-entry] { animation: pbm-entry-in 180ms cubic-bezier(.2, .8, .2, 1); }
[data-testid="capsule-quick-actions"] { animation: pbm-island-in 220ms cubic-bezier(.2, .8, .2, 1) backwards; }
[data-testid="capsule-quick-actions"] > [role="group"] { transition: background-color 240ms ease, box-shadow 240ms ease; }
@media (prefers-reduced-motion: reduce) {
  [data-folium-slot="progress.trailing"] > [data-folium-entry], [data-testid="capsule-quick-actions"] { animation: none; }
}`;

/**
 * Two-phase hiding for a set of keys.
 *
 * `buildCss(settled, leaving)` gets the keys that are hidden for good and the
 * ones currently fading, and returns the stylesheet for that state. The first
 * apply should pass `{ immediate: true }`, so settings restored from the last
 * session do not flash for a frame.
 */
export const createFadeHider = ({ folium, id, buildCss }) => {
    let style = null;
    let seq = 0;
    let applied = null;
    let settled = new Set();
    let leaving = new Set();
    let timer = null;
    let disposed = false;

    const render = () => {
        if (disposed) return;
        let css = '';
        try {
            css = buildCss([...settled], [...leaving]);
        } catch (error) {
            folium.log.warn(`control-bar-tweaks: hide stylesheet failed (${String(error?.message ?? error)})`);
            return;
        }
        if (css === applied) return;
        applied = css;
        try {
            style?.unregister();
        } catch {
            // A stale handle must not stop the next registration.
        }
        style = null;
        if (!css) return;
        seq += 1;
        style = folium.registries.styles.register({ id: `${id}-${seq}`, css });
    };

    const settle = () => {
        timer = null;
        for (const key of leaving) settled.add(key);
        leaving.clear();
        render();
    };

    const apply = (keys, { immediate = false } = {}) => {
        if (disposed) return;
        const next = new Set(keys);
        if (timer !== null) {
            clearTimeout(timer);
            timer = null;
        }
        // Anything no longer hidden shows again immediately.
        for (const key of [...settled]) if (!next.has(key)) settled.delete(key);
        for (const key of [...leaving]) if (!next.has(key)) leaving.delete(key);
        if (immediate) {
            for (const key of next) {
                settled.add(key);
                leaving.delete(key);
            }
        } else {
            for (const key of next) if (!settled.has(key)) leaving.add(key);
        }
        render();
        if (leaving.size > 0) timer = setTimeout(settle, HIDE_MS);
    };

    const dispose = () => {
        disposed = true;
        if (timer !== null) clearTimeout(timer);
        timer = null;
        try {
            style?.unregister();
        } catch {
            // Already gone.
        }
        style = null;
        applied = null;
    };

    return { apply, dispose };
};
