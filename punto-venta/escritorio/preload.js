const{contextBridge,ipcRenderer}=require("electron");
const f=n=>d=>ipcRenderer.invoke("pv:"+n,d);
contextBridge.exposeInMainWorld("escritorio",{plataforma:process.platform,listar:f("listar"),buscar:f("buscar"),consultar:f("consultar"),imprimir:f("imprimir"),imprimirIP:f("imprimirIP"),verPDF:f("verPDF")});
