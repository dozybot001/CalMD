// 目录/文件抽屉、粘贴与快捷键弹窗、图片 Lightbox
import { setChromeVisible, syncScrollLock } from './chrome';
import { openDocument } from './document';
import { focusBack, focusInto, scrollBehavior } from './focus';
import { ICONS } from './icons';
import { escapeHtml, state, t } from './state';

export function renderDrawerBodyHtml(): string {
  const m = t();
  if (state.drawerTab === 'files' && state.bundle) {
    return `
      <div>
        ${state.bundle.docs
          .map(
            (d, idx) => `
          <button type="button" class="file-item ${state.activeDoc?.id === d.id ? 'is-active' : ''}" data-open-bundle-idx="${idx}" title="${escapeHtml(d.path)}"${state.activeDoc?.id === d.id ? ' aria-current="true"' : ''}>
            ${ICONS.file}
            <span class="file-item-text">${escapeHtml(d.path)}</span>
          </button>`,
          )
          .join('')}
      </div>`;
  }

  if (state.toc.length === 0) {
    return `<div class="drawer-empty">${m.noHeadings}</div>`;
  }

  return `
    <ul class="toc-list">
      ${state.toc
        .map(
          (item) => `
        <li>
          <a class="toc-link toc-level-${item.level}" href="#${escapeHtml(item.id)}">${escapeHtml(item.text)}</a>
        </li>`,
        )
        .join('')}
    </ul>`;
}

export function renderShortcutsModalBody(): string {
  const m = t();
  return `
    <div class="shortcut-group">
      <h3 class="shortcut-group-title">${m.scGroupNav}</h3>
      <div class="shortcuts-grid">
        <div class="shortcut-row"><span>${m.scScroll}</span><span class="shortcut-keys"><kbd>J</kbd><kbd>K</kbd></span></div>
        <div class="shortcut-row"><span>${m.scHeadings}</span><span class="shortcut-keys"><kbd>N</kbd><kbd>P</kbd></span></div>
        <div class="shortcut-row"><span>${m.scTopBottom}</span><span class="shortcut-keys"><kbd>G</kbd><kbd>Shift+G</kbd></span></div>
        <div class="shortcut-row"><span>${m.scPrevNextDoc}</span><span class="shortcut-keys"><kbd>,</kbd><kbd>.</kbd></span></div>
        <div class="shortcut-row"><span>${m.scHome}</span><span class="shortcut-keys"><kbd>H</kbd></span></div>
      </div>
    </div>
    <div class="shortcut-group">
      <h3 class="shortcut-group-title">${m.scGroupView}</h3>
      <div class="shortcuts-grid">
        <div class="shortcut-row"><span>${m.scFullscreen}</span><span class="shortcut-keys"><kbd>F</kbd></span></div>
        <div class="shortcut-row"><span>${m.scFocus}</span><span class="shortcut-keys"><kbd>S</kbd></span></div>
        <div class="shortcut-row"><span>${m.scToc}</span><span class="shortcut-keys"><kbd>T</kbd></span></div>
        <div class="shortcut-row"><span>${m.scFiles}</span><span class="shortcut-keys"><kbd>B</kbd></span></div>
        <div class="shortcut-row"><span>${m.scAppearance}</span><span class="shortcut-keys"><kbd>A</kbd></span></div>
        <div class="shortcut-row"><span>${m.scChrome}</span><span class="shortcut-keys"><kbd>M</kbd></span></div>
        <div class="shortcut-row"><span>${m.scClose}</span><span class="shortcut-keys"><kbd>Esc</kbd></span></div>
      </div>
    </div>
    <div class="shortcut-group">
      <h3 class="shortcut-group-title">${m.scGroupType}</h3>
      <div class="shortcuts-grid">
        <div class="shortcut-row"><span>${m.scThemes}</span><span class="shortcut-keys"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd></span></div>
        <div class="shortcut-row"><span>${m.scDarkToggle}</span><span class="shortcut-keys"><kbd>D</kbd></span></div>
        <div class="shortcut-row"><span>${m.scFontSize}</span><span class="shortcut-keys"><kbd>[</kbd><kbd>]</kbd></span></div>
        <div class="shortcut-row"><span>${m.scMeasure}</span><span class="shortcut-keys"><kbd>W</kbd></span></div>
        <div class="shortcut-row"><span>${m.scLineHeight}</span><span class="shortcut-keys"><kbd>L</kbd></span></div>
        <div class="shortcut-row"><span>${m.scFont}</span><span class="shortcut-keys"><kbd>Y</kbd></span></div>
        <div class="shortcut-row"><span>${m.scOpen}</span><span class="shortcut-keys"><kbd>O</kbd></span></div>
        <div class="shortcut-row"><span>${m.scOpenFolder}</span><span class="shortcut-keys"><kbd>Shift+O</kbd></span></div>
        <div class="shortcut-row"><span>${m.scPaste}</span><span class="shortcut-keys"><kbd>V</kbd></span></div>
        <div class="shortcut-row"><span>${m.scReload}</span><span class="shortcut-keys"><kbd>R</kbd></span></div>
      </div>
    </div>
  `;
}

