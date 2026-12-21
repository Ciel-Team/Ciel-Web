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
    useCielPalette.getState().setAccent('#2B45D8');
    useCielPalette.getState().setAccentStyle('mesh');
    expect(document.documentElement.dataset.cielPalette).toBe('midnight');
    expect(document.documentElement.dataset.cielAccent).toBe('custom');
    expect(document.documentElement.style.getPropertyValue('--ciel-key')).toBe('#2b45d8');
    expect(document.documentElement.style.getPropertyValue('--ciel-key-rgb')).toBe('43, 69, 216');
    vi.resetModules();
    const restored = await import('./cielPalette');
    expect(restored.useCielPalette.getState()).toMatchObject({ palette: 'midnight', accent: '#2b45d8', accentStyle: 'mesh' });
  });

  it('ignores invalid saved choices and keeps the old accents', async () => {
    localStorage.setItem('app.ciel.haze:palette:v1', 'invalid');
    localStorage.setItem('app.ciel.haze:accent:v1', 'invalid');
    const { useCielPalette } = await import('./cielPalette');
    expect(useCielPalette.getState()).toMatchObject({ palette: 'ciel', accent: 'neutral', accentStyle: 'single' });
    vi.resetModules();
    localStorage.setItem('app.ciel.haze:accent:v1', 'purple');
    expect((await import('./cielPalette')).useCielPalette.getState().accent).toBe('#bf5af2');
  });

  it('reads colour codes as typed and keeps two to ten Multi colours', async () => {
    const { colorCode, useCielPalette, DEFAULT_MULTI } = await import('./cielPalette');
    expect(colorCode(' 2b45D8 ')).toBe('#2b45d8');
    expect(colorCode('#fc0')).toBe('#ffcc00');
    expect(colorCode('#12345')).toBeNull();
    useCielPalette.getState().setAccent('not a colour');
    expect(useCielPalette.getState().accent).toBe('neutral');
    useCielPalette.getState().setMultiAccent(['#ff0000']);
    expect(useCielPalette.getState().multiAccent).toEqual(DEFAULT_MULTI);
    useCielPalette.getState().setMultiAccent(['#ff0000', 'oops', '#00ff00']);
    expect(useCielPalette.getState().multiAccent).toEqual(['#ff0000', '#00ff00']);
    expect(localStorage.getItem('app.ciel.haze:accent-multi:v1')).toBe('#ff0000,#00ff00');
  });
});
