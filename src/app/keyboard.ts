// 全局事件：滚动、全屏、拖拽导入、剪贴板粘贴与单键快捷键
import { extractFilesFromDataTransfer } from '../core/files';
import {
  cancelChromeHide,
  setChromeVisible,
  syncFullscreenButton,
  toggleFullscreen,
  updateProgressAndScrollSave,
} from './chrome';
import {
  goHome,
  handleFileInput,
  openDocument,
  stepBundleDocument,
  triggerManualReloadOrResume,
  triggerOpenFilePicker,
  triggerOpenFolderPicker,
} from './document';
import { scrollBehavior, trapTab } from './focus';
import {
  closeLightbox,
  closePasteModal,
  growPasteArea,
  openPasteModal,
  setDrawerOpen,
  setShortcutsOpen,
  submitPasteModal,
} from './overlays';
import {
  adjustFontSize,
  applyTheme,
  cycleFont,
  cycleLineHeight,
  cycleMeasure,
  setSettingsOpen,
  toggleDayDarkTheme,
  toggleFocusMode,
} from './settings';
import { THEME_ORDER, state } from './state';

let dragDepth = 0;

export function jumpHeading(direction: 1 | -1): void {
  const article = document.getElementById('reader-article');
  if (!article) return;
  const headings = Array.from(
    article.querySelectorAll<HTMLElement>('h1[id], h2[id], h3[id], h4[id]'),
  );
  if (headings.length === 0) return;

  const currentY = window.scrollY + 84;
  let target: HTMLElement | undefined;
  if (direction === 1) {
    target = headings.find((h) => h.getBoundingClientRect().top + window.scrollY > currentY + 8);
  } else {
    for (let i = headings.length - 1; i >= 0; i--) {
      const top = headings[i].getBoundingClientRect().top + window.scrollY;
      if (top < currentY - 24) {
        target = headings[i];
        break;
      }
    }
  }
  if (target) {
    target.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  }
}

