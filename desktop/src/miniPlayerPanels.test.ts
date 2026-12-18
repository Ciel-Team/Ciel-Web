import { describe, expect, it } from 'vitest';
import { easeMiniPlayerResize, miniPlayerPanelBounds, miniPlayerVisibleShape, normalizeMiniPlayerPanel, parseMiniPlayerPanelSelection } from './miniPlayerPanels';

describe('mini player panels', () => {
  it('accepts only known panel selections', () => {
    expect(parseMiniPlayerPanelSelection('queue')).toBe('queue');
    expect(parseMiniPlayerPanelSelection('lyrics')).toBe('lyrics');
    expect(parseMiniPlayerPanelSelection(null)).toBeNull();
    expect(parseMiniPlayerPanelSelection('other')).toBeUndefined();
  });

  it('bounds queue and lyric data from the main player', () => {
    expect(normalizeMiniPlayerPanel({ kind: 'queue', items: [
      { index: 2, title: 'Song', artist: 'Artist', current: true },
      { index: -1, title: 'Invalid' },
    ] })).toEqual({ kind: 'queue', items: [{ index: 2, title: 'Song', artist: 'Artist', current: true }] });
    expect(normalizeMiniPlayerPanel({ kind: 'lyrics', status: 'ready', synced: true, offsetMs: 0,
      lines: [{ timeMs: 1000, text: 'Line' }, { timeMs: -1, text: 'Invalid' }] }))
      .toEqual({ kind: 'lyrics', status: 'ready', synced: true, offsetMs: 0, lines: [{ timeMs: 1000, text: 'Line' }] });
  });

  it('accelerates and decelerates symmetrically for smooth resizing', () => {
    expect(easeMiniPlayerResize(0)).toBe(0);
    expect(easeMiniPlayerResize(1)).toBe(1);
    expect(easeMiniPlayerResize(0.25)).toBeLessThan(0.25);
    expect(easeMiniPlayerResize(0.5)).toBeCloseTo(0.5);
    expect(easeMiniPlayerResize(0.75)).toBeCloseTo(1 - easeMiniPlayerResize(0.25));
  });

  it('expands upward from the bottom and stays inside the display', () => {
    const area = { x: 0, y: 0, width: 1920, height: 1040 };
    const compact = { x: 100, y: 800, width: 420, height: 198 };
    const expanded = miniPlayerPanelBounds(compact, area, true);
    expect(expanded).toEqual({ x: 100, y: 570, width: 420, height: 428 });
    expect(miniPlayerPanelBounds(expanded, area, false)).toEqual(compact);
    expect(miniPlayerPanelBounds({ ...compact, y: 20 }, area, true).y).toBe(0);
  });

  it('clips the fixed window from the top while revealing the panel', () => {
    expect(miniPlayerVisibleShape(0)).toEqual([{ x: 0, y: 230, width: 420, height: 198 }]);
    expect(miniPlayerVisibleShape(0.5)).toEqual([{ x: 0, y: 115, width: 420, height: 313 }]);
    expect(miniPlayerVisibleShape(1)).toEqual([{ x: 0, y: 0, width: 420, height: 428 }]);
  });
});
