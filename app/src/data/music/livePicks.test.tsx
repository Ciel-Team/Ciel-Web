import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LIVE_MOODS } from './liveMoods';
import { LiveMoodArt } from '@/components/music/LiveMoodArt';
import type { MusicItem, Shelf, Track } from './types';

const api = vi.hoisted(() => ({
  fetchArtist: vi.fn(), fetchBrowse: vi.fn(), fetchPlaylist: vi.fn(),
  fetchRegionalBrowse: vi.fn(), fetchRegionalPlaylist: vi.fn(), fetchRadio: vi.fn(), fetchRegionalRadio: vi.fn(),
}));
vi.mock('./api', () => api);
vi.mock('@/state/player', () => ({ usePlayer: { getState: () => ({ playTracks: vi.fn() }) } }));
vi.mock('@/state/toast', () => ({ toast: vi.fn() }));
import { buildLivePicks, isSummer, loadMoodQueue, moodPlaylists, moodRegionHints, orderedMoods, pickArtists, uniqueTracks } from './livePicks';

const item = (id: string, title = id): MusicItem => ({
  id, title, kind: 'playlist', subtitle: '', artists: [], album: null, thumbnail: null,
  wide: false, durationSec: null, explicit: false,
});
const shelf = (title: string, items: MusicItem[]): Shelf => ({ title, items, layout: 'square', strapline: null, seeAll: null });
const track = (videoId: string): Track => ({
  videoId, title: videoId, artists: [], album: null, durationSec: null, explicit: false, thumbnail: null, index: null, plays: null,
});

beforeEach(() => vi.clearAllMocks());

describe('live moods', () => {
  it('keeps every Android mood and renders a distinct emblem for each', () => {
    expect(LIVE_MOODS).toHaveLength(28);
    expect(new Set(LIVE_MOODS.map((m) => m.id)).size).toBe(28);
    const art = LIVE_MOODS.map((mood) => renderToStaticMarkup(<LiveMoodArt mood={mood} />));
    expect(new Set(art).size).toBe(28);
    expect(LIVE_MOODS.every((m) => m.params && m.duration > 0)).toBe(true);
  });
  it('shows seven distinct moods appropriate to the local hour', () => {
    const morning = orderedMoods(new Date(2026, 11, 18, 7));
    const night = orderedMoods(new Date(2026, 11, 18, 23));
    expect(morning.slice(0, 5).map((m) => m.id)).toContain('MORNING');
    expect(night.slice(0, 5).map((m) => m.id)).toContain('SLEEP');
    expect(morning).toHaveLength(7);
    expect(night).toHaveLength(7);
    expect(new Set(morning.map((m) => m.id)).size).toBe(7);
    expect(orderedMoods(new Date(2026, 11, 18, 7))).toEqual(morning);
  });
  it('prioritizes current activity and uses the selected regions for seasonal moods', () => {
    const june = new Date(2026, 5, 10, 10);
    const workout = orderedMoods(june, { countries: ['US'], activity: 'Working out' }).map((m) => m.id);
    const studying = orderedMoods(june, { countries: ['AU'], activity: 'Studying' }).map((m) => m.id);
    expect(workout[0]).toBe('FITNESS');
    expect(studying[0]).toBe('FOCUS');
    expect(workout).toContain('SUMMERTIME');
    expect(studying).not.toContain('SUMMERTIME');
    expect(isSummer(new Date(2026, 0, 10), ['AU'])).toBe(true);
    expect(isSummer(june, ['US', 'AU'])).toBe(false);
    expect(moodRegionHints(['IN', 'JP'])).toEqual(expect.arrayContaining(['hindi', 'j-pop']));
  });
  it('selects matching playlist shelves and removes duplicate tracks', () => {
    const mood = LIVE_MOODS.find((m) => m.id === 'CHILL')!;
    expect(moodPlaylists([shelf('Other', [item('VL1')]), shelf('Chill hits', [item('VL2')])], mood)[0]?.id).toBe('VL2');
    expect(uniqueTracks([track('a'), track('a'), track('b')]).map((t) => t.videoId)).toEqual(['a', 'b']);
  });
  it('loads mood queues through only the selected regional feeds', async () => {
    api.fetchRegionalBrowse.mockResolvedValue({ shelves: [shelf('Chill', [item('VLabc')])], grid: [], title: '' });
    api.fetchRegionalPlaylist.mockResolvedValue({ tracks: [track('a'), track('a')] });
    const mood = LIVE_MOODS.find((m) => m.id === 'CHILL')!;
    expect((await loadMoodQueue(mood, ['US', 'GB'])).map((t) => t.videoId)).toEqual(['a']);
    expect(api.fetchRegionalBrowse.mock.calls.map((c) => c[1])).toEqual(['US', 'GB']);
    expect(api.fetchRegionalPlaylist.mock.calls.map((c) => c[1])).toEqual(['US', 'GB']);
    expect(api.fetchBrowse).not.toHaveBeenCalled();
    expect(api.fetchPlaylist).not.toHaveBeenCalled();
  });
  it('builds a playable mood card and deduplicates artist references', () => {
    const a = { name: 'Artist', id: 'UC1' };
    const history = [{ ...track('a'), artists: [a, a] }];
    expect(pickArtists(history, [])).toEqual([a]);
    const picks = buildLivePicks([], history, [], new Date(2026, 11, 18, 7));
    expect(picks.map((p) => p.kind)).toEqual(['personal', 'mood', 'discovery']);
    expect(picks.find((p) => p.kind === 'mood')?.mood?.params).toBeTruthy();
  });
  it('takes turns between played artists and the welcome picks', () => {
    const played = [{ name: 'Played', id: 'UC1' }, { name: 'Also played', id: 'UC2' }];
    const picked = [{ name: 'Picked', id: 'UC3' }, { name: 'Played', id: 'UC1' }];
    const history = played.map((artist, i) => ({ ...track(String(i)), artists: [artist] }));
    expect(pickArtists(history, [], picked).map((a) => a.id)).toEqual(['UC1', 'UC3', 'UC2']);
    expect(pickArtists([], [], picked).map((a) => a.id)).toEqual(['UC3', 'UC1']);
  });
});
