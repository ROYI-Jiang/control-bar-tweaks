// mods/control-bar-tweaks/src/schema.mjs
// The one schema every stored value comes from: the host merges the defaults
// into what it reads and validates every write against it, so the buttons, the
// panel and the manager never keep a second copy of a default.
//
// The two bookkeeping fields are written by the mod itself (the catalogue of
// other mods' buttons and the hidden set). They are declared here because the
// host only persists what the schema describes; the panel draws the real form.

import { L } from './text.mjs?v=2.5.15';
import { OWN_BUTTONS, ownButtonSettings } from './buttons.mjs?v=2.5.15';
import { EMPTY_CATALOGUE, EMPTY_HIDDEN } from './foreign.mjs?v=2.5.15';

/** The order list starts empty: with no stored order, registration order is kept. */
export const EMPTY_ORDER = '[]';

export const GROUPS = {
    buttons: L('本模组按钮', 'My buttons'),
    hostSlots: L('控制栏按钮', 'Control bar buttons'),
    layout: L('布局', 'Layout'),
    look: L('外观', 'Appearance'),
    palette: L('命令面板', 'Command palette'),
    sidePanel: L('侧栏面板', 'Side panel'),
    sideLayout: L('侧栏面板布局', 'Side panel layout'),
    order: L('按钮顺序', 'Button order'),
    data: L('记录（自动维护）', 'Bookkeeping (automatic)'),
};

export const KEY = {
    hideWhenCollapsed: 'hideWhenCollapsed',
    stretchBar: 'stretchBar',
    barExtra: 'barExtra',
    paletteAboveBar: 'paletteAboveBar',
    slotPrimaryVisible: 'slotPrimaryVisible',
    slotSecondaryVisible: 'slotSecondaryVisible',
    timeColor: 'timeColor',
    timeColorOpacity: 'timeColorOpacity',
    playerPanelSettings: 'playerPanelSettings',
    barTintEnabled: 'barTintEnabled',
    barTint: 'barTint',
    barTintOpacity: 'barTintOpacity',
    barBlur: 'barBlur',
    followThemeColor: 'followThemeColor',
    hideOptionThumbnails: 'hideOptionThumbnails',
    mergeQuickRows: 'mergeQuickRows',
    islandTint: 'islandTint',
    paletteTintEnabled: 'paletteTintEnabled',
    palettePinnedVisible: 'palettePinnedVisible',
    palettePinnedTint: 'palettePinnedTint',
    paletteBackdropEnabled: 'paletteBackdropEnabled',
    paletteTint: 'paletteTint',
    paletteTintOpacity: 'paletteTintOpacity',
    paletteBlur: 'paletteBlur',
    paletteBackdropOpacity: 'paletteBackdropOpacity',
    panelToggleHideHint: 'panelToggleHideHint',
    panelToggleTintEnabled: 'panelToggleTintEnabled',
    panelToggleTint: 'panelToggleTint',
    panelToggleTintOpacity: 'panelToggleTintOpacity',
    panelToggleBlur: 'panelToggleBlur',
    sidePanelWidthEnabled: 'sidePanelWidthEnabled',
    sidePanelWidth: 'sidePanelWidth',
    sidePanelTintEnabled: 'sidePanelTintEnabled',
    sidePanelTint: 'sidePanelTint',
    sidePanelTintOpacity: 'sidePanelTintOpacity',
    sideTabHidden: 'sideTabHidden',
    sideTabCatalog: 'sideTabCatalog',
    sideTabOrder: 'sideTabOrder',
    sidePanelBlur: 'sidePanelBlur',
    order: 'buttonOrder',
    slotPrimaryAction: 'slotPrimaryAction',
    slotSecondaryAction: 'slotSecondaryAction',
    catalogue: 'foreignCatalog',
    hidden: 'foreignHidden',
};

