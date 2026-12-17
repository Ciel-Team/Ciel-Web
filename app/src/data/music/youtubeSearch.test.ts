import { describe, expect, it } from 'vitest';
import { parseYouTubeVideos } from './youtubeSearch';

describe('YouTube search results', () => {
  it('maps ranked videos, joins text runs, deduplicates and skips invalid IDs', () => {
    const rows = parseYouTubeVideos({ contents: [
      { videoRenderer: { videoId: 'abcdefghijk', title: { runs: [{ text: 'Moon ' }, { text: 'landing' }] },
        ownerText: { simpleText: 'NASA' }, lengthText: { simpleText: '1:12:34' } } },
      { videoRenderer: { videoId: 'abcdefghijk', title: { simpleText: 'Duplicate' } } },
      { videoRenderer: { videoId: 'bad', title: { simpleText: 'Invalid' } } },
    ] });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ videoId: 'abcdefghijk', title: 'Moon landing', durationSec: 4354, artists: [{ name: 'NASA' }] });
  });
  it('handles live videos without a duration and supplies fallback artwork', () => {
    const [video] = parseYouTubeVideos({ videoRenderer: { videoId: '12345678901', title: { simpleText: 'Live' } } });
    expect(video).toMatchObject({ durationSec: null, thumbnail: 'https://i.ytimg.com/vi/12345678901/hqdefault.jpg' });
  });
});
