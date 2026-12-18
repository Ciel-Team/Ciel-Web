import { BrowserWindow, ipcMain, screen, type Rectangle, type NativeImage } from 'electron';
import { join } from 'node:path';
import { normalizeMiniPlayerState, parseMiniPlayerAction, type MiniPlayerState } from './miniPlayerProtocol';
import {
  easeMiniPlayerResize, miniPlayerPanelBounds, miniPlayerVisibleShape, normalizeMiniPlayerPanel,
  type MiniPlayerPanel, type MiniPlayerPanelData,
} from './miniPlayerPanels';

interface MiniPlayerOptions {
  origin: string;
  icon: NativeImage;
  isMain: (event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) => boolean;
  getMain: () => BrowserWindow | null;
  showMain: () => void;
}

export function setUpMiniPlayer(options: MiniPlayerOptions) {
  let window: BrowserWindow | null = null;
  let bounds: Rectangle | null = null;
  let state: MiniPlayerState | null = null;
  let hiddenMain = false;
  let panel: MiniPlayerPanel = null;
  let panelData: MiniPlayerPanelData | null = null;
  let resizeTimer: ReturnType<typeof setInterval> | null = null;
  let fixedViewport = false;
  let reveal = 0;

  const stopResize = () => {
    if (resizeTimer) clearInterval(resizeTimer);
    resizeTimer = null;
  };
  const resizePanel = (expanded: boolean) => {
    if (!window || window.isDestroyed()) return;
    stopResize();
    const targetWindow = window;
    const start = targetWindow.getBounds();
    const area = screen.getDisplayMatching(start).workArea;
    const end = miniPlayerPanelBounds(start, area, expanded);
    const fromReveal = reveal;
    const toReveal = expanded ? 1 : 0;
    if (fixedViewport && expanded && start.y < area.y) targetWindow.setPosition(start.x, area.y);
    const started = performance.now();
    resizeTimer = setInterval(() => {
      if (targetWindow.isDestroyed()) { stopResize(); return; }
      const progress = Math.min(1, (performance.now() - started) / 280);
      const eased = easeMiniPlayerResize(progress);
      const interpolate = (a: number, b: number) => Math.round(a + (b - a) * eased);
      if (fixedViewport) {
        reveal = fromReveal + (toReveal - fromReveal) * eased;
        targetWindow.setShape(miniPlayerVisibleShape(reveal));
      } else {
        targetWindow.setBounds({
          x: interpolate(start.x, end.x), y: interpolate(start.y, end.y),
          width: end.width, height: interpolate(start.height, end.height),
        }, false);
      }
      if (progress === 1) stopResize();
    }, 16);
  };

  const hideMainForDesktop = () => {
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
    const tryFixed = process.platform === 'win32' && area.height >= 428;
    const height = tryFixed ? 428 : 198;
    const saved = bounds && screen.getAllDisplays().some(({ workArea: a }) =>
      bounds!.x >= a.x && bounds!.y >= a.y &&
      bounds!.x + width <= a.x + a.width && bounds!.y + height <= a.y + a.height);
    window = new BrowserWindow({
      ...(saved ? { x: bounds!.x, y: bounds!.y } : {
        x: Math.max(area.x, area.x + area.width - width - 24),
        y: Math.max(area.y, area.y + area.height - height - 24),
      }),
      width, height, frame: false, resizable: false, maximizable: false,
      fullscreenable: false, alwaysOnTop: true, skipTaskbar: true,
      transparent: true, backgroundColor: '#00000000', show: false,
      title: 'Ciel Mini Player', icon: options.icon,
      webPreferences: {
        preload: join(__dirname, 'miniPlayerPreload.cjs'),
        sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false,
      },
    });
    const created = window;
    fixedViewport = false;
    reveal = 0;
    if (tryFixed) {
      try {
        created.setShape(miniPlayerVisibleShape(0));
        fixedViewport = true;
      } catch (error) {
        console.warn('Ciel: fixed mini player viewport unavailable', error);
        created.setBounds(miniPlayerPanelBounds(created.getBounds(), area, false), false);
      }
    }
    if (process.platform === 'darwin') created.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    created.setAlwaysOnTop(true, 'floating');
    created.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    created.webContents.on('will-navigate', (event) => event.preventDefault());
    created.once('ready-to-show', () => {
      if (created.isDestroyed()) return;
      created.show();
      hideMainForDesktop();
      sendState();
    });
    created.webContents.on('did-finish-load', sendState);
    created.on('closed', () => {
      stopResize();
      panel = null;
      panelData = null;
      window = null;
      notifyMain('mini-player:visibility', false);
      notifyMain('mini-player:panel', null);
      if (hiddenMain && options.getMain()) {
        hiddenMain = false;
        options.showMain();
      }
      hiddenMain = false;
    });
    created.on('move', () => { if (!created.isDestroyed()) bounds = created.getBounds(); });
    notifyMain('mini-player:visibility', true);
    void created.loadURL(`${options.origin}/mini-player.html${fixedViewport ? '?fixed=1' : ''}`).catch((error: unknown) => {
      console.error('Ciel: mini player failed to load', error);
      if (!created.isDestroyed()) created.close();
    });
  };

  ipcMain.on('mini-player:open', (event) => { if (options.isMain(event)) open(); });
  ipcMain.on('mini-player:query', (event) => {
    if (options.isMain(event)) {
      notifyMain('mini-player:visibility', Boolean(window && !window.isDestroyed()));
      notifyMain('mini-player:panel', panel);
    }
  });
  ipcMain.on('mini-player:panel-data', (event, raw: unknown) => {
    if (!options.isMain(event) || !panel) return;
    const data = normalizeMiniPlayerPanel(raw);
    if (!data || data.kind !== panel) return;
    panelData = data;
    if (window && !window.isDestroyed()) window.webContents.send('mini-player:panel-data', panelData);
  });
  ipcMain.on('mini-player:update', (event, raw: unknown) => {
    if (!options.isMain(event)) return;
    const next = normalizeMiniPlayerState(raw);
    if (!next) return;
    state = next;
    sendState();
  });
  ipcMain.on('mini-player:command', (event, raw: unknown) => {
    if (!window || event.sender !== window.webContents) return;
    const action = parseMiniPlayerAction(raw);
    if (!action) return;
    if (action.type === 'panel') {
      if (panel === action.value) return;
      const wasExpanded = panel !== null;
      panel = action.value;
      panelData = null;
      if (wasExpanded !== (panel !== null)) resizePanel(panel !== null);
      notifyMain('mini-player:panel', panel);
      return;
    }
    if (action.type === 'jump' && panel !== 'queue') return;
    if (action.type === 'close') window.close();
    else if (action.type === 'openMain') {
      hiddenMain = false;
      window.close();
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
    dispose() {
      if (window && !window.isDestroyed()) window.close();
    },
  };
}
