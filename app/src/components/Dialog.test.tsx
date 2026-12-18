// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;
let trigger: HTMLButtonElement;

beforeEach(() => {
  host = document.createElement('div');
  trigger = document.createElement('button');
  document.body.append(trigger, host);
  trigger.focus();
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  trigger.remove();
});

it('keeps keyboard navigation in the dialog and restores focus on close', () => {
  const close = vi.fn();
  act(() => root.render(<Dialog title="Test" onClose={close} actions={<><button>Cancel</button><button>Done</button></>} />));
  const card = document.querySelector<HTMLElement>('[data-ciel-dialog]')!;
  const buttons = card.querySelectorAll('button');
  expect(document.activeElement).toBe(card);
  act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, cancelable: true })));
  expect(document.activeElement).toBe(buttons[1]);
  act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })));
  expect(document.activeElement).toBe(buttons[0]);
  act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
  expect(close).toHaveBeenCalledOnce();
  act(() => root.render(null));
  expect(document.activeElement).toBe(trigger);
});
