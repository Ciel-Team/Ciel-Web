import { create } from 'zustand';

const WELCOME_KEY = 'app.ciel.haze:welcome-complete:v1';
const BLUR_KEY = 'app.ciel.haze:reduce-blur:v1';
const TOP_PICKS_KEY = 'app.ciel.haze:hide-top-picks:v1';
const MOODS_KEY = 'app.ciel.haze:hide-moods:v1';

function read(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

function write(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* Storage may be unavailable. */ }
}

const applyBlur = (reduce: boolean) => document.documentElement.toggleAttribute('data-reduce-blur', reduce);

export const useCielAppearance = create<{
  welcomeComplete: boolean;
  /** Reduce blur: plain panels instead of frosted glass, as the phone's switch. */
  reduceBlur: boolean;
  hideTopPicks: boolean;
  hideMoods: boolean;
  completeWelcome: () => void;
  setReduceBlur: (reduce: boolean) => void;
  setHideTopPicks: (hide: boolean) => void;
  setHideMoods: (hide: boolean) => void;
}>((set) => {
  const reduceBlur = read(BLUR_KEY) === 'on';
  applyBlur(reduceBlur);
  return {
    welcomeComplete: read(WELCOME_KEY) === 'yes',
    reduceBlur,
    hideTopPicks: read(TOP_PICKS_KEY) === 'on',
    hideMoods: read(MOODS_KEY) === 'on',
    completeWelcome: () => {
      write(WELCOME_KEY, 'yes');
      set({ welcomeComplete: true });
    },
    setReduceBlur: (reduce) => {
      write(BLUR_KEY, reduce ? 'on' : 'off');
      applyBlur(reduce);
      set({ reduceBlur: reduce });
    },
    setHideTopPicks: (hide) => {
      write(TOP_PICKS_KEY, hide ? 'on' : 'off');
      set({ hideTopPicks: hide });
    },
    setHideMoods: (hide) => {
      write(MOODS_KEY, hide ? 'on' : 'off');
      set({ hideMoods: hide });
    },
  };
});
