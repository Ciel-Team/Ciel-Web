import { describe, expect, it } from 'vitest';
import { taskbarWidgetBounds } from './taskbarWidgetPlacement';

const bounds = { x: 0, y: 0, width: 1920, height: 1080 };
const workArea = { ...bounds, height: 1032 };
describe('taskbar widget placement', () => {
  it('uses the left edge of a centered taskbar', () => {
    expect(taskbarWidgetBounds({ bounds, workArea }, true))
      .toEqual({ x: 4, y: 1038, width: 278, height: 36 });
  });
  it('avoids left-aligned app icons', () => {
    expect(taskbarWidgetBounds({ bounds, workArea }, false)?.x).toBe(1418);
  });
  it('hides when there is no bottom taskbar or room', () => {
    expect(taskbarWidgetBounds({ bounds, workArea: bounds }, true)).toBeNull();
    expect(taskbarWidgetBounds({ bounds: { ...bounds, width: 200 }, workArea: { ...workArea, width: 200 } }, true)).toBeNull();
  });
});
