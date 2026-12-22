import { app, nativeImage, shell } from 'electron';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DEFAULT_BRAND_ICON, parseBrandIcon, type BrandIcon } from '@ciel/shared/brand-icons';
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
  showOnShortcuts(icon);
}

/** An .ico of one 256-pixel picture, kept as the PNG it is: Windows shortcuts take .ico files, not PNGs. */
export function icoFromPng(png: Buffer): Buffer {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(1, 2); // an icon, not a cursor
  head.writeUInt16LE(1, 4); // one picture; width and height 0 mean 256
  head.writeUInt16LE(1, 10); // colour planes
  head.writeUInt16LE(32, 12); // bits per pixel
  head.writeUInt32LE(png.length, 14);
  head.writeUInt32LE(head.length, 18);
  return Buffer.concat([head, png]);
}

/**
 * Windows: the Desktop, Start and pinned taskbar shortcuts to this Ciel.exe show the chosen icon too, as on
 * Ciel-PC. Shortcuts of the same name to another program (Ciel-PC installs `Ciel` shortcuts too) are left alone.
 */
export function showOnShortcuts(icon = desktopBrandIcon()) {
  if (process.platform !== 'win32') return;
  try {
    const roaming = app.getPath('appData');
    const links = [
      join(app.getPath('desktop'), 'Ciel.lnk'),
      join(roaming, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Ciel.lnk'),
      join(roaming, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar', 'Ciel.lnk'),
    ].flatMap((link) => {
      try {
        const details = shell.readShortcutLink(link);
        return details.target.toLowerCase() === process.execPath.toLowerCase() ? [{ link, details }] : [];
      } catch {
        return []; // not there
      }
    });
    if (!links.length) return;
    // The program's own icon is the default one; any other comes from an .ico of its own name, so Explorer's
    // cache of the last one doesn't stay.
    let file = process.execPath;
    if (icon !== DEFAULT_BRAND_ICON) {
      file = join(app.getPath('userData'), 'icons', icon + '.ico');
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, icoFromPng(readFileSync(join(__dirname, '..', 'build', 'icons', icon + '.png'))));
    }
    for (const { link, details } of links) shell.writeShortcutLink(link, 'update', { ...details, icon: file, iconIndex: 0 });
  } catch (error) {
    console.warn('Ciel could not show the icon on its shortcuts:', error);
  }
}
