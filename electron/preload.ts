import { contextBridge, ipcRenderer } from 'electron';
import type { SerializedTranslationModel } from '../src/types/translation';
import type { UninstallResult, UpdateState } from '../src/types/update';

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  openImportFile: () => ipcRenderer.invoke('dialog:openImportFile'),
  saveFile: (args: { defaultName: string; content: string }) =>
    ipcRenderer.invoke('dialog:saveFile', args),
  openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
  translateOnline: (text: string, target: string, source?: string) =>
    ipcRenderer.invoke('translation:translateOnline', text, target, source),
  onBeforeClose: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('app:before-close', listener);
    return () => ipcRenderer.removeListener('app:before-close', listener);
  },
  forceClose: () => ipcRenderer.invoke('app:forceClose'),
  uninstall: (): Promise<UninstallResult> => ipcRenderer.invoke('app:uninstall'),
  updater: {
    getStatus: (): Promise<UpdateState> => ipcRenderer.invoke('updater:getStatus'),
    check: (): Promise<UpdateState> => ipcRenderer.invoke('updater:check'),
    download: (): Promise<void> => ipcRenderer.invoke('updater:download'),
    install: (): Promise<void> => ipcRenderer.invoke('updater:install'),
    openRelease: (): Promise<boolean> => ipcRenderer.invoke('updater:openRelease'),
    onStatus: (callback: (state: UpdateState) => void) => {
      ipcRenderer.on('updater:status', (_event, state: UpdateState) => callback(state));
    },
  },
  translationModelCache: {
    read: (key: string): Promise<SerializedTranslationModel | null> =>
      ipcRenderer.invoke('translationCache:read', key),
    write: (key: string, data: SerializedTranslationModel): Promise<boolean> =>
      ipcRenderer.invoke('translationCache:write', key, data),
  },
});
