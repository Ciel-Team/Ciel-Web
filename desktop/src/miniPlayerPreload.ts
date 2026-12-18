import { contextBridge, ipcRenderer } from 'electron';
import type { MiniPlayerAction, MiniPlayerState } from './miniPlayerProtocol';

contextBridge.exposeInMainWorld('cielMiniPlayer', {
  send: (action: MiniPlayerAction) => ipcRenderer.send('mini-player:command', action),
  onState: (callback: (state: MiniPlayerState) => void) => {
    const handler = (_event: unknown, state: MiniPlayerState) => callback(state);
    ipcRenderer.on('mini-player:state', handler);
    return () => ipcRenderer.removeListener('mini-player:state', handler);
  },
});
