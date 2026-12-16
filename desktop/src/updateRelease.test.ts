import { describe, expect, it } from 'vitest';
import { trustedAsset, LATEST_RELEASE_API, isNewer, pickAsset, readRelease, releaseMeta, selectNightlyUpdate, type ReleaseMeta } from './updateRelease';

const asset = (name: string, extra: Record<string, unknown> = {}) => ({
  name,
  browser_download_url: `https://example.com/ciel-haze/releases/download/v1.12/${name}`,
  state: 'uploaded',
  size: 100,
  digest: `sha256:${'a'.repeat(64)}`,
  ...extra,
});

const ASSETS = [
  asset('Ciel-1.12.0-win-x64.exe'),
  asset('Ciel-1.12.0-mac-arm64.dmg'),
  asset('Ciel-1.12.0-mac-x64.dmg'),
  asset('Ciel-1.12.0-linux-x86_64.AppImage'),
  asset('Ciel-1.12.0-linux-amd64.deb'),
  asset('SHA256SUMS'),
];

const release = (extra: Record<string, unknown> = {}) => ({
  tag_name: 'v1.12',
  html_url: 'https://example.com/ciel-haze/releases/tag/v1.12',
  body: '## What’s new\n- Updates',
  draft: false,
  prerelease: false,
  assets: ASSETS,
  ...extra,
});

describe('updateRelease', () => {
  it('reads releases from the Ciel-PC repository only', () => {
    expect(LATEST_RELEASE_API).toBe('');
  });

  it('compares versions numerically, padding missing parts', () => {
    expect(isNewer('1.12', '1.11.0')).toBe(true);
    expect(isNewer('1.10', '1.9.0')).toBe(true);
    expect(isNewer('1.11', '1.11.0')).toBe(false);
    expect(isNewer('v1.11.1', '1.11.0')).toBe(true);
    expect(isNewer('1.10', '1.11.0')).toBe(false);
  });

  it('treats a beta as older than the release with the same numbers', () => {
    expect(isNewer('1.12', '1.12.0-beta1')).toBe(true);
    expect(isNewer('1.12-beta2', '1.12.0')).toBe(false);
  });

  it("picks this machine's installer", () => {
    expect(pickAsset(ASSETS, 'nsis', 'x64')?.name).toBe('Ciel-1.12.0-win-x64.exe');
    expect(pickAsset(ASSETS, 'nsis', 'arm64')?.name).toBe('Ciel-1.12.0-win-x64.exe');
    expect(pickAsset(ASSETS, 'dmg', 'arm64')?.name).toBe('Ciel-1.12.0-mac-arm64.dmg');
    expect(pickAsset(ASSETS, 'dmg', 'x64')?.name).toBe('Ciel-1.12.0-mac-x64.dmg');
    expect(pickAsset(ASSETS, 'appimage', 'x64')?.name).toBe('Ciel-1.12.0-linux-x86_64.AppImage');
    expect(pickAsset(ASSETS, 'deb', 'x64')?.name).toBe('Ciel-1.12.0-linux-amd64.deb');
    expect(pickAsset(ASSETS, 'deb', 'arm64')).toBeNull();
  });

  it('lets Apple silicon fall back to the Intel build, but not the other way', () => {
    const intelOnly = ASSETS.filter((a) => !a.name.includes('arm64'));
    expect(pickAsset(intelOnly, 'dmg', 'arm64')?.name).toBe('Ciel-1.12.0-mac-x64.dmg');
    const armOnly = ASSETS.filter((a) => !a.name.includes('mac-x64'));
    expect(pickAsset(armOnly, 'dmg', 'x64')).toBeNull();
  });

  it('keeps the published digest and size, and skips assets still uploading', () => {
    expect(pickAsset(ASSETS, 'nsis', 'x64')).toMatchObject({ size: 100, sha256: 'a'.repeat(64) });
    expect(pickAsset([asset('Ciel-1.12.0-win-x64.exe', { digest: 'nonsense' })], 'nsis', 'x64')?.sha256).toBeNull();
    expect(pickAsset([asset('Ciel-1.12.0-win-x64.exe', { state: 'starter' })], 'nsis', 'x64')).toBeNull();
  });

  it('offers a newer release with its notes and installer', () => {
    expect(readRelease(release(), '1.11.0', 'nsis', 'x64')).toEqual({
      version: '1.12',
      releaseUrl: 'https://example.com/ciel-haze/releases/tag/v1.12',
      notes: '## What’s new\n- Updates',
      asset: expect.objectContaining({ name: 'Ciel-1.12.0-win-x64.exe' }),
    });
  });

  it('offers nothing for the same or an older version, a draft, a prerelease or a bad answer', () => {
    expect(readRelease(release(), '1.12.0', 'nsis', 'x64')).toBeNull();
    expect(readRelease(release({ tag_name: 'v1.10' }), '1.11.0', 'nsis', 'x64')).toBeNull();
    expect(readRelease(release({ draft: true }), '1.11.0', 'nsis', 'x64')).toBeNull();
    expect(readRelease(release({ prerelease: true }), '1.11.0', 'nsis', 'x64')).toBeNull();
    expect(readRelease(release({ tag_name: 'nightly' }), '1.11.0', 'nsis', 'x64')).toBeNull();
    expect(readRelease({ message: 'Not Found' }, '1.11.0', 'nsis', 'x64')).toBeNull();
    expect(readRelease(null, '1.11.0', 'nsis', 'x64')).toBeNull();
  });

  it('still offers a release without an installer for this machine, for its release page', () => {
    const update = readRelease(release({ assets: [] }), '1.11.0', 'nsis', 'x64');
    expect(update?.asset).toBeNull();
    expect(update?.releaseUrl).toContain('example.com/ciel-haze');
  });
});

