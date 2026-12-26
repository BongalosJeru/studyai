// Optional configuration for a developer's own Firebase project.
const { contextBridge } = require('electron');
const config = process.env.STUDYAI_FIREBASE_CONFIG;
if (config) {
  try {
    contextBridge.exposeInMainWorld('studyFirebaseConfig', JSON.parse(config));
  } catch {
    console.warn('Invalid STUDYAI_FIREBASE_CONFIG. Local mode is still available.');
  }
}

if(process.platform==='win32'){
 const {ipcRenderer}=require('electron');
 contextBridge.exposeInMainWorld('notelumeWindow',{
   watch:fn=>{ipcRenderer.on('nl:frame',(_,full,max)=>fn(full,max));ipcRenderer.send('nl:control','ready')},
   control:action=>{if(['minimize','maximize','close'].includes(action))ipcRenderer.send('nl:control',action)}
 });
}
