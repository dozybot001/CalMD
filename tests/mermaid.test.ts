// 图表渲染：在图表块里的隐形画布上排版，画完或画错都把画布清掉
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mermaid = vi.hoisted(() => ({ initialize: vi.fn(), render: vi.fn() }));
vi.mock('mermaid', () => ({ default: mermaid }));

import { renderMermaidBlocks } from '../src/core/mermaid';

function mount(source: string): { root: HTMLElement; block: HTMLElement } {
  const root = document.createElement('div');
  root.innerHTML = '<div class="calmd-mermaid"><pre class="mermaid-fallback"></pre></div>';
  root.querySelector('.mermaid-fallback')!.textContent = source;
  document.body.replaceChildren(root);
  return { root, block: root.querySelector<HTMLElement>('.calmd-mermaid')! };
}

describe('mermaid blocks', () => {
  beforeEach(() => {
    mermaid.initialize.mockClear();
    mermaid.render.mockReset();
  });

  it('lays the diagram out inside its own block, then replaces the source with it', async () => {
    const { root, block } = mount('flowchart LR\n  A --> B');
    mermaid.render.mockImplementation(async (_id: string, _text: string, stage: HTMLElement) => {
      expect(stage.parentElement).toBe(block);
      expect(stage.className).toBe('mermaid-stage');
      expect(stage.getAttribute('aria-hidden')).toBe('true');
      return { svg: '<svg data-test="diagram"></svg>' };
    });

    await renderMermaidBlocks(root, false);

    expect(mermaid.render).toHaveBeenCalledOnce();
    expect(mermaid.render.mock.calls[0][1]).toBe('flowchart LR\n  A --> B');
    expect(block.classList.contains('is-rendered')).toBe(true);
    expect(block.querySelector('svg[data-test="diagram"]')).not.toBeNull();
    expect(block.querySelector('.mermaid-stage')).toBeNull();
  });

  it('keeps the source and leaves nothing behind when a diagram cannot be drawn', async () => {
    const { root, block } = mount('flowchart LR\n  A -->');
    mermaid.render.mockImplementation(async (_id: string, _text: string, stage: HTMLElement) => {
      stage.innerHTML = '<svg data-test="error-graphic"></svg>';
      throw new Error('Parse error');
    });

    await renderMermaidBlocks(root, true);

    expect(block.classList.contains('is-error')).toBe(true);
    expect(block.classList.contains('is-rendered')).toBe(false);
    expect(block.querySelector('.mermaid-fallback')?.textContent).toBe('flowchart LR\n  A -->');
    expect(document.querySelector('.mermaid-stage')).toBeNull();
    expect(document.querySelector('[data-test="error-graphic"]')).toBeNull();
  });

  it('redraws from the remembered source when the theme changes', async () => {
    const { root, block } = mount('flowchart LR\n  A --> B');
    mermaid.render.mockResolvedValue({ svg: '<svg></svg>' });

    await renderMermaidBlocks(root, false);
    await renderMermaidBlocks(root, true);

    expect(mermaid.render).toHaveBeenCalledTimes(2);
    expect(mermaid.render.mock.calls[1][1]).toBe('flowchart LR\n  A --> B');
    expect(mermaid.initialize.mock.calls.at(-1)?.[0]).toMatchObject({ theme: 'dark' });
    expect(block.querySelectorAll('svg')).toHaveLength(1);
  });
});
