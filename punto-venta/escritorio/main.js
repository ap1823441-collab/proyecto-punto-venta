"use strict";
const{app,BrowserWindow,ipcMain,shell,Menu,session}=require("electron"),path=require("path"),fs=require("fs"),os=require("os"),{execFile}=require("child_process"),{pathToFileURL}=require("url"),ipp=require("./ipp"),mdns=require("./mdns");
const INICIO=path.join(__dirname,"..","web","index.html");let win;
if(!app.requestSingleInstanceLock())app.quit();
app.on("second-instance",()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
const seguro=w=>{w.webContents.setWindowOpenHandler(({url})=>{if(/^https:\/\//.test(url))shell.openExternal(url);return{action:"deny"}});w.webContents.on("will-navigate",e=>e.preventDefault())};
function abrir(){win=new BrowserWindow({width:1280,height:850,minWidth:380,minHeight:600,backgroundColor:"#eef3fa",webPreferences:{preload:path.join(__dirname,"preload.js"),contextIsolation:true,sandbox:true,nodeIntegration:false}});seguro(win);win.loadFile(INICIO);win.on("closed",()=>win=null)}
app.whenReady().then(()=>{session.defaultSession.setPermissionRequestHandler((w,p,cb)=>cb(p==="clipboard-sanitized-write"));if(process.platform!=="darwin")Menu.setApplicationMenu(null);abrir();app.on("activate",()=>{if(!win)abrir()})});
app.on("window-all-closed",()=>{if(process.platform!=="darwin")app.quit()});

const temporal=(ext,datos)=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),"pv-")),f=path.join(d,"documento."+ext);fs.writeFileSync(f,datos,{mode:0o600});return{f,borrar:()=>fs.rmSync(d,{recursive:true,force:true})}};
// Dibuja el documento en una ventana oculta, sin permitir programas dentro de él.
async function conHoja(html,f){const t=temporal("html",html),w=new BrowserWindow({show:false,webPreferences:{javascript:false,sandbox:true,contextIsolation:true}});seguro(w);try{await w.loadFile(t.f);return await f(w)}finally{if(!w.isDestroyed())w.destroy();t.borrar()}}
const aPDF=o=>o.pdf?Buffer.from(o.pdf,"base64"):conHoja(o.html,w=>w.webContents.printToPDF({preferCSSPageSize:true,printBackground:true}));
const lp=a=>new Promise((ok,no)=>execFile("/usr/bin/lp",a,{timeout:30000},(e,_,s)=>e?no(new Error(s||e.message)):ok()));
async function verPDF(o){const t=temporal("pdf",await aPDF(o)),w=new BrowserWindow({width:900,height:850,title:"Vista previa",webPreferences:{plugins:true,sandbox:true,contextIsolation:true}});seguro(w);w.on("closed",t.borrar);await w.loadURL(pathToFileURL(t.f).href);return{ok:true,nota:"Se abrió el PDF. Usa el botón de imprimir de esa ventana para elegir todos los ajustes."}}
async function imprimir(o){
 const nombre=String(o.impresora||"");if(nombre&&!(await win.webContents.getPrintersAsync()).some(p=>p.name===nombre))throw new Error("Esa impresora ya no está instalada.");
 if(process.platform!=="win32"&&nombre&&!o.dialogo&&(o.pdf||o.tipo!=="normal")){const t=temporal("pdf",await aPDF(o));
  try{await lp(["-d",nombre,"-n",String(o.copias),"-o",`media=Custom.${Math.min(o.w,o.h)}x${Math.max(o.w,o.h)}mm`,...(o.tipo!=="normal"?["-o","media-type="+o.tipo]:[]),"-o","sides="+({longEdge:"two-sided-long-edge",shortEdge:"two-sided-short-edge"}[o.duplex]||"one-sided"),"-o","print-color-mode="+(o.color?"color":"monochrome"),t.f]);return{ok:true}}finally{setTimeout(t.borrar,60000)}}
 if(o.pdf)return verPDF(o);
 return conHoja(o.html,w=>new Promise((ok,no)=>{const acostado=!o.rollo&&o.w>o.h,a=Math.round((acostado?o.h:o.w)*1000),b=Math.round((acostado?o.w:o.h)*1000);
  w.webContents.print({silent:!o.dialogo&&!!nombre,...(nombre?{deviceName:nombre}:{}),printBackground:true,color:o.color,copies:o.copias,duplexMode:o.duplex,landscape:acostado,pageSize:{width:a,height:b}},(bien,m)=>bien?ok({ok:true,nota:o.tipo!=="normal"&&!o.dialogo?"Enviado. El tipo de papel lo decide la impresora; para fijarlo usa «Más opciones de la impresora».":""}):/cancel/i.test(m||"")?ok({ok:true,nota:"Cancelaste la impresión."}):no(new Error(m||"La impresora no aceptó el trabajo.")))}))}

const local=h=>/^(10\.\d+|192\.168|169\.254|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+$/.test(h)&&h.split(".").every(x=>+x<256);
const revisarURI=u=>{const x=new URL(String(u).replace(/^ipp:/,"http:"));if(!local(x.hostname))throw new Error("La impresora debe estar en tu red WiFi.");return u};
function limpiar(o){const n=(x,a,b)=>{x=Number(x);if(!(x>=a&&x<=b))throw new Error("Medida o número de copias no válido.");return x};
 return{html:o.html?String(o.html):"",pdf:o.pdf?String(o.pdf):"",w:n(o.w,20,500),h:n(o.h||279,20,3000),copias:n(o.copias||1,1,99),color:!!o.color,duplex:["simplex","longEdge","shortEdge"].includes(o.duplex)?o.duplex:"simplex",tipo:/^[\w.-]{1,60}$/.test(o.tipo||"")?o.tipo:"normal",titulo:String(o.titulo||""),dialogo:!!o.dialogo,rollo:!!o.rollo,impresora:o.impresora,uri:o.uri}}
const canal=(n,f)=>ipcMain.handle("pv:"+n,async(e,d)=>{if(!win||e.sender!==win.webContents)throw new Error("No permitido");return f(d)});
const conError=f=>async d=>{try{return await f(d)}catch(e){return{ok:false,error:e.message}}};
canal("listar",async()=>(await win.webContents.getPrintersAsync()).map(p=>({name:p.name,displayName:p.displayName})));
canal("buscar",()=>mdns.buscar());
canal("consultar",conError(async d=>{const h=String(d.host||"").trim();if(!local(h))throw new Error("Escribe una IP de tu red, por ejemplo 192.168.1.50");return{ok:true,...await ipp.encontrar(h,Number(d.puerto)||631,d.ruta?String(d.ruta):undefined)}}));
canal("imprimir",conError(d=>imprimir(limpiar(d))));
canal("imprimirIP",conError(async d=>{const o=limpiar(d);return ipp.imprimir(revisarURI(o.uri),await aPDF(o),o)}));
canal("verPDF",conError(d=>verPDF(limpiar(d))));
