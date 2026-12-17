import { describe, expect, it } from 'vitest';
import { config } from './config';

describe('Listen Together default', () => {
  it('uses the public Ciel server on web and desktop', () => {
    expect(config.partyServerUrl).toBe('https://listen.ciel.party');
  });
});
