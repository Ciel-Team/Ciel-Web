import { brandIconUrl } from '@ciel/shared/brand-icons';
import { useBrandIcon } from '@/state/brandIcon';

export function LogoMark({ size = 20, className }: { size?: number; className?: string }) {
  const icon = useBrandIcon((s) => s.icon);
  return <img src={brandIconUrl(icon)} width={size} height={size} alt="" aria-hidden="true" draggable={false}
    className={className} style={{ display: 'inline-block', flexShrink: 0, objectFit: 'contain' }} />;
}
