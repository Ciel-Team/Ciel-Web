import { motionPreference } from '@/lib/motion';
import { useOwnLibrary } from '@/state/ownLibrary';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { brandIconUrl } from '@ciel/shared/brand-icons';
import { LiveMoodArt } from './LiveMoodArt';
import { ShelfArrows, ShelfScroller, ShelfTitle, useShelfScroll } from './ShelfView';
import { useStartAtLeft } from './useStartAtLeft';
import { shelfSection } from '@/components/shelf';
import { buildLivePicks, loadPickArtists, orderedMoods, pickArtists, playMood, playPick, type LivePick, type MoodContext } from '@/data/music/livePicks';
import { useFeedCountries } from '@/state/feedCountries';
import { useMoodActivity } from '@/state/moodActivity';
import { usePlayer } from '@/state/player';
import type { LiveMood } from '@/data/music/liveMoods';
import type { Shelf, Track } from '@/data/music/types';
import { useAlbumMotion } from '@/data/apple/motionArt';
import { useAppleArtistArt } from '@/data/apple/artistArt';
import { MotionArtwork } from './MotionArtwork';
import { sizedArtwork } from '@/lib/artwork';
import './livePicks.css';

function useHour() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow((old) => {
      const next = new Date();
      return old.toDateString() === next.toDateString() && old.getHours() === next.getHours() &&
        old.getTimezoneOffset() === next.getTimezoneOffset() ? old : next;
    }), 30000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** Use the selected activity or, automatically, the currently playing station's context. */
function useMoodContext(): MoodContext {
  const countries = useFeedCountries((s) => s.countries);
  const activity = useMoodActivity((s) => s.activity);
  const playingContext = usePlayer((s) => {
    if (s.status !== 'playing' && s.status !== 'buffering') return '';
    const source = s.queue[s.index]?.source;
    return source?.type === 'radio' && source.id && /^[A-Z_]+$/.test(source.id) ? source.id : source?.title ?? '';
  });
  return useMemo(() => ({ countries, activity: activity === 'Automatic' ? playingContext : activity }),
    [countries, activity, playingContext]);
}

/** Animate only visible artwork while the document is in the foreground. */
function useLiveArtwork() {
  const ref = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(false);
  const [motion, setMotion] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const preference = motionPreference;
    const update = () => setMotion(!preference.matches && !document.hidden);
    update();
    preference.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    const observer = new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting), { threshold: .05 });
    observer.observe(el);
    return () => {
      observer.disconnect();
      preference.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return { ref, animate: visible && motion };
}

function Brand() {
  return <img className="live-card-brand" src={brandIconUrl('white-transparent')} alt="" draggable={false} />;
}

export function MoodTile({ mood }: { mood: LiveMood }) {
  const { ref, animate } = useLiveArtwork();
  const [loading, setLoading] = useState(false);
  async function play() {
    if (loading) return;
    setLoading(true);
    try { await playMood(mood); } finally { setLoading(false); }
  }
  return <button ref={ref} type="button" className="live-mood-tile" data-motion={animate ? 'on' : 'off'}
    onClick={() => void play()} aria-label={'Play ' + mood.title + ' mood'} aria-busy={loading}>
    <span className="live-mood-square"><LiveMoodArt mood={mood} /><Brand /></span>
    <span className="live-mood-title">{loading ? 'Starting…' : mood.title}</span>
  </button>;
}

export function MoodShelf() {
  const now = useHour();
  const context = useMoodContext();
  const moods = useMemo(() => orderedMoods(now, context), [now, context]);
  return <section className={shelfSection} aria-label="Moods">
    <ShelfTitle title="Moods" to="/moods" />
    <ShelfScroller kind="square" className="live-mood-scroll">
      {moods.map((mood) => <li key={mood.id}><MoodTile mood={mood} /></li>)}
    </ShelfScroller>
  </section>;
}

export function AllMoodsGrid() {
  const now = useHour();
  const context = useMoodContext();
  return <div className="live-mood-grid">
    {orderedMoods(now, context).map((mood) => <MoodTile key={mood.id} mood={mood} />)}
  </div>;
}

