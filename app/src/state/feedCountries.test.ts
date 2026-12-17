// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { countryOptions, deviceCountry, feedRegions, normalizeCountries, useFeedCountries } from './feedCountries';

describe('feed countries', () => {
  it('uses the device locale by default and validates selections', () => {
    expect(deviceCountry('de-CH')).toBe('CH');
    expect(deviceCountry('en')).toBe('US');
    expect(normalizeCountries(['DE', 'US', 'DE', 'invalid', null])).toEqual(['DE', 'US']);
    expect(feedRegions(['DE', 'JP'])).toEqual(['DE', 'JP']);
    expect(feedRegions([])).toEqual([deviceCountry()]);
    expect(countryOptions().some((option) => option.code === 'JP')).toBe(true);
  });

  it('persists the ordered selection and supports automatic mode', () => {
    useFeedCountries.getState().setCountries(['JP', 'DE']);
    expect(JSON.parse(localStorage.getItem('app.ciel.haze:feed-countries:v1')!)).toEqual(['JP', 'DE']);
    useFeedCountries.getState().setCountries([]);
    expect(useFeedCountries.getState().countries).toEqual([]);
  });
});
