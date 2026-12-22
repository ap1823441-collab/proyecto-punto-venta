"use strict";
/* Motor de búsqueda simultánea: todas las fuentes a la vez, cada una con su límite de tiempo y sus reintentos.
   Si una falla, las demás siguen. No toca la pantalla ni los datos guardados. */
const PriceEngine=(()=>{
 const{norma,coincide,DIA}=typeof PriceNormalizer!=="undefined"?PriceNormalizer:require("./price-normalizer.js"),{unidades,raros}=typeof PriceComparator!=="undefined"?PriceComparator:require("./price-comparator.js");
 const espera=ms=>new Promise(r=>setTimeout(r,ms)),HORAS=12;
 const conLimite=(p,ms)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(Object.assign(new Error("Tardó demasiado"),{lento:true})),ms)})]).finally(()=>clearTimeout(t))};
 // Memoria corta: repetir la misma búsqueda el mismo día no gasta otra consulta.
 function memoria(alm){const K="pv.busq",lee=()=>{try{return JSON.parse(alm.getItem(K))||{}}catch(e){return{}}};return{lee(k){const x=lee()[k];return x&&Date.now()-x.f<HORAS*36e5?x:null},guarda(k,v){try{const T=lee();T[k]={...v,f:Date.now()};const L=Object.entries(T).sort((a,b)=>b[1].f-a[1].f).slice(0,40);alm.setItem(K,JSON.stringify(Object.fromEntries(L)))}catch(e){}},borra(k){const T=lee();delete T[k];try{alm.setItem(K,JSON.stringify(T))}catch(e){}}}}
 // Junta resultados, quita repetidos y calcula precio por pieza, parecido y avisos.
 function juntar(consulta,L,ref=0){const V=new Map();for(const q of L){const k=q.url?q.url.replace(/[?#].*$/,"")+"|"+q.precio:norma(q.prov+" "+q.exacto)+"|"+q.precio;if(!V.has(k))V.set(k,q)}const R=[...V.values()].map(q=>{const u=unidades(q),c=q.mio?{p:1,nivel:"alta",por:["Ya lo tienes guardado para este producto"]}:coincide(consulta,q.exacto||"");return{q,...u,...c,total:q.mon&&q.mon!=="MXN"&&!q.tc?null:Math.round((q.precio*(q.mon&&q.mon!=="MXN"?q.tc:1)*Math.max(1,q.min||1)+(q.envio||0))*100)/100,faltaEnvio:q.envio===null||q.envio===undefined}});return raros(R,ref)}
 // estados: {id,n,e:"busca"|"listo"|"vacio"|"falla"|"apagada",txt,n_}. aviso(foto) se llama con cada avance.
 async function buscar({consulta,fuentes,ref=0,aviso=()=>{},mem=null,forzar=false,pausa=900,sirve=()=>""}){const E=new Map(fuentes.map(f=>[f.id,{id:f.id,n:f.n,e:"busca",txt:"Buscando…"}])),Q=[],M=[],foto=()=>({consulta,estados:[...E.values()],lista:juntar(consulta,Q,ref),mal:M.slice(),fin:[...E.values()].every(x=>x.e!=="busca")});aviso(foto());
  const pon=(f,o)=>{E.set(f.id,{...E.get(f.id),...o});aviso(foto())};
  await Promise.all(fuentes.map(async f=>{const no=sirve(f);if(no)return pon(f,{e:"apagada",txt:no});const k=f.id+"|"+norma(consulta),g=!f.local&&!forzar&&mem?.lee(k);const mete=(r,x)=>{Q.push(...r.ok.map(q=>({...q,fid_:f.id})));M.push(...r.mal);pon(f,{e:r.ok.length?"listo":"vacio",cuantos:r.ok.length,txt:(r.ok.length?`${r.ok.length} precio${r.ok.length===1?"":"s"}`:"No encontró precios")+x})};if(g)return mete(g,", de hace poco");
   for(let i=0;;i++){try{const r=await conLimite(Promise.resolve().then(()=>f.pedir(consulta)),f.ms);if(!f.local&&r.ok.length)mem?.guarda(k,r);return mete(r,"")}catch(e){const otra=i<(f.re||0)&&(e.red||e.lento||e.estado>=500)&&e.estado!==503;if(!otra)return pon(f,{e:e.estado===503?"apagada":"falla",txt:e.estado===404?"Falta instalar la búsqueda en tu nube":e.message||"No respondió"});pon(f,{txt:`Reintentando (${i+2})…`});await espera(pausa*2**i)}}}));return foto()}
 return{buscar,juntar,memoria}
})();
if(typeof module!=="undefined")module.exports=PriceEngine;
