import { create } from 'zustand';

/** Optional activity for this session. Automatic uses the current listening context. */
export const MOOD_ACTIVITIES = [
  'Automatic', 'Working', 'Studying', 'Working out', 'Commuting', 'Cooking',
  'Gaming', 'Walking', 'Relaxing', 'Sleeping', 'With friends',
] as const;
export type MoodActivity = (typeof MOOD_ACTIVITIES)[number];

export const useMoodActivity = create<{ activity: MoodActivity; setActivity: (activity: MoodActivity) => void }>(
  (set) => ({ activity: 'Automatic', setActivity: (activity) => set({ activity }) }),
);
