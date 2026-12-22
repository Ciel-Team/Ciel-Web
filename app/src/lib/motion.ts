import { useSyncExternalStore } from 'react';

const KEY = 'app.ciel.haze:reduce-motion:v1';
const QUERY = '(prefers-reduced-motion: reduce)';

const system = (): MediaQueryList | null =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null;

let chosen = false;
try {
  chosen = window.localStorage.getItem(KEY) === 'on';
} catch {
  /* Storage may be unavailable. */
}
const apply = () => typeof document !== 'undefined' && document.documentElement.toggleAttribute('data-reduce-motion', chosen);
apply();

const ours = new Set<() => void>();
const watched = new Map<() => void, MediaQueryList>();

/**
 * Reduce motion, read like the system's media query: on when the system asks for it or when Ciel's own
 * switch (Settings > Appearance) is on, as the phone's switch stills the whole app, icons included.
 */
export const motionPreference = {
  get matches(): boolean {
    return chosen || !!system()?.matches;
  },
  addEventListener(_type: 'change', listener: () => void) {
    ours.add(listener);
    const media = system();
    if (media?.addEventListener) {
      media.addEventListener('change', listener);
      watched.set(listener, media);
    }
  },
  removeEventListener(_type: 'change', listener: () => void) {
    ours.delete(listener);
    watched.get(listener)?.removeEventListener('change', listener);
    watched.delete(listener);
  },
};

/** Ciel's own Reduce motion switch. */
export function chooseReduceMotion(on: boolean) {
  chosen = on;
  try {
    window.localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* Storage may be unavailable. */
  }
  apply();
  for (const listener of [...ours]) listener();
}

export function useReduceMotionChoice(): boolean {
  return useSyncExternalStore(
    (listener) => {
      motionPreference.addEventListener('change', listener);
      return () => motionPreference.removeEventListener('change', listener);
    },
    () => chosen,
  );
}
