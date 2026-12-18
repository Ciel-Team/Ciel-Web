import { describe, expect, it } from 'vitest';
import { BRAND_ICONS, DEFAULT_BRAND_ICON, brandIconUrl, parseBrandIcon, themeBrandIcon } from './brandIcons';

it('selects a contrasting transparent mark for the resolved theme', () => {
  expect(themeBrandIcon(false)).toBe('black-transparent');
  expect(themeBrandIcon(true)).toBe('white-transparent');
});

describe('Ciel brand icons', () => {
  it('offers only the four supplied variants and defaults to rounded black on white', () => {
    expect(BRAND_ICONS.map((icon) => icon.id)).toEqual([
      'black-on-white-rounded', 'white-on-black-rounded', 'black-transparent', 'white-transparent',
    ]);
    expect(DEFAULT_BRAND_ICON).toBe('black-on-white-rounded');
  });

  it('rejects unknown values and produces a path for each supplied SVG', () => {
    expect(parseBrandIcon('old-logo')).toBe(DEFAULT_BRAND_ICON);
    expect(parseBrandIcon(null)).toBe(DEFAULT_BRAND_ICON);
    for (const { id } of BRAND_ICONS) {
      expect(parseBrandIcon(id)).toBe(id);
      expect(brandIconUrl(id)).toBe('/brand/waves-' + id + '.svg');
    }
  });
});
