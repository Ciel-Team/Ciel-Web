import { readFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function parseVersion(value) {
  const match = /^v?(\d+)\.(\d+)(?:\.(\d+))?$/.exec(String(value).trim());
  if (!match) throw new Error('Expected a stable version: ' + value);
  const parts = match.slice(1).map((v) => Number(v ?? 0));
  if (!parts.every(Number.isSafeInteger)) throw new Error('Invalid version');
  return parts;
}
export function marker(body) {
  const match = /<!-- ciel-release (\{[^\n]*?\}) -->/.exec(body ?? '');
  if (!match) return null;
  try {
    const m = JSON.parse(match[1]);
    parseVersion(m.version);
    return ['stable', 'nightly'].includes(m.channel) && Number.isSafeInteger(m.code) && m.code > 0 &&
      Number.isSafeInteger(m.run) && m.run >= 0 ? m : null;
  } catch { return null; }
}
export function nightlyVersion(base, run) {
  const [major, minor, patch] = parseVersion(base.version);
  if (!Number.isSafeInteger(run) || run <= base.run) throw new Error('Nightly run must follow the stable run');
  const delta = run - base.run;
  const version = [major, minor, patch + delta].join('.');
  const meta = { code: base.code + delta, channel: 'nightly', version, run };
  return { version, tag: 'v' + version + '-nightly.' + run, meta };
}
export function stableVersion(tag, previous, lastNightlyRun) {
  const version = parseVersion(tag).join('.');
  if (!previous) return { code: 1, channel: 'stable', version, run: 0 };
  const run = Math.max(previous.run, lastNightlyRun);
  return { code: previous.code + Math.max(1, run - previous.run), channel: 'stable', version, run };
}
export function stamp(body, meta) {
  const clean = (body ?? '').replace(/\n?<!-- ciel-release \{[^\n]*?\} -->/g, '').trimEnd();
  return clean + '\n\n<!-- ciel-release ' + JSON.stringify(meta) + ' -->\n';
}

async function api(path, allowMissing = false) {
  const response = await fetch('https://api.github.com/repos/' + process.env.GITHUB_REPOSITORY + '/' + path, {
    headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + process.env.GH_TOKEN, 'X-GitHub-Api-Version': '2022-11-28' },
  });
  if (allowMissing && response.status === 404) return null;
  if (!response.ok) throw new Error('GitHub API ' + path + ': ' + response.status);
  return response.json();
}
function stableMeta(release) {
  if (!release) return null;
  const version = parseVersion(release.tag_name).join('.');
  const existing = marker(release.body);
  return existing?.channel === 'stable' && existing.version === version ? existing : { code: 1, channel: 'stable', version, run: 0 };
}
async function main() {
  const [mode, tag] = process.argv.slice(2);
  const run = Number(process.env.GITHUB_RUN_NUMBER);
  if (mode === 'nightly') {
    const latest = await api('releases/latest', true);
    const base = stableMeta(latest) ?? { code: 1, channel: 'stable', version: readPackageVersion(), run: 0 };
    const result = nightlyVersion(base, run);
    const lines = 'version=' + result.version + '\ntag=' + result.tag + '\nbase=' + JSON.stringify(base) + '\nmeta=' + JSON.stringify(result.meta) + '\n';
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, lines);
    else process.stdout.write(lines);
  } else if (mode === 'stable') {
    const current = await api('releases/tags/' + encodeURIComponent(tag));
    const existing = marker(current.body);
    if (existing?.channel === 'stable' && existing.version === parseVersion(tag).join('.')) {
      process.stdout.write(JSON.stringify(existing)); return;
    }
    const releases = await api('releases?per_page=100');
    const previous = releases.filter((r) => !r.draft && !r.prerelease && r.tag_name !== tag)
      .flatMap((r) => { try { return [stableMeta(r)]; } catch { return []; } })
      .filter((m) => compare(m.version, parseVersion(tag).join('.')) < 0)
      .sort((a,b) => compare(b.version, a.version))[0] ?? null;
    const nightly = releases.flatMap((r) => {
      const m = marker(r.body);
      return r.prerelease && !r.draft && m?.channel === 'nightly' ? [m.run] : [];
    });
    const bootstrap = { code: 1, channel: 'stable', version: readPackageVersion(), run: 0 };
    const lastNightly = Math.max(0, ...nightly);
    const base = previous ?? (compare(parseVersion(tag).join('.'), bootstrap.version) > 0 || lastNightly > 0 ? bootstrap : null);
    const meta = stableVersion(tag, base, lastNightly);
    process.stdout.write(JSON.stringify(meta));
  } else if (mode === 'verify-nightly') {
    const latest = await api('releases/latest', true);
    const base = stableMeta(latest) ?? { code: 1, channel: 'stable', version: readPackageVersion(), run: 0 };
    const expected = JSON.parse(tag);
    if (base.version !== expected.version || base.code !== expected.code || base.run !== expected.run)
      throw new Error('Stable release changed during this build; a new nightly will use ' + base.version);
  } else if (mode === 'stamp') {
    const meta = JSON.parse(process.env.CIEL_RELEASE_META);
    process.stdout.write(stamp(readFileSync(tag, 'utf8'), meta));
  } else throw new Error('Expected nightly, stable or stamp');
}
function compare(a,b) {
  const aa = parseVersion(a), bb = parseVersion(b);
  for (let i=0;i<3;i++) if (aa[i] !== bb[i]) return aa[i]-bb[i];
  return 0;
}
function readPackageVersion() {
  return JSON.parse(readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8')).version;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
