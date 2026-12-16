import { AudioLines } from 'lucide-react';
import { desktop, useExclusiveCapabilities } from '@/desktop';
import { usePlayer } from '@/state/player';
import { Toggle } from './IntegrationSettings';
import { settingsUi } from './settingsStyles';

/** The native addon is available on Windows when WASAPI support is built. */
export function ExclusiveAudioPanel() {
  const caps = useExclusiveCapabilities();
  const enabled = usePlayer((s) => s.bitPerfectAudio);
  const setEnabled = usePlayer((s) => s.setBitPerfectAudio);
  if (desktop?.platform !== 'win32' || !desktop.exclusiveAudio) return null;
  return (
    <section className={settingsUi.group}>
      <Toggle
        label="Exclusive audio"
        detail="Use WASAPI Exclusive for direct lossless streams on an external wired output."
        icon={<AudioLines size={18} />}
        checked={enabled && Boolean(caps.data?.supported)}
        disabled={!caps.data?.supported}
        onChange={setEnabled}
      />
      <p className={settingsUi.footer}>
        {caps.data && !caps.data.supported
          ? caps.data.reason ?? 'The native audio engine is unavailable.'
          : 'Exclusive output bypasses app volume, effects, Crossfade and Automix. Other streams use shared output when exclusive playback is unavailable.'}
      </p>
    </section>
  );
}
