// mods/control-bar-tweaks/src/panel.mjs
// The settings panel. The host draws the card (title, description, border), so
// this file only builds the rows: our buttons, the host's two control slots,
// the width controls, the look controls and the list of other mods' buttons.
//
// Values still belong to the schema: every control writes through
// `settings.set`, and the panel repaints from `settings.onChange`, so a write
// the host normalises is shown as the host stored it.

import { OWN_BUTTONS } from './buttons.mjs?v=2.4.3';
import { KEY } from './schema.mjs?v=2.4.3';
import { EMPTY_FOREIGN_HINT, parseStringArray } from './foreign.mjs?v=2.4.3';
import { extraWidth } from './stretch.mjs?v=2.4.3';
import { resolveOrder, reorderVisible } from './order.mjs?v=2.4.3';
import { L, entryLabel, ownerName, pick, slotActionName } from './text.mjs?v=2.4.3';

const CSS = `
.pbm { display: flex; flex-direction: column; gap: 14px; font-size: 12px; line-height: 1.45; color: var(--folium-primary, inherit); min-width: 0; max-width: 100%; overflow-x: hidden; }
.pbm-group { display: flex; flex-direction: column; }
.pbm-sub { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows 200ms cubic-bezier(.2, .8, .2, 1), opacity 160ms ease; }
.pbm-sub[data-open="true"] { grid-template-rows: 1fr; opacity: 1; }
.pbm-sub-inner { min-height: 0; overflow: hidden; margin-left: 4px; padding-left: 22px; border-left: 1px solid color-mix(in srgb, var(--folium-primary, #fff) 9%, transparent); }
.pbm-sub .pbm-row { padding: 6px 0; }
.pbm-sub .pbm-glyph { display: none; }
.pbm-sub .pbm-note { padding: 2px 0 6px; }
.pbm-head { display: flex; align-items: center; gap: 8px; margin: 0 0 2px; font-size: 12.5px; font-weight: 600; letter-spacing: .02em; text-transform: uppercase; opacity: .62; }
.pbm-head > .pbm-title { flex: 1; min-width: 0; }
.pbm-count { margin-left: auto; font-size: 10px; font-weight: 500; letter-spacing: 0; text-transform: none; opacity: .5; font-variant-numeric: tabular-nums; }
.pbm-refresh { all: unset; cursor: pointer; font-size: 11px; font-weight: 500; letter-spacing: 0; text-transform: none; opacity: .85; padding: 2px 8px; border-radius: 999px; background: color-mix(in srgb, var(--folium-primary, #fff) 8%, transparent); }
.pbm-refresh:hover, .pbm-refresh:focus-visible { opacity: 1; }
.pbm-row { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 7px 0; border-bottom: 1px solid color-mix(in srgb, var(--folium-primary, #fff) 8%, transparent); }
.pbm-row:last-child { border-bottom: 0; }
.pbm-glyph { width: 24px; height: 24px; flex: none; display: flex; align-items: center; justify-content: center; border-radius: 7px; background: color-mix(in srgb, var(--folium-primary, #fff) 7%, transparent); opacity: .9; font-size: 11px; font-weight: 600; overflow: hidden; }
.pbm-glyph svg { display: block; }
.pbm-meta { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px; }
.pbm-name { font-size: 12.5px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pbm-desc { font-size: 11px; opacity: .55; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pbm-row[data-present="false"] .pbm-name { opacity: .5; }
.pbm-row[data-present="false"] .pbm-glyph { opacity: .45; }
.pbm-row[data-disabled="true"] { opacity: .45; pointer-events: none; }
.pbm-switch { all: unset; box-sizing: border-box; position: relative; flex: none; width: 34px; height: 20px; border-radius: 999px; cursor: pointer; background: color-mix(in srgb, var(--folium-primary, #fff) 18%, transparent); transition: background-color 140ms ease; }
.pbm-switch[aria-checked="true"] { background: var(--folium-accent, #8b5cf6); }
.pbm-switch:focus-visible { box-shadow: 0 0 0 2px color-mix(in srgb, var(--folium-accent, #8b5cf6) 70%, transparent); }
.pbm-knob { position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; border-radius: 50%; background: #fff; transition: transform 140ms ease; }
.pbm-switch[aria-checked="true"] .pbm-knob { transform: translateX(14px); }
.pbm-empty { font-size: 11px; opacity: .5; padding: 6px 0 2px; }
.pbm-note { font-size: 11px; opacity: .5; }
.pbm-control { display: flex; align-items: center; gap: 8px; flex: none; min-width: 0; }
.pbm-value { min-width: 38px; text-align: right; font-size: 11px; opacity: .65; font-variant-numeric: tabular-nums; }
.pbm-range { width: 96px; max-width: 100%; accent-color: var(--folium-accent, #8b5cf6); background: transparent; }
.pbm-color { width: 34px; height: 22px; padding: 0; border: 1px solid color-mix(in srgb, var(--folium-primary, #fff) 20%, transparent); border-radius: 6px; background: transparent; cursor: pointer; }
.pbm-color::-webkit-color-swatch-wrapper { padding: 2px; }
.pbm-color::-webkit-color-swatch { border: 0; border-radius: 4px; }
.pbm-order-list { position: relative; overflow-x: clip; }
.pbm-order-list[data-dragging="true"] { user-select: none; }
.pbm-order { padding: 5px 8px; margin: 0; border-radius: 8px; cursor: grab; touch-action: none; user-select: none; transition: transform 140ms ease, background-color 140ms ease, box-shadow 140ms ease; }
.pbm-order:hover { background: color-mix(in srgb, var(--folium-primary, #fff) 4%, transparent); }
.pbm-order:focus-visible { outline: none; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--folium-accent, #8b5cf6) 70%, transparent); }
.pbm-order[data-draggable="false"] { cursor: default; }
.pbm-order[data-draggable="false"]:hover { background: transparent; }
.pbm-order[data-draggable="false"] .pbm-grip { opacity: .18; }
.pbm-order[data-dragging="true"] { position: relative; z-index: 2; cursor: grabbing; transition: background-color 140ms ease, box-shadow 140ms ease; background: color-mix(in srgb, var(--folium-primary, #fff) 10%, transparent); box-shadow: 0 6px 18px rgba(0, 0, 0, .28), inset 0 0 0 1px color-mix(in srgb, var(--folium-accent, #8b5cf6) 55%, transparent); }
.pbm-grip { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; opacity: .45; flex: none; color: inherit; transition: opacity 140ms ease; }
.pbm-order:hover .pbm-grip, .pbm-order[data-dragging="true"] .pbm-grip { opacity: .85; }
.pbm-grip svg { display: block; }
`;

