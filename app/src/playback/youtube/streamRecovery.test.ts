// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { YouTubeEngine } from './engine';

function interruptedEngine() {
  const engine = Object.create(YouTubeEngine.prototype) as YouTubeEngine;
  const load = vi.fn().mockResolvedValue({ videoId: 'test-video' });
  const recovered = vi.fn();
  const spare = vi.fn().mockResolvedValue(true);
  Object.assign(engine, {
    audio: { currentTime: 12, paused: false },
    current: { videoId: 'test-video', client: 'VISIONOS', signed: false },
    loading: false, generation: 1, load, onRecovered: recovered, onRecoverStream: spare,
  });
  const handle = () => (engine as unknown as { onShakaError(error: unknown): void })
    .onShakaError({ code: 1001, severity: 2, data: ['url', 403] });
  return { engine, load, recovered, spare, handle };
}

describe('stream recovery', () => {
  it('prepares a replacement on the spare deck before reloading the playing deck', async () => {
    const { load, spare, handle } = interruptedEngine();
    handle();
    await Promise.resolve();
    expect(spare).toHaveBeenCalledWith('test-video');
    expect(load).not.toHaveBeenCalled();
  });

  it('falls back at the current playhead when the spare is unavailable', async () => {
    const { engine, load, recovered, spare, handle } = interruptedEngine();
    spare.mockResolvedValue(false);
    handle();
    engine.audio.currentTime = 14;
    await vi.waitFor(() => expect(recovered).toHaveBeenCalledOnce());
    expect(load).toHaveBeenCalledWith('test-video', { startSec: 14, autoplay: true });
  });

  it('does not reload a superseded track after recovery is canceled', async () => {
    const { engine, load, spare, handle } = interruptedEngine();
    let finish!: (value: boolean) => void;
    spare.mockReturnValue(new Promise<boolean>((resolve) => { finish = resolve; }));
    handle();
    (engine as unknown as { generation: number }).generation++;
    finish(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(load).not.toHaveBeenCalled();
  });
});
