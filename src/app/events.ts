// 首页、阅读页与公共弹窗的点击事件绑定
import { ensureHandleReadable, isMarkdownFileName } from '../core/files';
import { clearRecentDocs } from '../core/storage';
import { getSampleDoc } from '../core/sample';
import { bindAboutEvents, setAboutOpen } from './about';
import { cancelChromeHide, scheduleChromeHide, setChromeVisible, showToast, toggleFullscreen } from './chrome';
import {
  goHome,
  handleFileInput,
  openDocument,
  triggerOpenFilePicker,
  triggerOpenFolderPicker,
} from './document';
import { scrollBehavior } from './focus';
import { ICONS } from './icons';
import {
  bindDrawerBodyEvents,
  closeLightbox,
  closePasteModal,
  growPasteArea,
  openLightbox,
  openPasteModal,
  setDrawerOpen,
  setDrawerTab,
  setShortcutsOpen,
  submitPasteModal,
} from './overlays';
import { applyTheme, bindSettingsEvents, setSettingsOpen, toggleFocusMode } from './settings';
import { THEME_ORDER, applyPrefsToDocument, state, t, type AboutView } from './state';
import { renderApp } from './views';

export function bindLandingEvents(): void {
  document.getElementById('btn-open-file')?.addEventListener('click', () => {
    void triggerOpenFilePicker();
  });

  document.getElementById('btn-open-folder')?.addEventListener('click', () => {
    void triggerOpenFolderPicker();
  });

  document.getElementById('btn-open-paste')?.addEventListener('click', () => {
    openPasteModal();
  });

  document.getElementById('btn-try-sample')?.addEventListener('click', () => {
    const sample = getSampleDoc(state.prefs.lang);
    void openDocument(
      {
        id: `sample:${state.prefs.lang}`,
        name: sample.name,
        path: sample.name,
        content: sample.content,
        lastModified: Date.now(),
      },
      { bundle: null, persistRecent: false },
    );
  });

  document.getElementById('btn-toggle-lang')?.addEventListener('click', () => {
    state.prefs.lang = state.prefs.lang === 'zh' ? 'en' : 'zh';
    applyPrefsToDocument();
    renderApp();
  });

  document.getElementById('btn-cycle-theme')?.addEventListener('click', () => {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(state.prefs.theme) + 1) % THEME_ORDER.length];
    applyTheme(next, false);
  });

  document.getElementById('btn-about')?.addEventListener('click', () => setAboutOpen(true));

  // 首次使用时不必先进关于页，首页底部直接打开隐私政策和用户协议
  document.querySelectorAll<HTMLButtonElement>('[data-open-legal]').forEach((btn) => {
    btn.addEventListener('click', () => setAboutOpen(true, btn.dataset.openLegal as AboutView));
  });

  document.getElementById('btn-clear-recent')?.addEventListener('click', async () => {
    await clearRecentDocs();
    state.recentDocs = [];
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-open-recent]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.dataset.openRecent);
      const item = state.recentDocs[idx];
      if (!item) return;
      let content = item.content;
      let lastModified = item.updatedAt;
      if (item.fileHandle && (await ensureHandleReadable(item.fileHandle, true))) {
        try {
          const file = await item.fileHandle.getFile();
          content = await file.text();
          lastModified = file.lastModified || lastModified;
        } catch {
          // 磁盘文件不可达时回退到缓存
        }
      }
      await openDocument(
        {
          id: item.id,
          name: item.name,
          path: item.name,
          content,
          lastModified,
          fileHandle: item.fileHandle,
        },
        { bundle: null, restoreScrollRatio: item.scrollRatio, persistRecent: true },
      );
    });
  });
}

export function handleArticleLinkClick(link: HTMLAnchorElement, e: MouseEvent): void {
  const href = link.getAttribute('href') || '';
  if (!href || /^(?:https?:|mailto:|tel:)/i.test(href)) return;

  if (href.startsWith('#')) {
    e.preventDefault();
    let targetId = href.slice(1);
    try {
      targetId = decodeURIComponent(targetId);
    } catch {
      // keep raw
    }
    document.getElementById(targetId)?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    return;
  }

  const [pathPart, hashPart] = href.split('#');
  const cleanPath = pathPart.split('?')[0];
  let decodedName = cleanPath;
  try {
    decodedName = decodeURIComponent(cleanPath);
  } catch {
    // keep raw
  }

  if (isMarkdownFileName(decodedName)) {
    e.preventDefault();
    if (state.bundle && state.activeDoc) {
      const linked = state.bundle.resolveDoc(state.activeDoc.path, cleanPath);
      if (linked) {
        let targetHash = hashPart;
        if (targetHash) {
          try {
            targetHash = decodeURIComponent(targetHash);
          } catch {
            // keep raw
          }
        }
        void openDocument(linked, {
          bundle: state.bundle,
          persistRecent: false,
          targetHash,
        });
        return;
      }
    }
    showToast(t().missingLinkedDoc(decodedName), 3200);
  }
}

