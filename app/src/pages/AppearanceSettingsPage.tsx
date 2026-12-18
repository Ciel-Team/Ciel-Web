import { lazy, Suspense, useEffect, useState } from 'react';
import { AudioLines, Check, ChevronRight, Gauge, Layers, Link2, Palette, PenTool, Quote, ShieldCheck } from '@/components/icons/UiIcons';
import { config } from '@/config';
import { PageHeader } from '@/components/PageHeader';
import { useAppleSettings, type MotionQuality } from '@/data/apple/motionArt';
import {
  checkSignatureHealth,
  DEFAULT_SIGNATURE_API_URL,
  fetchArtistSignature,
  isValidSignatureApiUrl,
  normalizeSignatureApiUrl,
  useArtistSignatureSettings,
} from '@/data/artistSignature';
import { useExtension } from '@/extension/useExtension';
import { queryClient } from '@/lib/queryClient';
import { useLyricsSettings } from '@/lyrics/settings';
import { AppleMusicToggles, LyricSourcesAccess, Toggle } from './IntegrationSettings';
import { settingsUi } from './settingsStyles';
import { BrandIconPicker } from './BrandIconPicker';
import { useUi, type FullScreenTheme, type ThemePreference } from '@/state/ui';
import { useCielAppearance } from '@/state/cielAppearance';
import { accents, palettes, useCielPalette } from '@/state/cielPalette';

const LyricsSettings = lazy(() => import('@/shell/LyricsSettings').then((m) => ({ default: m.LyricsSettings })));

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
];

const FULLSCREEN_THEME_OPTIONS: { value: FullScreenTheme; label: string }[] = [
  { value: 'simple', label: 'Simple' },
  { value: 'glassy', label: 'Glassy' },
];

const MOTION_QUALITY_OPTIONS: { value: MotionQuality; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'high', label: 'High' },
  { value: 'low', label: 'Low' },
];

