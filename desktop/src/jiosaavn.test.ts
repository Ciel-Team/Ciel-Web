import { describe, expect, it } from 'vitest';
import { decodeSaavnUrl, parseSaavnSongs } from './jiosaavn';
import { createCipheriv } from 'node:crypto';

describe('JioSaavn', () => {
  it('parses catalogue metadata and rejects incomplete rows', () => {
    expect(parseSaavnSongs({ results: [{ id: 'abc', title: 'A &amp; B', image: 'https://cdn.test/150x150.jpg',
      more_info: { duration: '210', album: 'Album', artistMap: { primary_artists: [{ name: 'Artist' }] } } }, {}] }))
      .toEqual([{ id: 'abc', title: 'A & B', artists: ['Artist'], album: 'Album',
        artwork: 'https://cdn.test/500x500.jpg', durationSec: 210 }]);
  });
  it('decrypts provider URLs and rejects unsafe destinations', () => {
    const key = Buffer.from('38346591'.repeat(3));
    const encrypt = (url: string) => {
      const c = createCipheriv('des-ede3', key, null);
      return Buffer.concat([c.update(url), c.final()]).toString('base64');
    };
    expect(decodeSaavnUrl(encrypt('https://aac.saavncdn.com/test_96.mp4'), true)?.url)
      .toBe('https://aac.saavncdn.com/test_320.mp4');
    expect(decodeSaavnUrl(encrypt('https://localhost/file.mp3'), false)).toBeNull();
  });
});
