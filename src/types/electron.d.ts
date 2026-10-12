import type { Article } from './article';

export interface OpenRisResult {
  canceled: boolean;
  filePath?: string;
  fileName?: string;
  articles?: Article[];
  error?: string;
}

export interface SaveFileResult {
  canceled: boolean;
  filePath?: string;
  error?: string;
}

export interface ElectronAPI {
  platform: string;
  openRisFile: () => Promise<OpenRisResult | null>;
  saveFile: (args: {
    defaultName: string;
    content: string;
    filters: { name: string; extensions: string[] }[];
  }) => Promise<SaveFileResult | null>;
  openExternal: (url: string) => Promise<boolean>;
  onBeforeClose?: (callback: () => void) => void;
  forceClose?: () => Promise<void>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
