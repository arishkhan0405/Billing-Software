const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;
let serverInstance = null;

function loadEnvironment() {
  const dotenv = require('dotenv');
  const candidates = [
    path.join(app.getPath('userData'), '.env'),
    path.join(process.resourcesPath || '', '.env'),
    path.resolve(__dirname, '../.env'),
  ];
  for (const envPath of candidates) {
    if (envPath && fs.existsSync(envPath)) {
      dotenv.config({ path: envPath });
      return;
    }
  }
}

async function createWindow() {
  const isDev = process.env.ELECTRON_DEV === 'true';
  let targetUrl = 'http://localhost:5173';

  if (!isDev) {
    loadEnvironment();
    try {
      const { startServer } = require('../server/index');
      const started = await startServer(0);
      serverInstance = started.server;
      targetUrl = `http://127.0.0.1:${started.port}`;
    } catch (err) {
      dialog.showErrorBox(
        'Database Connection Error',
        `Could not start local billing server or connect to PostgreSQL/Supabase.\n\nError: ${err.message}\n\nPlease ensure PostgreSQL is running or configure DATABASE_URL in .env.`
      );
      app.quit();
      return;
    }
  }

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    title: 'BlueFlame LPG & Battery Billing System',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  await mainWindow.loadURL(targetUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (serverInstance) {
    serverInstance.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
