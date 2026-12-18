import type { SVGProps } from 'react';
import { symbolIcon } from './SymbolIcon';
export { StarFilledIcon as LikeFilledIcon, StarIcon as LikeIcon } from './Transport';
type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & { size?: number };
function strokeIcon(viewBox: string, render: () => React.ReactNode) {
  return function MenuSvgIcon({ size = 18, ...props }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox={viewBox}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
      >
        {render()}
      </svg>
    );
  };
}

/** BrokenHeart.Outline — split heart with zigzag crack. */
export const DislikeIcon = strokeIcon('0 0 24 24', () => (
  <>
    <path d="M10.8 19.6 4.4 13.5a4.6 4.6 0 0 1 6.4-6.6l.9.9-1.1 3.2 2.1 2.2-1.4 3.5z" />
    <path d="m13.2 19.6 6.4-6.1a4.6 4.6 0 0 0-6.4-6.6l-.3.3 1.2 3.3-2.1 2.2 1.5 3.6z" />
  </>
));

/** BrokenHeart.Fill — filled split heart with zigzag crack. */
export function DislikeFilledIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M11.15 20.55 3.7 13.43a5.25 5.25 0 0 1 7.34-7.5l.65.65-1.12 3.27 2.08 2.21-1.5 3.75v4.74z" />
      <path d="m12.85 20.55 7.45-7.12a5.25 5.25 0 0 0-7.34-7.5l-.17.17 1.19 3.31-2.08 2.21 1.48 3.66-.53 5.27z" />
    </svg>
  );
}

export const ShareIcon = symbolIcon('SquareAndArrowUp', 18);
export const RevertIcon = symbolIcon('ArrowUturnBackward', 18);
export const UpgradeIcon = symbolIcon('Sparkles', 18);
export const MusicNoteIcon = symbolIcon('MusicNote', 18);
export const VideoIcon = symbolIcon('Video', 18);
export const AddToPlaylistIcon = symbolIcon('TextBadgePlus', 18);
export const RemoveFromPlaylistIcon = symbolIcon('TextBadgeMinus', 18);
export const RadioIcon = symbolIcon('DotRadiowavesLeftAndRight', 18);
export const PlayNextIcon = symbolIcon('TextLineFirstAndArrowtriangleForward', 18);
export const PlayLastIcon = symbolIcon('TextLineLastAndArrowtriangleForward', 18);
export const DownloadIcon = symbolIcon('ArrowDownCircle', 18);
export const HistoryIcon = symbolIcon('ClockArrowTriangleheadCounterclockwiseRotate90', 18);
export const AlbumIcon = symbolIcon('Opticaldisc', 18);
export const ArtistIcon = symbolIcon('MusicMicrophone', 18);
export const InfoIcon = symbolIcon('InfoCircle', 18);
export const SleepTimerIcon = symbolIcon('MoonZzz', 18);
export const SlidersIcon = symbolIcon('SliderHorizontal3', 18);
export const AutomixIcon = symbolIcon('Waveform', 18);
export const CopyLogIcon = symbolIcon('Ladybug', 18);
export const SortIcon = symbolIcon('Line3HorizontalDecrease', 18);
export const DownloadedIcon = symbolIcon('CheckmarkCircle', 18);
/** Circular download progress ring with an optional Apple-style stop square inside. */
export function DownloadProgressRing({
  fraction,
  size = 17,
  stopSquare = false,
}: {
  fraction: number;
  size?: number;
  stopSquare?: boolean;
}) {
  const r = 7;
  const c = 2 * Math.PI * r;
  const indeterminate = fraction <= 0;
  const dashOffset = indeterminate ? c * 0.72 : c * (1 - Math.max(0.04, Math.min(1, fraction)));
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <g className={indeterminate ? 'origin-center animate-spin' : undefined}>
        <circle cx="10" cy="10" r={r} stroke="currentColor" strokeOpacity={0.22} strokeWidth={2} />
        <circle
          cx="10"
          cy="10"
          r={r}
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 10 10)"
        />
      </g>
      {stopSquare && <rect x="7.25" y="7.25" width="5.5" height="5.5" rx="1.1" fill="currentColor" />}
    </svg>
  );
}
