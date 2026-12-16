/**
 * What an update check reads from GitHub, kept free of Electron so it can be
 * tested on its own: which release is newer than the running app, and which
 * of its installers this machine takes. updates.ts does the fetching,
 * downloading and installing.
 *
 * Releases come from the repository configured at build time.
 */

declare const __UPDATE_REPO__: string;
declare const __RELEASE_META__: unknown;
export const UPDATE_REPO = typeof __UPDATE_REPO__ === 'string' ? __UPDATE_REPO__ : '';
/** Only install authenticated GitHub release assets with a published digest. */
export function trustedAsset(asset: UpdateAsset | null, repo: string): boolean {
  if (!asset || !asset.sha256 || !/^[0-9a-f]{64}$/i.test(asset.sha256) || /[\\/]/.test(asset.name)) return false;
  try {
    const url = new URL(asset.url);
    return url.origin === 'https://github.com' && url.pathname.toLowerCase().startsWith('/' + repo.toLowerCase() + '/releases/download/');
  } catch {
    return false;
  }
}

export const LATEST_RELEASE_API = UPDATE_REPO ? 'https://api.github.com/repos/' + UPDATE_REPO + '/releases/latest' : '';
export const RELEASES_API = UPDATE_REPO ? 'https://api.github.com/repos/' + UPDATE_REPO + '/releases?per_page=100' : '';
export const RELEASES_PAGE = UPDATE_REPO ? 'https://github.com/' + UPDATE_REPO + '/releases/latest' : '';

/** The installer this machine takes from a release. */
export interface UpdateAsset {
  name: string;
  url: string;
  size: number | null;
  /** SHA-256 GitHub published for the file, without the `sha256:` prefix. */
  sha256: string | null;
}

/** How this copy of the app was installed, which decides the installer it takes. */
export type InstallKind = 'nsis' | 'dmg' | 'appimage' | 'deb';

export interface AvailableUpdate {
  /** The release's tag without its `v`, as GitHub shows it: `1.12`. */
  version: string;
  /** Distinguishes a stable promotion from a nightly with the same display version. */
  id?: string;
  releaseUrl: string;
  /** The release's Markdown body, shown as "What's new". */
  notes: string | null;
  /** Null when the release has no installer for this machine: the dialog sends the user to the release page. */
  asset: UpdateAsset | null;
}

export interface ReleaseMeta {
  code: number;
  channel: 'stable' | 'nightly';
  version: string;
  run: number;
}

function validMeta(value: unknown): ReleaseMeta | null {
  if (!value || typeof value !== 'object') return null;
  const m = value as Record<string, unknown>;
  if ((m.channel !== 'stable' && m.channel !== 'nightly') || typeof m.version !== 'string' ||
      !/^\d+\.\d+\.\d+$/.test(m.version) || !Number.isSafeInteger(m.code) || (m.code as number) < 1 ||
      !Number.isSafeInteger(m.run) || (m.run as number) < 0) return null;
  return m as unknown as ReleaseMeta;
}

export function buildReleaseMeta(version: string): ReleaseMeta {
  const embedded = typeof __RELEASE_META__ === 'undefined' ? null : validMeta(__RELEASE_META__);
  return embedded?.version === version ? embedded : { code: 1, channel: 'stable', version, run: 0 };
}

/** Release markers are accepted only when the tag and GitHub channel agree. */
export function releaseMeta(release: unknown): ReleaseMeta | null {
  if (!release || typeof release !== 'object') return null;
  const r = release as Record<string, unknown>;
  if (r.draft === true || typeof r.tag_name !== 'string' || typeof r.body !== 'string') return null;
  const match = /<!-- ciel-release (\{[^\n]*?\}) -->/.exec(r.body);
  if (!match) return null;
  let meta: ReleaseMeta | null;
  try { meta = validMeta(JSON.parse(match[1]!)); } catch { return null; }
  if (!meta) return null;
  if (meta.channel === 'nightly') {
    return r.prerelease === true && r.tag_name === `v${meta.version}-nightly.${meta.run}` ? meta : null;
  }
  const tag = r.tag_name.replace(/^v/, '');
  const normalized = /^\d+\.\d+$/.test(tag) ? tag + '.0' : tag;
  return r.prerelease !== true && normalized === meta.version ? meta : null;
}

/** Stable wins a tie with the last nightly it promotes. */
export function compareReleaseMeta(a: ReleaseMeta, b: ReleaseMeta): number {
  if (a.code !== b.code) return a.code - b.code;
  if (a.channel !== b.channel) return a.channel === 'stable' ? 1 : -1;
  if (a.channel === 'nightly') return a.run - b.run;
  return isNewer(a.version, b.version) ? 1 : isNewer(b.version, a.version) ? -1 : 0;
}

