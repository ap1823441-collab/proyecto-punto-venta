"use strict";
/* Guarda proyectos, plantillas, trabajos y archivos en este equipo (IndexedDB, aparte de las ventas). */
const ProAlm=(()=>{
 let db;const TOPE=4000,neg=()=>modo==="nube"?JSON.parse(localStorage.getItem("pv.neg")||'""')||"":"";
 const abrir=()=>db?Promise.resolve(db):new Promise((ok,no)=>{const r=indexedDB.open("cobrivo-pro",1);r.onupgradeneeded=()=>["proy","plan","tra","rec"].forEach(s=>r.result.createObjectStore(s,{keyPath:"id"}));r.onsuccess=()=>{db=r.result;db.onversionchange=()=>{db.close();db=null};ok(db)};r.onerror=()=>no(r.error)});
 const pide=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
 const ver=async(s,id)=>pide((await abrir()).transaction(s).objectStore(s).get(id)),lista=async s=>(await pide((await abrir()).transaction(s).objectStore(s).getAll())).filter(x=>(x.neg||"")===neg()).sort((a,b)=>b.f-a.f);
 async function escribir(L){const d=await abrir();return new Promise((ok,no)=>{const t=d.transaction([...new Set(L.map(x=>x[0]))],"readwrite",{durability:"strict"});for(const[s,v]of L)typeof v==="string"?t.objectStore(s).delete(v):t.objectStore(s).put(v);t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error?.name==="QuotaExceededError"?new Error("No hay espacio en este equipo. Borra diseños que ya no uses."):t.error||new Error("No se pudo guardar."))})}
 const guardar=(s,x)=>escribir([[s,{...x,neg:neg()}]]);
 // Imágenes abiertas en memoria. rec(id) contesta al momento; si falta, el dibujo muestra un recuadro.
 const IM=new Map(),rec=id=>IM.get(id);
 async function abrirImagen(b){const i=await createImageBitmap(b),k=Math.min(1,TOPE/Math.max(i.width,i.height));if(k===1)return i;const r=await createImageBitmap(i,{resizeWidth:Math.round(i.width*k),resizeHeight:Math.round(i.height*k),resizeQuality:"high"});i.close();return r}
 async function cargar(ids){for(const id of ids)if(!IM.has(id)){try{const r=await ver("rec",id);if(r?.b)IM.set(id,await abrirImagen(r.b))}catch(e){console.warn(e)}}}
 // Guarda una imagen nueva. Las muy grandes se reducen a 4000 puntos: alcanza para 300 ppp en carta.
 async function imagen(b){if(b.size>80e6)throw new Error("Esa imagen pesa demasiado (máximo 80 MB).");let im;try{im=await createImageBitmap(b)}catch(e){throw new Error("No pude abrir esa imagen. Elígela otra vez, o usa JPG, PNG o WEBP.")}
  if(Math.max(im.width,im.height)>TOPE||!/^image\/(jpeg|png|webp)$/.test(b.type)){const k=Math.min(1,TOPE/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));c.getContext("2d").drawImage(im,0,0,c.width,c.height);const t=b.type==="image/jpeg"?"image/jpeg":"image/png";b=await new Promise(r=>c.toBlob(r,t,.94));im=await createImageBitmap(b)}
  const id="r"+ProMod.id();await escribir([["rec",{id,b,f:Date.now()}]]);IM.set(id,im);return{id,w:im.width,h:im.height}}
 async function bytes(b,tipo){const id="r"+ProMod.id();await escribir([["rec",{id,b:new Blob([b],{type:tipo}),f:Date.now()}]]);return id}
 // Borra archivos que ya no usa ningún proyecto, plantilla ni trabajo. Respeta lo guardado hace menos de un día (puede estar en «deshacer»).
 async function limpiar(vivos=[]){const d=await abrir(),todo=async s=>pide(d.transaction(s).objectStore(s).getAll()),U=new Set(vivos);for(const x of[...await todo("proy"),...await todo("plan")]){(x.p?ProMod.recursos(x.p):[]).forEach(i=>U.add(i));if(x.doc)U.add(x.doc)}const K=await pide(d.transaction("rec").objectStore("rec").getAllKeys()),B=[];for(const k of K)if(!U.has(k)){const r=await ver("rec",k);if(Date.now()-r.f>864e5)B.push(["rec",k])}if(B.length)await escribir(B);return B.length}
 // Un proyecto en un solo archivo, con sus imágenes.
 async function exportar(p){const as={};ProMod.empaca(p);for(const id of ProMod.recursos(p)){const r=await ver("rec",id);if(r)as[id]={m:r.b.type,d:Salida.b64(new Uint8Array(await r.b.arrayBuffer()))}}return new TextEncoder().encode(JSON.stringify({cobrivo:1,p,as}))}
 async function importar(f){if(f.size>250e6)throw new Error("Ese archivo pesa demasiado.");let x;try{x=JSON.parse(await f.text())}catch(e){throw new Error("Ese archivo no es un proyecto de PALOMINA.")}const p=ProMod.validar(x.p),M={};for(const id of ProMod.recursos(p)){const a=x.as?.[id];if(!a||!/^image\/(jpeg|png|webp)$/.test(a.m))continue;try{M[id]=(await imagen(new Blob([Salida.de64(a.d)],{type:a.m}))).id}catch(e){}}const N={};for(const k of ProMod.usados(p)){const d=ProMod.diseno(k);if(!d||!d.els.some(e=>e.a))continue;const c=ProMod.cop(d);delete c.id;c.els.forEach(e=>{if(e.a)e.a=M[e.a]||""});N[k]=ProMod.registra(c).id}p.pags.forEach(g=>g.els.forEach(e=>{if(e.a)e.a=M[e.a]||"";if(N[e.sk])e.sk=N[e.sk]}));return p}
 return{ver,lista,escribir,guardar,rec,cargar,imagen,bytes,limpiar,exportar,importar}
})();
