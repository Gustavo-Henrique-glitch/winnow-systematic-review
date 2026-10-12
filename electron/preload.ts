import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  openRisFile: () => ipcRenderer.invoke('dialog:openRisFile'),
  saveFile: (args: {
    defaultName: string;
    content: string;
    filters: { name: string; extensions: string[] }[];
  }) => ipcRenderer.invoke('dialog:saveFile', args),
  openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
  onBeforeClose: (callback: () => void) => {
    ipcRenderer.on('app:before-close', callback);
  },
  forceClose: () => ipcRenderer.invoke('app:forceClose'),
});
