import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // Will be populated with IPC methods in later phases
  platform: process.platform,
});
