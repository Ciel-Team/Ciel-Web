// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { summarizeReplay, type ReplaySession } from './model';
import { ReplayStory } from './ReplayStory';

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  play: vi.fn(),
  stop: vi.fn(async () => {}),
  player: { status: 'playing', nowPlaying: { videoId: 'current' }, muted: false, volume: 0.8, togglePlay: vi.fn() },
}));

vi.mock('@/playback/youtube/engine', () => ({
  YouTubeEngine: class {
    constructor(private element: HTMLAudioElement) {}
    load(id: string, options: unknown) {
      this.element.muted = true;
      return mocks.load(id, options);
    }
    async playControl() {
      this.element.muted = false;
      mocks.play(this.element);
    }
    dispose() { return mocks.stop(); }
  },
}));
vi.mock('@/state/player', () => ({ usePlayer: { getState: () => mocks.player } }));
vi.mock('@/party/listenTogether', () => ({
  useParty: Object.assign(() => false, { getState: () => ({ code: null }) }),
}));
vi.mock('./useReplayArtistArt', () => ({ useReplayArtistArt: (s: unknown) => s }));
vi.mock('./ReplayBackdrop', () => ({ ReplayBackdrop: () => null }));
vi.mock('./ReplayStoryContent', () => ({
  STORY_HUES: {}, storyArtwork: () => null, ReplayStoryContent: () => null,
}));
vi.mock('./ReplayShareSheet', () => ({ ReplayShareSheet: () => null }));

const session: ReplaySession = {
  id: 'one', videoId: 'song', title: 'Song', artist: 'Artist', album: 'Album', albumId: 'album',
  artwork: null, durationSec: 180, startedAt: Date.now() - 1000, listenedMs: 60_000, counted: true,
};

class TestAudio {
  muted = false;
  paused = true;
  volume = 1;
  pause() { this.paused = true; }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  mocks.player.status = 'playing';
});

it('waits for the stream, unmutes through the engine, and restores the player on close', async () => {
  vi.stubGlobal('Audio', TestAudio);
  let loaded!: () => void;
  mocks.load.mockReturnValue(new Promise<void>((resolve) => { loaded = resolve; }));
  mocks.player.togglePlay.mockImplementation(() => {
    mocks.player.status = mocks.player.status === 'playing' ? 'paused' : 'playing';
  });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<ReplayStory summary={summarizeReplay([session], 'all')} start="songs" onClose={() => {}} />));
  try {
    expect(mocks.load).toHaveBeenCalledWith('song', expect.objectContaining({ autoplay: false, prefetch: true }));
    expect(document.body.textContent).toContain('Loading music');
    expect(mocks.play).not.toHaveBeenCalled();
    await act(async () => loaded());
    expect(mocks.play).toHaveBeenCalledOnce();
    expect(mocks.play.mock.calls[0]?.[0]).toMatchObject({ muted: false });
    expect(mocks.player.status).toBe('paused');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
  expect(mocks.player.status).toBe('playing');
  expect(mocks.stop).toHaveBeenCalled();
});

it('keeps the main player running when the story stream fails', async () => {
  vi.stubGlobal('Audio', TestAudio);
  mocks.load.mockRejectedValue(new Error('unavailable'));
  const host = document.createElement('div');
  const root = createRoot(host);
  await act(async () => root.render(<ReplayStory summary={summarizeReplay([session], 'all')} start="songs" onClose={() => {}} />));
  try {
    expect(document.body.textContent).toContain('Retry sound');
    expect(mocks.play).not.toHaveBeenCalled();
    expect(mocks.player.status).toBe('playing');
  } finally { await act(async () => root.unmount()); }
});
