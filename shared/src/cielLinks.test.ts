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
  it('adds only the selected item’s public preview fields and keeps the handoff route intact', () => {
    const art = 'https://lh3.googleusercontent.com/cover=w544-h544-l90-rj';
    const song = new URL(shareSong('abcdefghijk', {
      title: ' R&B + 🎧 ', by: 'Duo #1', album: 'MPREb_12', art: art + '?token=secret#fragment',
    })!);
    expect(Object.fromEntries(song.searchParams)).toEqual({
      v: 'abcdefghijk', title: 'R&B + 🎧', by: 'Duo #1', album: 'MPREb_12', art,
    });
    expect(resolveCielLink('ciel://open?url=' + encodeURIComponent(song.href))).toBe('/watch?v=abcdefghijk');
    expect(resolveCielLink(shareAlbum('MPREb_12', { title: 'Release', art })!)).toBe('/album/MPREb_12');
    expect(resolveCielLink(shareArtist('UC_artist', { title: 'Artist', art })!)).toBe('/artist/UC_artist');
  });
  it('disambiguates generic browse IDs only when sharing with preview metadata', () => {
    expect(shareArtist('other')).toBe('https://ciel.party/browse/other');
    expect(new URL(shareArtist('other', { title: 'Artist' })!).searchParams.get('kind')).toBe('artist');
    expect(new URL(shareAlbum('other', { title: 'Album' })!).searchParams.get('kind')).toBe('album');
    expect(new URL(shareAlbum('VLOLAK5uy_123', { title: 'Album' })!).searchParams.get('kind')).toBe('album');
    expect(new URL(shareAlbum('MPREb_12', { title: 'Album' })!).searchParams.has('kind')).toBe(false);
    expect(new URL(shareArtist('UC_artist', { title: 'Artist' })!).searchParams.has('kind')).toBe(false);
  });
  it('describes playlists, which may be private, without a signed cover that would not load', () => {
    const art = 'https://yt3.googleusercontent.com/mix=s576';
    const link = sharePlaylist('VLPL123', { title: 'Late night', by: 'haze', art })!;
    expect(Object.fromEntries(new URL(link).searchParams)).toEqual({ list: 'PL123', title: 'Late night', by: 'haze', art });
    expect(resolveCielLink(link)).toBe('/playlist/PL123');
    expect(sharePlaylist('PL123', { art: 'https://i.ytimg.com/pl_c/PL123/studio_square_thumbnail.jpg?sqp=a&rs=b' }))
      .toBe('https://ciel.party/playlist?list=PL123');
  });
  it('allows only short, public Spotify Canvas MP4s as clip hints on song links', () => {
    const clip = 'https://canvaz.scdn.co/upload/ab_CD-123.cnvs.mp4';
    expect(new URL(shareSong('abcdefghijk', { clip })!).searchParams.get('clip')).toBe(clip);
    for (const bad of [
      clip + '?token=secret', clip + '#x', clip.replace('upload', 'dir/..'), clip.replace('upload', 'dir/.'),
      clip.replace('canvaz', 'user@canvaz'), clip.replace('.cnvs', ''), clip.replace('upload', 'A'.repeat(256)),
      clip.replace('scdn.co', 'scdn.co.evil.example'),
    ]) {
      expect(shareSong('abcdefghijk', { clip: bad })).toBe('https://ciel.party/watch?v=abcdefghijk');
    }
  });
  it('bounds metadata and rejects local artwork, video, unknown hosts and invalid album hints', () => {
    const base = 'https://ciel.party/watch?v=abcdefghijk';
    for (const art of [
      'data:image/png;base64,xx', 'ciel-cover://track/song.flac', 'http://lh3.googleusercontent.com/a',
      'https://lh3.googleusercontent.com.evil.example/a', 'https://user:pass@yt3.ggpht.com/a',
      'https://i.ytimg.com:8080/a', 'https://i.scdn.co/clip.mp4', 'https://lh3.googleusercontent.com/' + 'x'.repeat(512),
    ]) {
      expect(shareSong('abcdefghijk', { art, album: 'MPREb_bad&by=other', by: '   ' })).toBe(base);
    }
    const long = new URL(shareSong('abcdefghijk', { title: 'A'.repeat(200), by: 'B'.repeat(140) })!);
    expect(long.searchParams.get('title')).toBe('A'.repeat(120));
    expect(long.searchParams.get('by')).toBe('B'.repeat(120));
    const prefix = 'A'.repeat(119);
    const unicode = new URL(shareSong('abcdefghijk', { title: prefix + '🎧', by: 'A\n B', album: 'MPREb_' })!);
    expect(unicode.searchParams.get('title')).toBe(prefix);
    expect(unicode.searchParams.get('by')).toBe('A B');
    expect(unicode.searchParams.has('album')).toBe(false);
    expect(shareSong('src:local', { title: 'Private' })).toBeNull();
    expect(shareAlbum('../other', { title: 'Private' })).toBeNull();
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