function SegmentedPills<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex flex-none items-center gap-0.5 rounded-pill bg-quaternary p-[3px]"
    >
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`rounded-pill px-3 py-1 type-callout-emphasized transition-[background-color,color,box-shadow] duration-150 ${
              active
                ? 'bg-page text-primary shadow-[0_1px_4px_rgb(0_0_0/0.22)]'
                : 'text-secondary hover:text-primary'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Artist Signatures toggle + inline API URL editor mirroring Android's SignatureApiEditor. */
function ArtistSignatureSettings() {
  const { enabled, apiUrl, setEnabled, setApiUrl } = useArtistSignatureSettings();
  const [draft, setDraft] = useState(apiUrl);
  const [busy, setBusy] = useState(false);
  const [testArtist, setTestArtist] = useState('');
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    setDraft(apiUrl);
  }, [apiUrl]);

  const verify = async (saveOnSuccess: boolean) => {
    const normalized = normalizeSignatureApiUrl(draft);
    if (!isValidSignatureApiUrl(normalized)) {
      setStatus({ text: 'Enter a valid http:// or https:// URL.', ok: false });
      return;
    }
    setBusy(true);
    setStatus(null);
    const ok = await checkSignatureHealth(normalized);
    setBusy(false);
    setStatus({
      text: ok ? 'Connected' : 'Could not reach the API at that URL',
      ok,
    });
    if (ok && saveOnSuccess) {
      setApiUrl(normalized);
      void queryClient.invalidateQueries({ queryKey: ['artist-signature'] });
    }
  };

  const testLookup = async () => {
    const base = normalizeSignatureApiUrl(draft);
    if (!isValidSignatureApiUrl(base) || !testArtist.trim()) return;
    setBusy(true);
    setStatus(null);
    try {
      const signature = await fetchArtistSignature(testArtist, base);
      setStatus(signature
        ? { text: 'Signature found for this artist.', ok: true }
        : { text: 'The API returned no usable signature for this artist.', ok: false });
    } catch (error) {
      setStatus({ text: error instanceof Error ? error.message : 'Signature lookup failed.', ok: false });
    } finally { setBusy(false); }
  };
  const resetUrl = () => {
    setApiUrl(DEFAULT_SIGNATURE_API_URL);
    setDraft(DEFAULT_SIGNATURE_API_URL);
    setStatus(null);
    void queryClient.invalidateQueries({ queryKey: ['artist-signature'] });
  };

  return (
    <>
      <Toggle
        label="Artist Signatures"
        detail="Shows a handwritten signature when Apple Music has no title logo."
        icon={<PenTool size={18} />}
        checked={enabled}
        onChange={setEnabled}
      />
      {enabled && (
        <div className="relative flex flex-col items-stretch gap-2 px-4 py-[11px] hairline-[16px]">
          <div className="flex items-center gap-2">
            <span className={settingsUi.rowIcon} aria-hidden="true"><Link2 size={18} /></span>
            <input
              type="url"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setStatus(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !busy && draft.trim()) void verify(true);
              }}
              placeholder="https://signatures.example.com"
              aria-label="Signature API URL"
              className={settingsUi.inputWide}
            />
            <div className="flex flex-none items-center gap-2">
              <button
                type="button"
                disabled={busy || !draft.trim()}
                onClick={() => void verify(false)}
                className={settingsUi.secondaryButton}
              >
                {busy ? 'Testing…' : 'Test'}
              </button>
              <button
                type="button"
                disabled={busy || !draft.trim()}
                onClick={() => void verify(true)}
                className={settingsUi.primaryButton}
              >
                Save
              </button>
              {apiUrl !== DEFAULT_SIGNATURE_API_URL && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={resetUrl}
                  className={settingsUi.secondaryButton}
                >
                  Restore default
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 pl-8">
            <input type="text" value={testArtist} onChange={(e) => setTestArtist(e.currentTarget.value)}
              placeholder="Artist name to test" aria-label="Artist name to test" className={settingsUi.inputWide} />
            <button type="button" disabled={busy || !draft.trim() || !testArtist.trim()}
              onClick={() => void testLookup()} className={settingsUi.secondaryButton}>Test artist</button>
          </div>
          <p className="pl-8 type-callout text-secondary">The default service uses Ciel addon authorization. Some artists have no signature. Apple Music logos take priority in the page header.</p>          {status && (
            <p role="status" className={`pl-8 type-callout ${status.ok ? 'text-green' : 'text-destructive'}`}>
              {status.text}
            </p>
          )}
        </div>
      )}
    </>
  );
}

/** Appearance: theme, artwork and lyric sources. */
export default function AppearanceSettingsPage() {
  const palette = useCielPalette((s) => s.palette);
  const setPalette = useCielPalette((s) => s.setPalette);
  const accent = useCielPalette((s) => s.accent);
  const setAccent = useCielPalette((s) => s.setAccent);
  const liveBackground = useCielAppearance((s) => s.liveBackground);
  const setLiveBackground = useCielAppearance((s) => s.setLiveBackground);
  const extension = useExtension();
  const present = extension.state === 'present';
  const [lyrics, setLyrics] = useState(false);
  const theme = useUi((s) => s.theme);
  const setTheme = useUi((s) => s.setTheme);
  const fullScreenTheme = useUi((s) => s.fullScreenTheme);
  const setFullScreenTheme = useUi((s) => s.setFullScreenTheme);
  const motion = useAppleSettings((s) => s.motion);
  const motionQuality = useAppleSettings((s) => s.motionQuality);
  const setMotionQuality = useAppleSettings((s) => s.setMotionQuality);
  const { preferSyllables, setPreferSyllables } = useLyricsSettings();

  return (
    <div className={settingsUi.centered}>
      <PageHeader title="Appearance" back fallback="/settings" />
      <div className={settingsUi.body}>
        <section className={settingsUi.group}>
          <Toggle
            label="Live background"
            detail="Animate the Ciel background throughout the app."
            icon={<Layers size={18} />}
            checked={liveBackground}
            onChange={setLiveBackground}
          />
          <div className={`${settingsUi.row} gap-4`}>
            <span className={settingsUi.rowIcon} aria-hidden="true"><Palette size={18} /></span>
            <span className={settingsUi.rowLabel}>Theme</span>
            <SegmentedPills label="Theme" value={theme} options={THEME_OPTIONS} onChange={setTheme} />
          </div>
        </section>

        <BrandIconPicker />

        <section className={`${settingsUi.group} mt-3 p-4`} aria-label="Ciel colors">
          <h2 className="type-title-3-emphasized text-primary">Color theme</h2>
          <p className="mt-1 type-callout text-secondary">Choose the colors of the app surfaces.</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {palettes.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={palette === option.id}
                onClick={() => setPalette(option.id)}
                className={`min-w-0 rounded-xl p-1.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-key ${palette === option.id ? 'ring-2 ring-key' : 'bg-quaternary hover:bg-quinary'}`}
              >
                <span className="block h-12 rounded-lg border border-white/15" style={{ background: `linear-gradient(150deg, ${option.colors.join(', ')})` }} />
                <span className="flex items-center justify-between gap-1 px-1 pt-1.5 type-callout-emphasized text-primary">
                  {option.label}{palette === option.id && <Check size={14} aria-hidden="true" />}
                </span>
              </button>
            ))}
          </div>
          <h2 className="mt-5 type-title-3-emphasized text-primary">Accent buttons</h2>
          <p className="mt-1 type-callout text-secondary">Set the color of buttons, highlights and focus indicators.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {accents.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={accent === option.id}
                onClick={() => setAccent(option.id)}
                className={`inline-flex items-center gap-2 rounded-pill px-3 py-2 type-callout-emphasized text-primary outline-none focus-visible:ring-2 focus-visible:ring-key ${accent === option.id ? 'ring-2 ring-key' : 'bg-quaternary hover:bg-quinary'}`}
              >
                <span className="grid size-4 place-items-center rounded-full border border-black/15" style={{ backgroundColor: option.color }}>
                  {accent === option.id && <Check size={12} color="#111" aria-hidden="true" />}
                </span>
                {option.label}
              </button>
            ))}
          </div>
        </section>

        <section className={`${settingsUi.group} mt-3`}>
          <AppleMusicToggles />
          {motion && (
            <div className={`${settingsUi.row} gap-4`}>
              <span className={settingsUi.rowIcon} aria-hidden="true"><Gauge size={18} /></span>
              <span className={settingsUi.rowText}>
                <span>Animated Artwork Quality</span>
                <span className={settingsUi.rowDetail}>Auto adjusts to your connection speed; High uses max quality with fallback.</span>
              </span>
              <SegmentedPills
                label="Animated Artwork Quality"
                value={motionQuality}
                options={MOTION_QUALITY_OPTIONS}
                onChange={setMotionQuality}
              />
            </div>
          )}
          <div className={`${settingsUi.row} gap-4`}>
            <span className={settingsUi.rowIcon} aria-hidden="true"><Layers size={18} /></span>
            <span className={settingsUi.rowLabel}>Full Screen Theme</span>
            <SegmentedPills
              label="Full Screen Theme"
              value={fullScreenTheme}
              options={FULLSCREEN_THEME_OPTIONS}
              onChange={setFullScreenTheme}
            />
          </div>
        </section>

        {!config.desktop && (
          <section className={`${settingsUi.group} mt-3`}>
            <div className={settingsUi.integration}>
              <span className={settingsUi.rowIcon} aria-hidden="true"><ShieldCheck size={18} /></span>
              <span className={settingsUi.integrationName}>Lyric Sources Access</span>
              {present ? <LyricSourcesAccess /> : <span className={settingsUi.value}>Needs the extension</span>}
            </div>
          </section>
        )}

        <section className={`${settingsUi.group} mt-3`}>
          <ArtistSignatureSettings />
          <button
            type="button"
            className={`${settingsUi.controlRow} w-full text-start`}
            onClick={() => setLyrics(true)}
          >
            <span className={settingsUi.rowIcon} aria-hidden="true"><Quote size={18} /></span>
            <span className={settingsUi.rowText}>
              <span>Lyric Sources</span>
              <span className={settingsUi.rowDetail}>Order and enabled providers</span>
            </span>
            <ChevronRight size={16} className={settingsUi.chevron} />
          </button>
        </section>

        <section className={`${settingsUi.group} mt-3`}>
          <Toggle
            label="Prefer syllable timing"
            detail="Keep looking past a line-timed answer for a word-timed one."
            icon={<AudioLines size={18} />}
            checked={preferSyllables}
            onChange={setPreferSyllables}
          />
        </section>
      </div>
      {lyrics && (
        <Suspense fallback={null}>
          <LyricsSettings onClose={() => setLyrics(false)} />
        </Suspense>
      )}
    </div>
  );
}
