import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assetNames, stageAssets, writeChecksums } from './release-assets.mjs';

test('stages canonical installers and checksums, rejecting missing or ambiguous files', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ciel-release-'));
  try {
    const source = join(directory, 'source');
    const target = join(directory, 'target');
    mkdirSync(source);
    const names = assetNames('2.0.1')['linux-arm64'];
    writeFileSync(join(source, 'build.AppImage'), 'abc');
    assert.throws(() => stageAssets(source, target, names), /Expected one .deb/);
    writeFileSync(join(source, 'build.deb'), 'def');
    stageAssets(source, target, names);
    writeChecksums(target, names);
    assert.match(readFileSync(join(target, 'SHA256SUMS'), 'utf8'), /ba7816bf8f01cfea.*Ciel-2\.0\.1-linux-aarch64\.AppImage/);
    writeFileSync(join(source, 'other.deb'), 'other');
    assert.throws(() => stageAssets(source, target, names), /Expected one .deb/);
    assert.equal(Object.values(assetNames('2.0.1')).flat().length, 8);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
