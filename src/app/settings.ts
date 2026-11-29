// 排版浮层：主题、字体、字号、版心、行距、专注、语言与关于入口
import type { FontId, LineHeightId, MeasureId, ThemeId } from '../core/storage';
import { setAboutOpen } from './about';
import { setChromeVisible, showToast } from './chrome';
import { rerenderActiveDocument } from './document';
import { focusBack, focusInto, rememberFocus } from './focus';
import { ICONS } from './icons';
import {
  FONT_ORDER,
  LINE_HEIGHT_ORDER,
  MEASURE_ORDER,
  applyPrefsToDocument,
  getFontLabel,
  getLineHeightLabel,
  getMeasureLabel,
  getThemeLabel,
  isDarkTheme,
  state,
  t,
} from './state';
import { renderApp } from './views';

export function refreshSettingsPopover(): void {
  const pop = document.getElementById('settings-popover');
  if (!pop) return;
  const restoreFocus = rememberFocus(pop);
  pop.innerHTML = renderSettingsHtml();
  bindSettingsEvents();
  restoreFocus();
}

export function applyTheme(next: ThemeId, notify = false): void {
  const prevDark = isDarkTheme(state.prefs.theme);
  state.prefs.theme = next;
  applyPrefsToDocument();
  if (state.view === 'landing') {
    renderApp();
  } else {
    refreshSettingsPopover();
    if (state.hasMermaid && prevDark !== isDarkTheme(state.prefs.theme)) {
      rerenderActiveDocument();
    }
  }
  if (notify) {
    showToast(`${t().theme} · ${getThemeLabel(next)}`, 1400);
  }
}

export function toggleDayDarkTheme(): void {
  const next = isDarkTheme(state.prefs.theme) ? state.lastLightTheme : state.lastDarkTheme;
  applyTheme(next, true);
}

export function cycleMeasure(step: 1 | -1 = 1): void {
  const idx = MEASURE_ORDER.indexOf(state.prefs.measure);
  const next = MEASURE_ORDER[(idx + step + MEASURE_ORDER.length) % MEASURE_ORDER.length];
  state.prefs.measure = next;
  applyPrefsToDocument();
  refreshSettingsPopover();
  showToast(`${t().measure} · ${getMeasureLabel(next)}`, 1400);
}

export function cycleLineHeight(): void {
  const idx = LINE_HEIGHT_ORDER.indexOf(state.prefs.lineHeight);
  const next = LINE_HEIGHT_ORDER[(idx + 1) % LINE_HEIGHT_ORDER.length];
  state.prefs.lineHeight = next;
  applyPrefsToDocument();
  refreshSettingsPopover();
  showToast(`${t().lineHeight} · ${getLineHeightLabel(next)}`, 1400);
}

export function cycleFont(): void {
  const idx = FONT_ORDER.indexOf(state.prefs.font);
  const next = FONT_ORDER[(idx + 1) % FONT_ORDER.length];
  state.prefs.font = next;
  applyPrefsToDocument();
  refreshSettingsPopover();
  showToast(`${t().font} · ${getFontLabel(next)}`, 1400);
}

