import { useEffect } from 'react';
import { AudioLines, ChevronLeft, Sparkles } from '@/components/icons/UiIcons';
import { useSetConnected, useYtAuth } from '@/extension/useYtAuth';
import { AccentPicker, pill } from '@/pages/AccentPicker';
import { Toggle } from '@/pages/IntegrationSettings';
import { settingsUi } from '@/pages/settingsStyles';
import { useAiMusic } from '@/state/aiMusic';
import { usePlayer } from '@/state/player';
import { useUi, type ThemePreference } from '@/state/ui';
import { SIGN_IN_URL } from './AccountButton';

/** One of the crossfade lengths Playback settings offers; Android's switch uses 5 s. */
const CROSSFADE_SECONDS = 6;
const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function Back({ onBack }: { onBack: () => void }) {
  return <button type="button" className="ciel-artists-back" aria-label="Back" onClick={onBack}><ChevronLeft size={20} /></button>;
}

/** Android's "Link your YouTube account" page; moves on by itself once signed in. */
export function WelcomeConnect({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const status = useYtAuth();
  const connect = useSetConnected();
  const auth = status.state === 'ready' ? status.auth : null;
  const signedIn = !!auth?.active;
  useEffect(() => { if (signedIn) onNext(); }, [signedIn, onNext]);
  // Signed in to Google but not yet to YouTube Music: one more step, as in the account menu.
  const linkable = !!auth?.browserSignedIn && !auth.connected;
  return (
    <section className="ciel-welcome-content ciel-artists" aria-labelledby="connect-title">
      <Back onBack={onBack} />
      <h1 id="connect-title">Link your YouTube account</h1>
      <p>Bring over your library, playlists and mixes, and listen along with friends.</p>
      <button className="ciel-enter" type="button" disabled={connect.isPending}
        onClick={() => (linkable ? connect.mutate(true) : window.open(SIGN_IN_URL, '_blank', 'noreferrer'))}>
        {linkable ? 'Connect YouTube Music' : 'Sign in with Google'}
      </button>
      <button className="ciel-later" type="button" onClick={onNext}>Not now</button>
    </section>
  );
}

/** Android's "Make Ciel yours", with the accent added: theme, accent, crossfade and AI music. */
export function WelcomeTaste({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const theme = useUi((s) => s.theme);
  const setTheme = useUi((s) => s.setTheme);
  const crossfade = usePlayer((s) => s.crossfadeSec);
  const hideAi = useAiMusic((s) => s.hideAll);
  return (
    <section className="ciel-welcome-content ciel-artists" aria-labelledby="taste-title">
      <Back onBack={onBack} />
      <h1 id="taste-title">Make Ciel yours</h1>
      <div className="ciel-taste-body">
        <h2 className="type-title-3-emphasized text-primary">Appearance</h2>
        <div role="radiogroup" aria-label="Appearance" className="mt-3 flex flex-wrap gap-1.5">
          {THEMES.map((option) => (
            <button key={option.value} type="button" role="radio" aria-checked={theme === option.value}
              onClick={() => setTheme(option.value)} className={pill(theme === option.value)}>{option.label}</button>
          ))}
        </div>
        <AccentPicker />
        <section className={settingsUi.group}>
          <Toggle label="Crossfade" detail="Fades each song into the next" icon={<AudioLines size={18} />}
            checked={crossfade > 0} onChange={(on) => usePlayer.getState().setCrossfade(on ? CROSSFADE_SECONDS : 0)} />
          <Toggle label="Hide AI music" detail="Keep AI-made songs out of your feed" icon={<Sparkles size={18} />}
            checked={hideAi} onChange={(on) => useAiMusic.getState().setHideAll(on)} />
        </section>
      </div>
      <div className="ciel-taste-footer">Change these any time in Settings.</div>
      <button className="ciel-enter" type="button" onClick={onNext}>Next</button>
    </section>
  );
}
