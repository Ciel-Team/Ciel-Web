import type { Rectangle } from 'electron';

export const WIDGET_WIDTH = 278;

/** Locate a widget on the bottom taskbar, leaving room for notification icons. */
export function taskbarWidgetBounds(
  display: { bounds: Rectangle; workArea: Rectangle }, centered: boolean,
): Rectangle | null {
  const { bounds: b, workArea: a } = display;
  const bottom = b.y + b.height;
  const barTop = a.y + a.height;
  const barHeight = bottom - barTop;
  if (barHeight < 20 || barHeight > 120 || a.x !== b.x || a.width !== b.width) return null;
  const height = Math.min(36, barHeight - 4);
  const margin = 4;
  const available = b.width - WIDGET_WIDTH - margin * 2;
  if (available < 0) return null;
  const x = centered ? b.x + margin : b.x + b.width - WIDGET_WIDTH - 220 - margin;
  if (x < b.x + margin) return null;
  return { x, y: barTop + Math.floor((barHeight - height) / 2), width: WIDGET_WIDTH, height };
}
