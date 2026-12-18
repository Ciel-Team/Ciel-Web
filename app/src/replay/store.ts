import { openDB, type DBSchema } from 'idb';
import { create } from 'zustand';
import type { ReplaySession } from './model';

interface ReplayDB extends DBSchema {
  sessions: { key: string; value: ReplaySession };
}

let db: ReturnType<typeof openDB<ReplayDB>> | undefined;
const database = () => db ??= openDB<ReplayDB>('ciel-replay', 1, {
  upgrade(database) { database.createObjectStore('sessions', { keyPath: 'id' }); },
});
let writes: Promise<unknown> = Promise.resolve();
function enqueue(task: () => Promise<unknown>) {
  writes = writes.then(task).catch(() => {
    useReplay.setState({ error: 'Listening activity could not be saved on this device.' });
  });
  return writes;
}

export const useReplay = create<{
  sessions: ReplaySession[];
  loaded: boolean;
  error: string | null;
  generation: number;
}>()(() => ({ sessions: [], loaded: false, error: null, generation: 0 }));

let loading: Promise<void> | undefined;
export function loadReplay(): Promise<void> {
  return loading ??= database().then((db) => db.getAll('sessions')).then((stored) => {
    useReplay.setState((state) => {
      const merged = new Map(stored.map((s) => [s.id, s]));
      for (const session of state.sessions) merged.set(session.id, session);
      return { sessions: [...merged.values()], loaded: true };
    });
  }).catch(() => {
    useReplay.setState({ loaded: true, error: 'Listening activity is unavailable on this device.' });
  });
}

export function saveReplaySession(session: ReplaySession): void {
  const copy = { ...session };
  useReplay.setState((state) => {
    const index = state.sessions.findIndex((s) => s.id === copy.id);
    const sessions = [...state.sessions];
    if (index < 0) sessions.push(copy); else sessions[index] = copy;
    return { sessions };
  });
  void enqueue(async () => (await database()).put('sessions', copy));
}

export async function clearReplay(): Promise<void> {
  await loadReplay();
  useReplay.setState((s) => ({ sessions: [], generation: s.generation + 1, error: null }));
  await enqueue(async () => (await database()).clear('sessions'));
}
