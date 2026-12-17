import { beforeEach, describe, expect, it, vi } from 'vitest';
const player = vi.hoisted(() => ({ nowPlaying: { videoId: 'abcdefghijk' }, index: 0,
  queue: [{ track: { videoId: 'abcdefghijk', title: 'Song', artists: [{ name: 'Artist' }], durationSec: 200, album: null, thumbnail: null } }],
  status: 'playing', togglePlay: vi.fn(), playTracks: vi.fn(), seek: vi.fn() }));
vi.mock('@/state/player', () => ({ usePlayer: { getState: () => player }, getPlayhead: () => ({ sec: 42 }) }));
vi.mock('@/data/music/api', () => ({ searchSongs: vi.fn() }));
vi.mock('./renderer', () => ({ readSong: vi.fn(), wireSong: (track: unknown) => track }));
import { sendCurrentPlayback } from './handoff';

beforeEach(() => { vi.clearAllMocks(); player.status = 'playing'; });
describe('playback handoff', () => {
  it('sends the current position and pauses only after the paired device confirms', async () => {
    const call = vi.fn().mockResolvedValueOnce({}).mockResolvedValueOnce({ playing: true, song: { id: 'abcdefghijk' } });
    await sendCurrentPlayback(call);
    expect(call).toHaveBeenNthCalledWith(1, 'POST', '/play', expect.objectContaining({ position: 42000 }));
    expect(call).toHaveBeenNthCalledWith(2, 'GET', '/now');
    expect(player.togglePlay).toHaveBeenCalledOnce();
  });
  it('keeps local playback running when the paired device fails', async () => {
    const call = vi.fn().mockRejectedValue(new Error('Device unavailable'));
    await expect(sendCurrentPlayback(call)).rejects.toThrow('Device unavailable');
    expect(player.togglePlay).not.toHaveBeenCalled();
  });
});
