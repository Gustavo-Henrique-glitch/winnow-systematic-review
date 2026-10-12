import type { Article } from './article';

export interface OpenRisResult {
  canceled: boolean;
  filePath?: string;
  fileName?: string;
  articles?: Article[];
  error?: string;
}

export interface ElectronAPI {
  platform: string;
  openRisFile: () => Promise<OpenRisResult | null>;
  openExternal: (url: string) => Promise<boolean>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
