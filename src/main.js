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
const appId8='Notelume.Study.Desktop';
const icon8=path.join(__dirname,'notelume-app.ico');
if(process.platform==='win32')app.setAppUserModelId(appId8);
function windowsIdentity8(win){
 const root=path.resolve(__dirname,'..');
 const command='"'+process.execPath+'"'+(app.isPackaged?'':' "'+root+'"');
 win.setIcon(icon8);
 win.setAppDetails({appId:appId8,appIconPath:icon8,appIconIndex:0,relaunchCommand:command,relaunchDisplayName:'Notelume'});
 if(!app.isPackaged){
  const shortcut=path.join(root,'Notelume.lnk');
  if(!fs.existsSync(shortcut))require('electron').shell.writeShortcutLink(shortcut,'create',{
    target:process.execPath,cwd:root,args:'"'+root+'"',description:'Open Notelume',icon:icon8,iconIndex:0,appUserModelId:appId8
  });
 }
}

function createWindow() {
  const win = new BrowserWindow({
    ...(process.platform==='win32'?{frame:false}:{}),
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'Notelume',
    icon: icon8,
    backgroundColor: '#f6f6fb',
    autoHideMenuBar: true,
    menuBarVisible: false,
  });

  win.setMenu(null);
  if(process.platform==='win32'){
    try{windowsIdentity8(win)}catch(err){console.warn('Taskbar setup failed',err)}
    const {ipcMain}=require('electron');
    const page=require('url').pathToFileURL(path.join(__dirname,'renderer/index.html')).href;
    function paint(){
      if(!win.isDestroyed()&&win.webContents.getURL()===page)
        win.webContents.send('nl:frame',win.isFullScreen(),win.isMaximized());
    }
    function control(event,action){
      if(win.isDestroyed()||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||event.sender.getURL()!==page)return;
      if(action==='close')win.close();
      else if(action==='minimize')win.minimize();
      else if(action==='maximize')win.isMaximized()?win.unmaximize():win.maximize();
      else if(action==='ready')paint();
    }
    ipcMain.on('nl:control',control);
    win.once('closed',()=>ipcMain.removeListener('nl:control',control));
    for(const name of ['maximize','unmaximize','enter-full-screen','leave-full-screen','restore'])win.on(name,paint);
    win.webContents.on('did-finish-load',paint);
  }
  win.webContents.on('before-input-event',(e,input)=>{
    if(input.key==='F11' || (input.key==='Escape'&&win.isFullScreen())){
      if(input.key==='F11')e.preventDefault();
      if(input.type==='keyDown'&&!input.isAutoRepeat)win.setFullScreen(!win.isFullScreen());
    }
  });
  win.loadFile(path.join(__dirname, 'renderer/index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });