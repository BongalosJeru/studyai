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