export function setDrawerTab(tab: 'toc' | 'files'): void {
  state.drawerTab = tab;
  document.querySelectorAll<HTMLButtonElement>('[data-drawer-tab]').forEach((el) => {
    const active = el.dataset.drawerTab === state.drawerTab;
    el.classList.toggle('is-active', active);
    el.setAttribute('aria-pressed', String(active));
  });
  const body = document.getElementById('drawer-body');
  if (body) {
    body.innerHTML = renderDrawerBodyHtml();
    bindDrawerBodyEvents();
  }
}

export function setDrawerOpen(open: boolean, tab?: 'toc' | 'files'): void {
  if (tab) {
    setDrawerTab(tab);
  }
  const wasOpen = state.drawerOpen;
  state.drawerOpen = open;
  if (open) {
    state.settingsOpen = false;
    setChromeVisible(true);
  }
  const drawer = document.getElementById('reader-drawer');
  const toggle = document.getElementById('btn-toggle-drawer');
  drawer?.classList.toggle('is-open', open);
  document.getElementById('drawer-backdrop')?.classList.toggle('is-open', open);
  toggle?.classList.toggle('is-active', open);
  toggle?.setAttribute('aria-expanded', String(open));
  document.getElementById('settings-popover')?.classList.remove('is-open');
  const settingsToggle = document.getElementById('btn-toggle-settings');
  settingsToggle?.classList.remove('is-active');
  settingsToggle?.setAttribute('aria-expanded', 'false');
  if (open && !wasOpen) {
    focusInto(
      'reader-drawer',
      drawer?.querySelector<HTMLElement>('.toc-link.is-active, .file-item.is-active') ??
        drawer?.querySelector<HTMLElement>('.drawer-tab.is-active'),
    );
  } else if (!open && wasOpen) {
    focusBack('reader-drawer');
  }
}

export function bindDrawerBodyEvents(): void {
  const body = document.getElementById('drawer-body');
  if (!body) return;

  body.querySelectorAll<HTMLAnchorElement>('.toc-link').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = link.getAttribute('href')?.slice(1);
      if (targetId) {
        document.getElementById(targetId)?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
      }
      setDrawerOpen(false);
    });
  });

  body.querySelectorAll<HTMLButtonElement>('[data-open-bundle-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.openBundleIdx);
      const doc = state.bundle?.docs[idx];
      if (!doc) return;
      void openDocument(doc, { bundle: state.bundle, persistRecent: false });
    });
  });
}

export function openPasteModal(): void {
  if (state.pasteOpen) return;
  state.pasteOpen = true;
  document.getElementById('paste-modal')?.classList.add('is-open');
  syncScrollLock();
  focusInto('paste-modal', document.getElementById('paste-textarea'));
  growPasteArea();
}

export function closePasteModal(): void {
  if (!state.pasteOpen) return;
  state.pasteOpen = false;
  document.getElementById('paste-modal')?.classList.remove('is-open');
  syncScrollLock();
  focusBack('paste-modal');
}

/** 粘贴框随内容增高；浏览器不支持 field-sizing 时用脚本量高度 */
export function growPasteArea(): void {
  const area = document.getElementById('paste-textarea') as HTMLTextAreaElement | null;
  if (!area || !state.pasteOpen) return;
  if (typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content')) return;
  area.style.height = 'auto';
  area.style.height = `${area.scrollHeight + area.offsetHeight - area.clientHeight}px`;
}

export function submitPasteModal(): void {
  const area = document.getElementById('paste-textarea') as HTMLTextAreaElement | null;
  const text = area?.value.trim() || '';
  if (!text) return;
  closePasteModal();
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
}

export function setShortcutsOpen(open: boolean): void {
  if (state.shortcutsOpen === open) return;
  state.shortcutsOpen = open;
  document.getElementById('shortcuts-modal')?.classList.toggle('is-open', open);
  syncScrollLock();
  if (open) {
    focusInto('shortcuts-modal', document.getElementById('close-shortcuts-modal'));
  } else {
    focusBack('shortcuts-modal');
  }
}

/** 正文里能点开放大的图片也能用键盘聚焦，按回车或空格放大；带链接的图片跟随链接 */
export function markZoomableImages(): void {
  const label = t().zoomImage;
  document.querySelectorAll<HTMLImageElement>('#reader-article img.readable-img').forEach((img) => {
    if (img.closest('a')) return;
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', img.alt ? `${label}: ${img.alt}` : label);
  });
}

export function openLightbox(src: string, alt: string): void {
  const lb = document.getElementById('calmd-lightbox');
  const img = document.getElementById('calmd-lightbox-img') as HTMLImageElement | null;
  if (!lb || !img) return;
  img.src = src;
  img.alt = alt;
  lb.classList.add('is-open');
  lb.setAttribute('aria-hidden', 'false');
}

export function closeLightbox(): void {
  const lb = document.getElementById('calmd-lightbox');
  if (!lb) return;
  lb.classList.remove('is-open');
  lb.setAttribute('aria-hidden', 'true');
}
