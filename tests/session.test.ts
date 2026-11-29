// 页面刷新后的恢复：上次打开的是文件夹里的文档时，图片、文档互链和文件列表都要还在。
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { attachMetaToFile } from '../src/core/files';

vi.mock('../src/core/mermaid', () => ({
  renderMermaidBlocks: vi.fn(async () => {}),
}));

const IMAGE_URL = 'blob:calmd-test/pic';

function folderFile(path: string, content: string, type = 'text/markdown'): File {
  const file = new File([content], path.split('/').pop() ?? path, { type });
  Object.defineProperty(file, 'text', { value: async () => content });
  return attachMetaToFile(file, path);
}

// 模拟「刷新前存下的会话」：当前文档的正文比文件夹快照里的新
vi.mock('../src/core/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/core/storage')>()),
  loadActiveSession: vi.fn(async () => ({
    id: 'notes/a.md',
    name: 'a.md',
    path: 'notes/a.md',
    content: '# Doc A edited\n\n![pic](./img/p.png)\n\n[to b](b.md)\n',
    lastModified: 2,
    scrollRatio: 0,
    fromBundle: true,
  })),
  // 刷新前视口顶端在第三个块（链接那一段）的一半处
  loadSessionAnchor: vi.fn(() => ({ index: 2, offset: 0.5, shift: 0 })),
  loadSessionBundle: vi.fn(async () => ({
    rootName: 'notes',
    files: [
      folderFile('notes/a.md', '# Doc A\n\n![pic](./img/p.png)\n\n[to b](b.md)\n'),
      folderFile('notes/b.md', '# Doc B\n\n[back](./a.md)\n'),
      folderFile('notes/img/p.png', 'png', 'image/png'),
    ],
  })),
}));

const scrollTo = vi.fn();

beforeAll(async () => {
  document.body.innerHTML = '<div id="app"></div>';
  window.scrollTo = scrollTo as typeof window.scrollTo;
  // jsdom 不做排版：让每个块都在视口下方 400px 处、高 200px
  Element.prototype.getBoundingClientRect = () =>
    ({ top: 400, bottom: 600, height: 200, width: 600 }) as DOMRect;
  URL.createObjectURL = vi.fn(() => IMAGE_URL);
  URL.revokeObjectURL = vi.fn();
  globalThis.IntersectionObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  } as unknown as typeof IntersectionObserver;

  await import('../src/main');
  await vi.waitFor(() => expect(document.querySelector('#reader-article h1')).not.toBeNull());
});

describe('restoring a folder session after a reload', () => {
  it('reopens the document with the latest text from the session', () => {
    expect(document.querySelector('#reader-article h1')?.textContent).toBe('Doc A edited');
    expect(document.querySelector('.doc-title')?.textContent).toBe('a.md');
  });

  it('resolves relative images against the restored folder', () => {
    const img = document.querySelector<HTMLImageElement>('#reader-article img');
    expect(img?.getAttribute('src')).toBe(IMAGE_URL);
  });

  it('scrolls back to the block that was at the top of the window', async () => {
    await vi.waitFor(() =>
      expect(scrollTo).toHaveBeenCalledWith({ top: 500, behavior: 'instant' }),
    );
  });

  it('keeps the file list of the folder', () => {
    expect(document.querySelector('[data-drawer-tab="files"]')).not.toBeNull();
  });

  it('follows links to other documents in the folder', async () => {
    document.querySelector<HTMLAnchorElement>('#reader-article a[href="b.md"]')?.click();
    await vi.waitFor(() =>
      expect(document.querySelector('#reader-article h1')?.textContent).toBe('Doc B'),
    );
    expect(document.querySelector('.doc-title')?.textContent).toBe('b.md');
  });
});
