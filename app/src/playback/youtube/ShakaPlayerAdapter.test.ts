import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  registerScheme: vi.fn(),
  unregisterScheme: vi.fn(),
  fallback: vi.fn(() => 'fallback'),
}));

vi.mock('shaka-player/dist/shaka-player.compiled', () => ({
  default: {
    net: {
      HttpFetchPlugin: { isSupported: () => true, parse: mocks.fallback },
      NetworkingEngine: {
        registerScheme: mocks.registerScheme,
        unregisterScheme: mocks.unregisterScheme,
        PluginPriority: { PREFERRED: 2 },
        RequestType: { SEGMENT: 1 },
      },
    },
  },
}));

import { ShakaPlayerAdapter } from './ShakaPlayerAdapter';

beforeEach(() => vi.clearAllMocks());

describe('SABR transport ownership', () => {
  it('keeps interleaved decks independent when another deck is disposed', async () => {
    function deck(name: string) {
      let filter: ((type: number, request: object) => Promise<void>) | undefined;
      const networking = {
        registerRequestFilter: (fn: typeof filter) => { filter = fn; },
        unregisterRequestFilter: vi.fn(),
      };
      const adapter = new ShakaPlayerAdapter();
      const parse = vi.spyOn(adapter as unknown as { parseRequest: (...args: unknown[]) => unknown }, 'parseRequest')
        .mockReturnValue(name);
      adapter.initialize({ getNetworkingEngine: () => networking } as never, {} as never, {} as never);
      adapter.registerRequestInterceptor((async () => undefined) as never);
      return { adapter, parse, prepare: (request: object) => filter!(0, request) };
    }
    const first = deck('first');
    const second = deck('second');
    const firstRequest = { uris: ['https://example.test/a'] };
    const secondRequest = { uris: ['https://example.test/b'] };
    await first.prepare(firstRequest);
    await second.prepare(secondRequest);
    const route = mocks.registerScheme.mock.calls.at(-1)![1] as (...args: unknown[]) => unknown;
    expect(route('https://example.test/a', firstRequest)).toBe('first');
    expect(route('https://example.test/b', secondRequest)).toBe('second');
    second.adapter.dispose();
    expect(route('https://example.test/a', firstRequest)).toBe('first');
    expect(route('https://example.test/c', {})).toBe('fallback');
    expect(mocks.unregisterScheme).not.toHaveBeenCalled();
    first.adapter.dispose();
  });
});
