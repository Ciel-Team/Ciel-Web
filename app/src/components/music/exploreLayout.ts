export function moodColumns(width: number, gap = 20): number {
  return Math.max(2, Math.min(6, Math.floor((width + gap) / (220 + gap))));
}

export function editorialParts(subtitle: string) {
  const split = subtitle.indexOf(' • ');
  return split < 0 ? { kind: '', artist: subtitle } : { kind: subtitle.slice(0, split), artist: subtitle.slice(split + 3) };
}
