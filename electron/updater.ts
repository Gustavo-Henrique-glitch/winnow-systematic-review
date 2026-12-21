import { app, ipcMain, shell, type BrowserWindow } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  AppImageUpdater,
  DebUpdater,
  NsisUpdater,
  PacmanUpdater,
  RpmUpdater,
  type BaseUpdater,
  type ProgressInfo,
  type UpdateInfo,
} from 'electron-updater';
import type { UpdateState } from '../src/types/update';

const RELEASES_URL =
  'https://github.com/Gustavo-Henrique-glitch/winnow-systematic-review/releases/latest';
const INITIAL_CHECK_DELAY_MS = 4_000;
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

interface UpdaterOptions {
  getWindow: () => BrowserWindow | null;
  onQuitForUpdate: () => void;
  onQuitForUpdateCancelled: () => void;
}

interface ResolvedUpdater {
  updater: BaseUpdater | null;
  canAutoInstall: boolean;
}

function resolveUpdater(): ResolvedUpdater {
  if (!app.isPackaged) {
    return { updater: null, canAutoInstall: false };
  }

  if (process.platform === 'win32') {
    const isPortable = Boolean(process.env.PORTABLE_EXECUTABLE_FILE);
    return { updater: new NsisUpdater(), canAutoInstall: !isPortable };
  }

  if (process.platform === 'linux') {
    if (process.env.APPIMAGE) {
      return { updater: new AppImageUpdater(), canAutoInstall: true };
    }

    let packageType = '';
    try {
      packageType = fs
        .readFileSync(path.join(process.resourcesPath, 'package-type'), 'utf-8')
        .trim();
    } catch {
      // Not installed from a package manager: no in-app install path.
    }

    switch (packageType) {
      case 'deb':
        return { updater: new DebUpdater(), canAutoInstall: true };
      case 'rpm':
        return { updater: new RpmUpdater(), canAutoInstall: true };
      case 'pacman':
        return { updater: new PacmanUpdater(), canAutoInstall: true };
      default:
        return { updater: null, canAutoInstall: false };
    }
  }

  return { updater: null, canAutoInstall: false };
}

export function setupAutoUpdater({
  getWindow,
  onQuitForUpdate,
  onQuitForUpdateCancelled,
}: UpdaterOptions): void {
  const resolved = resolveUpdater();
  const updater = resolved.updater;
  const canAutoInstall = resolved.canAutoInstall;
  let state: UpdateState = updater ? { status: 'idle' } : { status: 'unsupported' };
  let availableVersion = '';
  let quittingForUpdate = false;

  const publishState = (next: UpdateState) => {
    state = next;
    const window = getWindow();
    if (window && !window.isDestroyed()) {
      window.webContents.send('updater:status', state);
    }
  };

  const errorDetail = (error: unknown): string =>
    error instanceof Error ? error.message : String(error);

  const checkForUpdates = async (): Promise<UpdateState> => {
    if (!updater) {
      publishState({ status: 'unsupported' });
      return state;
    }
    if (state.status === 'downloading' || state.status === 'downloaded') {
      return state;
    }

    publishState({ status: 'checking' });
    try {
      await updater.checkForUpdates();
    } catch (error) {
      if (state.status === 'checking') {
        publishState({ status: 'error', detail: errorDetail(error) });
      }
    }
    return state;
  };

  if (updater) {
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = true;
    updater.logger = console;

    updater.on('checking-for-update', () => publishState({ status: 'checking' }));
    updater.on('update-available', (info: UpdateInfo) => {
      availableVersion = info.version;
      publishState({ status: 'available', version: info.version, canAutoInstall });
    });
    updater.on('update-not-available', () => {
      availableVersion = '';
      publishState({ status: 'not-available', checkedAt: Date.now() });
    });
    updater.on('download-progress', (progress: ProgressInfo) => {
      publishState({
        status: 'downloading',
        version: availableVersion,
        percent: Math.min(100, Math.max(0, Math.round(progress.percent))),
      });
    });
    updater.on('update-downloaded', (info: UpdateInfo) => {
      availableVersion = info.version;
      publishState({ status: 'downloaded', version: info.version, canAutoInstall });
    });
    updater.on('error', (error: Error) => {
      if (quittingForUpdate) {
        quittingForUpdate = false;
        onQuitForUpdateCancelled();
      }
      publishState({ status: 'error', detail: errorDetail(error) });
    });

    setTimeout(() => {
      void checkForUpdates();
    }, INITIAL_CHECK_DELAY_MS);
    setInterval(() => {
      void checkForUpdates();
    }, CHECK_INTERVAL_MS);
  }

  const openReleasePage = async (): Promise<boolean> => {
    const url = availableVersion
      ? `https://github.com/Gustavo-Henrique-glitch/winnow-systematic-review/releases/tag/v${availableVersion}`
      : RELEASES_URL;
    await shell.openExternal(url);
    return true;
  };

  ipcMain.handle('updater:getStatus', () => state);
  ipcMain.handle('updater:check', () => checkForUpdates());
  ipcMain.handle('updater:openRelease', () => openReleasePage());

  ipcMain.handle('updater:download', async () => {
    if (!updater || state.status !== 'available') return;
    if (!canAutoInstall) {
      await openReleasePage();
      return;
    }

    publishState({ status: 'downloading', version: state.version, percent: 0 });
    try {
      await updater.downloadUpdate();
    } catch (error) {
      publishState({ status: 'error', detail: errorDetail(error) });
    }
  });

  ipcMain.handle('updater:install', () => {
    if (!updater || !canAutoInstall || state.status !== 'downloaded') return;
    quittingForUpdate = true;
    onQuitForUpdate();
    updater.quitAndInstall(true, true);
  });
}
