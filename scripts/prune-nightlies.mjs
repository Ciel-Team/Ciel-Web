import { readFileSync } from 'node:fs';
import { marker } from './release-metadata.mjs';

/** Only releases created by the nightly workflow are eligible for deletion. */
export function previousNightlies(releases) {
  const nightlies = releases.flat().flatMap((r) => {
    if (!r || r.draft || r.prerelease !== true || typeof r.tag_name !== 'string') return [];
    const meta = marker(r.body);
    if (meta?.channel !== 'nightly' || r.tag_name !== 'v' + meta.version + '-nightly.' + meta.run) return [];
    return [{ tag: r.tag_name, run: meta.run }];
  }).sort((a, b) => b.run - a.run);
  return nightlies.slice(1).map((r) => r.tag);
}
if (process.argv[1]?.endsWith('prune-nightlies.mjs')) {
  const tags = previousNightlies(JSON.parse(readFileSync(0, 'utf8')));
  if (tags.length) process.stdout.write(tags.join('\n') + '\n');
}
