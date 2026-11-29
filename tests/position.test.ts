// 阅读位置：按「视口顶端在第几个块、块内多深」记录和还原，不受上方图片有没有加载的影响。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { captureAnchor, restoreReadingPosition, stopPositionPin } from '../src/app/position';
import {
  clearSessionScroll,
  loadSessionAnchor,
  loadSessionScroll,
  saveSessionScroll,
} from '../src/core/storage';

interface Block {
  height: number;
  hidden?: boolean;
}

const ARTICLE_TOP = 100;
const GAP = 20;
let scrollY = 0;
let blocks: Block[] = [];

// jsdom 不做排版：按块高和块间距算出每个块相对视口的位置
function mount(layout: Block[]): HTMLElement {
  blocks = layout;
  document.body.innerHTML = '<article id="reader-article"></article>';
  const article = document.getElementById('reader-article') as HTMLElement;
  blocks.forEach((block, i) => {
    const el = document.createElement('p');
    el.appendChild(document.createElement('img'));
    el.getBoundingClientRect = () => {
      if (block.hidden) return { top: 0, bottom: 0, height: 0, width: 0 } as DOMRect;
      const top =
        ARTICLE_TOP +
        blocks.slice(0, i).reduce((sum, b) => sum + (b.hidden ? 0 : b.height + GAP), 0) -
        scrollY;
      return { top, bottom: top + block.height, height: block.height, width: 600 } as DOMRect;
    };
    article.appendChild(el);
  });
  return article;
}

beforeEach(() => {
  scrollY = 0;
  Object.defineProperty(window, 'scrollY', { get: () => scrollY, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 1000, configurable: true });
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    value: 5000,
    configurable: true,
  });
  window.scrollTo = vi.fn((options?: ScrollToOptions | number) => {
    scrollY = typeof options === 'object' ? (options.top ?? 0) : 0;
  }) as typeof window.scrollTo;
});

afterEach(() => {
  stopPositionPin();
  vi.useRealTimers();
});

describe('remembering the block at the top of the window', () => {
  it('records which block the top edge cuts through and how far into it', () => {
    mount([{ height: 200 }, { height: 300 }, { height: 400 }]);
    scrollY = 395; // 第二块从 320 开始，高 300
    expect(captureAnchor()).toEqual({ index: 1, offset: 0.25, shift: 0 });
  });

  it('records the distance to the next block when the top edge is between two blocks', () => {
    mount([{ height: 200 }, { height: 300 }, { height: 400 }]);
    scrollY = 630; // 第二块到 620 结束，第三块从 640 开始
    expect(captureAnchor()).toEqual({ index: 2, offset: 0, shift: -10 });
  });

  it('has no anchor while the window is still above the text', () => {
    mount([{ height: 200 }, { height: 300 }]);
    scrollY = 50;
    expect(captureAnchor()).toBeNull();
  });

  it('skips blocks that are not displayed', () => {
    mount([{ height: 200 }, { height: 0, hidden: true }, { height: 300 }, { height: 400 }]);
    scrollY = 395;
    expect(captureAnchor()).toEqual({ index: 2, offset: 0.25, shift: 0 });
  });

  it('stays on the last block when the window is past the end of the text', () => {
    mount([{ height: 200 }, { height: 300 }]);
    scrollY = 700; // 最后一块到 620 结束
    expect(captureAnchor()).toEqual({ index: 1, offset: 1, shift: 80 });
  });
});

describe('returning to the remembered block', () => {
  it('lands on the same text when an image above has not loaded yet', () => {
    mount([{ height: 200 }, { height: 300 }, { height: 400 }]);
    scrollY = 395;
    const anchor = captureAnchor();

    blocks[0].height = 0; // 刷新后上方的图片还没加载，不占高度
    scrollY = 0;
    restoreReadingPosition(anchor, 0.5);

    expect(window.scrollTo).toHaveBeenCalledWith({ top: 195, behavior: 'instant' });
    expect(captureAnchor()).toEqual(anchor);
  });

  it('follows the block when an image loads afterwards, until the reader scrolls', () => {
    const article = mount([{ height: 0 }, { height: 300 }, { height: 400 }]);
    const anchor = { index: 1, offset: 0.25, shift: 0 };
    restoreReadingPosition(anchor, 0.5);
    expect(scrollY).toBe(195);

    blocks[0].height = 200;
    article.querySelector('img')?.dispatchEvent(new Event('load'));
    expect(scrollY).toBe(395);

    window.dispatchEvent(new Event('wheel'));
    blocks[0].height = 500;
    article.querySelector('img')?.dispatchEvent(new Event('load'));
    expect(scrollY).toBe(395);
  });

  it('stops following a few seconds after the restore', () => {
    vi.useFakeTimers();
    const article = mount([{ height: 0 }, { height: 300 }]);
    restoreReadingPosition({ index: 1, offset: 0, shift: 0 }, 0);
    expect(scrollY).toBe(120);

    vi.advanceTimersByTime(3000);
    blocks[0].height = 200;
    article.querySelector('img')?.dispatchEvent(new Event('load'));
    expect(scrollY).toBe(120);
  });

  it('falls back to the share of the page when the block no longer exists', () => {
    mount([{ height: 200 }]);
    restoreReadingPosition({ index: 9, offset: 0, shift: 0 }, 0.5);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 2000 });
  });

  it('falls back to the share of the page when there is no anchor', () => {
    mount([{ height: 200 }]);
    restoreReadingPosition(null, 0.25);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 1000 });
  });
});

describe('keeping the anchor across a refresh', () => {
  afterEach(() => clearSessionScroll());

  it('stores the anchor next to the scroll ratio of the same document', () => {
    saveSessionScroll('doc-1', 0.42, { index: 3, offset: 0.5, shift: 0 });
    expect(loadSessionAnchor('doc-1')).toEqual({ index: 3, offset: 0.5, shift: 0 });
    expect(loadSessionScroll('doc-1')).toBe(0.42);
    expect(loadSessionAnchor('doc-2')).toBeNull();
  });

  it('has no anchor when none was stored or the stored one is malformed', () => {
    saveSessionScroll('doc-1', 0.42);
    expect(loadSessionAnchor('doc-1')).toBeNull();
    saveSessionScroll('doc-1', 0.42, { index: -1, offset: 0, shift: 0 });
    expect(loadSessionAnchor('doc-1')).toBeNull();
    saveSessionScroll('doc-1', 0.42, { index: 1.5, offset: 0, shift: 0 });
    expect(loadSessionAnchor('doc-1')).toBeNull();
  });
});