/** The side panel's always-present tabs, in their host order. The source tab
 *  (`local` / `navi` / `onlineLyrics`) and tabs of other mods are discovered
 *  from the rendered tab bar (see sideTabs.mjs). */
export const SIDE_TABS = [
    { id: 'cover', label: L('封面', 'Cover'), icon: 'image', description: L('', '') },
    { id: 'controls', label: L('控制', 'Controls'), icon: 'sliders-horizontal', description: L('', '') },
    { id: 'queue', label: L('队列', 'Queue'), icon: 'list', description: L('', '') },
    { id: 'account', label: L('账号', 'Account'), icon: 'user', description: L('', '') },
];
export const SIDE_TAB_IDS = SIDE_TABS.map((tab) => tab.id);

/** Stored tab order as ids: unknown ids dropped, missing ones inserted where
 *  they sit in `knownIds` (the rendered DOM order) rather than at the end. */
export const resolveSideTabOrder = (raw, knownIds = SIDE_TAB_IDS) => {
    let parsed = [];
    if (Array.isArray(raw)) parsed = raw;
    else {
        try {
            const value = JSON.parse(String(raw ?? ''));
            if (Array.isArray(value)) parsed = value;
        } catch {
            parsed = [];
        }
    }
    const known = new Set(knownIds);
    const out = [];
    for (const id of parsed) {
        if (typeof id === 'string' && known.has(id) && !out.includes(id)) out.push(id);
    }
    for (const id of knownIds) {
        if (out.includes(id)) continue;
        const knownIndex = knownIds.indexOf(id);
        const insertAt = out.findIndex((other) => knownIds.indexOf(other) > knownIndex);
        if (insertAt < 0) out.push(id);
        else out.splice(insertAt, 0, id);
    }
    return out;
};

