// 应用状态、阅读偏好常量与文案读取
import { applyEntryParams, readEntryParams } from '../core/entry';
import { dictionaries, type Messages } from '../core/i18n';
import type { LegalDocId } from '../core/legal';
import type { TocItem } from '../core/markdown';
import type { DocumentBundle, LocalDoc } from '../core/files';
import {
  loadPrefs,
  savePrefs,
  type FontId,
  type LineHeightId,
  type MeasureId,
  type ReaderPrefs,
  type RecentDoc,
  type ThemeId,
} from '../core/storage';

export const MEASURE_ORDER: MeasureId[] = ['compact', 'narrow', 'standard', 'wide', 'full'];
export const MEASURE_MAP: Record<MeasureId, string> = {
  compact: '56ch',
  narrow: '64ch',
  standard: '74ch',
  wide: '92ch',
  full: 'min(1200px, 100%)',
};

export const LINE_HEIGHT_ORDER: LineHeightId[] = ['tight', 'normal', 'relaxed'];
export const LINE_HEIGHT_MAP: Record<LineHeightId, number> = {
  tight: 1.62,
  normal: 1.82,
  relaxed: 2.05,
};

export const FONT_ORDER: FontId[] = ['serif', 'sans', 'mono'];
export const THEME_ORDER: ThemeId[] = ['paper', 'sepia', 'mist', 'ink'];

/** 关于弹窗里显示的内容：关于页本身，或一份协议全文 */
export type AboutView = 'about' | LegalDocId;

export interface AppState {
  prefs: ReaderPrefs;
  view: 'landing' | 'reader';
  bundle: DocumentBundle | null;
  activeDoc: LocalDoc | null;
  recentDocs: RecentDoc[];
  toc: TocItem[];
  drawerOpen: boolean;
  drawerTab: 'toc' | 'files';
  settingsOpen: boolean;
  pasteOpen: boolean;
  shortcutsOpen: boolean;
  aboutOpen: boolean;
  aboutView: AboutView;
  chromeHidden: boolean;
  isFullscreen: boolean;
  lastScrollY: number;
  wordCount: number;
  readingMinutes: number;
  hasMermaid: boolean;
  lastLightTheme: ThemeId;
  lastDarkTheme: ThemeId;
}

// 地址里带了合法的主题、语言参数时，以它为准并存下来
const initialPrefs = applyEntryParams(loadPrefs(), readEntryParams(window.location.search));
export const state: AppState = {
  prefs: initialPrefs,
  view: 'landing',
  bundle: null,
  activeDoc: null,
  recentDocs: [],
  toc: [],
  drawerOpen: false,
  drawerTab: 'toc',
  settingsOpen: false,
  pasteOpen: false,
  shortcutsOpen: false,
  aboutOpen: false,
  aboutView: 'about',
  chromeHidden: false,
  isFullscreen: false,
  lastScrollY: 0,
  wordCount: 0,
  readingMinutes: 0,
  hasMermaid: false,
  lastLightTheme:
    initialPrefs.theme === 'paper' || initialPrefs.theme === 'sepia' ? initialPrefs.theme : 'paper',
  lastDarkTheme:
    initialPrefs.theme === 'mist' || initialPrefs.theme === 'ink' ? initialPrefs.theme : 'mist',
};

export function t(): Messages {
  return dictionaries[state.prefs.lang];
}

export function isDarkTheme(theme: ThemeId): boolean {
  return theme === 'mist' || theme === 'ink';
}

export function getThemeLabel(theme: ThemeId): string {
  const m = t();
  if (theme === 'paper') return m.themePaper;
  if (theme === 'sepia') return m.themeSepia;
  if (theme === 'mist') return m.themeMist;
  return m.themeInk;
}

export function getMeasureLabel(measure: MeasureId): string {
  const m = t();
  if (measure === 'compact') return m.measureCompact;
  if (measure === 'narrow') return m.measureNarrow;
  if (measure === 'standard') return m.measureStandard;
  if (measure === 'wide') return m.measureWide;
  return m.measureFull;
}

export function getLineHeightLabel(lh: LineHeightId): string {
  const m = t();
  if (lh === 'tight') return m.lhTight;
  if (lh === 'relaxed') return m.lhRelaxed;
  return m.lhNormal;
}

export function getFontLabel(font: FontId): string {
  const m = t();
  if (font === 'serif') return m.fontSerif;
  if (font === 'sans') return m.fontSans;
  return m.fontMono;
}

export function applyPrefsToDocument(): void {
  const root = document.documentElement;
  root.lang = state.prefs.lang === 'zh' ? 'zh-CN' : 'en';
  root.dataset.theme = state.prefs.theme;
  root.dataset.font = state.prefs.font;
  root.style.removeProperty('background-color');
  root.style.colorScheme = isDarkTheme(state.prefs.theme) ? 'dark' : 'light';
  root.style.setProperty('--reader-size', `${state.prefs.fontSize}px`);
  root.style.setProperty('--reader-line-height', String(LINE_HEIGHT_MAP[state.prefs.lineHeight]));
  root.style.setProperty('--reader-measure', MEASURE_MAP[state.prefs.measure]);
  document.body.classList.toggle('focus-mode', state.prefs.focusMode);
  if (isDarkTheme(state.prefs.theme)) {
    state.lastDarkTheme = state.prefs.theme;
  } else {
    state.lastLightTheme = state.prefs.theme;
  }
  savePrefs(state.prefs);
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
