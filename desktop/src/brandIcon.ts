import { app, nativeImage } from 'electron';
import { join } from 'node:path';
import { parseBrandIcon, type BrandIcon } from '@ciel/shared/brand-icons';
import { configGet, configSet } from './configStore';

export function desktopBrandIcon(): BrandIcon {
  return parseBrandIcon(configGet().brandIcon);
}

export function windowBrandImage(icon = desktopBrandIcon()) {
  return nativeImage.createFromPath(join(__dirname, '..', 'build', 'icons', icon + '.png'));
}

export function trayBrandImage(icon = desktopBrandIcon()) {
  return nativeImage.createFromPath(join(__dirname, '..', 'build', 'tray-' + icon + '.png'));
}

export function saveDesktopBrandIcon(icon: BrandIcon) {
  configSet({ brandIcon: icon });
  if (process.platform === 'darwin') app.dock?.setIcon(windowBrandImage(icon));
}
