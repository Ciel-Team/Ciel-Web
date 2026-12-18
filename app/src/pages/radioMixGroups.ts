import type { MusicItem } from '@/data/music/types';

const SIGNATURES = ['my supermix', 'discover mix', 'new release mix', 'replay mix', 'archive mix', 'liked music'];

/** Organize the mixed-for-you feed the way Ciel's Android Radio screen does. */
export function groupRadioMixes(items: MusicItem[]) {
  const stations: Array<{ rank: number; item: MusicItem }> = [];
  const yours: MusicItem[] = [];
  const moods = new Map<string, { title: string; items: Array<{ rank: number; item: MusicItem }> }>();
  const seen = new Set<string>();
  for (const item of items) {
    if (item.kind !== 'playlist' || seen.has(item.id)) continue;
    seen.add(item.id);
    const title = item.title.trim();
    const rank = SIGNATURES.indexOf(title.toLowerCase());
    if (rank >= 0) { stations.push({ rank, item }); continue; }
    const mood = title.match(/^(.+?)\s+supermix$/i);
    const numbered = title.match(/^(.+?)\s+mix\s*(\d+)$/i);
    const name = mood?.[1] ?? (numbered && numbered[1]?.toLowerCase() !== 'my' ? numbered[1] : undefined);
    if (name) {
      const key = name.toLowerCase();
      const group = moods.get(key) ?? { title: name, items: [] };
      group.items.push({ rank: mood ? 0 : Number(numbered?.[2]), item });
      moods.set(key, group);
    } else yours.push(item);
  }
  return {
    stations: stations.sort((a, b) => a.rank - b.rank).map(x => x.item),
    yours,
    moods: [...moods.values()].map(g => ({ title: g.title, items: g.items.sort((a, b) => a.rank - b.rank).map(x => x.item) })),
  };
}
