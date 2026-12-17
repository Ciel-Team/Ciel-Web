import { describe, expect, it } from 'vitest';
import { createRequestRouter } from './requestRouter';

describe('shared streaming request router', () => {
  it('routes interleaved requests to their own deck and leaves other requests on the fallback', () => {
    type Request = object;
    type Args = [string, Request];
    const router = createRequestRouter<Request, Args, string>((uri) => `http:${uri}`, (_uri, request) => request);
    const first = {}, second = {}, direct = {};
    router.bind(first, (uri) => `first:${uri}`);
    router.bind(second, (uri) => `second:${uri}`);
    expect(router.route('a', first)).toBe('first:a');
    expect(router.route('b', second)).toBe('second:b');
    expect(router.route('c', first)).toBe('first:c');
    expect(router.route('d', direct)).toBe('http:d');
  });
});
