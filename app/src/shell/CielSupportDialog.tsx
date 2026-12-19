import { CielCommunityLinks } from '@/components/CielCommunityLinks';
import { Dialog, DialogButton } from '@/components/Dialog';

export function CielSupportDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Support Ciel" description="Support Ciel, visit the website, or join the Discord Server."
      onClose={onClose} actions={<DialogButton onClick={onClose}>Close</DialogButton>}>
      <CielCommunityLinks onOpen={onClose} />
    </Dialog>
  );
}
