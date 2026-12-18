import { useId, useSyncExternalStore } from 'react';

const W = 300, H = 189;
const lights = ['#ff2e63', '#2d6bff', '#ff7a59'];
const opacity = [.85, .75, .55];
const samples = Array.from({ length: 73 }, (_, i) => i / 72 * Math.PI * 2);
const series = (fn: (a: number) => number) => samples.map((a) => fn(a).toFixed(3)).join(';');
const x1 = series((a) => W * (.5 + .5 * Math.cos(a)));
const y1 = series((a) => H * (.5 + .5 * Math.sin(a)));
const x2 = series((a) => W * (.5 - .5 * Math.cos(a)));
const y2 = series((a) => H * (.5 - .5 * Math.sin(a)));
const positions = lights.map((_, i) => samples.map((a) => {
  const phase = a * (i + 1) + i * 2.1;
  return `${(W * (.5 + .38 * Math.cos(phase))).toFixed(3)} ${(H * (.5 + .38 * Math.sin(phase * .8 + i))).toFixed(3)}`;
}).join(';'));

function subscribe(callback: () => void) {
  const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  media?.addEventListener('change', callback);
  return () => media?.removeEventListener('change', callback);
}
function reducedMotion() { return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false; }

/** The same moving gradient and three lights as Android's ReplayFlow. */
export function ReplayFlow() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const reduced = useSyncExternalStore(subscribe, reducedMotion, () => true);
  const animate = (attributeName: string, values: string) => !reduced &&
    <animate attributeName={attributeName} values={values} dur="14s" repeatCount="indefinite" />;
  return <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
    <defs>
      <linearGradient id={`flow-${id}`} gradientUnits="userSpaceOnUse" x1={W} y1={H / 2} x2={0} y2={H / 2}>
        {['#ff2e63', '#d62aae', '#7b3ff2', '#2d6bff'].map((color, i) => <stop key={color} offset={i / 3} stopColor={color} />)}
        {animate('x1', x1)}{animate('y1', y1)}{animate('x2', x2)}{animate('y2', y2)}
      </linearGradient>
      {lights.map((color, i) => <radialGradient key={color} id={`light-${id}-${i}`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={W * .62}>
        <stop stopColor={color} stopOpacity={opacity[i]} /><stop offset="1" stopColor={color} stopOpacity="0" />
      </radialGradient>)}
      <linearGradient id={`shade-${id}`} x2="0" y2="1">
        <stop stopColor="black" stopOpacity=".18" /><stop offset=".55" stopColor="black" stopOpacity=".30" />
        <stop offset="1" stopColor="black" stopOpacity=".55" />
      </linearGradient>
    </defs>
    <rect width={W} height={H} fill={`url(#flow-${id})`} />
    {lights.map((color, i) => <g key={color} transform={`translate(${positions[i]!.split(';')[0]})`}>
      {!reduced && <animateTransform attributeName="transform" type="translate" values={positions[i]} dur="14s" repeatCount="indefinite" />}
      <circle r={W * .62} fill={`url(#light-${id}-${i})`} />
    </g>)}
    <rect width={W} height={H} fill={`url(#shade-${id})`} />
  </svg>;
}
