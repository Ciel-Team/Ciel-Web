import { AudioLines, AudioWaveform, RotateCcw, SlidersHorizontal, Waves } from '@/components/icons/UiIcons';
import { PageHeader } from '@/components/PageHeader';
import { EQCurve } from '@/components/audio/EQCurve';
import { SPATIAL_MODES, useAudioLab, type AudioLabSettings } from '@/state/audioLab';
import { usePlayer } from '@/state/player';
import { Toggle } from './IntegrationSettings';
import { settingsUi } from './settingsStyles';

const percent = (n: number) => `${Math.round(n * 100)}%`;
type SliderKey = { [K in keyof AudioLabSettings]: AudioLabSettings[K] extends number ? K : never }[keyof AudioLabSettings];
type SliderSpec = { key: SliderKey; label: string; min: number; max: number; step: number; format: (n: number) => string };
const pct = (key: SliderKey, label: string): SliderSpec => ({ key, label, min: 0, max: 1, step: .01, format: percent });
const spatialAmount = pct('spatialAmount', 'Amount');
const crossfeed: SliderSpec[] = [
  { key: 'crossfeedCutoff', label: 'Cutoff', min: 300, max: 2000, step: 10, format: (n) => `${Math.round(n)} Hz` },
  { key: 'crossfeedFeed', label: 'Feed', min: 1, max: 15, step: .1, format: (n) => `${n.toFixed(1)} dB` },
];
const angle: SliderSpec = { key: 'speakerAngle', label: 'Speaker angle', min: 5, max: 90, step: 1, format: (n) => `${Math.round(n)}°` };
const orbit: SliderSpec[] = [
  { key: 'eightDSpeed', label: 'Spin speed', min: .05, max: .5, step: .01, format: (n) => `${n.toFixed(2)} Hz` },
  pct('eightDDepth', 'How far it moves'),
];
const room: SliderSpec[] = [
  pct('reverbMix', 'Mix'), pct('reverbRoomSize', 'Room size'), pct('reverbDamping', 'Damping'),
  pct('reverbWet', 'Wet level'), pct('reverbDry', 'Dry level'), pct('reverbWidth', 'Stereo width'),
  { key: 'reverbPreDelay', label: 'Pre-delay', min: 0, max: 150, step: 1, format: (n) => `${Math.round(n)} ms` },
  { key: 'reverbLowCut', label: 'Low cut', min: 10, max: 2000, step: 10, format: (n) => `${Math.round(n)} Hz` },
];
const presets = [
  { name: 'Small', reverbRoomSize: .2, reverbDamping: .7, reverbMix: .28, reverbPreDelay: 4 },
  { name: 'Hall', reverbRoomSize: .72, reverbDamping: .35, reverbMix: .48, reverbPreDelay: 18 },
  { name: 'Plate', reverbRoomSize: .48, reverbDamping: .22, reverbMix: .42, reverbPreDelay: 9 },
];
const modeNotes = {
  Widen: 'Wider stereo image with a short cross-feed.',
  Crossfeed: 'For headphones: lows bleed to the other ear, like listening to speakers.',
  Speakers: 'Two virtual speakers through a simple head model.',
};

function Sliders({ specs, lab, disabled }: { specs: SliderSpec[]; lab: ReturnType<typeof useAudioLab.getState>; disabled: boolean }) {
  return <div className="space-y-3 px-4 py-3">
    {specs.map(({ key, label, min, max, step, format }) => (
      <label key={key} className="grid grid-cols-[minmax(100px,1fr)_minmax(80px,1.4fr)_68px] items-center gap-3 type-callout text-secondary">
        <span>{label}</span>
        <input type="range" min={min} max={max} step={step} value={lab[key]} disabled={disabled}
          aria-valuetext={format(lab[key])} onChange={(e) => lab.update({ [key]: Number(e.currentTarget.value) })} className="min-w-0 accent-key" />
        <span className="text-right tabular-nums">{format(lab[key])}</span>
      </label>
    ))}
  </div>;
}

