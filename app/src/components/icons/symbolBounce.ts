// Match the ByLayer bounce in Jetpack_SF_Symbols 1.1.1.
export const BOUNCE_DURATION = 700.01;
const SEGMENT = 216.67;

export function symbolBounceFrames(group: number, groups: number, em: number): Keyframe[] {
  const delay = group * Math.min(50, 150 / Math.max(1, groups));
  const translate = (y: number) => `translateY(${y * em}px)`;
  const frames: Keyframe[] = [];
  if (delay > 0) frames.push({ offset: 0, transform: translate(0) });
  frames.push(
    { offset: delay / BOUNCE_DURATION, transform: translate(0), easing: 'cubic-bezier(.55,0,.67,1)' },
    { offset: (delay + SEGMENT) / BOUNCE_DURATION, transform: translate(-0.25), easing: 'cubic-bezier(.45,0,.67,1)' },
    { offset: (delay + 2 * SEGMENT) / BOUNCE_DURATION, transform: translate(0.0906), easing: 'cubic-bezier(.25,0,.55,1)' },
    { offset: 1, transform: translate(0) },
  );
  return frames;
}
