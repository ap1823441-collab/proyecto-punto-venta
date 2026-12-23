"use strict";
/* Puente con el equipo. Cada plataforma usa sus propias funciones nativas; el resto del programa no sabe cuál es. */
const Puente=(()=>{
 const E=window.escritorio,A=window.Capacitor?.Plugins?.Impresora,plat=E?E.plataforma:A?"android":"web",{b64,de64}=Salida;
 const escritorio=async(f,d)=>{const r=await E.pedir(f,d);if(!r.ok)throw new Error(r.error);return r.v},no=t=>async()=>{throw new Error(t)};
 const conHuella=r=>{const b=de64(r.datos);b.huella=r.huella||"";return b};
 const comun={plat,nombre:{android:"Android",win32:"Windows",darwin:"Mac",linux:"Linux",web:"Navegador"}[plat]};
 if(E)return{...comun,red:true,bt:false,usb:false,sistemaDirecto:true,
  porque:{bt:"En la computadora, empareja la impresora Bluetooth en el sistema: aparecerá en «Instaladas en esta computadora».",usb:"En la computadora, conecta la impresora USB y deja que el sistema la instale: aparecerá en «Instaladas en esta computadora»."},
  buscar:async()=>[],udp:async o=>(await escritorio("udp",{...o,b64:b64(o.datos),datos:0})).map(x=>({host:x.host,b:de64(x.datos)})),barrer:o=>escritorio("barrer",o),ipp:async(uri,b,ms,huella)=>conHuella(await escritorio("ipp",{uri,b64:b64(b),ms,huella})),tcp:async(host,puerto,b,lee)=>de64(await escritorio("tcp",{host,puerto,b64:b64(b),lee:!!lee})),
  sistemaLista:()=>escritorio("listar"),sistema:o=>escritorio("imprimir",o),preferencias:n=>escritorio("preferencias",{nombre:n}),
  guardar:(nombre,b)=>escritorio("guardar",{nombre,b64:b64(b)}),abrir:u=>window.open(u,"_blank","noopener"),apps:async()=>["whatsapp"],
  // WhatsApp no ofrece adjuntar por enlace en computadora: se copia el archivo y se abre el chat.
  async whatsapp({archivos,texto,tel}){await escritorio("copiar",{archivos:archivos.map(a=>({nombre:a.nombre,b64:b64(a.b)}))});window.open("https://wa.me/"+(tel||"")+"?text="+encodeURIComponent(texto||""),"_blank","noopener");return"El archivo quedó copiado y se está abriendo WhatsApp. En el chat, presiona "+(plat==="darwin"?"⌘ V":"Ctrl + V")+" para pegarlo y toca Enviar."}};
 if(A)return{...comun,red:true,bt:true,usb:true,sistemaDirecto:false,porque:{},
  buscar:async()=>(await A.buscar({ms:7000})).lista,udp:async o=>(await A.udp({...o,datos:b64(o.datos)})).lista.map(x=>({host:x.host,b:de64(x.datos)})),barrer:async o=>(await A.barrer(o)).lista,ipp:async(uri,b,ms,huella)=>conHuella(await A.ipp({uri,datos:b64(b),ms:ms||15000,huella:huella||""})),tcp:async(host,puerto,b,lee)=>de64((await A.tcp({host,puerto,datos:b64(b),leer:!!lee})).datos),
  btLista:async()=>(await A.btLista()).lista,btEnviar:async(mac,b,lee)=>de64((await A.btEnviar({mac,datos:b64(b),leer:!!lee})).datos),usbLista:async()=>(await A.usbLista()).lista,usbEnviar:async(id,b,lee)=>de64((await A.usbEnviar({id,datos:b64(b),leer:!!lee})).datos),
  sistemaLista:async()=>[],sistema:async o=>{await A.imprimir(o);return"Se abrió la ventana de impresión de Android. Elige ahí la impresora y confirma."},preferencias:()=>A.ajustes(),
  guardar:async(nombre,b)=>{await A.guardar({nombre,b64:b64(b)});return"Guardado ✅"},abrir:u=>window.open(u,"_blank"),apps:async()=>(await A.apps()).lista,
  async whatsapp({archivos,texto,app}){const r=await A.compartir({archivos:archivos.map(a=>({nombre:a.nombre,mime:a.mime,datos:b64(a.b)})),texto:texto||"",app:app||""});return r.whatsapp?"WhatsApp se abrió con el archivo listo. Elige el contacto y toca Enviar.":"No encontré WhatsApp en este equipo. Se abrió el menú para compartir con otra app."}};
 const blob=(b,t)=>new Blob([b],{type:t}),bajar=(nombre,b,t)=>{const a=document.createElement("a");a.href=URL.createObjectURL(blob(b,t));a.download=nombre;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)},np="El navegador no permite conectarse directo a impresoras. Usa la app de Android o el programa de computadora.";
 return{...comun,red:false,bt:false,usb:false,sistemaDirecto:false,porque:{red:np,bt:np,usb:np},buscar:no(np),udp:no(np),barrer:no(np),ipp:no(np),tcp:no(np),sistemaLista:async()=>[],preferencias:no("Abre los ajustes de impresoras de tu equipo."),apps:async()=>["whatsapp"],
  sistema:o=>new Promise(r=>{const f=document.createElement("iframe");f.style.cssText="position:fixed;width:0;height:0;border:0";f.src=URL.createObjectURL(blob(de64(o.pdf),"application/pdf"));f.onload=()=>{f.contentWindow.focus();f.contentWindow.print();r("Se abrió la ventana de impresión del navegador.")};document.body.append(f)}),
  guardar:async(n,b,t)=>{bajar(n,b,t);return"Descargado ✅"},abrir:u=>window.open(u,"_blank","noopener"),
  async whatsapp({archivos,texto,tel}){const F=archivos.map(a=>new File([a.b],a.nombre,{type:a.mime}));if(navigator.canShare?.({files:F})){await navigator.share({files:F,text:texto});return"Elige WhatsApp en el menú para compartir y confirma el envío ahí."}archivos.forEach(a=>bajar(a.nombre,a.b,a.mime));window.open("https://wa.me/"+(tel||"")+"?text="+encodeURIComponent(texto||""),"_blank","noopener");return"El archivo se descargó y se está abriendo WhatsApp. Adjúntalo en el chat y toca Enviar."}}
})();
