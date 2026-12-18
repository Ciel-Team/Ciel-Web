import { ipcMain, type BrowserWindow } from 'electron';
import type { ConnectEvent, DeviceForm, SessionMessage } from '@ciel/shared/connect';
import { ConnectManager } from './manager';
import { AddonRelay, cancelDisconnectedAddons, receivePhoneAddon, receivePhoneEnrollment, setAddonRelay } from './addonRelay';
import { enrollFromPhone } from '../addons';

type FromPage = (event: { sender: Electron.WebContents; senderFrame?: Electron.WebFrameMain | null }) => boolean;

/** The page's door to Ciel Connect (preload.ts's `cielDesktop.connect`). */
export function serveConnect(window: () => BrowserWindow | null, fromPage: FromPage): ConnectManager {
  const manager = new ConnectManager((event: ConnectEvent) => {
    if (event.kind === 'snapshot') cancelDisconnectedAddons();
    if (event.kind === 'message' && event.message.t === 'addonRelayResponse') {
      receivePhoneAddon(event.from, event.message);
      return;
    }
    if (event.kind === 'message' && event.message.t === 'addonEnrollResponse') {
      receivePhoneEnrollment(event.from, event.message);
      return;
    }
    if (event.kind === 'message' && event.message.t === 'addons' && (event.message.relayVersion ?? 0) >= 2) {
      void enrollFromPhone(event.from).then(() => {
        const contents = window()?.webContents;
        if (contents && !contents.isDestroyed()) contents.send('ciel-connect:event', {
          kind: 'message', from: event.from, message: { t: 'addonEnrollResponse', id: 'enrollment' },
        });
      });
    }
    const contents = window()?.webContents;
    if (contents && !contents.isDestroyed()) contents.send('ciel-connect:event', event);
  });
  setAddonRelay(new AddonRelay(manager));

  ipcMain.handle('ciel-connect:snapshot', (event) => (fromPage(event) ? manager.snapshot() : null));
  ipcMain.handle('ciel-connect:set', (event, change: unknown) => {
    if (!fromPage(event) || !change || typeof change !== 'object') return null;
    const c = change as { enabled?: unknown; name?: unknown; form?: unknown };
    manager.set({
      enabled: typeof c.enabled === 'boolean' ? c.enabled : undefined,
      name: typeof c.name === 'string' || c.name === null ? (c.name as string | null) : undefined,
      form: c.form === 'laptop' || c.form === 'desktop' ? (c.form as DeviceForm) : undefined,
    });
    return manager.snapshot();
  });
  ipcMain.handle('ciel-connect:pair', (event, id: unknown) => {
    if (fromPage(event) && typeof id === 'string') void manager.pair(id);
  });
  ipcMain.handle('ciel-connect:cancel-pairing', (event) => {
    if (fromPage(event)) manager.cancelPairing();
  });
  ipcMain.handle('ciel-connect:forget', (event, id: unknown) => {
    if (fromPage(event) && typeof id === 'string') manager.forget(id);
  });
  ipcMain.handle('ciel-connect:rescan', (event) => {
    if (fromPage(event)) manager.rescan();
  });
  ipcMain.handle('ciel-connect:send', (event, id: unknown, message: unknown) => {
    if (!fromPage(event) || typeof id !== 'string' || !message || typeof message !== 'object') return false;
    return manager.send(id, message as SessionMessage);
  });

  manager.start();
  return manager;
}