export function renderSettingsHtml(): string {
  const m = t();
  const p = state.prefs;
  const themes: Array<{ id: ThemeId; label: string; bg: string; dot: string }> = [
    { id: 'paper', label: m.themePaper, bg: '#FAF8F4', dot: '#476A5B' },
    { id: 'sepia', label: m.themeSepia, bg: '#F3ECD8', dot: '#526A4D' },
    { id: 'mist', label: m.themeMist, bg: '#1B1C1F', dot: '#84B09C' },
    { id: 'ink', label: m.themeInk, bg: '#0F1012', dot: '#82AE9A' },
  ];

  const fonts: Array<{ id: FontId; label: string }> = [
    { id: 'serif', label: m.fontSerif },
    { id: 'sans', label: m.fontSans },
    { id: 'mono', label: m.fontMono },
  ];

  const measures: Array<{ id: MeasureId; label: string; icon: string }> = [
    { id: 'compact', label: m.measureCompact, icon: ICONS.widthCompact },
    { id: 'narrow', label: m.measureNarrow, icon: ICONS.widthNarrow },
    { id: 'standard', label: m.measureStandard, icon: ICONS.widthStandard },
    { id: 'wide', label: m.measureWide, icon: ICONS.widthWide },
    { id: 'full', label: m.measureFull, icon: ICONS.widthFull },
  ];

  const lineHeights: Array<{ id: LineHeightId; label: string; icon: string }> = [
    { id: 'tight', label: m.lhTight, icon: ICONS.lhTight },
    { id: 'normal', label: m.lhNormal, icon: ICONS.lhNormal },
    { id: 'relaxed', label: m.lhRelaxed, icon: ICONS.lhRelaxed },
  ];

  return `
    <div class="setting-group">
      <div class="setting-label"><span>${m.theme}</span></div>
      <div class="theme-grid">
        ${themes
          .map(
            (th) => `
          <button type="button" class="theme-swatch ${p.theme === th.id ? 'is-active' : ''}" data-set-theme="${th.id}" aria-pressed="${p.theme === th.id}">
            <span class="theme-dot" style="background:${th.bg}; box-shadow: inset 0 0 0 4px ${th.bg}, inset 0 0 0 11px ${th.dot}22;"></span>
            <span>${th.label}</span>
          </button>`,
          )
          .join('')}
      </div>
    </div>

    <div class="setting-group">
      <div class="setting-label"><span>${m.font}</span></div>
      <div class="seg-group">
        ${fonts
          .map(
            (f) => `<button type="button" class="seg-btn ${p.font === f.id ? 'is-active' : ''}" data-set-font="${f.id}" aria-pressed="${p.font === f.id}">${f.label}</button>`,
          )
          .join('')}
      </div>
    </div>

    <div class="setting-group">
      <div class="setting-label"><span>${m.fontSize}</span></div>
      <div class="stepper">
        <button type="button" class="stepper-btn" id="font-dec" aria-label="${m.fontSizeDecrease}" data-glyph="A−"></button>
        <span class="stepper-val" id="font-size-val" aria-live="polite">${p.fontSize}px</span>
        <button type="button" class="stepper-btn" id="font-inc" aria-label="${m.fontSizeIncrease}" data-glyph="A+"></button>
      </div>
    </div>

    <div class="setting-group">
      <div class="setting-label">
        <span>${m.measure}</span>
        <span class="setting-label-value">${getMeasureLabel(p.measure)}</span>
      </div>
      <div class="seg-group">
        ${measures
          .map(
            (ms) => `<button type="button" class="seg-btn seg-btn-icon-only ${p.measure === ms.id ? 'is-active' : ''}" data-set-measure="${ms.id}" title="${ms.label}" aria-label="${ms.label}" aria-pressed="${p.measure === ms.id}">${ms.icon}</button>`,
          )
          .join('')}
      </div>
    </div>

    <div class="setting-group">
      <div class="setting-label"><span>${m.lineHeight}</span></div>
      <div class="seg-group">
        ${lineHeights
          .map(
            (lh) => `<button type="button" class="seg-btn ${p.lineHeight === lh.id ? 'is-active' : ''}" data-set-lh="${lh.id}" title="${lh.label}" aria-pressed="${p.lineHeight === lh.id}">${lh.icon}<span>${lh.label}</span></button>`,
          )
          .join('')}
      </div>
    </div>

    <div class="setting-group">
      <button type="button" class="toggle-row ${p.focusMode ? 'is-active' : ''}" id="toggle-focus-setting" role="switch" aria-checked="${p.focusMode}" aria-labelledby="focus-setting-title" aria-describedby="focus-setting-hint">
        <div>
          <div class="toggle-row-title" id="focus-setting-title">${m.focusMode}</div>
          <div class="toggle-row-hint" id="focus-setting-hint">${m.focusHint}</div>
        </div>
        <span class="toggle-pill" aria-hidden="true"></span>
      </button>
    </div>

    <div class="setting-group">
      <div class="setting-label"><span>${m.language}</span></div>
      <div class="seg-group">
        <button type="button" class="seg-btn ${p.lang === 'zh' ? 'is-active' : ''}" data-set-lang="zh" lang="zh-CN" aria-pressed="${p.lang === 'zh'}">简体中文</button>
        <button type="button" class="seg-btn ${p.lang === 'en' ? 'is-active' : ''}" data-set-lang="en" lang="en" aria-pressed="${p.lang === 'en'}">English</button>
      </div>
    </div>

    <div class="setting-group">
      <button type="button" class="about-row" id="btn-open-about">
        <span>${m.aboutTitle}</span>
        ${ICONS.chevron}
      </button>
    </div>
  `;
}

