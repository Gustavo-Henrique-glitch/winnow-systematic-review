import type { Article } from './article';
import type { SerializedTranslationModel } from './translation';

export interface OpenImportResult {
  canceled: boolean;
  filePath?: string;
  fileName?: string;
  articles?: Article[];
  error?: string;
  /** Set when the file had content but no record was recognized. */
  warning?: 'noRecords';
}

export interface SaveFileResult {
  canceled: boolean;
  filePath?: string;
  error?: string;
}

export interface ElectronAPI {
  platform: string;
  openImportFile: () => Promise<OpenImportResult | null>;
  saveFile: (args: {
    defaultName: string;
    content: string;
    filters: { name: string; extensions: string[] }[];
  }) => Promise<SaveFileResult | null>;
  openExternal: (url: string) => Promise<boolean>;
  translateOnline: (text: string, target: string) => Promise<string>;
  onBeforeClose?: (callback: () => void) => void;
  forceClose?: () => Promise<void>;
  /** On-disk cache for Bergamot translation models in userData. */
  translationModelCache?: {
    read: (key: string) => Promise<SerializedTranslationModel | null>;
    write: (key: string, data: SerializedTranslationModel) => Promise<boolean>;
  };
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