const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
};

/** One row: glyph, name and description on the left, a switch on the right. */
const row = ({ glyph, name, description, checked, ariaLabel, onToggle }) => {
    const root = el('div', 'pbm-row');
    const glyphEl = el('span', 'pbm-glyph');
    if (glyph && typeof glyph === 'object' && glyph.nodeType) glyphEl.appendChild(glyph);
    const meta = el('span', 'pbm-meta');
    const nameEl = el('span', 'pbm-name', name);
    const descEl = el('span', 'pbm-desc', description);
    meta.append(nameEl, descEl);
    const toggle = el('button', 'pbm-switch');
    toggle.type = 'button';
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute('aria-checked', String(checked));
    toggle.setAttribute('aria-label', ariaLabel);
    toggle.appendChild(el('span', 'pbm-knob'));
    toggle.addEventListener('click', (event) => {
        event.stopPropagation();
        onToggle();
    });
    root.append(glyphEl, meta, toggle);
    return { root, toggle, nameEl, descEl, glyphEl };
};

/** Puts a lucide icon into a row's glyph box once it arrives. */
const loadGlyph = (folium, glyphEl, name) => {
    void folium.ui.icon(name, { size: 14 }).then((svg) => {
        if (!svg || !glyphEl.isConnected) return;
        glyphEl.textContent = '';
        glyphEl.appendChild(svg);
    });
};

const switchState = (toggle, checked) => toggle.setAttribute('aria-checked', String(Boolean(checked)));

/** One row whose control is a slider with its value next to it. */
const sliderRow = ({ name, description, value, min, max, step, unit = 'px', ariaLabel, onCommit }) => {
    const root = el('div', 'pbm-row');
    const meta = el('span', 'pbm-meta');
    meta.append(el('span', 'pbm-name', name), el('span', 'pbm-desc', description));
    const control = el('span', 'pbm-control');
    const input = document.createElement('input');
    input.type = 'range';
    input.className = 'pbm-range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    input.setAttribute('aria-label', ariaLabel);
    const valueEl = el('span', 'pbm-value', `${Math.round(Number(value))}${unit}`);
    input.addEventListener('input', () => {
        valueEl.textContent = `${Math.round(Number(input.value))}${unit}`;
    });
    input.addEventListener('change', () => onCommit(Math.round(Number(input.value))));
    control.append(input, valueEl);
    root.append(meta, control);
    return { root, input, valueEl };
};

/** One row whose control is a native colour swatch. */
const colorRow = ({ name, description, value, ariaLabel, onCommit }) => {
    const root = el('div', 'pbm-row');
    const meta = el('span', 'pbm-meta');
    meta.append(el('span', 'pbm-name', name), el('span', 'pbm-desc', description));
    const control = el('span', 'pbm-control');
    const input = document.createElement('input');
    input.type = 'color';
    input.className = 'pbm-color';
    input.value = value;
    input.setAttribute('aria-label', ariaLabel);
    input.addEventListener('change', () => onCommit(String(input.value).toLowerCase()));
    control.append(input);
    root.append(meta, control);
    return { root, input };
};

// The host slot actions' icons, so the two rows match the button they hide.
const SLOT_ICONS = {
    loop: 'repeat',
    prev: 'skip-back',
    next: 'skip-forward',
    shuffle: 'shuffle',
    like: 'heart',
    'lyrics-timeline': 'chart-bar',
    volume: 'volume-2',
    queue: 'list-music',
    'song-wall': 'panels-top-left',
    'sleep-timer': 'timer',
};

const createGripIcon = () => {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    for (const cx of [5.5, 10.5]) {
        for (const cy of [3.5, 8, 12.5]) {
            const dot = document.createElementNS(svgNS, 'circle');
            dot.setAttribute('cx', String(cx));
            dot.setAttribute('cy', String(cy));
            dot.setAttribute('r', '1.25');
            svg.appendChild(dot);
        }
    }
    return svg;
};

/** One row of the order list: icon and name on the left, drag grip on the right. */
const orderRow = ({ name, dragLabel }) => {
    const root = el('div', 'pbm-row pbm-order');
    root.tabIndex = 0;
    root.setAttribute('aria-label', `${name} · ${dragLabel}`);
    const glyphEl = el('span', 'pbm-glyph');
    const meta = el('span', 'pbm-meta');
    meta.appendChild(el('span', 'pbm-name', name));
    const grip = el('span', 'pbm-grip');
    grip.setAttribute('title', dragLabel);
    grip.setAttribute('aria-hidden', 'true');
    grip.appendChild(createGripIcon());
    root.append(glyphEl, meta, grip);
    return { root, glyphEl, grip };
};

/**
 * The panel mount. `access` returns the settings handle (the client only has it
 * after `register`, and the panel is mounted later still), while `ctx.settings`
 * is the canonical accessor the host hands a custom panel.
 */
