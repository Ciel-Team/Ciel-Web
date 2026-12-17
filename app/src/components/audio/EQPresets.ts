import { EQ_FREQUENCIES } from '@/state/audioLab';

/** Gain in dB at 60 Hz, 250 Hz, 1 kHz, 4 kHz and 12 kHz. */
export const EQ_PRESETS = [
  { name: 'Flat', bands: [0, 0, 0, 0, 0] },
  { name: 'Bass Boost', bands: [6, 4, 0, 0, 1] },
  { name: 'Treble Boost', bands: [0, 0, 1, 4, 6] },
  { name: 'Vocal', bands: [-2, -1, 4, 3, 0] },
  { name: 'Rock', bands: [5, 2, -2, 3, 5] },
  { name: 'Electronic', bands: [6, 2, -1, 3, 5] },
  { name: 'Acoustic', bands: [3, 2, 1, 3, 2] },
  { name: 'Warm', bands: [3, 3, 1, -1, -2] },
  { name: 'Classical', bands: [3, 1, 0, 2, 3] },
] as const satisfies readonly { name: string; bands: readonly number[] }[];

export function matchingPreset(bands: readonly number[]): string | null {
  return EQ_PRESETS.find((preset) => bands.length === EQ_FREQUENCIES.length &&
    preset.bands.every((gain, index) => gain === bands[index]))?.name ?? null;
}
