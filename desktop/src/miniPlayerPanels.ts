export type MiniPlayerPanel = 'queue' | 'lyrics' | null;
export type MiniPlayerPanelData =
  | { kind: 'queue'; items: { index: number; title: string; artist: string; current: boolean }[] }
  | { kind: 'lyrics'; status: 'loading' | 'ready' | 'empty'; synced: boolean; offsetMs: number;
      lines: { timeMs: number; text: string }[] };

export function parseMiniPlayerPanelSelection(value: unknown): MiniPlayerPanel | undefined {
  return value === 'queue' || value === 'lyrics' || value === null ? value : undefined;
}

const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const text = (value: unknown) => typeof value === 'string' ? value.slice(0, 1000) : '';

export function normalizeMiniPlayerPanel(raw: unknown): MiniPlayerPanelData | null {
  if (!record(raw)) return null;
  if (raw.kind === 'queue' && Array.isArray(raw.items)) {
    const items: Extract<MiniPlayerPanelData, { kind: 'queue' }>['items'] = [];
    for (const item of raw.items.slice(0, 200)) {
      if (!record(item) || typeof item.index !== 'number' || !Number.isSafeInteger(item.index) || item.index < 0) continue;
      items.push({ index: item.index, title: text(item.title), artist: text(item.artist), current: item.current === true });
    }
    return { kind: 'queue', items };
  }
  if (raw.kind === 'lyrics' && Array.isArray(raw.lines) &&
    (raw.status === 'loading' || raw.status === 'ready' || raw.status === 'empty')) {
    const lines: Extract<MiniPlayerPanelData, { kind: 'lyrics' }>['lines'] = [];
    for (const line of raw.lines.slice(0, 2000)) {
      if (!record(line) || typeof line.timeMs !== 'number' || !Number.isFinite(line.timeMs) || line.timeMs < 0) continue;
      lines.push({ timeMs: line.timeMs, text: text(line.text) });
    }
    const offsetMs = typeof raw.offsetMs === 'number' && Number.isFinite(raw.offsetMs)
      ? Math.max(-60000, Math.min(60000, raw.offsetMs)) : 0;
    return { kind: 'lyrics', status: raw.status, synced: raw.synced === true, offsetMs, lines };
  }
  return null;
}

/** Smoothstep has zero velocity at both ends of the window resize. */
export function easeMiniPlayerResize(progress: number): number {
  const t = Math.min(1, Math.max(0, progress));
  return t * t * (3 - 2 * t);
}

/** The Windows window keeps its size while its visible region grows upwards. */
export function miniPlayerVisibleShape(progress: number): Bounds[] {
  const inset = Math.round(230 * (1 - Math.min(1, Math.max(0, progress))));
  return [{ x: 0, y: inset, width: 420, height: 428 - inset }];
}

interface Bounds { x: number; y: number; width: number; height: number }
export function miniPlayerPanelBounds(current: Bounds, area: Bounds, expanded: boolean): Bounds {
  const height = Math.min(area.height, expanded ? 428 : 198);
  return {
    x: Math.max(area.x, Math.min(current.x, area.x + area.width - current.width)),
    y: Math.max(area.y, Math.min(current.y + current.height - height, area.y + area.height - height)),
    width: current.width,
    height,
  };
}
