import { app, BrowserWindow, Menu, session } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { registerFileHandlers } from './ipc/files';
import { PythonProcessManager, registerProcessHandlers } from './ipc/processes';
import { registerSettingsHandlers, SettingsRepository } from './ipc/settings';
import { registerTerminalHandlers, TerminalManager } from './ipc/terminal';
import { PathPolicy } from './security/pathPolicy';

const currentDirectory = __dirname;
let mainWindow: BrowserWindow | undefined;
const pythonManager = new PythonProcessManager();
const terminalManager = new TerminalManager();
const pathPolicy = new PathPolicy();
let stopWatcher: (() => void) | undefined;

// Evita janelas pretas causadas por drivers/compositores incompatíveis no alvo Windows inicial.
if (process.platform === 'win32') app.disableHardwareAcceleration();

function createWindow(): BrowserWindow {
  const smokeTest = process.env.LUNAVEX_SMOKE_TEST === '1';
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 880,
    minHeight: 600,
    show: false,
    backgroundColor: '#0d0f14',
    title: 'Lunavex IDE',
    icon: path.join(currentDirectory, '..', 'build', 'icon.ico'),
    webPreferences: {
      preload: path.join(currentDirectory, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  window.once('ready-to-show', () => {
    if (!smokeTest) window.show();
  });
  window.webContents.on('did-fail-load', (_event, code, description, url) => {
    console.error(`Falha ao carregar o renderer (${code}) em ${url}: ${description}`);
    if (smokeTest) app.exit(1);
  });
  if (smokeTest) {
    window.webContents.on('console-message', (details) => {
      if (details.level === 'error') console.error(`RENDERER_CONSOLE_ERROR ${details.message}`);
    });
    const timeout = setTimeout(() => {
      console.error('SMOKE_TEST_TIMEOUT');
      app.exit(1);
    }, 15_000);
    window.webContents.once('did-finish-load', () => {
      const inspect = (): void => {
        void window.webContents
          .executeJavaScript(
            "JSON.stringify({ app: Boolean(document.querySelector('.app')), ide: Boolean(window.ide), files: Boolean(window.ide?.files?.chooseFolder), terminal: Boolean(window.ide?.terminal?.start), editor: Boolean(document.querySelector('.monaco-editor')) && !document.querySelector('.editor-loading') })",
          )
          .then((result: string) => {
            const state = JSON.parse(result) as Record<string, boolean>;
            const healthy = Object.values(state).every(Boolean);
            if (healthy) {
              clearTimeout(timeout);
              console.log(`SMOKE_TEST_STATE ${result}`);
              console.log('SMOKE_TEST_OK');
              app.exit(0);
            } else {
              setTimeout(inspect, 200);
            }
          })
          .catch((error: unknown) => {
            clearTimeout(timeout);
            console.error('SMOKE_TEST_FAILED', error);
            app.exit(1);
          });
      };
      setTimeout(inspect, 150);
    });
  }
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => {
    const developmentUrl = process.env.VITE_DEV_SERVER_URL;
    const productionRoot = pathToFileURL(path.join(currentDirectory, '..', 'dist') + path.sep).href;
    const allowed = developmentUrl ? url.startsWith(developmentUrl) : url.startsWith(productionRoot);
    if (!allowed) event.preventDefault();
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    void window.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void window.loadFile(
      path.join(currentDirectory, '..', 'dist', 'index.html'),
      smokeTest ? { query: { smoke: '1' } } : undefined,
    );
  }
  return window;
}

void app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          process.env.VITE_DEV_SERVER_URL
            ? "default-src 'self' http://127.0.0.1:5173; script-src 'self' 'unsafe-eval' http://127.0.0.1:5173; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; connect-src 'self' ws://127.0.0.1:5173 http://127.0.0.1:5173"
            : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; connect-src 'self'; worker-src 'self' blob:",
        ],
      },
    });
  });

  mainWindow = createWindow();
  stopWatcher = registerFileHandlers(mainWindow, pathPolicy);
  registerProcessHandlers(mainWindow.webContents, pathPolicy, pythonManager);
  registerTerminalHandlers(mainWindow.webContents, pathPolicy, terminalManager);
  registerSettingsHandlers(new SettingsRepository());

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow();
  });
});

app.on('before-quit', () => {
  stopWatcher?.();
  terminalManager.stop();
  void pythonManager.stop();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
