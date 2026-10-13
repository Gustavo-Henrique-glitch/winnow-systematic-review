import type { Article } from './article';
import type { SerializedTranslationModel } from './translation';

export interface OpenRisResult {
  canceled: boolean;
  filePath?: string;
  fileName?: string;
  articles?: Article[];
  error?: string;
  /** Set when the file had content but no RIS record was recognized. */
  warning?: string;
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
  /** Fase M4 — on-disk cache for the Bergamot translation model (~17-22MB), in userData. */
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
