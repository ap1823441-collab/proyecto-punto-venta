"use strict";
/* Cotizador de impresión. Recibe tarifas y un trabajo; devuelve el desglose y los conceptos para el ticket. No toca la pantalla. */
const ProCot=(()=>{
 const r2=x=>Math.round((x+Number.EPSILON)*100)/100,nn=x=>Number.isFinite(+x)&&+x>0?+x:0;
 // Ejemplo inicial: el dueño lo cambia en Tarifas. «lista» indica si ya las revisó.
 const BASE={lista:false,papeles:[{k:"carta",bn:1.5,col:5},{k:"oficio",bn:2,col:6},{k:"a4",bn:1.5,col:5},{k:"media",bn:1,col:3},{k:"a3",bn:8,col:18},{k:"tabloide",bn:8,col:18},{k:"foto4",bn:8,col:10},{k:"foto5",bn:12,col:15}],tipos:[{n:"Bond",ex:0},{n:"Opalina",ex:4},{n:"Fotográfico",ex:12},{n:"Adhesivo",ex:10},{n:"Couché",ex:5}],cal:{3:0,4:0,5:30},dos:80,escalas:[{min:50,pct:10},{min:100,pct:20}],acabados:[{n:"Engargolado",pr:30,por:"trabajo"},{n:"Enmicado",pr:20,por:"hoja"},{n:"Corte",pr:10,por:"trabajo"},{n:"Diseño",pr:50,por:"trabajo"}],minimo:0,gasto:{bn:0,col:0}};
 function limpia(t){const b=BASE,x=t&&typeof t==="object"?t:{},l=(a,d,f)=>(Array.isArray(a)?a:d).slice(0,40).map(f),n=(v,d)=>String(v??d??"").slice(0,40);
  return{lista:!!x.lista,papeles:l(x.papeles,b.papeles,p=>({k:n(p.k),bn:nn(p.bn),col:nn(p.col)})),tipos:l(x.tipos,b.tipos,p=>({n:n(p.n),ex:nn(p.ex)})),cal:{3:Math.max(-90,+x.cal?.[3]||0),4:0,5:x.cal?nn(x.cal[5]):b.cal[5]},dos:x.dos===undefined?b.dos:nn(x.dos),escalas:l(x.escalas,b.escalas,p=>({min:nn(p.min),pct:Math.min(100,nn(p.pct))})).filter(p=>p.min&&p.pct).sort((a,c)=>a.min-c.min),acabados:l(x.acabados,b.acabados,p=>({n:n(p.n),pr:nn(p.pr),por:p.por==="hoja"?"hoja":"trabajo"})),minimo:nn(x.minimo),gasto:{bn:nn(x.gasto?.bn),col:nn(x.gasto?.col)}}}
 // Precio del papel exacto; si no está, el del papel más chico donde sí cabe.
 function papel(T,med,HOJAS){const k=med.k,e=T.papeles.find(p=>p.k===k);if(e)return{...e,exacto:true};const a=Math.min(med.w,med.h),b=Math.max(med.w,med.h),c=T.papeles.map(p=>({p,m:HOJAS[p.k]})).filter(x=>x.m&&Math.min(x.m[1],x.m[2])>=a-.6&&Math.max(x.m[1],x.m[2])>=b-.6).sort((x,y)=>x.m[1]*x.m[2]-y.m[1]*y.m[2])[0];return c?{...c.p,exacto:false,como:c.m[0]}:null}
 // o: {caras (páginas impresas por juego), copias, color, dos (ambas caras), tipo, cal, acabados:[nombre…], desc (%), manual (precio por hoja escrito a mano), med:{k,w,h}, nombre}
 function calcular(T,o,HOJAS){T=limpia(T);const co=Math.max(1,Math.floor(+o.copias)||1),ca=Math.max(1,Math.floor(+o.caras)||1),porJuego=o.dos?Math.ceil(ca/2):ca,hojas=porJuego*co,seg=o.dos?Math.floor(ca/2)*co:0,p=papel(T,o.med,HOJAS),man=o.manual!==""&&o.manual!==null&&o.manual!==undefined&&+o.manual>=0,av=[];
  if(!p&&!man)return{falta:"No hay tarifa para ese tamaño. Agrégala en Tarifas o escribe el precio por hoja.",hojas,total:0,conceptos:[]};
  if(p&&!p.exacto&&!man)av.push(`Se cobra como ${p.como}: no tienes tarifa para ese tamaño.`);
  const base=man?+o.manual:o.color?p.col:p.bn,tipo=T.tipos.find(t=>t.n===o.tipo),cal=man?0:(T.cal[o.cal]||0),pct=1+cal/100,hoja=base*pct+(man?0:tipo?.ex||0),dosPct=man?0:T.dos/100;
  if(!man&&!base)av.push("La tarifa de ese papel está en cero.");
  const impr=r2(hoja*hojas+base*pct*dosPct*seg),esc=T.escalas.filter(x=>hojas>=x.min).at(-1),dp=Math.min(100,(man?0:esc?.pct||0)+nn(o.desc)),desc=r2(impr*dp/100);
  const ac=(o.acabados||[]).map(n=>T.acabados.find(a=>a.n===n)).filter(Boolean).map(a=>({...a,q:a.por==="hoja"?hojas:co,imp:r2(a.pr*(a.por==="hoja"?hojas:co))})),extra=r2(ac.reduce((s,a)=>s+a.imp,0));
  let neto=r2(impr-desc);if(T.minimo&&neto+extra<T.minimo){av.push("Se aplicó tu cobro mínimo.");neto=r2(T.minimo-extra)}const total=r2(neto+extra),gasto=o.color?T.gasto.col:T.gasto.bn;
  const n=hojas,que=o.que||(o.color?"impresiones a color":"impresiones en blanco y negro"),uno=que.replace(/^impresiones/,"impresión").replace(/^fotografías/,"hoja de fotografías").replace(/^hojas/,"hoja");
  const txt=`${n===1?uno[0].toUpperCase()+uno.slice(1):que[0].toUpperCase()+que.slice(1)} tamaño ${o.tam}${o.dos&&seg?", ambas caras":""}${tipo&&tipo.n!=="Bond"?", "+tipo.n.toLowerCase():""}${o.nombre?" ("+o.nombre+")":""}`;
  return{hojas,porHoja:r2(impr/hojas),impr,extra,desc,pct:dp,subtotal:r2(impr+extra),total,acabados:ac,avisos:av,conceptos:[{n:txt.slice(0,120),q:hojas,precio:neto/hojas,costo:r2(gasto*(hojas+seg)/hojas)},...ac.filter(a=>a.imp).map(a=>({n:a.n+(o.nombre?" ("+o.nombre+")":""),q:a.q,precio:a.pr,costo:0}))]}}
 return{BASE,limpia,papel,calcular}
})();
if(typeof module!=="undefined")module.exports=ProCot;
