import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { decodeBuffer } from '../src/parsers/risParser';
import { parseImportString } from '../src/parsers/importParser';
import type { SerializedTranslationModel } from '../src/types/translation';

let mainWindow: BrowserWindow | null = null;
let forceQuit = false;

const IMPORT_FILTERS = [
  {
    name: 'References (RIS, BibTeX, EndNote, MEDLINE, CSV)',
    extensions: ['ris', 'bib', 'enw', 'nbib', 'medline', 'csv', 'txt'],
  },
  { name: 'RIS', extensions: ['ris', 'txt'] },
  { name: 'BibTeX', extensions: ['bib'] },
  { name: 'EndNote', extensions: ['enw'] },
  { name: 'PubMed / MEDLINE', extensions: ['nbib', 'medline'] },
  { name: 'CSV', extensions: ['csv'] },
];

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1024,
    minHeight: 640,
    center: true,
    autoHideMenuBar: true,
    backgroundColor: '#F2F3EF',
    icon: path.join(__dirname, '../dist/logo.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
    show: false,
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Ask the renderer before closing so unsaved marks are not lost.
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

// Import handler: reads any supported reference format and parses it.
ipcMain.handle('dialog:openImportFile', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Import references',
    filters: IMPORT_FILTERS,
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
    const articles = parseImportString(decoded, fileName);
    const warning = articles.length === 0 && decoded.trim().length > 0 ? 'noRecords' : undefined;
    return {
      canceled: false,
      filePath,
      fileName,
      articles,
      warning,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Could not read the file';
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
      title: 'Export articles',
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
      const message = err instanceof Error ? err.message : 'Could not save the file';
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

// Online translation used for language pairs without an offline model.
// Runs in the main process so the renderer has no cross-origin or CSP
// restrictions; the request goes to the public Google Translate endpoint
// with automatic source language detection.
const TRANSLATE_TARGET_PATTERN = /^[a-z]{2}$/;

ipcMain.handle('translation:translateOnline', async (_event, text: string, target: string): Promise<string> => {
  if (typeof text !== 'string' || text.trim() === '') return '';
  if (!TRANSLATE_TARGET_PATTERN.test(target)) {
    throw new Error('Unsupported target language');
  }

  const url =
    'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl=' +
    encodeURIComponent(target);
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ q: text }).toString(),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    throw new Error(`Online translation failed with HTTP ${response.status}`);
  }
  const data = (await response.json()) as [Array<[string]>];
  return data[0].map((segment) => segment[0]).join('');
});

// On-disk cache for Bergamot translation models in userData, so each
// model is downloaded once per machine, not once per launch. Stored as one
// file per buffer plus a manifest describing optional parts.
const CACHE_KEY_PATTERN = /^[a-z]{2}-[a-z]{2}$/;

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
  if (!CACHE_KEY_PATTERN.test(key)) return null;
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
    // Cache miss or corrupted cache — the caller downloads again.
    return null;
  }
});

ipcMain.handle(
  'translationCache:write',
  async (_event, key: string, data: SerializedTranslationModel): Promise<boolean> => {
    if (!CACHE_KEY_PATTERN.test(key)) return false;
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
      // Non-fatal — translation still works this session, re-downloads next time.
      return false;
    }
  },
);

app.setName('Winnow');

app.on('window-all-closed', () => {
  app.quit();
  mainWindow = null;
});

app.whenReady().then(createWindow);
