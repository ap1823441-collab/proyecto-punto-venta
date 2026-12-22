"use strict";
/* Registro de errores de este equipo: guarda los últimos 50 para poder revisarlos. No sale del equipo ni guarda contraseñas o claves. */
const Registro=(()=>{const K="pv.errores",lee=()=>{try{return JSON.parse(localStorage.getItem(K))||[]}catch(e){return[]}},limpio=t=>String(t||"").replace(/(key|token|password|api_key)=[^&\s]+/gi,"$1=***").replace(/\b(sk-|eyJ|sb_)[\w.-]{8,}/g,"***").slice(0,300);
 const anota=(donde,t)=>{try{const L=lee(),x=limpio(t);if(L[0]&&L[0].t===x&&Date.now()-L[0].f<5000)return;L.unshift({f:Date.now(),d:donde,t:x});localStorage.setItem(K,JSON.stringify(L.slice(0,50)))}catch(e){}};
 addEventListener("error",e=>{if(e.message)anota("Pantalla",e.message+" ("+(e.filename||"").split("/").pop()+":"+e.lineno+")")});addEventListener("unhandledrejection",e=>anota("Pantalla",e.reason?.message||e.reason));
 return{lee,anota,borra:()=>localStorage.removeItem(K)}})();
