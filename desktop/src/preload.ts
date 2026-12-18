import { contextBridge, ipcRenderer } from 'electron';
import {
  BRIDGE_CHANNEL,
  errorResponse,
  isBridgeRequest,
  type BridgeEvent,
  type BridgeEventMessage,
} from '@ciel/shared/bridge';

/**
 * The desktop app's half of the bridge's relay transport, the one the
 * Firefox extension's content script (extension/entrypoints/relay.content.ts)
 * provides: the page's window messages go to the main process over IPC, and
 * the answers and pushes come back as window messages. The page's own code
 * (detectExtension, relayBridge) is unchanged.
 *
 * It runs in an isolated world, so the page can't reach ipcRenderer.
 */

/**
 * Tells the site it's the desktop app (app/src/config.ts), so it doesn't
 * ask for the extension, and gives its Settings page the app's own settings
 * (app/src/desktop.ts).
 */
contextBridge.exposeInMainWorld('cielDesktop', {
  platform: process.platform,
  onOpenLink: (callback: (route: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, route: string) => callback(route);
    ipcRenderer.on('ciel-desktop:open-link', handler);
    return () => ipcRenderer.removeListener('ciel-desktop:open-link', handler);
  },
  settings: {
    get: () => ipcRenderer.invoke('ciel-desktop:settings'),
    set: (change: unknown) => ipcRenderer.invoke('ciel-desktop:set-settings', change),
  },
  miniPlayer: {
    open: () => ipcRenderer.send('mini-player:open'),
    update: (state: unknown) => ipcRenderer.send('mini-player:update', state),
    updatePanel: (data: unknown) => ipcRenderer.send('mini-player:panel-data', data),
    onPanel: (callback: (panel: 'queue' | 'lyrics' | null) => void) => {
      const handler = (_event: unknown, panel: 'queue' | 'lyrics' | null) => callback(panel);
      ipcRenderer.on('mini-player:panel', handler);
      return () => ipcRenderer.removeListener('mini-player:panel', handler);
    },
    onVisibility: (callback: (visible: boolean) => void) => {
      const handler = (_event: unknown, visible: boolean) => callback(visible);
      ipcRenderer.on('mini-player:visibility', handler);
      ipcRenderer.send('mini-player:query');
      return () => ipcRenderer.removeListener('mini-player:visibility', handler);
    },
    onAction: (callback: (action: unknown) => void) => {
      const handler = (_event: unknown, action: unknown) => callback(action);
      ipcRenderer.on('mini-player:action', handler);
      return () => ipcRenderer.removeListener('mini-player:action', handler);
    },
  },
  paths: {
    root: () => ipcRenderer.invoke('ciel-app:get-root'),
  },
  downloads: {
    save: (name: string, extension: string, bytes: Uint8Array) =>
      ipcRenderer.invoke('ciel-downloads:save', name, extension, bytes),
    saveLyrics: (name: string, extension: string, content: string) =>
      ipcRenderer.invoke('ciel-downloads:save-lyrics', name, extension, content),
    readLyrics: (path: string) => ipcRenderer.invoke('ciel-downloads:read-lyrics', path),
    saveAnimatedArt: (name: string, extension: string, bytes: Uint8Array) =>
      ipcRenderer.invoke('ciel-downloads:save-animated-art', name, extension, bytes),
    findAnimatedArt: (query: { songPath?: string | null; title?: string | null; artist?: string | null; album?: string | null }) =>
      ipcRenderer.invoke('ciel-downloads:find-animated-art', query),
    exists: (path: string) => ipcRenderer.invoke('ciel-downloads:exists', path),
    list: () => ipcRenderer.invoke('ciel-downloads:list'),
    remove: (path: string) => ipcRenderer.invoke('ciel-downloads:remove', path),
    reveal: (path: string | null) => ipcRenderer.invoke('ciel-downloads:reveal', path),
  },
  config: {
    get: () => ipcRenderer.invoke('ciel-config:get'),
    set: (patch: unknown) => ipcRenderer.invoke('ciel-config:set', patch),
  },
  playback: {
    get: () => ipcRenderer.invoke('ciel-playback:get'),
    set: (state: unknown) => ipcRenderer.invoke('ciel-playback:set', state),
    saveNow: (state: unknown) => ipcRenderer.send('ciel-playback:save-now', state),
    updateThumbar: (state: {
      hasTrack: boolean;
      playing: boolean;
      hasNext: boolean;
      shuffle: boolean;
      repeat: 'off' | 'all' | 'one';
    }) => ipcRenderer.send('ciel-playback:thumbar', state),
    onThumbarAction: (callback: (action: 'toggleShuffle' | 'previous' | 'togglePlay' | 'next' | 'cycleRepeat') => void) => {
      const handler = (_event: unknown, action: 'toggleShuffle' | 'previous' | 'togglePlay' | 'next' | 'cycleRepeat') =>
        callback(action);
      ipcRenderer.on('ciel-playback:thumbar-action', handler);
      return () => ipcRenderer.removeListener('ciel-playback:thumbar-action', handler);
    },
    updateTray: (state: {
      hasTrack: boolean;
      playing: boolean;
      hasNext: boolean;
      shuffle: boolean;
      repeat: 'off' | 'all' | 'one';
      muted: boolean;
      canRate: boolean;
      canRadio?: boolean;
      radioActive?: boolean;
      liked: boolean;
      title: string | null;
      artist: string | null;
      artworkUrl: string | null;
    }) => ipcRenderer.send('ciel-playback:tray', state),
    onTrayAction: (
      callback: (
        action:
          | 'togglePlay'
          | 'previous'
          | 'next'
          | 'toggleShuffle'
          | 'cycleRepeat'
          | 'repeatOff'
          | 'repeatAll'
          | 'repeatOne'
          | 'toggleMute'
          | 'toggleLike'
          | 'startRadio'
          | 'openArtist'
          | 'openSong',
      ) => void,
    ) => {
      const handler = (
        _event: unknown,
        action:
          | 'togglePlay'
          | 'previous'
          | 'next'
          | 'toggleShuffle'
          | 'cycleRepeat'
          | 'repeatOff'
          | 'repeatAll'
          | 'repeatOne'
          | 'toggleMute'
          | 'toggleLike'
          | 'startRadio'
          | 'openArtist'
          | 'openSong',
      ) => callback(action);
      ipcRenderer.on('ciel-playback:tray-action', handler);
      return () => ipcRenderer.removeListener('ciel-playback:tray-action', handler);
    },
    onTrayRpc: (
      callback: (request: { id: number; type: 'getPlaylists' } | { id: number; type: 'addToPlaylist'; playlistId: string }) => void,
    ) => {
      const handler = (
        _event: unknown,
        request: { id: number; type: 'getPlaylists' } | { id: number; type: 'addToPlaylist'; playlistId: string },
      ) => callback(request);
      ipcRenderer.on('ciel-playback:tray-rpc', handler);
      return () => ipcRenderer.removeListener('ciel-playback:tray-rpc', handler);
    },
    sendTrayRpcResult: (result: {
      id: number;
      ok: boolean;
      playlists?: { playlistId: string; title: string }[];
      error?: string;
    }) => ipcRenderer.send('ciel-playback:tray-rpc-result', result),
  },
  connect: {
    snapshot: () => ipcRenderer.invoke('ciel-connect:snapshot'),
    set: (change: unknown) => ipcRenderer.invoke('ciel-connect:set', change),
    pair: (id: string) => ipcRenderer.invoke('ciel-connect:pair', id),
    cancelPairing: () => ipcRenderer.invoke('ciel-connect:cancel-pairing'),
    forget: (id: string) => ipcRenderer.invoke('ciel-connect:forget', id),
    rescan: () => ipcRenderer.invoke('ciel-connect:rescan'),
    send: (id: string, message: unknown) => ipcRenderer.invoke('ciel-connect:send', id, message),
    onEvent: (callback: (event: unknown) => void) => {
      const handler = (_event: unknown, value: unknown) => callback(value);
      ipcRenderer.on('ciel-connect:event', handler);
      return () => ipcRenderer.removeListener('ciel-connect:event', handler);
    },
  },
  updates: {
    snapshot: () => ipcRenderer.invoke('ciel-update:snapshot'),
    check: () => ipcRenderer.invoke('ciel-update:check'),
    download: () => ipcRenderer.invoke('ciel-update:download'),
    cancel: () => ipcRenderer.invoke('ciel-update:cancel'),
    install: () => ipcRenderer.invoke('ciel-update:install'),
    openRelease: () => ipcRenderer.invoke('ciel-update:open-release'),
    onChange: (callback: (snapshot: unknown) => void) => {
      const handler = (_event: unknown, value: unknown) => callback(value);
      ipcRenderer.on('ciel-update:event', handler);
      return () => ipcRenderer.removeListener('ciel-update:event', handler);
    },
  },
  windowControls: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close'),
  },
  window: {
    state: () => ipcRenderer.invoke('ciel-window:state'),
    setFullScreen: (on: boolean) => ipcRenderer.invoke('ciel-window:set-fullscreen', on),
    onStateChange: (callback: (state: { maximized: boolean; fullscreen: boolean }) => void) => {
      const handler = (_event: unknown, value: { maximized: boolean; fullscreen: boolean }) => callback(value);
      ipcRenderer.on('ciel-desktop:window-state', handler);
      return () => ipcRenderer.removeListener('ciel-desktop:window-state', handler);
    },
  },
  openExternal: (url: string) => ipcRenderer.send('ciel-desktop:open-external', url),
  // Bit-Perfect (WASAPI Exclusive) is Windows-only: elsewhere the page sees no bridge and keeps shared output.
  exclusiveAudio: process.platform !== 'win32' ? undefined : {
    supported: () => ipcRenderer.invoke('ciel-exclusive:supported'),
    capabilities: () => ipcRenderer.invoke('ciel-exclusive:capabilities'),
    listDevices: () => ipcRenderer.invoke('ciel-exclusive:devices'),
    state: () => ipcRenderer.invoke('ciel-exclusive:state'),
    start: (options: unknown) => ipcRenderer.invoke('ciel-exclusive:start', options),
    pause: () => ipcRenderer.invoke('ciel-exclusive:pause'),
    resume: () => ipcRenderer.invoke('ciel-exclusive:resume'),
    seek: (sec: number) => ipcRenderer.invoke('ciel-exclusive:seek', sec),
    stop: () => ipcRenderer.invoke('ciel-exclusive:stop'),
    onStateChange: (callback: (state: unknown) => void) => {
      const handler = (_event: unknown, state: unknown) => callback(state);
      ipcRenderer.on('ciel-exclusive:state', handler);
      return () => ipcRenderer.removeListener('ciel-exclusive:state', handler);
    },
  },
});

window.addEventListener('message', (event: MessageEvent) => {
  if (event.source !== window || event.origin !== location.origin) return;
  if (!isBridgeRequest(event.data)) return;
  const request = event.data;
  ipcRenderer
    .invoke('ciel-bridge:call', request)
    .then((response: unknown) => {
      if (response) window.postMessage(response, location.origin);
    })
    .catch((error: unknown) => window.postMessage(errorResponse(request.id, 'internal', String(error)), location.origin));
});

ipcRenderer.on('ciel-bridge:event', (_event, payload: BridgeEvent) => {
  const message: BridgeEventMessage = { channel: BRIDGE_CHANNEL, direction: 'event', payload };
  window.postMessage(message, location.origin);
});
