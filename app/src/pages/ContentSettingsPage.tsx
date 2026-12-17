import { Music, Sparkles } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { usePlayer } from '@/state/player';
import { useAiMusic } from '@/state/aiMusic';
import { Toggle } from './IntegrationSettings';
import { settingsUi } from './settingsStyles';

/** Content preference: music-only playback. */
export default function ContentSettingsPage() {
  const preferMusicOnly = usePlayer((s) => s.preferMusicOnly);
  const setPreferMusicOnly = usePlayer.getState().setPreferMusicOnly;
  const hideAi = useAiMusic((s) => s.hideAll);
  const setHideAi = useAiMusic((s) => s.setHideAll);

  return (
    <div className={settingsUi.centered}>
      <PageHeader title="What you see" back fallback="/settings" />
      <div className={settingsUi.body}>
        <section className={settingsUi.group}>
          <Toggle label="Hide AI music" detail="Keeps songs YouTube labels Made with AI and songs named as AI out of Home and autoplay. Songs you report as AI stay hidden either way." icon={<Sparkles size={18} />} checked={hideAi} onChange={setHideAi} />
          <Toggle
            label="Play songs, not music videos"
            detail="Music videos play their catalogue song, without the picture. Off in Listen Together, where everyone hears the same cut."
            icon={<Music size={18} />}
            checked={preferMusicOnly}
            onChange={setPreferMusicOnly}
          />
        </section>
      </div>
    </div>
  );
}
