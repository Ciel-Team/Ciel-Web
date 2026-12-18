// @vitest-environment happy-dom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Menu, MenuItem } from './Menu';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('menu motion', () => {
  let root: Root;
  let host: HTMLDivElement;
  let anchor: HTMLButtonElement;
  const animations: Array<{ onfinish: (() => void) | null; cancel: ReturnType<typeof vi.fn>; finished: Promise<void>; finish: () => void }> = [];

  beforeEach(() => {
    host = document.createElement('div');
    anchor = document.createElement('button');
    document.body.append(anchor, host);
    root = createRoot(host);
    animations.length = 0;
    vi.spyOn(HTMLElement.prototype, 'animate').mockImplementation(() => {
      let finish!: () => void;
      const finished = new Promise<void>((resolve) => { finish = resolve; });
      const animation = { onfinish: null, cancel: vi.fn(), finished, finish };
      animations.push(animation);
      return animation as unknown as Animation;
    });
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    anchor.remove();
    vi.restoreAllMocks();
  });

  it('reverses on Escape and returns focus after dismissal', () => {
    const close = vi.fn();
    act(() => root.render(<Menu anchor={anchor} onClose={close} label="Options"><MenuItem onSelect={vi.fn()}>Play</MenuItem></Menu>));
    expect(animations).toHaveLength(1);
    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(animations[0]?.cancel).toHaveBeenCalled();
    expect(animations).toHaveLength(2);
    expect(close).not.toHaveBeenCalled();
    act(() => animations[1]?.onfinish?.());
    expect(close).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(anchor);
  });

  it('dismisses immediately with reduced motion', () => {
    vi.mocked(window.matchMedia).mockReturnValue({ matches: true } as MediaQueryList);
    const close = vi.fn();
    act(() => root.render(<Menu anchor={anchor} onClose={close} label="Options"><MenuItem onSelect={vi.fn()}>Play</MenuItem></Menu>));
    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(animations).toHaveLength(0);
    expect(close).toHaveBeenCalledOnce();
  });

  it('runs an action immediately and removes the visual exit after it finishes', async () => {
    const action = vi.fn();
    function Example() {
      const [open, setOpen] = useState(true);
      return open && <Menu anchor={anchor} onClose={() => setOpen(false)} label="Options">
        <MenuItem onSelect={() => { action(); setOpen(false); }}>Play</MenuItem>
      </Menu>;
    }
    act(() => root.render(<Example />));
    act(() => document.querySelector<HTMLButtonElement>('[role="menuitem"]')!.click());
    expect(action).toHaveBeenCalledOnce();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(document.querySelector('[aria-hidden="true"][inert]') ?? document.querySelector('[aria-hidden="true"][style*="pointer-events"]')).toBeTruthy();
    expect(animations).toHaveLength(2);
    await act(async () => { animations[1]!.finish(); });
    expect(document.querySelector('[aria-hidden="true"][style*="pointer-events"]')).toBeNull();
  });
});
