import { describe, expect, it } from 'vitest';
import type { Track } from './types';
import { isCountryRadio, matchCountryTrack, rotateChart } from './countryRadio';

function track(title: string, artist: string, videoId = 'id'): Track {
  return { videoId, title, artists: [{ id: null, name: artist }], album: null, durationSec: null,
    explicit: false, thumbnail: null, index: null, plays: null };
}

describe('country radio', () => {
  it('rejects a same-title recording by a different artist', () => {
    expect(matchCountryTrack({ title: 'Hello', artist: 'Adele' }, [track('Hello', 'Lionel Richie')])).toBeNull();
    expect(matchCountryTrack({ title: 'Hello', artist: 'Adele' }, [
      track('Hello', 'Lionel Richie'), track('Hello', 'Adele', 'right'),
    ])?.videoId).toBe('right');
  });
  it('starts with the chosen chart entry and wraps in chart order', () => {
    const chart = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(rotateChart(chart, chart[1]!).map((item) => item.id)).toEqual(['b', 'c', 'a']);
    expect(rotateChart(chart, { id: 'old' }).map((item) => item.id)).toEqual(['old', 'a', 'b', 'c']);
  });
  it('identifies country queues for autoplay isolation', () => {
    expect(isCountryRadio('country-radio:US:session')).toBe(true);
    expect(isCountryRadio('RDAMVM123')).toBe(false);
    expect(isCountryRadio(null)).toBe(false);
  });
});
