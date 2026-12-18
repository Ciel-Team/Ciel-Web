import { describe, expect, it } from 'vitest';
import { resolvePartyServer } from './server';

describe('party server', () => {
  it('defaults to the Android-compatible Ciel server for missing or blank configuration', () => {
    expect(resolvePartyServer()).toBe('https://listen.ciel.party');
    expect(resolvePartyServer('  ')).toBe('https://listen.ciel.party');
  });

  it('preserves a configured server without trailing slashes', () => {
    expect(resolvePartyServer('https://party.example/')).toBe('https://party.example');
  });
});
