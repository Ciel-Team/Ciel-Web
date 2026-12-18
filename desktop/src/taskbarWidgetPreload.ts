import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('cielTaskbar', {
  action: (action: string) => ipcRenderer.send('taskbar-widget:action', action),
  onState: (callback: (state: unknown) => void) => {
    const listener = (_event: unknown, state: unknown) => callback(state);
    ipcRenderer.on('taskbar-widget:state', listener);
    return () => ipcRenderer.removeListener('taskbar-widget:state', listener);
  },
});
