// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { spotifyAuthQueryKey } from '@/extension/useSpotifyAuth';
import { queryClient } from '@/lib/queryClient';
import { cachedSpotifyCanvas, useSpotifySettings } from './canvas';
import { fetchCanvas } from './api';

vi.mock('@/state/player', () => ({ usePlayer: vi.fn() }));
vi.mock('./api', () => ({ fetchCanvas: vi.fn() }));

afterEach(() => {
  queryClient.clear();
  useSpotifySettings.getState().setCanvas(true);
});

it('shares a matching cached canvas only while Spotify and Canvas are enabled', () => {
  const clip = 'https://canvaz.scdn.co/upload/123.cnvs.mp4';
  const videoId = 'abcdefghijk';
  queryClient.setQueryData(['spotify', 'data', 'canvas', videoId], clip);
  expect(cachedSpotifyCanvas(videoId)).toBeNull();
  queryClient.setQueryData(spotifyAuthQueryKey, { connected: true, signedIn: true });
  expect(cachedSpotifyCanvas('anotherSong')).toBeNull();
  expect(cachedSpotifyCanvas(videoId)).toBe(clip);
  useSpotifySettings.getState().setCanvas(false);
  expect(cachedSpotifyCanvas(videoId)).toBeNull();
  useSpotifySettings.getState().setCanvas(true);
  queryClient.setQueryData(spotifyAuthQueryKey, { connected: true, signedIn: false });
  expect(cachedSpotifyCanvas(videoId)).toBeNull();
  expect(fetchCanvas).not.toHaveBeenCalled();
});
