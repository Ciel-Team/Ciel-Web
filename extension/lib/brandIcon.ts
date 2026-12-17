import { parseBrandIcon, type BrandIcon } from '@ciel/shared/brand-icons';

const KEY = 'ciel.brandIcon';
const SIZES = [16, 32, 48, 96, 128] as const;

async function applyIcon(icon: BrandIcon) {
  const path = Object.fromEntries(SIZES.map((size) => [size, 'icon/variants/' + icon + '/' + size + '.png']));
  await browser.action.setIcon({ path });
}

export async function setExtensionBrandIcon(icon: BrandIcon) {
  await applyIcon(icon);
  await browser.storage.local.set({ [KEY]: icon });
}

export async function restoreExtensionBrandIcon() {
  const saved = await browser.storage.local.get(KEY);
  await applyIcon(parseBrandIcon(saved[KEY]));
}

/** Keeps the extension's own pages consistent with its toolbar icon. */
export function showExtensionBrandMark() {
  const mark = document.querySelector<HTMLImageElement>('[data-ciel-brand-icon]');
  if (!mark) return;
  const show = (value: unknown) => {
    mark.src = '/icon/variants/' + parseBrandIcon(value) + '/48.png';
  };
  void browser.storage.local.get(KEY).then((saved) => show(saved[KEY])).catch(() => {});
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[KEY]) show(changes[KEY].newValue);
  });
}
