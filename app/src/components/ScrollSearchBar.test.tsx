// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { ScrollSearchBar } from './ScrollSearchBar';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('ScrollSearchBar', () => {
  it('floats on scroll, stays stable near the threshold, and returns at the top', () => {
    const page = document.createElement('main');
    page.id = 'scrollable-page';
    document.body.append(page);
    const root = createRoot(page);
    try {
      act(() => root.render(<ScrollSearchBar><input type="search" /></ScrollSearchBar>));
      const header = page.querySelector<HTMLElement>('.ciel-scroll-search')!;
      const scroll = (top: number) => act(() => {
        page.scrollTop = top;
        page.dispatchEvent(new Event('scroll'));
      });
      expect(header.dataset.floating).toBe('false');
      scroll(40);
      expect(header.dataset.floating).toBe('true');
      scroll(20);
      expect(header.dataset.floating).toBe('true');
      scroll(0);
      expect(header.dataset.floating).toBe('false');
    } finally {
      act(() => root.unmount());
      page.remove();
    }
  });
});
