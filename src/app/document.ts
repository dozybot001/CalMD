// 文档打开、热重载、会话恢复与文件导入
import { renderMarkdown } from '../core/markdown';
import { renderMermaidBlocks } from '../core/mermaid';
import {
  buildBundleFromFiles,
  ensureHandleReadable,
  isMarkdownFileName,
  pickLocalFileWithHandle,
  pickLocalFolderWithHandles,
  watchLocalDoc,
  type DocumentBundle,
  type FileWatcher,
  type FileWithHandle,
  type LocalDoc,
} from '../core/files';
import {
  clearActiveSession,
  clearSessionBundle,
  listRecentDocs,
  saveActiveSession,
  saveRecentDoc,
  saveSessionBundle,
  type ReadingAnchor,
} from '../core/storage';
import { scheduleChromeHide, showToast, updateProgressAndScrollSave } from './chrome';
import { scrollBehavior, watchScrollRegions } from './focus';
import { bindDrawerBodyEvents, markZoomableImages, renderDrawerBodyHtml } from './overlays';
import { captureAnchor, restoreReadingPosition, stopPositionPin } from './position';
import { isDarkTheme, state, t } from './state';
import { renderApp, renderFrontmatterHtml } from './views';

let headingObserver: IntersectionObserver | null = null;
let focusObserver: IntersectionObserver | null = null;
let activeWatcher: FileWatcher | null = null;

export function setupHeadingAndFocusObservers(): void {
  headingObserver?.disconnect();
  focusObserver?.disconnect();

  const article = document.getElementById('reader-article');
  if (!article) return;
  markZoomableImages();
  watchScrollRegions(article, (el) => {
    const m = t();
    if (el.matches('.table-wrap')) return m.scrollTable;
    if (el.matches('.math-block')) return m.scrollMath;
    if (el.matches('.calmd-mermaid')) return m.scrollDiagram;
    return m.scrollCode;
  });

  const headings = Array.from(article.querySelectorAll<HTMLElement>('h1[id], h2[id], h3[id], h4[id]'));
  if (headings.length > 0) {
    headingObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (!visible) return;
        const id = visible.target.id;
        document.querySelectorAll<HTMLAnchorElement>('.toc-link').forEach((link) => {
          const active = link.getAttribute('href') === `#${id}`;
          link.classList.toggle('is-active', active);
          if (active) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      },
      { rootMargin: '-12% 0px -72% 0px', threshold: 0 },
    );
    headings.forEach((h) => headingObserver?.observe(h));
  }

  const blocks = Array.from(article.children) as HTMLElement[];
  if (blocks.length > 0) {
    focusObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entry.target.classList.toggle('is-focused', entry.isIntersecting);
        }
      },
      { rootMargin: '-28% 0px -28% 0px', threshold: 0.05 },
    );
    blocks.forEach((b) => focusObserver?.observe(b));
  }
}

export async function hotReloadActiveDocument(newContent: string, lastModified: number): Promise<void> {
  if (state.view !== 'reader' || !state.activeDoc) return;
  const doc = state.activeDoc;
  doc.content = newContent;
  doc.lastModified = lastModified;

  const savedScrollY = window.scrollY;
  const m = t();
  const rendered = renderMarkdown(doc.content, {
    calloutLabels: m.calloutLabels,
    copyLabel: m.copy,
    resolveAsset: state.bundle
      ? (src) => state.bundle?.resolveAsset(doc.path, src)
      : undefined,
  });

  state.toc = rendered.toc;
  state.wordCount = rendered.wordCount;
  state.readingMinutes = rendered.readingMinutes;
  state.hasMermaid = rendered.hasMermaid;

  document.title = `${rendered.frontmatter?.title || doc.name.replace(/\.[^.]+$/, '')} — CalMD`;

  const mainEl = document.querySelector<HTMLElement>('.reader-main');
  if (mainEl) {
    const existingMeta = mainEl.querySelector('.article-meta');
    const nextMetaHtml = renderFrontmatterHtml(rendered.frontmatter);
    if (existingMeta && !nextMetaHtml) {
      existingMeta.remove();
    } else if (existingMeta && nextMetaHtml) {
      existingMeta.outerHTML = nextMetaHtml;
    } else if (!existingMeta && nextMetaHtml) {
      mainEl.insertAdjacentHTML('afterbegin', nextMetaHtml);
    }
  }

  const article = document.getElementById('reader-article');
  if (article) {
    article.innerHTML = rendered.html;
    if (rendered.hasMermaid) {
      await renderMermaidBlocks(article, isDarkTheme(state.prefs.theme));
    }
  }

  const statsEl = document.querySelector<HTMLElement>('.doc-stats');
  if (statsEl) {
    statsEl.textContent = `${m.wordsCount(state.wordCount)} · ${m.readTime(state.readingMinutes)}`;
  }

  if (state.drawerTab === 'toc') {
    const body = document.getElementById('drawer-body');
    if (body) {
      body.innerHTML = renderDrawerBodyHtml();
      bindDrawerBodyEvents();
    }
  }

  setupHeadingAndFocusObservers();
  window.scrollTo({ top: savedScrollY, behavior: 'instant' as ScrollBehavior });
  updateProgressAndScrollSave();

  const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = scrollHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollHeight)) : 0;
  void saveActiveSession(
    {
      id: doc.id,
      name: doc.name,
      path: doc.path,
      content: doc.content,
      lastModified: doc.lastModified,
      scrollRatio: ratio,
      fileHandle: doc.fileHandle,
      fromBundle: Boolean(state.bundle),
    },
    captureAnchor(),
  );

  if (!state.bundle) {
    await saveRecentDoc({
      id: doc.id,
      name: doc.name,
      content: doc.content,
      updatedAt: Date.now(),
      scrollRatio: ratio,
      wordCount: rendered.wordCount,
      fileHandle: doc.fileHandle,
    });
    state.recentDocs = await listRecentDocs();
  }

  showToast(m.reloadedToast, 1400);
}