function StationArt({ discovery, animate }: { discovery: boolean; animate: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!discovery) return <svg className="live-station-art" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
    <defs>{['#FE5E83', '#FE5065', '#FB594C', '#FB6729'].map((c, i) =>
      <linearGradient key={c} id={id + '-personal-' + i}><stop stopColor={c} /><stop offset="1" stopColor={['#FA6196','#FC657C','#FC776D','#F98A48'][i]} /></linearGradient>)}</defs>
    <rect width="100" height="140" fill="#F7334F" />
    {[100, 66, 43, 21].map((tip, i) => <polygon key={tip} points={'0,0 ' + tip + ',70 0,140'} fill={'url(#' + id + '-personal-' + i + ')'}>
      {animate && i > 0 && <animate attributeName="points" dur="9s" repeatCount="indefinite"
        values={'0,0 ' + tip + ',70 0,140;0,0 ' + (tip + 7) + ',70 0,140;0,0 ' + tip + ',70 0,140'} />}
    </polygon>)}
  </svg>;
  const edges = [0, 24, 44, 62, 78, 91, 102];
  const top = ['#3A2496','#2F4FB0','#3B30A0','#2E7FB8','#27988A','#3C8DA8'];
  const bottom = ['#3A2496','#333EA4','#2F62B6','#288B99','#3477BA','#42A296'];
  return <svg className="live-station-art" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
    {[0, 140].map((y, row) => edges.slice(0, -1).map((edge, i) => {
      const next = edges[i + 1]!;
      return <polygon key={row + '-' + i} fill={(row ? bottom : top)[i]} points={'100,70 ' + edge + ',' + y + ' ' + next + ',' + y}>
        {animate && i > 0 && i < 5 && <animate attributeName="points" dur="9s" repeatCount="indefinite"
          values={'100,70 ' + edge + ',' + y + ' ' + next + ',' + y + ';100,70 ' + (edge + 4) + ',' + y + ' ' + (next - 3) + ',' + y + ';100,70 ' + edge + ',' + y + ' ' + next + ',' + y} />}
      </polygon>;
    }))}
    <path d="M0 0 L100 70 L0 140Z" fill="#502798" />
    <path d="M0 12 L79 70 L0 128Z" fill="#3C1981" opacity=".55" />
  </svg>;
}

function ArtistCollage({ images, name }: { images: string[]; name: string }) {
  const palettes = [['#8F3F00','#FF6A0F'],['#2D8A20','#4FD22C'],['#173E9E','#2F7BFF'],['#4A1E99','#8A4BFF'],['#0B6E6E','#14B8A6'],['#8E1426','#F0364F']];
  const hash = Array.from(name).reduce((n, ch) => (Math.imul(n, 31) + ch.charCodeAt(0)) | 0, 0);
  const colors = palettes[Math.abs(hash) % palettes.length]!;
  const slots = images.length === 1 ? [[50, 34, 66]] : images.length === 2 ? [[40, 28, 60], [72, 52, 36]] : [[37, 26, 59], [76, 48, 33], [46, 61, 29]];
  return <span className="live-artist-collage" style={{ background: 'linear-gradient(' + colors[0] + ', ' + colors[1] + ')' }}>
    {images.slice(0, 3).map((url, i) => {
      const [x, y, size] = slots[i]!;
      return <img key={url + i} src={sizedArtwork(url, 226)} alt="" draggable={false}
        style={{ left: x + '%', top: y + '%', width: size + '%' }} />;
    })}
  </span>;
}

