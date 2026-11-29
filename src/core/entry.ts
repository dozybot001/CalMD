// 入口参数：从别的网站（如产品介绍页）进来时，地址里可以带 ?theme=light|dark&lang=en|zh，
// 让阅读器一打开就是对方页面的明暗和语言
import type { Lang } from './i18n';
import type { ReaderPrefs, ThemeId } from './storage';

export interface EntryParams {
  theme?: 'light' | 'dark';
  lang?: Lang;
}

const DARK_THEMES: readonly ThemeId[] = ['mist', 'ink'];

/** 只认规定的取值，其余一律忽略 */
export function readEntryParams(search: string): EntryParams {
  const params = new URLSearchParams(search);
  const theme = params.get('theme');
  const lang = params.get('lang');
  const entry: EntryParams = {};
  if (theme === 'light' || theme === 'dark') entry.theme = theme;
  if (lang === 'zh' || lang === 'en') entry.lang = lang;
  return entry;
}

/** 已选的主题明暗相符就保留；不相符时换成那一侧的默认主题（素纸 / 微墨），和按 D 切换的结果一样 */
export function applyEntryParams(prefs: ReaderPrefs, entry: EntryParams): ReaderPrefs {
  const next = { ...prefs };
  if (entry.lang) next.lang = entry.lang;
  if (entry.theme) {
    const isDark = DARK_THEMES.includes(prefs.theme);
    if (entry.theme === 'dark' && !isDark) next.theme = 'mist';
    if (entry.theme === 'light' && isDark) next.theme = 'paper';
  }
  return next;
}

/** 参数存进偏好以后从地址里去掉：刷新或收藏这个地址时，不再盖掉用户后来自己选的主题和语言 */
export function stripEntryParams(href: string): string {
  const url = new URL(href);
  if (!url.searchParams.has('theme') && !url.searchParams.has('lang')) return href;
  url.searchParams.delete('theme');
  url.searchParams.delete('lang');
  return url.toString();
}
