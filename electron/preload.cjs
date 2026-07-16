const { contextBridge } = require('electron')

// Expose desktop-only APIs to the web app here as features are added.
contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
})
