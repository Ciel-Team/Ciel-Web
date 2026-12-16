import { afterEach, describe, expect, it, vi } from 'vitest';
import { eapi, parseSongs, parseStream, searchNetease, streamNetease, weapi } from './netease';

afterEach(() => vi.unstubAllGlobals());

describe('NetEase protocol', () => {
  it('matches independently computed EAPI and RSA vectors', () => {
    expect(eapi('/api/test', '{"a":1}').params).toBe(
      '4DC723619A991588865191FD2F319BAD0918BC9C604E1E84A5C3578922E3A7E8810405B5500AF5BEABA2DEAB687471586CE47DE62C9D523E260A0250C7F3AC2802B572BD7B95623F10A1D55EF99B9A8C',
    );
    expect(weapi('{}', '0123456789abcdef').encSecKey).toBe(
      '35701388baf89fed412e11269b9c76625d095ecaf17f03fa018abe19ea2d38b949debf242ee39a71ca1f6cda71b1b86a45aa909ee27f7e78e267d34e732f0de948206c3340a788d0003372183e2f753c1f78b66ac23d134ac1fc9b993156520ea826b8aa89a962d4491b4b8d7e08738e1da9b07aa39bf4a7ef0b1c210728cd52',
    );
  });

  it('accepts both search response shapes and skips malformed rows', () => {
    expect(parseSongs({ result: { songs: [
      { id: 12, name: 'Song', artists: [{ name: 'Artist' }], album: { name: 'Album', picUrl: 'http://p2.music.126.net/a.jpg' }, duration: 123000 },
      { id: 0, name: 'Invalid' }, null,
      { id: 13, name: 'Other', ar: [{ name: 'Second' }], al: { name: 'Another' }, dt: 90000 },
    ] } })).toEqual([
      { id: '12', title: 'Song', artists: ['Artist'], album: 'Album', artwork: 'https://p2.music.126.net/a.jpg', durationSec: 123 },
      { id: '13', title: 'Other', artists: ['Second'], album: 'Another', artwork: null, durationSec: 90 },
    ]);
  });

  it('rejects previews and URLs outside NetEase domains', () => {
    const row = { url: 'https://m801.music.126.net/song.mp3', type: 'mp3', br: 128000 };
    expect(parseStream({ data: [row] })).toEqual({ url: row.url, codec: 'mp3', kbps: 128 });
    expect(parseStream({ data: [{ ...row, freeTrialInfo: {} }] })).toBeNull();
    for (const url of ['https://126.net.evil.test/a', 'https://localhost/a', 'https://user@music.126.net/a', 'file:///tmp/a']) {
      expect(parseStream({ data: [{ ...row, url }] })).toBeNull();
    }
  });

  it('searches and enriches covers without discarding results if details fail', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ code: 200, result: { songs: [{ id: 1, name: 'Song', artists: [] }] } }))
      .mockRejectedValueOnce(new Error('offline'));
    vi.stubGlobal('fetch', fetchMock);
    expect((await searchNetease('Song'))[0]?.title).toBe('Song');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://music.163.com/weapi/search/get');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('https://music.163.com/weapi/v3/song/detail');
    expect(await searchNetease(' ')).toEqual([]);
    expect(await streamNetease('../bad')).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