export function selectNightlyUpdate(
  releases: unknown[], current: ReleaseMeta, kind: InstallKind, arch: string,
): AvailableUpdate | null {
  const candidates = releases.flatMap((release) => {
    const meta = releaseMeta(release);
    if (!meta || compareReleaseMeta(meta, current) <= 0) return [];
    const r = release as Record<string, unknown>;
    if (typeof r.html_url !== 'string') return [];
    return [{ meta, release: r }];
  }).sort((a, b) => compareReleaseMeta(b.meta, a.meta));
  const best = candidates[0];
  if (!best) return null;
  const notes = typeof best.release.body === 'string'
    ? best.release.body.replace(/\n?<!-- ciel-release \{[^\n]*?\} -->/g, '').trim() || null : null;
  return { version: best.meta.version, id: `${best.meta.channel}:${best.meta.code}:${best.meta.run}`, releaseUrl: best.release.html_url as string, notes, asset: pickAsset(best.release.assets, kind, arch) };
}

interface ParsedVersion {
  parts: number[];
  preRelease: boolean;
}

function parseVersion(raw: string): ParsedVersion {
  const value = raw.trim().replace(/^v/i, '');
  const dash = value.indexOf('-');
  const base = dash >= 0 ? value.slice(0, dash) : value;
  return { parts: base.split('.').map((part) => Number.parseInt(part, 10) || 0), preRelease: dash >= 0 };
}

/**
 * Whether [latest] is newer than [current]: numeric and dot-separated, so
 * 1.10 outranks 1.9 and 1.11 equals 1.11.0, and, as on Android, a
 * `-beta` build counts as older than the release with the same numbers.
 */
export function isNewer(latest: string, current: string): boolean {
  const l = parseVersion(latest);
  const c = parseVersion(current);
  for (let i = 0; i < Math.max(l.parts.length, c.parts.length); i++) {
    const a = l.parts[i] ?? 0;
    const b = c.parts[i] ?? 0;
    if (a !== b) return a > b;
  }
  return c.preRelease && !l.preRelease;
}

/** The release asset names CI writes (electron-builder.yml's artifactName), per install kind and CPU. */
function assetPatterns(kind: InstallKind, arch: string): RegExp[] {
  switch (kind) {
    case 'nsis':
      // x64 only; Windows on Arm runs it emulated.
      return [/-win-x64\.exe$/i];
    case 'dmg':
      // Apple silicon takes its own build first, and runs the Intel one under Rosetta.
      return arch === 'arm64' ? [/-mac-arm64\.dmg$/i, /-mac-x64\.dmg$/i] : [/-mac-x64\.dmg$/i];
    case 'appimage':
      return arch === 'x64' ? [/-linux-x86_64\.AppImage$/i] : [];
    case 'deb':
      return arch === 'x64' ? [/-linux-amd64\.deb$/i] : [];
  }
}

/** This machine's installer among a release's assets, or null. */
export function pickAsset(assets: unknown, kind: InstallKind, arch: string): UpdateAsset | null {
  if (!Array.isArray(assets)) return null;
  const uploaded = assets.flatMap((raw): UpdateAsset[] => {
    if (!raw || typeof raw !== 'object') return [];
    const asset = raw as Record<string, unknown>;
    if (typeof asset.name !== 'string' || typeof asset.browser_download_url !== 'string') return [];
    if (asset.state !== undefined && asset.state !== 'uploaded') return [];
    const digest = typeof asset.digest === 'string' ? asset.digest.replace(/^sha256:/, '') : null;
    return [
      {
        name: asset.name,
        url: asset.browser_download_url,
        size: typeof asset.size === 'number' ? asset.size : null,
        sha256: digest && /^[0-9a-f]{64}$/i.test(digest) ? digest.toLowerCase() : null,
      },
    ];
  });
  for (const pattern of assetPatterns(kind, arch)) {
    const match = uploaded.find((asset) => pattern.test(asset.name));
    if (match) return match;
  }
  return null;
}

/**
 * The update [release] (GitHub's `releases/latest` answer) offers this app,
 * or null when it isn't newer than [currentVersion] or isn't a usable release.
 */
export function readRelease(release: unknown, currentVersion: string, kind: InstallKind, arch: string): AvailableUpdate | null {
  if (!release || typeof release !== 'object') return null;
  const r = release as Record<string, unknown>;
  if (r.draft === true || r.prerelease === true) return null;
  if (typeof r.tag_name !== 'string' || typeof r.html_url !== 'string') return null;
  const version = r.tag_name.trim().replace(/^v/i, '');
  if (!/^\d/.test(version) || !isNewer(version, currentVersion)) return null;
  return {
    version,
    releaseUrl: r.html_url,
    notes: typeof r.body === 'string' ? r.body.replace(/\n?<!-- ciel-release \{[^\n]*?\} -->/g, '').trim() || null : null,
    asset: pickAsset(r.assets, kind, arch),
  };
}
