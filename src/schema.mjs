// mods/control-bar-tweaks/src/schema.mjs
// The one schema every stored value comes from: the host merges the defaults
// into what it reads and validates every write against it, so the buttons, the
// panel and the manager never keep a second copy of a default.
//
// The two bookkeeping fields are written by the mod itself (the catalogue of
// other mods' buttons and the hidden set). They are declared here because the
// host only persists what the schema describes; the panel draws the real form.

import { L } from './text.mjs?v=2.4.3';
import { OWN_BUTTONS, ownButtonSettings } from './buttons.mjs?v=2.4.3';
import { EMPTY_CATALOGUE, EMPTY_HIDDEN } from './foreign.mjs?v=2.4.3';

/** The order list starts empty: with no stored order, registration order is kept. */
export const EMPTY_ORDER = '[]';

export const GROUPS = {
    buttons: L('本模组按钮', 'My buttons'),
    hostSlots: L('控制栏按钮', 'Control bar buttons'),
    layout: L('布局', 'Layout'),
    look: L('外观', 'Appearance'),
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
    islandTint: 'islandTint',
    paletteTintEnabled: 'paletteTintEnabled',
    palettePinnedVisible: 'palettePinnedVisible',
    palettePinnedTint: 'palettePinnedTint',
    paletteBackdropEnabled: 'paletteBackdropEnabled',
    paletteTint: 'paletteTint',
    paletteTintOpacity: 'paletteTintOpacity',
    paletteBackdropOpacity: 'paletteBackdropOpacity',
    order: 'buttonOrder',
    slotPrimaryAction: 'slotPrimaryAction',
    slotSecondaryAction: 'slotSecondaryAction',
    catalogue: 'foreignCatalog',
    hidden: 'foreignHidden',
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
        description: L(
            '收起状态的悬浮胶囊很窄，打开这一项能少占一点进度条的长度。',
            'The collapsed floating capsule is narrow; this keeps the buttons out of it.',
        ),
        group: GROUPS.buttons,
        defaultValue: false,
    },
    {
        key: KEY.playerPanelSettings,
        type: 'boolean',
        label: L('在播放器菜单中添加模组设置', 'Add mod settings to the player panel'),
        description: L('打开后，本模组设置会作为播放器面板里的一个标签页；关掉即移除。', "Adds this mod's settings as a player-panel tab; turning it off removes the tab."),
        group: GROUPS.layout,
        defaultValue: true,
    },
    {
        key: KEY.stretchBar,
        type: 'boolean',
        label: L('拉长进度条', 'Lengthen the progress bar'),
        description: L(
            '按按钮清单里开启的项（含其它模组的）加宽悬浮胶囊，把轨道长度补回来；不随胶囊收起、展开变化。',
            'Widen the capsule by every switched-on button, other mods\' included; it does not change when the capsule collapses.',
        ),
        group: GROUPS.layout,
        defaultValue: true,
    },
    {
        key: KEY.barExtra,
        type: 'number',
        label: L('额外加宽', 'Extra width'),
        description: L(
            '在上面算出的宽度之外再加这么多。和别的模组抢同一个变量时，也能用它手动调。',
            'Added on top of the computed width, for fine tuning when another mod wants the same variable.',
        ),
        group: GROUPS.layout,
        min: 0,
        max: 200,
        step: 4,
        defaultValue: 0,
    },
    {
        key: KEY.paletteAboveBar,
        type: 'boolean',
        label: L('命令面板在控制栏上方打开', 'Open command palette above the bar'),
        description: L(
            '打开命令面板时不隐藏控制栏胶囊，并把命令面板停在控制栏正上方。',
            'Keep the control bar visible when the command palette opens, anchored right above the bar.',
        ),
        group: GROUPS.layout,
        defaultValue: false,
    },
    {
        key: KEY.slotPrimaryVisible,
        type: 'boolean',
        label: L('主槽位', 'Primary slot'),
        description: L(
            '进度条右侧第一个自定义按钮（默认是循环模式）。关掉后不显示。',
            'The first custom button on the right of the bar (repeat by default). Turn it off to hide it.',
        ),
        group: GROUPS.hostSlots,
        defaultValue: true,
    },
    {
        key: KEY.slotSecondaryVisible,
        type: 'boolean',
        label: L('次槽位', 'Secondary slot'),
        description: L(
            '进度条右侧第二个自定义按钮（默认是歌词时间轴）。关掉后不显示。',
            'The second custom button on the right of the bar (lyrics timeline by default). Turn it off to hide it.',
        ),
        group: GROUPS.hostSlots,
        defaultValue: true,
    },
    {
        key: KEY.timeColor,
        type: 'boolean',
        label: L('时间用标题色', 'Time in the title colour'),
        description: L(
            '把进度条两端的当前时间 / 总时长换成标题的颜色，替换宿主默认的次级色；不透明度由下面的滑杆调。',
            'Draws the current time and the duration in the title colour instead of the host secondary colour; the slider below sets its opacity.',
        ),
        group: GROUPS.look,
        defaultValue: true,
    },
    {
        key: KEY.timeColorOpacity,
        type: 'number',
        label: L('标题色不透明度', 'Title colour opacity'),
        description: L('0 是透明，100 是和标题完全一样的颜色。', '0 is transparent, 100 is the title colour itself.'),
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
        description: L(
            '用自己的颜色替换悬浮胶囊的底色（下面两项只在打开时生效）。',
            'Replaces the floating capsule background with a colour of your own (the next two fields apply while this is on).',
        ),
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
        description: L('0 是透明，100 是实色。', '0 is transparent, 100 is solid.'),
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
        description: L('胶囊自身的毛玻璃模糊，和命令面板那一项一致；0 为不模糊。', 'Backdrop blur on the capsule, matching the palette control; 0 disables blur.'),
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
        description: L(
            '胶囊上方浮出的那排快捷按钮（浮岛）用同一组颜色和不透明度。',
            'The row of quick buttons floating above the capsule uses the same colour and opacity.',
        ),
        group: GROUPS.look,
        defaultValue: true,
    },
    {
        key: KEY.paletteTintEnabled,
        type: 'boolean',
        label: L('自定义命令面板背景', 'Custom command palette background'),
        description: L(
            '替换命令面板的底色、毛玻璃模糊和全屏遮罩样式（下面几项只在打开时生效）。',
            'Customises the command palette background, blur and backdrop scrim (the next fields apply while this is on).',
        ),
        group: GROUPS.look,
        defaultValue: false,
    },
    {
        key: KEY.palettePinnedVisible,
        type: 'boolean',
        label: L('显示置顶命令', 'Show pinned commands'),
        description: L(
            '命令面板上方 / 下方那排置顶快捷命令；关掉后整排隐藏。',
            'The row of pinned quick commands above / below the palette; turn it off to hide the whole row.',
        ),
        group: GROUPS.look,
        defaultValue: true,
    },
    {
        key: KEY.paletteBackdropEnabled,
        type: 'boolean',
        label: L('全屏遮罩', 'Backdrop scrim'),
        description: L(
            '命令面板后面的全屏遮罩；关掉后不再压暗背景，也没有遮罩模糊。',
            'The full-screen scrim behind the palette; turn it off to keep the page undimmed and unblurred.',
        ),
        group: GROUPS.look,
        defaultValue: true,
    },
    {
        key: KEY.palettePinnedTint,
        type: 'boolean',
        label: L('置顶命令也用这个底色', 'Tint pinned commands too'),
        description: L(
            '命令面板上方 / 下方那排置顶快捷命令用同一组颜色、不透明度和模糊。',
            'The row of pinned quick commands uses the same colour, opacity and blur.',
        ),
        group: GROUPS.look,
        defaultValue: true,
    },
    {
        key: KEY.paletteTint,
        type: 'color',
        label: L('命令面板底色', 'Command palette colour'),
        group: GROUPS.look,
        defaultValue: '#000000',
    },
    {
        key: KEY.paletteTintOpacity,
        type: 'number',
        label: L('命令面板不透明度', 'Command palette opacity'),
        description: L('0 是透明，100 是实色。', '0 is transparent, 100 is solid.'),
        group: GROUPS.look,
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 70,
    },
    {
        key: KEY.paletteBackdropOpacity,
        type: 'number',
        label: L('背景遮罩不透明度', 'Backdrop scrim opacity'),
        description: L('命令面板后方全屏遮罩的暗度，0 为完全透明。', 'Darkness of the full-screen backdrop behind the palette; 0 is clear.'),
        group: GROUPS.look,
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 50,
    },
    {
        key: KEY.order,
        type: 'text',
        label: L('按钮顺序', 'Button order'),
        description: L('由「按钮顺序」里的拖动排序维护，不需要手动改。', 'Maintained by drag reordering in Button order; no need to edit it by hand.'),
        group: GROUPS.order,
        defaultValue: EMPTY_ORDER,
    },
    {
        key: KEY.slotPrimaryAction,
        type: 'text',
        label: L('主槽位动作', 'Primary slot action'),
        description: L('由模组自动记录，不需要手动改。', 'Recorded by the mod; no need to edit it by hand.'),
        group: GROUPS.data,
        defaultValue: '',
    },
    {
        key: KEY.slotSecondaryAction,
        type: 'text',
        label: L('次槽位动作', 'Secondary slot action'),
        description: L('由模组自动记录，不需要手动改。', 'Recorded by the mod; no need to edit it by hand.'),
        group: GROUPS.data,
        defaultValue: '',
    },
    {
        key: KEY.catalogue,
        type: 'text',
        label: L('其它模组的按钮清单', 'Buttons from other mods'),
        description: L('由模组自动维护，不需要手动改。', 'Maintained by the mod; no need to edit it by hand.'),
        group: GROUPS.data,
        defaultValue: EMPTY_CATALOGUE,
    },
    {
        key: KEY.hidden,
        type: 'text',
        label: L('隐藏的按钮', 'Hidden buttons'),
        description: L('由模组自动维护，不需要手动改。', 'Maintained by the mod; no need to edit it by hand.'),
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
    [KEY.paletteBackdropOpacity]: 50,
    [KEY.order]: EMPTY_ORDER,
    [KEY.slotPrimaryAction]: '',
    [KEY.slotSecondaryAction]: '',
    [KEY.catalogue]: EMPTY_CATALOGUE,
    [KEY.hidden]: EMPTY_HIDDEN,
});

/** Every key the mod's own code may write, for the offline verifier. */
export const SCHEMA_KEYS = Object.keys(DEFAULTS);
export const OWN_SETTING_KEYS = ownButtonSettings();
