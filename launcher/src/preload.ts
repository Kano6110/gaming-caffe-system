import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('station', {
  state: () => ipcRenderer.invoke('station:state'),
  subscribe(callback: (state: unknown) => void) {
    const listener = (_event: Electron.IpcRendererEvent, state: unknown) => callback(state);
    ipcRenderer.on('station:changed', listener);
    return () => ipcRenderer.removeListener('station:changed', listener);
  },
  login: (username: string, password: string) => ipcRenderer.invoke('station:login', username, password),
  logout: () => ipcRenderer.invoke('station:logout'),
});
