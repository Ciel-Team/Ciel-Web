import { create } from 'zustand';

export const palettes = [
  { id: 'ciel', label: 'Ciel', colors: ['#303343', '#161823', '#08090e'] },
  { id: 'midnight', label: 'Midnight', colors: ['#18213a', '#0d162b', '#050810'] },
  { id: 'black', label: 'True black', colors: ['#17171e', '#08080b', '#000000'] },
] as const;

/** The same twelve colours as Ciel on Android and Ciel-PC. */
export const accentSwatches = [
  '#2b45d8', '#0a84ff', '#5ac8fa', '#00a3a3', '#30b158', '#a2c617',
  '#ffcc00', '#ff9500', '#fa2d48', '#e0408a', '#8e4de0', '#8e8e93',
] as const;

export const accentStyles = [
  { id: 'single', label: 'Single colour' },
  { id: 'gradient', label: 'Gradient' },
  { id: 'mesh', label: 'Mesh' },
  { id: 'multi', label: 'Multi' },
] as const;

type Palette = typeof palettes[number]['id'];
/** 'neutral' is Ciel's own grey; anything else is a '#rrggbb' colour. */
export type Accent = 'neutral' | string;
export type AccentStyle = typeof accentStyles[number]['id'];
const PALETTE_KEY = 'app.ciel.haze:palette:v1';
const ACCENT_KEY = 'app.ciel.haze:accent:v1';
const STYLE_KEY = 'app.ciel.haze:accent-style:v1';
const MULTI_KEY = 'app.ciel.haze:accent-multi:v1';
export const MIN_MULTI = 2;
export const MAX_MULTI = 10;
export const DEFAULT_MULTI = ['#881e01', '#d23d08', '#f97a02', '#b8f130', '#8bfcd5', '#69d7fc', '#12bef8', '#0776f7', '#410fd1', '#6e034a'];
/** The accents offered before there were twelve. */
const OLD_ACCENTS: Record<string, string> = { blue: '#0a84ff', purple: '#bf5af2', pink: '#ff6482' };
/** What the gradient and mesh are built from when the accent is Ciel's grey. */
const NEUTRAL_FILL = '#555560';

/** A colour code as typed ('2B45D8', '#2b45d8', '#2b4'), or null if it isn't one. */
export function colorCode(text: string): string | null {
  const hex = text.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(hex)) return '#' + [...hex].map((c) => c + c).join('');
  return /^[0-9a-f]{6}$/.test(hex) ? '#' + hex : null;
}

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

function save(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* Storage may be unavailable. */ }
}

function readAccent(): Accent {
  const saved = read(ACCENT_KEY) ?? '';
  return OLD_ACCENTS[saved] ?? colorCode(saved) ?? 'neutral';
}

function readMulti(): string[] {
  const colors = (read(MULTI_KEY) ?? '').split(',').map(colorCode).filter((c): c is string => c !== null);
  return colors.length >= MIN_MULTI ? colors.slice(0, MAX_MULTI) : DEFAULT_MULTI;
}

function mix(hex: string, toward: string, amount: number): string {
  const channel = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(channel(hex, i) + (channel(toward, i) - channel(hex, i)) * amount)
    .toString(16).padStart(2, '0')).join('');
}

/** The fill behind accent buttons and switches, built like Android's: dark, base, light, mid. */
export function accentFill(accent: Accent, style: AccentStyle, multi: string[]): string {
  const base = accent === 'neutral' ? NEUTRAL_FILL : accent;
  const [dark, light, mid] = [mix(base, '#000000', 0.65), mix(base, '#ffffff', 0.5), mix(base, '#000000', 0.3)];
  const shine = `radial-gradient(circle at 30% 20%, ${mix(base, '#ffffff', 0.75)}55, transparent 60%)`;
  switch (style) {
    case 'single': return 'none';
    case 'gradient': return `${shine}, linear-gradient(135deg, ${dark}, ${base}, ${light}, ${mid}, ${dark})`;
    case 'mesh': return `${shine}, radial-gradient(circle at 15% 25%, ${base}, transparent 60%), radial-gradient(circle at 85% 30%, ${light}, transparent 55%), radial-gradient(circle at 50% 95%, ${mid}, transparent 60%), linear-gradient(${mix(base, '#000000', 0.8)}, ${mix(base, '#000000', 0.8)})`;
    case 'multi': return `${shine}, linear-gradient(90deg, ${[...multi, multi[0]].join(', ')})`;
  }
}

function apply(accent: Accent, style: AccentStyle, multi: string[]) {
  const root = document.documentElement;
  root.dataset.cielAccent = accent === 'neutral' ? 'neutral' : 'custom';
  root.dataset.cielAccentStyle = style;
  if (accent !== 'neutral') {
    root.style.setProperty('--ciel-key', accent);
    root.style.setProperty('--ciel-key-rgb', [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16)).join(', '));
  }
  root.style.setProperty('--ciel-key-fill', accentFill(accent, style, multi));
}

const palette = (() => {
  const saved = read(PALETTE_KEY);
  return palettes.find((choice) => choice.id === saved)?.id ?? 'ciel';
})();
const accent = readAccent();
const savedStyle = read(STYLE_KEY);
const accentStyle: AccentStyle = accentStyles.find((choice) => choice.id === savedStyle)?.id ?? 'single';
const multiAccent = readMulti();
document.documentElement.dataset.cielPalette = palette;
apply(accent, accentStyle, multiAccent);

export const useCielPalette = create<{
  palette: Palette;
  accent: Accent;
  accentStyle: AccentStyle;
  multiAccent: string[];
  setPalette: (palette: Palette) => void;
  setAccent: (accent: Accent) => void;
  setAccentStyle: (style: AccentStyle) => void;
  setMultiAccent: (colors: string[]) => void;
}>((set, get) => ({
  palette,
  accent,
  accentStyle,
  multiAccent,
  setPalette: (palette) => {
    document.documentElement.dataset.cielPalette = palette;
    save(PALETTE_KEY, palette);
    set({ palette });
  },
  setAccent: (next) => {
    const accent = next === 'neutral' ? next : colorCode(next) ?? get().accent;
    apply(accent, get().accentStyle, get().multiAccent);
    save(ACCENT_KEY, accent);
    set({ accent });
  },
  setAccentStyle: (accentStyle) => {
    apply(get().accent, accentStyle, get().multiAccent);
    save(STYLE_KEY, accentStyle);
    set({ accentStyle });
  },
  setMultiAccent: (colors) => {
    const multiAccent = colors.map(colorCode).filter((c): c is string => c !== null).slice(0, MAX_MULTI);
    if (multiAccent.length < MIN_MULTI) return;
    apply(get().accent, get().accentStyle, multiAccent);
    save(MULTI_KEY, multiAccent.join(','));
    set({ multiAccent });
  },
}));
