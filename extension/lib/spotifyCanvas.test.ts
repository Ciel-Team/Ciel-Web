import { describe, expect, it } from 'vitest';
import { canvasRequest, canvasResponse } from './spotifyCanvas';

const text = (s: string) => [...new TextEncoder().encode(s)];
const field = (number: number, bytes: number[]) => [number * 8 + 2, bytes.length, ...bytes];
const uri = 'spotify:track:abc';
const clip = 'https://video.scdn.co/test.cnvs.mp4';
const hit = (track: string, url: string) => field(1, [...field(2, text(url)), ...field(5, text(track))]);

describe('Spotify canvaz messages', () => {
  it('encodes the requested track as a nested protobuf', () => {
    expect([...canvasRequest(uri)]).toEqual(field(1, field(1, text(uri))));
  });
  it('selects the matching track and ignores non-video URLs', () => {
    expect(canvasResponse(new Uint8Array([...hit('spotify:track:other', clip), ...hit(uri, clip)]), uri)).toBe(clip);
    expect(canvasResponse(new Uint8Array(hit(uri, 'https://example.test/image.jpg')), uri)).toBeNull();
  });
  it('handles malformed data safely', () => {
    expect(canvasResponse(new Uint8Array([10, 255]), uri)).toBeNull();
  });
});
