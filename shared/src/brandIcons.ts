/** The supplied Ciel marks. These IDs are also used for native and extension icons. */
export const BRAND_ICONS = [
  { id: 'black-on-white-rounded', label: 'Black on white' },
  { id: 'white-on-black-rounded', label: 'White on black' },
  { id: 'black-transparent', label: 'Black transparent' },
  { id: 'white-transparent', label: 'White transparent' },
] as const;

export type BrandIcon = typeof BRAND_ICONS[number]['id'];
export const DEFAULT_BRAND_ICON: BrandIcon = 'black-on-white-rounded';

export function parseBrandIcon(value: unknown): BrandIcon {
  return BRAND_ICONS.find((icon) => icon.id === value)?.id ?? DEFAULT_BRAND_ICON;
}

export function isBrandIcon(value: unknown): value is BrandIcon {
  return BRAND_ICONS.some((icon) => icon.id === value);
}

export function brandIconUrl(icon: BrandIcon): string {
  return '/brand/waves-' + icon + '.svg';
}

/** The transparent mark for the app's resolved appearance. */
export function themeBrandIcon(dark: boolean): BrandIcon {
  return dark ? 'white-transparent' : 'black-transparent';
}
