import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { readSpectrum } from '@/playback/spectrum';
import { clampBand, EQ_FREQUENCIES, useAudioLab } from '@/state/audioLab';
import { usePlayer } from '@/state/player';
import { bandCurve, bandPoint, gainFromDrag, ORB_BASE, ORB_CENTER, ORB_RANGE } from './EQOrbGeometry';
import { EQ_PRESETS, matchingPreset } from './EQPresets';

const BARS = 72;
const frequencyLabel = (hz: number) => hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`;
const dbLabel = (db: number) => `${db > 0 ? '+' : ''}${db} dB`;

type Drag = { pointer: number; index: number; gain: number; radius: number };

/** The handles edit the same five filters used by the audio graph. */
export function EQOrb({ disabled }: { disabled: boolean }) {
  const bands = useAudioLab((s) => s.bands);
  const update = useAudioLab((s) => s.update);
  const preset = matchingPreset(bands);
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const [selected, select] = useState(0);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradient = `orb-fill-${id}`;
  const glow = `orb-glow-${id}`;

  function setBand(index: number, value: number) {
    if (disabled) return;
    const next = [...useAudioLab.getState().bands];
    next[index] = clampBand(value);
    update({ bands: next });
  }

  function radius(event: PointerEvent<SVGGElement>): number {
    const rect = svg.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return ORB_BASE;
    const x = (event.clientX - rect.left) / rect.width * 320 - ORB_CENTER;
    const y = (event.clientY - rect.top) / rect.height * 320 - ORB_CENTER;
    return Math.hypot(x, y);
  }
  function begin(event: PointerEvent<SVGGElement>, index: number) {
    if (disabled || event.button !== 0 || drag.current) return;
    event.preventDefault();
    select(index);
    event.currentTarget.focus();
    drag.current = { pointer: event.pointerId, index, gain: bands[index] ?? 0, radius: radius(event) };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<SVGGElement>) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    setBand(current.index, gainFromDrag(current.gain, current.radius, radius(event)));
  }
  function end(event: PointerEvent<SVGGElement>) {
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

  useEffect(() => {
    const lines = Array.from(svg.current?.querySelectorAll<SVGLineElement>('[data-spectrum]') ?? []);
    const reset = () => lines.forEach((line) => { line.setAttribute('y2', '111'); line.setAttribute('opacity', '.3'); });
    if (!playing || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { reset(); return; }
    let frame = 0, last = 0;
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      if (time - last < 33) return;
      last = time;
      const spectrum = readSpectrum();
      if (!spectrum) { reset(); return; }
      const { bins, sampleRate } = spectrum;
      const binHz = sampleRate / (bins.length * 2);
      lines.forEach((line, i) => {
        const low = Math.max(1, Math.floor(40 * Math.pow(400, i / BARS) / binHz));
        const high = Math.min(bins.length, Math.max(low + 1, Math.ceil(40 * Math.pow(400, (i + 1) / BARS) / binHz)));
        let energy = 0;
        for (let j = low; j < high; j++) energy += bins[j] ?? 0;
        const level = Math.min(1, energy / Math.max(1, high - low) / 255);
        line.setAttribute('y2', String(116 - level * 24));
        line.setAttribute('opacity', String(.3 + level * .7));
      });
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); reset(); };
  }, [playing]);

  return (
    <div className="px-4 pb-4">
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
      <div className="mx-auto max-w-[360px]">
        <svg ref={svg} viewBox="0 0 320 320" className="block aspect-square w-full overflow-visible" aria-label="Interactive equalizer orb">
          <defs>
            <radialGradient id={gradient} cx="36%" cy="27%" r="75%">
              <stop offset="0%" stopColor="white" stopOpacity=".48" />
              <stop offset="25%" stopColor="var(--keyColor)" stopOpacity=".75" />
              <stop offset="68%" stopColor="var(--keyColor)" stopOpacity=".3" />
              <stop offset="100%" stopColor="var(--keyColor)" stopOpacity=".08" />
            </radialGradient>
            <filter id={glow} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" /></filter>
          </defs>
          <circle cx="160" cy="160" r="137" fill="var(--keyColor)" opacity=".16" filter={`url(#${glow})`} />
          <circle cx="160" cy="160" r="135" fill={`url(#${gradient})`} stroke="var(--keyColor)" strokeOpacity=".35" />
          {[ORB_BASE - ORB_RANGE, ORB_BASE, ORB_BASE + ORB_RANGE].map((r) =>
            <circle key={r} cx="160" cy="160" r={r} fill="none" stroke="currentColor" strokeOpacity={r === ORB_BASE ? '.32' : '.13'} strokeDasharray={r === ORB_BASE ? '3 4' : undefined} />)}
          <circle cx="160" cy="160" r="43" fill="var(--keyColor)" opacity=".15" />
          {Array.from({ length: BARS }, (_, i) => <line key={i} data-spectrum="" x1="160" y1="120" x2="160" y2="111"
            transform={`rotate(${i * 360 / BARS} 160 160)`} stroke="var(--keyColor)" strokeWidth="2.5" strokeLinecap="round" opacity=".3" />)}
          <path d={bandCurve(bands)} fill="var(--keyColor)" fillOpacity=".12" stroke="var(--keyColor)" strokeWidth="2" />
          <text x="160" y="158" textAnchor="middle" fill="currentColor" fontSize="15" fontWeight="600">{dbLabel(bands[selected] ?? 0)}</text>
          <text x="160" y="174" textAnchor="middle" fill="currentColor" opacity=".7" fontSize="10">{frequencyLabel(EQ_FREQUENCIES[selected]!)}</text>
          {EQ_FREQUENCIES.map((hz, i) => {
            const point = bandPoint(i, bands[i] ?? 0);
            return <g key={hz} role="slider" tabIndex={disabled ? -1 : 0} aria-label={`Equalizer ${frequencyLabel(hz)}`}
              aria-valuemin={-12} aria-valuemax={12} aria-valuenow={bands[i] ?? 0} aria-valuetext={dbLabel(bands[i] ?? 0)}
              aria-disabled={disabled} onFocus={() => select(i)} onKeyDown={(e) => key(e, i)}
              onPointerDown={(e) => begin(e, i)} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
              onLostPointerCapture={() => { drag.current = null; }}
              className="cursor-grab outline-none active:cursor-grabbing" style={{ touchAction: 'none' }}>
              <circle cx={point.x} cy={point.y} r="15" fill="transparent" />
              <circle cx={point.x} cy={point.y} r={selected === i ? 9 : 7} fill="var(--keyColor)" stroke="white" strokeWidth="2" />
            </g>;
          })}
        </svg>
      </div>
      <p className="text-center type-callout text-secondary">Drag a handle outward to boost or inward to cut.</p>
      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {EQ_FREQUENCIES.map((hz, i) => <button key={hz} type="button" aria-pressed={selected === i} onClick={() => select(i)}
          className={`rounded-pill px-2.5 py-1 type-callout ${selected === i ? 'bg-key-bg text-white' : 'bg-quaternary text-secondary'}`}>{frequencyLabel(hz)}</button>)}
      </div>
      <label className="mt-4 flex items-center gap-3 text-secondary">
        <span className="w-16 type-callout">Fine tune</span>
        <input type="range" min="-12" max="12" step=".5" value={bands[selected] ?? 0} disabled={disabled}
          aria-label={`Fine tune ${frequencyLabel(EQ_FREQUENCIES[selected]!)}`} aria-valuetext={dbLabel(bands[selected] ?? 0)}
          onChange={(e) => setBand(selected, Number(e.currentTarget.value))} className="min-w-0 flex-1 accent-key" />
        <span className="w-14 text-right type-callout tabular-nums">{dbLabel(bands[selected] ?? 0)}</span>
      </label>
      <button type="button" disabled={disabled} onClick={() => update({ bands: EQ_FREQUENCIES.map(() => 0) })}
        className="mt-3 w-full rounded-pill bg-quaternary py-1.5 type-callout text-secondary hover:text-primary disabled:opacity-50">Reset EQ to flat</button>
    </div>
  );
}
