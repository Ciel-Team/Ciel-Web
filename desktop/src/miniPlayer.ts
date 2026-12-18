import { app, BrowserWindow, ipcMain, screen, type Rectangle, type NativeImage } from 'electron';
import { join } from 'node:path';
import { normalizeMiniPlayerState, parseMiniPlayerAction, type MiniPlayerState } from './miniPlayerProtocol';
import { setUpThumbar, type ThumbarController } from './thumbar';

interface MiniPlayerOptions {
  origin: string;
  icon: NativeImage;
  isMain: (event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) => boolean;
  getMain: () => BrowserWindow | null;
  showMain: () => void;
  taskbar: boolean;
  appId?: string;
  previewProfile?: boolean;
}

export function setUpMiniPlayer(options: MiniPlayerOptions) {
  let window: BrowserWindow | null = null;
  let bounds: Rectangle | null = null;
  let state: MiniPlayerState | null = null;
  let taskbar = options.taskbar && process.platform !== 'darwin';
  let thumbar: ThumbarController | null = null;
  let hiddenMain = false;

  const hideMainForDesktop = () => {
    if (taskbar) return;
    const main = options.getMain();
    if (main && !main.isDestroyed()) {
      hiddenMain = true;
      main.hide();
    }
  };

  const notifyMain = (channel: string, value: unknown) => {
    const main = options.getMain();
    if (main && !main.isDestroyed()) main.webContents.send(channel, value);
  };
  const sendState = () => {
    if (window && !window.isDestroyed() && state) window.webContents.send('mini-player:state', state);
  };
  const updateTaskbar = () => {
    if (!window || window.isDestroyed()) return;
    if (process.platform !== 'darwin') window.setSkipTaskbar(!taskbar);
    if (taskbar) {
      if (!thumbar) {
        thumbar = setUpThumbar(() => window, (type) => {
          if (type === 'previous' || type === 'togglePlay' || type === 'next')
            notifyMain('mini-player:action', { type });
        }, true);
        thumbar.attach(window);
      }
      thumbar.update({
        hasTrack: Boolean(state?.title), playing: state?.playing ?? false,
        hasNext: state?.hasNext ?? false, shuffle: false, repeat: 'off',
      });
      thumbar.apply();
    } else {
      if (thumbar && process.platform === 'win32') window.setThumbarButtons([]);
      thumbar?.dispose();
      thumbar = null;
    }
  };

  const open = () => {
    if (window && !window.isDestroyed()) {
      if (window.isMinimized()) window.restore();
      window.show();
      window.focus();
      hideMainForDesktop();
      return;
    }
    const area = screen.getPrimaryDisplay().workArea;
    const width = 420;
    const height = 198;
    const saved = bounds && screen.getAllDisplays().some(({ workArea: a }) =>
      bounds!.x >= a.x && bounds!.y >= a.y &&
      bounds!.x + width <= a.x + a.width && bounds!.y + height <= a.y + a.height);
    window = new BrowserWindow({
      ...(saved ? { x: bounds!.x, y: bounds!.y } : {
        x: Math.max(area.x, area.x + area.width - width - 24),
        y: Math.max(area.y, area.y + area.height - height - 24),
      }),
      width, height, frame: false, resizable: false, maximizable: false,
      fullscreenable: false, alwaysOnTop: true, skipTaskbar: !taskbar,
      transparent: true, backgroundColor: '#00000000', show: false,
      title: 'Ciel Mini Player', icon: options.icon,
      webPreferences: {
        preload: join(__dirname, 'miniPlayerPreload.cjs'),
        sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false,
      },
    });
    const created = window;
    if (process.platform === 'darwin') created.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    if (process.platform === 'win32') created.setAppDetails({
      appId: `${options.appId ?? 'app.ciel.haze'}.miniplayer`,
      ...(app.isPackaged && {
        relaunchCommand: `"${process.execPath}" --mini-player${options.previewProfile ? ' --preview-profile' : ''}`,
        relaunchDisplayName: 'Ciel Mini Player',
        appIconPath: process.execPath,
      }),
    });
    created.setAlwaysOnTop(true, 'floating');
    created.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    created.webContents.on('will-navigate', (event) => event.preventDefault());
    created.once('ready-to-show', () => {
      if (created.isDestroyed()) return;
      created.show();
      hideMainForDesktop();
      updateTaskbar();
      sendState();
    });
    created.webContents.on('did-finish-load', sendState);
    created.on('closed', () => {
      thumbar?.dispose();
      thumbar = null;
      window = null;
      notifyMain('mini-player:visibility', false);
      if (hiddenMain && options.getMain()) {
        hiddenMain = false;
        options.showMain();
      }
      hiddenMain = false;
    });
    created.on('move', () => { if (!created.isDestroyed()) bounds = created.getBounds(); });
    notifyMain('mini-player:visibility', true);
    void created.loadURL(`${options.origin}/mini-player.html`).catch((error: unknown) => {
      console.error('Ciel: mini player failed to load', error);
      if (!created.isDestroyed()) created.close();
    });
  };

  ipcMain.on('mini-player:open', (event) => { if (options.isMain(event)) open(); });
  ipcMain.on('mini-player:query', (event) => {
    if (options.isMain(event)) notifyMain('mini-player:visibility', Boolean(window && !window.isDestroyed()));
  });
  ipcMain.on('mini-player:update', (event, raw: unknown) => {
    if (!options.isMain(event)) return;
    const next = normalizeMiniPlayerState(raw);
    if (!next) return;
    state = next;
    sendState();
    thumbar?.update({
      hasTrack: Boolean(state.title), playing: state.playing, hasNext: state.hasNext, shuffle: false, repeat: 'off',
    });
  });
  ipcMain.on('mini-player:command', (event, raw: unknown) => {
    if (!window || event.sender !== window.webContents) return;
    const action = parseMiniPlayerAction(raw);
    if (!action) return;
    if (action.type === 'close') window.close();
    else if (action.type === 'openMain') {
      hiddenMain = false;
      if (!taskbar) window.close();
      options.showMain();
    }
    else notifyMain('mini-player:action', action);
  });

  return {
    open,
    isOpen: () => Boolean(window && !window.isDestroyed()),
    close() {
      hiddenMain = false;
      if (window && !window.isDestroyed()) window.close();
    },
    setTaskbar(enabled: boolean) {
      taskbar = enabled && process.platform !== 'darwin';
      if (taskbar && hiddenMain) {
        hiddenMain = false;
        options.showMain();
      }
      updateTaskbar();
      if (taskbar && !window) open();
    },
    dispose() {
      thumbar?.dispose();
      thumbar = null;
      if (window && !window.isDestroyed()) window.close();
    },
  };
}
