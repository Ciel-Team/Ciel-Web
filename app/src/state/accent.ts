export const ACCENTS = [
  { id: 'blue', label: 'Blue', hex: '#3546ef', rgb: '53, 70, 239' },
  { id: 'purple', label: 'Purple', hex: '#7544c5', rgb: '117, 68, 197' },
  { id: 'pink', label: 'Pink', hex: '#b32d72', rgb: '179, 45, 114' },
  { id: 'red', label: 'Red', hex: '#bd303e', rgb: '189, 48, 62' },
  { id: 'orange', label: 'Orange', hex: '#a85010', rgb: '168, 80, 16' },
  { id: 'green', label: 'Green', hex: '#18784c', rgb: '24, 120, 76' },
  { id: 'graphite', label: 'Graphite', hex: '#555e70', rgb: '85, 94, 112' },
] as const;
export type Accent = typeof ACCENTS[number]['id'];
const KEY = 'ciel:accent';

export function readAccent(): Accent {
  try {
    const value = localStorage.getItem(KEY);
    return ACCENTS.find((a) => a.id === value)?.id ?? 'blue';
  } catch { return 'blue'; }
}

export function applyAccent(id: Accent) {
  const accent = ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];
  const root = document.documentElement;
  root.dataset.accent = accent.id;
  root.style.setProperty('--accent-base', accent.hex);
  root.style.setProperty('--accent-rgb', accent.rgb);
}

export function writeAccent(id: Accent) {
  applyAccent(id);
  try { localStorage.setItem(KEY, id); } catch { /* Keep the current session usable. */ }
}
