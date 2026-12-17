import { PageHeader } from '@/components/PageHeader';
import { CalendarDays, Sparkles } from 'lucide-react';
import { LinkRow } from './SettingsPage';
import { settingsUi } from './settingsStyles';

export default function IntelligenceSettingsPage() {
  return <div className={settingsUi.centered}>
    <PageHeader title="Ciel Intelligence" back fallback="/settings" />
    <div className={settingsUi.body}>
      <section className={settingsUi.group}>
        <LinkRow to="/studio" icon={<span className="grid size-6 place-items-center text-key"><Sparkles size={20} /></span>}
          title="Playlist Studio" value="Create and edit playlists" />
        <LinkRow to="/studio/year-by-year" icon={<span className="grid size-6 place-items-center text-key"><CalendarDays size={20} /></span>}
          title="Year by Year" value="Build a playlist one year at a time" />
      </section>
    </div>
  </div>;
}
