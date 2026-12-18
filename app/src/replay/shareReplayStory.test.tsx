// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { summarizeReplay, type ReplaySession } from './model';
import { renderReplayPoster } from './shareReplayStory';

afterEach(() => vi.restoreAllMocks());

it('exports the selected rankings in landscape and preserves portrait exports', async () => {
  const session: ReplaySession = {
    id: '1', videoId: 'song', title: 'Ocean', artist: 'Wave', album: 'Tides', albumId: 'tides',
    artwork: null, durationSec: 180, startedAt: Date.now() - 1000, listenedMs: 60_000, counted: true,
  };
  const summary = summarizeReplay([session], 'all');
  const sizes: number[][] = [];
  const gradient = { addColorStop: vi.fn() };
  const paint = {
    fillRect: vi.fn(), fillText: vi.fn(), save: vi.fn(), restore: vi.fn(), beginPath: vi.fn(),
    roundRect: vi.fn(), arc: vi.fn(), clip: vi.fn(), drawImage: vi.fn(),
    createRadialGradient: vi.fn(() => gradient), createLinearGradient: vi.fn(() => gradient),
    measureText: (value: string) => ({ width: value.length * 10 }),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    sizes.push([this.width, this.height]);
    return paint as never;
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => {
    callback(new Blob(['image'], { type: 'image/png' }));
  });
  const image = await renderReplayPoster(summary, 'songs', 'Listener', [session], true);
  expect(image.type).toBe('image/png');
  expect(sizes[0]).toEqual([1920, 1080]);
  expect(paint.fillText).toHaveBeenCalledWith('TOP SONGS', 80, 210);
  expect(paint.fillText).toHaveBeenCalledWith('Ocean', 630, 330);
  await renderReplayPoster(summary, 'songs', 'Listener', [session]);
  expect(sizes[1]).toEqual([1080, 1920]);
});
