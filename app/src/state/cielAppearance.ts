import { create } from 'zustand';

const BACKGROUND_KEY = 'app.ciel.haze:live-background:v1';
const WELCOME_KEY = 'app.ciel.haze:welcome-complete:v1';

function read(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

function write(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* Storage may be unavailable. */ }
}

export const useCielAppearance = create<{
  liveBackground: boolean;
  welcomeComplete: boolean;
  setLiveBackground: (enabled: boolean) => void;
  completeWelcome: () => void;
}>((set) => ({
  liveBackground: read(BACKGROUND_KEY) !== 'off',
  welcomeComplete: read(WELCOME_KEY) === 'yes',
  setLiveBackground: (enabled) => {
    write(BACKGROUND_KEY, enabled ? 'on' : 'off');
    set({ liveBackground: enabled });
  },
  completeWelcome: () => {
    write(WELCOME_KEY, 'yes');
    set({ welcomeComplete: true });
  },
}));
