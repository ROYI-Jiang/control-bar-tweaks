// mods/control-bar-tweaks/src/stretch.mjs
// Width compensation for the floating capsule, through the public
// `--folium-player-bar-extra` variable.
//
// Two details matter, and both were learned from the host's own CSS:
//
//   1. the variable is a *single* value, so two mods setting it means the last
//      registered one wins. It is written as `html:root`, which is more
//      specific than the `:root` the samples use, so this value is the one that
//      actually applies;
//   2. the value has to cover *every* visible button on the trailing side — the
//      ones this mod adds and the ones other mods put there — otherwise the
//      track stays squeezed and the switch looks dead.

import { L } from './text.mjs?v=2.5.15';

const BUTTON_PX = 22;
const BUTTON_GAP_PX = 4;
// The row's gap between the slot and the time label.
const SLOT_GAP_PX = 12;
const MAX_MANUAL = 200;

/** Width the visible buttons take from the track, per the host slot layout. */
export const extraWidth = (count) => (count > 0 ? count * BUTTON_PX + (count - 1) * BUTTON_GAP_PX + SLOT_GAP_PX : 0);

const clampManual = (value) => {
    const number = Math.round(Number(value));
    if (!Number.isFinite(number)) return 0;
    return Math.min(MAX_MANUAL, Math.max(0, number));
};

/**
 * Registers the one width style the settings ask for.
 *
 * `count()` returns how many trailing buttons are visible (this mod's and other
 * mods'), so the width grows with the bar instead of with one mod's list. The
 * manual knob is added on top for fine tuning.
 */
export const createStretch = ({ folium, access, count }) => {
    let handle = null;
    let seq = 0;
    let applied = null;

    const sync = () => {
        const values = access().get();
        const buttons = Math.max(0, Math.floor(Number(count()) || 0));
        const manual = clampManual(values.barExtra);
        const extra = values.stretchBar === false ? 0 : extraWidth(buttons) + manual;
        if (extra === applied) return;
        applied = extra;
        // Re-register rather than edit: the styles registry has no update call.
        handle?.unregister();
        handle = null;
        if (extra <= 0) return;
        seq += 1;
        handle = folium.registries.styles.register({
            id: `stretch-${seq}`,
            css: `html:root { --folium-player-bar-extra: ${extra}px; }`,
        });
    };

    const dispose = () => {
        handle?.unregister();
        handle = null;
        applied = null;
    };

    return { sync, dispose };
};

/** Label used by the settings panel for the manual part. */
export const STRETCH_LABEL = L('拉长进度条', 'Lengthen the progress bar');
export const STRETCH_DESCRIPTION = L(
    '按进度条尾部所有按钮（含其它模组的）的宽度加宽悬浮胶囊，把轨道长度补回来。',
    'Widen the floating capsule by every button on the trailing side, other mods\' included, so the track keeps its room.',
);
export const BAR_EXTRA_LABEL = L('额外加宽', 'Extra width');
export const BAR_EXTRA_DESCRIPTION = L(
    '在上面算出的宽度之外再加这么多。和别的模组抢同一个变量时，也能用它手动调。',
    'Added on top of the computed width, for fine tuning when another mod wants the same variable.',
);
