import { contextBridge, ipcRenderer } from 'electron';
import type { SerializedTranslationModel } from '../src/types/translation';

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  openImportFile: () => ipcRenderer.invoke('dialog:openImportFile'),
  saveFile: (args: {
    defaultName: string;
    content: string;
    filters: { name: string; extensions: string[] }[];
  }) => ipcRenderer.invoke('dialog:saveFile', args),
  openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
  translateOnline: (text: string, target: string) =>
    ipcRenderer.invoke('translation:translateOnline', text, target),
  onBeforeClose: (callback: () => void) => {
    ipcRenderer.on('app:before-close', callback);
  },
  forceClose: () => ipcRenderer.invoke('app:forceClose'),
  translationModelCache: {
    read: (key: string): Promise<SerializedTranslationModel | null> =>
      ipcRenderer.invoke('translationCache:read', key),
    write: (key: string, data: SerializedTranslationModel): Promise<boolean> =>
      ipcRenderer.invoke('translationCache:write', key, data),
  },
});
