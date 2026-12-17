// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.cielPalette;
  delete document.documentElement.dataset.cielAccent;
  vi.resetModules();
});

describe('Ciel colors', () => {
  it('applies and saves palette and accent selections', async () => {
    const { useCielPalette } = await import('./cielPalette');
    useCielPalette.getState().setPalette('midnight');
    useCielPalette.getState().setAccent('purple');
    expect(document.documentElement.dataset.cielPalette).toBe('midnight');
    expect(document.documentElement.dataset.cielAccent).toBe('purple');
    vi.resetModules();
    const restored = await import('./cielPalette');
    expect(restored.useCielPalette.getState()).toMatchObject({ palette: 'midnight', accent: 'purple' });
  });

  it('ignores invalid saved choices', async () => {
    localStorage.setItem('app.ciel.haze:palette:v1', 'invalid');
    localStorage.setItem('app.ciel.haze:accent:v1', 'invalid');
    const { useCielPalette } = await import('./cielPalette');
    expect(useCielPalette.getState()).toMatchObject({ palette: 'ciel', accent: 'neutral' });
  });
});