function PickCard({ pick, active, scrolling }: { pick: LivePick; active: boolean; scrolling: boolean }) {
  const navigate = useNavigate();
  const { ref, animate } = useLiveArtwork();
  const [loading, setLoading] = useState(false);
  const albumMotion = useAlbumMotion(active && animate && !scrolling && pick.kind === 'release' ? pick.title : null,
    active && animate && pick.kind === 'release' ? pick.artist : null);
  const artistArt = useAppleArtistArt(active && animate && !scrolling && pick.kind === 'artist' ? pick.artist : null);
  const branded = ['personal', 'discovery', 'mood', 'similar'].includes(pick.kind);
  const photo = pick.kind === 'release' || pick.kind === 'artist' || pick.kind === 'mix' || pick.kind === 'similar';
  async function open() {
    if (loading) return;
    if (pick.kind === 'release' && pick.id) {
      navigate('/album/' + encodeURIComponent(pick.id));
      return;
    }
    setLoading(true);
    try { await playPick(pick); } finally { setLoading(false); }
  }
  return <button ref={ref} type="button" className={'live-pick-card live-pick-' + pick.kind}
    data-motion={animate && !scrolling ? 'on' : 'off'} onClick={() => void open()} aria-busy={loading}>
    {pick.mood && <LiveMoodArt mood={pick.mood} portrait />}
    {(pick.kind === 'personal' || pick.kind === 'discovery') && <StationArt discovery={pick.kind === 'discovery'} animate={animate && !scrolling} />}
    {pick.kind === 'similar' && <ArtistCollage images={pick.images} name={pick.artist ?? pick.title} />}
    {photo && pick.kind !== 'similar' && <span className="live-pick-photo">
      {pick.images[0] && <>
        <img className="live-photo-blur" src={sizedArtwork(pick.images[0], 60)} alt="" draggable={false} />
        <img className="live-photo-cover" src={artistArt?.heroUrl ?? sizedArtwork(pick.images[0], 280)} alt="" draggable={false} />
      </>}
      {albumMotion && <MotionArtwork motion={albumMotion} playing={active && animate && !scrolling} className="live-photo-motion" />}
      {artistArt?.motion && <MotionArtwork motion={artistArt.motion} playing={active && animate && !scrolling} className="live-artist-motion" />}
    </span>}
    {branded && <Brand />}
    <span className="live-pick-caption">
      <span className="live-pick-eyebrow" style={{ color: pick.mood?.eyebrow }}>{pick.eyebrow}</span>
      <span className="live-pick-title">{loading ? 'Starting…' : pick.title}</span>
      {pick.subtitle && <span className="live-pick-subtitle">{pick.subtitle}</span>}
    </span>
  </button>;
}

export function PickedForYou({ shelves, history }: { shelves: Shelf[]; history: Track[] }) {
  const now = useHour();
  const context = useMoodContext();
  const welcomePicks = useOwnLibrary((s) => s.picks);
  const refs = useMemo(() => pickArtists(history, shelves, welcomePicks), [history, shelves, welcomePicks]);
  const ids = refs.map((ref) => ref.id!);
  const artists = useQuery({ queryKey: ['ciel', 'pick-artists', ids], queryFn: () => loadPickArtists(ids),
    enabled: ids.length > 0, staleTime: 10 * 60000 });
  const picks = useMemo(() => buildLivePicks(shelves, history, artists.data ?? [], now, context), [shelves, history, artists.data, now, context]);
  const { ref, edges, onScroll, page, dragProps } = useShelfScroll<HTMLUListElement>();
  const [owner, setOwner] = useState(0);
  const [scrolling, setScrolling] = useState(false);
  const timer = useRef<number>(0);
  const frame = useRef<number>(0);
  useStartAtLeft(ref, picks.length > 0);
  useEffect(() => () => { window.clearTimeout(timer.current); cancelAnimationFrame(frame.current); }, []);
  function settle() {
    const el = ref.current;
    if (!el) return;
    if (el.scrollLeft <= 2) {
      setOwner(0);
      setScrolling(false);
      return;
    }
    const middle = el.getBoundingClientRect().left + el.clientWidth / 2;
    let best = Infinity, index = 0;
    Array.from(el.children).forEach((child, i) => {
      const rect = child.getBoundingClientRect();
      const distance = Math.abs(rect.left + rect.width / 2 - middle);
      if (distance < best) { best = distance; index = i; }
    });
    setOwner(index);
    setScrolling(false);
  }
  function scroll() {
    onScroll();
    setScrolling(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(settle, 160);
  }
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(settle);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, picks.length]);
  return <section className={shelfSection} aria-label="Picked for you">
    <ShelfTitle title="Picked for you" />
    <div className="group/shelf relative">
      <ul ref={ref} {...dragProps} className="live-pick-list" data-at-start={edges.start || undefined} onScroll={scroll}>
        {picks.map((pick, i) => <li key={pick.kind + ':' + (pick.id ?? pick.title)}>
          <PickCard pick={pick} active={owner === i} scrolling={scrolling} />
        </li>)}
      </ul>
      <ShelfArrows edges={edges} page={page} />
    </div>
  </section>;
}
