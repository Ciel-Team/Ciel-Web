import { Music2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Track } from '@/data/music/types';
import { formUi } from './FormStyles';

export function StudioTrackRow({ track, children }: { track: Track; children: ReactNode }) {
  return <li className={`${formUi.listRow} flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3`}>
    <div className="flex min-w-0 flex-1 basis-[180px] items-center gap-3">
      {track.thumbnail
        ? <img src={track.thumbnail} alt="" loading="lazy" className="size-11 flex-none rounded-[6px] object-cover" />
        : <span className="grid size-11 flex-none place-items-center rounded-[6px] bg-quaternary text-secondary"><Music2 size={19} /></span>}
      <span className="min-w-0">
        <span className="block truncate type-body-emphasized text-primary">{track.title}</span>
        <span className="block truncate type-callout text-secondary">{track.artists.map((a) => a.name).join(', ') || 'Unknown artist'}</span>
      </span>
    </div>
    <div className="flex flex-wrap items-center gap-2">{children}</div>
  </li>;
}