function Pills({ options, selected, disabled, onSelect }: {
  options: readonly string[]; selected: string | null; disabled: boolean; onSelect: (index: number) => void;
}) {
  return <div className="flex flex-wrap gap-2 px-4 pt-3">
    {options.map((option, i) => <button key={option} type="button" disabled={disabled} aria-pressed={selected === option}
      onClick={() => onSelect(i)} className={`rounded-pill px-3 py-1.5 type-callout-emphasized disabled:opacity-50 ${selected === option ? 'bg-key-bg text-white' : 'bg-quaternary text-primary'}`}>{option}</button>)}
  </div>;
}

export default function AudioLabPage() {
  const lab = useAudioLab();
  const exclusive = usePlayer((s) => Boolean(s.exclusiveState?.active));
  const disabled = exclusive || typeof window.AudioContext !== 'function';
  const selectedPreset = presets.find((p) => room.every(({ key }) => !(key in p) || lab[key] === p[key as keyof typeof p]))?.name ?? null;
  return (
    <div className={settingsUi.centered}>
      <PageHeader title="Audio Lab" back fallback="/settings" />
      <div className={settingsUi.body}>
        {disabled && <p className={settingsUi.footer}>{exclusive ? 'Audio effects are bypassed during exclusive playback.' : 'Audio effects require Web Audio support.'}</p>}
        <h2 className={settingsUi.sectionHeaderFirst}>Spatial</h2>
        <section className={`${settingsUi.group} mb-4`}>
          <Toggle label="Wide stage" detail="Stereo spatial processing." icon={<AudioWaveform size={18} />}
            checked={lab.spatial} disabled={disabled} onChange={(spatial) => lab.update({ spatial })} />
          {lab.spatial && <>
            <Pills options={SPATIAL_MODES} selected={lab.spatialMode} disabled={disabled} onSelect={(i) => lab.update({ spatialMode: SPATIAL_MODES[i]! })} />
            <p className="px-4 pt-3 type-callout text-secondary">{modeNotes[lab.spatialMode]} Stereo processing.</p>
            <Sliders specs={[spatialAmount, ...(lab.spatialMode === 'Crossfeed' ? crossfeed : lab.spatialMode === 'Speakers' ? [angle] : [])]} lab={lab} disabled={disabled} />
          </>}
        </section>
        <h2 className={settingsUi.sectionHeader}>8D orbit</h2>
        <section className={`${settingsUi.group} mb-4`}>
          <Toggle label="8D movement" detail="Moves the stereo image from side to side." icon={<Waves size={18} />}
            checked={lab.eightD} disabled={disabled} onChange={(eightD) => lab.update({ eightD })} />
          {lab.eightD && <Sliders specs={orbit} lab={lab} disabled={disabled} />}
        </section>
        <h2 className={settingsUi.sectionHeader}>Room reverb</h2>
        <section className={`${settingsUi.group} mb-4`}>
          <Toggle label="Room echo" detail="Adjust the room response." icon={<AudioLines size={18} />}
            checked={lab.reverb} disabled={disabled} onChange={(reverb) => lab.update({ reverb })} />
          {lab.reverb && <>
            <Pills options={presets.map((p) => p.name)} selected={selectedPreset} disabled={disabled} onSelect={(i) => {
              const { name: _name, ...values } = presets[i]!; lab.update(values);
            }} />
            <Sliders specs={room} lab={lab} disabled={disabled} />
          </>}
        </section>
        <h2 className={settingsUi.sectionHeader}>Equalizer</h2>
        <section className={`${settingsUi.group} mb-4`}>
          <Toggle label="Equalizer" detail="Shape five frequency bands with the interactive curve." icon={<SlidersHorizontal size={18} />}
            checked={lab.equalizer} disabled={disabled} onChange={(equalizer) => lab.update({ equalizer })} />
          {lab.equalizer && <EQCurve disabled={disabled} />}
        </section>
        <button type="button" className={settingsUi.secondaryButton} onClick={lab.reset}>
          <span className="inline-flex items-center gap-2"><RotateCcw size={15} /> Reset audio effects</span>
        </button>
      </div>
    </div>
  );
}
