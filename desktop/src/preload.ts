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
 * Firefox extension's content script (web/extension/entrypoints/relay.content.ts)
 * provides: the page's window messages go to the main process over IPC, and
 * the answers and pushes come back as window messages. The page's own code
 * (detectExtension, relayBridge) is unchanged.
 *
 * It runs in an isolated world, so the page can't reach ipcRenderer.
 */

/**
 * Tells the site it's the desktop app (web/app/src/config.ts), so it doesn't
 * ask for the extension, and gives its Settings page the app's own settings
 * (web/app/src/desktop.ts).
 */
contextBridge.exposeInMainWorld('cielDesktop', {
  platform: process.platform,
  onDeepLink: (callback: (route: string) => void) => {
    const handler = (_event: unknown, route: string) => callback(route);
    ipcRenderer.on('ciel-desktop:deep-link', handler);
    void ipcRenderer.invoke('ciel-desktop:deep-link-ready');
    return () => ipcRenderer.removeListener('ciel-desktop:deep-link', handler);
  },
  link: {
    snapshot: () => ipcRenderer.invoke('ciel-link:snapshot'),
    open: () => ipcRenderer.invoke('ciel-link:open'),
    close: () => ipcRenderer.invoke('ciel-link:close'),
    stopDiscovery: () => ipcRenderer.invoke('ciel-link:stop-discovery'),
    pair: (host: string, port: number, code: string) => ipcRenderer.invoke('ciel-link:pair', host, port, code),
    forget: (id: string) => ipcRenderer.invoke('ciel-link:forget', id),
    sharing: (value: boolean) => ipcRenderer.invoke('ciel-link:sharing', value),
    fileSharing: (value: boolean) => ipcRenderer.invoke('ciel-link:file-sharing', value),
    forgetAudio: (id: string) => ipcRenderer.invoke('ciel-link:forget-audio', id),
    importAudio: () => ipcRenderer.invoke('ciel-link:import-audio'),
    bluetooth: () => ipcRenderer.invoke('ciel-link:bluetooth'),
    relay: (value: boolean) => ipcRenderer.invoke('ciel-link:relay', value),
    call: (id: string, method: string, path: string, body?: unknown) => ipcRenderer.invoke('ciel-link:call', id, method, path, body),
    respond: (id: string, value: unknown, error?: string) => ipcRenderer.invoke('ciel-link:respond', id, value, error),
    onRequest: (callback: (request: { id: string; path: string; body: unknown }) => void) => {
      const handler = (_event: unknown, request: { id: string; path: string; body: unknown }) => callback(request);
      ipcRenderer.on('ciel-link:request', handler);
      return () => ipcRenderer.removeListener('ciel-link:request', handler);
    },
  },
  netease: {
    account: () => ipcRenderer.invoke('ciel-netease:account'),
    start: () => ipcRenderer.invoke('ciel-netease:start'),
    poll: () => ipcRenderer.invoke('ciel-netease:poll'),
    cancel: () => ipcRenderer.invoke('ciel-netease:cancel'),
    signOut: () => ipcRenderer.invoke('ciel-netease:signout'),
    daily: () => ipcRenderer.invoke('ciel-netease:daily'),
    upload: () => ipcRenderer.invoke('ciel-netease:upload'),
    scrobble: (id: string, seconds: number) => ipcRenderer.invoke('ciel-netease:scrobble', id, seconds),
    search: (query: string) => ipcRenderer.invoke('ciel-netease:search', query),
    stream: (id: string) => ipcRenderer.invoke('ciel-netease:stream', id),
  },
  jiosaavn: {
    search: (query: string) => ipcRenderer.invoke('ciel-jiosaavn:search', query),
    stream: (id: string) => ipcRenderer.invoke('ciel-jiosaavn:stream', id),
  },
  settings: {
    get: () => ipcRenderer.invoke('ciel-desktop:settings'),
    set: (change: unknown) => ipcRenderer.invoke('ciel-desktop:set-settings', change),
  },
  paths: {
    root: () => ipcRenderer.invoke('ciel-app:get-root'),
  },
  downloads: {
    save: (name: string, extension: string, bytes: Uint8Array) =>
      ipcRenderer.invoke('ciel-downloads:save', name, extension, bytes),
    reveal: (path: string | null) => ipcRenderer.invoke('ciel-downloads:reveal', path),
    existing: (paths: string[]) => ipcRenderer.invoke('ciel-downloads:existing', paths),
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
  },
  replay: {
    get: () => ipcRenderer.invoke('ciel-replay:get'),
    save: (buckets: unknown) => ipcRenderer.invoke('ciel-replay:save', buckets),
    saveNow: (buckets: unknown) => ipcRenderer.send('ciel-replay:save-now', buckets),
    exportBackup: () => ipcRenderer.invoke('ciel-replay:export'),
    importBackup: () => ipcRenderer.invoke('ciel-replay:import'),
  },
  drive: {
    status: () => ipcRenderer.invoke('ciel-drive:status'),
    signIn: () => ipcRenderer.invoke('ciel-drive:sign-in'),
    signOut: () => ipcRenderer.invoke('ciel-drive:sign-out'),
    sync: () => ipcRenderer.invoke('ciel-drive:sync'),
  },
  account: {
    session: () => ipcRenderer.invoke('ciel-account:session'),
    signIn: (server: string, provider: string) => ipcRenderer.invoke('ciel-account:sign-in', server, provider),
    signOut: (server: string, everywhere: boolean) => ipcRenderer.invoke('ciel-account:sign-out', server, everywhere),
    forget: () => ipcRenderer.invoke('ciel-account:forget'),
    updateUser: (user: unknown) => ipcRenderer.invoke('ciel-account:update-user', user),
  },
  exclusiveAudio: process.platform !== 'win32' ? undefined : {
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
  updates: {
    snapshot: () => ipcRenderer.invoke('cielhaze-update:snapshot'),
    setChannel: (channel: 'stable' | 'nightly') => ipcRenderer.invoke('cielhaze-update:channel', channel),
    check: () => ipcRenderer.invoke('cielhaze-update:check'),
    download: () => ipcRenderer.invoke('cielhaze-update:download'),
    cancel: () => ipcRenderer.invoke('cielhaze-update:cancel'),
    install: () => ipcRenderer.invoke('cielhaze-update:install'),
    openRelease: () => ipcRenderer.invoke('cielhaze-update:open-release'),
    onChange: (callback: (snapshot: unknown) => void) => {
      const handler = (_event: unknown, value: unknown) => callback(value);
      ipcRenderer.on('cielhaze-update:event', handler);
      return () => ipcRenderer.removeListener('cielhaze-update:event', handler);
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
