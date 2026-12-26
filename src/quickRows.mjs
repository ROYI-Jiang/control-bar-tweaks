// mods/control-bar-tweaks/src/quickRows.mjs
// The player menu has three picker rows — lyrics style / background type /
// scene — each one a stepper (← →) plus a dropdown (a popover with the option
// grid and a "more settings" button). When the "merge into one row" switch is
// on, the look stylesheet hides those three rows and this module inserts one
// row of three tiles in their place. A tile click asks the host's own row to
// open its dropdown, then presses the dropdown's "more settings" button, so
// the host opens the matching settings page directly — no dropdown is left on
// screen and no left/right stepping is involved.

import { KEY } from './schema.mjs?v=2.5.15';

export const QUICK_ROWS_CONTAINER = '[data-ponder="lyric-style"]';
/** The host's picker row (`OL`) is a `.py-1` child of that container. */
const ROW_CLASS = 'py-1';

/** The caption labels the host puts on the picker button, per language. */
export const ROW_KINDS = {
    style: ['歌词样式', '歌詞樣式', 'Lyrics Style', 'Gaya Lirik', 'Kiểu lời bài hát'],
    background: ['背景类型', '背景型別', 'Background Type', 'Jenis Latar Belakang', 'Loại nền'],
    scene: ['场景', '場景', 'Scene', 'Adegan', 'Cảnh'],
};
/** The "more settings" label of the dropdown's button, per language. */
export const MORE_LABELS = ['更多设置', '更多設定', 'More settings', 'Pengaturan lainnya', 'Cài đặt khác'];
const TILE_ORDER = ['style', 'background', 'scene'];
const TILE_ICONS = { style: 'palette', background: 'image', scene: 'clapperboard' };

const triggerOf = (row) => (row?.querySelector?.('button[aria-haspopup="true"]') ?? null);

/** The kind ("style" / "background" / "scene") of one host picker row. */
export const kindOfRow = (row) => {
    const trigger = triggerOf(row);
    const label = String(trigger?.getAttribute?.('aria-label') ?? '').trim();
    for (const [kind, labels] of Object.entries(ROW_KINDS)) {
        if (labels.includes(label)) return kind;
    }
    return '';
};

/** The open popover's "more settings" button, or null while it is not mounted. */
export const findMoreButton = (root = globalThis.document) => {
    if (!root?.querySelectorAll) return null;
    for (const popover of root.querySelectorAll('.st-pop')) {
        for (const button of popover.querySelectorAll('button')) {
            const text = String(button.textContent ?? '').trim();
            if (MORE_LABELS.some((label) => text === label || text.startsWith(label))) return button;
        }
        const byClass = popover.querySelector('button.border-t');
        if (byClass) return byClass;
    }
    return null;
};

const docOf = () => globalThis.document ?? null;

