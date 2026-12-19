import desktopPackage from '../../../desktop/package.json';
import { CielCommunityLinks, externalLink } from './CielCommunityLinks';

const DESKTOP_REPO = 'https://github.com/diimhaze/Ciel-Desktop';
const HAZE_PROFILE = 'https://github.com/diimhaze';
const LICENSE = 'https://github.com/diimhaze/Ciel-Desktop/blob/main/LICENSE';

export function CielCredit({ showVersionAndLicense = false }: { showVersionAndLicense?: boolean }) {
  const link = (href: string) => ({
    ...externalLink(href),
    className: 'rounded-sm underline-offset-2 hover:underline focus-visible:underline',
  });
  return (
    <>
      <a {...link(DESKTOP_REPO)}>Ciel</a>
      {' made by '}
      <a {...link(HAZE_PROFILE)}>haze</a>
      {' & '}
      <a {...link('https://github.com/0xsynix')}>0synix</a>
      {showVersionAndLicense && <>
        {` · ${desktopPackage.version} · `}
        <a {...link(LICENSE)}>GPLv3</a>
      </>}
      {showVersionAndLicense && <CielCommunityLinks />}
    </>
  );
}
