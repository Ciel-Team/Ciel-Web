// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ spotify: vi.fn(), ciel: vi.fn() }));
vi.mock('@/data/spotify/canvas', () => ({ useCanvas: mocks.spotify }));
vi.mock('@/data/ciel/canvas', () => ({ useCielCanvas: mocks.ciel }));
vi.mock('@/state/player', () => ({ usePlayer: (select: (state: unknown) => unknown) =>
  select({ nowPlaying: { videoId: 'track' } }) }));
import { useCanvasArtwork } from './useCanvasArtwork';

it('prefers Spotify and falls back to Ciel when the video cannot play', async () => {
  mocks.spotify.mockReturnValue('https://spotify.test/clip.mp4');
  mocks.ciel.mockReturnValue('https://ciel.test/clip.mp4');
  function Fixture() {
    const { url, onError } = useCanvasArtwork();
    return <button onClick={onError}>{url ?? 'Artwork'}</button>;
  }
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<Fixture />));
    expect(host.textContent).toBe('https://spotify.test/clip.mp4');
    await act(async () => host.querySelector('button')!.click());
    expect(host.textContent).toBe('https://ciel.test/clip.mp4');
    await act(async () => host.querySelector('button')!.click());
    expect(host.textContent).toBe('Artwork');
  } finally { await act(async () => root.unmount()); host.remove(); }
});
