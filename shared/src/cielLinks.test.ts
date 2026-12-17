import { describe, expect, it } from 'vitest';
import { resolveCielLink, shareAlbum, shareArtist, sharePlaylist, shareSong } from './cielLinks';

describe('Ciel links', () => {
  it('round trips public links into player routes', () => {
    expect(resolveCielLink(shareSong('abcdefghijk')!)).toBe('/watch?v=abcdefghijk');
    expect(resolveCielLink(shareAlbum('MPREb_123')!)).toBe('/album/MPREb_123');
    expect(resolveCielLink(shareArtist('UC123')!)).toBe('/artist/UC123');
    expect(resolveCielLink(sharePlaylist('PL123')!)).toBe('/playlist/PL123');
    expect(sharePlaylist('VLPL123')).toBe('https://ciel.party/playlist?list=PL123');
    expect(resolveCielLink('https://ciel.party/playlist?list=VLPL123')).toBe('/playlist/PL123');
    expect(resolveCielLink('https://ciel.party/invite/ab12cd?server=https%3A%2F%2Fexample.com')).toBe('/invite/AB12CD?server=https%3A%2F%2Fexample.com');
  });
  it('accepts a desktop handoff and rejects untrusted or malformed targets', () => {
    expect(resolveCielLink('ciel://open?url=' + encodeURIComponent('https://ciel.party/watch?v=abcdefghijk'))).toBe('/watch?v=abcdefghijk');
    expect(resolveCielLink('ciel://open?url=' + encodeURIComponent('https://evil.example/watch?v=abcdefghijk'))).toBeNull();
    expect(resolveCielLink('https://ciel.party/watch?v=bad')).toBeNull();
    expect(resolveCielLink('https://ciel.party/search?q=hello%20world')).toBe('/search?q=hello%20world');
    expect(shareSong('src:local')).toBeNull();
    expect(shareAlbum('../other')).toBeNull();
  });
});
