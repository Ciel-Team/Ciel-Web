import type { MouseEvent } from 'react';
import { desktop } from '@/desktop';

const CIEL_REPO = 'https://github.com/diimhaze/Ciel';
const DESKTOP_REPO = 'https://github.com/diimhaze/Ciel-Desktop';
const HAZE_PROFILE = 'https://github.com/diimhaze';

export function CielCredit() {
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
    </>
  );
}
