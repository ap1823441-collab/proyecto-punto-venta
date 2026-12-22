"use strict";
/* Busca en miles de productos, encuentra repetidos y lee tablas de Excel o CSV. No toca la pantalla ni los datos guardados. */
const PriceCatalog=(()=>{
 const{norma,fichas,parecido,similar,similarF,codigo,importe}=typeof PriceNormalizer!=="undefined"?PriceNormalizer:require("./price-normalizer.js");
 // ---------- Índice: busca rápido aunque haya miles ----------
 // Cada elemento: {id,n,alias[],marca,modelo,cat,sub,desc,cods[],sku}
 function indice(L){const I=L.map(x=>({x,cods:(x.cods||[]).map(codigo).filter(Boolean),sku:codigo(x.sku),mm:x.marca&&x.modelo?norma(x.marca)+"|"+norma(x.modelo):"",nom:norma(x.n),toks:new Set(fichas([x.n,...(x.alias||[]),x.marca,x.modelo,x.cat,x.sub,x.desc].join(" "))),fn:fichas([x.n,...(x.alias||[])].join(" ")),fs:[x.n,...(x.alias||[])].map(fichas)}));
  const C=new Map(),T=new Map();I.forEach((r,i)=>{for(const c of[...r.cods,r.sku])if(c&&!C.has(c))C.set(c,i);for(const t of r.fn){if(!T.has(t))T.set(t,[]);T.get(t).push(i)}});
  return{
   // Devuelve [{x,p,por}] ordenado: p es la confianza de 0 a 1.
   buscar(q,max=30){const cod=codigo(q),Q=fichas(q);if(!cod)return[];const R=[];if(C.has(cod))R.push({x:I[C.get(cod)].x,p:1,por:"Mismo código"});if(!Q.length)return R;const memo=new Map(),sim=(t,u)=>{const k=t+"|"+u;let v=memo.get(k);if(v===undefined){v=t===u?1:/\d/.test(t)?(u.startsWith(t)?.8:0):parecido(t,u);memo.set(k,v)}return v};
    for(const r of I){if(R[0]&&R[0].x===r.x)continue;let s=0,ok=true;if(cod.length>3&&[...r.cods,r.sku].some(c=>c&&c.startsWith(cod))){R.push({x:r.x,p:.95,por:"Código parecido"});continue}
     for(const t of Q){let m=0;for(const u of r.toks){const v=sim(t,u);if(v>m){m=v;if(m===1)break}}if(m<.55){ok=false;if(/\d/.test(t)||Q.length<3)break;ok=null}s+=m}
     if(ok===false&&!(ok===null))continue;const p=s/Q.length;if(p<.62)continue;R.push({x:r.x,p:Math.min(.94,p*(.9+.1*similar(q,r.x.n))),por:p>.97?"Todas las palabras":"Nombre parecido"})}
    return R.sort((a,b)=>b.p-a.p||a.x.n.localeCompare(b.x.n)).slice(0,max)},
   // Posibles repetidos de un producto nuevo.
   repetidos(d,salvo=[]){const no=new Set(salvo),R=new Map(),pon=(r,p,por)=>{if(!no.has(r.x.id)&&(R.get(r.x.id)?.p||0)<p)R.set(r.x.id,{x:r.x,p,por})};for(const c of[...(d.cods||[]),d.sku].map(codigo))if(c)I.forEach(r=>{if(r.cods.includes(c)||r.sku===c)pon(r,1,"Mismo código")});
    const mm=d.marca&&d.modelo?norma(d.marca)+"|"+norma(d.modelo):"";if(mm)I.forEach(r=>{if(r.mm===mm)pon(r,.97,"Misma marca y modelo")});
    const F=fichas(d.n),cand=new Map();for(const t of F)for(const i of T.get(t)||[])cand.set(i,(cand.get(i)||0)+1);const min=Math.max(1,Math.floor(F.length*.4));for(const[i]of[...cand].filter(x=>x[1]>=min).sort((a,b)=>b[1]-a[1]).slice(0,60)){const r=I[i],p=Math.max(...r.fs.map(x=>similarF(F,x)));if(p>=.75)pon(r,Math.min(p,.96),p>=.995?"Mismo nombre":"Nombre parecido")}
    return[...R.values()].sort((a,b)=>b.p-a.p)}}}
 // ---------- CSV ----------
 function csv(t,sep){t=String(t).replace(/^\ufeff/,"");if(!sep){const l=t.split(/\r?\n/)[0];sep=["\t",";",","].reduce((a,b)=>l.split(b).length>l.split(a).length?b:a)}const R=[];let f=[],c="",q=false;for(let i=0;i<t.length;i++){const k=t[i];if(q){if(k==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=k}else if(k==='"'&&!c)q=true;else if(k===sep){f.push(c);c=""}else if(k==="\n"){f.push(c.replace(/\r$/,""));R.push(f);f=[];c=""}else c+=k}if(c||f.length){f.push(c.replace(/\r$/,""));R.push(f)}return R.filter(r=>r.some(x=>String(x).trim()))}
 const llave=k=>norma(k).replace(/ /g,"_");
 const COLS=[["n","Nombre","nombre_principal producto nombre_del_producto articulo"],["alias","Nombres alternativos","alias otros_nombres nombre_comercial"],["marca","Marca",""],["modelo","Modelo",""],["cat","Categoría","categoria familia departamento"],["sub","Subcategoría","subcategoria"],["desc","Descripción","descripcion detalle"],["cods","Código de barras","codigo codigo_de_barras codigos ean upc barcode"],["sku","SKU","clave clave_interna"],["um","Unidad","unidad unidad_de_medida"],["pres","Presentación","presentacion empaque"],["costo","Costo","costo_unitario precio_de_compra ultimo_costo"],["prov","Proveedor",""],["psug","Precio sugerido","precio precio_de_venta precio_publico"],["pmin","Precio mínimo","precio_minimo"],["pmay","Precio mayoreo","precio_mayoreo precio_mayorista"],["url","Enlace","enlace link liga"],["obs","Observaciones","observaciones notas"]],MC=new Map(COLS.flatMap(([k,t,a])=>[llave(t),...a.split(" ").filter(Boolean)].map(x=>[x,k])));
 // Lee la tabla y dice qué pasaría con cada renglón, sin guardar nada.
 function revisarTabla(T,I){const h=T.slice(0,10).findIndex(r=>r.some(c=>MC.get(llave(c))==="n"));if(h<0)throw new Error("No encontré la columna «Nombre». La primera fila debe llevar los títulos de las columnas.");const cab=T[h].map(c=>MC.get(llave(c))||null),vis=new Map();
  return T.slice(h+1,h+20001).map((r,i)=>{const d={},mal=[];cab.forEach((k,j)=>{const v=String(r[j]??"").trim();if(!k||!v||d[k]!==undefined)return;if(["costo","psug","pmin","pmay"].includes(k)){const n=importe(v);if(Number.isNaN(n))mal.push(`${COLS.find(c=>c[0]===k)[1]} «${v.slice(0,20)}» no es un importe`);else if(n>0)d[k]=n}else if(k==="cods")d.cods=v.split(/[;,|\/ ]+/).filter(x=>/^[\w-]{3,40}$/.test(x));else if(k==="alias")d.alias=v.split(/[;|]/).map(x=>x.trim()).filter(Boolean).slice(0,10);else d[k]=v.slice(0,k==="desc"||k==="obs"?500:120)});
   if(!d.n)mal.push("falta el nombre");const o={fila:h+i+2,d};if(mal.length)return{...o,e:"error",txt:mal.join(", ")};
   const ks=[...(d.cods||[]).map(codigo),norma(d.n)],ya=ks.map(k=>vis.get(k)).find(Boolean);if(ya)return{...o,e:"repetido",txt:"Repetido con el renglón "+ya};ks.forEach(k=>vis.set(k,o.fila));
   const s=I.repetidos(d)[0];if(s&&s.p>=.96)return{...o,e:"actualiza",con:s.x,txt:`${s.por}: ${s.x.n}`};if(s&&s.p>=.8)return{...o,e:"duda",con:s.x,txt:`${s.por} (${Math.round(s.p*100)} %): ${s.x.n}`};return{...o,e:"nuevo",txt:"Producto nuevo"}})}
 return{indice,csv,COLS,revisarTabla}
})();
if(typeof module!=="undefined")module.exports=PriceCatalog;
