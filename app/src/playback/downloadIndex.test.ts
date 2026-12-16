// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Track } from '@/data/music/types';

vi.mock('@/desktop', () => ({ desktop: { downloads: { existing: async (paths: string[]) => paths.map((p) => p === '/present') } } }));
import { downloadedTracks, recordDownload, setSyncDownloads, syncDownloads } from './downloadIndex';

const track = (videoId: string) => ({ videoId, title: videoId, artists: [] } as unknown as Track);
beforeEach(() => localStorage.clear());

describe('download sync', () => {
  it('exports only files still present and removes missing entries', async () => {
    recordDownload(track('abcdefghijk'), '/present');
    recordDownload(track('lmnopqrstuv'), '/missing');
    expect((await downloadedTracks()).map((t) => t.videoId)).toEqual(['abcdefghijk']);
    expect((await downloadedTracks()).map((t) => t.videoId)).toEqual(['abcdefghijk']);
  });
  it('requires opt-in and skips existing, invalid and duplicate songs', async () => {
    recordDownload(track('abcdefghijk'), '/present');
    const download = vi.fn(async () => undefined);
    const songs = ['abcdefghijk', 'lmnopqrstuv', 'lmnopqrstuv', 'invalid'].map(track);
    await syncDownloads(songs, download);
    expect(download).not.toHaveBeenCalled();
    setSyncDownloads(true);
    await syncDownloads(songs, download);
    expect(download).toHaveBeenCalledTimes(1);
    expect(download).toHaveBeenCalledWith(songs[1]);
  });
});
