import { parseMiniPlayerPanelSelection, type MiniPlayerPanel } from './miniPlayerPanels';

export interface MiniPlayerState {
  title: string;
  artist: string;
  artworkUrl: string | null;
  playing: boolean;
  hasNext: boolean;
  position: number;
  duration: number;
  volume: number;
}

export type MiniPlayerAction =
  | { type: 'previous' | 'togglePlay' | 'next' | 'close' | 'openMain' }
  | { type: 'seek' | 'volume' | 'jump'; value: number }
  | { type: 'panel'; value: MiniPlayerPanel };

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const finite = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : 0;
const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));

function artwork(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2_000_000) return null;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' || url.protocol === 'http:' ||
      (url.protocol === 'data:' && /^data:image\/(png|jpeg|webp|gif);base64,/i.test(value)) ||
      (url.protocol === 'ciel-cover:' && url.hostname === 'track')) return value;
  } catch { /* Invalid URL. */ }
  return null;
}

export function normalizeMiniPlayerState(raw: unknown): MiniPlayerState | null {
  if (!record(raw)) return null;
  const duration = Math.max(0, finite(raw.duration));
  return {
    title: typeof raw.title === 'string' ? raw.title.slice(0, 500) : '',
    artist: typeof raw.artist === 'string' ? raw.artist.slice(0, 500) : '',
    artworkUrl: artwork(raw.artworkUrl),
    playing: raw.playing === true,
    hasNext: raw.hasNext === true,
    position: clamp(finite(raw.position), duration),
    duration,
    volume: clamp(finite(raw.volume), 1),
  };
}

export function parseMiniPlayerAction(raw: unknown): MiniPlayerAction | null {
  if (!record(raw)) return null;
  if (raw.type === 'previous' || raw.type === 'togglePlay' || raw.type === 'next' ||
    raw.type === 'close' || raw.type === 'openMain') return { type: raw.type };
  if (raw.type === 'panel') {
    const value = parseMiniPlayerPanelSelection(raw.value);
    return value === undefined ? null : { type: 'panel', value };
  }
  if (raw.type === 'jump' && typeof raw.value === 'number' && Number.isSafeInteger(raw.value) && raw.value >= 0)
    return { type: 'jump', value: raw.value };
  if ((raw.type === 'seek' || raw.type === 'volume') &&
    typeof raw.value === 'number' && Number.isFinite(raw.value)) {
    return { type: raw.type, value: raw.type === 'volume' ? clamp(raw.value, 1) : Math.max(0, raw.value) };
  }
  return null;
}
