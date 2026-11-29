// 自动隐藏顶栏、阅读进度、全屏与轻提示
import { saveSessionScroll, updateRecentScroll } from '../core/storage';
import { hasKeyboardFocus } from './focus';
import { ICONS } from './icons';
import { captureAnchor } from './position';
import { state, t } from './state';

let hideTimer: number | null = null;
let toastTimer: number | null = null;
let scrollSaveTimer: number | null = null;

export function showToast(msg: string, duration = 2000): void {
  const el = document.getElementById('calmd-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('is-visible');
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.classList.remove('is-visible');
  }, duration);
}

export function setChromeVisible(visible: boolean): void {
  state.chromeHidden = !visible;
  const bar = document.getElementById('reader-bar');
  if (bar) {
    bar.classList.toggle('is-hidden', state.chromeHidden);
  }
}

export function scheduleChromeHide(): void {
  if (hideTimer !== null) window.clearTimeout(hideTimer);
  if (state.view !== 'reader' || state.settingsOpen || state.drawerOpen || state.shortcutsOpen) {
    return;
  }
  hideTimer = window.setTimeout(() => {
    if (
      state.view === 'reader' &&
      !state.settingsOpen &&
      !state.drawerOpen &&
      !state.shortcutsOpen &&
      !hasKeyboardFocus(document.getElementById('reader-bar')) &&
      (window.scrollY > 60 || state.isFullscreen)
    ) {
      setChromeVisible(false);
    }
  }, 2000);
}

export function cancelChromeHide(): void {
  if (hideTimer !== null) window.clearTimeout(hideTimer);
}

/** 弹窗打开时锁住背景页面的滚动 */
export function syncScrollLock(): void {
  document.documentElement.classList.toggle(
    'has-modal',
    state.pasteOpen || state.shortcutsOpen || state.aboutOpen,
  );
}

export function syncEdgeFocusBlocks(ratio: number): void {
  const article = document.getElementById('reader-article');
  if (!article || article.children.length === 0) return;
  if (window.scrollY <= 48) {
    article.firstElementChild?.classList.add('is-focused');
  }
  if (ratio >= 0.98) {
    article.lastElementChild?.classList.add('is-focused');
  }
}

export function updateProgressAndScrollSave(): void {
  if (state.view !== 'reader') return;
  const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = scrollHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollHeight)) : 0;

  const fill = document.getElementById('progress-fill');
  if (fill) {
    fill.style.width = `${(ratio * 100).toFixed(2)}%`;
  }

  syncEdgeFocusBlocks(ratio);

  const dy = window.scrollY - state.lastScrollY;
  state.lastScrollY = window.scrollY;

  if (
    dy > 14 &&
    window.scrollY > 80 &&
    !state.settingsOpen &&
    !state.drawerOpen &&
    !hasKeyboardFocus(document.getElementById('reader-bar'))
  ) {
    setChromeVisible(false);
  } else if (dy < -24 || window.scrollY <= 36) {
    setChromeVisible(true);
    scheduleChromeHide();
  }

  if (state.activeDoc) {
    saveSessionScroll(state.activeDoc.id, ratio, captureAnchor());
    if (!state.bundle) {
      if (scrollSaveTimer !== null) window.clearTimeout(scrollSaveTimer);
      const docId = state.activeDoc.id;
      scrollSaveTimer = window.setTimeout(() => {
        void updateRecentScroll(docId, ratio);
      }, 500);
    }
  }
}

export function toggleFullscreen(): void {
  if (!document.fullscreenElement) {
    const req = document.documentElement.requestFullscreen?.();
    if (req) {
      req
        .then(() => {
          state.isFullscreen = true;
          document.body.classList.add('is-fullscreen');
          syncFullscreenButton();
          setChromeVisible(false);
          showToast(t().fullscreenToast, 2600);
        })
        .catch(() => {
          state.isFullscreen = !state.isFullscreen;
          document.body.classList.toggle('is-fullscreen', state.isFullscreen);
          syncFullscreenButton();
          if (state.isFullscreen) {
            setChromeVisible(false);
            showToast(t().fullscreenToast, 2600);
          }
        });
    } else {
      state.isFullscreen = !state.isFullscreen;
      document.body.classList.toggle('is-fullscreen', state.isFullscreen);
      syncFullscreenButton();
      if (state.isFullscreen) {
        setChromeVisible(false);
        showToast(t().fullscreenToast, 2600);
      }
    }
  } else {
    void document.exitFullscreen();
  }
}

export function syncFullscreenButton(): void {
  const btn = document.getElementById('btn-fullscreen');
  if (!btn) return;
  const m = t();
  btn.classList.toggle('is-active', state.isFullscreen);
  btn.title = `${state.isFullscreen ? m.exitFullscreen : m.fullscreen} (F)`;
  btn.setAttribute('aria-label', state.isFullscreen ? m.exitFullscreen : m.fullscreen);
  btn.innerHTML = state.isFullscreen ? ICONS.exitFullscreen : ICONS.fullscreen;
}
