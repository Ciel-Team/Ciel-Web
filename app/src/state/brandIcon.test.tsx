// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { LogoMark } from '@/components/icons/LogoMark';
import { useBrandIcon } from './brandIcon';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  localStorage.clear();
  document.documentElement.dataset.theme = 'light';
  useBrandIcon.getState().setIcon('black-on-white-rounded');
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

it('uses transparent marks matching the resolved theme and preserves the desktop icon choice', async () => {
  act(() => root.render(<LogoMark />));
  expect(host.querySelector('img')?.getAttribute('src')).toBe('/brand/waves-black-transparent.svg');
  act(() => useBrandIcon.getState().setIcon('white-transparent'));
  expect(host.querySelector('img')?.getAttribute('src')).toBe('/brand/waves-black-transparent.svg');
  await act(async () => { document.documentElement.dataset.theme = 'dark'; });
  expect(host.querySelector('img')?.getAttribute('src')).toBe('/brand/waves-white-transparent.svg');
  expect(localStorage.getItem('app.ciel.haze:brand-icon:v1')).toBe('white-transparent');
});
