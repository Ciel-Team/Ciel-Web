import { describe, expect, it } from 'vitest';
import { leadArtist, uniqueNames } from './artistPool';

describe('the welcome artist pool', () => {
  it('takes the lead artist of a chart credit', () => {
    expect(leadArtist('Kendrick Lamar & SZA')).toBe('Kendrick Lamar');
    expect(leadArtist('Bad Bunny feat. Jhay Cortez')).toBe('Bad Bunny');
    expect(leadArtist('Taylor Swift, Ed Sheeran')).toBe('Taylor Swift');
    expect(leadArtist('Billie Eilish')).toBe('Billie Eilish');
  });
  it('keeps each name once, in order, without case', () => {
    expect(uniqueNames(['Drake', 'SZA', 'drake', ' ', 'Doja Cat'])).toEqual(['Drake', 'SZA', 'Doja Cat']);
  });
});
