import { describe, expect, it } from 'vitest';
import { deepLinkArgument, deepLinkRoute } from './deepLink';

describe('Ciel desktop links', () => {
  it('maps shared and custom links to app routes', () => {
    expect(deepLinkRoute('ciel://watch?v=abcdefghijk')).toBe('/watch?v=abcdefghijk');
    expect(deepLinkRoute('ciel://playlist?list=PL123')).toBe('/playlist/VLPL123');
    expect(deepLinkRoute('ciel://browse/UC123')).toBe('/browse/UC123');
    expect(deepLinkRoute('ciel://channel/UC123')).toBe('/browse/UC123');
    expect(deepLinkRoute('https://ciel.party/invite/abc123?server=https%3A%2F%2Fexample.com'))
      .toBe('/invite/ABC123?server=https%3A%2F%2Fexample.com');
    expect(deepLinkRoute('ciel://party/abc123')).toBe('/invite/ABC123');
    expect(deepLinkArgument(['electron.exe', '--flag', 'ciel://watch?v=abcdefghijk'])).toBe('/watch?v=abcdefghijk');
  });
  it('rejects external, malformed and unsupported routes', () => {
    for (const url of ['https://evil.example/watch?v=abcdefghijk', 'ciel://watch?v=bad',
      'ciel://browse/%2e%2e', 'ciel://settings', 'ciel://user@watch?v=abcdefghijk',
      'ciel://channel/a/b', 'file:///watch?v=abcdefghijk'])
      expect(deepLinkRoute(url)).toBeNull();
  });
});