export const createSettingsPanel = ({ folium, manager, slots, access }) => (container, ctx) => {
    const locale = ctx.locale || '';
    const settings = ctx.settings ?? access();
    if (!settings) {
        container.textContent = pick(L('设置不可用。', 'Settings are unavailable.'), locale);
        return undefined;
    }

    const root = el('div', 'pbm');
    const style = document.createElement('style');
    style.textContent = CSS;
    root.appendChild(style);

    const syncers = [];
    const values = () => settings.get() ?? {};

    const group = (titleLabel, action) => {
        const section = el('div', 'pbm-group');
        const head = el('div', 'pbm-head');
        head.appendChild(el('span', 'pbm-title', pick(titleLabel, locale)));
        if (action) head.appendChild(action);
        section.appendChild(head);
        return section;
    };

    /** A small right-aligned count in a group heading, refreshed with the panel. */
    const withCount = (section, text) => {
        const head = section.querySelector('.pbm-head');
        if (!head) return;
        const node = el('span', 'pbm-count');
        head.appendChild(node);
        syncers.push(() => {
            node.textContent = text();
        });
    };

    /** A collapsible, indented group for a parent switch's dependent rows. */
    const subGroup = (parent) => {
        const root = el('div', 'pbm-sub');
        const inner = el('div', 'pbm-sub-inner');
        inner.inert = true;
        root.appendChild(inner);
        parent.appendChild(root);
        return { root, inner };
    };
    const setSubOpen = (sub, open) => {
        if (!sub) return;
        sub.root.dataset.open = String(open);
        sub.inner.inert = !open;
    };

    // ---- our own buttons
    const ownSection = group(L('本模组按钮', 'My buttons'));
    withCount(ownSection, () => `${OWN_BUTTONS.filter((def) => values()[def.setting] !== false).length} / ${OWN_BUTTONS.length}`);
    for (const def of OWN_BUTTONS) {
        const line = row({
            glyph: null,
            name: pick(def.label, locale),
            description: pick(def.description, locale),
            checked: values()[def.setting] !== false,
            ariaLabel: pick(def.label, locale),
            onToggle: () => settings.set({ [def.setting]: !(values()[def.setting] !== false) }),
        });
        ownSection.appendChild(line.root);
        loadGlyph(folium, line.glyphEl, def.defaultIcon);
        syncers.push(() => switchState(line.toggle, values()[def.setting] !== false));
    }
    {
        const line = row({
            glyph: null,
            name: pick(L('收起的胶囊里不显示', 'Hide in the collapsed capsule'), locale),
            description: pick(L('收起的胶囊很窄，打开这一项能少占一点进度条长度。', 'The collapsed capsule is narrow; this keeps the buttons out of it.'), locale),
            checked: values()[KEY.hideWhenCollapsed] === true,
            ariaLabel: pick(L('收起的胶囊里不显示', 'Hide in the collapsed capsule'), locale),
            onToggle: () => settings.set({ [KEY.hideWhenCollapsed]: !(values()[KEY.hideWhenCollapsed] === true) }),
        });
        ownSection.appendChild(line.root);
        loadGlyph(folium, line.glyphEl, 'panel-bottom-close');
        syncers.push(() => switchState(line.toggle, values()[KEY.hideWhenCollapsed] === true));
    }

    // ---- the host's two customizable control slots
    const slotSection = group(L('控制栏按钮', 'Control bar buttons'));
    [
        { index: 0, key: KEY.slotPrimaryVisible, label: L('主槽位', 'Primary slot') },
        { index: 1, key: KEY.slotSecondaryVisible, label: L('次槽位', 'Secondary slot') },
    ].forEach((slot) => {
        const line = row({
            glyph: null,
            name: pick(slot.label, locale),
            description: '',
            checked: values()[slot.key] !== false,
            ariaLabel: pick(slot.label, locale),
            onToggle: () => settings.set({ [slot.key]: values()[slot.key] === false }),
        });
        slotSection.appendChild(line.root);
        let lastAction = null;
        syncers.push(() => {
            const action = slots.actions()[slot.index]?.action ?? '';
            if (action !== lastAction) {
                lastAction = action;
                loadGlyph(folium, line.glyphEl, SLOT_ICONS[action] ?? 'circle-dot');
            }
            line.descEl.textContent = action
                ? slotActionName(action, locale)
                : pick(L('尚未检测到（展开胶囊后自动识别）', 'not detected yet (expands to identify)'), locale);
            switchState(line.toggle, values()[slot.key] !== false);
        });
    });

    // ---- button order on progress.trailing (ours and other mods')
    const orderSection = group(L('按钮顺序', 'Button order'));
    withCount(orderSection, () => `${visibleOrder().length}`);
    const orderBody = el('div', 'pbm-group pbm-order-list');
    orderSection.appendChild(orderBody);
    const orderEmpty = el(
        'div',
        'pbm-empty',
        pick(L('现在没有显示中的按钮可以排序。', 'No shown buttons to order right now.'), locale),
    );
    orderSection.appendChild(orderEmpty);
    orderSection.appendChild(
        el(
            'div',
            'pbm-note',
            pick(
                L('上下拖动调整顺序；只列当前显示的按钮，关掉的按钮不参与排序，重新打开后回到原来的位置。', 'Drag up or down to reorder; only shown buttons are listed—switched-off ones keep their place and return there when switched on.'),
                locale,
            ),
        ),
    );

    const orderRows = [];
    let renderedOrder = null;
    let drag = null;
    let pendingOrderRender = false;
    const DRAG_THRESHOLD = 4;

    const orderName = (key) => {
        if (key.startsWith(`${folium.modId}:`)) {
            const id = key.slice(folium.modId.length + 1);
            const def = OWN_BUTTONS.find((candidate) => candidate.id === id);
            return def ? pick(def.label, locale) : id;
        }
        const entry = manager.catalogue().find((candidate) => candidate.key === key);
        return entry?.label || entryLabel(key);
    };
    const orderGlyphSource = (key) => {
        if (key.startsWith(`${folium.modId}:`)) {
            const id = key.slice(folium.modId.length + 1);
            return { icon: OWN_BUTTONS.find((candidate) => candidate.id === id)?.defaultIcon ?? null, badge: null };
        }
        const entry = manager.catalogue().find((candidate) => candidate.key === key);
        const owner = ownerName(entry?.owner ?? '', locale);
        return { icon: null, badge: (owner || orderName(key)).slice(0, 1).toUpperCase() };
    };
    const orderList = () =>
        resolveOrder({
            values: values(),
            catalogue: manager.catalogue(),
            modId: folium.modId,
            root: typeof document === 'undefined' ? null : document,
        });
    const isShown = (key) => {
        if (key.startsWith(`${folium.modId}:`)) {
            const id = key.slice(folium.modId.length + 1);
            const def = OWN_BUTTONS.find((candidate) => candidate.id === id);
            return def ? values()[def.setting] !== false : false;
        }
        return !hiddenSet().has(key);
    };
    const visibleOrder = () => orderList().filter(isShown);
    const commitReorder = (fromIndex, toIndex) => {
        const list = orderList();
        const shown = list.filter(isShown);
        const next = reorderVisible(list, shown, fromIndex, toIndex);
        if (!next) return;
        settings.set({ [KEY.order]: JSON.stringify(next) });
    };

    const finishDrag = (cancelled) => {
        if (!drag) return;
        const state = drag;
        drag = null;
        state.doc.removeEventListener('pointermove', state.onMove);
        state.doc.removeEventListener('pointerup', state.onUp);
        state.doc.removeEventListener('pointercancel', state.onCancel);
        delete orderBody.dataset.dragging;
        for (const row of orderRows) {
            delete row.root.dataset.dragging;
            row.root.style.transform = '';
        }
        if (!cancelled && state.active && state.toIndex !== state.fromIndex) {
            commitReorder(state.fromIndex, state.toIndex);
        } else if (pendingOrderRender) {
            pendingOrderRender = false;
            renderOrder();
        }
    };

    const startDrag = (event, line) => {
        if (orderRows.length <= 1) return;
        if (event.button !== undefined && event.button !== 0) return;
        if (drag) finishDrag(true);
        const fromIndex = orderRows.indexOf(line);
        if (fromIndex < 0) return;
        const doc = line.root.ownerDocument || document;
        const state = {
            doc,
            line,
            fromIndex,
            toIndex: fromIndex,
            startY: event.clientY,
            active: false,
            snapshots: null,
            stride: 0,
            minDy: 0,
            maxDy: 0,
            onMove: null,
            onUp: null,
            onCancel: null,
        };
        const activateDrag = () => {
            state.active = true;
            orderBody.dataset.dragging = 'true';
            line.root.dataset.dragging = 'true';
            state.snapshots = orderRows.map((row) => {
                const rect = row.root.getBoundingClientRect();
                return { top: rect.top, height: rect.height, mid: rect.top + rect.height / 2 };
            });
            const hasLayout = state.snapshots.some((snap) => snap.height > 0 || snap.top !== 0);
            state.stride =
                state.snapshots.length >= 2 && state.snapshots[1].top > state.snapshots[0].top
                    ? state.snapshots[1].top - state.snapshots[0].top
                    : state.snapshots[fromIndex].height || 34;
            state.minDy = state.snapshots[0].top - state.snapshots[fromIndex].top;
            state.maxDy = state.snapshots[state.snapshots.length - 1].top - state.snapshots[fromIndex].top;
            state.hasLayout = hasLayout;
        };
        state.onMove = (moveEvent) => {
            const dyRaw = moveEvent.clientY - state.startY;
            if (!state.active) {
                if (Math.abs(dyRaw) < DRAG_THRESHOLD) return;
                activateDrag();
            }
            moveEvent.preventDefault?.();
            const dy = state.hasLayout
                ? Math.max(state.minDy - 12, Math.min(state.maxDy + 12, dyRaw))
                : dyRaw;
            let nextIndex = state.fromIndex;
            if (state.hasLayout) {
                nextIndex = 0;
                for (let i = 0; i < state.snapshots.length; i += 1) {
                    if (i === state.fromIndex) continue;
                    if (moveEvent.clientY > state.snapshots[i].mid) nextIndex += 1;
                }
            }
            state.toIndex = nextIndex;
            line.root.style.transform = `translateY(${dy}px)`;
            for (let i = 0; i < orderRows.length; i += 1) {
                if (i === state.fromIndex) continue;
                let shift = 0;
                if (state.fromIndex < nextIndex && i > state.fromIndex && i <= nextIndex) shift = -state.stride;
                else if (nextIndex < state.fromIndex && i >= nextIndex && i < state.fromIndex) shift = state.stride;
                orderRows[i].root.style.transform = shift ? `translateY(${shift}px)` : '';
            }
        };
        state.onUp = () => finishDrag(false);
        state.onCancel = () => finishDrag(true);
        drag = state;
        doc.addEventListener('pointermove', state.onMove);
        doc.addEventListener('pointerup', state.onUp);
        doc.addEventListener('pointercancel', state.onCancel);
    };

    const renderOrder = () => {
        if (drag) {
            pendingOrderRender = true;
            return;
        }
        pendingOrderRender = false;
        const list = visibleOrder();
        const signature = list.join('|');
        if (signature !== renderedOrder) {
            renderedOrder = signature;
            orderBody.textContent = '';
            orderRows.length = 0;
            const dragLabel = pick(L('拖动调整顺序', 'Drag to reorder'), locale);
            for (const key of list) {
                const line = orderRow({
                    name: orderName(key),
                    dragLabel,
                });
                const glyphSource = orderGlyphSource(key);
                if (glyphSource.icon) loadGlyph(folium, line.glyphEl, glyphSource.icon);
                else if (glyphSource.badge) line.glyphEl.textContent = glyphSource.badge;
                line.root.addEventListener('pointerdown', (event) => startDrag(event, line));
                line.root.addEventListener('keydown', (event) => {
                    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                    const index = orderRows.indexOf(line);
                    const nextIndex = index + (event.key === 'ArrowUp' ? -1 : 1);
                    if (index < 0 || nextIndex < 0 || nextIndex >= orderRows.length) return;
                    event.preventDefault();
                    event.stopPropagation();
                    commitReorder(index, nextIndex);
                    orderRows[nextIndex]?.root.focus();
                });
                orderBody.appendChild(line.root);
                orderRows.push(line);
            }
            orderEmpty.hidden = list.length > 0;
        }
        const canDrag = orderRows.length > 1;
        for (const line of orderRows) {
            line.root.dataset.draggable = String(canDrag);
        }
    };

    // ---- other mods' buttons on progress.trailing
    const refresh = el('button', 'pbm-refresh', pick(L('重新扫描', 'Rescan'), locale));
    refresh.type = 'button';
    refresh.addEventListener('click', (event) => {
        event.stopPropagation();
        manager.scanNow();
    });
    const foreignSection = group(L('其它模组的按钮', 'Buttons from other mods'), refresh);
    withCount(foreignSection, () => `${manager.catalogue().length}`);
    const foreignBody = el('div', 'pbm-group');
    foreignSection.appendChild(foreignBody);
    const foreignEmpty = el('div', 'pbm-empty', pick(EMPTY_FOREIGN_HINT, locale));
    foreignSection.appendChild(foreignEmpty);

    const foreignSyncers = [];
    let renderedKeys = null;

    const hiddenSet = () => new Set(parseStringArray(values()[KEY.hidden]));
    const toggleHidden = (key) => {
        const hidden = hiddenSet();
        if (hidden.has(key)) hidden.delete(key);
        else hidden.add(key);
        settings.set({ [KEY.hidden]: JSON.stringify([...hidden]) });
    };

    const foreignRow = (entry) => {
        const owner = ownerName(entry.owner, locale);
        const name = entry.label || entryLabel(entry.key);
        const badge = el('span', 'pbm-badge', (owner || name).slice(0, 1).toUpperCase());
        const line = row({
            glyph: badge,
            name,
            description: `${owner} · ${entry.key}`,
            checked: !hiddenSet().has(entry.key),
            ariaLabel: name,
            onToggle: () => toggleHidden(entry.key),
        });
        line.root.dataset.key = entry.key;
        const syncer = () => {
            // `seen`, not `present`: the host unmounts every trailing entry
            // whenever the capsule collapses, and that must not read as
            // "this mod is gone".
            const live = manager.seen().has(entry.key);
            line.root.dataset.present = String(live);
            switchState(line.toggle, !hiddenSet().has(entry.key));
            if (!live) {
                line.descEl.textContent = `${owner} · ${entry.key} · ${pick(L('本次会话未出现', 'not seen this session'), locale)}`;
            } else {
                line.descEl.textContent = `${owner} · ${entry.key}`;
            }
        };
        syncer();
        foreignSyncers.push(syncer);
        return line.root;
    };

    /** Rebuilds the foreign list only when the set of entries changed. */
    const renderForeign = () => {
        const entries = manager.catalogue();
        const keys = entries.map((entry) => entry.key).join('|');
        if (keys === renderedKeys) {
            foreignSyncers.forEach((syncer) => syncer());
            return;
        }
        renderedKeys = keys;
        foreignBody.textContent = '';
        foreignSyncers.length = 0;
        for (const entry of entries) foreignBody.appendChild(foreignRow(entry));
        foreignEmpty.hidden = entries.length > 0;
    };

    // ---- layout
    const layoutSection = group(L('布局', 'Layout'));
    let extraSlider = null;
    let extraSub = null;
    {
        const line = row({
            glyph: null,
            name: pick(L('拉长进度条', 'Lengthen the progress bar'), locale),
            description: pick(
                L(
                    '按按钮清单里开启的项（含其它模组的）加宽悬浮胶囊，把轨道长度补回来；不随胶囊收起、展开变化。',
                    'Widen the capsule by every switched-on button, other mods\' included; it does not change when the capsule collapses.',
                ),
                locale,
            ),
            checked: values()[KEY.stretchBar] !== false,
            ariaLabel: pick(L('拉长进度条', 'Lengthen the progress bar'), locale),
            onToggle: () => settings.set({ [KEY.stretchBar]: !(values()[KEY.stretchBar] !== false) }),
        });
        layoutSection.appendChild(line.root);
        extraSub = subGroup(layoutSection);
        loadGlyph(folium, line.glyphEl, 'move-horizontal');
        syncers.push(() => {
            const enabled = values()[KEY.stretchBar] !== false;
            switchState(line.toggle, enabled);
            setSubOpen(extraSub, enabled);
            if (extraSlider) {
                extraSlider.input.disabled = !enabled;
            }
        });
    }
    {
        const slider = sliderRow({
            name: pick(L('额外加宽', 'Extra width'), locale),
            description: pick(L('在算出的宽度上再加一点，0 到 200px。', 'Add this on top of the computed width, 0–200px.'), locale),
            value: Number(values()[KEY.barExtra]) || 0,
            min: 0,
            max: 200,
            step: 4,
            ariaLabel: pick(L('额外加宽', 'Extra width'), locale),
            onCommit: (next) => settings.set({ [KEY.barExtra]: next }),
        });
        extraSub.inner.appendChild(slider.root);
        extraSlider = slider;
        syncers.push(() => {
            const current = Number(values()[KEY.barExtra]) || 0;
            if (Number(slider.input.value) !== current) slider.input.value = String(current);
            slider.valueEl.textContent = `${Math.round(current)}px`;
        });
    }
    {
        // A live read-out of what the stylesheet writes, so a missing widening
        // can be told apart from a wrong number at a glance.
        const widthNote = el('div', 'pbm-note');
        extraSub.inner.appendChild(widthNote);
        syncers.push(() => {
            const ownVisible = OWN_BUTTONS.filter((def) => values()[def.setting] !== false).length;
            const hidden = hiddenSet();
            let foreignVisible = 0;
            for (const entry of manager.catalogue()) if (!hidden.has(entry.key)) foreignVisible += 1;
            const auto = extraWidth(ownVisible + foreignVisible);
            const manual = Number(values()[KEY.barExtra]) || 0;
            const extra = values()[KEY.stretchBar] === false ? 0 : auto + manual;
            widthNote.textContent =
                extra > 0
                    ? `${pick(L('当前加宽', 'Current width'), locale)} ${extra}px（${pick(L('自动', 'auto'), locale)} ${auto} + ${pick(L('手动', 'manual'), locale)} ${manual}）`
                    : pick(L('当前没有加宽。', 'No widening right now.'), locale);
        });
    }
    {
        const line = row({
            glyph: null,
            name: pick(L('命令面板在控制栏上方打开', 'Open command palette above the bar'), locale),
            description: pick(
                L(
                    '打开命令面板时不隐藏控制栏胶囊，并把命令面板停在控制栏正上方；两者互不遮挡。',
                    'Keep the control bar visible when the command palette opens, anchored right above the bar.',
                ),
                locale,
            ),
            checked: values()[KEY.paletteAboveBar] === true,
            ariaLabel: pick(L('命令面板在控制栏上方打开', 'Open command palette above the bar'), locale),
            onToggle: () => settings.set({ [KEY.paletteAboveBar]: !(values()[KEY.paletteAboveBar] === true) }),
        });
        layoutSection.appendChild(line.root);
        loadGlyph(folium, line.glyphEl, 'arrow-up-from-line');
        syncers.push(() => switchState(line.toggle, values()[KEY.paletteAboveBar] === true));
    }
    {
        const line = row({
            glyph: null,
            name: pick(L('在播放器菜单中添加模组设置', 'Add mod settings to the player panel'), locale),
            description: pick(
                L('打开后本模组设置作为播放器面板的一个标签页；关掉即移除。', 'Adds these settings as a player-panel tab; turning it off removes the tab.'),
                locale,
            ),
            checked: values()[KEY.playerPanelSettings] !== false,
            ariaLabel: pick(L('在播放器菜单中添加模组设置', 'Add mod settings to the player panel'), locale),
            onToggle: () => settings.set({ [KEY.playerPanelSettings]: values()[KEY.playerPanelSettings] === false }),
        });
        layoutSection.appendChild(line.root);
        loadGlyph(folium, line.glyphEl, 'panel-right-open');
        syncers.push(() => switchState(line.toggle, values()[KEY.playerPanelSettings] !== false));
    }

    // ---- appearance
    const lookSection = group(L('外观', 'Appearance'));
    let timeOpacity = null;
    let timeSub = null;
    {
        const line = row({
            glyph: null,
            name: pick(L('时间用标题色', 'Time in the title colour'), locale),
            description: pick(
                L('进度条两端的当前时间 / 总时长换成标题色，下面用滑杆调不透明度。', 'Current time and duration in the title colour; the slider below sets the opacity.'),
                locale,
            ),
            checked: values()[KEY.timeColor] !== false,
            ariaLabel: pick(L('时间用标题色', 'Time in the title colour'), locale),
            onToggle: () => settings.set({ [KEY.timeColor]: !(values()[KEY.timeColor] !== false) }),
        });
        lookSection.appendChild(line.root);
        timeSub = subGroup(lookSection);
        loadGlyph(folium, line.glyphEl, 'clock-3');
        syncers.push(() => {
            const enabled = values()[KEY.timeColor] !== false;
            switchState(line.toggle, enabled);
            setSubOpen(timeSub, enabled);
            if (timeOpacity) {
                timeOpacity.input.disabled = !enabled;
            }
        });
    }
    {
        const slider = sliderRow({
            name: pick(L('标题色不透明度', 'Title colour opacity'), locale),
            description: pick(L('0 是透明，100 是和标题完全一样的颜色。', '0 is transparent, 100 is the title colour itself.'), locale),
            value: Number(values()[KEY.timeColorOpacity]) || 0,
            min: 0,
            max: 100,
            step: 5,
            unit: '%',
            ariaLabel: pick(L('标题色不透明度', 'Title colour opacity'), locale),
            onCommit: (next) => settings.set({ [KEY.timeColorOpacity]: next }),
        });
        timeSub.inner.appendChild(slider.root);
        timeOpacity = slider;
        syncers.push(() => {
            const current = Number(values()[KEY.timeColorOpacity]) || 0;
            if (Number(slider.input.value) !== current) slider.input.value = String(current);
            slider.valueEl.textContent = `${Math.round(current)}%`;
        });
    }

    let tintColor = null;
    let tintOpacity = null;
    let barBlur = null;
    let islandRow = null;
    let barSub = null;
    {
        const line = row({
            glyph: null,
            name: pick(L('自定义控制栏底色', 'Custom control bar colour'), locale),
            description: pick(L('下面几项在打开后生效。', 'The next fields apply while this is on.'), locale),
            checked: values()[KEY.barTintEnabled] === true,
            ariaLabel: pick(L('自定义控制栏底色', 'Custom control bar colour'), locale),
            onToggle: () => settings.set({ [KEY.barTintEnabled]: !(values()[KEY.barTintEnabled] === true) }),
        });
        lookSection.appendChild(line.root);
        barSub = subGroup(lookSection);
        loadGlyph(folium, line.glyphEl, 'palette');
        syncers.push(() => {
            const enabled = values()[KEY.barTintEnabled] === true;
            switchState(line.toggle, enabled);
            setSubOpen(barSub, enabled);
            if (islandRow) islandRow.dataset.disabled = String(!enabled);
            for (const control of [tintColor, tintOpacity, barBlur]) {
                if (!control) continue;
                control.root.dataset.disabled = String(!enabled);
                control.input.disabled = !enabled;
            }
        });
    }
    {
        const line = row({
            glyph: null,
            name: pick(L('按钮浮岛也用这个底色', 'Tint the button island too'), locale),
            description: pick(
                L('胶囊上方浮出的那排快捷按钮用同一组颜色和不透明度。', 'The quick buttons floating above the capsule use the same colour and opacity.'),
                locale,
            ),
            checked: values()[KEY.islandTint] !== false,
            ariaLabel: pick(L('按钮浮岛也用这个底色', 'Tint the button island too'), locale),
            onToggle: () => settings.set({ [KEY.islandTint]: !(values()[KEY.islandTint] !== false) }),
        });
        barSub.inner.appendChild(line.root);
        loadGlyph(folium, line.glyphEl, 'panels-top-left');
        islandRow = line.root;
        syncers.push(() => switchState(line.toggle, values()[KEY.islandTint] !== false));
    }
    {
        tintColor = colorRow({
            name: pick(L('控制栏底色', 'Control bar colour'), locale),
            description: pick(L('选一个颜色。', 'Pick a colour.'), locale),
            value: values()[KEY.barTint] || '#000000',
            ariaLabel: pick(L('控制栏底色', 'Control bar colour'), locale),
            onCommit: (next) => settings.set({ [KEY.barTint]: next }),
        });
        barSub.inner.appendChild(tintColor.root);
        syncers.push(() => {
            const current = String(values()[KEY.barTint] ?? '#000000').toLowerCase();
            if (tintColor.input.value !== current) tintColor.input.value = current;
        });
    }
    {
        tintOpacity = sliderRow({
            name: pick(L('控制栏不透明度', 'Control bar opacity'), locale),
            description: pick(L('0 是透明，100 是实色。', '0 is transparent, 100 is solid.'), locale),
            value: Number(values()[KEY.barTintOpacity]) || 0,
            min: 0,
            max: 100,
            step: 5,
            unit: '%',
            ariaLabel: pick(L('控制栏不透明度', 'Control bar opacity'), locale),
            onCommit: (next) => settings.set({ [KEY.barTintOpacity]: next }),
        });
        barSub.inner.appendChild(tintOpacity.root);
        syncers.push(() => {
            const current = Number(values()[KEY.barTintOpacity]) || 0;
            if (Number(tintOpacity.input.value) !== current) tintOpacity.input.value = String(current);
            tintOpacity.valueEl.textContent = `${Math.round(current)}%`;
        });
    }
    {
        barBlur = sliderRow({
            name: pick(L('控制栏背景模糊', 'Control bar blur'), locale),
            description: pick(L('胶囊自身的毛玻璃模糊，和命令面板那一项一致；0 为不模糊。', 'Backdrop blur on the capsule, matching the palette control; 0 disables blur.'), locale),
            value: Number(values()[KEY.barBlur]) || 0,
            min: 0,
            max: 40,
            step: 2,
            unit: 'px',
            ariaLabel: pick(L('控制栏背景模糊', 'Control bar blur'), locale),
            onCommit: (next) => settings.set({ [KEY.barBlur]: next }),
        });
        barSub.inner.appendChild(barBlur.root);
        syncers.push(() => {
            const current = Number(values()[KEY.barBlur]) || 0;
            if (Number(barBlur.input.value) !== current) barBlur.input.value = String(current);
            barBlur.valueEl.textContent = `${Math.round(current)}px`;
        });
    }

    let palettePinnedRow = null;
    let palettePinnedVisibleRow = null;
    let paletteBackdropRow = null;
    let paletteSub = null;
    const paletteControls = [];
    {
        const line = row({
            glyph: null,
            name: pick(L('显示置顶命令', 'Show pinned commands'), locale),
            description: pick(
                L('命令面板上方 / 下方那排置顶快捷命令；关掉后整排隐藏。', 'The row of pinned quick commands above / below the palette; turn it off to hide the whole row.'),
                locale,
            ),
            checked: values()[KEY.palettePinnedVisible] !== false,
            ariaLabel: pick(L('显示置顶命令', 'Show pinned commands'), locale),
            onToggle: () => settings.set({ [KEY.palettePinnedVisible]: values()[KEY.palettePinnedVisible] === false }),
        });
        lookSection.appendChild(line.root);
        loadGlyph(folium, line.glyphEl, 'rows-3');
        palettePinnedVisibleRow = line;
        syncers.push(() => switchState(line.toggle, values()[KEY.palettePinnedVisible] !== false));
    }
    {
        const line = row({
            glyph: null,
            name: pick(L('全屏遮罩', 'Backdrop scrim'), locale),
            description: pick(
                L('命令面板后面的全屏遮罩；关掉后不再压暗背景，也没有遮罩模糊。', 'The full-screen scrim behind the palette; turn it off to keep the page undimmed and unblurred.'),
                locale,
            ),
            checked: values()[KEY.paletteBackdropEnabled] !== false,
            ariaLabel: pick(L('全屏遮罩', 'Backdrop scrim'), locale),
            onToggle: () => settings.set({ [KEY.paletteBackdropEnabled]: values()[KEY.paletteBackdropEnabled] === false }),
        });
        lookSection.appendChild(line.root);
        loadGlyph(folium, line.glyphEl, 'square');
        paletteBackdropRow = line;
        syncers.push(() => switchState(line.toggle, values()[KEY.paletteBackdropEnabled] !== false));
    }
    {
        const line = row({
            glyph: null,
            name: pick(L('自定义命令面板背景', 'Custom command palette background'), locale),
            description: pick(L('下面几项在打开后生效。', 'The next fields apply while this is on.'), locale),
            checked: values()[KEY.paletteTintEnabled] === true,
            ariaLabel: pick(L('自定义命令面板背景', 'Custom command palette background'), locale),
            onToggle: () => settings.set({ [KEY.paletteTintEnabled]: !(values()[KEY.paletteTintEnabled] === true) }),
        });
        lookSection.appendChild(line.root);
        paletteSub = subGroup(lookSection);
        loadGlyph(folium, line.glyphEl, 'command');
        syncers.push(() => {
            const enabled = values()[KEY.paletteTintEnabled] === true;
            switchState(line.toggle, enabled);
            setSubOpen(paletteSub, enabled);
            if (palettePinnedRow) {
                palettePinnedRow.root.dataset.disabled = String(!enabled);
                palettePinnedRow.toggle.disabled = !enabled;
            }
            for (const control of paletteControls) {
                control.root.dataset.disabled = String(!enabled);
                control.input.disabled = !enabled;
            }
        });
    }
    {
        const line = row({
            glyph: null,
            name: pick(L('置顶命令也用这个底色', 'Tint pinned commands too'), locale),
            description: pick(
                L('命令面板上方 / 下方那排置顶快捷命令用同一组颜色、不透明度和模糊。', 'The row of pinned quick commands uses the same colour, opacity and blur.'),
                locale,
            ),
            checked: values()[KEY.palettePinnedTint] !== false,
            ariaLabel: pick(L('置顶命令也用这个底色', 'Tint pinned commands too'), locale),
            onToggle: () => settings.set({ [KEY.palettePinnedTint]: !(values()[KEY.palettePinnedTint] !== false) }),
        });
        paletteSub.inner.appendChild(line.root);
        loadGlyph(folium, line.glyphEl, 'pin');
        palettePinnedRow = line;
        syncers.push(() => switchState(line.toggle, values()[KEY.palettePinnedTint] !== false));
    }
    {
        const picker = colorRow({
            name: pick(L('命令面板底色', 'Command palette colour'), locale),
            description: pick(L('选一个颜色。', 'Pick a colour.'), locale),
            value: values()[KEY.paletteTint] || '#000000',
            ariaLabel: pick(L('命令面板底色', 'Command palette colour'), locale),
            onCommit: (next) => settings.set({ [KEY.paletteTint]: next }),
        });
        paletteSub.inner.appendChild(picker.root);
        paletteControls.push(picker);
        syncers.push(() => {
            const current = String(values()[KEY.paletteTint] ?? '#000000').toLowerCase();
            if (picker.input.value !== current) picker.input.value = current;
        });
    }
    const addPaletteSlider = (spec, target, controls) => {
        const label = pick(spec.name, locale);
        const slider = sliderRow({
            name: label,
            description: pick(spec.description, locale),
            value: Number(values()[spec.key]) || 0,
            min: spec.min,
            max: spec.max,
            step: spec.step,
            unit: spec.unit,
            ariaLabel: label,
            onCommit: (next) => settings.set({ [spec.key]: next }),
        });
        target.appendChild(slider.root);
        controls.push(slider);
        syncers.push(() => {
            const current = Number(values()[spec.key]) || 0;
            if (Number(slider.input.value) !== current) slider.input.value = String(current);
            slider.valueEl.textContent = `${Math.round(current)}${spec.unit}`;
        });
    };
    addPaletteSlider(
        {
            key: KEY.paletteTintOpacity,
            name: L('命令面板不透明度', 'Command palette opacity'),
            description: L('0 是透明，100 是实色。', '0 is transparent, 100 is solid.'),
            min: 0,
            max: 100,
            step: 5,
            unit: '%',
        },
        paletteSub.inner,
        paletteControls,
    );
    addPaletteSlider(
        {
            key: KEY.paletteBackdropOpacity,
            name: L('背景遮罩不透明度', 'Backdrop scrim opacity'),
            description: L('命令面板后方全屏遮罩的暗度，0 为完全透明。', 'Darkness of the full-screen backdrop behind the palette; 0 is clear.'),
            min: 0,
            max: 100,
            step: 5,
            unit: '%',
        },
        paletteSub.inner,
        paletteControls,
    );

    // The order the user asked for: our buttons, other mods' buttons, the host
    // slots, then the ordering list (which only lists shown buttons), layout and
    // appearance.
    root.append(ownSection, foreignSection, slotSection, orderSection, layoutSection, lookSection);

    root.appendChild(
        el(
            'div',
            'pbm-note',
            pick(
                L(
                    '其它模组的按钮、槽位和本模组按钮都只做显示 / 隐藏，隐藏后仍在运行；清单会记住出现过的按钮，模组停用后开关仍然保留。',
                    'Other mods\' buttons, the host slots and our own buttons are only shown or hidden; they keep running. The list remembers buttons it has seen, so switches stay after a mod stops.',
                ),
                locale,
            ),
        ),
    );

    const refreshAll = () => {
        syncers.forEach((syncer) => syncer());
        renderOrder();
        renderForeign();
    };

    container.appendChild(root);
    refreshAll();

    const offSettings = settings.onChange(refreshAll);
    const offCatalogue = manager.subscribe(refreshAll);
    const offSlots = slots.subscribe(refreshAll);

    return () => {
        finishDrag(true);
        offSlots?.();
        offSettings?.();
        offCatalogue?.();
        root.remove();
    };
};
