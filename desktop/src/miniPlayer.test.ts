import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const handlers = new Map<string, (event: { sender: object }, raw?: unknown) => void>();
  const windows: FakeWindow[] = [];
  class FakeWindow {
    webContents = { send: vi.fn(), setWindowOpenHandler: vi.fn(), on: vi.fn() };
    events = new Map<string, () => void>();
    setAlwaysOnTop = vi.fn();
    setVisibleOnAllWorkspaces = vi.fn();
    setAppDetails = vi.fn();
    setSkipTaskbar = vi.fn();
    setThumbarButtons = vi.fn();
    setThumbnailToolTip = vi.fn();
    setShape = vi.fn();
    setPosition = vi.fn();
    bounds = { x: 100, y: 800, width: 420, height: 198 };
    getBounds = () => ({ ...this.bounds });
    setBounds = vi.fn((bounds: typeof this.bounds) => { this.bounds = bounds; });
    show = vi.fn();
    hide = vi.fn();
    focus = vi.fn();
    restore = vi.fn();
    isMinimized = () => false;
    destroyed = false;
    isDestroyed = () => this.destroyed;
    loadURL = vi.fn(async () => {});
    once = (name: string, callback: () => void) => { this.events.set(name, callback); };
    on = (name: string, callback: () => void) => { this.events.set(name, callback); };
    close = () => { this.destroyed = true; this.events.get('closed')?.(); };
    constructor(public options: Record<string, unknown>) { windows.push(this); }
  }
  return { handlers, windows, FakeWindow };
});

vi.mock('electron', () => ({
  app: { isPackaged: false },
  BrowserWindow: mocks.FakeWindow,
  ipcMain: { on: (name: string, callback: (event: { sender: object }, raw?: unknown) => void) => mocks.handlers.set(name, callback) },
  screen: {
    getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }),
    getAllDisplays: () => [{ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }],
    getDisplayMatching: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }),
  },
}));
vi.mock('./thumbar', () => ({
  setUpThumbar: () => ({ attach: vi.fn(), update: vi.fn(), apply: vi.fn(), dispose: vi.fn() }),
}));

import { setUpMiniPlayer } from './miniPlayer';

