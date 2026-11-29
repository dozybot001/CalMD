// 关于弹窗：产品标志与版本、简介、出品方、官网与反馈；隐私政策和用户协议在同一个弹窗里打开
import type { Lang } from '../core/i18n';
import { getLegalDoc, type LegalDocId } from '../core/legal';
import { renderMarkdown } from '../core/markdown';
import { syncScrollLock } from './chrome';
import { focusBack, focusInto } from './focus';
import { ICONS } from './icons';
import { escapeHtml, state, t, type AboutView } from './state';

const TENON_SITE = 'https://tenonai.cn/';
const SUPPORT_EMAIL = 'support@tenonai.cn';
const SOURCE_URL: Record<Lang, string> = {
  zh: 'https://gitee.com/dozybot/calmd',
  en: 'https://github.com/dozybot001/CalMD',
};

/** 构建号为空（不在 git 仓库里构建）时只写版本号 */
export function versionLabel(): string {
  return t().aboutVersion(__APP_VERSION__, __APP_BUILD__);
}

function viewTitle(view: AboutView): string {
  const m = t();
  if (view === 'privacy') return m.privacyPolicy;
  if (view === 'terms') return m.termsOfService;
  return m.aboutTitle;
}

function renderAboutBody(): string {
  const m = t();
  const subject = encodeURIComponent(`CalMD ${__APP_VERSION__}${__APP_BUILD__ ? ` (${__APP_BUILD__})` : ''}`);
  return `
    <div class="about">
      <div class="brand about-brand">
        ${ICONS.logo}
        <span class="brand-wordmark">Cal<span class="md-accent">MD</span></span>
      </div>
      <p class="about-version">${escapeHtml(versionLabel())}</p>

      <div class="about-text">
        <p>${m.aboutIntro}</p>
        <p>${m.aboutDetail}</p>
      </div>

      <a class="publisher" href="${TENON_SITE}" target="_blank" rel="noopener" aria-label="${m.publisherLabel}">
        <span class="publisher-label">${m.publisher}</span>
        <span class="publisher-mark">${ICONS.tenon}<span>${m.publisherName}</span></span>
      </a>

      <ul class="about-links">
        <li><a href="${TENON_SITE}" target="_blank" rel="noopener">tenonai.cn</a></li>
        <li><a href="mailto:${SUPPORT_EMAIL}?subject=${subject}">${m.feedback}<span class="about-email">${SUPPORT_EMAIL}</span></a></li>
      </ul>
      <ul class="about-links">
        <li><button type="button" class="about-link-btn" data-about-view="privacy">${m.privacyPolicy}</button></li>
        <li><button type="button" class="about-link-btn" data-about-view="terms">${m.termsOfService}</button></li>
        <li><a href="${SOURCE_URL[state.prefs.lang]}" target="_blank" rel="noopener">${m.sourceCode}</a></li>
      </ul>
    </div>`;
}

/** 协议正文和文档用同一套渲染与净化；去掉标题的 id，免得和正在读的文档里的标题重名 */
function renderLegalBody(id: LegalDocId): string {
  const m = t();
  const { html } = renderMarkdown(getLegalDoc(id, state.prefs.lang), {
    calloutLabels: m.calloutLabels,
    copyLabel: m.copy,
  });
  const box = document.createElement('div');
  box.innerHTML = html;
  box.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  return `<article class="prose legal-prose">${box.innerHTML}</article>`;
}

function renderAboutDialog(): string {
  const m = t();
  const view = state.aboutView;
  const isLegal = view !== 'about';
  // 协议全文里只有末尾一个邮箱链接，正文区自己要能聚焦，才能从头用方向键滚动
  const bodyAttrs = isLegal ? ' tabindex="0" role="group" aria-labelledby="about-modal-title"' : '';
  return `
    <div class="modal-header">
      <div class="modal-heading">
        ${
          isLegal
            ? `<button type="button" class="icon-btn" id="about-back" title="${m.aboutTitle}" aria-label="${m.aboutTitle}">${ICONS.back}</button>`
            : ''
        }
        <h2 class="modal-title" id="about-modal-title">${viewTitle(view)}</h2>
      </div>
      <button type="button" class="icon-btn" id="close-about-modal" aria-label="${m.close}">${ICONS.close}</button>
    </div>
    <div class="modal-body scroll-fade" id="about-body"${bodyAttrs}>
      ${isLegal ? renderLegalBody(view) : renderAboutBody()}
    </div>`;
}

export function renderAboutModalHtml(): string {
  return `
    <div id="about-modal" class="modal-backdrop ${state.aboutOpen ? 'is-open' : ''}">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="about-modal-title">
        ${renderAboutDialog()}
      </div>
    </div>`;
}

/** 在弹窗里换页：关于页 ↔ 协议全文。从协议返回关于页时，焦点落回刚才点的那个入口 */
function showAboutView(view: AboutView, returning = false): void {
  const from = state.aboutView;
  state.aboutView = view;
  const dialog = document.querySelector<HTMLElement>('#about-modal .modal');
  if (!dialog) return;
  dialog.innerHTML = renderAboutDialog();
  bindAboutDialogEvents();
  let target: HTMLElement | null = document.getElementById('close-about-modal');
  if (view !== 'about') {
    target = document.getElementById('about-body');
  } else if (returning) {
    target = dialog.querySelector<HTMLElement>(`[data-about-view="${from}"]`) ?? target;
  }
  target?.focus({ preventScroll: true });
}

export function setAboutOpen(open: boolean, view: AboutView = 'about'): void {
  const modal = document.getElementById('about-modal');
  if (!open) {
    if (!state.aboutOpen) return;
    state.aboutOpen = false;
    modal?.classList.remove('is-open');
    syncScrollLock();
    focusBack('about-modal');
    return;
  }
  // 先记下打开前的焦点，换好内容后再把焦点移进弹窗
  focusInto('about-modal', null);
  state.aboutOpen = true;
  modal?.classList.add('is-open');
  syncScrollLock();
  showAboutView(view);
}

/** 弹窗里的控件：换页后内容重画，要重新绑定 */
function bindAboutDialogEvents(): void {
  document.getElementById('close-about-modal')?.addEventListener('click', () => setAboutOpen(false));
  document.getElementById('about-back')?.addEventListener('click', () => showAboutView('about', true));
  document.querySelectorAll<HTMLButtonElement>('#about-modal [data-about-view]').forEach((btn) => {
    btn.addEventListener('click', () => showAboutView(btn.dataset.aboutView as AboutView));
  });
}

export function bindAboutEvents(): void {
  document.getElementById('about-modal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) setAboutOpen(false);
  });
  bindAboutDialogEvents();
}
