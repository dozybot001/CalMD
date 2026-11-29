// 阅读位置：记住视口顶端落在正文第几个块、块内多深。
// 图片是按需加载的，没加载的图片不占高度；刷新后按全文百分比还原会落到后面的段落，按块还原不受影响。
import type { ReadingAnchor } from '../core/storage';

/** 还原后的一小段时间里，图片加载完把正文撑高时重新对位；读者自己动了就停 */
const PIN_MS = 3000;
const USER_INPUT = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

let releasePin: (() => void) | null = null;

function blocksOf(): HTMLCollection | null {
  return document.getElementById('reader-article')?.children ?? null;
}

/** 从 from 起第一个有尺寸的块；隐藏的块没有尺寸，不能拿来定位 */
function boxAt(blocks: HTMLCollection, from: number): { index: number; rect: DOMRect } | null {
  for (let i = from; i < blocks.length; i++) {
    const rect = blocks[i].getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) return { index: i, rect };
  }
  return null;
}

/** 当前视口顶端所在的块。视口还在正文第一块上方时没有锚点，返回 null */
export function captureAnchor(): ReadingAnchor | null {
  const blocks = blocksOf();
  if (!blocks || blocks.length === 0) return null;
  const first = boxAt(blocks, 0);
  if (!first || first.rect.top > 0) return null;

  // 块按文档顺序自上而下排，二分找第一个底边在视口顶端以下的块
  let lo = first.index;
  let hi = blocks.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const box = boxAt(blocks, mid);
    if (!box || box.rect.bottom > 0) hi = mid;
    else lo = mid + 1;
  }

  let hit = boxAt(blocks, lo);
  // lo 之后都是隐藏块：视口已经越过正文末尾，退回最后一个有尺寸的块
  for (let i = lo - 1; !hit && i >= first.index; i--) hit = boxAt(blocks, i);
  if (!hit) return null;

  const { top, bottom, height } = hit.rect;
  if (top > 0) return { index: hit.index, offset: 0, shift: -top };
  if (bottom <= 0) return { index: hit.index, offset: 1, shift: -bottom };
  return { index: hit.index, offset: height > 0 ? -top / height : 0, shift: 0 };
}

function anchorTop(anchor: ReadingAnchor): number | null {
  const block = blocksOf()?.[anchor.index];
  if (!block) return null;
  const rect = block.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return Math.max(0, Math.round(window.scrollY + rect.top + rect.height * anchor.offset + anchor.shift));
}

function scrollToAnchor(anchor: ReadingAnchor): boolean {
  const top = anchorTop(anchor);
  if (top === null) return false;
  // 差不到一个像素就不动；差一个像素也要对回去，否则每刷新一次漂一点
  if (Math.abs(top - window.scrollY) >= 1) {
    window.scrollTo({ top, behavior: 'instant' as ScrollBehavior });
  }
  return true;
}

export function stopPositionPin(): void {
  releasePin?.();
}

function pinUntilInput(anchor: ReadingAnchor): void {
  const article = document.getElementById('reader-article');
  if (!article) return;

  const onLoad = (e: Event): void => {
    if (e.target instanceof HTMLImageElement) scrollToAnchor(anchor);
  };
  const stop = (): void => {
    article.removeEventListener('load', onLoad, true);
    USER_INPUT.forEach((type) => window.removeEventListener(type, stop, true));
    window.clearTimeout(timer);
    if (releasePin === stop) releasePin = null;
  };
  // load 事件不冒泡，在正文上用捕获阶段监听
  article.addEventListener('load', onLoad, true);
  USER_INPUT.forEach((type) =>
    window.addEventListener(type, stop, { capture: true, passive: true }),
  );
  const timer = window.setTimeout(stop, PIN_MS);
  releasePin = stop;
}

/** 还原阅读位置：有锚点按锚点，没有或对不上时按全文比例 */
export function restoreReadingPosition(
  anchor: ReadingAnchor | null | undefined,
  ratio: number,
): void {
  stopPositionPin();
  if (anchor && scrollToAnchor(anchor)) {
    pinUntilInput(anchor);
    return;
  }
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  if (scrollable > 0 && ratio > 0.01) {
    window.scrollTo({ top: Math.round(scrollable * ratio) });
  }
}
