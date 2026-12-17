// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { chartUrl, parseCountryChart } from './countryCharts';

const song = { id: '123', name: 'Song', artistName: 'Artist',
  artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Music/100x100bb.jpg' };

describe('country charts', () => {
  it('requests the selected country and rejects invalid codes', () => {
    expect(chartUrl('US')).toContain('/us/music/');
    expect(chartUrl('GB')).toContain('/gb/music/');
    expect(() => chartUrl('../CH')).toThrow();
  });
  it('rejects a chart returned for another country', () => {
    expect(() => parseCountryChart({ feed: { country: 'ch', results: [song] } }, 'US')).toThrow();
    expect(parseCountryChart({ feed: { country: 'gb', results: [song] } }, 'GB')).toEqual([
      { id: '123', title: 'Song', artist: 'Artist', artwork: 'https://is1-ssl.mzstatic.com/image/thumb/Music/600x600bb.jpg' },
    ]);
  });
});
