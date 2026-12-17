import { Check, Layers } from 'lucide-react';
import { ACCENTS, type Accent } from '@/state/accent';
import { Toggle } from './IntegrationSettings';
import { settingsUi } from './settingsStyles';

export function AppearanceControls({ accent, setAccent, motion, setMotion }: {
  accent: Accent; setAccent: (accent: Accent) => void;
  motion: boolean; setMotion: (enabled: boolean) => void;
}) {
  return <>
    <fieldset className="m-0 min-w-0 border-0 px-4 py-4">
      <legend className="sr-only">Accent color</legend>
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="type-body-emphasized">Accent color</span>
        <span className="type-callout text-secondary">{ACCENTS.find((a) => a.id === accent)?.label}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {ACCENTS.map((a) => <label key={a.id} title={a.label} className="relative inline-grid size-9 cursor-pointer place-items-center rounded-full">
          <input type="radio" name="accent" value={a.id} aria-label={a.label} checked={accent === a.id}
            onChange={() => setAccent(a.id)} className="peer absolute inset-0 z-1 size-full cursor-pointer opacity-0" />
          <span className="grid size-7 place-items-center rounded-full text-white shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] peer-checked:ring-2 peer-checked:ring-primary peer-checked:ring-offset-2 peer-checked:ring-offset-page peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-key" style={{ backgroundColor: a.hex }}>
            {accent === a.id && <Check size={15} strokeWidth={3} aria-hidden="true" />}
          </span>
        </label>)}
      </div>
    </fieldset>
    <Toggle label="Live background" detail="Animate the background behind the app. Off by default."
      icon={<Layers size={18} />} checked={motion} onChange={setMotion} />
  </>;
}
