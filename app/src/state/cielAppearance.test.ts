// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  window.localStorage.clear();
  vi.resetModules();
});

describe('Ciel appearance', () => {
  it('shows welcome and enables the background on first launch', async () => {
    const { useCielAppearance } = await import('./cielAppearance');
    expect(useCielAppearance.getState()).toMatchObject({ liveBackground: true, welcomeComplete: false });
  });

  it('persists welcome completion and the background preference separately', async () => {
    const { useCielAppearance } = await import('./cielAppearance');
    useCielAppearance.getState().setLiveBackground(false);
    useCielAppearance.getState().completeWelcome();
    vi.resetModules();
    const restored = (await import('./cielAppearance')).useCielAppearance.getState();
    expect(restored).toMatchObject({ liveBackground: false, welcomeComplete: true });
    restored.setLiveBackground(true);
    expect(window.localStorage.getItem('app.ciel.haze:live-background:v1')).toBe('on');
  });
});
