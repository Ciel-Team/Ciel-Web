import { describe, expect, it } from 'vitest';
import { normalizeMiniPlayerState, parseMiniPlayerAction } from './miniPlayerProtocol';

describe('mini player messages', () => {
  it('bounds position and volume and rejects unsafe artwork', () => {
    expect(normalizeMiniPlayerState({
      title: 'Song', artist: 'Artist', artworkUrl: 'javascript:alert(1)',
      playing: true, hasNext: false, position: 90, duration: 60, volume: 4,
    })).toEqual({
      title: 'Song', artist: 'Artist', artworkUrl: null,
      playing: true, hasNext: false, position: 60, duration: 60, volume: 1,
    });
  });

  it('rejects invalid actions and bounds numeric controls', () => {
    expect(parseMiniPlayerAction({ type: 'seek', value: Infinity })).toBeNull();
    expect(parseMiniPlayerAction({ type: 'volume', value: -1 })).toEqual({ type: 'volume', value: 0 });
    expect(parseMiniPlayerAction({ type: 'next' })).toEqual({ type: 'next' });
    expect(parseMiniPlayerAction({ type: 'run' })).toBeNull();
  });
});