export function bindGlobalEvents(): void {
  window.addEventListener('scroll', updateProgressAndScrollSave, { passive: true });
  window.addEventListener('resize', growPasteArea);

  // 弹窗打开时 Tab 只在弹窗内循环
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const modal = document.querySelector<HTMLElement>('.modal-backdrop.is-open .modal');
    if (modal) trapTab(modal, e);
  });

  document.addEventListener('fullscreenchange', () => {
    state.isFullscreen = Boolean(document.fullscreenElement);
    document.body.classList.toggle('is-fullscreen', state.isFullscreen);
    syncFullscreenButton();
    if (!state.isFullscreen) {
      setChromeVisible(true);
    }
  });

  // 点击空白处关闭排版浮层。浮层里的控件点完会重绘，原来的节点已不在页面上，
  // 所以按点击当时经过的节点判断是不是点在浮层里
  document.addEventListener('click', (e) => {
    if (!state.settingsOpen) return;
    const inside = e
      .composedPath()
      .some(
        (node) =>
          node instanceof HTMLElement &&
          (node.id === 'settings-popover' || node.id === 'btn-toggle-settings'),
      );
    if (!inside) setSettingsOpen(false);
  });

  // 全局拖拽导入（首页和阅读态均支持直接拖新文档切换）
  window.addEventListener('dragenter', (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    dragDepth++;
    document.getElementById('drop-overlay')?.classList.add('is-visible');
    document.getElementById('landing-dropzone')?.classList.add('is-dragover');
  });

  window.addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
  });

  window.addEventListener('dragleave', (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      document.getElementById('drop-overlay')?.classList.remove('is-visible');
      document.getElementById('landing-dropzone')?.classList.remove('is-dragover');
    }
  });

  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragDepth = 0;
    document.getElementById('drop-overlay')?.classList.remove('is-visible');
    document.getElementById('landing-dropzone')?.classList.remove('is-dragover');
    if (!e.dataTransfer) return;
    const files = await extractFilesFromDataTransfer(e.dataTransfer);
    await handleFileInput(files);
  });

  // 首页直接 Cmd/Ctrl + V 粘贴 Markdown 开始阅读
  window.addEventListener('paste', (e) => {
    if (state.view !== 'landing' || state.pasteOpen) return;
    const activeTag = (document.activeElement?.tagName || '').toLowerCase();
    if (activeTag === 'textarea' || activeTag === 'input') return;
    const text = e.clipboardData?.getData('text/plain')?.trim();
    if (!text) return;
    e.preventDefault();
    const firstHeading = text.match(/^#\s+(.+)$/m)?.[1]?.trim();
    const name = firstHeading ? `${firstHeading.slice(0, 40)}.md` : 'Pasted.md';
    void openDocument(
      {
        id: `paste:${Date.now()}`,
        name,
        path: name,
        content: text,
        lastModified: Date.now(),
      },
      { bundle: null, persistRecent: true },
    );
  });

  // 全键盘单键控制（输入态与系统修饰键自动静默，零冲突）
  window.addEventListener('keydown', (e) => {
    const activeEl = document.activeElement as HTMLElement | null;
    const tag = (activeEl?.tagName || '').toLowerCase();
    if (tag === 'textarea' || tag === 'input' || tag === 'select' || activeEl?.isContentEditable) {
      if (e.key === 'Escape') {
        closePasteModal();
      } else if (state.pasteOpen && (e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        submitPasteModal();
      }
      return;
    }

    if (e.key === 'Escape') {
      const lb = document.getElementById('calmd-lightbox');
      if (lb?.classList.contains('is-open')) {
        closeLightbox();
      } else if (state.shortcutsOpen) {
        setShortcutsOpen(false);
      } else if (state.pasteOpen) {
        closePasteModal();
      } else if (state.settingsOpen) {
        setSettingsOpen(false);
      } else if (state.drawerOpen) {
        setDrawerOpen(false);
      } else if (state.isFullscreen && !document.fullscreenElement) {
        state.isFullscreen = false;
        document.body.classList.remove('is-fullscreen');
        syncFullscreenButton();
        setChromeVisible(true);
      }
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;

    // 弹窗打开时只允许 ? 关闭快捷键弹窗
    if (state.pasteOpen) return;
    if (state.shortcutsOpen) {
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShortcutsOpen(false);
      }
      return;
    }

    const k = e.key.toLowerCase();

    // 全局单键（首页与阅读态均可用）
    if (k === 'o') {
      e.preventDefault();
      if (e.shiftKey) {
        void triggerOpenFolderPicker();
      } else {
        void triggerOpenFilePicker();
      }
      return;
    }
    if (k === 'v') {
      e.preventDefault();
      openPasteModal();
      return;
    }
    if (e.key === '?' || (e.shiftKey && e.key === '/')) {
      e.preventDefault();
      setShortcutsOpen(!state.shortcutsOpen);
      return;
    }
    if (['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      applyTheme(THEME_ORDER[Number(e.key) - 1], state.view === 'reader');
      return;
    }
    if (k === 'd') {
      e.preventDefault();
      toggleDayDarkTheme();
      return;
    }

    if (state.view !== 'reader') return;

    // 阅读态全单键控制
    if (k === 'f') {
      e.preventDefault();
      toggleFullscreen();
    } else if (k === 't') {
      e.preventDefault();
      if (state.drawerOpen && state.drawerTab === 'toc') {
        setDrawerOpen(false);
      } else {
        setDrawerOpen(true, 'toc');
      }
    } else if (k === 'b') {
      e.preventDefault();
      if (state.bundle && state.bundle.docs.length > 1) {
        if (state.drawerOpen && state.drawerTab === 'files') {
          setDrawerOpen(false);
        } else {
          setDrawerOpen(true, 'files');
        }
      } else {
        setDrawerOpen(!state.drawerOpen, 'toc');
      }
    } else if (k === 'a') {
      e.preventDefault();
      setSettingsOpen(!state.settingsOpen);
    } else if (k === 's') {
      e.preventDefault();
      toggleFocusMode(true);
    } else if (k === 'm') {
      e.preventDefault();
      const show = state.chromeHidden;
      setChromeVisible(show);
      if (show) cancelChromeHide();
    } else if (k === 'h') {
      e.preventDefault();
      goHome();
    } else if (k === 'r') {
      e.preventDefault();
      void triggerManualReloadOrResume();
    } else if (e.key === '[' || e.key === '-') {
      e.preventDefault();
      adjustFontSize(-1, true);
    } else if (e.key === ']' || e.key === '=') {
      e.preventDefault();
      adjustFontSize(1, true);
    } else if (k === 'w') {
      e.preventDefault();
      cycleMeasure(e.shiftKey ? -1 : 1);
    } else if (k === 'l') {
      e.preventDefault();
      cycleLineHeight();
    } else if (k === 'y') {
      e.preventDefault();
      cycleFont();
    } else if (k === 'j') {
      e.preventDefault();
      window.scrollBy({ top: 240, behavior: scrollBehavior() });
    } else if (k === 'k') {
      e.preventDefault();
      window.scrollBy({ top: -240, behavior: scrollBehavior() });
    } else if (k === 'n') {
      e.preventDefault();
      jumpHeading(1);
    } else if (k === 'p') {
      e.preventDefault();
      jumpHeading(-1);
    } else if (k === 'g') {
      e.preventDefault();
      if (e.shiftKey) {
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: scrollBehavior() });
      } else {
        window.scrollTo({ top: 0, behavior: scrollBehavior() });
      }
    } else if (e.key === ',') {
      e.preventDefault();
      stepBundleDocument(-1);
    } else if (e.key === '.') {
      e.preventDefault();
      stepBundleDocument(1);
    }
  });
}