export async function triggerManualReloadOrResume(): Promise<void> {
  if (activeWatcher) {
    const changed = await activeWatcher.checkNow(true);
    if (!changed) showToast(t().upToDateToast, 1200);
    return;
  }
  const doc = state.activeDoc;
  const handle = doc?.fileHandle;
  if (doc && handle) {
    const ok = await ensureHandleReadable(handle, true);
    if (!ok || state.activeDoc !== doc) return;
    activeWatcher = watchLocalDoc(doc, (newContent, lastModified) => {
      void hotReloadActiveDocument(newContent, lastModified);
    });
    syncLiveDot();
    const changed = await activeWatcher?.checkNow(true);
    if (!changed) showToast(t().liveReloadResumedToast, 1600);
    return;
  }
  showToast(t().noFileHandleToast, 2800);
}

export function syncLiveDot(): void {
  const wrap = document.querySelector<HTMLElement>('.doc-title-wrap');
  if (!wrap) return;
  const existing = document.getElementById('btn-live-status');
  const hasHandle = Boolean(state.activeDoc?.fileHandle);
  const isLive = activeWatcher !== null;

  if (!hasHandle && !isLive) {
    existing?.remove();
    return;
  }

  const tip = isLive ? t().liveReloadTip : t().liveReloadPausedTip;
  if (existing) {
    existing.title = tip;
    existing.setAttribute('aria-label', tip);
    existing.querySelector('.live-dot')?.classList.toggle('is-paused', !isLive);
    return;
  }

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'btn-live-status';
  btn.className = 'live-dot-btn';
  btn.title = tip;
  btn.setAttribute('aria-label', tip);
  btn.innerHTML = `<span class="live-dot ${isLive ? '' : 'is-paused'}" aria-hidden="true"></span>`;
  btn.addEventListener('click', () => {
    void triggerManualReloadOrResume();
  });
  wrap.insertBefore(btn, wrap.firstChild);
}

export async function openDocument(
  doc: LocalDoc,
  options: {
    bundle?: DocumentBundle | null;
    restoreScrollRatio?: number;
    /** 上次读到的块；有它就按块还原，比按全文比例准 */
    restoreAnchor?: ReadingAnchor | null;
    persistRecent?: boolean;
    targetHash?: string;
    /** 只是换语言或主题重绘：保留已打开的目录、排版浮层和顶栏状态 */
    keepPanels?: boolean;
  } = {},
): Promise<void> {
  activeWatcher?.stop();
  activeWatcher = null;
  stopPositionPin();

  if (options.bundle !== undefined && options.bundle !== state.bundle) {
    state.bundle?.dispose();
    state.bundle = options.bundle;
    if (!options.bundle) void clearSessionBundle();
  }

  state.activeDoc = doc;
  state.view = 'reader';
  if (!options.keepPanels) {
    state.drawerOpen = false;
    state.settingsOpen = false;
    state.chromeHidden = false;
  }
  state.pasteOpen = false;
  state.shortcutsOpen = false;
  state.lastScrollY = 0;

  const m = t();
  const rendered = renderMarkdown(doc.content, {
    calloutLabels: m.calloutLabels,
    copyLabel: m.copy,
    resolveAsset: state.bundle
      ? (src) => state.bundle?.resolveAsset(doc.path, src)
      : undefined,
  });

  state.toc = rendered.toc;
  state.wordCount = rendered.wordCount;
  state.readingMinutes = rendered.readingMinutes;
  state.hasMermaid = rendered.hasMermaid;

  document.title = `${rendered.frontmatter?.title || doc.name.replace(/\.[^.]+$/, '')} — CalMD`;

  renderApp(rendered.html, rendered.frontmatter);

  const article = document.getElementById('reader-article');
  if (article && rendered.hasMermaid) {
    await renderMermaidBlocks(article, isDarkTheme(state.prefs.theme));
  }

  setupHeadingAndFocusObservers();

  if (doc.fileHandle && (await ensureHandleReadable(doc.fileHandle, false))) {
    activeWatcher = watchLocalDoc(doc, (newContent, lastModified) => {
      void hotReloadActiveDocument(newContent, lastModified);
    });
  }
  syncLiveDot();

  void saveActiveSession(
    {
      id: doc.id,
      name: doc.name,
      path: doc.path,
      content: doc.content,
      lastModified: doc.lastModified,
      scrollRatio: options.restoreScrollRatio ?? 0,
      fileHandle: doc.fileHandle,
      fromBundle: Boolean(state.bundle),
    },
    options.restoreAnchor,
  );

  if (options.persistRecent !== false && !state.bundle) {
    await saveRecentDoc({
      id: doc.id,
      name: doc.name,
      content: doc.content,
      updatedAt: Date.now(),
      scrollRatio: options.restoreScrollRatio ?? 0,
      wordCount: rendered.wordCount,
      fileHandle: doc.fileHandle,
    });
    state.recentDocs = await listRecentDocs();
  }

  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  if (options.targetHash) {
    requestAnimationFrame(() => {
      const target = document.getElementById(options.targetHash!);
      target?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
      updateProgressAndScrollSave();
    });
  } else if (
    options.restoreAnchor ||
    (options.restoreScrollRatio && options.restoreScrollRatio > 0.01)
  ) {
    requestAnimationFrame(() => {
      restoreReadingPosition(options.restoreAnchor, options.restoreScrollRatio ?? 0);
      updateProgressAndScrollSave();
    });
  } else {
    updateProgressAndScrollSave();
  }

  scheduleChromeHide();
}

