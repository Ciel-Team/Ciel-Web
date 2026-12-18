// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { SymbolIcon } from './SymbolIcon';

afterEach(() => vi.unstubAllGlobals());

it('bounces visible and activated layers in order and respects reduced motion', async () => {
  let notify: IntersectionObserverCallback = () => {};
  const observe = vi.fn();
  const unobserve = vi.fn();
  class Observer {
    constructor(callback: IntersectionObserverCallback) { notify = callback; }
    observe = observe;
    unobserve = unobserve;
  }
  let reduced = false;
  vi.stubGlobal('IntersectionObserver', Observer);
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<button><SymbolIcon name="Sparkles" /></button>));
  try {
    const svg = host.querySelector('svg')!;
    expect(observe).toHaveBeenCalledWith(svg);
    const entry = (intersectionRatio: number): IntersectionObserverEntry => ({
      target: svg, isIntersecting: true, intersectionRatio, time: 0, rootBounds: null,
      boundingClientRect: svg.getBoundingClientRect(), intersectionRect: svg.getBoundingClientRect(),
    });
    await act(async () => notify([entry(0.4)], {} as IntersectionObserver));
    expect(svg.querySelectorAll('.symbol-bounce-layer')).toHaveLength(0);
    await act(async () => notify([entry(1)], {} as IntersectionObserver));
    const layers = [...svg.querySelectorAll<SVGGElement>('.symbol-bounce-layer')];
    expect(layers.length).toBeGreaterThan(1);
    expect(layers.map((layer) => layer.style.animationDelay)).toEqual(['0ms', '90ms', '180ms']);
    const firstLayer = layers[0];
    await act(async () => host.querySelector('button')!.click());
    expect(svg.querySelector('.symbol-bounce-layer')).not.toBe(firstLayer);
    reduced = true;
    const lastLayer = svg.querySelector('.symbol-bounce-layer');
    await act(async () => host.querySelector('button')!.click());
    expect(svg.querySelector('.symbol-bounce-layer')).toBe(lastLayer);
  } finally {
    await act(async () => root.unmount());
    expect(unobserve).toHaveBeenCalled();
    host.remove();
  }
});

it('keeps transport play and pause symbols still', async () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  await act(async () => root.render(<SymbolIcon name="PlayFill" pulse={1} />));
  try { expect(host.querySelector('.symbol-bounce-layer')).toBeNull(); }
  finally { await act(async () => root.unmount()); }
});
