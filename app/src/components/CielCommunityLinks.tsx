import type { MouseEvent } from 'react';
import { desktop } from '@/desktop';

export const COMMUNITY_LINKS = [
  { label: 'Donate', href: 'https://ko-fi.com/diimhaze' },
  { label: 'Discord Server', href: 'https://discord.gg/SErc8vKExE' },
  { label: 'Website', href: 'https://ciel.party' },
] as const;

export function externalLink(href: string) {
  return {
    href, target: '_blank', rel: 'noopener noreferrer',
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (!desktop?.openExternal) return;
      event.preventDefault();
      desktop.openExternal(href);
    },
  };
}

export function CielCommunityLinks({ onOpen }: { onOpen?: () => void }) {
  return (
    <nav aria-label="Ciel community links" className="mt-3 flex flex-wrap justify-center gap-2">
      {COMMUNITY_LINKS.map(({ label, href }) => {
        const props = externalLink(href);
        return <a key={label} {...props} onClick={(event) => { props.onClick(event); onOpen?.(); }}
          className="rounded-full bg-quinary px-3.5 py-1.5 type-callout-emphasized text-primary hover:bg-quaternary">{label}</a>;
      })}
    </nav>
  );
}
