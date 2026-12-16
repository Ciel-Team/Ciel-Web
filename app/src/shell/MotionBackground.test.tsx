// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ enabled: false }));
vi.mock('@/state/ui', () => ({ useUi: (selector: (s: { motionBackground: boolean }) => boolean) => selector({ motionBackground: state.enabled }) }));
import { MotionBackground } from './MotionBackground';

beforeEach(() => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
});

afterEach(() => {
  state.enabled = false;
  vi.restoreAllMocks();
});

describe('MotionBackground', () => {
  it('renders no video when disabled', () => {
    state.enabled = false;
    expect(renderToStaticMarkup(<MotionBackground />)).toBe('');
  });

  it('renders a decorative muted looping video when enabled', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList);
    state.enabled = true;
    const html = renderToStaticMarkup(<MotionBackground />);
    expect(html).toContain('<video');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('muted');
    expect(html).toContain('loop');
  });

  it('renders no video when reduced motion is requested', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    state.enabled = true;
    expect(renderToStaticMarkup(<MotionBackground />)).toBe('');
  });
});
