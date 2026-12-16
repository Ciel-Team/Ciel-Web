import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft, Camera, Check, UserRound } from 'lucide-react';
import { parseCielBackup, type PrefValue } from '@ciel/shared/replay';
import { useCielAccount } from '@/account/cielAccount';
import { LogoMark } from '@/components/icons/LogoMark';
import { LiquidSwitch } from '@/components/LiquidSwitch';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useYtAuth, useSetConnected } from '@/extension/useYtAuth';
import { desktop } from '@/desktop';
import { useAppleSettings } from '@/data/apple/motionArt';
import { useSpotifySettings } from '@/data/spotify/canvas';
import { setDownloadSettings, useDownloadSettings, type DownloadQuality } from '@/playback/download';
import { CROSSFADE_CHOICES, usePlayer } from '@/state/player';
import { useUi, type ThemePreference } from '@/state/ui';
import { WindowControls } from '@/shell/WindowControls';
import { AppLockSettings } from '@/security/AppLockSettings';
import { applyPortableSettings } from './backup';
import { finishOnboarding, RETURN_KEY } from './gate';
import { NAME_LIMIT, photoData, readIdentity, saveIdentity } from './identity';
import { MotionBackground } from '@/shell/MotionBackground';

const STEPS = ['name', 'connect', 'downloads', 'playback', 'appLock', 'content', 'appearance', 'import'] as const;
type Step = typeof STEPS[number];
const DRAFT = 'ciel:onboarding-draft';
const primary = 'rounded-full bg-white px-6 py-3 text-center font-semibold text-black hover:bg-white/90 disabled:opacity-40';
const secondary = 'rounded-full border border-white/20 bg-white/10 px-6 py-3 text-center font-semibold text-white hover:bg-white/15 disabled:opacity-40';
const field = 'w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-white outline-none focus:border-white/60';

function draft(): { step: Step; name: string; avatar: string | null; photoChanged: boolean } {
  const local = readIdentity();
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT) ?? 'null') as Partial<ReturnType<typeof draft>> | null;
    return {
      step: saved?.step && STEPS.includes(saved.step) ? saved.step : 'name',
      name: typeof saved?.name === 'string' ? saved.name.slice(0, NAME_LIMIT) : local.name,
      avatar: typeof saved?.avatar === 'string' ? saved.avatar : local.avatar,
      photoChanged: saved?.photoChanged === true,
    };
  } catch {
    return { step: 'name', ...local, photoChanged: false };
  }
}

function Row({ label, detail, children }: { label: string; detail?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-4 last:border-0">
      <div className="min-w-0">
        <div className="font-semibold">{label}</div>
        {detail && <div className="mt-1 text-sm text-white/65">{detail}</div>}
      </div>
      {children}
    </div>
  );
}

