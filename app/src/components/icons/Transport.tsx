import { SymbolIcon, symbolIcon, type SymbolIconProps } from './SymbolIcon';
export type AnimatedIconProps = SymbolIconProps;
export const PlayIcon = symbolIcon('PlayFill', 24);
export const PauseIcon = symbolIcon('PauseFill', 24);
export const UpNextIcon = symbolIcon('ListBullet', 24);
export const LyricsIcon = symbolIcon('QuoteBubble', 24);
export const LyricsActiveIcon = symbolIcon('QuoteBubbleFill', 24);
export const StarIcon = symbolIcon('Star', 24);
export const StarFilledIcon = symbolIcon('StarFill', 24);

export function PlayPauseIcon({ playing, size = 28, className = '' }: { playing: boolean; size?: number; className?: string }) {
  const layer = '[grid-area:1/1] transition-[opacity,transform,filter] duration-340 ease-in-out motion-reduce:transition-none';
  return <span className={`inline-grid place-items-center ${className}`} aria-hidden="true">
    <PlayIcon size={size} className={`${layer} ${playing ? 'pointer-events-none scale-50 opacity-0 blur-[4px]' : 'scale-100 opacity-100 blur-none'}`} />
    <PauseIcon size={size} className={`${layer} ${playing ? 'scale-100 opacity-100 blur-none' : 'pointer-events-none scale-50 opacity-0 blur-[4px]'}`} />
  </span>;
}
export function ForwardIcon({ pulse = 0, ...props }: AnimatedIconProps) { return <SymbolIcon name="ForwardEndFill" pulse={pulse} {...props} />; }
export function BackwardIcon({ pulse = 0, ...props }: AnimatedIconProps) { return <SymbolIcon name="BackwardEndFill" pulse={pulse} {...props} />; }
export function ShuffleIcon({ pulse = 0, ...props }: AnimatedIconProps) { return <SymbolIcon name="Shuffle" pulse={pulse} {...props} />; }
export function RepeatIcon({ pulse = 0, ...props }: AnimatedIconProps) { return <SymbolIcon name="Repeat" pulse={pulse} {...props} />; }
export function RepeatOneIcon({ pulse = 0, ...props }: AnimatedIconProps) { return <SymbolIcon name="Repeat1" pulse={pulse} {...props} />; }
export function VolumeIcon({ level, ...props }: SymbolIconProps & { level: number }) {
  return <SymbolIcon name={level <= 0 ? 'SpeakerSlash' : level < 0.5 ? 'SpeakerWave1' : 'SpeakerWave2'} {...props} />;
}
