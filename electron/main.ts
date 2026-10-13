import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { parseRisString, decodeBuffer, getEmptyResultWarning } from '../src/parsers/risParser';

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

app.on('window-all-closed', () => {
  app.quit();
  mainWindow = null;
});

app.whenReady().then(createWindow);
