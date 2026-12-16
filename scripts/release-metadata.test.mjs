import test from 'node:test';
import assert from 'node:assert/strict';
import { marker, nightlyVersion, stableVersion, stamp } from './release-metadata.mjs';
import { previousNightlies } from './prune-nightlies.mjs';

const base = { code: 1, channel: 'stable', version: '2.0.0', run: 0 };
test('nightlies advance from the stable release and reset their display patch after promotion', () => {
  assert.equal(nightlyVersion(base, 1).version, '2.0.1');
  assert.equal(nightlyVersion(base, 2).version, '2.0.2');
  const stable = stableVersion('v2.0.1', base, 2);
  assert.deepEqual(stable, { code: 3, channel: 'stable', version: '2.0.1', run: 2 });
  assert.deepEqual(nightlyVersion(stable, 3), {
    version: '2.0.2', tag: 'v2.0.2-nightly.3',
    meta: { code: 4, channel: 'nightly', version: '2.0.2', run: 3 },
  });
  assert.throws(() => nightlyVersion(stable, 2));
});
test('stamping preserves notes and replaces existing metadata', () => {
  const result = stamp(stamp('Changes', base), { ...base, code: 2 });
  assert.equal(marker(result).code, 2);
  assert.equal(result.match(/ciel-release/g).length, 1);
  assert.ok(result.startsWith('Changes'));
});
test('pruning only removes older marked prereleases', () => {
  const release = (n) => {
    const { tag, meta } = nightlyVersion(base, n);
    return { tag_name: tag, prerelease: true, draft: false, body: stamp('', meta) };
  };
  const stable = { tag_name: 'v2.0.0', prerelease: false, body: stamp('', base) };
  const unrelated = { tag_name: 'v3.0.0-beta.1', prerelease: true, body: '' };
  assert.deepEqual(previousNightlies([[release(1), stable], [release(3), release(2), unrelated]]), [
    'v2.0.2-nightly.2', 'v2.0.1-nightly.1',
  ]);
});
