import { useLayoutEffect, useRef, type RefObject } from 'react';

/** Start at the first card when a shelf first has content. */
export function useStartAtLeft<T extends HTMLElement>(ref: RefObject<T | null>, ready: boolean) {
  const initialized = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !ready || initialized.current) return;
    el.scrollLeft = 0;
    initialized.current = true;
  }, [ref, ready]);
}
