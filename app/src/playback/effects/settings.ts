import { create } from 'zustand';

export interface AudioEffects {
  eq: number[];
  eqEnabled: boolean;
  spatial: boolean;
  spatialAmount: number;
  orbit: boolean;
  orbitDepth: number;
  orbitHz: number;
  reverb: boolean;
  reverbMix: number;
}

export const DEFAULT_EFFECTS: AudioEffects = {
  eq: Array<number>(7).fill(0), eqEnabled: false, spatial: false, spatialAmount: 0.5,
  orbit: false, orbitDepth: 0.8, orbitHz: 0.15, reverb: false, reverbMix: 0.25,
};

const clamp = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

export function normalizeEffects(value: Partial<AudioEffects>): AudioEffects {
  const bool = (key: 'spatial' | 'orbit' | 'reverb') => value[key] === true;
  return {
    eqEnabled: value.eqEnabled === true,
    eq: DEFAULT_EFFECTS.eq.map((_, i) => clamp(value.eq?.[i], -12, 12, 0)),
    spatial: bool('spatial'), spatialAmount: clamp(value.spatialAmount, 0, 1, 0.5),
    orbit: bool('orbit'), orbitDepth: clamp(value.orbitDepth, 0, 1, 0.8),
    orbitHz: clamp(value.orbitHz, 0.05, 0.5, 0.15),
    reverb: bool('reverb'), reverbMix: clamp(value.reverbMix, 0, 1, 0.25),
  };
}

export function effectsActive(s: AudioEffects): boolean {
  return s.spatial || s.orbit || s.reverb || (s.eqEnabled && s.eq.some((gain) => gain !== 0));
}

const KEY = 'ciel:audio-effects';
function read(): AudioEffects {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<AudioEffects>;
    return normalizeEffects(saved && typeof saved === 'object' ? saved : {});
  } catch {
    return { ...DEFAULT_EFFECTS, eq: [...DEFAULT_EFFECTS.eq] };
  }
}

export const useAudioEffects = create<AudioEffects & { update: (patch: Partial<AudioEffects>) => void; reset: () => void }>((set, get) => ({
  ...read(),
  update: (patch) => {
    const next = normalizeEffects({ ...get(), ...patch });
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* Storage may be unavailable. */ }
    set(next);
  },
  reset: () => get().update(DEFAULT_EFFECTS),
}));
