import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const desktop = fileURLToPath(new URL('..', import.meta.url));
const root = fileURLToPath(new URL('../..', import.meta.url));
const pkg = JSON.parse(readFileSync(join(desktop, 'package.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(pkg.version) || !Number.isSafeInteger(pkg.versionCode) || pkg.versionCode < 1) {
  throw new Error('A stable version and positive version code are required');
}

export function assetNames(version) {
  const prefix = `Ciel-${version}`;
  return {
    'win-x64': [`${prefix}-win-x64.exe`],
    'win-arm64': [`${prefix}-win-arm64.exe`],
    'mac-x64': [`${prefix}-mac-x64.dmg`],
    'mac-arm64': [`${prefix}-mac-arm64.dmg`],
    'linux-x64': [`${prefix}-linux-x86_64.AppImage`, `${prefix}-linux-amd64.deb`],
    'linux-arm64': [`${prefix}-linux-aarch64.AppImage`, `${prefix}-linux-arm64.deb`],
  };
}

export function stageAssets(source, destination, names) {
  const files = readdirSync(source, { withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => entry.name);
  mkdirSync(destination, { recursive: true });
  for (const name of names) {
    const extension = name.slice(name.lastIndexOf('.')).toLowerCase();
    const candidates = files.filter((file) => file.toLowerCase().endsWith(extension) && !file.includes('uninstaller'));
    const matches = candidates.includes(name) ? [name] : candidates;
    if (matches.length !== 1) throw new Error(`Expected one ${extension} installer, found ${matches.length}`);
    copyFileSync(join(source, matches[0]), join(destination, name));
  }
}

export function writeChecksums(directory, names) {
  const lines = names.map((name) => {
    const hash = createHash('sha256').update(readFileSync(join(directory, name))).digest('hex');
    return `${hash}  ${name}`;
  });
  writeFileSync(join(directory, 'SHA256SUMS'), lines.join('\n') + '\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const names = assetNames(pkg.version);
  const destination = join(root, 'release-assets');
  if (process.argv[2] === 'stage') {
    const key = `${process.argv[3]}-${process.argv[4]}`;
    if (!names[key]) throw new Error(`Unknown release target: ${key}`);
    stageAssets(join(desktop, 'release'), destination, names[key]);
  } else if (process.argv[2] === 'checksums') {
    writeChecksums(destination, Object.values(names).flat());
  } else {
    throw new Error('Use stage <win|mac|linux> <x64|arm64> or checksums');
  }
}
