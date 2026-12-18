import { sizedArtwork } from '@/lib/artwork';
import { formatListening, replayPeriodLabel, type ReplayRow, type ReplaySummary } from './model';
import type { StoryPage } from './cards';

const count = (n: number, noun: string) => `${n.toLocaleString('en-US')} ${noun}${n === 1 ? '' : 's'}`;
const minutes = (ms: number) => Math.floor(ms / 60_000);
export const STORY_HUES: Record<StoryPage, number> = {
  intro: 0, minutes: 40, songs: 95, artists: 145, albums: 195, habits: 285, summary: 325,
};

export function storyArtwork(summary: ReplaySummary, page: StoryPage): string | null {
  const pinned = page === 'songs' ? summary.songs[0] : page === 'artists' ? summary.artists[0]
    : page === 'albums' ? summary.albums[0] : null;
  if (pinned?.artwork) return pinned.artwork;
  const pool = [...new Set([...summary.songs, ...summary.artists, ...summary.albums]
    .map((row) => row.artwork).filter((url): url is string => !!url))];
  const ordinal = ['intro', 'minutes', 'artists', 'songs', 'albums', 'genres', 'habits', 'summary'].indexOf(page);
  return pool.length ? pool[ordinal % pool.length]! : null;
}

export function storyHeadline(s: ReplaySummary, page: StoryPage): [string, string, string] {
  switch (page) {
    case 'intro': return ['Your ', 'Replay', ' is here.'];
    case 'minutes': return ['You spent ', count(minutes(s.totalMs), 'minute'), ' listening.'];
    case 'songs': return ['All told, ', count(s.plays, 'play'), ' made up your listening.'];
    case 'artists': return ['The ', 'artist', ' who kept pulling you back.'];
    case 'albums': return ['Lately, ', 'The album', ' had your ear.'];
    case 'habits': return ['You found ', count(s.songs.length, 'song'), ` from ${count(s.artists.length, 'artist')}.`];
    case 'summary': return ['Your ', s.period === 'week' ? 'week' : replayPeriodLabel(s.period), ' in music.'];
  }
}

function Headline({ summary, page }: { summary: ReplaySummary; page: StoryPage }) {
  const [before, focus, after] = storyHeadline(summary, page);
  return <h2 className="replay-story-heading text-[30px] font-semibold leading-[37px] text-white/65">
    {before}<strong className="font-extrabold text-white">{focus}</strong>{after}
  </h2>;
}

function Cover({ row, circular, size }: { row: Pick<ReplayRow, 'title' | 'artwork'>; circular?: boolean; size: number }) {
  return <span className={`grid flex-none place-items-center overflow-hidden bg-white/10 font-extrabold ${circular ? 'rounded-full' : 'rounded-[10px]'}`}
    style={{ width: size, height: size }}>
    {row.artwork ? <img src={sizedArtwork(row.artwork, size)} alt="" className="size-full object-cover" /> : row.title.slice(0, 1).toUpperCase()}
  </span>;
}

function Collage({ summary }: { summary: ReplaySummary }) {
  const squares = [...new Set(summary.songs.map((r) => r.artwork).filter((x): x is string => !!x))].slice(0, 3);
  const faces = [...new Set(summary.artists.map((r) => r.artwork).filter((x): x is string => !!x))]
    .filter((url) => !squares.includes(url)).slice(0, 3);
  const squarePositions = [[26, 34, 168, -3], [5, 10, 88, -9], [62, 4, 72, 7]];
  const circlePositions = [[2, 62, 62, 0], [70, 34, 76, 0], [44, 78, 66, 0]];
  return <><div className="replay-collage-narrow relative h-[300px] w-full flex-none" aria-hidden="true">
    {[[squares, squarePositions, false], [faces, circlePositions, true]].map(([urls, positions, circular]) =>
      (urls as string[]).map((url, i) => {
        const [x, y, size, angle] = (positions as number[][])[i]!;
        return <img key={url} src={sizedArtwork(url, size!)} alt="" className={`absolute object-cover shadow-[0_10px_22px_#0008] ${circular ? 'rounded-full' : 'rounded-[4px]'}`}
          style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, transform: `rotate(${angle}deg)`, zIndex: i === 0 ? 1 : 0 }} />;
      }))}
  </div>
    <div className="replay-collage-wide" aria-hidden="true">
      {[...squares.map((url) => ({ url, circular: false })), ...faces.map((url) => ({ url, circular: true }))]
        .slice(0, 5).map(({ url, circular }, i) => <img key={url} src={sizedArtwork(url, 400)} alt=""
          className={`replay-wide-art object-cover ${circular ? 'rounded-full' : 'rounded-[14px]'}`}
          style={{ transform: `rotate(${i % 2 ? 4 : -4}deg)` }} />)}
    </div></>;
}

