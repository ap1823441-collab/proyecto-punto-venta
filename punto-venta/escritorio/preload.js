const{contextBridge,ipcRenderer}=require("electron");
contextBridge.exposeInMainWorld("escritorio",{plataforma:process.platform,pedir:(f,d)=>ipcRenderer.invoke("pv",f,d)});
