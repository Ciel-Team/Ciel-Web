// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { applyAccent, readAccent, writeAccent } from './accent';

afterEach(() => {
  localStorage.removeItem('ciel:accent');
  delete document.documentElement.dataset.accent;
  document.documentElement.style.removeProperty('--accent-base');
  document.documentElement.style.removeProperty('--accent-rgb');
});

describe('accent preferences', () => {
  it('uses blue for missing or invalid preferences', () => {
    localStorage.setItem('ciel:accent', 'invalid');
    expect(readAccent()).toBe('blue');
  });
  it('applies and remembers a chosen accent', () => {
    writeAccent('green');
    expect(readAccent()).toBe('green');
    expect(document.documentElement.dataset.accent).toBe('green');
    expect(document.documentElement.style.getPropertyValue('--accent-base')).toBe('#18784c');
    applyAccent('blue');
    expect(document.documentElement.dataset.accent).toBe('blue');
  });
});
