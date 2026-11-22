// 排版浮层：主题、字体、字号、版心、行距、专注与语言
import type { FontId, LineHeightId, MeasureId, ThemeId } from '../core/storage';
import { setChromeVisible, showToast } from './chrome';
import { rerenderActiveDocument } from './document';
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
  pop.innerHTML = renderSettingsHtml();
  bindSettingsEvents();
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
          <button type="button" class="theme-swatch ${p.theme === th.id ? 'is-active' : ''}" data-set-theme="${th.id}">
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
            (f) => `<button type="button" class="seg-btn ${p.font === f.id ? 'is-active' : ''}" data-set-font="${f.id}">${f.label}</button>`,
          )
          .join('')}
      </div>
    </div>

    <div class="setting-group">
      <div class="setting-label"><span>${m.fontSize}</span></div>
      <div class="stepper">
        <button type="button" class="stepper-btn" id="font-dec" aria-label="Decrease font size">A−</button>
        <span class="stepper-val" id="font-size-val">${p.fontSize}px</span>
        <button type="button" class="stepper-btn" id="font-inc" aria-label="Increase font size">A+</button>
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
            (ms) => `<button type="button" class="seg-btn seg-btn-icon-only ${p.measure === ms.id ? 'is-active' : ''}" data-set-measure="${ms.id}" title="${ms.label}" aria-label="${ms.label}">${ms.icon}</button>`,
          )
          .join('')}
      </div>
    </div>

    <div class="setting-group">
      <div class="setting-label"><span>${m.lineHeight}</span></div>
      <div class="seg-group">
        ${lineHeights
          .map(
            (lh) => `<button type="button" class="seg-btn ${p.lineHeight === lh.id ? 'is-active' : ''}" data-set-lh="${lh.id}" title="${lh.label}">${lh.icon}<span>${lh.label}</span></button>`,
          )
          .join('')}
      </div>
    </div>

    <div class="setting-group">
      <button type="button" class="toggle-row ${p.focusMode ? 'is-active' : ''}" id="toggle-focus-setting">
        <div>
          <div class="toggle-row-title">${m.focusMode}</div>
          <div class="toggle-row-hint">${m.focusHint}</div>
        </div>
        <span class="toggle-pill" aria-hidden="true"></span>
      </button>
    </div>

    <div class="setting-group">
      <div class="setting-label"><span>${m.language}</span></div>
      <div class="seg-group">
        <button type="button" class="seg-btn ${p.lang === 'zh' ? 'is-active' : ''}" data-set-lang="zh">简体中文</button>
        <button type="button" class="seg-btn ${p.lang === 'en' ? 'is-active' : ''}" data-set-lang="en">English</button>
      </div>
    </div>
  `;
}

export function setSettingsOpen(open: boolean): void {
  state.settingsOpen = open;
  if (open) {
    state.drawerOpen = false;
    setChromeVisible(true);
  }
  document.getElementById('settings-popover')?.classList.toggle('is-open', open);
  document.getElementById('btn-toggle-settings')?.classList.toggle('is-active', open);
  document.getElementById('reader-drawer')?.classList.remove('is-open');
  document.getElementById('drawer-backdrop')?.classList.remove('is-open');
  document.getElementById('btn-toggle-drawer')?.classList.remove('is-active');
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
      state.prefs.lang = btn.dataset.setLang as 'zh' | 'en';
      applyPrefsToDocument();
      rerenderActiveDocument();
    });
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
  document.getElementById('btn-toggle-focus')?.classList.toggle('is-active', state.prefs.focusMode);
  refreshSettingsPopover();
  if (notify) {
    showToast(`${t().focusMode} · ${state.prefs.focusMode ? 'ON' : 'OFF'}`, 1400);
  }
}
