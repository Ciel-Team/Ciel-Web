import { create } from 'zustand';

// ISO 3166-1 alpha-2 region codes, displayed using the device's language.
const codes = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
const KEY = 'app.ciel.haze:feed-countries:v1';
const valid = new Set(codes);

export function normalizeCountries(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((code): code is string => typeof code === 'string' && valid.has(code)))];
}

export function deviceCountry(language = typeof navigator === 'undefined' ? '' : navigator.language): string {
  try {
    const region = new Intl.Locale(language).region;
    return region && valid.has(region) ? region : 'US';
  } catch { return 'US'; }
}

export function feedRegions(countries: readonly string[]): string[] {
  const selected = normalizeCountries(countries);
  return selected.length ? selected : [deviceCountry()];
}

export function countryOptions(): { code: string; name: string }[] {
  const names = new Intl.DisplayNames(undefined, { type: 'region' });
  return codes.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name));
}

function read(): string[] {
  try { return normalizeCountries(JSON.parse(localStorage.getItem(KEY) ?? '[]')); } catch { return []; }
}

export const useFeedCountries = create<{
  countries: string[];
  setCountries: (countries: string[]) => void;
}>((set) => ({
  countries: read(),
  setCountries: (value) => {
    const countries = normalizeCountries(value);
    try { localStorage.setItem(KEY, JSON.stringify(countries)); } catch { /* Storage may be unavailable. */ }
    set({ countries });
  },
}));