export const createQuickRows = ({ folium, access }) => {
    let started = false;
    let timer = null;
    let offSettings = null;
    let observer = null;
    const ourRows = new Map(); // container -> our row element
    const hostRows = new Map(); // our row element -> Map(kind -> host row)

    const enabled = () => {
        try {
            return access()?.get?.()?.[KEY.mergeQuickRows] === true;
        } catch {
            return false;
        }
    };

    const openSettings = (hostRow) => {
        const trigger = triggerOf(hostRow);
        if (!trigger || !hostRow?.isConnected) return;
        const view = docOf()?.defaultView ?? globalThis;
        const later = (fn, ms) => view.setTimeout(fn, ms);
        trigger.click();
        let attempts = 0;
        const tick = () => {
            attempts += 1;
            const more = findMoreButton();
            if (more) {
                more.click();
                return;
            }
            if (attempts < 40) {
                later(tick, 30);
            } else if (hostRow?.isConnected) {
                // The host did not offer the button: close the dropdown again.
                trigger.click();
            }
        };
        later(tick, 30);
    };

    const makeTile = (kind, label, hostRow) => {
        const doc = docOf();
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = 'cbt-qtile';
        button.setAttribute('data-cbt-kind', kind);
        button.setAttribute('aria-label', label);
        button.setAttribute('aria-haspopup', 'dialog');
        button.title = label;
        const top = doc.createElement('span');
        top.className = 'cbt-qtile-top';
        const icon = doc.createElement('span');
        icon.className = 'cbt-qtile-icon';
        const chevron = doc.createElement('span');
        chevron.className = 'cbt-qtile-chevron';
        top.append(icon, chevron);
        const text = doc.createElement('span');
        text.className = 'cbt-qtile-label';
        text.textContent = label;
        button.append(top, text);
        // The host's own icon set; optional (older hosts and the offline test
        // host may not have it).
        const putIcon = (target, name) => {
            try {
                const made = folium?.ui?.icon?.(name, { size: target === chevron ? 14 : 18 });
                if (made && typeof made.then === 'function') {
                    made.then((svg) => {
                        if (svg && target.isConnected) target.replaceChildren(svg);
                    }).catch(() => {});
                } else if (made) {
                    target.appendChild(made);
                }
            } catch {
                /* icons are optional */
            }
        };
        putIcon(icon, TILE_ICONS[kind] ?? 'circle-dot');
        putIcon(chevron, 'chevron-right');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            openSettings(hostRow);
        });
        return button;
    };

    const removeRow = (container) => {
        const our = ourRows.get(container);
        if (our) {
            our.remove();
            hostRows.delete(our);
        }
        ourRows.delete(container);
    };

    const scanNow = () => {
        if (!started) return;
        const doc = docOf();
        if (!doc) return;
        const on = enabled();
        for (const container of doc.querySelectorAll(QUICK_ROWS_CONTAINER)) {
            const rows = [...container.children].filter(
                (child) => child.classList?.contains(ROW_CLASS) && triggerOf(child),
            );
            if (!on || rows.length === 0) {
                removeRow(container);
                continue;
            }
            const kinds = new Map();
            for (const row of rows) {
                const kind = kindOfRow(row);
                if (kind && !kinds.has(kind)) kinds.set(kind, row);
            }
            const signature = [...kinds.keys()].join('|');
            const previous = ourRows.get(container);
            if (previous?.isConnected && previous.dataset.signature === signature) {
                hostRows.set(previous, kinds);
                continue;
            }
            removeRow(container);
            const ourRow = doc.createElement('div');
            ourRow.className = 'cbt-qrow';
            ourRow.setAttribute('data-cbt-quick-rows', '');
            ourRow.dataset.signature = signature;
            for (const kind of TILE_ORDER) {
                const row = kinds.get(kind);
                if (!row) continue;
                const label = String(triggerOf(row)?.getAttribute?.('aria-label') ?? '').trim();
                if (!label) continue;
                ourRow.appendChild(makeTile(kind, label, row));
            }
            container.insertBefore(ourRow, rows[0]);
            ourRows.set(container, ourRow);
            hostRows.set(ourRow, kinds);
        }
        for (const container of [...ourRows.keys()]) {
            if (!container.isConnected) removeRow(container);
        }
    };

    const start = () => {
        if (started) return;
        started = true;
        const doc = docOf();
        const view = doc?.defaultView ?? globalThis;
        // Insert the row in the same frame the player menu mounts: a DOM mutation
        // schedules a microtask scan (before the next paint), the timer is only a
        // fallback for hosts where the observer sees nothing.
        let queued = false;
        const schedule = () => {
            if (!started || queued) return;
            queued = true;
            const run = () => {
                queued = false;
                scanNow();
            };
            if (typeof view.queueMicrotask === 'function') view.queueMicrotask(run);
            else view.setTimeout(run, 0);
        };
        if (typeof view.MutationObserver === 'function' && doc?.body) {
            observer = new view.MutationObserver(schedule);
            observer.observe(doc.body, { childList: true, subtree: true });
        }
        scanNow();
        timer = folium.every(500, scanNow);
        offSettings = access()?.onChange?.(scanNow) ?? null;
    };

    const stop = () => {
        if (!started) return;
        started = false;
        observer?.disconnect?.();
        observer = null;
        timer?.();
        timer = null;
        offSettings?.();
        offSettings = null;
        for (const container of [...ourRows.keys()]) removeRow(container);
    };

    return { start, stop, scanNow };
};
