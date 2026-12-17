// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useFeedCountries } from '@/state/feedCountries';

vi.mock('@/state/player', () => ({ usePlayer: vi.fn() }));
vi.mock('./IntegrationSettings', () => ({ Toggle: () => null }));
import { FeedCountriesSetting } from './ContentSettingsPage';

it('resets selected countries to the automatic device region', () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  useFeedCountries.getState().setCountries(['US', 'GB']);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    act(() => root.render(<FeedCountriesSetting />));
    act(() => host.querySelector<HTMLButtonElement>('[aria-controls="feed-country-options"]')!.click());
    act(() => host.querySelector<HTMLButtonElement>('[aria-label="Reset countries"]')!.click());
    expect(useFeedCountries.getState().countries).toEqual([]);
    expect(localStorage.getItem('app.ciel.haze:feed-countries:v1')).toBe('[]');
    expect(host.textContent).toContain('Automatic');
  } finally {
    act(() => root.unmount());
    host.remove();
  }
});