export const createSettingsSchema = () => [
    ...OWN_BUTTONS.map((def) => ({
        key: def.setting,
        type: 'boolean',
        label: def.label,
        description: def.description,
        group: GROUPS.buttons,
        defaultValue: def.defaultOn === true,
    })),
    {
        key: KEY.hideWhenCollapsed,
        type: 'boolean',
        label: L('收起的胶囊里不显示', 'Hide in the collapsed capsule'),
        description: L('', ''),
        group: GROUPS.buttons,
        defaultValue: false,
    },
    {
        key: KEY.playerPanelSettings,
        type: 'boolean',
        label: L('播放页设置', 'Playback settings'),
        description: L('在播放器面板中显示本模组设置标签页；关掉即移除。', "Shows this mod's settings tab in the player panel; turn it off to remove it."),
        group: GROUPS.sidePanel,
        defaultValue: true,
    },
    {
        key: KEY.stretchBar,
        type: 'boolean',
        label: L('拉长进度条', 'Lengthen the progress bar'),
        description: L('', ''),
        group: GROUPS.layout,
        defaultValue: true,
    },
    {
        key: KEY.barExtra,
        type: 'number',
        label: L('额外加宽', 'Extra width'),
        description: L('', ''),
        group: GROUPS.layout,
        min: 0,
        max: 200,
        step: 4,
        defaultValue: 0,
    },
    {
        key: KEY.mergeQuickRows,
        type: 'boolean',
        label: L('把「歌词样式」「背景类型」「场景」合并为一行', 'Merge lyrics style / background type / scene into one row'),
        description: L('', ''),
        group: GROUPS.layout,
        defaultValue: false,
    },
    {
        key: KEY.paletteAboveBar,
        type: 'boolean',
        label: L('命令面板在控制栏上方打开', 'Open command palette above the bar'),
        description: L('', ''),
        group: GROUPS.palette,
        defaultValue: false,
    },
    {
        key: KEY.slotPrimaryVisible,
        type: 'boolean',
        label: L('主槽位', 'Primary slot'),
        description: L('', ''),
        group: GROUPS.hostSlots,
        defaultValue: true,
    },
    {
        key: KEY.slotSecondaryVisible,
        type: 'boolean',
        label: L('次槽位', 'Secondary slot'),
        description: L('', ''),
        group: GROUPS.hostSlots,
        defaultValue: true,
    },
    {
        key: KEY.followThemeColor,
        type: 'boolean',
        label: L('主题色跟随全局主题', 'Follow the global theme colour'),
        description: L('', ''),
        group: GROUPS.look,
        defaultValue: false,
    },
    {
        key: KEY.hideOptionThumbnails,
        type: 'boolean',
        label: L('隐藏「歌词样式」「背景类型」「场景」缩略图', 'Hide option thumbnails (lyrics style / background type / scene)'),
        description: L('', ''),
        group: GROUPS.look,
        defaultValue: false,
    },
    {
        key: KEY.timeColor,
        type: 'boolean',
        label: L('时间用标题色', 'Time in the title colour'),
        description: L('', ''),
        group: GROUPS.look,
        defaultValue: true,
    },
    {
        key: KEY.timeColorOpacity,
        type: 'number',
        label: L('标题色不透明度', 'Title colour opacity'),
        description: L('', ''),
        group: GROUPS.look,
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 80,
    },
    {
        key: KEY.barTintEnabled,
        type: 'boolean',
        label: L('自定义控制栏底色', 'Custom control bar colour'),
        description: L('', ''),
        group: GROUPS.look,
        defaultValue: false,
    },
    {
        key: KEY.barTint,
        type: 'color',
        label: L('控制栏底色', 'Control bar colour'),
        group: GROUPS.look,
        defaultValue: '#000000',
    },
    {
        key: KEY.barTintOpacity,
        type: 'number',
        label: L('控制栏不透明度', 'Control bar opacity'),
        description: L('', ''),
        group: GROUPS.look,
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 30,
    },
    {
        key: KEY.barBlur,
        type: 'number',
        label: L('控制栏背景模糊', 'Control bar blur'),
        description: L('', ''),
        group: GROUPS.look,
        min: 0,
        max: 40,
        step: 2,
        defaultValue: 16,
    },
    {
        key: KEY.islandTint,
        type: 'boolean',
        label: L('按钮浮岛也用这个底色', 'Tint the button island too'),
        description: L('', ''),
        group: GROUPS.look,
        defaultValue: true,
    },
    {
        key: KEY.paletteTintEnabled,
        type: 'boolean',
        label: L('自定义命令面板背景', 'Custom command palette background'),
        description: L('', ''),
        group: GROUPS.look,
        defaultValue: false,
    },
    {
        key: KEY.palettePinnedVisible,
        type: 'boolean',
        label: L('显示置顶命令', 'Show pinned commands'),
        description: L('', ''),
        group: GROUPS.palette,
        defaultValue: true,
    },
    {
        key: KEY.paletteBackdropEnabled,
        type: 'boolean',
        label: L('全屏遮罩', 'Backdrop scrim'),
        description: L('', ''),
        group: GROUPS.palette,
        defaultValue: true,
    },
    {
        key: KEY.palettePinnedTint,
        type: 'boolean',
        label: L('置顶命令也用这个底色', 'Tint pinned commands too'),
        description: L('', ''),
        group: GROUPS.palette,
        defaultValue: true,
    },
    {
        key: KEY.paletteTint,
        type: 'color',
        label: L('命令面板底色', 'Command palette colour'),
        group: GROUPS.palette,
        defaultValue: '#000000',
    },
    {
        key: KEY.paletteTintOpacity,
        type: 'number',
        label: L('命令面板不透明度', 'Command palette opacity'),
        description: L('', ''),
        group: GROUPS.palette,
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 70,
    },
    {
        key: KEY.paletteBlur,
        type: 'number',
        label: L('命令面板背景模糊', 'Command palette blur'),
        description: L('', ''),
        group: GROUPS.palette,
        min: 0,
        max: 40,
        step: 2,
        defaultValue: 16,
    },
    {
        key: KEY.paletteBackdropOpacity,
        type: 'number',
        label: L('背景遮罩不透明度', 'Backdrop scrim opacity'),
        description: L('', ''),
        group: GROUPS.palette,
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 50,
    },
    {
        key: KEY.panelToggleHideHint,
        type: 'boolean',
        label: L('隐藏侧栏按钮悬停提示', 'Hide side-panel hover hint'),
        description: L('', ''),
        group: GROUPS.sidePanel,
        defaultValue: false,
    },
    {
        key: KEY.sideTabHidden,
        type: 'text',
        label: L('隐藏的侧栏标签', 'Hidden side-panel tabs'),
        description: L('', ''),
        group: GROUPS.sidePanel,
        defaultValue: '[]',
    },
    {
        key: KEY.sideTabCatalog,
        type: 'text',
        label: L('侧栏标签清单（自动维护）', 'Side-panel tab catalogue (automatic)'),
        description: L('', ''),
        group: GROUPS.sidePanel,
        defaultValue: '[]',
    },
    {
        key: KEY.sideTabOrder,
        type: 'text',
        label: L('侧栏标签顺序', 'Side-panel tab order'),
        description: L('', ''),
        group: GROUPS.sidePanel,
        defaultValue: '[]',
    },
    {
        key: KEY.panelToggleTintEnabled,
        type: 'boolean',
        label: L('自定义侧栏按钮底色', 'Custom side-panel toggle colour'),
        description: L('', ''),
        group: GROUPS.sidePanel,
        defaultValue: false,
    },
    {
        key: KEY.panelToggleTint,
        type: 'color',
        label: L('侧栏按钮底色', 'Side-panel toggle colour'),
        group: GROUPS.sidePanel,
        defaultValue: '#000000',
    },
    {
        key: KEY.panelToggleTintOpacity,
        type: 'number',
        label: L('侧栏按钮不透明度', 'Side-panel toggle opacity'),
        description: L('', ''),
        group: GROUPS.sidePanel,
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 0,
    },
    {
        key: KEY.panelToggleBlur,
        type: 'number',
        label: L('侧栏按钮背景模糊', 'Side-panel toggle blur'),
        description: L('', ''),
        group: GROUPS.sidePanel,
        min: 0,
        max: 40,
        step: 2,
        defaultValue: 16,
    },
    {
        key: KEY.sidePanelWidthEnabled,
        type: 'boolean',
        label: L('自定义侧栏面板宽度', 'Custom side-panel width'),
        description: L('', ''),
        group: GROUPS.sidePanel,
        defaultValue: false,
    },
    {
        key: KEY.sidePanelWidth,
        type: 'number',
        label: L('侧栏面板宽度', 'Side-panel width'),
        description: L('', ''),
        group: GROUPS.sidePanel,
        min: 280,
        max: 640,
        step: 10,
        defaultValue: 360,
    },
    {
        key: KEY.sidePanelTintEnabled,
        type: 'boolean',
        label: L('自定义侧栏面板背景', 'Custom side-panel background'),
        description: L('', ''),
        group: GROUPS.sidePanel,
        defaultValue: false,
    },
    {
        key: KEY.sidePanelTint,
        type: 'color',
        label: L('侧栏面板底色', 'Side-panel colour'),
        group: GROUPS.sidePanel,
        defaultValue: '#000000',
    },
    {
        key: KEY.sidePanelTintOpacity,
        type: 'number',
        label: L('侧栏面板不透明度', 'Side-panel opacity'),
        description: L('', ''),
        group: GROUPS.sidePanel,
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 70,
    },
    {
        key: KEY.sidePanelBlur,
        type: 'number',
        label: L('侧栏面板背景模糊', 'Side-panel blur'),
        description: L('', ''),
        group: GROUPS.sidePanel,
        min: 0,
        max: 40,
        step: 2,
        defaultValue: 16,
    },
    {
        key: KEY.order,
        type: 'text',
        label: L('按钮顺序', 'Button order'),
        description: L('', ''),
        group: GROUPS.order,
        defaultValue: EMPTY_ORDER,
    },
    {
        key: KEY.slotPrimaryAction,
        type: 'text',
        label: L('主槽位动作', 'Primary slot action'),
        description: L('', ''),
        group: GROUPS.data,
        defaultValue: '',
    },
    {
        key: KEY.slotSecondaryAction,
        type: 'text',
        label: L('次槽位动作', 'Secondary slot action'),
        description: L('', ''),
        group: GROUPS.data,
        defaultValue: '',
    },
    {
        key: KEY.catalogue,
        type: 'text',
        label: L('其它模组的按钮清单', 'Buttons from other mods'),
        description: L('', ''),
        group: GROUPS.data,
        defaultValue: EMPTY_CATALOGUE,
    },
    {
        key: KEY.hidden,
        type: 'text',
        label: L('隐藏的按钮', 'Hidden buttons'),
        description: L('', ''),
        group: GROUPS.data,
        defaultValue: EMPTY_HIDDEN,
    },
];

