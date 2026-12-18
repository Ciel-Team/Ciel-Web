import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useAudioLab } from '@/state/audioLab';
import { moveTone, toneGainAt, toneHandleAt, toneShape, type ToneHandle } from './toneCurve';

const HEIGHT = 150;
const INSET = 16;
const handles: ToneHandle[] = ['low', 'mid', 'high'];
const labels = { low: 'Bass tilt', mid: 'Midrange contour', high: 'Treble tilt' };
const signed = (n: number) => n > 0 ? '+' + n : String(n);

export function DynamicToneBar({ disabled }: { disabled: boolean }) {
  const { toneX: x, toneY: y, update } = useAudioLab();
  const [selected, select] = useState<ToneHandle | null>(null);
  const [width, setWidth] = useState(360);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; handle: ToneHandle } | null>(null);
  const gradient = 'tone-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  useLayoutEffect(() => {
    const element = svg.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 32) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const usable = Math.max(1, width - 2 * INSET);
  const height = HEIGHT - 2 * INSET;
  const point = (t: number) => ({ x: INSET + usable * t, y: INSET + height * (1 - toneShape(t, x, y)) / 2 });
  const path = Array.from({ length: 101 }, (_, i) => {
    const p = point(i / 100);
    return (i ? 'L' : 'M') + p.x + ' ' + p.y;
  }).join(' ');
  function change(handle: ToneHandle, value: number) {
    const state = useAudioLab.getState();
    const [toneX, toneY] = moveTone(handle, value, state.toneX, state.toneY);
    if (toneX !== state.toneX || toneY !== state.toneY) update({ toneX, toneY });
  }
  function position(event: PointerEvent<SVGSVGElement>) {
    const rect = svg.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return null;
    return { t: ((event.clientX - rect.left) / rect.width * width - INSET) / usable,
      value: toneGainAt(((event.clientY - rect.top) / rect.height * HEIGHT - INSET) / height) };
  }
  function down(event: PointerEvent<SVGSVGElement>) {
    if (disabled || event.button !== 0 || drag.current) return;
    const p = position(event);
    if (!p) return;
    event.preventDefault();
    const handle = toneHandleAt(p.t);
    drag.current = { id: event.pointerId, handle };
    select(handle);
    event.currentTarget.setPointerCapture(event.pointerId);
    change(handle, p.value);
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    if (disabled || drag.current?.id !== event.pointerId) return;
    const p = position(event);
    if (p) change(drag.current.handle, p.value);
  }
  function end(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function key(event: KeyboardEvent<SVGGElement>, handle: ToneHandle) {
    if (disabled) return;
    const value = handle === 'low' ? -x : handle === 'high' ? x : y;
    const next: Record<string, number> = { ArrowUp: value + 1, ArrowRight: value + 1,
      ArrowDown: value - 1, ArrowLeft: value - 1, Home: -5, End: 5, '0': 0 };
    if (next[event.key] === undefined) return;
    event.preventDefault(); select(handle); change(handle, next[event.key]!);
  }
  return <div className="px-4">
    <svg ref={svg} viewBox={`0 0 ${width} ${HEIGHT}`} className="block h-[150px] w-full touch-none select-none"
      aria-label="Dynamic tone control" onPointerDown={down} onPointerMove={move} onPointerUp={end}
      onPointerCancel={end} onLostPointerCapture={() => { drag.current = null; }}>
      <defs><linearGradient id={gradient} x1="0" x2="1" y1="0" y2="0">
        <stop offset="0%" stopColor="var(--keyColor)" stopOpacity=".65" />
        <stop offset="50%" stopColor="var(--keyColor)" />
        <stop offset="100%" stopColor="var(--keyColor)" stopOpacity=".8" />
      </linearGradient></defs>
      {[0, .5, 1].map(t => <line key={t} x1={INSET + usable * t} x2={INSET + usable * t}
        y1={INSET} y2={HEIGHT - INSET} stroke="currentColor" strokeOpacity=".12" />)}
      <line x1={INSET} x2={width - INSET} y1={HEIGHT / 2} y2={HEIGHT / 2} stroke="currentColor" strokeOpacity=".23" />
      <path d={path} fill="none" stroke="var(--keyColor)" strokeOpacity=".16" strokeWidth="12" strokeLinecap="round" />
      <path d={path} fill="none" stroke={`url(#${gradient})`} strokeWidth="5" strokeLinecap="round" />
      {handles.map((handle, i) => {
        const p = point(i / 2), radius = selected === handle ? 9 : 6;
        const value = handle === 'low' ? -x : handle === 'high' ? x : y;
        return <g key={handle} role="slider" tabIndex={disabled ? -1 : 0} aria-label={labels[handle]}
          aria-valuemin={-5} aria-valuemax={5} aria-valuenow={value} aria-disabled={disabled}
          onFocus={() => select(handle)} onKeyDown={e => key(e, handle)} className="group outline-none">
          <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
          <circle cx={p.x} cy={p.y} r={radius + 2} fill="var(--keyColor)" />
          <circle cx={p.x} cy={p.y} r={radius - 1} fill="white" />
          <circle cx={p.x} cy={p.y} r="14" fill="none" stroke="var(--keyColor)" className="opacity-0 group-focus-visible:opacity-100" />
        </g>;
      })}
    </svg>
    <p className="pb-3 text-center type-callout text-secondary" aria-live="polite">Tilt {signed(x)} · Contour {signed(y)}</p>
  </div>;
}