export function rerenderActiveDocument(): void {
  if (state.view !== 'reader' || !state.activeDoc) {
    renderApp();
    return;
  }
  const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = scrollHeight > 0 ? window.scrollY / scrollHeight : 0;
  void openDocument(state.activeDoc, {
    bundle: state.bundle,
    restoreScrollRatio: ratio,
    restoreAnchor: captureAnchor(),
    persistRecent: false,
    keepPanels: true,
  });
}

export function goHome(): void {
  activeWatcher?.stop();
  activeWatcher = null;
  void clearActiveSession();
  if (document.fullscreenElement) {
    void document.exitFullscreen();
  }
  state.isFullscreen = false;
  document.body.classList.remove('is-fullscreen');
  state.bundle?.dispose();
  state.bundle = null;
  state.activeDoc = null;
  state.view = 'landing';
  state.drawerOpen = false;
  state.settingsOpen = false;
  document.title = 'CalMD — Quiet Markdown Reader';
  renderApp();
}

export async function triggerOpenFilePicker(): Promise<void> {
  const picked = await pickLocalFileWithHandle();
  if (picked === 'cancelled') return;
  if (picked === 'unsupported') {
    (document.getElementById('input-file') as HTMLInputElement | null)?.click();
    return;
  }
  await handleFileInput([picked.file]);
}

export async function triggerOpenFolderPicker(): Promise<void> {
  const picked = await pickLocalFolderWithHandles();
  if (picked === 'cancelled') return;
  if (picked === 'unsupported') {
    (document.getElementById('input-folder') as HTMLInputElement | null)?.click();
    return;
  }
  await handleFileInput(picked.files, picked.rootName);
}

export async function handleFileInput(files: FileList | File[], rootLabel?: string): Promise<void> {
  const arr = Array.from(files) as FileWithHandle[];
  if (arr.length === 0) return;

  const isMultiOrFolder =
    arr.length > 1 ||
    arr.some((f) => Boolean(f.webkitRelativePath?.includes('/')));

  if (!isMultiOrFolder) {
    const file = arr[0];
    if (!isMarkdownFileName(file.name)) {
      showToast(t().unsupportedFile, 3000);
      return;
    }
    const content = await file.text();
    await openDocument(
      {
        id: `file:${file.name}:${file.size}`,
        name: file.name,
        path: file.name,
        content,
        lastModified: file.lastModified || Date.now(),
        fileHandle: file.__calmdHandle,
      },
      { bundle: null, persistRecent: true },
    );
    return;
  }

  const bundle = await buildBundleFromFiles(arr, rootLabel);
  if (!bundle) {
    showToast(t().emptyFolder, 3000);
    return;
  }
  void saveSessionBundle(bundle.rootName, bundle.sourceFiles);
  await openDocument(bundle.docs[0], { bundle, persistRecent: false });
}

export function stepBundleDocument(delta: 1 | -1): void {
  if (!state.bundle || state.bundle.docs.length <= 1 || !state.activeDoc) return;
  const idx = state.bundle.docs.findIndex((d) => d.id === state.activeDoc?.id);
  if (idx === -1) return;
  const nextIdx = (idx + delta + state.bundle.docs.length) % state.bundle.docs.length;
  const nextDoc = state.bundle.docs[nextIdx];
  void openDocument(nextDoc, { bundle: state.bundle, persistRecent: false });
}
