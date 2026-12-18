import { describe, expect, it } from 'vitest';
import { queueWindow } from './queueWindow';

describe('Connect queue windows', () => {
  it('skips local files and retains the local positions of duplicate tracks', () => {
    expect(queueWindow(['local:1', 'abcdefghijk', 'local:2', 'abcdefghijk'], 3))
      .toEqual({ index: 1, positions: [1, 3] });
    expect(queueWindow(['abcdefghijk', 'local:1'], 1).index).toBe(-1);
  });

  it('limits the window around the current track', () => {
    const ids = Array.from({ length: 300 }, (_, i) => String(i).padStart(11, '0'));
    const window = queueWindow(ids, 50);
    expect(window.index).toBe(20);
    expect(window.positions[0]).toBe(30);
    expect(window.positions.at(-1)).toBe(200);
    expect(queueWindow(ids, -1)).toEqual({ index: -1, positions: [] });
  });
});
