import type { CSSProperties, ReactNode } from 'react';
import type { LiveMood } from '@/data/music/liveMoods';
import './liveMoods.css';

const heart = 'M50 92 L12 43 C-7 14 27 -8 50 23 C73 -8 107 14 88 43 Z';
const sparkle = 'M50 6 Q55 45 94 50 Q55 55 50 94 Q45 55 6 50 Q45 45 50 6 Z';
const bolt = 'M49 12 H89 L53 51 H88 L11 90 L41 61 H10 Z';
const star = (x: number, y: number, r: number) => Array.from({ length: 10 }, (_, i) => {
  const a = i * Math.PI / 5 - Math.PI / 2;
  const d = i % 2 ? r * .45 : r;
  return (i ? 'L' : 'M') + (x + d * Math.cos(a)) + ' ' + (y + d * Math.sin(a));
}).join(' ') + ' Z';

function Rays({ count, inner, outer, start = 0, span = 360 }: { count: number; inner: number; outer: number; start?: number; span?: number }) {
  return <>{Array.from({ length: count }, (_, i) => {
    const a = (start + (i + .5) * span / count) * Math.PI / 180;
    return <line key={i} x1={50 + inner * Math.cos(a)} y1={50 + inner * Math.sin(a)}
      x2={50 + outer * Math.cos(a)} y2={50 + outer * Math.sin(a)} />;
  })}</>;
}

