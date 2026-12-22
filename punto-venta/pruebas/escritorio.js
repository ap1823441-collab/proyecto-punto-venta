"use strict";
// Abre el programa real de computadora y prueba lo que depende de cada sistema. Uso: npx electron pruebas/escritorio.js
const{app}=require("electron"),http=require("http"),os=require("os"),fs=require("fs"),path=require("path"),{execFileSync,spawn}=require("child_process");
app.setPath("userData",fs.mkdtempSync(path.join(os.tmpdir(),"pv-prueba-")));
const{F,ventana}=require("../escritorio/main.js"),IPP=require("../web/motor/ipp.js");let mal=0;const ok=(n,c,x="")=>{console.log(c?"ok   ":"FALLA",n,x);if(!c)mal++},espera=ms=>new Promise(r=>setTimeout(r,ms));
setTimeout(()=>{console.log("FALLA tiempo agotado");process.exit(1)},240000);
app.whenReady().then(async()=>{try{
 await espera(4000);const w=ventana(),js=c=>w.webContents.executeJavaScript(c,true);const err=[];w.webContents.on("console-message",e=>{if(e.level==="error"||e.level===3)err.push(e.message)});
 ok("abre PALOMINA POS",await js("document.title")==="PALOMINA POS");
 await js(`(async()=>{const c=s=>document.querySelector(s).click(),v=(i,x)=>document.getElementById(i).value=x,z=n=>new Promise(r=>setTimeout(r,n));c('[data-paso=local]');v('lu','Ana');v('lp','1234');v('lr','s');c('#lbtn');await z(600);v('pn','Cuaderno');v('pp','20');v('ps','9');c('#gprod');await z(200);c('#res button');c('#cobrar');await z(200);c('#ticket [data-ci=ticket]');await z(1500)})()`);
 ok("centro de impresión con vista previa",await js("document.querySelectorAll('.ci-hojas canvas').length===1&&!document.getElementById('ci-imprimir').disabled"));
 const b64=await js(`(async()=>{const L=new Hoja.Flujo({w:216,h:279,mg:12});L.texto('Prueba',{s:20});return Salida.b64(await Salida.pdf(L.fin(),{dpi:150}))})()`);ok("genera PDF",Buffer.from(b64,"base64").subarray(0,5).toString()==="%PDF-");
 ok("abre un PDF y lo muestra",await js(`(async()=>{document.querySelector('.ci-docs [data-v=archivo]').click();await new Promise(r=>setTimeout(r,400));const d=new DataTransfer();d.items.add(new File([Salida.de64(${JSON.stringify(b64)})],'x.pdf',{type:'application/pdf'}));const i=document.getElementById('ci-arch');i.files=d.files;i.dispatchEvent(new Event('change',{bubbles:true}));for(let k=0;k<40;k++){await new Promise(r=>setTimeout(r,250));if(!document.getElementById('ci-imprimir').disabled)return true}return document.querySelector('.ci-msj').textContent})()`)===true);
 const imp=await F.listar();ok("lee las impresoras del sistema",Array.isArray(imp),imp.map(x=>x.name).join(", ")||"(ninguna)");
 // Red: servidor IPP mínimo en la dirección privada de este equipo
 const ip=Object.values(os.networkInterfaces()).flat().find(x=>x.family==="IPv4"&&!x.internal&&/^(10|172|192)\./.test(x.address))?.address;
 if(ip){const s=http.createServer((q,r)=>{q.resume();q.on("end",()=>{const x=Buffer.concat([Buffer.from([2,0,0,0,0,0,0,1,4]),Buffer.from(IPP.attr(0x41,"printer-info","Red de prueba")),Buffer.from([3])]);r.end(x)})}).listen(8632,ip);await espera(300);
  const r=await js(`Impresoras.porIP('${ip}:8632').then(r=>r.p.nombre+'|'+r.p.estado.txt,e=>e.message)`);ok("conexión IPP por red",r.startsWith("Red de prueba|Conectada"),r);s.close()}
 // Archivo copiado para WhatsApp
 const l=await F.copiar({archivos:[{nombre:"ticket á.pdf",b64}]});let c="";if(process.platform==="win32")c=execFileSync("powershell.exe",["-NoProfile","-STA","-Command","(Get-Clipboard -Format FileDropList).FullName"]).toString();else if(process.platform==="darwin")c=execFileSync("osascript",["-e","clipboard info"]).toString();ok("archivo copiado para pegar en WhatsApp",process.platform==="win32"?/ticket .*\.pdf/.test(c):process.platform==="darwin"?/furl/.test(c):fs.existsSync(l[0]),c.trim());
 if(process.platform==="darwin"){let b=0;for(let i=0;i<6;i++){await F.copiar({archivos:[{nombre:"t"+i+".pdf",b64}]});const x=execFileSync("osascript",["-e","POSIX path of (the clipboard as «class furl»)"]).toString();if(x.includes("t"+i+".pdf"))b++}ok("copiado repetido en Mac",b===6,b+" de 6")}
 // Mac: impresión real por el sistema hacia la impresora de referencia de CUPS, si está disponible
 if(process.platform==="darwin")try{const d=fs.mkdtempSync(path.join(os.tmpdir(),"cola-")),e=["/usr/bin/ippeveprinter","/usr/sbin/ippeveprinter"].find(f=>fs.existsSync(f));if(!e)throw new Error("ippeveprinter no viene en este Mac");const p=spawn(e,["-d",d,"-k","-p","8633","-r","off","-f","application/pdf,image/pwg-raster,image/jpeg","Mac"]);await espera(2500);execFileSync("/usr/sbin/lpadmin",["-p","PruebaPV","-E","-v","ipp://localhost:8633/ipp/print","-m","everywhere"]);await espera(1500);
  const m=await F.imprimir({impresora:"PruebaPV",pdf:b64,w:216,h:279,copias:1,color:true,duplex:"simplex",tipo:"normal",cal:4});let n=[];for(let i=0;i<30&&!n.length;i++){await espera(1000);n=fs.readdirSync(d,{recursive:true}).filter(f=>fs.statSync(path.join(d,f)).size>2000)}ok("Mac imprime por el sistema",n.length>0,m+" "+n.join());p.kill()}catch(e){console.log("omitida impresión del sistema en Mac:",e.message.slice(0,200))}
 ok("sin errores de pantalla",!err.length,err.join(" | ").slice(0,400))
}catch(e){console.log("FALLA",e.stack);mal++}app.exit(mal?1:0)});
