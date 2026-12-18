// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { SymbolIcon } from './SymbolIcon';
import { sfSymbols } from './sfSymbols';
import { BOUNCE_DURATION, symbolBounceFrames } from './symbolBounce';

afterEach(() => vi.unstubAllGlobals());

it('uses Android’s staggered vertical bounce with a shared end time', () => {
  const first = symbolBounceFrames(0, 4, 2048);
  const last = symbolBounceFrames(3, 4, 2048);
  expect(first[1]).toMatchObject({ transform: 'translateY(-512px)', easing: 'cubic-bezier(.45,0,.67,1)' });
  expect(last[1]).toMatchObject({ offset: 112.5 / BOUNCE_DURATION, transform: 'translateY(0px)' });
  expect(last.at(-1)).toMatchObject({ offset: 1, transform: 'translateY(0px)' });
  expect(sfSymbols.SquareGrid2x2Fill.layers.map((layer) => layer.group)).toEqual([0, 1, 2, 3]);
  expect(sfSymbols.ListBullet.layers.map((layer) => layer.group)).toEqual([1, 1, 3, 3, 5, 5]);
});

it('restarts the layer animation on visibility and activation and honors reduced motion', async () => {
  let notify: IntersectionObserverCallback = () => {};
  class Observer {
    constructor(callback: IntersectionObserverCallback) { notify = callback; }
    observe = vi.fn();
    unobserve = vi.fn();
  }
  let reduced = false;
  vi.stubGlobal('IntersectionObserver', Observer);
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
  const cancel = vi.fn();
  const animate = vi.fn(() => ({ cancel }));
  const original = Object.getOwnPropertyDescriptor(SVGElement.prototype, 'animate');
  Object.defineProperty(SVGElement.prototype, 'animate', { configurable: true, value: animate });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<button><SymbolIcon name="SquareGrid2x2Fill" /></button>));
  try {
    const svg = host.querySelector('svg')!;
    const entry = (ratio: number): IntersectionObserverEntry => ({
      target: svg, isIntersecting: true, intersectionRatio: ratio, time: 0, rootBounds: null,
      boundingClientRect: svg.getBoundingClientRect(), intersectionRect: svg.getBoundingClientRect(),
    });
    await act(async () => notify([entry(0.4)], {} as IntersectionObserver));
    expect(animate).not.toHaveBeenCalled();
    await act(async () => notify([entry(1)], {} as IntersectionObserver));
    expect(animate).toHaveBeenCalledTimes(4);
    expect(animate.mock.calls[3]).toBeDefined();
    await act(async () => host.querySelector('button')!.click());
    expect(cancel).toHaveBeenCalledTimes(4);
    expect(animate).toHaveBeenCalledTimes(8);
    reduced = true;
    await act(async () => host.querySelector('button')!.click());
    expect(animate).toHaveBeenCalledTimes(8);
  } finally {
    await act(async () => root.unmount());
    if (original) Object.defineProperty(SVGElement.prototype, 'animate', original);
    else Reflect.deleteProperty(SVGElement.prototype, 'animate');
    host.remove();
  }
});

it('keeps transport symbols still and preserves knockout layers', async () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  await act(async () => root.render(<><SymbolIcon name="PlayFill" pulse={1} /><SymbolIcon name="MusicNoteHouseFill" /></>));
  try {
    expect(host.querySelectorAll('svg')[1]!.querySelector('mask')).not.toBeNull();
    expect(sfSymbols.PlayFill.layers.length).toBeGreaterThan(0);
  } finally { await act(async () => root.unmount()); }
});
