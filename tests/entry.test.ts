// 入口参数：地址里的 theme / lang 只认规定取值，存进偏好后从地址里去掉
import { describe, expect, it, vi } from 'vitest';
import { applyEntryParams, readEntryParams, stripEntryParams } from '../src/core/entry';
import { DEFAULT_PREFS } from '../src/core/storage';

describe('entry parameters', () => {
  it('reads only the allowed theme and language values', () => {
    expect(readEntryParams('?theme=dark&lang=en')).toEqual({ theme: 'dark', lang: 'en' });
    expect(readEntryParams('?theme=light&lang=zh')).toEqual({ theme: 'light', lang: 'zh' });
    expect(readEntryParams('?theme=ink&lang=fr')).toEqual({});
    expect(readEntryParams('?theme=DARK&lang=')).toEqual({});
    expect(readEntryParams('')).toEqual({});
  });

  it('keeps a saved theme of the same brightness and switches sides otherwise', () => {
    const withTheme = (theme: typeof DEFAULT_PREFS.theme) => ({ ...DEFAULT_PREFS, theme });
    expect(applyEntryParams(withTheme('sepia'), { theme: 'light' }).theme).toBe('sepia');
    expect(applyEntryParams(withTheme('ink'), { theme: 'dark' }).theme).toBe('ink');
    expect(applyEntryParams(withTheme('paper'), { theme: 'dark' }).theme).toBe('mist');
    expect(applyEntryParams(withTheme('ink'), { theme: 'light' }).theme).toBe('paper');
    expect(applyEntryParams(withTheme('ink'), {}).theme).toBe('ink');
  });

  it('applies the language and leaves the other preferences alone', () => {
    const prefs = { ...DEFAULT_PREFS, lang: 'zh' as const, fontSize: 21 };
    const next = applyEntryParams(prefs, { lang: 'en' });
    expect(next).toEqual({ ...prefs, lang: 'en' });
    expect(prefs.lang).toBe('zh');
  });

  it('removes the parameters from the address and keeps the rest', () => {
    expect(stripEntryParams('https://example.com/app/?theme=dark&lang=en')).toBe(
      'https://example.com/app/',
    );
    expect(stripEntryParams('https://example.com/app/?a=1&lang=zh&b=2#top')).toBe(
      'https://example.com/app/?a=1&b=2#top',
    );
    const untouched = 'https://example.com/app/?a=1#top';
    expect(stripEntryParams(untouched)).toBe(untouched);
  });
});

describe('entering with parameters', () => {
  it('opens in the requested theme and language, saves them and cleans the address', async () => {
    localStorage.setItem(
      'calmd.prefs.v1',
      JSON.stringify({ ...DEFAULT_PREFS, theme: 'sepia', lang: 'zh', fontSize: 20 }),
    );
    window.history.replaceState(null, '', '/?theme=dark&lang=en&keep=1');
    document.body.innerHTML = '<div id="app"></div>';

    await import('../src/main');
    await vi.waitFor(() => expect(document.querySelector('.landing')).not.toBeNull());

    expect(document.documentElement.dataset.theme).toBe('mist');
    expect(document.documentElement.lang).toBe('en');
    expect(window.location.search).toBe('?keep=1');
    const saved = JSON.parse(localStorage.getItem('calmd.prefs.v1') || '{}');
    expect(saved).toMatchObject({ theme: 'mist', lang: 'en', fontSize: 20 });
  });
});
