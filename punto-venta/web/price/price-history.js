"use strict";
/* Compara precios en el tiempo y dice cuándo conviene volver a comprar. No toca la pantalla ni los datos guardados. */
const PriceHistory=(()=>{
 const{DIA,r2,norma}=typeof PriceNormalizer!=="undefined"?PriceNormalizer:require("./price-normalizer.js");
 const{unidades}=typeof PriceComparator!=="undefined"?PriceComparator:require("./price-comparator.js");

 const prov=q=>norma(q.prov),uso=q=>{const u=unidades(q);return u.unit};
 // Cambios de precio de cada proveedor: el último contra el anterior del mismo artículo.
 function cambios(Q){const G=new Map();for(const q of Q)if(!q.anul&&q.tipo!=="est"){const k=prov(q)+"|"+norma(q.exacto);if(!G.has(k))G.set(k,[]);G.get(k).push(q)}return[...G.values()].map(l=>{l.sort((a,b)=>b.f-a.f);const a=uso(l[0]),b=l[1]?uso(l[1]):null;return{q:l[0],unit:a,antes:b,dif:b&&a?r2((a-b)/b*100):null,n:l.length}}).sort((a,b)=>b.q.f-a.q.f)}
 // El más barato de hoy y el mejor precio que se ha visto, con su fecha.
 function resumen(Q,hoy=Date.now()){const C=cambios(Q.filter(q=>q.uso!=="venta")).filter(x=>x.unit>0),rec=C.filter(x=>hoy-x.q.f<=60*DIA&&x.q.disp!=="no"),T=Q.filter(q=>!q.anul&&q.tipo!=="est"&&q.uso!=="venta").map(q=>({q,unit:uso(q)})).filter(x=>x.unit>0),min=l=>l.length?l.reduce((a,b)=>b.unit<a.unit?b:a):null;return{hoy:min(rec),historico:min(T),cambios:C}}
 // ¿Ya toca comprar? Usa lo que se vende al día, lo que queda y si el precio está bien.
 function recompra({stock=0,min=0,ventaDia=0,dias=3,mejor=0,historico=0}){const quedan=ventaDia>0?Math.floor(Math.max(0,stock)/ventaDia):null,bueno=mejor>0&&historico>0&&mejor<=historico*1.05,x=(e,t)=>({e,t,quedan});
  if(stock<=0)return x("ya","Ya no tienes. Compra hoy.");if(quedan!==null&&quedan<=dias+2)return x("ya",`Te alcanza para ${quedan} día${quedan===1?"":"s"} y tarda ${dias} en llegar.`);if(stock<=min)return x("ya","Llegaste a tu mínimo.");if(bueno&&quedan!==null&&quedan<=30)return x("bien",`Está cerca de su mejor precio y te alcanza para ${quedan} días. Buen momento.`);return x("espera",quedan===null?"Todavía no hay ventas para calcular cuándo.":`Te alcanza para ${quedan} días.`)}
 return{cambios,resumen,recompra}
})();
if(typeof module!=="undefined")module.exports=PriceHistory;
