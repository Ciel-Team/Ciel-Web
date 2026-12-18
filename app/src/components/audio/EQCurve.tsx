import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { LevelSlider } from '@/components/LevelSlider';
import { clampBand, EQ_FREQUENCIES, useAudioLab } from '@/state/audioLab';
import { bandPoint, curvePath, EQ_HEIGHT, EQ_WIDTH, EQ_TOP, EQ_BOTTOM, EQ_ZERO, gainFromDrag } from './EQCurveGeometry';
import { EQ_PRESETS, matchingPreset } from './EQPresets';

const frequencyLabel = (hz: number) => hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`;
const dbLabel = (db: number) => `${db > 0 ? '+' : ''}${db} dB`;
type Drag = { pointer: number; index: number; gain: number; y: number };

/** A draggable curve for the same five filters used by the audio graph. */
export function EQCurve({ disabled }: { disabled: boolean }) {
  const bands = useAudioLab((s) => s.bands);
  const update = useAudioLab((s) => s.update);
  const preset = matchingPreset(bands);
  const [selected, select] = useState(0);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const gradient = `eq-curve-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const path = curvePath(bands);
  const first = bandPoint(0, bands[0] ?? 0);
  const last = bandPoint(bands.length - 1, bands[bands.length - 1] ?? 0);

  function setBand(index: number, value: number) {
    if (disabled) return;
    const next = [...useAudioLab.getState().bands];
    next[index] = clampBand(value);
    update({ bands: next });
  }

  function position(event: PointerEvent<SVGElement>) {
    const rect = svg.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return null;
    return { x: (event.clientX - rect.left) / rect.width * EQ_WIDTH, y: (event.clientY - rect.top) / rect.height * EQ_HEIGHT };
  }

  function begin(event: PointerEvent<SVGElement>, index: number, y: number, gain = bands[index] ?? 0) {
    if (disabled || event.button !== 0 || drag.current) return;
    event.preventDefault();
    event.stopPropagation();
    select(index);
    drag.current = { pointer: event.pointerId, index, gain, y };
    svg.current?.setPointerCapture(event.pointerId);
  }

  function startHandle(event: PointerEvent<SVGGElement>, index: number) {
    const point = position(event);
    if (!point || disabled || event.button !== 0) return;
    event.currentTarget.focus();
    begin(event, index, point.y);
  }

  function startTrack(event: PointerEvent<SVGSVGElement>) {
    const point = position(event);
    if (!point || disabled || event.button !== 0 || drag.current || point.y < EQ_TOP || point.y > EQ_BOTTOM) return;
    const index = EQ_FREQUENCIES.reduce((nearest, _, i) =>
      Math.abs(bandPoint(i, 0).x - point.x) < Math.abs(bandPoint(nearest, 0).x - point.x) ? i : nearest, 0);
    const gain = gainFromDrag(0, EQ_ZERO, point.y);
    setBand(index, gain);
    begin(event, index, point.y, gain);
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    const current = drag.current;
    const point = position(event);
    if (!current || current.pointer !== event.pointerId || !point) return;
    setBand(current.index, gainFromDrag(current.gain, current.y, point.y));
  }

  function end(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function key(event: KeyboardEvent<SVGGElement>, index: number) {
    const gain = bands[index] ?? 0;
    const step = event.shiftKey ? 3 : 1;
    const values: Record<string, number> = {
      ArrowUp: gain + step, ArrowRight: gain + step, ArrowDown: gain - step, ArrowLeft: gain - step,
      Home: -12, End: 12, '0': 0,
    };
    const value = values[event.key];
    if (value === undefined || disabled) return;
    event.preventDefault(); select(index); setBand(index, value);
  }

  return <div className="px-4 pb-4">
    <div className="mb-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="type-callout-emphasized">EQ presets</span>
        <span className="type-callout text-secondary" aria-live="polite">{preset ?? 'Custom'}</span>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Equalizer presets">
        {EQ_PRESETS.map(({ name, bands: values }) => <button key={name} type="button" disabled={disabled}
          aria-pressed={preset === name} onClick={() => update({ bands: [...values] })}
          className={`rounded-pill px-3 py-1.5 type-callout disabled:opacity-50 ${preset === name ? 'bg-key-bg text-white' : 'bg-quaternary text-secondary hover:text-primary'}`}>{name}</button>)}
      </div>
    </div>
    <div className="mx-auto max-w-[520px]">
      <svg ref={svg} viewBox={`0 0 ${EQ_WIDTH} ${EQ_HEIGHT}`} className="block w-full touch-none select-none"
        aria-label="Interactive equalizer curve" onPointerDown={startTrack} onPointerMove={move} onPointerUp={end}
        onPointerCancel={end} onLostPointerCapture={() => { drag.current = null; }}>
        <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--keyColor)" stopOpacity=".3" />
          <stop offset="100%" stopColor="var(--keyColor)" stopOpacity=".04" />
        </linearGradient></defs>
        {[-12, -6, 0, 6, 12].map((gain) => {
          const y = bandPoint(0, gain).y;
          return <g key={gain} pointerEvents="none">
            <line x1={first.x} x2={last.x} y1={y} y2={y} stroke="currentColor" strokeOpacity={gain === 0 ? '.35' : '.12'} strokeDasharray={gain === 0 ? '4 4' : undefined} />
            <text x="1" y={y + 3} fill="currentColor" opacity=".55" fontSize="8">{gain > 0 ? `+${gain}` : gain}</text>
          </g>;
        })}
        {EQ_FREQUENCIES.map((hz, i) => <line key={hz} x1={bandPoint(i, 0).x} x2={bandPoint(i, 0).x}
          y1={EQ_TOP} y2={EQ_BOTTOM} stroke="currentColor" strokeOpacity=".1" pointerEvents="none" />)}
        <path d={`${path} L ${last.x} ${EQ_BOTTOM} L ${first.x} ${EQ_BOTTOM} Z`} fill={`url(#${gradient})`} pointerEvents="none" />
        <path d={path} fill="none" stroke="var(--keyColor)" strokeWidth="3" strokeLinecap="round" pointerEvents="none" />
        {EQ_FREQUENCIES.map((hz, i) => {
          const point = bandPoint(i, bands[i] ?? 0);
          return <g key={hz} role="slider" tabIndex={disabled ? -1 : 0} aria-label={`Equalizer ${frequencyLabel(hz)}`}
            aria-valuemin={-12} aria-valuemax={12} aria-valuenow={bands[i] ?? 0} aria-valuetext={dbLabel(bands[i] ?? 0)}
            aria-disabled={disabled} onFocus={() => select(i)} onKeyDown={(e) => key(e, i)} onPointerDown={(e) => startHandle(e, i)}
            className="group cursor-grab outline-none active:cursor-grabbing">
            <circle cx={point.x} cy={point.y} r="13" fill="transparent" />
            <circle cx={point.x} cy={point.y} r={selected === i ? 8 : 6} fill="var(--keyColor)" stroke="white" strokeWidth="2" />
            <circle cx={point.x} cy={point.y} r="12" fill="none" stroke="var(--keyColor)" strokeWidth="2" className="opacity-0 group-focus-visible:opacity-100" />
          </g>;
        })}
        {EQ_FREQUENCIES.map((hz, i) => <text key={hz} x={bandPoint(i, 0).x} y="165" textAnchor="middle"
          fill="currentColor" opacity={selected === i ? 1 : .65} fontSize="10" pointerEvents="none">{frequencyLabel(hz)}</text>)}
      </svg>
    </div>
    <p className="text-center type-callout text-secondary">Drag the curve up or down to adjust each frequency.</p>
    <label className="mt-4 flex items-center gap-3 text-secondary">
      <span className="w-16 type-callout">Fine tune</span>
      <LevelSlider min={-12} max={12} step={.5} value={bands[selected] ?? 0} disabled={disabled} centered
        label={`Fine tune ${frequencyLabel(EQ_FREQUENCIES[selected]!)}`} valueText={dbLabel(bands[selected] ?? 0)}
        onChange={(value) => setBand(selected, value)} className="flex-1" />
      <span className="w-14 text-right type-callout tabular-nums">{dbLabel(bands[selected] ?? 0)}</span>
    </label>
    <p className="mt-1 text-right type-caption text-secondary">{frequencyLabel(EQ_FREQUENCIES[selected]!)}</p>
    <button type="button" disabled={disabled} onClick={() => update({ bands: EQ_FREQUENCIES.map(() => 0) })}
      className="mt-3 w-full rounded-pill bg-quaternary py-1.5 type-callout text-secondary hover:text-primary disabled:opacity-50">Reset EQ to flat</button>
  </div>;
}
