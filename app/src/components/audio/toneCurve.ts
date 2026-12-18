/** The Android tone bar uses opposing shelves and a midrange bell. */
export type ToneHandle = 'low' | 'mid' | 'high';
export const toneStep = (value: number) => Math.max(-5, Math.min(5, Math.round(value)));
export const toneHandleAt = (fraction: number): ToneHandle => fraction < .25 ? 'low' : fraction > .75 ? 'high' : 'mid';
export const toneGainAt = (fraction: number) => toneStep((1 - 2 * Math.max(0, Math.min(1, fraction))) * 5);
export function moveTone(handle: ToneHandle, gain: number, x: number, y: number): [number, number] {
  const value = toneStep(gain);
  return handle === 'low' ? [-value, y] : handle === 'high' ? [value, y] : [x, value];
}
export function toneShape(t: number, x: number, y: number) {
  const fraction = Math.max(0, Math.min(1, t));
  return Math.max(-1, Math.min(1, x / 5 * (2 * fraction - 1) + y / 5 * Math.sin(Math.PI * fraction)));
}
