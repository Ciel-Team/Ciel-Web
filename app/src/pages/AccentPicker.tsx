import { useState } from 'react';
import { Check, Plus, Trash2 } from '@/components/icons/UiIcons';
import { accentStyles, accentSwatches, colorCode, MAX_MULTI, MIN_MULTI, useCielPalette } from '@/state/cielPalette';

export const pill = (on: boolean) =>
  `rounded-pill px-3 py-1.5 type-callout-emphasized outline-none focus-visible:ring-2 focus-visible:ring-key ${on ? 'bg-key-bg text-white' : 'bg-quaternary text-primary hover:bg-quinary'}`;

/** Appearance → Accent: Ciel's grey or one of twelve colours or a colour code, filled as one colour, a gradient, a mesh or your own Multi colours. */
export function AccentPicker() {
  const accent = useCielPalette((s) => s.accent);
  const setAccent = useCielPalette((s) => s.setAccent);
  const style = useCielPalette((s) => s.accentStyle);
  const setStyle = useCielPalette((s) => s.setAccentStyle);
  const multi = useCielPalette((s) => s.multiAccent);
  const setMulti = useCielPalette((s) => s.setMultiAccent);
  const [slot, setSlot] = useState(0);
  const editing = style === 'multi';
  const current = Math.min(slot, multi.length - 1);
  const shown = editing ? multi[current] ?? accent : accent;
  const [code, setCode] = useState<string | null>(null);

  const choose = (color: string) => {
    if (editing) setMulti(multi.map((c, i) => (i === current ? color : c)));
    else setAccent(color);
  };
  const typed = () => {
    const color = colorCode(code ?? '');
    if (color) choose(color);
    setCode(null);
  };

  return (
    <>
      <h2 className="mt-5 type-title-3-emphasized text-primary">Accent</h2>
      <p className="mt-1 type-callout text-secondary">Pick a colour and how it fills buttons, switches and highlights.</p>
      <div role="radiogroup" aria-label="Accent fill" className="mt-3 flex flex-wrap gap-1.5">
        {accentStyles.map((option) => (
          <button key={option.id} type="button" role="radio" aria-checked={style === option.id}
            onClick={() => setStyle(option.id)} className={pill(style === option.id)}>
            {option.label}
          </button>
        ))}
      </div>

      {editing && (
        <>
          <p className="mt-4 type-callout text-secondary">Your colours, left to right. Pick one, then choose its colour below.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {multi.map((color, i) => (
              <button key={i} type="button" aria-label={`Colour ${i + 1}, ${color}`} aria-pressed={i === current}
                onClick={() => setSlot(i)}
                className={`size-8 rounded-full border border-black/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key ${i === current ? 'outline-2 outline-offset-2 outline-primary' : 'outline-none'}`}
                style={{ backgroundColor: color }} />
            ))}
            {multi.length < MAX_MULTI && (
              <button type="button" aria-label="Add a colour" onClick={() => { setMulti([...multi, shown]); setSlot(multi.length); }}
                className="grid size-8 place-items-center rounded-full bg-quaternary text-primary hover:bg-quinary"><Plus size={14} /></button>
            )}
            {multi.length > MIN_MULTI && (
              <button type="button" aria-label="Remove this colour" onClick={() => { setMulti(multi.filter((_, i) => i !== current)); setSlot(Math.max(0, current - 1)); }}
                className="grid size-8 place-items-center rounded-full bg-quaternary text-primary hover:bg-quinary"><Trash2 size={14} /></button>
            )}
          </div>
        </>
      )}

      <div className="mt-4 flex flex-wrap gap-2.5">
        {!editing && (
          <button type="button" aria-pressed={accent === 'neutral'} onClick={() => setAccent('neutral')} className={pill(accent === 'neutral')}>
            Ciel
          </button>
        )}
        {accentSwatches.map((color) => (
          <button key={color} type="button" aria-label={color} aria-pressed={shown === color} onClick={() => choose(color)}
            className="grid size-8 place-items-center rounded-full border border-black/15 outline-none focus-visible:ring-2 focus-visible:ring-key"
            style={{ backgroundColor: color }}>
            {shown === color && <Check size={14} color="#fff" aria-hidden="true" />}
          </button>
        ))}
      </div>
      <label className="mt-4 flex items-center justify-between gap-4 type-body text-primary">
        Colour code
        <input
          value={code ?? (shown === 'neutral' ? '' : shown.toUpperCase())}
          placeholder="#2B45D8"
          spellCheck={false}
          maxLength={7}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') typed(); }}
          onBlur={typed}
          aria-invalid={code !== null && code !== '' && colorCode(code) === null}
          className="w-32 rounded-lg bg-quaternary px-3 py-1.5 font-mono type-body text-primary outline-none focus-visible:ring-2 focus-visible:ring-key aria-invalid:ring-2 aria-invalid:ring-red"
        />
      </label>
    </>
  );
}
