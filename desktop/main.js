const path = require('path');
const { app, BrowserWindow, Menu, dialog } = require('electron');

// Ensure offline persistent SQLite storage lives inside project/data by default
if (!process.env.DB_CLIENT) process.env.DB_CLIENT = 'sqlite';
if (!process.env.SQLITE_PATH) {
  process.env.SQLITE_PATH = path.resolve(__dirname, '..', 'data', 'cricpulse.db');
}

const { startServer } = require('../backend/server');

let mainWindow = null;
let serverInstance = null;

function createWindow(url) {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1024,
    minHeight: 700,
    title: 'CricPulse — Cricket Information, Streaming & Match Intelligence',
    backgroundColor: '#0b1727',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  const menuTemplate = [
    {
      label: 'CricPulse',
      submenu: [
        { label: 'Home Dashboard', click: () => mainWindow?.loadURL(url) },
        { label: 'Live Scores', click: () => mainWindow?.loadURL(`${url}/live`) },
        { label: 'Admin Console', click: () => mainWindow?.loadURL(`${url}/admin`) },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'Navigate',
      submenu: [
        { label: 'Back', click: () => mainWindow?.webContents.goBack() },
        { label: 'Forward', click: () => mainWindow?.webContents.goForward() }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));

  mainWindow.loadURL(url);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    // Bind port 0 so desktop app never collides with any already-running port
    serverInstance = await startServer(0);
    const appUrl = `http://127.0.0.1:${serverInstance.port}`;
    createWindow(appUrl);
  } catch (err) {
    dialog.showErrorBox('CricPulse Startup Error', err.message || String(err));
    app.quit();
  }
});

app.on('window-all-closed', async () => {
  if (serverInstance) {
    await serverInstance.stop().catch(() => {});
    serverInstance = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
