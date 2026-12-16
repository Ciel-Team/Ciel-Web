// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Track } from './types';
import { useGuestLibrary } from './guestLibrary';

const track = (videoId: string): Track => ({
  videoId, title: videoId, artists: [], album: null, durationSec: 120,
  explicit: false, thumbnail: null, index: null, plays: null,
});

describe('guest library', () => {
  beforeEach(() => {
    localStorage.clear();
    useGuestLibrary.setState({ tracks: [], items: [] });
  });

  it('saves, deduplicates and removes songs without an account', () => {
    const store = useGuestLibrary.getState();
    store.setTrack(track('a'), true);
    store.setTrack(track('b'), true);
    store.setTrack(track('a'), true);
    expect(useGuestLibrary.getState().tracks.map((t) => t.videoId)).toEqual(['a', 'b']);
    store.setTrack(track('a'), false);
    expect(JSON.parse(localStorage.getItem('ciel:guest-library')!).tracks.map((t: Track) => t.videoId)).toEqual(['b']);
  });

  it('keeps different kinds of saved items separate and reloads them', async () => {
    const item = { id: 'id', title: 'Title', subtitle: '', artists: [], album: null, thumbnail: null, wide: false, durationSec: null, explicit: false };
    useGuestLibrary.getState().setItem({ ...item, kind: 'album' }, true);
    useGuestLibrary.getState().setItem({ ...item, kind: 'playlist' }, true);
    useGuestLibrary.getState().setItem({ ...item, kind: 'album' }, false);
    vi.resetModules();
    const reloaded = await import('./guestLibrary');
    expect(reloaded.useGuestLibrary.getState().items.map((i) => i.kind)).toEqual(['playlist']);
  });
});