function Leaderboard({ rows, circular = false }: { rows: ReplayRow[]; circular?: boolean }) {
  const lead = rows[0];
  if (!lead) return null;
  return <div className="replay-leaderboard flex min-h-0 flex-1 flex-col">
    <div className="replay-lead mt-[18px] flex items-center gap-4">
      <span className="replay-lead-cover"><Cover row={lead} circular={circular} size={116} /></span>
      <div className="min-w-0">
        <div className="line-clamp-3 text-[26px] font-extrabold leading-[30px]">{lead.title}</div>
        {lead.subtitle && <div className="truncate text-base text-white/70">{lead.subtitle}</div>}
        <div className="mt-1 text-sm text-white/55">{formatListening(lead.ms)} · {count(lead.plays, 'play')}</div>
      </div>
    </div>
    <div className="replay-ranks flex flex-1 flex-col justify-end">
    {rows.slice(1, 5).map((row, i) => <div key={row.key} className="replay-rank flex items-center gap-3 py-1.5">
      <span className="w-7 flex-none text-base font-extrabold text-white/45">{i + 2}</span>
      <Cover row={row} circular={circular} size={36} />
      <span className="min-w-0 flex-1 truncate font-semibold text-white/90">{row.title}</span>
      <span className="text-xs text-white/50">{formatListening(row.ms)}</span>
    </div>)}
    </div>
  </div>;
}

function hourLabel(hour: number) {
  return hour === 0 ? 'Midnight' : hour === 12 ? 'Midday' : `${hour % 12} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function ReplayStoryContent({ summary: s, page }: { summary: ReplaySummary; page: StoryPage }) {
  const collage = page === 'intro' || page === 'minutes';
  const stats: [string, string][] = [
    ...(s.albums.length ? [[s.albums.length.toLocaleString('en-US'), 'Different albums'] as [string, string]] : []),
    ...(s.busiestDay !== null ? [[new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long' }).format(s.busiestDay),
      `Busiest day: ${formatListening(s.busiestDayMs)}`] as [string, string]] : []),
    ...(s.peakHour !== null ? [[hourLabel(s.peakHour), 'Your listening hours'] as [string, string]] : []),
  ];
  const recap: [string, string | undefined][] = [
    ['Minutes', minutes(s.totalMs).toLocaleString('en-US')], ['Top song', s.songs[0]?.title],
    ['Top artist', s.artists[0]?.title], ['Top album', s.albums[0]?.title],
  ];
  return <div className="flex min-h-0 flex-1 flex-col">
    <Headline summary={s} page={page} />
    {collage && <>
      <div className="min-h-2 flex-1" /><Collage summary={s} /><div className="min-h-2 flex-1" />
      <p className="text-base text-white/60">{page === 'intro' ? 'Made on this device from your own history. Nothing leaves it.' :
        `${Math.floor(s.totalMs / 3_600_000) >= 1 ? `${Math.floor(s.totalMs / 3_600_000).toLocaleString('en-US')} hours, ` : 'Across '}${count(s.plays, 'play')}${s.peakHour !== null ? `, mostly around ${hourLabel(s.peakHour)}` : ''}.`}</p>
    </>}
    {(page === 'songs' || page === 'artists' || page === 'albums') &&
      <Leaderboard rows={page === 'songs' ? s.songs : page === 'artists' ? s.artists : s.albums} circular={page === 'artists'} />}
    {page === 'habits' && <><div className="flex-1" />{stats.map(([value, label]) =>
      <div key={label} className="mb-[22px]"><div className="text-[26px] font-extrabold">{value}</div>
        <div className="text-sm text-white/60">{label}</div></div>)}</>}
    {page === 'summary' && <><div className="replay-summary-grid mt-5">{recap.filter(([, value]) => value).map(([label, value]) =>
      <div key={label} className="flex items-center py-[9px]"><span className="w-24 flex-none text-sm text-white/50">{label}</span>
        <strong className="truncate font-bold">{value}</strong></div>)}</div>
      <div className="flex-1" /><p className="text-white/55">Tap Share to make a picture.</p></>}
  </div>;
}
