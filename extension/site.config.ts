/** Set CIEL_SITE_ORIGINS to the comma-separated origins of your hosted player. */
const DEV_ORIGIN = 'http://localhost:5173';
export const SITE_ORIGINS: string[] = (process.env.CIEL_SITE_ORIGINS ??
  (process.env.CIEL_STORE_BUILD === '1' ? '' : DEV_ORIGIN))
  .split(',').map((origin) => origin.trim().replace(/\/+$/, '')).filter(Boolean);
export const PRODUCTION_ORIGIN = SITE_ORIGINS[0] ?? '';
export function matchPatternsFor(origins: string[]): string[] {
  return [...new Set(origins.map((origin) => {
    const url = new URL(origin);
    return url.protocol + '//' + url.hostname + '/*';
  }))];
}
