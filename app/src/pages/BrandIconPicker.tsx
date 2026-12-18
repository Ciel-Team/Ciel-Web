import { Check } from '@/components/icons/UiIcons';
import { BRAND_ICONS, brandIconUrl } from '@ciel/shared/brand-icons';
import { useBrandIcon } from '@/state/brandIcon';
import { settingsUi } from './settingsStyles';

export function BrandIconPicker() {
  const icon = useBrandIcon((s) => s.icon);
  const setIcon = useBrandIcon((s) => s.setIcon);
  return (
    <section className={`${settingsUi.group} mt-3 p-4`} aria-label="Ciel icon">
      <h2 className="type-title-3-emphasized text-primary">Ciel icon</h2>
      <p className="mt-1 type-callout text-secondary">Choose the desktop window and extension toolbar icon. The in-app mark follows your theme.</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {BRAND_ICONS.map((option) => (
          <button key={option.id} type="button" aria-pressed={icon === option.id} onClick={() => setIcon(option.id)}
            className={`min-w-0 rounded-xl p-2 text-start outline-none focus-visible:ring-2 focus-visible:ring-key ${icon === option.id ? 'ring-2 ring-key' : 'bg-quaternary hover:bg-quinary'}`}>
            <span className="grid h-16 place-items-center rounded-lg" style={{
              background: option.id === 'black-transparent' ? '#d9d9df' : option.id === 'white-transparent' ? '#363640' : '#777780',
            }}>
              <img src={brandIconUrl(option.id)} width={48} height={48} alt="" draggable={false} />
            </span>
            <span className="flex items-center justify-between gap-1 pt-1.5 type-callout-emphasized text-primary">
              {option.label}{icon === option.id && <Check size={14} aria-hidden="true" />}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
