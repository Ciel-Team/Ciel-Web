import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { linkLanding } from './ciel-links.js';
import worker from './worker.js';

test('Discord links fall back to installation after trying Ciel', async () => {
  const html = await (await linkLanding(new URL('https://ciel.party/watch?v=abcdefghijk&ciel_install=1'), 'intent://example')).text();
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  let launch, destination, timer;
  runInNewContext(script, {
    document: { hidden: false, addEventListener() {}, getElementById() { return { addEventListener() {} }; } },
    window: { addEventListener() {} }, navigator: { userAgent: 'Windows' },
    location: { set href(value) { launch = value; }, replace(value) { destination = value; } },
    setTimeout(fn) { timer = fn; return 1; }, clearTimeout() {},
  });
  await timer();
  assert.match(launch, /^ciel:\/\/open\?url=/);
  assert.equal(destination, 'https://ciel.party/releases/');
});

test('Android intent fallback and desktop downloads use the correct destinations', async () => {
  const env = { ASSETS: { fetch: () => new Response('asset') } };
  const fallback = await worker.fetch(new Request('https://ciel.party/search?q=Song&ciel_install=1&ciel_fallback=web'), env, {});
  assert.equal(fallback.headers.get('location'), 'https://ciel.party/releases/');
  const desktop = await worker.fetch(new Request('https://ciel.party/download'), env, {});
  assert.equal(desktop.headers.get('location'), 'https://github.com/diimhaze/Ciel-Desktop/releases/latest');
  const android = await worker.fetch(new Request('https://ciel.party/download', { headers: { 'user-agent': 'Android' } }), env, {});
  assert.equal(android.headers.get('location'), 'https://github.com/diimhaze/Ciel/releases/latest');
});
