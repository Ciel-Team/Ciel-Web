import { describe, expect, it } from 'vitest';
import { chartUrl, parseCountryCollection } from './countryCharts';

describe('regional collections', () => {
  it('requests each collection for the chosen country', () => {
    expect(chartUrl('GB', 'albums')).toContain('/gb/music/most-played/25/albums.json');
    expect(chartUrl('US', 'music-videos')).toContain('/us/music/most-played/25/music-videos.json');
  });
  it('keeps genres and accepts rectangular artwork', () => {
    const feed = { country: 'gb', results: [{ id: '1', kind: 'music-videos', name: 'Video', artistName: 'Artist',
      artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Video/v4/cover.jpg/100x67mv.jpg',
      genres: [{ name: 'Music' }, { name: 'Pop' }] }] };
    expect(parseCountryCollection({ feed }, 'GB', 'music-videos')).toEqual([{ id: '1', title: 'Video', artist: 'Artist',
      artwork: 'https://is1-ssl.mzstatic.com/image/thumb/Video/v4/cover.jpg/600x402mv.jpg', genres: ['Pop'] }]);
    expect(() => parseCountryCollection({ feed }, 'US', 'music-videos')).toThrow();
    expect(parseCountryCollection({ feed }, 'GB', 'albums')).toEqual([]);
  });
  it('accepts square covers with non-square source thumbnails', () => {
    const feed = { country: 'us', results: [{ id: '2', kind: 'songs', name: 'Song', artistName: 'Artist',
      artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Music/v4/cover.jpg/100x99bb.jpg' }] };
    expect(parseCountryCollection({ feed }, 'US', 'songs')[0]?.artwork).toContain('600x600bb.jpg');
  });
});
