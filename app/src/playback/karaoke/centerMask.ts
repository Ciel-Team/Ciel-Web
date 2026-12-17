import { BINS, FFT, fft, HOP } from './dsp';

export const VOCAL_SR = 44100;
export const VOCAL_FRAMES = 960;

const window = Float32Array.from({ length: FFT }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / FFT));

/** Estimate centered, voice-range energy from stereo differences. Centered instruments can also be reduced. */
export function vocalMask(left: Float32Array, right: Float32Array): { values: Uint8Array; frames: number } | null {
  if (!left.length || left.length !== right.length) return null;
  const frames = Math.min(VOCAL_FRAMES, Math.floor(left.length / HOP) + 1);
  const values = new Uint8Array(2 * BINS * frames);
  const midR = new Float32Array(FFT), midI = new Float32Array(FFT);
  const sideR = new Float32Array(FFT), sideI = new Float32Array(FFT);
  for (let frame = 0; frame < frames; frame++) {
    for (let i = 0; i < FFT; i++) {
      const at = frame * HOP + i - FFT / 2;
      const l = left[at] ?? 0, r = right[at] ?? 0;
      midR[i] = (l + r) * 0.5 * window[i]!;
      sideR[i] = (l - r) * 0.5 * window[i]!;
    }
    midI.fill(0);
    sideI.fill(0);
    fft(midR, midI, false);
    fft(sideR, sideI, false);
    for (let bin = 1; bin < BINS; bin++) {
      const hz = bin * VOCAL_SR / FFT;
      const band = Math.max(0, Math.min(1, (hz - 100) / 150, (6000 - hz) / 1500));
      const mid = Math.hypot(midR[bin]!, midI[bin]!);
      const side = Math.hypot(sideR[bin]!, sideI[bin]!);
      const strength = mid > 1e-6 ? Math.max(0, 1 - side / mid) * band : 0;
      const value = Math.round(255 * strength);
      values[bin * frames + frame] = value;
      values[(BINS + bin) * frames + frame] = value;
    }
  }
  return { values, frames };
}
