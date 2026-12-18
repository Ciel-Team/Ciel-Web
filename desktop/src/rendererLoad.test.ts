import { EventEmitter } from 'node:events';
import { expect, it, vi } from 'vitest';
import { loadWithRecovery, waitForReplacementNavigation } from './rendererLoad';

function fakeContents(url: string, loading: boolean) {
  const events = Object.assign(new EventEmitter(), {
    isDestroyed: () => false, isLoadingMainFrame: () => loading, getURL: () => url,
  });
  return { events, contents: events as unknown as Parameters<typeof waitForReplacementNavigation>[0] };
}
const allowed = (url: string) => url.startsWith('app://ciel/');

it('waits for the replacement main frame and removes its listeners', async () => {
  const { events, contents } = fakeContents('app://ciel/watch?v=123', true);
  const result = waitForReplacementNavigation(contents, allowed);
  events.emit('did-fail-load', {}, -3, 'ERR_ABORTED', '', true);
  events.emit('did-finish-load');
  expect(await result).toBe(true);
  expect(events.eventNames()).toEqual([]);
});

it('accepts an already finished replacement and rejects untrusted destinations', async () => {
  const ready = fakeContents('app://ciel/home', false);
  expect(await waitForReplacementNavigation(ready.contents, allowed)).toBe(true);
  const other = fakeContents('https://example.com/', true);
  const result = waitForReplacementNavigation(other.contents, allowed);
  other.events.emit('did-finish-load');
  expect(await result).toBe(false);
});

it('reports a failed replacement and cleans up on destruction', async () => {
  const failed = fakeContents('', true);
  const result = waitForReplacementNavigation(failed.contents, allowed);
  failed.events.emit('did-fail-load', {}, -2, 'ERR_FAILED', '', true);
  expect(await result).toBe(false);
  const closed = fakeContents('', true);
  const closing = waitForReplacementNavigation(closed.contents, allowed);
  closed.events.emit('destroyed');
  expect(await closing).toBe(false);
  expect(closed.events.eventNames()).toEqual([]);
});

it('accepts a successful replacement navigation after the initial load is aborted', async () => {
  const load = vi.fn().mockRejectedValue(Object.assign(new Error('aborted'), { code: 'ERR_ABORTED', errno: -3 }));
  const recover = vi.fn().mockResolvedValue(false);
  const replacement = vi.fn().mockResolvedValue(true);
  expect(await loadWithRecovery(load, recover, () => false, replacement)).toBe(true);
  expect(replacement).toHaveBeenCalledOnce();
  expect(recover).not.toHaveBeenCalled();
});

it('still reports an aborted navigation when its replacement fails', async () => {
  const load = vi.fn().mockRejectedValue(Object.assign(new Error('aborted'), { code: 'ERR_ABORTED' }));
  const recover = vi.fn().mockResolvedValue(false);
  expect(await loadWithRecovery(load, recover, () => false, async () => false)).toBe(false);
  expect(recover).toHaveBeenCalledOnce();
});

it('does not treat a real load failure as a replacement', async () => {
  const load = vi.fn().mockRejectedValue(Object.assign(new Error('offline'), { code: 'ERR_FAILED' }));
  const replacement = vi.fn().mockResolvedValue(true);
  expect(await loadWithRecovery(load, async () => false, () => false, replacement)).toBe(false);
  expect(replacement).not.toHaveBeenCalled();
});

it('retries a failed renderer load when recovery is requested', async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);
  const recover = vi.fn().mockResolvedValue(true);
  expect(await loadWithRecovery(load, recover, () => false)).toBe(true);
  expect(load).toHaveBeenCalledTimes(2);
  expect(recover).toHaveBeenCalledOnce();
});

it('stops when recovery is declined', async () => {
  const load = vi.fn().mockRejectedValue(new Error('offline'));
  expect(await loadWithRecovery(load, async () => false, () => false)).toBe(false);
  expect(load).toHaveBeenCalledOnce();
});
