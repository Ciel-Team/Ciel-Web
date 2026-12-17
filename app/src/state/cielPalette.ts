import { create } from 'zustand';

export const palettes = [
  { id: 'ciel', label: 'Ciel', colors: ['#303343', '#161823', '#08090e'] },
  { id: 'midnight', label: 'Midnight', colors: ['#18213a', '#0d162b', '#050810'] },
  { id: 'black', label: 'True black', colors: ['#17171e', '#08080b', '#000000'] },
] as const;

export const accents = [
  { id: 'neutral', label: 'Ciel', color: '#e5e5ea' },
  { id: 'blue', label: 'Blue', color: '#0a84ff' },
  { id: 'purple', label: 'Purple', color: '#bf5af2' },
  { id: 'pink', label: 'Pink', color: '#ff6482' },
] as const;

type Palette = typeof palettes[number]['id'];
type Accent = typeof accents[number]['id'];
const PALETTE_KEY = 'app.ciel.haze:palette:v1';
const ACCENT_KEY = 'app.ciel.haze:accent:v1';

function readChoice<T extends string>(key: string, choices: readonly { id: T }[], fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return choices.find((choice) => choice.id === saved)?.id ?? fallback;
  } catch { return fallback; }
}

function saveChoice(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* Storage may be unavailable. */ }
}

const palette = readChoice<Palette>(PALETTE_KEY, palettes, 'ciel');
const accent = readChoice<Accent>(ACCENT_KEY, accents, 'neutral');
document.documentElement.dataset.cielPalette = palette;
document.documentElement.dataset.cielAccent = accent;

export const useCielPalette = create<{
  palette: Palette;
  accent: Accent;
  setPalette: (palette: Palette) => void;
  setAccent: (accent: Accent) => void;
}>((set) => ({
  palette,
  accent,
  setPalette: (palette) => {
    document.documentElement.dataset.cielPalette = palette;
    saveChoice(PALETTE_KEY, palette);
    set({ palette });
  },
  setAccent: (accent) => {
    document.documentElement.dataset.cielAccent = accent;
    saveChoice(ACCENT_KEY, accent);
    set({ accent });
  },
}));
