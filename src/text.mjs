// mods/control-bar-tweaks/src/text.mjs
// One place for the bilingual labels, the locale test and the best-effort
// names of the mods / host actions this mod can manage. Nothing here touches
// the DOM or the host API.

/** Folium label object: the host picks the language, so both keys are required. */
export const L = (zh, en) => ({ 'zh-CN': zh, en });

/** True for any Chinese UI locale (zh-CN, zh-TW, …). */
export const isChinese = (locale) => /^zh/i.test(String(locale || ''));

/** The text of a label for a locale, English when it is not Chinese. */
export const pick = (label, locale) => (isChinese(locale) ? label['zh-CN'] : label.en);

/** The host's current locale, read the same way builtin mods do. */
export const documentLocale = () => {
    if (typeof document === 'undefined') return 'en';
    return document.documentElement?.lang || (typeof navigator === 'undefined' ? 'en' : navigator.language) || 'en';
};

/**
 * Display names for the mods that commonly put a button on progress.trailing.
 * Unknown owners fall back to their id, so this table is only ever a bonus.
 */
export const OWNER_NAMES = {
    'heartbeat-mode': L('心动模式', 'Heartbeat mode'),
    'song-info': L('歌曲资料', 'Song info'),
    'song-comments': L('歌曲评论', 'Song comments'),
    'lyrics-list': L('歌词列表', 'Lyrics list'),
    'enhanced-remote-widget': L('增强小组件', 'Enhanced widget'),
    'more-progress-buttons': L('更多进度条按钮', 'More progress buttons'),
    'cloud-lyric-float': L('云端歌词浮层', 'Cloud lyric float'),
    'control-bar-tweaks': L('播放页优化', 'Playback page tweaks'),
    'progress-button-manager': L('进度条按钮管理', 'Progress button manager'),
};

/** The owner's display name, or the raw mod id when it is not in the table. */
export const ownerName = (owner, locale) => {
    const label = OWNER_NAMES[owner];
    return label ? pick(label, locale) : String(owner);
};

/** A readable fallback for an entry id whose button did not expose a title. */
export const entryLabel = (entry) => {
    const local = String(entry || '').split(':').pop() || String(entry || '');
    return local.replace(/[-_]+/g, ' ').trim();
};

/**
 * The host actions the two customizable control-bar slots can hold. The ids are
 * the host's (`data-ponder-slot`), and the names match the host's own picker.
 * An unknown id (a future host action) shows as the raw id.
 */
export const SLOT_ACTION_NAMES = {
    loop: L('循环模式', 'Repeat'),
    prev: L('上一首', 'Previous'),
    next: L('下一首', 'Next'),
    shuffle: L('随机播放', 'Shuffle'),
    like: L('喜爱', 'Like'),
    'lyrics-timeline': L('歌词时间轴', 'Lyrics timeline'),
    volume: L('音量', 'Volume'),
    queue: L('播放队列', 'Queue'),
    'song-wall': L('歌曲墙', 'Song wall'),
    'sleep-timer': L('定时关闭', 'Sleep timer'),
};

/** The display name of a host slot action. */
export const slotActionName = (action, locale) => {
    const label = SLOT_ACTION_NAMES[action];
    return label ? pick(label, locale) : String(action || '');
};
