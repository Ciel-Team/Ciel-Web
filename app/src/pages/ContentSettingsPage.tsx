import { useMemo, useState } from 'react';
import { Globe2, LayoutGrid, Music, RotateCcw, Radio, Sparkles } from '@/components/icons/UiIcons';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useCielAppearance } from '@/state/cielAppearance';
import { useOwnLibrary } from '@/state/ownLibrary';
import { useRadioHistory } from '@/state/radioHistory';
import { toast } from '@/state/toast';
import { PageHeader } from '@/components/PageHeader';
import { usePlayer } from '@/state/player';
import { Toggle } from './IntegrationSettings';
import { settingsUi } from './settingsStyles';
import { countryOptions, deviceCountry, useFeedCountries } from '@/state/feedCountries';
import { useAiMusic } from '@/state/aiMusic';

export function FeedCountriesSetting() {
  const countries = useFeedCountries((s) => s.countries);
  const setCountries = useFeedCountries((s) => s.setCountries);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const options = useMemo(countryOptions, []);
  const names = new Map(options.map(({ code, name }) => [code, name]));
  const filtered = options.filter(({ code, name }) =>
    `${name} ${code}`.toLowerCase().includes(search.trim().toLowerCase()));
  const toggle = (code: string) => setCountries(
    countries.includes(code) ? countries.filter((country) => country !== code) : [...countries, code],
  );
  return (
    <div className="px-4 py-3">
      <button type="button" className="flex w-full items-center gap-3 text-start" aria-expanded={open}
        aria-controls="feed-country-options" onClick={() => setOpen(!open)}>
        <span className={settingsUi.rowIcon} aria-hidden="true"><Globe2 size={18} /></span>
        <span className={settingsUi.rowText}>
          <span>Feed countries</span>
          <span className={settingsUi.rowDetail}>{countries.length
            ? countries.map((code) => names.get(code) ?? code).join(', ')
            : `Automatic · ${names.get(deviceCountry()) ?? deviceCountry()}`}</span>
        </span>
        <span className="type-callout text-secondary">{open ? 'Done' : 'Edit'}</span>
      </button>
      {open && (
        <div id="feed-country-options" className="mt-3 space-y-2">
          <p className="type-callout text-secondary">Select countries for Home, Explore and Radio. Reset returns to the device region automatically.</p>
          <button type="button" aria-label="Reset countries" disabled={!countries.length && !search}
            onClick={() => { setCountries([]); setSearch(''); }}
            className={`${settingsUi.inlineButton} inline-flex items-center gap-2 disabled:opacity-50`}>
            <RotateCcw size={15} /> Reset
          </button>
          <input aria-label="Search countries" type="search" placeholder="Search countries"
            value={search} onChange={(event) => setSearch(event.currentTarget.value)}
            className="w-full rounded-lg bg-quaternary px-3 py-2 text-primary outline-none focus-visible:ring-2 focus-visible:ring-key" />
          <div className="max-h-64 overflow-y-auto" role="group" aria-label="Countries">
            {filtered.map(({ code, name }) => (
              <label key={code} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-quaternary">
                <input type="checkbox" checked={countries.includes(code)} onChange={() => toggle(code)} className="size-4 accent-key" />
                <span className="flex-1">{name}</span><span className="type-callout text-secondary">{code}</span>
              </label>
            ))}
            {!filtered.length && <p className="p-2 type-callout text-secondary">No countries found.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Content preferences for playback and regional feeds. */
export default function ContentSettingsPage() {
  const preferMusicOnly = usePlayer((s) => s.preferMusicOnly);
  const setPreferMusicOnly = usePlayer.getState().setPreferMusicOnly;
  const hideAi = useAiMusic((s) => s.hideAll);
  const setHideAi = useAiMusic((s) => s.setHideAll);
  const hideTopPicks = useCielAppearance((s) => s.hideTopPicks);
  const setHideTopPicks = useCielAppearance((s) => s.setHideTopPicks);
  const hideMoods = useCielAppearance((s) => s.hideMoods);
  const setHideMoods = useCielAppearance((s) => s.setHideMoods);
  const [resetting, setResetting] = useState(false);
  const resetTaste = () => {
    useOwnLibrary.getState().setPicks([]);
    useRadioHistory.getState().forget();
    setResetting(false);
    toast('Music taste reset');
  };

  return (
    <div className={settingsUi.centered}>
      <PageHeader title="Content Preference" back fallback="/settings" />
      <div className={settingsUi.body}>
        <section className={settingsUi.group}>
          <FeedCountriesSetting />
          <Toggle
            label="Hide AI music"
            detail="Hide songs labeled Made with AI or named as AI. Reporting a song always hides its artist."
            icon={<Sparkles size={18} />}
            checked={hideAi}
            onChange={setHideAi}
          />
          <Toggle
            label="Prefer Music Only"
            detail="Music videos play their catalogue song, without the picture. Off in Listen Together, where everyone hears the same cut."
            icon={<Music size={18} />}
            checked={preferMusicOnly}
            onChange={setPreferMusicOnly}
          />
        </section>
        <section className={`${settingsUi.group} mt-3`}>
          <Toggle label="Hide Top Picks" detail="Home starts with your shelves." icon={<LayoutGrid size={18} />}
            checked={hideTopPicks} onChange={setHideTopPicks} />
          <Toggle label="Hide moods" detail="No mood buttons on Home." icon={<Radio size={18} />}
            checked={hideMoods} onChange={setHideMoods} />
          <button type="button" className={`${settingsUi.controlRow} w-full text-start`} onClick={() => setResetting(true)}>
            <span className={settingsUi.rowIcon} aria-hidden="true"><RotateCcw size={18} /></span>
            <span className={settingsUi.rowText}>
              <span>Reset music taste</span>
              <span className={settingsUi.rowDetail}>Forget the artists you picked and your recent radio stations, so Top picks starts again.</span>
            </span>
          </button>
        </section>
        {resetting && (
          <ConfirmDialog title="Reset your music taste?" confirmLabel="Reset" onConfirm={resetTaste} onCancel={() => setResetting(false)}>
            This can’t be undone. Ciel forgets the artists you picked and your recent radio stations. Your likes, saves and follows stay.
          </ConfirmDialog>
        )}
      </div>
    </div>
  );
}
