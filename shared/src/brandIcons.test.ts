import { describe, expect, it } from 'vitest';
import { BRAND_ICONS, DEFAULT_BRAND_ICON, brandIconUrl, parseBrandIcon, themeBrandIcon } from './brandIcons';

it('selects a contrasting transparent mark for the resolved theme', () => {
  expect(themeBrandIcon(false)).toBe('black-transparent');
  expect(themeBrandIcon(true)).toBe('white-transparent');
});

describe('Ciel brand icons', () => {
  it('offers the same icons as Ciel-PC and defaults to the black Christmas one', () => {
    expect(BRAND_ICONS.map((icon) => icon.id)).toEqual([
      'snow', 'ciel', 'festive', 'black-on-white-rounded', 'white-on-black-rounded', 'black-transparent', 'white-transparent',
    ]);
    expect(DEFAULT_BRAND_ICON).toBe('snow');
  });

  it('rejects unknown values and produces a path for each supplied picture', () => {
    expect(parseBrandIcon('old-logo')).toBe(DEFAULT_BRAND_ICON);
    expect(parseBrandIcon(null)).toBe(DEFAULT_BRAND_ICON);
    for (const { id } of BRAND_ICONS) expect(parseBrandIcon(id)).toBe(id);
    expect(brandIconUrl('snow')).toBe('/brand/snow.png');
    expect(brandIconUrl('black-transparent')).toBe('/brand/waves-black-transparent.svg');
  });
});
