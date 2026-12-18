import type { ChangeEventHandler } from 'react';

interface LevelSliderProps {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  label: string;
  valueText?: string;
  disabled?: boolean;
  title?: string;
  tabIndex?: number;
  className?: string;
  centered?: boolean;
}

/** The volume track, with a larger native range hit area for pointer and keyboard input. */
export function LevelSlider({ min, max, step, value, onChange, label, valueText, disabled, title, tabIndex, className = '', centered }: LevelSliderProps) {
  const fraction = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  const start = centered ? 0.5 : 0;
  const left = Math.min(start, fraction) * 100;
  const width = Math.abs(fraction - start) * 100;
  const handleChange: ChangeEventHandler<HTMLInputElement> = (event) => onChange(Number(event.currentTarget.value));
  return (
    <span className={`group/level relative flex h-8 min-w-0 items-center ${className}`} data-disabled={disabled || undefined}>
      <span aria-hidden="true" className="relative h-1 w-full overflow-hidden rounded-pill bg-quaternary transition-[height] duration-120 ease-in-out group-hover/level:h-2 group-has-[:active]/level:h-2 group-has-[:focus-visible]/level:outline-2 group-has-[:focus-visible]/level:outline-offset-2 group-has-[:focus-visible]/level:outline-key motion-reduce:transition-none">
        <span className="absolute inset-y-0 bg-secondary transition-[background-color] duration-120 ease-in-out group-hover/level:bg-primary group-has-[:active]/level:bg-primary motion-reduce:transition-none" style={{ left: `${left}%`, width: `${width}%` }} />
        {centered && <span className="absolute inset-y-0 left-1/2 w-px bg-secondary" />}
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={handleChange}
        aria-label={label} aria-valuetext={valueText} disabled={disabled} title={title} tabIndex={tabIndex}
        className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed" />
    </span>
  );
}
