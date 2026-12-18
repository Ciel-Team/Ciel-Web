import { beforeEach, describe, expect, it, vi } from 'vitest';

const call = vi.fn();
vi.mock('@/extension/bridge', () => ({ getBridge: () => ({ call }) }));
vi.mock('@/data/music/api', () => ({ searchSongs: vi.fn() }));
import { fetchCanvas } from './api';

const track = { videoId: 'abcdefghijk', title: 'Song', artist: 'Artist', durationSec: 180 };
const hit = { id: 'spotify-id', title: 'Song', artist: 'Artist', durationMs: 180000, album: 'Album' };

beforeEach(() => call.mockReset());

describe('Spotify Canvas lookup', () => {
  it('retries a previously missing clip after the Spotify session changes', async () => {
    call.mockResolvedValueOnce([]).mockResolvedValueOnce([hit])
      .mockResolvedValueOnce({ url: 'https://video.scdn.co/clip.mp4' });
    expect(await fetchCanvas(track)).toBeNull();
    expect(await fetchCanvas(track)).toBe('https://video.scdn.co/clip.mp4');
  });

  it('does not cache a failed lookup', async () => {
    const other = { ...track, videoId: 'lmnopqrstuv' };
    call.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([hit])
      .mockResolvedValueOnce({ url: 'https://video.scdn.co/clip.mp4' });
    await expect(fetchCanvas(other)).rejects.toThrow('offline');
    expect(await fetchCanvas(other)).toBe('https://video.scdn.co/clip.mp4');
  });
});
