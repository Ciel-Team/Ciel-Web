// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { usePlayerVisual } from './usePlayerVisual';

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

function Visual({ id, available }: { id: string; available: boolean }) {
  const { showVideo, toggleVideo } = usePlayerVisual(id, available);
  return <button onClick={toggleVideo}>{showVideo ? 'video' : 'artwork'}</button>;
}
const render = (id: string, available: boolean) => act(() => root.render(<Visual id={id} available={available} />));

it('keeps artwork visible when video becomes available until video is selected', () => {
  render('first', true);
  expect(host.textContent).toBe('artwork');
  act(() => host.querySelector('button')!.click());
  expect(host.textContent).toBe('video');
  act(() => host.querySelector('button')!.click());
  expect(host.textContent).toBe('artwork');
});

it('returns to artwork when the track changes or video becomes unavailable', () => {
  render('first', true);
  act(() => host.querySelector('button')!.click());
  render('second', true);
  expect(host.textContent).toBe('artwork');
  act(() => host.querySelector('button')!.click());
  render('second', false);
  expect(host.textContent).toBe('artwork');
});