export function bindReaderEvents(): void {
  document.getElementById('btn-back-home')?.addEventListener('click', goHome);
  document.getElementById('btn-toggle-drawer')?.addEventListener('click', () => {
    setDrawerOpen(!state.drawerOpen);
  });
  document.getElementById('btn-close-drawer')?.addEventListener('click', () => setDrawerOpen(false));
  document.getElementById('drawer-backdrop')?.addEventListener('click', () => setDrawerOpen(false));

  document.querySelectorAll<HTMLButtonElement>('[data-drawer-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      setDrawerTab(tab.dataset.drawerTab as 'toc' | 'files');
    });
  });

  document.getElementById('btn-open-file-reader')?.addEventListener('click', () => {
    void triggerOpenFilePicker();
  });

  document.getElementById('btn-toggle-settings')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setSettingsOpen(!state.settingsOpen);
  });

  document.getElementById('btn-toggle-focus')?.addEventListener('click', () => {
    toggleFocusMode(false);
  });

  document.getElementById('btn-fullscreen')?.addEventListener('click', toggleFullscreen);
  document.getElementById('btn-shortcuts')?.addEventListener('click', () => setShortcutsOpen(true));

  const revealZone = document.getElementById('chrome-reveal-zone');
  const bar = document.getElementById('reader-bar');
  revealZone?.addEventListener('mouseenter', () => {
    setChromeVisible(true);
    scheduleChromeHide();
  });
  bar?.addEventListener('mouseenter', () => {
    cancelChromeHide();
  });
  bar?.addEventListener('mouseleave', () => scheduleChromeHide());
  // 键盘 Tab 到已隐藏的顶栏时把它显示出来，焦点离开后再按常规隐藏
  bar?.addEventListener('focusin', () => {
    setChromeVisible(true);
    cancelChromeHide();
  });
  bar?.addEventListener('focusout', () => scheduleChromeHide());

  // 代码图标复制、相对文档链接跳转与图片 Lightbox
  const article = document.getElementById('reader-article');
  article?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const copyBtn = target.closest<HTMLButtonElement>('[data-copy-code]');
    if (copyBtn) {
      const code = copyBtn.closest('.code-block')?.querySelector('pre code')?.textContent || '';
      void navigator.clipboard?.writeText(code).then(() => {
        copyBtn.innerHTML = ICONS.check;
        copyBtn.classList.add('is-copied');
        copyBtn.setAttribute('aria-label', t().copied);
        copyBtn.setAttribute('title', t().copied);
        window.setTimeout(() => {
          copyBtn.innerHTML = ICONS.copy;
          copyBtn.classList.remove('is-copied');
          copyBtn.setAttribute('aria-label', t().copy);
          copyBtn.setAttribute('title', t().copy);
        }, 1400);
      });
      return;
    }

    const link = target.closest<HTMLAnchorElement>('a[href]');
    if (link) {
      handleArticleLinkClick(link, e);
      return;
    }

    const img = target.closest<HTMLImageElement>('img.readable-img');
    if (img && img.src) {
      openLightbox(img.src, img.alt);
    }
  });

  article?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const img = (e.target as HTMLElement | null)?.closest<HTMLImageElement>(
      'img.readable-img[tabindex]',
    );
    if (!img?.src) return;
    e.preventDefault();
    openLightbox(img.src, img.alt);
  });

  bindDrawerBodyEvents();
  bindSettingsEvents();
}

export function bindSharedEvents(): void {
  const fileInput = document.getElementById('input-file') as HTMLInputElement | null;
  fileInput?.addEventListener('change', () => {
    if (fileInput.files && fileInput.files.length > 0) {
      void handleFileInput(fileInput.files);
      fileInput.value = '';
    }
  });

  const folderInput = document.getElementById('input-folder') as HTMLInputElement | null;
  folderInput?.addEventListener('change', () => {
    if (folderInput.files && folderInput.files.length > 0) {
      void handleFileInput(folderInput.files);
      folderInput.value = '';
    }
  });

  document.getElementById('close-paste-modal')?.addEventListener('click', closePasteModal);
  document.getElementById('cancel-paste-btn')?.addEventListener('click', closePasteModal);
  document.getElementById('paste-modal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closePasteModal();
  });
  document.getElementById('confirm-paste-btn')?.addEventListener('click', submitPasteModal);
  document.getElementById('paste-textarea')?.addEventListener('input', growPasteArea);

  document.getElementById('close-shortcuts-modal')?.addEventListener('click', () => {
    setShortcutsOpen(false);
  });
  document.getElementById('shortcuts-modal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) setShortcutsOpen(false);
  });

  bindAboutEvents();

  document.getElementById('calmd-lightbox')?.addEventListener('click', closeLightbox);
}