describe('floating mini player', () => {
  beforeEach(() => { mocks.handlers.clear(); mocks.windows.length = 0; });

  it('opens one pinned window and forwards only its validated commands', () => {
    const main = new mocks.FakeWindow({});
    mocks.windows.length = 0;
    const trusted = {};
    const showMain = vi.fn();
    setUpMiniPlayer({
      origin: 'ciel://ciel', icon: {} as never, taskbar: false,
      isMain: (event) => event.sender === trusted, getMain: () => main as never, showMain,
    });
    const send = (channel: string, sender: object, raw?: unknown) => mocks.handlers.get(channel)?.({ sender }, raw);
    send('mini-player:open', {});
    expect(mocks.windows).toHaveLength(0);
    send('mini-player:open', trusted);
    const mini = mocks.windows[0]!;
    expect(mini.options).toMatchObject({ alwaysOnTop: true, skipTaskbar: true, frame: false });
    send('mini-player:open', trusted);
    expect(mocks.windows).toHaveLength(1);
    send('mini-player:command', {}, { type: 'next' });
    send('mini-player:command', mini.webContents, { type: 'invalid' });
    send('mini-player:command', mini.webContents, { type: 'next' });
    expect(main.webContents.send).toHaveBeenCalledWith('mini-player:action', { type: 'next' });
    expect(main.webContents.send).toHaveBeenCalledTimes(2);
    send('mini-player:command', mini.webContents, { type: 'openMain' });
    expect(showMain).toHaveBeenCalledOnce();
    send('mini-player:command', mini.webContents, { type: 'close' });
    expect(mini.destroyed).toBe(true);
    expect(main.webContents.send).toHaveBeenCalledWith('mini-player:visibility', false);
  });

  it('shows or hides the taskbar entry when switching windows', () => {
    const player = setUpMiniPlayer({
      origin: 'ciel://ciel', icon: {} as never, taskbar: false,
      isMain: () => true, getMain: () => null, showMain: () => {},
    });
    player.setTaskbar(true);
    if (process.platform === 'darwin') {
      expect(mocks.windows).toHaveLength(0);
      return;
    }
    const mini = mocks.windows[0]!;
    expect(mini.options.skipTaskbar).toBe(false);
    player.setTaskbar(false);
    expect(mini.destroyed).toBe(true);
    expect(mocks.windows).toHaveLength(2);
    expect(mocks.windows[1]!.options.skipTaskbar).toBe(true);
  });

  it('recreates the window with taskbar-compatible options when switching modes', () => {
    if (process.platform === 'darwin') return;
    const player = setUpMiniPlayer({
      origin: 'app://ciel', icon: {} as never, taskbar: false,
      isMain: () => true, getMain: () => null, showMain: () => {},
    });
    player.open();
    const compact = mocks.windows[0]!;
    player.setTaskbar(true);
    expect(compact.destroyed).toBe(true);
    expect(mocks.windows).toHaveLength(2);
    expect(mocks.windows[1]!.options).toMatchObject({ skipTaskbar: false, transparent: false });
  });

  it('hides the main window for desktop mini mode and restores it when closed', () => {
    const main = new mocks.FakeWindow({});
    mocks.windows.length = 0;
    const showMain = vi.fn();
    const player = setUpMiniPlayer({
      origin: 'ciel://ciel', icon: {} as never, taskbar: false,
      isMain: () => true, getMain: () => main as never, showMain,
    });
    player.open();
    const mini = mocks.windows[0]!;
    expect(main.hide).not.toHaveBeenCalled();
    mini.events.get('ready-to-show')?.();
    expect(main.hide).toHaveBeenCalledOnce();
    mini.close();
    expect(showMain).toHaveBeenCalledOnce();
  });

  it('keeps the main window visible for taskbar mode', () => {
    const main = new mocks.FakeWindow({});
    mocks.windows.length = 0;
    const player = setUpMiniPlayer({
      origin: 'ciel://ciel', icon: {} as never, taskbar: true,
      isMain: () => true, getMain: () => main as never, showMain: vi.fn(),
    });
    player.open();
    mocks.windows[0]!.events.get('ready-to-show')?.();
    expect(main.hide).not.toHaveBeenCalled();
  });

  it('animates panels upward and routes only the selected panel data', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
    try {
      const main = new mocks.FakeWindow({});
      mocks.windows.length = 0;
      const trusted = {};
      const player = setUpMiniPlayer({
        origin: 'app://ciel', icon: {} as never, taskbar: false,
        isMain: (event) => event.sender === trusted, getMain: () => main as never, showMain: () => {},
      });
      player.open();
      const mini = mocks.windows[0]!;
      const send = (channel: string, sender: object, raw?: unknown) => mocks.handlers.get(channel)?.({ sender }, raw);
      send('mini-player:command', mini.webContents, { type: 'panel', value: 'queue' });
      vi.advanceTimersByTime(320);
      if (process.platform === 'win32') {
        expect(mini.setShape).toHaveBeenLastCalledWith([{ x: 0, y: 0, width: 420, height: 428 }]);
        expect(mini.setBounds).not.toHaveBeenCalled();
      } else expect(mini.bounds).toEqual({ x: 100, y: 570, width: 420, height: 428 });
      expect(main.webContents.send).toHaveBeenCalledWith('mini-player:panel', 'queue');
      send('mini-player:panel-data', trusted, { kind: 'lyrics', status: 'empty', lines: [] });
      expect(mini.webContents.send).not.toHaveBeenCalledWith('mini-player:panel-data', expect.anything());
      send('mini-player:panel-data', trusted, { kind: 'queue', items: [] });
      expect(mini.webContents.send).toHaveBeenCalledWith('mini-player:panel-data', { kind: 'queue', items: [] });
      send('mini-player:command', mini.webContents, { type: 'jump', value: 3 });
      expect(main.webContents.send).toHaveBeenCalledWith('mini-player:action', { type: 'jump', value: 3 });
      send('mini-player:command', mini.webContents, { type: 'panel', value: null });
      vi.advanceTimersByTime(320);
      if (process.platform === 'win32')
        expect(mini.setShape).toHaveBeenLastCalledWith([{ x: 0, y: 230, width: 420, height: 198 }]);
      else expect(mini.bounds).toEqual({ x: 100, y: 800, width: 420, height: 198 });
      player.close();
    } finally {
      vi.useRealTimers();
    }
  });
});
