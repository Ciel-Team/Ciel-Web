import { contextBridge, ipcRenderer } from 'electron';
import type { MiniPlayerAction, MiniPlayerState } from './miniPlayerProtocol';
import type { MiniPlayerPanelData } from './miniPlayerPanels';

contextBridge.exposeInMainWorld('cielMiniPlayer', {
  send: (action: MiniPlayerAction) => ipcRenderer.send('mini-player:command', action),
  onPanelData: (callback: (data: MiniPlayerPanelData) => void) => {
    const handler = (_event: unknown, data: MiniPlayerPanelData) => callback(data);
    ipcRenderer.on('mini-player:panel-data', handler);
    return () => ipcRenderer.removeListener('mini-player:panel-data', handler);
  },
  onState: (callback: (state: MiniPlayerState) => void) => {
    const handler = (_event: unknown, state: MiniPlayerState) => callback(state);
    ipcRenderer.on('mini-player:state', handler);
    return () => ipcRenderer.removeListener('mini-player:state', handler);
  },
});
