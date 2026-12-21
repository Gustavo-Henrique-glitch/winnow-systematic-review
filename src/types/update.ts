export type UpdateState =
  | { status: 'unsupported' }
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'not-available'; checkedAt: number }
  | { status: 'available'; version: string; canAutoInstall: boolean }
  | { status: 'downloading'; version: string; percent: number }
  | { status: 'downloaded'; version: string; canAutoInstall: boolean }
  | { status: 'error'; detail?: string };

export interface UninstallResult {
  success: boolean;
  error?: string;
}

export interface UpdaterAPI {
  getStatus: () => Promise<UpdateState>;
  check: () => Promise<UpdateState>;
  download: () => Promise<void>;
  install: () => Promise<void>;
  openRelease: () => Promise<boolean>;
  onStatus: (callback: (state: UpdateState) => void) => void;
}
