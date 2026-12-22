// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  window.localStorage.clear();
  vi.resetModules();
});

describe('Ciel appearance', () => {
  it('shows welcome on first launch and remembers it once done', async () => {
    const { useCielAppearance } = await import('./cielAppearance');
    expect(useCielAppearance.getState().welcomeComplete).toBe(false);
    useCielAppearance.getState().completeWelcome();
    vi.resetModules();
    expect((await import('./cielAppearance')).useCielAppearance.getState().welcomeComplete).toBe(true);
  });
});
