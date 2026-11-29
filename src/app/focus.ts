// 键盘焦点：重绘后找回焦点、浮层开关时移交焦点、弹窗内循环 Tab
const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input:not([type="hidden"]), select, [tabindex]:not([tabindex="-1"])';

const returnTargets = new Map<string, HTMLElement | null>();

/** 记下焦点所在的控件；这片区域重绘后调用返回的函数，把焦点放回同一个控件 */
export function rememberFocus(scope: HTMLElement | null): () => void {
  const el = document.activeElement as HTMLElement | null;
  if (!scope || !el || !scope.contains(el)) return () => {};
  const dataAttr = Array.from(el.attributes).find(
    (a) => a.name.startsWith('data-') && /^[\w-]*$/.test(a.value),
  );
  const selector = el.id
    ? `[id="${el.id}"]`
    : dataAttr
      ? `[${dataAttr.name}="${dataAttr.value}"]`
      : '';
  if (!selector) return () => {};
  return () => scope.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
}

/** 打开浮层：记下原来的焦点，再把焦点移到浮层里 */
export function focusInto(panelId: string, target: HTMLElement | null | undefined): void {
  const panel = document.getElementById(panelId);
  const active = document.activeElement as HTMLElement | null;
  if (!panel?.contains(active)) returnTargets.set(panelId, active);
  target?.focus({ preventScroll: true });
}

/** 关闭浮层：焦点还留在浮层里时，交还给打开前的控件 */
export function focusBack(panelId: string): void {
  const panel = document.getElementById(panelId);
  const previous = returnTargets.get(panelId);
  returnTargets.delete(panelId);
  const active = document.activeElement as HTMLElement | null;
  if (!panel || !active || !panel.contains(active)) return;
  // 整页重绘过的话原来的节点已经换掉，按 id 找回同一个控件
  const target = previous?.isConnected
    ? previous
    : previous?.id
      ? document.getElementById(previous.id)
      : null;
  if (target && target !== document.body) {
    target.focus({ preventScroll: true });
  } else {
    active.blur();
  }
}

/** 弹窗打开时，Tab 只在弹窗内的控件之间循环 */
export function trapTab(container: HTMLElement, e: KeyboardEvent): void {
  if (e.key !== 'Tab') return;
  const items = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE));
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  const outside = !container.contains(active);
  if (e.shiftKey && (active === first || outside)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || outside)) {
    e.preventDefault();
    first.focus();
  }
}

const SCROLL_REGIONS = 'pre, .table-wrap, .math-block, .calmd-mermaid';
let regionObserver: ResizeObserver | null = null;

/** 内容比版心宽、要左右滚动的块（代码、表格、公式、图表）能用键盘聚焦后按方向键滚动；没超宽的不占 Tab 位 */
export function watchScrollRegions(
  root: HTMLElement | null,
  labelFor: (el: HTMLElement) => string,
): void {
  regionObserver?.disconnect();
  regionObserver = null;
  if (!root) return;
  const sync = (): void => {
    root.querySelectorAll<HTMLElement>(SCROLL_REGIONS).forEach((el) => {
      const scrolls = el.scrollWidth > el.clientWidth + 1;
      if (scrolls === el.hasAttribute('data-scroll-region')) return;
      if (scrolls) {
        el.setAttribute('data-scroll-region', '');
        el.tabIndex = 0;
        el.setAttribute('role', 'group');
        el.setAttribute('aria-label', labelFor(el));
      } else {
        ['data-scroll-region', 'tabindex', 'role', 'aria-label'].forEach((a) => el.removeAttribute(a));
      }
    });
  };
  sync();
  // 窗口、版心宽度或字号变了以后重新判断
  if (typeof ResizeObserver === 'function') {
    regionObserver = new ResizeObserver(sync);
    regionObserver.observe(root);
  }
}

/** 键盘焦点是否正落在这片区域里（鼠标点击留下的焦点不算） */
export function hasKeyboardFocus(scope: HTMLElement | null): boolean {
  const active = document.activeElement;
  if (!scope || !active || !scope.contains(active)) return false;
  try {
    return active.matches(':focus-visible');
  } catch {
    return true;
  }
}

/** 系统开了「减少动态效果」时不做平滑滚动 */
export function scrollBehavior(): ScrollBehavior {
  const reduce =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return reduce ? 'auto' : 'smooth';
}
