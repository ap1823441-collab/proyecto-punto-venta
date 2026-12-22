"use strict";
/* Propone precios de venta, compara proveedores y ordena resultados. No toca la pantalla ni los datos guardados. */
const PriceComparator=(()=>{
 const{DIA,r2,num,norma,presentacion}=typeof PriceNormalizer!=="undefined"?PriceNormalizer:require("./price-normalizer.js");
 const{costoReal}=typeof PriceImports!=="undefined"?PriceImports:require("./price-imports.js");
 // ---------- Precios de venta ----------
 const REDONDEOS=[["0","Sin redondear"],["0.5","De 50 en 50 centavos"],["1","Pesos cerrados"],["5","De 5 en 5 pesos"],["10","De 10 en 10 pesos"],["9","Terminado en .90"]];
 function redondear(x,r="0.5",abajo=false){x=r2(x);if(r==="0")return x;if(r==="9"){const f=Math.floor(x)+.9;return r2(abajo?(f<=x+1e-9?f:f-1):(f>=x-1e-9?f:f+1))}const p=+r;return r2((abajo?Math.floor(x/p+1e-9):Math.ceil(x/p-1e-9))*p)}
 const mediana=l=>{const a=l.slice().sort((x,y)=>x-y),k=a.length>>1;return a.length?a.length%2?a[k]:r2((a[k-1]+a[k])/2):0};
 const ganancia=(p,c)=>({precio:p,gan:r2(p-c),margen:p?r2((p-c)/p*100):0,recargo:c?r2((p-c)/c*100):0});
 // margen y minimo son % SOBRE EL PRECIO DE VENTA, no sobre el costo.
 function proponer({costo,margen=35,minimo=15,mercado=[],redondeo="0.5",paquete=1,fijos=0}){costo=num(costo);margen=num(margen);minimo=num(minimo);if(!(costo>0))throw new Error("Falta el costo.");if(margen<=0||margen>=95)throw new Error("El margen deseado debe estar entre 1 y 94 %.");if(minimo<0||minimo>margen)throw new Error("El margen mínimo no puede ser mayor que el deseado.");
  const con=(k)=>redondear(costo/(1-k/100),redondeo),av=[],M=mercado.filter(x=>x>0),med=mediana(M),bajo=M.length?Math.min(...M):0,alto=M.length?Math.max(...M):0,pmin=con(minimo),rec=con(margen);let comp,may=con(Math.min(94,margen+10));
  if(M.length){comp=Math.max(pmin,redondear(med*.97,redondeo,true));if(comp>rec)comp=rec;if(pmin>med)av.push(`Con este costo no puedes igualar el mercado: se vende a ${med.toFixed(2)} y tu mínimo es ${pmin.toFixed(2)}. Busca un proveedor más barato.`);else if(rec>alto)av.push(`El precio recomendado queda arriba de todo lo que encontraste (hasta ${alto.toFixed(2)}).`);if(may>alto&&rec<=alto)may=Math.max(rec,redondear(alto,redondeo,true));if(med*.97>rec*1.15)av.push(`El mercado vende a ${med.toFixed(2)}. Podrías cobrar más que el recomendado.`)}
  else{comp=con((margen+minimo)/2);av.push("Todavía no hay precios de mercado para comparar. El precio competitivo es un cálculo, no un dato.")}
  const pm=Math.min(comp,Math.max(pmin,con(minimo+(margen-minimo)*.35))),pq=Math.max(1,num(paquete)||1),X=(t,p)=>({t,...ganancia(p,costo),paq:r2((p-costo)*pq)}),R=[X("Competitivo",comp),X("Recomendado",rec),X("Mayor margen",may)];
  return{precios:R,minimo:pmin,mayoreo:X("Mayoreo",pm),mercado:M.length?{n:M.length,bajo,med,alto}:null,equilibrio:num(fijos)>0?R.map(x=>x.gan>0?Math.ceil(num(fijos)/x.gan):null):null,avisos:av}}
 // ---------- Comparador ----------
 const VIEJA=30;
 // Cotizaciones de un producto → costo real de cada proveedor para la cantidad de piezas que se quieren comprar.
 function comparar(Q,cant=1,hoy=Date.now()){cant=Math.max(1,Math.floor(num(cant))||1);const U=new Map();for(const q of Q)if(q.uso!=="venta"&&!q.anul){const k=norma(q.prov)+"|"+norma(q.exacto),a=U.get(k);if(!a||a.f<q.f)U.set(k,q)}
  const L=[...U.values()].map(q=>{const pz=num(q.piezas)>1?num(q.piezas):presentacion(q.exacto).piezas,paq=Math.max(num(q.min)||1,Math.ceil(cant/pz)),mayo=q.pmay>0&&paq>=(num(q.minmay)||num(q.min)||1),c=costoReal({...q,piezas:pz,precio:mayo?q.pmay:q.precio,cant:paq}),n=[];if(c.falta.length)n.push("Falta: "+c.falta.join(", "));if(paq*pz>cant)n.push(`Hay que comprar ${paq*pz} piezas`);if(q.tipo==="est")n.push("Precio estimado");if((hoy-q.f)/DIA>VIEJA)n.push(`Precio de hace ${Math.floor((hoy-q.f)/DIA)} días`);if(q.disp==="no")n.push("Agotado");return{q,paq,pz,mayo,c,notas:n,unit:c.unit,sirve:q.disp!=="no"&&!c.falta.includes("tipo de cambio")}});
  let E=L.filter(x=>x.sirve&&x.q.tipo!=="est");const prov=!E.length;if(prov)E=L.filter(x=>x.sirve);const completos=E.filter(x=>!x.c.falta.length),base=completos.length?completos:E,mu=Math.min(...E.map(x=>x.unit)),D=E.map(x=>x.q.dias).filter(d=>d>0),md=D.length?Math.min(...D):1;
  for(const x of L){const q=x.q;x.punt=x.sirve?Math.round(50*(mu/x.unit||0)*(x.c.falta.length?.85:1)+20*(q.dias===0?1:q.dias>0?md/Math.max(md,q.dias):.3)+15*(q.conf?q.conf/5:.4)+10*Math.min(1,cant/(x.paq*x.pz))+5*(q.disp==="si"?1:.4)):0;x.cond=Math.min(40,num(q.credito)/30*40)+(q.dev==="si"?30:0)+20*Math.min(1,cant/(x.paq*x.pz))+10*(q.conf?q.conf/5:0);x.hayCond=q.credito>0||q.dev==="si"}
  const mejor=(l,f)=>l.length?l.reduce((a,b)=>f(b)>f(a)?b:a):null,cd=E.filter(x=>x.hayCond);
  return{lista:L.sort((a,b)=>a.unit-b.unit),economico:mejor(base,x=>-x.unit),equilibrio:mejor(base,x=>x.punt),condiciones:mejor(cd,x=>x.cond),provisional:prov||!completos.length}}
 const ORDEN=[["unit","Precio unitario real"],["envio","Costo de envío"],["min","Compra mínima"],["dias","Tiempo de entrega"],["km","Distancia"],["conf","Confiabilidad"],["disp","Disponibilidad"],["credito","Condiciones de pago"],["dev","Acepta devolución"],["punt","Mejor equilibrio"]];
 // Lo que no se sabe va al final, nunca como si fuera cero.
 function ordenar(L,k){const v=x=>{const q=x.q;switch(k){case"unit":return x.unit;case"punt":return-x.punt;case"envio":return q.envio;case"min":return x.paq*x.pz;case"disp":return q.disp==="si"?0:q.disp==="no"?2:1;case"dev":return q.dev==="si"?0:q.dev==="no"?2:1;case"conf":return q.conf?-q.conf:null;case"credito":return q.credito===null||q.credito===undefined?null:-q.credito;default:return q[k]}},z=x=>{const y=v(x);return y===null||y===undefined||y===""?Infinity:y};return L.slice().sort((a,b)=>{const x=z(a),y=z(b);return x===y?a.unit-b.unit:x-y})}
 // ---------- Resultados de varias tiendas ----------
 // Lleva cada precio a la misma base: por pieza y, si se sabe, por kilo, litro o metro.
 function unidades(q){const pr=presentacion([q.exacto,q.pres].filter(Boolean).join(" ")),pz=num(q.piezas)>1?num(q.piezas):pr.piezas,tc=q.mon&&q.mon!=="MXN"?num(q.tc):1;if(!tc)return{pz,...pr,piezas:pz,unit:null,porMedida:null};const tot=num(q.precio)*tc+num(q.envio),u=tot/pz;return{...pr,piezas:pz,unit:r2(u),porMedida:pr.medida?r2(u/pr.medida):null}}
 // Marca precios que no cuadran con los demás o con lo que normalmente te cuesta.
 function raros(L,ref=0){const V=L.filter(x=>x.unit>0&&x.nivel!=="baja").map(x=>x.unit),med=V.length>=3?mediana(V):num(ref);return L.map(x=>{let a="";if(med&&x.unit>0){if(x.unit<med*.4)a=`Muy barato: lo normal ronda ${med.toFixed(2)} por pieza`;else if(x.unit>med*2.5)a=`Muy caro: lo normal ronda ${med.toFixed(2)} por pieza`}return{...x,raro:a}})}
 const VISTAS=[["unit","Precio por pieza"],["total","Costo total de la compra"],["medida","Precio por kilo, litro o metro"],["mejor","Mejor proveedor"],["mayor","Mayoristas primero"],["dias","Entrega más rápida"],["conf","Más parecido a lo que busco"]];
 function vista(L,k){const inf=x=>x===null||x===undefined||x===""?Infinity:x,v=x=>({unit:x.unit,total:x.total,medida:x.porMedida,mejor:x.unit===null?null:x.unit*(x.nivel==="alta"?1:x.nivel==="media"?1.25:3)*(x.raro?3:1)*(x.q.disp==="no"?4:1)*(x.q.fav?.95:1)*(x.q.envio===null||x.q.envio===undefined?1.08:1),mayor:(x.q.uso==="compra"?0:x.q.uso==="ambos"?1e6:2e6)+(x.unit??9e5),dias:x.q.dias,conf:-x.p})[k];return L.slice().sort((a,b)=>{const x=inf(v(a)),y=inf(v(b));return x===y?inf(a.unit)-inf(b.unit):x-y})}
 return{redondear,REDONDEOS,mediana,ganancia,proponer,comparar,ordenar,ORDEN,VIEJA,unidades,raros,vista,VISTAS}
})();
if(typeof module!=="undefined")module.exports=PriceComparator;