export function setSettingsOpen(open: boolean): void {
  const wasOpen = state.settingsOpen;
  state.settingsOpen = open;
  if (open) {
    state.drawerOpen = false;
    setChromeVisible(true);
  }
  const pop = document.getElementById('settings-popover');
  const toggle = document.getElementById('btn-toggle-settings');
  pop?.classList.toggle('is-open', open);
  toggle?.classList.toggle('is-active', open);
  toggle?.setAttribute('aria-expanded', String(open));
  document.getElementById('reader-drawer')?.classList.remove('is-open');
  document.getElementById('drawer-backdrop')?.classList.remove('is-open');
  const drawerToggle = document.getElementById('btn-toggle-drawer');
  drawerToggle?.classList.remove('is-active');
  drawerToggle?.setAttribute('aria-expanded', 'false');
  if (open && !wasOpen) {
    focusInto('settings-popover', pop?.querySelector<HTMLElement>('[aria-pressed="true"]'));
  } else if (!open && wasOpen) {
    focusBack('settings-popover');
  }
}

export function bindSettingsEvents(): void {
  const pop = document.getElementById('settings-popover');
  if (!pop) return;

  pop.querySelectorAll<HTMLButtonElement>('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.setTheme as ThemeId, false);
    });
  });

  pop.querySelectorAll<HTMLButtonElement>('[data-set-font]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.prefs.font = btn.dataset.setFont as FontId;
      applyPrefsToDocument();
      refreshSettingsPopover();
    });
  });

  pop.querySelectorAll<HTMLButtonElement>('[data-set-measure]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.prefs.measure = btn.dataset.setMeasure as MeasureId;
      applyPrefsToDocument();
      refreshSettingsPopover();
    });
  });

  pop.querySelectorAll<HTMLButtonElement>('[data-set-lh]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.prefs.lineHeight = btn.dataset.setLh as LineHeightId;
      applyPrefsToDocument();
      refreshSettingsPopover();
    });
  });

  pop.querySelector('#font-dec')?.addEventListener('click', () => adjustFontSize(-1, false));
  pop.querySelector('#font-inc')?.addEventListener('click', () => adjustFontSize(1, false));

  pop.querySelector('#toggle-focus-setting')?.addEventListener('click', () => {
    toggleFocusMode(false);
  });

  pop.querySelectorAll<HTMLButtonElement>('[data-set-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.prefs.lang === btn.dataset.setLang) return;
      state.prefs.lang = btn.dataset.setLang as 'zh' | 'en';
      applyPrefsToDocument();
      rerenderActiveDocument();
    });
  });

  // 先收起排版浮层，焦点回到打开它之前的控件；关于弹窗关掉后也回到那里
  pop.querySelector('#btn-open-about')?.addEventListener('click', () => {
    setSettingsOpen(false);
    setAboutOpen(true);
  });
}

export function adjustFontSize(delta: number, notify = true): void {
  const next = Math.min(24, Math.max(15, state.prefs.fontSize + delta));
  state.prefs.fontSize = next;
  applyPrefsToDocument();
  const val = document.getElementById('font-size-val');
  if (val) val.textContent = `${state.prefs.fontSize}px`;
  if (notify) {
    showToast(`${t().fontSize} · ${next}px`, 1200);
  }
}

export function toggleFocusMode(notify = true): void {
  state.prefs.focusMode = !state.prefs.focusMode;
  applyPrefsToDocument();
  const barToggle = document.getElementById('btn-toggle-focus');
  barToggle?.classList.toggle('is-active', state.prefs.focusMode);
  barToggle?.setAttribute('aria-pressed', String(state.prefs.focusMode));
  refreshSettingsPopover();
  if (notify) {
    const m = t();
    showToast(`${m.focusMode} · ${state.prefs.focusMode ? m.stateOn : m.stateOff}`, 1400);
  }
}
