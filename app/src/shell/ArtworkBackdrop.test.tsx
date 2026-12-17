// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ArtworkBackdrop } from './ArtworkBackdrop';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});
const render = (url: string | null) => act(() => root.render(<ArtworkBackdrop url={url} />));
const send = (type: 'load' | 'error') =>
  act(() => host.querySelector('img')!.dispatchEvent(new Event(type)));

describe('ArtworkBackdrop', () => {
  it('reveals the playing artwork after it loads and resets on track changes', () => {
    render('https://example.com/first.jpg');
    expect(host.querySelector('[data-loaded]')).toBeNull();
    send('load');
    expect(host.querySelector('[data-loaded] img')?.getAttribute('src')).toBe('https://example.com/first.jpg');
    render('https://example.com/second.jpg');
    expect(host.querySelector('[data-loaded]')).toBeNull();
    expect(host.querySelector('img')?.getAttribute('src')).toBe('https://example.com/second.jpg');
  });

  it('tries the original artwork if the resized image fails and clears failed artwork', () => {
    const original = 'https://lh3.googleusercontent.com/cover=original';
    render(original);
    expect(host.querySelector('img')?.getAttribute('src')).not.toBe(original);
    send('error');
    expect(host.querySelector('img')?.getAttribute('src')).toBe(original);
    send('error');
    expect(host.querySelector('img')).toBeNull();
    render(null);
    expect(host.querySelector('img')).toBeNull();
  });
});
