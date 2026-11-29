// 界面层冒烟测试：入口能启动，文档能打开，常用快捷键与浮层联动正常。
// 应用是带模块级状态的单例，下面的用例按顺序共用同一个页面。
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { watchScrollRegions } from '../src/app/focus';

// jsdom 没有布局能力，图表渲染另在真实浏览器里核对
vi.mock('../src/core/mermaid', () => ({
  renderMermaidBlocks: vi.fn(async () => {}),
}));

function press(key: string, init: KeyboardEventInit = {}): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, ...init }));
}

// jsdom 没有 DragEvent：用普通事件带上 dataTransfer，事件发在 window 上，等同于拖到页面任何位置
function dragFiles(type: string, files: File[] = []): void {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], items: [], files } });
  window.dispatchEvent(event);
}

function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} not found`);
  return el as T;
}

function isOpen(id: string): boolean {
  return byId(id).classList.contains('is-open');
}

beforeAll(async () => {
  document.body.innerHTML = '<div id="app"></div>';
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  globalThis.IntersectionObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  } as unknown as typeof IntersectionObserver;

  await import('../src/main');
  await vi.waitFor(() => expect(document.querySelector('.landing')).not.toBeNull());
});

describe('app shell', () => {
  it('starts on the landing page with the import actions', () => {
    expect(document.querySelector('.landing h1')).not.toBeNull();
    expect(document.getElementById('btn-open-file')).not.toBeNull();
    expect(document.getElementById('btn-open-folder')).not.toBeNull();
    expect(document.getElementById('btn-open-paste')).not.toBeNull();
  });

  it('lights up the whole window while a file is dragged over it', () => {
    dragFiles('dragenter');
    expect(byId('drop-overlay').classList.contains('is-visible')).toBe(true);
    dragFiles('dragleave');
    expect(byId('drop-overlay').classList.contains('is-visible')).toBe(false);
  });

  it('switches the interface language on the landing page', () => {
    const before = document.documentElement.lang;
    const tagline = document.querySelector('.landing-tagline')?.textContent;
    expect(document.title).toBe(`CalMD — ${tagline}`);
    byId('btn-toggle-lang').click();
    expect(document.title).not.toBe(`CalMD — ${tagline}`);
    expect(document.documentElement.lang).not.toBe(before);
    expect(document.querySelector('.landing-tagline')?.textContent).not.toBe(tagline);
    byId('btn-toggle-lang').click();
    expect(document.documentElement.lang).toBe(before);
  });

  it('opens the sample document in the reader with a table of contents', async () => {
    byId('btn-try-sample').click();
    await vi.waitFor(() => expect(document.querySelector('#reader-article h1')).not.toBeNull());
    expect(document.querySelector('.landing')).toBeNull();
    expect(document.querySelectorAll('#drawer-body .toc-link').length).toBeGreaterThan(0);
    expect(document.title).toContain('CalMD');
  });

  it('toggles the contents drawer with T and closes it with Escape', () => {
    press('t');
    expect(isOpen('reader-drawer')).toBe(true);
    press('Escape');
    expect(isOpen('reader-drawer')).toBe(false);
  });

  it('opens the appearance popover with A and applies theme and layout changes', () => {
    press('a');
    expect(isOpen('settings-popover')).toBe(true);

    document.querySelector<HTMLButtonElement>('[data-set-theme="ink"]')?.click();
    expect(document.documentElement.dataset.theme).toBe('ink');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    const measure = document.documentElement.style.getPropertyValue('--reader-measure');
    press('w');
    expect(document.documentElement.style.getPropertyValue('--reader-measure')).not.toBe(measure);

    const size = document.documentElement.style.getPropertyValue('--reader-size');
    press(']');
    expect(document.documentElement.style.getPropertyValue('--reader-size')).not.toBe(size);

    press('Escape');
    expect(isOpen('settings-popover')).toBe(false);
    press('1');
    expect(document.documentElement.dataset.theme).toBe('paper');
  });

  it('toggles focus mode with S', () => {
    const before = document.body.classList.contains('focus-mode');
    press('s');
    expect(document.body.classList.contains('focus-mode')).toBe(!before);
    press('s');
    expect(document.body.classList.contains('focus-mode')).toBe(before);
  });

  it('shows the shortcuts dialog with ? and blocks other keys while it is open', () => {
    press('?');
    expect(isOpen('shortcuts-modal')).toBe(true);
    press('t');
    expect(isOpen('reader-drawer')).toBe(false);
    press('?');
    expect(isOpen('shortcuts-modal')).toBe(false);
  });

  it('exposes focus mode as a switch and keeps keyboard focus on it', () => {
    press('a');
    const toggle = () => byId('toggle-focus-setting');
    expect(toggle().getAttribute('role')).toBe('switch');
    const before = toggle().getAttribute('aria-checked');
    toggle().focus();
    toggle().click();
    expect(toggle().getAttribute('aria-checked')).not.toBe(before);
    expect(document.activeElement).toBe(toggle());
    expect(byId('btn-toggle-focus').getAttribute('aria-pressed')).toBe(
      toggle().getAttribute('aria-checked'),
    );
    toggle().click();
    expect(toggle().getAttribute('aria-checked')).toBe(before);
    press('Escape');
  });

  it('keeps the appearance popover open and focused when the language changes', async () => {
    press('a');
    const inactive = (): HTMLButtonElement => {
      const btn = document.querySelector<HTMLButtonElement>('[data-set-lang][aria-pressed="false"]');
      if (!btn) throw new Error('language button not found');
      return btn;
    };
    const lang = document.documentElement.lang;
    const label = byId('font-dec').getAttribute('aria-label');
    const target = inactive().dataset.setLang;

    inactive().focus();
    inactive().click();
    await vi.waitFor(() => expect(byId('font-dec').getAttribute('aria-label')).not.toBe(label));
    expect(document.documentElement.lang).not.toBe(lang);
    expect(isOpen('settings-popover')).toBe(true);
    expect((document.activeElement as HTMLElement).dataset.setLang).toBe(target);

    inactive().click();
    await vi.waitFor(() => expect(byId('font-dec').getAttribute('aria-label')).toBe(label));
    press('Escape');
    expect(isOpen('settings-popover')).toBe(false);
  });

  it('moves focus into the shortcuts dialog, keeps Tab inside and hands focus back', () => {
    byId('btn-shortcuts').focus();
    byId('btn-shortcuts').click();
    expect(isOpen('shortcuts-modal')).toBe(true);
    expect(document.activeElement).toBe(byId('close-shortcuts-modal'));
    expect(document.documentElement.classList.contains('has-modal')).toBe(true);

    const body = document.querySelector<HTMLElement>('#shortcuts-modal .modal-body');
    body?.focus();
    body?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(byId('close-shortcuts-modal'));

    press('Escape');
    expect(isOpen('shortcuts-modal')).toBe(false);
    expect(document.activeElement).toBe(byId('btn-shortcuts'));
    expect(document.documentElement.classList.contains('has-modal')).toBe(false);
  });

  it('returns to the landing page with H', () => {
    press('h');
    expect(document.querySelector('.landing')).not.toBeNull();
    expect(document.getElementById('reader-article')).toBeNull();
  });

  it('opens a file dropped anywhere on the landing page', async () => {
    // jsdom 的 File 没有 text()
    const file = new File(['# Dropped title\n\nBody'], 'dropped.md', { type: 'text/markdown' });
    Object.defineProperty(file, 'text', { value: async () => '# Dropped title\n\nBody' });
    dragFiles('dragenter');
    dragFiles('drop', [file]);

    await vi.waitFor(() =>
      expect(document.querySelector('#reader-article h1')?.textContent).toContain('Dropped title'),
    );
    expect(byId('drop-overlay').classList.contains('is-visible')).toBe(false);
    expect(document.querySelector('.doc-title')?.textContent).toBe('dropped.md');

    press('h');
    expect(document.querySelector('.landing')).not.toBeNull();
  });

  it('opens pasted Markdown and sanitizes it', async () => {
    press('v');
    expect(isOpen('paste-modal')).toBe(true);
    byId<HTMLTextAreaElement>('paste-textarea').value =
      '# Pasted title\n\nHello <script>window.__calmdPwned = true</script> [x](javascript:alert(1))';
    byId('confirm-paste-btn').click();

    await vi.waitFor(() =>
      expect(document.querySelector('#reader-article h1')?.textContent).toContain('Pasted title'),
    );
    const article = byId('reader-article');
    expect(article.querySelector('script')).toBeNull();
    expect(article.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(document.querySelector('.doc-title')?.textContent).toBe('Pasted title.md');
  });
});

describe('scroll regions', () => {
  it('makes blocks wider than the column focusable and releases them once they fit', () => {
    const root = document.createElement('div');
    root.innerHTML = '<pre>wide</pre><div class="table-wrap">fits</div>';
    const pre = root.querySelector('pre') as HTMLElement;
    let contentWidth = 500;
    Object.defineProperty(pre, 'scrollWidth', { get: () => contentWidth });
    Object.defineProperty(pre, 'clientWidth', { get: () => 200 });

    watchScrollRegions(root, () => 'Code block');
    expect(pre.tabIndex).toBe(0);
    expect(pre.getAttribute('aria-label')).toBe('Code block');
    expect(root.querySelector('.table-wrap')?.hasAttribute('tabindex')).toBe(false);

    contentWidth = 180;
    watchScrollRegions(root, () => 'Code block');
    expect(pre.hasAttribute('tabindex')).toBe(false);
    expect(pre.hasAttribute('aria-label')).toBe(false);
  });
});
