/** @vitest-environment happy-dom */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';

vi.mock('@/data/music/queries', () => ({
  useSuggestions: () => ({ data: { queries: [{ text: 'YouTube suggestion', typed: 'YouTube', rest: ' suggestion' }], items: [] } }),
}));
vi.mock('./play', () => ({ playTrack: vi.fn(), toTrack: vi.fn() }));
vi.mock('./TrackMenu', () => ({ TrackMenu: () => null }));
import { SearchField } from './SearchField';

it('submits the typed addon query without selecting a YouTube suggestion', () => {
  const previous = (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT;
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const search = vi.fn();
  try {
    act(() => root.render(<MemoryRouter><SearchField initial="Yellow" onSearch={search} scope="addons" /></MemoryRouter>));
    const input = host.querySelector('input')!;
    act(() => input.focus());
    act(() => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })));
    act(() => host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(search).toHaveBeenCalledWith('Yellow');
  } finally {
    act(() => root.unmount());
    host.remove();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = previous;
  }
});