function emblem(mood: LiveMood): ReactNode {
  switch (mood.id) {
    case 'ENERGY': return <path className="mood-pulse" d={bolt} />;
    case 'RELAX': return <g className="mood-sway">{[20, 50, 80].map((y, i) =>
      <ellipse key={y} cx="50" cy={y} rx={18 + i * 9} ry={9 + i * 5} />)}</g>;
    case 'FEELING_BLUE': return <path className="mood-draw" pathLength="1" d={Array.from({ length: 241 }, (_, i) => {
      const t = i / 240, a = Math.PI + t * Math.PI * 11;
      return (i ? 'L' : 'M') + (50 + 38 * (1 - .72 * t) * Math.cos(a)) + ' ' + (10 + 78 * t + 7.5 * (1 - .55 * t) * Math.sin(a));
    }).join(' ')} />;
    case 'FEEL_GOOD': return <path className="mood-pulse" d={sparkle} />;
    case 'FOCUS': return <g className="mood-breathe">{[12, 24, 36, 48].map(r => <circle key={r} cx="50" cy="50" r={r} />)}</g>;
    case 'HEARTBREAK': return <path className="mood-dashes" d={heart} strokeDasharray="8 6" />;
    case 'LOVE': return <path className="mood-heartbeat" d={heart} />;
    case 'AFTER_HOURS': return <><path d="M62 15 A34 34 0 1 0 77 72 A30 30 0 0 1 62 15Z" />
      <g className="mood-twinkle"><path d="M80 14 Q82 21 88 23 Q82 25 80 32 Q78 25 72 23 Q78 21 80 14Z" />
      <path d="M86 52 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3Z M68 79 l3 4 4 3 -4 2 -3 5 -3 -5 -4 -2 4 -3Z" /></g></>;
    case 'ALONE_TIME': return <g className="mood-breathe">{[.25, .5, .75, 1].map(t =>
      <ellipse key={t} cx="50" cy="55" rx={45 * t} ry={19 * t} />)}</g>;
    case 'CHILL': return <g className="mood-wave">{[32, 50, 68].map(y => <path key={y} d={'M0 ' + y + ' Q8 ' + (y - 10) + ' 17 ' + y + ' T34 ' + y + ' T51 ' + y + ' T68 ' + y + ' T85 ' + y + ' T102 ' + y} />)}</g>;
    case 'COMMUTING': return <><path d="M6 95 L44 14 H56 L94 95 M15 14 H85" />
      <path className="mood-dashes" strokeDasharray="5 7" d="M50 19 V95" /></>;
    case 'EATING_COOKING': return <><path d="M12 60 A38 35 0 0 0 88 60 M5 60 H95" />
      <g className="mood-rise">{[36, 50, 64].map(x => <path key={x} d={'M' + x + ' 49 q-7 -7 0 -14 t0 -14'} />)}</g></>;
    case 'EVENING': return <><path className="mood-sway" d="M24 62 A26 26 0 0 1 76 62" />
      <path d="M4 62 H96 M20 73 H80 M36 84 H64" /></>;
    case 'FITNESS': return <><path opacity=".3" d="M0 55 H28 L36 42 L44 76 L52 18 L60 84 L67 55 H100" />
      <path className="mood-draw" pathLength="1" d="M0 55 H28 L36 42 L44 76 L52 18 L60 84 L67 55 H100" /></>;
    case 'GAMING': return <>{[90, 62, 34].map((s, i) => <rect key={s} className={i % 2 ? 'mood-spin-reverse' : 'mood-spin'}
      x={(100 - s) / 2} y={(100 - s) / 2} width={s} height={s} />)}</>;
    case 'HOME': return <><path d="M6 50 L50 10 L94 50 H82 V92 H18 V50 Z M41 92 V66 H59 V92" />
      <rect className="mood-twinkle" x="27" y="56" width="10" height="10" /></>;
    case 'MORNING': return <><g className="mood-sway"><path d="M30 70 A20 20 0 0 1 70 70" />
      <Rays count={9} inner={28} outer={38} start={180} span={180} /></g><path d="M4 72 H96" /></>;
    case 'MOTIVATION': return <g className="mood-rise">{[25, 46, 67].map(y => <path key={y} d={'M22 ' + (y + 14) + ' L50 ' + y + ' L78 ' + (y + 14)} />)}</g>;
    case 'OUTDOORS': return <><path d="M2 86 L36 36 L55 62 L70 44 L98 86 Z" />
      <circle className="mood-twinkle" cx="78" cy="20" r="9" /></>;
    case 'PARTY': return <g className="mood-pulse">{[[24, 24, 14], [72, 18, 11], [52, 50, 17], [20, 72, 10], [80, 66, 13], [56, 88, 8]]
      .map(([x, y, r]) => <path key={x} d={star(x!, y!, r!)} />)}</g>;
    case 'SLEEP': return <g className="mood-breathe"><path d="M12 43 A38 23 0 0 0 88 43" />
      <Rays count={5} inner={35} outer={44} start={30} span={120} /></g>;
    case 'SOCIAL': return <g className="mood-breathe"><circle cx="36" cy="50" r="27" /><circle cx="64" cy="50" r="27" /></g>;
    case 'SPORTS': return <><circle cx="50" cy="50" r="44" /><g className="mood-spin">
      <path d="M20 20 Q65 50 20 80 M80 20 Q35 50 80 80" /></g></>;
    case 'SUMMERTIME': return <><circle cx="50" cy="50" r="22" /><g className="mood-spin"><Rays count={12} inner={31} outer={46} /></g></>;
    case 'HOLIDAY': return <g className="mood-spin">{Array.from({ length: 6 }, (_, i) => <g key={i} transform={'rotate(' + i * 60 + ' 50 50)'}>
      <path d="M50 50 V4 M50 28 l-7 -7 M50 28 l7 -7 M50 16 l-7 -7 M50 16 l7 -7" /></g>)}</g>;
    case 'WEEKEND': return <><circle cx="50" cy="50" r="46" /><circle cx="50" cy="50" r="16" /><circle cx="50" cy="50" r="2.5" />
      <g className="mood-spin"><path d="M16 38 A36 36 0 0 1 49 14 M84 62 A36 36 0 0 1 51 86 M25 42 A27 27 0 0 1 49 23 M75 58 A27 27 0 0 1 51 77" /></g></>;
    case 'WELLBEING': return <g className="mood-breathe">{[-62, -31, 0, 31, 62].map(a =>
      <path key={a} transform={'rotate(' + a + ' 50 84)'} d="M50 84 Q66 52 50 14 Q34 52 50 84Z" />)}</g>;
    case 'WORK': return <><rect x="16" y="18" width="68" height="48" rx="3" />
      <path d="M16 66 L4 78 H96 L84 66 M28 36 H64" /><path className="mood-draw" pathLength="1" d="M28 48 H64" /></>;
  }
}

export function LiveMoodArt({ mood, portrait = false }: { mood: LiveMood; portrait?: boolean }) {
  const style = { backgroundColor: mood.background, color: mood.stroke, '--mood-duration': mood.duration + 'ms' } as CSSProperties;
  return <span aria-hidden="true" className={'live-mood-art' + (portrait ? ' live-mood-portrait' : '')} style={style}>
    <svg viewBox="0 0 140 140" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" className="live-mood-emblem"><g transform="translate(20 20)">{emblem(mood)}</g></svg>
  </span>;
}
