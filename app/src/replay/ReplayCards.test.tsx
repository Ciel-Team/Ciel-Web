// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { ReplayCards } from './ReplayCards';
import { listeningSince, summarizeReplay, type ReplaySession } from './model';
import { useReplay } from './store';

vi.mock('@/party/listenTogether', () => ({ partySettings: () => ({ nickname: 'Listener' }) }));
vi.mock('./ReplayStory', () => ({ ReplayStory: ({ start }: { start: string }) => <div role="dialog">{start}</div> }));

const session: ReplaySession = {
  id: 'one', videoId: 'song', title: 'Song', artist: 'Artist', album: 'Album', albumId: 'album',
  artwork: 'https://example.test/art', durationSec: 180, startedAt: new Date(2025, 2, 10).getTime(),
  listenedMs: 120_000, counted: true,
};

it('renders Android-style credit cards and opens the selected story', async () => {
  useReplay.setState({ sessions: [session] });
  const summary = summarizeReplay([session], 'all');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<ReplayCards summary={summary} />));
  try {
    const cards = [...host.querySelectorAll('button')];
    expect(cards).toHaveLength(4);
    expect(cards[0]!.textContent).toContain('How you listened');
    expect(cards[0]!.textContent).toContain('Minutes of music');
    expect(cards[0]!.textContent).toContain('1 play · All time');
    expect(cards[0]!.textContent).toContain('03/25');
    expect(cards[0]!.querySelector('div[aria-hidden=true]')).not.toBeNull();
    expect(cards[0]!.querySelector('img')).toBeNull();
    await act(async () => cards[2]!.click());
    expect(host.querySelector('[role=dialog]')?.textContent).toBe('artists');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    useReplay.setState({ sessions: [] });
  }
});

it('uses the first listening month and delegates navigation when supplied', async () => {
  expect(listeningSince([])).toBeNull();
  expect(listeningSince([session, { ...session, startedAt: new Date(2024, 10, 1).getTime() }])).toBe('11/24');
  const open = vi.fn();
  const host = document.createElement('div');
  const root = createRoot(host);
  await act(async () => root.render(<ReplayCards summary={summarizeReplay([session], 'all')} onOpenStory={open} />));
  try {
    await act(async () => host.querySelectorAll('button')[3]!.click());
    expect(open).toHaveBeenCalledWith('albums');
    expect(host.querySelector('[role=dialog]')).toBeNull();
  } finally { await act(async () => root.unmount()); }
});