/** The schema's defaults as a plain table (the host is still the one merging them). */
export const DEFAULTS = Object.freeze({
    ...Object.fromEntries(OWN_BUTTONS.map((def) => [def.setting, def.defaultOn === true])),
    [KEY.hideWhenCollapsed]: false,
    [KEY.stretchBar]: true,
    [KEY.barExtra]: 0,
    [KEY.paletteAboveBar]: false,
    [KEY.slotPrimaryVisible]: true,
    [KEY.slotSecondaryVisible]: true,
    [KEY.timeColor]: true,
    [KEY.timeColorOpacity]: 80,
    [KEY.playerPanelSettings]: true,
    [KEY.followThemeColor]: false,
    [KEY.hideOptionThumbnails]: false,
    [KEY.mergeQuickRows]: false,
    [KEY.barTintEnabled]: false,
    [KEY.barTint]: '#000000',
    [KEY.barTintOpacity]: 30,
    [KEY.barBlur]: 16,
    [KEY.islandTint]: true,
    [KEY.paletteTintEnabled]: false,
    [KEY.palettePinnedVisible]: true,
    [KEY.palettePinnedTint]: true,
    [KEY.paletteBackdropEnabled]: true,
    [KEY.paletteTint]: '#000000',
    [KEY.paletteTintOpacity]: 70,
    [KEY.paletteBlur]: 16,
    [KEY.paletteBackdropOpacity]: 50,
    [KEY.panelToggleHideHint]: false,
    [KEY.panelToggleTintEnabled]: false,
    [KEY.panelToggleTint]: '#000000',
    [KEY.panelToggleTintOpacity]: 0,
    [KEY.panelToggleBlur]: 16,
    [KEY.sidePanelWidthEnabled]: false,
    [KEY.sidePanelWidth]: 360,
    [KEY.sidePanelTintEnabled]: false,
    [KEY.sidePanelTint]: '#000000',
    [KEY.sidePanelTintOpacity]: 70,
    [KEY.sideTabHidden]: '[]',
    [KEY.sideTabCatalog]: '[]',
    [KEY.sideTabOrder]: '[]',
    [KEY.sidePanelBlur]: 16,
    [KEY.order]: EMPTY_ORDER,
    [KEY.slotPrimaryAction]: '',
    [KEY.slotSecondaryAction]: '',
    [KEY.catalogue]: EMPTY_CATALOGUE,
    [KEY.hidden]: EMPTY_HIDDEN,
});

/** Every key the mod's own code may write, for the offline verifier. */
export const SCHEMA_KEYS = Object.keys(DEFAULTS);
export const OWN_SETTING_KEYS = ownButtonSettings();