describe('trusted update assets', () => {
  const asset = { name: 'Ciel-win-x64.exe', url: 'https://github.com/diimhaze/Ciel-Desktop/releases/download/v3/Ciel-win-x64.exe', size: 12, sha256: 'a'.repeat(64) };
  it('requires a digest and the configured GitHub release origin', () => {
    expect(trustedAsset(asset, 'diimhaze/Ciel-Desktop')).toBe(true);
    expect(trustedAsset({ ...asset, sha256: null }, 'diimhaze/Ciel-Desktop')).toBe(false);
    expect(trustedAsset({ ...asset, url: 'https://evil.example/file.exe' }, 'diimhaze/Ciel-Desktop')).toBe(false);
    expect(trustedAsset({ ...asset, name: '../file.exe' }, 'diimhaze/Ciel-Desktop')).toBe(false);
  });
});

describe('nightly updates', () => {
  const nightly: ReleaseMeta = { code: 3, channel: 'nightly', version: '2.0.2', run: 2 };
  const marked = (meta: ReleaseMeta, extra: Record<string, unknown> = {}) => ({
    tag_name: meta.channel === 'nightly' ? `v${meta.version}-nightly.${meta.run}` : `v${meta.version}`,
    prerelease: meta.channel === 'nightly', draft: false, html_url: 'https://github.com/example/releases',
    body: `Changes\n\n<!-- ciel-release ${JSON.stringify(meta)} -->`, assets: ASSETS, ...extra,
  });
  it('promotes a stable release even when its display version is lower than the installed nightly', () => {
    const stable: ReleaseMeta = { code: 3, channel: 'stable', version: '2.0.1', run: 2 };
    expect(selectNightlyUpdate([marked(nightly), marked(stable)], nightly, 'nsis', 'x64'))
      .toMatchObject({ version: '2.0.1', notes: 'Changes' });
  });
  it('selects the next nightly after promotion and never offers older builds', () => {
    const stable: ReleaseMeta = { code: 3, channel: 'stable', version: '2.0.1', run: 2 };
    const next: ReleaseMeta = { code: 4, channel: 'nightly', version: '2.0.2', run: 3 };
    expect(selectNightlyUpdate([marked(stable), marked(next)], stable, 'nsis', 'x64')?.version).toBe('2.0.2');
    expect(selectNightlyUpdate([marked(nightly), marked(stable)], next, 'nsis', 'x64')).toBeNull();
  });
  it('rejects mismatched tags, unmarked prereleases, and drafts', () => {
    expect(releaseMeta(marked(nightly, { tag_name: 'v9.0.0-nightly.2' }))).toBeNull();
    expect(releaseMeta(marked(nightly, { draft: true }))).toBeNull();
    expect(releaseMeta(marked(nightly, { body: 'unmarked' }))).toBeNull();
  });
});
