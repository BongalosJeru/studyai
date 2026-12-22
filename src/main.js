const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs   = require('fs');

// ── CUSTOM DATA PATH ─────────────────────────────────────────────────────────
// At install time, electron-builder writes a config.json next to the exe.
// If it exists and has a dataPath, we use that drive/folder for user data.
function resolveDataPath() {
  try {
    const configPath = path.join(path.dirname(process.execPath), 'config.json');
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (cfg.dataPath) {
        const resolved = path.resolve(cfg.dataPath, 'StudyAI');
        fs.mkdirSync(resolved, { recursive: true });
        return resolved;
      }
    }
  } catch {}
  // Default: standard app data location
  return path.join(app.getPath('appData'), 'studyai-source-demo');
}

const dataPath = resolveDataPath();
fs.mkdirSync(dataPath, { recursive: true });
app.setPath('userData', dataPath);

// ── WINDOW ────────────────────────────────────────────────────────────────────
function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'StudyAI',
    icon: path.join(__dirname, '../assets/icon.ico'),
    backgroundColor: '#06080f',
    autoHideMenuBar: true,
    menuBarVisible: false,
  });

  win.setMenu(null);

  win.loadFile(path.join(__dirname, 'renderer/index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });