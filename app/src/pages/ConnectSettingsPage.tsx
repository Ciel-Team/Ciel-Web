import { PageHeader } from '@/components/PageHeader';
import { LinkSettings } from '@/link/LinkSettings';
import { settingsUi } from './settingsStyles';

export default function ConnectSettingsPage() {
  return <div className={settingsUi.centered}>
    <PageHeader title="Ciel Connect" back fallback="/settings" />
    <div className={settingsUi.body}><LinkSettings /></div>
  </div>;
}
