const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("portfolio", {
  connect: (value, remember) => ipcRenderer.send("connect", value, remember),
  status: (handler) =>
    ipcRenderer.on("status", (_event, text) => handler(text)),
});
