// 首页与阅读页的整体渲染
import type { Frontmatter } from '../core/markdown';
import { renderAboutModalHtml } from './about';
import { syncScrollLock } from './chrome';
import { bindLandingEvents, bindReaderEvents, bindSharedEvents } from './events';
import { rememberFocus } from './focus';
import { ICONS } from './icons';
import { renderDrawerBodyHtml, renderShortcutsModalBody } from './overlays';
import { renderSettingsHtml } from './settings';
import { escapeHtml, getThemeLabel, isDarkTheme, state, t } from './state';

export function renderFrontmatterHtml(fm: Frontmatter | null): string {
  if (!fm) return '';
  const pieces: string[] = [];
  if (fm.subtitle) {
    pieces.push(`<p class="article-meta-subtitle">${escapeHtml(fm.subtitle)}</p>`);
  }
  const metaParts: string[] = [];
  if (fm.author) metaParts.push(`<span>${escapeHtml(fm.author)}</span>`);
  if (fm.date) metaParts.push(`<span>${escapeHtml(fm.date)}</span>`);
  if (metaParts.length > 0) {
    pieces.push(`<div class="article-meta-row">${metaParts.join('<span>·</span>')}</div>`);
  }
  if (fm.tags.length > 0) {
    pieces.push(
      `<div class="article-meta-tags">${fm.tags
        .map((tag) => `<span class="article-meta-tag">${escapeHtml(tag)}</span>`)
        .join('')}</div>`,
    );
  }
  return pieces.length > 0 ? `<header class="article-meta">${pieces.join('')}</header>` : '';
}