function Choice({ label, value, options, onChange }: {
  label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void;
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
      className="max-w-[45%] rounded-lg border border-white/20 bg-[#25252b] px-3 py-2 text-white">
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export default function OnboardingPage() {
  const navigate = useNavigate();
  const [initial] = useState(draft);
  const [step, setStep] = useState<Step>(initial.step);
  const [name, setName] = useState(initial.name);
  const [avatar, setAvatar] = useState(initial.avatar);
  const [photoChanged, setPhotoChanged] = useState(initial.photoChanged);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<Record<string, PrefValue> | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const backupInput = useRef<HTMLInputElement>(null);
  const seenAccount = useRef<string | null>(null);
  const account = useCielAccount();
  const yt = useYtAuth();
  const connect = useSetConnected();
  const player = usePlayer();
  const download = useDownloadSettings((s) => s.quality);
  const ui = useUi();
  const apple = useAppleSettings();
  const spotify = useSpotifySettings();
  const connected = yt.state === 'ready' && yt.auth.signedIn && yt.auth.connected;
  const pages = STEPS.filter((p) => p !== 'connect' || !connected || step === 'connect');
  const index = pages.indexOf(step);

  useEffect(() => {
    sessionStorage.setItem(DRAFT, JSON.stringify({ step, name, avatar, photoChanged }));
  }, [step, name, avatar, photoChanged]);

  useEffect(() => {
    const user = account.session?.user;
    if (!user || seenAccount.current === user.id) return;
    seenAccount.current = user.id;
    if (step === 'name') {
      setName(user.name.slice(0, NAME_LIMIT));
      if (!photoChanged) setAvatar(user.avatar ?? null);
    }
  }, [account.session, step, photoChanged]);

  useEffect(() => {
    if (step === 'connect' && connected) setStep('downloads');
  }, [step, connected]);

  const go = (next: Step) => { setMessage(''); setStep(next); };
  const next = () => {
    const following = pages[index + 1];
    if (following) go(following);
  };
  const back = () => {
    const previous = pages[index - 1];
    if (previous) go(previous);
  };
  const saveName = async () => {
    const chosen = name.trim();
    if (!chosen || busy) return;
    setBusy(true);
    setMessage('');
    try {
      if (account.session) await account.updateIdentity(chosen, photoChanged ? avatar : undefined);
      saveIdentity({ name: chosen, avatar });
      setName(chosen);
      next();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not save your name.');
    } finally { setBusy(false); }
  };
  const finish = () => {
    finishOnboarding();
    sessionStorage.removeItem(DRAFT);
    const destination = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    navigate(destination?.startsWith('/') && !destination.startsWith('//') && !destination.startsWith('/onboarding') ? destination : '/home', { replace: true });
  };
  const importDesktop = async () => {
    if (!desktop?.replay) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await desktop.replay.importBackup();
      if (result.error) setMessage(result.error);
      else if (result.imported) {
        const count = result.settings ? applyPortableSettings(result.settings) : 0;
        setMessage(`Backup restored. ${count} settings applied, ${result.months} listening months imported.`);
      }
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not import that backup.'); }
    finally { setBusy(false); }
  };
  const readBackup = async (file: File) => {
    try {
      if (file.size > 100 * 1024 * 1024) throw new Error('That backup is too large.');
      const raw = JSON.parse(await file.text()) as { app?: unknown };
      if (raw.app !== 'ciel') throw new Error('Choose a Ciel backup.');
      const { file: parsed } = parseCielBackup(raw);
      if (!Object.keys(parsed.settings).length) throw new Error('This backup has no settings to import.');
      setPending(parsed.settings);
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not read that backup.'); }
  };

  const titles: Record<Step, string> = {
    name: 'Welcome to Ciel', connect: 'Connect YouTube Music', downloads: 'Downloads',
    playback: 'Playback', appLock: 'App lock', content: 'What you see', appearance: 'Appearance', import: 'Bring your settings',
  };
  const card = 'overflow-hidden rounded-2xl border border-white/15 bg-black/35 backdrop-blur-xl';
  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[#080b15] text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <MotionBackground />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_25%,rgba(3,8,22,0.45),rgba(2,4,12,0.88))]" />
      </div>
      {desktop && <div className="absolute inset-x-0 top-0 h-8" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties} />}
      <WindowControls />
      <main className="relative mx-auto flex min-h-0 w-full max-w-[560px] flex-1 flex-col px-6 pt-12 pb-6 sm:px-8">
        <header className="mb-5 flex min-h-9 items-center justify-between">
          {step !== 'name' ? (
            <button type="button" onClick={back} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-sm" aria-label="Back">
              <ArrowLeft size={16} /> Back
            </button>
          ) : <LogoMark size={36} />}
          <span className="text-xs text-white/60" aria-label={`Step ${index + 1} of ${pages.length}`}>{index + 1} / {pages.length}</span>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto pb-4">
          <h1 className="mb-4 text-4xl font-bold tracking-tight">{titles[step]}</h1>
          {step === 'name' && (
            <form id="onboarding-name" onSubmit={(e) => { e.preventDefault(); void saveName(); }} className="space-y-4">
              <p className="text-white/70">Choose the name and photo you’d like to use in Ciel.</p>
              <button type="button" onClick={() => photoInput.current?.click()} className="flex items-center gap-3 text-sm">
                <span className="relative grid size-20 place-items-center overflow-hidden rounded-full bg-white/15">
                  {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" /> : <UserRound size={32} />}
                </span>
                <Camera size={17} /> {avatar ? 'Change photo' : 'Add photo (optional)'}
              </button>
              <input ref={photoInput} type="file" accept="image/*" hidden onChange={(e) => {
                const file = e.target.files?.[0]; e.target.value = '';
                if (file) void photoData(file).then((data) => { setAvatar(data); setPhotoChanged(true); setMessage(''); },
                  (error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not read that photo.'));
              }} />
              {avatar && <button type="button" className="text-sm text-white/70 underline" onClick={() => { setAvatar(null); setPhotoChanged(true); }}>Remove photo</button>}
              <label className="block space-y-2">
                <span className="text-sm font-semibold">Your name</span>
                <input className={field} value={name} maxLength={NAME_LIMIT} placeholder="Enter your name" autoComplete="nickname"
                  onChange={(e) => setName(e.target.value.slice(0, NAME_LIMIT))} required />
              </label>
              {!account.session && <div className="space-y-2">
                <p className="text-sm text-white/65">Have a Ciel account? Sign in to use its profile.</p>
                {account.providers?.map((provider) => <button key={provider} type="button" disabled={account.busy}
                  className="mr-2 text-sm font-semibold underline" onClick={() => void account.signIn(provider)}>
                  Continue with {provider === 'google' ? 'Google' : 'Discord'}
                </button>)}
              </div>}
              {account.error && <p role="alert" className="text-sm text-red-300">{account.error}</p>}
            </form>
          )}
          {step === 'connect' && <div className="space-y-4 text-white/75">
            <p>Connect your YouTube Music account for your library and recommendations. You can skip this step.</p>
            {yt.state === 'checking' ? <p>Checking your connection…</p> : yt.state === 'unavailable' ? (
              <p>Install the Ciel extension to connect YouTube Music in your browser.</p>
            ) : yt.auth.browserSignedIn && !yt.auth.connected ? (
              <button className={secondary} disabled={connect.isPending} onClick={() => connect.mutate(true)}>Link YouTube Music</button>
            ) : (
              <button className={primary} onClick={() => window.open('https://accounts.google.com/ServiceLogin?service=youtube&continue=https://music.youtube.com/', '_blank', 'noreferrer')}>Sign in with Google</button>
            )}
            {connect.isError && <p role="alert">Could not connect YouTube Music. Try again.</p>}
          </div>}
          {step === 'downloads' && <div className={card}>
            <Row label="Download quality" detail="Choose the preferred quality for saved songs.">
              <Choice label="Download quality" value={download} options={[
                { value: 'auto', label: 'Auto' }, { value: 'high', label: 'High' }, { value: 'lossless', label: 'Lossless' },
              ]} onChange={(v) => setDownloadSettings({ quality: v as DownloadQuality })} />
            </Row>
          </div>}
          {step === 'playback' && <div className={card}>
            <Row label="AutoPlay" detail="Keep playing similar music when the queue ends.">
              <LiquidSwitch checked={player.autoplay} onChange={player.setAutoplay} />
            </Row>
            <Row label="Crossfade">
              <Choice label="Crossfade" value={String(player.crossfadeSec)} options={CROSSFADE_CHOICES.map((v) => ({ value: String(v), label: v ? `${v} seconds` : 'Off' }))}
                onChange={(v) => player.setCrossfade(Number(v))} />
            </Row>
            <Row label="Technical details"><LiquidSwitch checked={player.showNerdStats} onChange={player.setShowNerdStats} /></Row>
          </div>}
          {step === 'appLock' && <AppLockSettings />}
          {step === 'content' && <div className={card}>
            <Row label="Play songs, not music videos" detail="Use the catalogue song when a video is available.">
              <LiquidSwitch checked={player.preferMusicOnly} onChange={player.setPreferMusicOnly} />
            </Row>
          </div>}
          {step === 'appearance' && <div className={card}>
            <Row label="Theme"><Choice label="Theme" value={ui.theme} options={[
              { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }, { value: 'light', label: 'Light' },
            ]} onChange={(v) => ui.setTheme(v as ThemePreference)} /></Row>
            <Row label="Artist images" detail="Use Apple Music artist artwork when available.">
              <LiquidSwitch checked={apple.artistArt} onChange={apple.setArtistArt} />
            </Row>
            <Row label="Moving covers" detail="Show animated artwork when available.">
              <LiquidSwitch checked={apple.motion} onChange={apple.setMotion} />
            </Row>
            <Row label="Motion background" detail="Animate the app background.">
              <LiquidSwitch checked={ui.motionBackground} onChange={ui.setMotionBackground} />
            </Row>
            <Row label="Spotify Canvas"><LiquidSwitch checked={spotify.canvas} onChange={spotify.setCanvas} /></Row>
          </div>}
          {step === 'import' && <div className="space-y-4">
            <p className="text-white/75">Import a Ciel backup to bring supported settings over from another device.</p>
            <button type="button" className={secondary} disabled={busy} onClick={() => desktop?.replay ? void importDesktop() : backupInput.current?.click()}>
              {busy ? 'Importing…' : 'Import backup'}
            </button>
            <input ref={backupInput} type="file" accept=".json,application/json" hidden onChange={(e) => {
              const file = e.target.files?.[0]; e.target.value = ''; if (file) void readBackup(file);
            }} />
          </div>}
          {message && <p role="status" className="mt-4 text-sm text-white/85">{message}</p>}
        </div>
        <footer className="space-y-3 pt-4">
          {step !== 'name' && step !== 'connect' && step !== 'import' && <p className="text-sm text-white/60">You can change these settings later.</p>}
          {step === 'name' ? (
            <button type="submit" form="onboarding-name" disabled={!name.trim() || busy} className={`w-full ${primary}`}>{busy ? 'Saving…' : 'Next'}</button>
          ) : step === 'connect' ? (
            <button type="button" className={`w-full ${secondary}`} onClick={() => go('downloads')}>Skip for now</button>
          ) : step === 'import' ? (
            <button type="button" className={`w-full ${primary}`} onClick={finish}><Check size={17} className="mr-2 inline" />Start using Ciel</button>
          ) : <button type="button" className={`w-full ${primary}`} onClick={next}>Next</button>}
        </footer>
      </main>
      {pending && <ConfirmDialog title="Import settings?" confirmLabel="Apply" onCancel={() => setPending(null)}
        onConfirm={() => {
          const count = applyPortableSettings(pending);
          setPending(null);
          setMessage(`Imported ${count} supported settings.`);
        }}>Supported settings in this backup will be applied to this device.</ConfirmDialog>}
    </div>
  );
}
