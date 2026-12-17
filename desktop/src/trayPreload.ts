import { contextBridge, ipcRenderer } from 'electron';

export type TrayPopupAction =
  | 'togglePlay'
  | 'previous'
  | 'next'
  | 'toggleShuffle'
  | 'cycleRepeat'
  | 'toggleMute'
  | 'toggleLike'
  | 'startRadio'
  | 'openArtist'
  | 'openSong'
  | 'show'
  | 'hide'
  | 'quit';

contextBridge.exposeInMainWorld('cielTray', {
  getState: () => ipcRenderer.invoke('ciel-tray:get-state'),
  onState: (callback: (state: unknown) => void) => {
    const handler = (_event: unknown, state: unknown) => callback(state);
    ipcRenderer.on('ciel-tray:state', handler);
    return () => ipcRenderer.removeListener('ciel-tray:state', handler);
  },
  onReset: (callback: () => void) => {
    const handler = () => callback();
    ipcRenderer.on('ciel-tray:reset', handler);
    return () => ipcRenderer.removeListener('ciel-tray:reset', handler);
  },
  getPlaylists: () => ipcRenderer.invoke('ciel-tray:get-playlists'),
  addToPlaylist: (playlistId: string) => ipcRenderer.invoke('ciel-tray:add-to-playlist', playlistId),
  sendAction: (action: TrayPopupAction) => ipcRenderer.send('ciel-tray:action', action),
  resize: (height: number) => ipcRenderer.send('ciel-tray:resize', height),
  dismiss: () => ipcRenderer.send('ciel-tray:dismiss'),
});
