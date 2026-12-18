// @vitest-environment happy-dom
import { act, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { useStartAtLeft } from './useStartAtLeft';

it('starts at the left when cards arrive and preserves subsequent scrolling', () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div');
  const root = createRoot(host);
  function Shelf({ ready }: { ready: boolean }) {
    const ref = useRef<HTMLUListElement>(null);
    useStartAtLeft(ref, ready);
    const attach = useCallback((el: HTMLUListElement | null) => {
      ref.current = el;
      if (el) el.scrollLeft = 90;
    }, []);
    return <ul ref={attach} />;
  }
  try {
    act(() => root.render(<Shelf ready={false} />));
    expect(host.querySelector('ul')!.scrollLeft).toBe(90);
    act(() => root.render(<Shelf ready />));
    expect(host.querySelector('ul')!.scrollLeft).toBe(0);
    host.querySelector('ul')!.scrollLeft = 45;
    // A later render must not interrupt a user who has already scrolled.
    act(() => root.render(<Shelf ready />));
    expect(host.querySelector('ul')!.scrollLeft).toBe(45);
  } finally {
    act(() => root.unmount());
  }
});
