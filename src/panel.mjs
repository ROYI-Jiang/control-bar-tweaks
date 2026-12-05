// mods/control-bar-tweaks/src/panel.mjs
// The settings panel. The host draws the card (title, description, border), so
// this file only builds the rows: our buttons, the host's two control slots,
// the width controls, the look controls and the list of other mods' buttons.
//
// Values still belong to the schema: every control writes through
// `settings.set`, and the panel repaints from `settings.onChange`, so a write
// the host normalises is shown as the host stored it.

import { OWN_BUTTONS } from './buttons.mjs?v=2.3.5';
import { KEY } from './schema.mjs?v=2.3.5';
import { EMPTY_FOREIGN_HINT, parseStringArray } from './foreign.mjs?v=2.3.5';
import { extraWidth } from './stretch.mjs?v=2.3.5';
import { resolveOrder } from './order.mjs?v=2.3.5';
import { L, entryLabel, ownerName, pick, slotActionName } from './text.mjs?v=2.3.5';

const CSS = `
.pbm { display: flex; flex-direction: column; gap: 14px; font-size: 12px; line-height: 1.45; color: var(--folium-primary, inherit); }
.pbm-group { display: flex; flex-direction: column; }
.pbm-head { display: flex; align-items: center; gap: 8px; margin: 0 0 2px; font-size: 11px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; opacity: .55; }
.pbm-head > .pbm-title { flex: 1; min-width: 0; }
.pbm-count { margin-left: auto; font-size: 10px; font-weight: 500; letter-spacing: 0; text-transform: none; opacity: .5; font-variant-numeric: tabular-nums; }
.pbm-refresh { all: unset; cursor: pointer; font-size: 11px; font-weight: 500; letter-spacing: 0; text-transform: none; opacity: .85; padding: 2px 8px; border-radius: 999px; background: color-mix(in srgb, var(--folium-primary, #fff) 8%, transparent); }
.pbm-refresh:hover, .pbm-refresh:focus-visible { opacity: 1; }
.pbm-row { display: flex; align-items: center; gap: 10px; padding: 7px 0; border-bottom: 1px solid color-mix(in srgb, var(--folium-primary, #fff) 8%, transparent); }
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
.pbm-control { display: flex; align-items: center; gap: 8px; flex: none; }
.pbm-value { min-width: 38px; text-align: right; font-size: 11px; opacity: .65; font-variant-numeric: tabular-nums; }
.pbm-range { width: 112px; accent-color: var(--folium-accent, #8b5cf6); background: transparent; }
.pbm-color { width: 34px; height: 22px; padding: 0; border: 1px solid color-mix(in srgb, var(--folium-primary, #fff) 20%, transparent); border-radius: 6px; background: transparent; cursor: pointer; }
.pbm-color::-webkit-color-swatch-wrapper { padding: 2px; }
.pbm-color::-webkit-color-swatch { border: 0; border-radius: 4px; }
.pbm-order { padding: 5px 0; }
.pbm-move { all: unset; box-sizing: border-box; width: 24px; height: 22px; display: inline-flex; align-items: center; justify-content: center; border-radius: 6px; cursor: pointer; background: color-mix(in srgb, var(--folium-primary, #fff) 8%, transparent); font-size: 12px; line-height: 1; }
.pbm-move:hover, .pbm-move:focus-visible { background: color-mix(in srgb, var(--folium-primary, #fff) 16%, transparent); }
.pbm-move:disabled { opacity: .25; cursor: default; }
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

/** One row of the order list: name on the left, up/down arrows on the right. */
const orderRow = ({ name, upLabel, downLabel, onMove }) => {
    const root = el('div', 'pbm-row pbm-order');
    const glyphEl = el('span', 'pbm-glyph');
    const meta = el('span', 'pbm-meta');
    meta.appendChild(el('span', 'pbm-name', name));
    const control = el('span', 'pbm-control');
    const up = el('button', 'pbm-move', '↑');
    up.type = 'button';
    up.setAttribute('aria-label', upLabel);
    up.addEventListener('click', (event) => {
        event.stopPropagation();
        onMove(-1);
    });
    const down = el('button', 'pbm-move', '↓');
    down.type = 'button';
    down.setAttribute('aria-label', downLabel);
    down.addEventListener('click', (event) => {
        event.stopPropagation();
        onMove(1);
    });
    control.append(up, down);
    root.append(glyphEl, meta, control);
    return { root, glyphEl, up, down };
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
    const orderBody = el('div', 'pbm-group');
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
                L('只列当前显示的按钮；关掉的按钮不参与排序，重新打开后回到原来的位置。', 'Only shown buttons are listed; switched-off ones keep their place and return there when switched on.'),
                locale,
            ),
        ),
    );

    const orderRows = [];
    let renderedOrder = null;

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
    const moveButton = (key, delta) => {
        // Move past the neighbouring *shown* button, so switched-off buttons
        // keep their stored slots.
        const list = orderList();
        const shown = list.filter(isShown);
        const shownIndex = shown.indexOf(key);
        const targetKey = shown[shownIndex + delta];
        if (shownIndex < 0 || targetKey === undefined) return;
        const next = [...list];
        const from = next.indexOf(key);
        const to = next.indexOf(targetKey);
        [next[from], next[to]] = [next[to], next[from]];
        settings.set({ [KEY.order]: JSON.stringify(next) });
    };
    const renderOrder = () => {
        const list = visibleOrder();
        const signature = list.join('|');
        if (signature !== renderedOrder) {
            renderedOrder = signature;
            orderBody.textContent = '';
            orderRows.length = 0;
            for (const key of list) {
                const line = orderRow({
                    name: orderName(key),
                    upLabel: pick(L('上移', 'Move up'), locale),
                    downLabel: pick(L('下移', 'Move down'), locale),
                    onMove: (delta) => moveButton(key, delta),
                });
                const glyphSource = orderGlyphSource(key);
                if (glyphSource.icon) loadGlyph(folium, line.glyphEl, glyphSource.icon);
                else if (glyphSource.badge) line.glyphEl.textContent = glyphSource.badge;
                orderBody.appendChild(line.root);
                orderRows.push(line);
            }
            orderEmpty.hidden = list.length > 0;
        }
        orderRows.forEach((line, index) => {
            line.up.disabled = index === 0;
            line.down.disabled = index === orderRows.length - 1;
        });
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
        loadGlyph(folium, line.glyphEl, 'move-horizontal');
        syncers.push(() => {
            const enabled = values()[KEY.stretchBar] !== false;
            switchState(line.toggle, enabled);
            if (extraSlider) {
                extraSlider.root.dataset.disabled = String(!enabled);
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
        layoutSection.appendChild(slider.root);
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
        layoutSection.appendChild(widthNote);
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

    // ---- appearance
    const lookSection = group(L('外观', 'Appearance'));
    let timeOpacity = null;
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
        loadGlyph(folium, line.glyphEl, 'clock-3');
        syncers.push(() => {
            const enabled = values()[KEY.timeColor] !== false;
            switchState(line.toggle, enabled);
            if (timeOpacity) {
                timeOpacity.root.dataset.disabled = String(!enabled);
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
        lookSection.appendChild(slider.root);
        timeOpacity = slider;
        syncers.push(() => {
            const current = Number(values()[KEY.timeColorOpacity]) || 0;
            if (Number(slider.input.value) !== current) slider.input.value = String(current);
            slider.valueEl.textContent = `${Math.round(current)}%`;
        });
    }

    let tintColor = null;
    let tintOpacity = null;
    let islandRow = null;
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
        loadGlyph(folium, line.glyphEl, 'palette');
        syncers.push(() => {
            switchState(line.toggle, values()[KEY.barTintEnabled] === true);
            const enabled = values()[KEY.barTintEnabled] === true;
            if (islandRow) islandRow.dataset.disabled = String(!enabled);
            for (const control of [tintColor, tintOpacity]) {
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
        lookSection.appendChild(line.root);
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
        lookSection.appendChild(tintColor.root);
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
        lookSection.appendChild(tintOpacity.root);
        syncers.push(() => {
            const current = Number(values()[KEY.barTintOpacity]) || 0;
            if (Number(tintOpacity.input.value) !== current) tintOpacity.input.value = String(current);
            tintOpacity.valueEl.textContent = `${Math.round(current)}%`;
        });
    }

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
        offSlots?.();
        offSettings?.();
        offCatalogue?.();
        root.remove();
    };
};
