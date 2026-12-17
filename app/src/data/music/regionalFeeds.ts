import type { Shelf } from './types';
import type { Paged } from './api';

/** Limit simultaneous regional requests and retain successful regions if one fails. */
export async function collectRegions<T>(jobs: readonly (() => Promise<T>)[]): Promise<T[]> {
  const results: (T | undefined)[] = new Array(jobs.length);
  let cursor = 0;
  let failure: unknown;
  await Promise.all(Array.from({ length: Math.min(3, jobs.length) }, async () => {
    while (cursor < jobs.length) {
      const index = cursor++;
      try { results[index] = await jobs[index]!(); }
      catch (error) { failure = error; }
    }
  }));
  const successful = results.filter((result): result is T => result !== undefined);
  if (!successful.length && failure) throw failure;
  return successful;
}

/** Interleave regions, merging matching shelves and removing duplicate items. */
export function mergeRegionalShelves(regions: readonly Shelf[][]): Shelf[] {
  const shelves: Shelf[] = [];
  const byTitle = new Map<string, Shelf>();
  for (let index = 0; regions.some((region) => index < region.length); index++) {
    for (const region of regions) {
      const shelf = region[index];
      if (!shelf) continue;
      const key = shelf.layout + ':' + shelf.title.trim().toLowerCase();
      const existing = byTitle.get(key);
      if (!existing) {
        const copy = { ...shelf, items: [...shelf.items] };
        shelves.push(copy);
        byTitle.set(key, copy);
      } else {
        const seen = new Set(existing.items.map((item) => item.kind + ':' + item.id));
        for (const item of shelf.items) {
          const id = item.kind + ':' + item.id;
          if (!seen.has(id)) { existing.items.push(item); seen.add(id); }
        }
      }
    }
  }
  return shelves;
}

export function mergeRegionalPages(pages: readonly Paged<Shelf[]>[]): Paged<Shelf[]> {
  const continuations = pages.flatMap((page) => page.next ? [page.next] : []);
  return {
    data: mergeRegionalShelves(pages.map((page) => page.data)),
    next: continuations.length
      ? async () => mergeRegionalPages(await collectRegions(continuations))
      : null,
  };
}
