import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { parseRisString, decodeBuffer, getEmptyResultWarning } from '../src/parsers/risParser';
import type { SerializedTranslationModel } from '../src/types/translation';

let mainWindow: BrowserWindow | null = null;
let forceQuit = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Proteção contra fechamento acidental com marcações não salvas (Fase 9)
  mainWindow.on('close', (e) => {
    if (forceQuit) return;
    e.preventDefault();
    mainWindow?.webContents.send('app:before-close');
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

// IPC Handlers
ipcMain.handle('dialog:openRisFile', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Importar arquivo .ris',
    filters: [
      { name: 'Arquivos RIS (*.ris, *.txt)', extensions: ['ris', 'txt'] },
      { name: 'Todos os arquivos', extensions: ['*'] },
    ],
    properties: ['openFile'],
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true };
  }

  const filePath = result.filePaths[0];
  const fileName = path.basename(filePath);

  try {
    const buffer = await fs.promises.readFile(filePath);
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    const decoded = decodeBuffer(arrayBuffer);
    const articles = parseRisString(decoded);
    const warning = getEmptyResultWarning(decoded, articles.length) ?? undefined;
    return {
      canceled: false,
      filePath,
      fileName,
      articles,
      warning,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Falha ao ler o arquivo';
    return {
      canceled: false,
      error: message,
    };
  }
});

ipcMain.handle(
  'dialog:saveFile',
  async (
    _event,
    {
      defaultName,
      content,
      filters,
    }: {
      defaultName: string;
      content: string;
      filters: { name: string; extensions: string[] }[];
    },
  ) => {
    if (!mainWindow) return null;
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Salvar arquivo exportado',
      defaultPath: defaultName,
      filters,
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }

    try {
      await fs.promises.writeFile(result.filePath, content, 'utf-8');
      return { canceled: false, filePath: result.filePath };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Falha ao salvar o arquivo';
      return { canceled: false, error: message };
    }
  },
);

ipcMain.handle('shell:openExternal', async (_event, url: string) => {
  if (url.startsWith('http://') || url.startsWith('https://')) {
    await shell.openExternal(url);
    return true;
  }
  return false;
});

ipcMain.handle('app:forceClose', () => {
  forceQuit = true;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.close();
  }
});

// Fase M4 — disk cache for Bergamot translation models in userData, so
// the ~17-22MB EN→PT model is downloaded once per machine, not once per
// launch. The renderer can't touch the filesystem directly
// (nodeIntegration: false), so this persists/restores the raw
// ArrayBuffers on its behalf. Stored as one file per buffer plus a
// manifest describing which optional parts (qualityModel/config/vocab
// count) were present, since that varies per language model.
function translationCacheDir(key: string): string {
  return path.join(app.getPath('userData'), 'translation-models', key);
}

interface TranslationCacheManifest {
  vocabCount: number;
  hasQualityModel: boolean;
  hasConfig: boolean;
}

function toArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

ipcMain.handle('translationCache:read', async (_event, key: string): Promise<SerializedTranslationModel | null> => {
  const dir = translationCacheDir(key);
  try {
    const manifest: TranslationCacheManifest = JSON.parse(
      await fs.promises.readFile(path.join(dir, 'manifest.json'), 'utf-8'),
    );

    const model = toArrayBuffer(await fs.promises.readFile(path.join(dir, 'model.bin')));
    const shortlist = toArrayBuffer(await fs.promises.readFile(path.join(dir, 'shortlist.bin')));
    const vocabs: ArrayBuffer[] = [];
    for (let i = 0; i < manifest.vocabCount; i++) {
      vocabs.push(toArrayBuffer(await fs.promises.readFile(path.join(dir, `vocab-${i}.bin`))));
    }

    const result: SerializedTranslationModel = { model, shortlist, vocabs };
    if (manifest.hasQualityModel) {
      result.qualityModel = toArrayBuffer(await fs.promises.readFile(path.join(dir, 'qualityModel.bin')));
    }
    if (manifest.hasConfig) {
      result.config = JSON.parse(await fs.promises.readFile(path.join(dir, 'config.json'), 'utf-8'));
    }
    return result;
  } catch {
    // Cache miss or corrupted cache — either way, caller re-downloads.
    return null;
  }
});

ipcMain.handle(
  'translationCache:write',
  async (_event, key: string, data: SerializedTranslationModel): Promise<boolean> => {
    const dir = translationCacheDir(key);
    try {
      await fs.promises.mkdir(dir, { recursive: true });
      await fs.promises.writeFile(path.join(dir, 'model.bin'), Buffer.from(data.model));
      await fs.promises.writeFile(path.join(dir, 'shortlist.bin'), Buffer.from(data.shortlist));
      for (let i = 0; i < data.vocabs.length; i++) {
        await fs.promises.writeFile(path.join(dir, `vocab-${i}.bin`), Buffer.from(data.vocabs[i]));
      }
      if (data.qualityModel) {
        await fs.promises.writeFile(path.join(dir, 'qualityModel.bin'), Buffer.from(data.qualityModel));
      }
      if (data.config) {
        await fs.promises.writeFile(path.join(dir, 'config.json'), JSON.stringify(data.config));
      }
      const manifest: TranslationCacheManifest = {
        vocabCount: data.vocabs.length,
        hasQualityModel: Boolean(data.qualityModel),
        hasConfig: Boolean(data.config),
      };
      await fs.promises.writeFile(path.join(dir, 'manifest.json'), JSON.stringify(manifest));
      return true;
    } catch {
      // Non-fatal — translation still works this session, just re-downloads next time.
      return false;
    }
  },
);

app.on('window-all-closed', () => {
  app.quit();
  mainWindow = null;
});

app.whenReady().then(createWindow);
