import { AudioLines, AudioWaveform, SlidersHorizontal, Waves } from 'lucide-react';
import { EQ_FREQUENCIES } from '@/playback/effects/graph';
import { effectsActive, useAudioEffects, type AudioEffects } from '@/playback/effects/settings';
import { ensureAudioEffects, usePlayer } from '@/state/player';
import { toast } from '@/state/toast';
import { Toggle } from './IntegrationSettings';
import { settingsUi } from './settingsStyles';

const PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0],
  Acoustic: [3, 1.5, 0, 1.5, 2.5, 2, 1],
  'Bass boost': [6, 4, 1.5, 0, 0, 0, 0],
  Vocal: [-3, -1.5, 1, 3.5, 3, 1, -1],
  Rock: [4, 2.5, -1, -1.5, 1, 3, 3.5],
  'Late night': [3, 1, 0, 1.5, 1, -1, -3],
};

function changeEffects(patch: Partial<AudioEffects>) {
  const before = useAudioEffects.getState();
  before.update(patch);
  if (!effectsActive(before) && effectsActive(useAudioEffects.getState())) {
    void ensureAudioEffects().catch(() => {
      useAudioEffects.getState().update(before);
      toast('Audio effects could not be enabled');
    });
  }
}

function Slider({ label, value, min, max, step, display, onChange }: {
  label: string; value: number; min: number; max: number; step: number; display: string; onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-3 px-4 py-2 type-body text-secondary">
      <span className="w-20 flex-none">{label}</span>
      <input className="min-w-0 flex-1 accent-key" type="range" min={min} max={max} step={step}
        value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="w-14 text-right tabular-nums">{display}</span>
    </label>
  );
}

export function AudioEffectsPanel() {
  const s = useAudioEffects();
  const exclusive = usePlayer((p) => p.bitPerfectAudio);
  const preset = Object.entries(PRESETS).find(([, bands]) => bands.every((v, i) => v === s.eq[i]))?.[0] ?? 'Custom';
  const percent = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <>
      <h2 className={settingsUi.sectionHeader}>Audio effects</h2>
      <section className={settingsUi.group}>
        <Toggle label="Equalizer" detail="Adjust seven frequency bands." icon={<SlidersHorizontal size={18} />}
          checked={s.eqEnabled} disabled={exclusive} onChange={(eqEnabled) => changeEffects({ eqEnabled })} />
        {s.eqEnabled && !exclusive && <>
          <label className="flex items-center justify-between gap-3 px-4 py-2 type-body">
            Preset
            <select aria-label="Equalizer preset" className="rounded-lg bg-quaternary px-3 py-2 text-primary"
              value={preset} onChange={(e) => { const eq = PRESETS[e.target.value]; if (eq) changeEffects({ eq }); }}>
              {Object.keys(PRESETS).map((name) => <option key={name}>{name}</option>)}
              {preset === 'Custom' && <option>Custom</option>}
            </select>
          </label>
          {EQ_FREQUENCIES.map((hz, i) => <Slider key={hz} label={hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`}
            min={-12} max={12} step={0.5} value={s.eq[i] ?? 0} display={`${s.eq[i] ?? 0} dB`}
            onChange={(v) => changeEffects({ eq: s.eq.map((g, n) => n === i ? v : g) })} />)}
        </>}
        <Toggle label="Spatial audio" detail="Blend a filtered signal across the stereo channels." icon={<AudioLines size={18} />}
          checked={s.spatial} disabled={exclusive} onChange={(spatial) => changeEffects({ spatial })} />
        {s.spatial && !exclusive && <Slider label="Amount" min={0} max={1} step={0.05} value={s.spatialAmount}
          display={percent(s.spatialAmount)} onChange={(spatialAmount) => changeEffects({ spatialAmount })} />}
        <Toggle label="8D audio" detail="Move the sound across the stereo field." icon={<AudioWaveform size={18} />}
          checked={s.orbit} disabled={exclusive} onChange={(orbit) => changeEffects({ orbit })} />
        {s.orbit && !exclusive && <>
          <Slider label="Depth" min={0} max={1} step={0.05} value={s.orbitDepth} display={percent(s.orbitDepth)}
            onChange={(orbitDepth) => changeEffects({ orbitDepth })} />
          <Slider label="Speed" min={0.05} max={0.5} step={0.01} value={s.orbitHz} display={`${s.orbitHz.toFixed(2)} Hz`}
            onChange={(orbitHz) => changeEffects({ orbitHz })} />
        </>}
        <Toggle label="Reverb" detail="Add a stereo room response." icon={<Waves size={18} />}
          checked={s.reverb} disabled={exclusive} onChange={(reverb) => changeEffects({ reverb })} />
        {s.reverb && !exclusive && <Slider label="Mix" min={0} max={1} step={0.05} value={s.reverbMix}
          display={percent(s.reverbMix)} onChange={(reverbMix) => changeEffects({ reverbMix })} />}
      </section>
      {exclusive && <p className={settingsUi.footer}>Effects are bypassed during exclusive audio playback.</p>}
    </>
  );
}
