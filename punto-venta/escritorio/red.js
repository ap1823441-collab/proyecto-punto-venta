"use strict";
// Conexiones de red de la computadora hacia impresoras. El idioma IPP y ESC/POS viven en web/motor.
const http=require("http"),net=require("net");
const local=h=>/^(10\.\d+|192\.168|169\.254|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+$/.test(h)&&h.split(".").every(x=>+x<256);
const revisar=h=>{if(!local(String(h)))throw new Error("Escribe una dirección de tu red, por ejemplo 192.168.1.50");return h};
const claro=e=>new Error(e.code==="ECONNREFUSED"?"La conexión fue rechazada.":/ETIMEDOUT|EHOSTUNREACH|ENETUNREACH|EHOSTDOWN/.test(e.code)?"El equipo no respondió.":e.message);
function ipp(uri,cuerpo,ms=15000){const u=new URL(String(uri).replace(/^ipp:/,"http:"));revisar(u.hostname);return new Promise((ok,no)=>{
 const q=http.request({host:u.hostname,port:u.port||631,path:u.pathname,method:"POST",agent:false,headers:{"Content-Type":"application/ipp","Content-Length":cuerpo.length}},r=>{const c=[];let n=0;r.on("data",x=>{if((n+=x.length)>4e6)q.destroy(new Error("Respuesta demasiado grande."));c.push(x)});r.on("end",()=>r.statusCode===200?ok(Buffer.concat(c)):no(new Error([401,426].includes(r.statusCode)?"La impresora pide una conexión protegida o contraseña. Instálala en el sistema.":"La impresora respondió con el código "+r.statusCode+".")))});
 q.setTimeout(Math.min(ms,120000),()=>q.destroy(new Error("La impresora no respondió a tiempo.")));q.on("error",e=>no(claro(e)));q.end(cuerpo)})}
function tcp(host,puerto,datos,lee){revisar(host);return new Promise((ok,no)=>{const s=net.connect({host,port:puerto}),r=[];let t;const fin=()=>{clearTimeout(t);s.destroy();ok(Buffer.concat(r).subarray(0,64))};s.setTimeout(5000,()=>s.connecting?s.destroy(new Error("El equipo no respondió a tiempo.")):fin());
 s.on("connect",()=>s.write(datos,()=>{if(lee)t=setTimeout(fin,1200);else{s.setTimeout(60000);s.end();s.on("close",()=>ok(Buffer.alloc(0)))}}));s.on("data",d=>{r.push(d);if(lee){clearTimeout(t);t=setTimeout(fin,250)}});s.on("error",e=>{clearTimeout(t);no(claro(e))})})}
module.exports={ipp,tcp,local,revisar};
