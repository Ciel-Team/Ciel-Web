import { afterEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ search: vi.fn(), sources: [{ id: 'one', label: 'Hi-Res' }] }));
vi.mock('./store', () => ({
  ensureAddonsLoaded: async () => {}, activeAddons: () => mocks.sources,
  clientFor: () => ({ search: mocks.search }), addonName: () => 'Hi-Res',
}));
import { searchAddons } from './resolve';

afterEach(() => {
  mocks.search.mockReset();
  mocks.sources.splice(1);
});

it('reports a source failure when every addon search fails', async () => {
  mocks.search.mockRejectedValue(new Error('Connect an authorized Ciel phone'));
  await expect(searchAddons('music')).rejects.toThrow('Connect an authorized Ciel phone');
});

it('returns successful empty searches as an empty result', async () => {
  mocks.search.mockResolvedValue([]);
  await expect(searchAddons('music')).resolves.toEqual([]);
});

it('keeps results from working addons when another addon fails', async () => {
  mocks.sources.push({ id: 'two', label: 'Other' });
  mocks.search.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([{ id: 'track', title: 'Song' }]);
  await expect(searchAddons('music')).resolves.toMatchObject([{ row: { id: 'track', title: 'Song' } }]);
});

it('does not claim there are no results when one addon could not be searched', async () => {
  mocks.sources.push({ id: 'two', label: 'Other' });
  mocks.search.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('offline'));
  await expect(searchAddons('music')).rejects.toThrow('offline');
});
