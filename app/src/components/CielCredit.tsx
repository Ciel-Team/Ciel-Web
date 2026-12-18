import type { MouseEvent } from 'react';
import desktopPackage from '../../../desktop/package.json';
import { desktop } from '@/desktop';

const CIEL_REPO = 'https://github.com/diimhaze/Ciel';
const DESKTOP_REPO = 'https://github.com/diimhaze/Ciel-Desktop';
const HAZE_PROFILE = 'https://github.com/diimhaze';
const LICENSE = 'https://github.com/diimhaze/Ciel-Desktop/blob/main/LICENSE';

export function CielCredit({ showVersionAndLicense = false }: { showVersionAndLicense?: boolean }) {
  const link = (href: string) => ({
    href,
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'rounded-sm underline-offset-2 hover:underline focus-visible:underline',
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (!desktop?.openExternal) return;
      event.preventDefault();
      desktop.openExternal(href);
    },
  });
  return (
    <>
      <a {...link(desktop ? DESKTOP_REPO : CIEL_REPO)}>Ciel</a>
      {' · by '}
      <a {...link(HAZE_PROFILE)}>haze</a>
      {showVersionAndLicense && <>
        {` · ${desktopPackage.version} · `}
        <a {...link(LICENSE)}>GPLv3</a>
      </>}
    </>
  );
}
