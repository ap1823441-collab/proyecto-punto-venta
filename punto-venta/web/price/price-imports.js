"use strict";
/* Costo real puesto en la tienda, de compra nacional o de importación. No toca la pantalla ni los datos guardados. */
const PriceImports=(()=>{
 const{num,r2}=typeof PriceNormalizer!=="undefined"?PriceNormalizer:require("./price-normalizer.js");
 // ---------- Costo real puesto en la tienda ----------
 // precio: de cada paquete; piezas: por paquete; cant: paquetes que se compran.
 function costoReal(o){const pz=Math.max(1,num(o.piezas)||1),ca=Math.max(1,num(o.cant)||1),tc=o.mon&&o.mon!=="MXN"?num(o.tc):1,mer=num(o.precio)*ca*tc,env=num(o.envio),seg=num(o.seguro),imp=mer*num(o.impPct)/100+num(o.imp),otr=num(o.otros);let ar=0,iv=0,ad=0;const fuera=o.pais&&o.pais!=="MX",falta=[];
  if(o.mon&&o.mon!=="MXN"&&!tc)falta.push("tipo de cambio");if(o.envio===null||o.envio===undefined||o.envio==="")falta.push("envío");
  if(fuera){for(const[k,t]of[["seguro","seguro"],["arancel","arancel"],["ivaImp","IVA de importación"],["aduana","gastos de aduana"]])if(o[k]===null||o[k]===undefined||o[k]==="")falta.push(t);ar=(mer+env+seg)*num(o.arancel)/100;iv=(mer+env+seg+ar)*num(o.ivaImp)/100;ad=num(o.aduana)}
  const total=mer+env+seg+imp+otr+ar+iv+ad,u=ca*pz;return{unidades:u,mercancia:r2(mer),envio:r2(env),impuestos:r2(imp+ar+iv),seguro:r2(seg),otros:r2(otr+ad+seg),total:r2(total),unit:r2(total/u),compra:r2(mer/u),falta}}
 // ---------- Importación: cada gasto dice si es dato confirmado, cálculo aproximado o falta ----------
 // conf: lista de campos que el dueño ya confirmó con una factura o con su agente aduanal.
 const GASTOS=[["precio","Precio del fabricante"],["tc","Tipo de cambio"],["envio","Flete internacional"],["seguro","Seguro"],["arancel","Arancel"],["ivaImp","IVA de importación"],["aduana","Agente y trámites de aduana"],["otros","Otros gastos"]];
 function importacion(o,conf=[]){const vac=x=>x===null||x===undefined||x==="",c=costoReal({...o,pais:o.pais&&o.pais!=="MX"?o.pais:"XX"}),mon=o.mon||"USD",mer=num(o.precio)*Math.max(1,num(o.cant)||1)*(mon==="MXN"?1:num(o.tc)),base=mer+num(o.envio)+num(o.seguro),ar=base*num(o.arancel)/100,iv=(base+ar)*num(o.ivaImp)/100,M={precio:mer,tc:null,envio:num(o.envio),seguro:num(o.seguro),arancel:ar,ivaImp:iv,aduana:num(o.aduana),otros:num(o.otros)};
  const L=GASTOS.filter(([k])=>k!=="tc"||mon!=="MXN").map(([k,t])=>({k,t,monto:M[k]===null?null:r2(M[k]),estado:vac(o[k])?(k==="otros"?"nada":"falta"):conf.includes(k)?"conf":"est"}));
  const S=e=>r2(L.filter(x=>x.estado===e).reduce((a,x)=>a+(x.monto||0),0));return{...c,lineas:L,confirmado:S("conf"),estimado:S("est"),faltan:L.filter(x=>x.estado==="falta").map(x=>x.t),seguroDelCosto:L.every(x=>x.estado==="conf"||x.estado==="nada"),sirve:mer>0}}
 return{costoReal,importacion,GASTOS}
})();
if(typeof module!=="undefined")module.exports=PriceImports;
