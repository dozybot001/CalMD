let mermaidModule: typeof import('mermaid').default | null = null;
let renderCounter = 0;
const sourceStore = new WeakMap<HTMLElement, string>();

/** 仅在文档含 Mermaid 代码块时按需动态加载并渲染 */
export async function renderMermaidBlocks(
  container: HTMLElement,
  isDark: boolean,
): Promise<void> {
  const blocks = Array.from(container.querySelectorAll<HTMLElement>('.calmd-mermaid'));
  if (blocks.length === 0) return;

  if (!mermaidModule) {
    const mod = await import('mermaid');
    mermaidModule = mod.default;
  }

  mermaidModule.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: isDark ? 'dark' : 'neutral',
    // 保持扁平外观：不用带投影的 neo 风格；流程图和状态图的节点按内容定宽，标签到 200px 才折行
    look: 'classic',
    flowchart: { wrappingWidth: 200, minNodeWidth: 0 },
    state: { wrappingWidth: 200, minNodeWidth: 0 },
    fontFamily: 'inherit',
  });

  for (const el of blocks) {
    const source =
      sourceStore.get(el) || el.querySelector('.mermaid-fallback')?.textContent?.trim();
    if (!source) continue;
    sourceStore.set(el, source);
    // Mermaid 排版时要量文字宽度。让它在图表块里的隐形画布上量，用的就是最后显示的字体和可用宽度；
    // 默认挂在 body 上量，用的是界面字体，正文换成衬线或等宽后标签会被裁掉一截。
    const stage = document.createElement('div');
    stage.className = 'mermaid-stage';
    stage.setAttribute('aria-hidden', 'true');
    el.appendChild(stage);
    try {
      const id = `calmd-diagram-${++renderCounter}`;
      const { svg } = await mermaidModule.render(id, source, stage);
      el.innerHTML = svg;
      el.classList.add('is-rendered');
    } catch {
      el.classList.add('is-error');
    } finally {
      // 画错时 Mermaid 会把报错图留在画布里，连画布一起清掉，页面上只保留原文
      stage.remove();
    }
  }
}
