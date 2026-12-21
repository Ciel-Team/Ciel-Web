/** The supplied Ciel marks. These IDs are also used for native and extension icons, and match Ciel-PC's. */
export const BRAND_ICONS = [
  { id: 'snow', label: 'Christmas' },
  { id: 'ciel', label: 'Ciel' },
  { id: 'festive', label: 'Christmas Ice' },
  { id: 'black-on-white-rounded', label: 'Black on white' },
  { id: 'white-on-black-rounded', label: 'White on black' },
  { id: 'black-transparent', label: 'Black transparent' },
  { id: 'white-transparent', label: 'White transparent' },
] as const;

export type BrandIcon = typeof BRAND_ICONS[number]['id'];
/** The black one with snow, the default on Android and Ciel-PC too. */
export const DEFAULT_BRAND_ICON: BrandIcon = 'snow';

/** Pictures, not drawings: they come as PNGs from Ciel-PC. */
const PICTURES: readonly BrandIcon[] = ['snow', 'ciel', 'festive'];

export function parseBrandIcon(value: unknown): BrandIcon {
  return BRAND_ICONS.find((icon) => icon.id === value)?.id ?? DEFAULT_BRAND_ICON;
}

export function isBrandIcon(value: unknown): value is BrandIcon {
  return BRAND_ICONS.some((icon) => icon.id === value);
}

export function brandIconUrl(icon: BrandIcon): string {
  return PICTURES.includes(icon) ? '/brand/' + icon + '.png' : '/brand/waves-' + icon + '.svg';
}

/** The transparent mark for the app's resolved appearance. */
export function themeBrandIcon(dark: boolean): BrandIcon {
  return dark ? 'white-transparent' : 'black-transparent';
}
