import { app, ipcMain, type BrowserWindow, type WebFrameMain, type WebContents } from 'electron';
import { randomUUID } from 'node:crypto';
import { LinkManager } from './manager';

type PageCheck = (event: { sender: WebContents; senderFrame?: WebFrameMain | null }) => boolean;

export function serveLink(window: () => BrowserWindow | null, fromPage: PageCheck) {
  const pending = new Map<string, { resolve: (value: unknown) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  const manager = new LinkManager((path, body) => new Promise((resolve, reject) => {
    const contents = window()?.webContents;
    if (!contents || contents.isDestroyed()) return reject(new Error("Ciel isn't open on this device."));
    const id = randomUUID();
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('Ciel did not respond.')); }, 4500);
    pending.set(id, { resolve, reject, timer });
    contents.send('ciel-link:request', { id, path, body });
  }));
  manager.start();
  app.once('will-quit', () => manager.stop());
  ipcMain.handle('ciel-link:snapshot', (event) => fromPage(event) ? manager.scan() : null);
  ipcMain.handle('ciel-link:open', (event) => fromPage(event) ? manager.openPairing() : null);
  ipcMain.handle('ciel-link:close', (event) => fromPage(event) ? manager.closePairing() : null);
  ipcMain.handle('ciel-link:stop-discovery', (event) => { if (fromPage(event)) manager.stopDiscovery(); });
  ipcMain.handle('ciel-link:pair', (event, host: unknown, port: unknown, code: unknown) => {
    if (!fromPage(event) || typeof host !== 'string' || typeof port !== 'number' || typeof code !== 'string') return null;
    return manager.pair(host, port, code);
  });
  ipcMain.handle('ciel-link:forget', (event, id: unknown) => fromPage(event) && typeof id === 'string' ? manager.forget(id) : null);
  ipcMain.handle('ciel-link:relay', (event, value: unknown) => fromPage(event) && typeof value === 'boolean' ? manager.setRelay(value) : null);
  ipcMain.handle('ciel-link:sharing', (event, value: unknown) => fromPage(event) && typeof value === 'boolean' ? manager.setSharing(value) : null);
  ipcMain.handle('ciel-link:call', (event, id: unknown, method: unknown, path: unknown, body: unknown) => {
    if (!fromPage(event) || typeof id !== 'string' || typeof method !== 'string' || typeof path !== 'string') return null;
    return manager.call(id, method, path, body);
  });
  ipcMain.handle('ciel-link:respond', (event, id: unknown, value: unknown, error: unknown) => {
    if (!fromPage(event) || typeof id !== 'string') return;
    const request = pending.get(id);
    if (!request) return;
    clearTimeout(request.timer); pending.delete(id);
    if (typeof error === 'string') request.reject(new Error(error.slice(0, 200)));
    else request.resolve(value);
  });
}
