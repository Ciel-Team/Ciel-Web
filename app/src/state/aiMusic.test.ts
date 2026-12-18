// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MusicItem, Track } from '@/data/music/types';
import { visibleBrowse, visibleSearch, visibleShelves } from '@/data/music/aiFilter';
import { extendStation } from '@/playback/queue/builder';
import { isAiChartHidden, isAiHidden, isAiItemHidden, isYouTubeId, nameSaysAi, useAiMusic, youtubeLabelsAi } from './aiMusic';

const track = (id: string, artist: string, artistId: string | null = null, title = 'A song'): Track => ({
  videoId: id, title, artists: [{ name: artist, id: artistId }], album: null, durationSec: null,
  explicit: false, thumbnail: null, index: null, plays: null,
});
const item = (id: string, title: string, artist: string, kind: MusicItem['kind'] = 'song'): MusicItem => ({
  id, title, kind, subtitle: 'Song • ' + artist, artists: [{ name: artist, id: null }],
  album: null, thumbnail: null, wide: false, durationSec: null, explicit: false,
});

beforeEach(() => {
  localStorage.clear();
  useAiMusic.setState({ hideAll: false, reports: {}, labeled: [] });
});

describe('AI reports', () => {
  it('hides a reported song and its artist even when automatic filtering is off', () => {
    const first = track('aaaaaaaaaaa', 'Velvet Bot', 'UC123');
    useAiMusic.getState().toggleReport(first);
    const prefs = useAiMusic.getState();
    expect(isAiHidden(first, prefs)).toBe(true);
    expect(isAiHidden(track('bbbbbbbbbbb', 'Velvet Bot'), prefs)).toBe(true);
    expect(isAiHidden(track('ccccccccccc', 'Different'), prefs)).toBe(false);
    expect(isAiItemHidden(item('UC123', 'Velvet Bot', '', 'artist'), prefs)).toBe(true);
    expect(isAiChartHidden('Another song', 'Velvet Bot', prefs)).toBe(true);
    expect(JSON.parse(localStorage.getItem('app.ciel.haze:ai-music:v1')!).reports.aaaaaaaaaaa).toContain('UC123');
  });

  it('keeps an artist hidden until all of its reports are undone', () => {
    const first = track('aaaaaaaaaaa', 'Velvet Bot');
    const second = track('bbbbbbbbbbb', 'Velvet Bot');
    useAiMusic.getState().toggleReport(first);
    useAiMusic.getState().toggleReport(second);
    useAiMusic.getState().toggleReport(first);
    expect(isAiHidden(first, useAiMusic.getState())).toBe(true);
    useAiMusic.getState().toggleReport(second);
    expect(isAiHidden(first, useAiMusic.getState())).toBe(false);
  });

  it('ignores non-YouTube IDs and retains reports in storage on reload', async () => {
    expect(isYouTubeId('disk:123')).toBe(false);
    useAiMusic.getState().toggleReport(track('src:123', 'Local'));
    useAiMusic.getState().toggleReport(track('aaaaaaaaaaa', 'Artist'));
    vi.resetModules();
    const reloaded = await import('./aiMusic');
    expect(Object.keys(reloaded.useAiMusic.getState().reports)).toEqual(['aaaaaaaaaaa']);
  });

  it('filters cached shelves, search and radio candidates', () => {
    useAiMusic.getState().toggleReport(track('aaaaaaaaaaa', 'Velvet Bot'));
    const prefs = useAiMusic.getState();
    const hidden = item('bbbbbbbbbbb', 'Two', 'Velvet Bot');
    const visible = item('ccccccccccc', 'Three', 'Other');
    const shelf = { title: 'Songs', strapline: null, layout: 'tracks' as const, items: [hidden, visible], seeAll: null };
    expect(visibleShelves([shelf], prefs)[0]?.items).toEqual([visible]);
    const search = { top: [hidden], songs: [hidden, visible], artists: [], albums: [], playlists: [], videos: [] };
    expect(visibleSearch(search, prefs).songs).toEqual([visible]);
    expect(visibleBrowse({ title: '', shelves: [shelf], grid: [hidden], tracks: [] }, prefs).grid).toEqual([]);
    expect(extendStation([], [
      { track: track('bbbbbbbbbbb', 'Velvet Bot'), isVideo: false },
      { track: track('ccccccccccc', 'Other'), isVideo: false },
    ], 5).map((t) => t.videoId)).toEqual(['ccccccccccc']);
  });
});

it('recognizes AI names and YouTube disclosures only when relevant', () => {
  expect(nameSaysAi('Song (AI cover)', null)).toBe(true);
  expect(nameSaysAi('Ai Otsuka', 'Said I Love You', 'Maids')).toBe(false);
  expect(youtubeLabelsAi({ nested: [{ howThisWasMadeSectionViewModel: { url: 'answer/15447836' } }] })).toBe(true);
  expect(youtubeLabelsAi({ description: 'answer/15447836', howThisWasMadeSectionViewModel: { url: 'answer/15569972' } })).toBe(false);
  const song = track('aaaaaaaaaaa', 'Artist', null, 'Song (AI cover)');
  expect(isAiHidden(song, useAiMusic.getState())).toBe(false);
  useAiMusic.getState().setHideAll(true);
  expect(isAiHidden(song, useAiMusic.getState())).toBe(true);
  useAiMusic.getState().markLabeled('bbbbbbbbbbb');
  expect(isAiHidden(track('bbbbbbbbbbb', 'Artist'), useAiMusic.getState())).toBe(true);
});