export function renderApp(articleHtml = '', frontmatter: Frontmatter | null = null): void {
  const root = document.getElementById('app');
  if (!root) return;
  const m = t();
  const restoreFocus = rememberFocus(root);

  // 两个文件输入框只由按钮代为触发，不进 Tab 顺序，也不给读屏朗读
  const sharedOverlays = `
    <input id="input-file" type="file" accept=".md,.markdown,.mdown,.mkd,.mdx,.txt,text/markdown,text/plain" class="sr-only" tabindex="-1" aria-hidden="true" />
    <input id="input-folder" type="file" webkitdirectory directory multiple class="sr-only" tabindex="-1" aria-hidden="true" />

    <div id="drop-overlay" class="drop-overlay" aria-hidden="true">
      <div class="drop-overlay-box">${ICONS.drop}<span>${m.dropOverlay}</span></div>
    </div>

    <div id="paste-modal" class="modal-backdrop ${state.pasteOpen ? 'is-open' : ''}">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="paste-modal-title">
        <div class="modal-header">
          <h2 class="modal-title" id="paste-modal-title">${m.pasteModalTitle}</h2>
          <button type="button" class="icon-btn" id="close-paste-modal" aria-label="${m.close}">${ICONS.close}</button>
        </div>
        <div class="modal-body paste-body scroll-fade">
          <textarea id="paste-textarea" class="paste-area" aria-labelledby="paste-modal-title" placeholder="${escapeHtml(m.pastePlaceholder)}"></textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" id="cancel-paste-btn">${m.cancel}</button>
          <button type="button" class="btn btn-primary" id="confirm-paste-btn">${m.pasteConfirm}</button>
        </div>
      </div>
    </div>

    <div id="shortcuts-modal" class="modal-backdrop ${state.shortcutsOpen ? 'is-open' : ''}">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="shortcuts-modal-title">
        <div class="modal-header">
          <h2 class="modal-title" id="shortcuts-modal-title">${m.shortcutsTitle}</h2>
          <button type="button" class="icon-btn" id="close-shortcuts-modal" aria-label="${m.close}">${ICONS.close}</button>
        </div>
        <div class="modal-body scroll-fade" tabindex="0" role="group" aria-labelledby="shortcuts-modal-title">
          ${renderShortcutsModalBody()}
        </div>
      </div>
    </div>

    ${renderAboutModalHtml()}

    <div id="calmd-lightbox" class="lightbox" aria-hidden="true">
      <img id="calmd-lightbox-img" alt="" />
    </div>

    <div id="calmd-toast" class="toast" role="status" aria-live="polite"></div>
  `;

  if (state.view === 'landing') {
    const recentHtml =
      state.recentDocs.length > 0
        ? `
      <section class="recent-section">
        <div class="recent-header">
          <h2 class="recent-title">${m.recentTitle}</h2>
          <button type="button" class="text-link-btn" id="btn-clear-recent">${m.clearRecent}</button>
        </div>
        <ul class="recent-list">
          ${state.recentDocs
            .map(
              (doc, i) => `
            <li>
              <button type="button" class="recent-item" data-open-recent="${i}">
                <span class="recent-item-name">${escapeHtml(doc.name)}</span>
                <span class="recent-item-meta">${m.wordsCount(doc.wordCount)}${
                  doc.scrollRatio > 0.03 ? ` · ${Math.round(doc.scrollRatio * 100)}%` : ''
                }</span>
              </button>
            </li>`,
            )
            .join('')}
        </ul>
      </section>`
        : '';

    // 首页的标题写「产品名 — 一句话定义」，随界面语言切换
    document.title = `CalMD — ${m.tagline}`;

    // 整个首页都是拖入区（拖拽在 window 上监听），虚线框贴着窗口四边；其余内容居中、淡化
    root.innerHTML = `
      <main class="landing">
        <header class="landing-head">
          <div class="brand">
            ${ICONS.logo}
            <span class="brand-wordmark">Cal<span class="md-accent">MD</span></span>
          </div>
          <p class="landing-tagline">${m.tagline}</p>
        </header>

        <div class="landing-main">
          ${ICONS.drop}
          <h1 class="drop-title">${m.dropTitle}</h1>
          <p class="drop-hint"><span>${m.dropHint}</span><span>${m.dropHintPaste}</span></p>

          <div class="landing-actions">
            <button type="button" class="btn" id="btn-open-file">${ICONS.file}<span>${m.openFile}</span></button>
            <button type="button" class="btn" id="btn-open-folder">${ICONS.folder}<span>${m.openFolder}</span></button>
            <button type="button" class="btn" id="btn-open-paste">${ICONS.paste}<span>${m.pasteMd}</span></button>
          </div>

          <div class="sample-row">
            <button type="button" class="text-link-btn" id="btn-try-sample">${ICONS.book}<span>${m.trySample}</span></button>
          </div>

          ${recentHtml}
        </div>

        <footer class="landing-footer">
          <div class="landing-prefs">
            <button type="button" class="pill-btn" id="btn-cycle-theme" title="${m.theme} (1–4 / D)">
              ${isDarkTheme(state.prefs.theme) ? ICONS.moon : ICONS.sun}
              <span>${getThemeLabel(state.prefs.theme)}</span>
            </button>
            <button type="button" class="pill-btn" id="btn-toggle-lang" title="${m.language}">
              ${ICONS.globe}
              <span>${state.prefs.lang === 'zh' ? 'EN' : '中文'}</span>
            </button>
            <button type="button" class="pill-btn" id="btn-about">
              ${ICONS.info}
              <span>${m.aboutTitle}</span>
            </button>
          </div>
          <p class="landing-privacy">
            <span>${m.privacyNote}</span>
            <span class="landing-legal">
              <button type="button" class="legal-link" data-open-legal="privacy">${m.privacyPolicy}</button>
              <button type="button" class="legal-link" data-open-legal="terms">${m.termsOfService}</button>
            </span>
          </p>
        </footer>
      </main>
      ${sharedOverlays}
    `;
    bindLandingEvents();
    bindSharedEvents();
    syncScrollLock();
    restoreFocus();
    return;
  }

  const displayName = state.activeDoc?.name || 'Untitled.md';
  const hasMultipleFiles = Boolean(state.bundle && state.bundle.docs.length > 1);

  root.innerHTML = `
    <div class="progress-bar" aria-hidden="true"><div id="progress-fill" class="progress-bar-fill"></div></div>
    <div id="chrome-reveal-zone" class="chrome-reveal-zone" aria-hidden="true"></div>

    <header id="reader-bar" class="reader-bar ${state.chromeHidden ? 'is-hidden' : ''}">
      <div class="bar-left">
        <button type="button" class="icon-btn" id="btn-back-home" title="${m.backHome} (H)" aria-label="${m.backHome}">
          ${ICONS.back}
        </button>
        <button type="button" class="icon-btn ${state.drawerOpen ? 'is-active' : ''}" id="btn-toggle-drawer" title="${hasMultipleFiles ? `${m.toc} / ${m.files}` : m.toc} (T)" aria-label="${m.toc}" aria-expanded="${state.drawerOpen}" aria-controls="reader-drawer">
          ${ICONS.toc}
        </button>
        <div class="doc-title-wrap">
          <span class="doc-title" title="${escapeHtml(displayName)}">${escapeHtml(displayName)}</span>
          <span class="doc-stats">${m.wordsCount(state.wordCount)} · ${m.readTime(state.readingMinutes)}</span>
        </div>
      </div>

      <div class="bar-right">
        <button type="button" class="icon-btn" id="btn-open-file-reader" title="${m.openFile} (O)" aria-label="${m.openFile}">
          ${ICONS.open}
        </button>
        <button type="button" class="icon-btn ${state.prefs.focusMode ? 'is-active' : ''}" id="btn-toggle-focus" title="${m.focusMode} (S)" aria-label="${m.focusMode}" aria-pressed="${state.prefs.focusMode}">
          ${ICONS.focus}
        </button>
        <button type="button" class="icon-btn ${state.settingsOpen ? 'is-active' : ''}" id="btn-toggle-settings" title="${m.appearance} (A)" aria-label="${m.appearance}" aria-expanded="${state.settingsOpen}" aria-controls="settings-popover">
          ${ICONS.type}
        </button>
        <button type="button" class="icon-btn ${state.isFullscreen ? 'is-active' : ''}" id="btn-fullscreen" title="${state.isFullscreen ? m.exitFullscreen : m.fullscreen} (F)" aria-label="${m.fullscreen}">
          ${state.isFullscreen ? ICONS.exitFullscreen : ICONS.fullscreen}
        </button>
        <button type="button" class="icon-btn" id="btn-shortcuts" title="${m.shortcuts} (?)" aria-label="${m.shortcuts}">
          ${ICONS.keyboard}
        </button>
      </div>
    </header>

    <div id="drawer-backdrop" class="drawer-backdrop ${state.drawerOpen ? 'is-open' : ''}"></div>
    <aside id="reader-drawer" class="drawer ${state.drawerOpen ? 'is-open' : ''}" aria-label="${m.toc}">
      <div class="drawer-header">
        <div class="drawer-tabs">
          <button type="button" class="drawer-tab ${state.drawerTab === 'toc' ? 'is-active' : ''}" data-drawer-tab="toc" aria-pressed="${state.drawerTab === 'toc'}">${ICONS.toc}<span>${m.toc}</span></button>
          ${
            hasMultipleFiles
              ? `<button type="button" class="drawer-tab ${state.drawerTab === 'files' ? 'is-active' : ''}" data-drawer-tab="files" aria-pressed="${state.drawerTab === 'files'}">${ICONS.folder}<span>${m.files} (${state.bundle!.docs.length})</span></button>`
              : ''
          }
        </div>
        <button type="button" class="icon-btn" id="btn-close-drawer" aria-label="${m.close}">${ICONS.close}</button>
      </div>
      <div id="drawer-body" class="drawer-body scroll-fade">
        ${renderDrawerBodyHtml()}
      </div>
    </aside>

    <div id="settings-popover" class="popover scroll-fade ${state.settingsOpen ? 'is-open' : ''}" role="dialog" aria-label="${m.appearance}">
      ${renderSettingsHtml()}
    </div>

    <div class="reader-shell">
      <div class="reader-main">
        ${renderFrontmatterHtml(frontmatter)}
        <article id="reader-article" class="prose">${articleHtml}</article>
      </div>
    </div>

    ${sharedOverlays}
  `;

  bindReaderEvents();
  bindSharedEvents();
  syncScrollLock();
  restoreFocus();
}
