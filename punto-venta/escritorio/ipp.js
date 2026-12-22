"use strict";
// Habla directo con impresoras WiFi (HP, Brother y otras) usando el estándar IPP. Sin librerías externas.
const http=require("http");
const T={int:0x21,bool:0x22,enum:0x23,kw:0x44,uri:0x45,charset:0x47,lang:0x48,mime:0x49,name:0x42};
let sec=1;
function attr(tag,nombre,valor){const n=Buffer.from(nombre),v=Buffer.isBuffer(valor)?valor:tag===T.int||tag===T.enum?i32(valor):tag===T.bool?Buffer.from([valor?1:0]):Buffer.from(String(valor)),a=Buffer.alloc(3),b=Buffer.alloc(2);a[0]=tag;a.writeUInt16BE(n.length,1);b.writeUInt16BE(v.length);return Buffer.concat([a,n,b,v])}
const i32=n=>{const b=Buffer.alloc(4);b.writeInt32BE(n);return b};
// Grupo de valores (por ejemplo: medida + tipo de papel).
const grupo=(nombre,campos)=>Buffer.concat([attr(0x34,nombre,""),...campos.flatMap(([n,tag,v])=>[attr(0x4a,"",n),tag===0x34?grupo("",v):attr(tag,"",v)]),attr(0x37,"","")]);
function mensaje(op,uri,atributos,trabajo=[],datos=Buffer.alloc(0)){const h=Buffer.alloc(8);h.writeUInt16BE(0x0200,0);h.writeUInt16BE(op,2);h.writeInt32BE(sec++,4);
 return Buffer.concat([h,Buffer.from([1]),attr(T.charset,"attributes-charset","utf-8"),attr(T.lang,"attributes-natural-language","es"),attr(T.uri,"printer-uri",uri),...atributos,...(trabajo.length?[Buffer.from([2]),...trabajo]:[]),Buffer.from([3]),datos])}
function leer(b){if(b.length<9)throw new Error("Respuesta incompleta");const r={estado:b.readUInt16BE(2),a:{}};let p=8,nombre="",nivel=0;
 while(p<b.length){const t=b[p++];if(t===3)break;if(t<0x10)continue;const ln=b.readUInt16BE(p);p+=2;const n=b.toString("utf8",p,p+ln);p+=ln;const lv=b.readUInt16BE(p);p+=2;const v=b.subarray(p,p+lv);p+=lv;
  if(t===0x34){if(!nivel&&ln)nombre=n;nivel++;continue}if(t===0x37){nivel--;continue}if(nivel)continue;
  if(ln)nombre=n;const x=t===T.int||t===T.enum?v.readInt32BE(0):t===T.bool?!!v[0]:v.toString("utf8");(r.a[nombre]??=[]).push(x)}
 return r}
function enviar(uri,cuerpo,espera=8000){const u=new URL(uri.replace(/^ipp:/,"http:"));return new Promise((ok,no)=>{
 const q=http.request({host:u.hostname,port:u.port||631,path:u.pathname,method:"POST",headers:{"Content-Type":"application/ipp","Content-Length":cuerpo.length}},r=>{const c=[];let n=0;r.on("data",x=>{if((n+=x.length)>4e6)q.destroy(new Error("Respuesta demasiado grande"));c.push(x)});r.on("end",()=>{if(r.statusCode!==200)return no(new Error("La impresora respondió "+r.statusCode));try{ok(leer(Buffer.concat(c)))}catch(e){no(e)}})});
 q.setTimeout(espera,()=>q.destroy(new Error("La impresora no respondió")));q.on("error",no);q.end(cuerpo)})}
async function capacidades(uri){const pide=["printer-name","printer-info","printer-make-and-model","media-supported","media-type-supported","document-format-supported","print-color-mode-supported","sides-supported","job-creation-attributes-supported","media-col-supported","printer-state","copies-supported"];
 const r=await enviar(uri,mensaje(0x000b,uri,pide.map((x,i)=>attr(T.kw,i?"":"requested-attributes",x))));if(r.estado>=0x0400)throw new Error("La impresora no contestó sus datos");const a=r.a,f=a["document-format-supported"]||[];
 return{nombre:a["printer-info"]?.[0]||a["printer-name"]?.[0]||"",modelo:a["printer-make-and-model"]?.[0]||"",papeles:a["media-supported"]||[],tipos:a["media-type-supported"]||[],pdf:f.includes("application/pdf"),formatos:f,color:(a["print-color-mode-supported"]||[]).includes("color"),modos:a["print-color-mode-supported"]||[],duplex:(a["sides-supported"]||[]).some(x=>x.startsWith("two")),lados:a["sides-supported"]||[],mediaCol:a["media-col-supported"]||[]}}
// Prueba las rutas más comunes hasta que la impresora conteste.
async function encontrar(host,puerto=631,ruta){let fallo;for(const r of [...new Set([ruta,"/ipp/print","/ipp/printer","/ipp/port1","/ipp","/"].filter(Boolean))]){const uri=`ipp://${host}:${puerto}${r.startsWith("/")?r:"/"+r}`;
  try{return{uri,caps:await capacidades(uri)}}catch(e){fallo=e;if(/ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|no respondió/.test(e.code+e.message))break}}
 throw new Error("No pude comunicarme con la impresora. Revisa la IP y que esté encendida."+(fallo?" ("+(fallo.code||fallo.message)+")":""))}
async function imprimir(uri,pdf,o){const c=await capacidades(uri);if(!c.pdf)throw new Error("Esta impresora no recibe PDF directo.");
 const col=[["media-size",0x34,[["x-dimension",T.int,Math.round(Math.min(o.w,o.h)*100)],["y-dimension",T.int,Math.round(Math.max(o.w,o.h)*100)]]]];let nota="";
 if(o.tipo&&o.tipo!=="normal"){if(c.tipos.includes(o.tipo))col.push(["media-type",T.kw,o.tipo]);else nota="La impresora no aceptó ese tipo de papel; usó el suyo."}
 const t=[attr(T.int,"copies",o.copias)];if(c.lados.length)t.push(attr(T.kw,"sides",o.duplex==="longEdge"&&c.duplex?"two-sided-long-edge":o.duplex==="shortEdge"&&c.duplex?"two-sided-short-edge":"one-sided"));
 if(o.duplex!=="simplex"&&!c.duplex)nota+=" No imprime por dos caras.";const modo=o.color?"color":"monochrome";if(c.modos.includes(modo))t.push(attr(T.kw,"print-color-mode",modo));
 t.push(grupo("media-col",col));
 const r=await enviar(uri,mensaje(0x0002,uri,[attr(T.name,"requesting-user-name","PuntoDeVenta"),attr(T.name,"job-name",(o.titulo||"Documento").slice(0,60)),attr(T.mime,"document-format","application/pdf")],t,pdf),60000);
 if(r.estado>=0x0400)throw new Error("La impresora rechazó el trabajo (código "+r.estado.toString(16)+"). Revisa papel y tamaño.");
 return{ok:true,nota:nota.trim()||(r.estado===1?"Enviado. La impresora cambió algún ajuste que no soporta.":"")}}
module.exports={encontrar,capacidades,imprimir,leer,mensaje};
