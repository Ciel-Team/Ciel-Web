import { describe, expect, it, vi } from 'vitest';
import { canvasTargets, findCielCanvas } from './canvas';

vi.mock('@/state/player', () => ({ usePlayer: vi.fn() }));
vi.mock('@/data/spotify/canvas', () => ({ metered: vi.fn(), useReducedMotion: vi.fn() }));

describe('Ciel Canvas', () => {
  it('validates IDs and orders song, album and artist', () => {
    expect(canvasTargets('abcdefghijk', 'MPREb_album', 'UC_artist')).toEqual([
      { kind: 'song', id: 'abcdefghijk' },
      { kind: 'album', id: 'MPREb_album' },
      { kind: 'artist', id: 'UC_artist' },
    ]);
    expect(canvasTargets('src:local', '../bad', '')).toEqual([]);
  });

  it('falls back to the album when the song has no canvas', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    const url = await findCielCanvas(canvasTargets('abcdefghijk', 'MPREb_album'), fetcher);
    expect(url).toBe('https://listen.ciel.party/canvas/album/MPREb_album.mp4');
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({ method: 'HEAD' });
  });

  it('uses the gateway fallback on connection failure', async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    expect(await findCielCanvas(canvasTargets('abcdefghijk'), fetcher))
      .toBe('https://ciel-listen-gateway.dimmhaze.workers.dev/canvas/song/abcdefghijk.mp4');
  });

  it('reports a service failure when both origins fail', async () => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError('offline'));
    await expect(findCielCanvas(canvasTargets('abcdefghijk'), fetcher)).rejects.toThrow('temporarily unavailable');
  });
});
