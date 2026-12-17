const CENTER = 160;
export const ORB_CENTER = CENTER;
export const ORB_BASE = 99;
export const ORB_RANGE = 32;

export function bandPoint(index: number, gain: number, count = 5) {
  const angle = -Math.PI / 2 + index * Math.PI * 2 / count;
  const radius = ORB_BASE + gain / 12 * ORB_RANGE;
  return { x: CENTER + Math.cos(angle) * radius, y: CENTER + Math.sin(angle) * radius };
}

export function gainFromDrag(startGain: number, startRadius: number, radius: number): number {
  return Math.max(-12, Math.min(12, Math.round((startGain + (radius - startRadius) / ORB_RANGE * 12) * 2) / 2));
}

export function bandCurve(gains: number[]): string {
  const points = gains.map((gain, i) => bandPoint(i, gain, gains.length));
  if (points.length < 3) return '';
  const at = (i: number) => points[(i + points.length) % points.length]!;
  let path = `M ${at(0).x} ${at(0).y}`;
  for (let i = 0; i < points.length; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    path += ` C ${b.x + (c.x - a.x) / 6} ${b.y + (c.y - a.y) / 6}, ${c.x - (d.x - b.x) / 6} ${c.y - (d.y - b.y) / 6}, ${c.x} ${c.y}`;
  }
  return path + ' Z';
}
