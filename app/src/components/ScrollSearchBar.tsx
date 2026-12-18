import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** A search header that floats above the content once the page scrolls. */
export function ScrollSearchBar({ children, variant = 'default' }: { children: ReactNode; variant?: 'default' | 'radio' }) {
  const header = useRef<HTMLDivElement>(null);
  const [floating, setFloating] = useState(false);

  useLayoutEffect(() => {
    const page = header.current?.closest<HTMLElement>('#scrollable-page');
    if (!page) return;
    let current = false;
    const update = () => {
      // Separate thresholds keep the header stable near the top of the page.
      const next = current ? page.scrollTop > 12 : page.scrollTop > 36;
      if (next !== current) {
        current = next;
        setFloating(next);
      }
    };
    update();
    page.addEventListener('scroll', update, { passive: true });
    return () => page.removeEventListener('scroll', update);
  }, []);

  return (
    <div ref={header} className="ciel-scroll-search" data-variant={variant} data-floating={floating}>
      <div className="ciel-scroll-search-inner">{children}</div>
    </div>
  );
}
