import { createCipheriv } from 'node:crypto';
import { expect, it, vi } from 'vitest';
vi.mock('electron', () => ({ net: { fetch: vi.fn() } }));
import { decryptSaavnStream, mapSaavnTrack } from './jiosaavn';

it('maps the Android catalogue fields and preserves explicit and duration', () => {
  expect(mapSaavnTrack({ id: 'abc', title: 'Song', image: 'http://img/150x150.jpg', explicit_content: '1',
    more_info: { duration: '210', album: 'Album', artistMap: { primary_artists: [{ name: 'Artist' }] } } }))
    .toEqual({ id: 'abc', title: 'Song', artist: 'Artist', album: 'Album', artwork: 'https://img/500x500.jpg', durationSec: 210, explicit: true });
  expect(mapSaavnTrack({ title: 'Missing id' })).toBeNull();
});

it('opens the stream and selects 320 only when advertised', () => {
  const key = Buffer.from('38346591');
  const cipher = createCipheriv('des-ede3', Buffer.concat([key, key, key]), null);
  const encrypted = Buffer.concat([cipher.update('https://media.example/song_96.mp4'), cipher.final()]).toString('base64');
  expect(decryptSaavnStream(encrypted, true)).toEqual({ url: 'https://media.example/song_320.mp4', kbps: 320 });
  expect(() => decryptSaavnStream(encrypted, false)).toThrow('no usable stream');
});
