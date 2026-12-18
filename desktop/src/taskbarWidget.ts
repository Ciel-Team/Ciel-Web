import { BrowserWindow, Menu, ipcMain, screen } from 'electron';
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { release } from 'node:os';
import { taskbarWidgetBounds } from './taskbarWidgetPlacement';

export interface TaskbarWidgetState {
  title: string | null;
  artist: string | null;
  hasTrack: boolean;
  playing: boolean;
  hasNext: boolean;
}

export function widgetState(raw: unknown): TaskbarWidgetState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const text = (v: unknown) => typeof v === 'string' ? v.slice(0, 500) : null;
  return { title: text(s.title), artist: text(s.artist), hasTrack: s.hasTrack === true,
    playing: s.playing === true, hasNext: s.hasNext === true };
}

/** A non-activating window over the Windows taskbar, following the taskbar's position. */
export function setUpTaskbarWidget(options: {
  action: (action: 'previous' | 'togglePlay' | 'next') => void;
  openMain: () => void;
  hide: () => void;
}) {
  if (process.platform !== 'win32') return { setEnabled() {}, update() {}, dispose() {} };
  let window: BrowserWindow | null = null;
  let enabled = false;
  let centered = Number(release().split('.')[2]) >= 22000;
  let state: TaskbarWidgetState | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let disposed = false;
  const send = () => { if (window && !window.isDestroyed() && state) window.webContents.send('taskbar-widget:state', state); };
  const place = () => {
    if (!enabled || disposed) return;
    const bounds = taskbarWidgetBounds(screen.getPrimaryDisplay(), centered);
    if (!bounds) { window?.hide(); return; }
    if (!window || window.isDestroyed()) {
      const created = new BrowserWindow({
        ...bounds, frame: false, transparent: true, backgroundColor: '#00000000',
        resizable: false, movable: false, minimizable: false, maximizable: false,
        focusable: false, skipTaskbar: true, alwaysOnTop: true, show: false,
        hasShadow: false, title: 'Ciel Taskbar Player',
        webPreferences: { preload: join(__dirname, 'taskbarWidgetPreload.cjs'),
          contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
      });
      window = created;
      created.setAlwaysOnTop(true, 'screen-saver');
      created.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      created.webContents.on('will-navigate', (event) => event.preventDefault());
      created.webContents.on('did-finish-load', send);
      created.webContents.on('context-menu', () => {
        Menu.buildFromTemplate([
          { label: 'Open Ciel', click: options.openMain },
          { type: 'separator' },
          { label: 'Hide taskbar player', click: options.hide },
        ]).popup({ window: created });
      });
      created.once('ready-to-show', () => {
        if (!enabled || created.isDestroyed()) return;
        created.setBounds(bounds, false);
        created.showInactive();
        created.moveTop();
        if (process.env.CIEL_TASKBAR_DEBUG === '1') {
          console.info('Ciel taskbar widget', { requested: bounds, actual: created.getBounds(), visible: created.isVisible() });
          void created.webContents.executeJavaScript('({ ready: document.readyState, text: document.body.innerText, size: [innerWidth, innerHeight] })')
            .then((result: unknown) => console.info('Ciel taskbar document', result))
            .catch((error: unknown) => console.warn('Ciel taskbar inspection failed', error));
        }
      });
      created.on('closed', () => { if (window === created) window = null; });
      void created.loadFile(join(__dirname, 'taskbarWidget.html')).catch((error: unknown) => {
        console.error('Ciel: taskbar player failed to load', error);
        if (!created.isDestroyed()) created.destroy();
      });
      return;
    }
    const current = window.getBounds();
    if (current.x !== bounds.x || current.y !== bounds.y || current.width !== bounds.width || current.height !== bounds.height)
      window.setBounds(bounds, false);
    if (!window.isVisible()) window.showInactive();
  };
  const registry = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'reg.exe');
  execFile(registry, ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced', '/v', 'TaskbarAl'],
    { windowsHide: true, timeout: 3000 }, (error, output) => {
      if (!error) {
        const match = /TaskbarAl\s+REG_DWORD\s+0x([\da-f]+)/i.exec(output);
        if (match) centered = Number.parseInt(match[1]!, 16) !== 0;
      }
      place();
    });
  const handleAction = (event: Electron.IpcMainEvent, action: unknown) => {
    if (!window || event.sender !== window.webContents || !enabled) return;
    if (action === 'openMain') options.openMain();
    else if (action === 'previous' || action === 'togglePlay' || action === 'next') options.action(action);
  };
  ipcMain.on('taskbar-widget:action', handleAction);
  screen.on('display-metrics-changed', place);
  screen.on('display-added', place);
  screen.on('display-removed', place);
  const setEnabled = (on: boolean) => {
    if (disposed || enabled === on) return;
    enabled = on;
    if (on) {
      place();
      timer = setInterval(place, 2000);
    } else {
      if (timer) clearInterval(timer);
      timer = null;
      if (window && !window.isDestroyed()) window.destroy();
      window = null;
    }
  };
  return {
    setEnabled,
    update(raw: unknown) { const next = widgetState(raw); if (next) { state = next; send(); } },
    dispose() {
      setEnabled(false);
      disposed = true;
      ipcMain.removeListener('taskbar-widget:action', handleAction);
      screen.removeListener('display-metrics-changed', place);
      screen.removeListener('display-added', place);
      screen.removeListener('display-removed', place);
    },
  };
}
