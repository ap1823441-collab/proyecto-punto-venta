"use strict";
/* Escáner: cámara del equipo, o lector USB/Bluetooth que escribe como teclado. */
const Escaner=(()=>{let flujo=null,activo=0;
 const pitar=()=>{try{const a=new AudioContext(),o=a.createOscillator(),g=a.createGain();o.frequency.value=1200;g.gain.value=.08;o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+.09);setTimeout(()=>a.close(),300)}catch(e){}navigator.vibrate?.(60)};
 const parar=()=>{activo++;flujo?.getTracks().forEach(t=>t.stop());flujo=null};
 async function abrir(alLeer,{seguir=false}={}){const yo_=++activo;let ult="",h=0;
  dialogo({titulo:"Escanear código",cuerpo:'<video id="evid" playsinline muted></video><p class="nota" id="emen">Abriendo la cámara…</p><label>O escribe el código<input id="eman" inputmode="numeric" autocomplete="off"></label>',ok:"Usar código",alOk(){const t=$("eman").value.trim();if(!t)return"Escribe el código.";alLeer(t);$("eman").value="";return seguir?"":undefined},alCerrar:parar});
  try{if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(new Error,{name:"NotFoundError"});const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment",width:{ideal:1280},height:{ideal:720}}});if(yo_!==activo){s.getTracks().forEach(t=>t.stop());return}flujo=s;const v=$("evid");v.srcObject=s;await v.play();$("emen").textContent="Acerca el código y mantenlo derecho dentro del cuadro.";
   const c=document.createElement("canvas"),x=c.getContext("2d",{willReadFrequently:true});let det=null;try{if("BarcodeDetector"in window&&(await BarcodeDetector.getSupportedFormats()).includes("ean_13"))det=new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e","code_128","code_39"]})}catch(e){}
   const paso=async()=>{if(yo_!==activo)return;let t=null;if(v.videoWidth){try{if(det)t=(await det.detect(v))[0]?.rawValue}catch(e){det=null}if(!t){c.width=v.videoWidth;c.height=Math.round(v.videoHeight*.6);x.drawImage(v,0,v.videoHeight*.2,c.width,c.height,0,0,c.width,c.height);t=Barras.leer(x.getImageData(0,0,c.width,c.height))}}
    if(yo_!==activo)return;if(t&&(t!==ult||Date.now()-h>1800)){ult=t;h=Date.now();pitar();$("emen").textContent="Leído: "+t;alLeer(t);if(!seguir){$("dlg").close();return}}setTimeout(paso,90)};paso()}
  catch(e){if($("emen"))$("emen").textContent=e.name==="NotAllowedError"?"No diste permiso para usar la cámara. Puedes activarlo en los ajustes, o escribir el código abajo.":e.name==="NotFoundError"?"Este equipo no tiene cámara disponible. Escribe el código o usa un lector USB o Bluetooth.":"No se pudo abrir la cámara. Escribe el código abajo."}}
 // Un lector físico teclea muy rápido y termina con Enter: se detecta aunque no esté seleccionado el buscador.
 let buf="",t0=0;document.addEventListener("keydown",e=>{if(!yo||sec!=="vender"||document.querySelector("dialog[open]")||!$("ci")?.hidden||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName))return;const n=performance.now();if(n-t0>60)buf="";t0=n;if(e.key==="Enter"){if(buf.length>=4){e.preventDefault();porCodigo(buf)}buf=""}else if(e.key.length===1)buf+=e.key},true);
 return{abrir}
})();
// Agrega al ticket el producto con ese código, o propone darlo de alta.
function porCodigo(t){const v=t.length===13&&t[0]==="0"?[t,t.slice(1)]:t.length===12?[t,"0"+t]:[t],p=all("p").find(p=>v.includes(p.c)||v.includes(p.sku));
 if(p){if(cabe(p.id)){agregar(p.id);$("ticket").textContent="Agregado: "+p.n}else{$("ticket").textContent="⚠️ Ya no hay existencias de "+p.n;if($("emen"))$("emen").textContent="Sin existencias: "+p.n}return true}
 $("ticket").innerHTML=`No encontré el código ${esc(t)}. ${puede(D[yo.id],"inv")?`<button data-alta="${esc(t)}">Dar de alta</button>`:""}`;if($("emen"))$("emen").textContent="No está en tu catálogo: "+t;return false}
