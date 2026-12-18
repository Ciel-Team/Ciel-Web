import { brandIconUrl, themeBrandIcon } from '@ciel/shared/brand-icons';
import { useIsDarkTheme } from '@/lib/usePageTint';

export function LogoMark({ size = 20, className }: { size?: number; className?: string }) {
  const icon = themeBrandIcon(useIsDarkTheme());
  return <img src={brandIconUrl(icon)} width={size} height={size} alt="" aria-hidden="true" draggable={false}
    className={className} style={{ display: 'inline-block', flexShrink: 0, objectFit: 'contain' }} />;
}
