import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  openRisFile: () => ipcRenderer.invoke('dialog:openRisFile'),
  openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
});
