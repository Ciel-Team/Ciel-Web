import { clampBand, EQ_FREQUENCIES } from '@/state/audioLab';

export const EQ_WIDTH = 360;
export const EQ_HEIGHT = 176;
export const EQ_TOP = 16;
export const EQ_BOTTOM = 144;
export const EQ_ZERO = (EQ_TOP + EQ_BOTTOM) / 2;
const LEFT = 24;
const RIGHT = EQ_WIDTH - LEFT;
const HALF_RANGE = (EQ_BOTTOM - EQ_TOP) / 2;

export function bandPoint(index: number, gain: number, count: number = EQ_FREQUENCIES.length) {
  return {
    x: count <= 1 ? EQ_WIDTH / 2 : LEFT + index * (RIGHT - LEFT) / (count - 1),
    y: EQ_ZERO - clampBand(gain) / 12 * HALF_RANGE,
  };
}

export function gainFromDrag(startGain: number, startY: number, currentY: number): number {
  return clampBand(Math.round((startGain + (startY - currentY) / HALF_RANGE * 12) * 2) / 2);
}

export function curvePath(gains: readonly number[]): string {
  const points = gains.map((gain, index) => bandPoint(index, gain, gains.length));
  if (!points.length) return '';
  const first = points[0]!;
  let path = `M ${first.x} ${first.y}`;
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1]!;
    const current = points[i]!;
    const middle = (previous.x + current.x) / 2;
    path += ` C ${middle} ${previous.y}, ${middle} ${current.y}, ${current.x} ${current.y}`;
  }
  return path;
}
