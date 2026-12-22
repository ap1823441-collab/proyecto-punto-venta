"use strict";
/* Administrador de impresoras: conexión, estado real y envío. Una conexión nueva se agrega en CON. */
const Impresoras=(()=>{
 const lee=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
 let lista=lee("pv.impresoras",null)||lee("pv.imps",[]).map(x=>({id:"ipp:"+x.uri,nombre:x.nombre,con:"ipp",clase:"hoja",uri:x.uri,caps:null})),sis=[];
 const guarda=()=>localStorage.setItem("pv.impresoras",JSON.stringify(lista));
 const NOM={ipp:"Red (IPP)",red:"Red (térmica, puerto 9100)",bt:"Bluetooth",usb:"USB",sistema:"Instalada en el equipo"};
 const crudo={red:(p,b,l)=>Puente.tcp(p.host,p.puerto||9100,b,l),bt:(p,b,l)=>Puente.btEnviar(p.mac,b,l),usb:(p,b,l)=>Puente.usbEnviar(p.usb,b,l)};
 const est=(p,t,txt)=>{p.estado={t,txt,f:Date.now()};if(lista.includes(p))guarda();return p.estado};
 async function revisar(p){try{
   if(p.con==="sistema")return est(p,"ok","Instalada en "+Puente.nombre+". El sistema vigila su estado.");
   if(p.con==="ipp"){p.caps=await IPP.capacidades(Puente.ipp,p.uri);const c=p.caps,malo=c.estado===5||!c.acepta;return est(p,malo?"error":c.avisos.length?"aviso":"ok",(malo?"Detenida":c.estado===4?"Conectada, imprimiendo":"Conectada y lista")+(c.avisos.length?": "+c.avisos.join(", "):""))}
   const r=await crudo[p.con](p,Uint8Array.of(16,4,1,16,4,2,16,4,4),true);
   if(!r.length)return est(p,"aviso","Acepta la conexión, pero no informa su estado. Imprime una página de prueba para confirmar.");
   const a=[];if(r[1]&4)a.push("Tapa abierta");if((r[2]&0x60)||(r[1]&0x20))a.push("Sin papel");else if(r[2]&0x0c)a.push("Queda poco papel");const mal=(r[0]&8)||a.includes("Sin papel")||a.includes("Tapa abierta");
   return est(p,mal?"error":a.length?"aviso":"ok",(mal?"Conectada, pero no lista":"Conectada y lista")+(a.length?": "+a.join(", "):""))
  }catch(e){return est(p,"sin","Sin conexión. "+e.message)}}
 function agregar(p){lista=lista.filter(x=>x.id!==p.id);lista.push(p);if(lista.length===1&&!localStorage.getItem("pv.impdef"))localStorage.setItem("pv.impdef",p.id);guarda();return p}
 // Solo se agrega como conectada si contesta IPP. Si nada más abre el puerto 9100, se pregunta si es térmica.
 async function porIP(host,puerto,ruta){const m=/^([\d.]+)(?::(\d+))?$/.exec(host.trim());if(!m)throw new Error("Escribe la dirección así: 192.168.1.50");const h=m[1],pt=puerto||(m[2]?+m[2]:0);let error;
  if(pt!==9100)try{const r=await IPP.encontrar(Puente.ipp,h,pt||631,ruta),c=r.caps;const p={id:"ipp:"+r.uri,nombre:c.nombre||c.modelo||h,con:"ipp",clase:"hoja",uri:r.uri,caps:c};await revisar(p);return{p:agregar(p)}}catch(e){error=e;if(pt&&pt!==9100)throw e}
  try{const r=await Puente.tcp(h,9100,Uint8Array.of(16,4,1),true);return{termica:{id:"red:"+h,nombre:"Térmica "+h,con:"red",clase:"termica",host:h,puerto:9100,ancho:80},contesta:r.length>0}}catch(e){throw new Error("No hubo respuesta en "+h+". Revisa que esté encendida, en la misma red y que la dirección sea correcta.")}}
 async function imprimir(p,doc,o,av=()=>{}){
  const girar=!doc.rollo&&doc.w>doc.h,b={...o,girar,titulo:o.titulo||"Documento"};
  if(p.con==="sistema"){av("Preparando el documento…");const d={titulo:b.titulo,w:doc.w,h:doc.h,copias:o.copias,color:!o.gris,duplex:o.duplex,tipo:o.tipo,cal:o.cal,rollo:!!doc.rollo,impresora:p.nombreSistema||"",dialogo:!p.nombreSistema};
   if(Puente.plat==="win32"){d.imagenes=[];for(let i=0;i<doc.pags.length;i++)d.imagenes.push(Salida.b64(await Salida.imagen(await Hoja.dibujar(doc,i,o.dpi,o),"image/jpeg",.95)))}else d.pdf=Salida.b64(await o.pdf());
   const t=await Puente.sistema(d);return{texto:t||"Enviado a la impresora."}}
  if(p.clase==="termica"){if(!doc.rollo)throw new Error("Esta impresora es de tickets. Elige papel Ticket de "+p.ancho+" mm.");av("Enviando a la impresora…");
   await crudo[p.con](p,await Salida.escpos(doc,{...b,puntos:p.ancho===58?384:576}),false);const s=await revisar(p);return{texto:s.t==="ok"?"Impresora: ticket recibido, sin errores.":"Datos enviados. "+s.txt,alerta:s.t==="error"}}
  av("Conectando con la impresora…");const s=await revisar(p);if(s.t==="sin"||s.t==="error")throw new Error(p.nombre+": "+s.txt);const c=p.caps,F=IPP.formato(c,o.dpi);if(!F)throw new Error("Este modelo no acepta PDF, PWG, URF ni JPEG directo. Instálala en el sistema y usa la ventana de impresión.");
  let nota="",dup=o.duplex!=="simplex"&&c.duplex?o.duplex:"simplex",rev=false;const trama=F.f==="pwg"||F.f==="urf";
  if(trama&&dup!=="simplex"){if(c.reverso==="flipped"){dup="simplex";nota="Este modelo pide un acomodo especial para dos caras; se imprimió por una. "}else rev=(c.reverso==="rotated"&&dup==="longEdge")||(c.reverso==="manual-tumble"&&dup==="shortEdge")}
  const q={...b,dpi:F.dpi,factor:F.factor,duplex:dup,girarReverso:rev},j={w:doc.w,h:doc.h,copias:o.copias,duplex:dup,tipo:o.tipo,cal:o.cal,gris:o.gris,titulo:b.titulo,bandeja:o.bandeja,intento:o.intento,optim:o.optim};
  av("Preparando "+doc.pags.length+(doc.pags.length>1?" páginas…":" página…"));let r;
  if(F.f==="jpeg"){for(let i=0;i<doc.pags.length;i++)r=await IPP.imprimir(Puente.ipp,p.uri,c,F.mime,await Salida.imagen(await Hoja.dibujar(doc,i,F.dpi,q)),j)}
  else{const datos=F.f==="pdf"?(girar?await Salida.pdf(doc,q):await o.pdf()):await Salida[F.f](doc,q);av("Enviando a la impresora…");r=await IPP.imprimir(Puente.ipp,p.uri,c,F.mime,datos,j)}
  nota+=r.nota;if(o.duplex!=="simplex"&&!c.duplex&&!/dos caras/.test(nota))nota+=" No imprime por dos caras sola.";
  if(!r.trabajo)return{texto:"La impresora recibió el documento. "+nota};let t;
  for(let i=0;i<30;i++){try{t=await IPP.trabajo(Puente.ipp,p.uri,r.trabajo)}catch(e){break}if(t.fin)break;av("Trabajo "+r.trabajo+": "+t.texto+(t.avisos.length?" ("+t.avisos.join(", ")+")":"")+"…");await new Promise(z=>setTimeout(z,1500))}
  return{texto:(t?.bien?"La impresora confirmó que terminó.":t?`Trabajo ${r.trabajo}: ${t.texto}.`:"La impresora recibió el documento.")+" "+nota,alerta:!!t?.fin&&!t.bien}}
 async function sistema(){try{sis=(await Puente.sistemaLista()).map(x=>({id:"sis:"+x.name,nombre:x.displayName||x.name,nombreSistema:x.name,con:"sistema",clase:"hoja"}))}catch(e){sis=[]}}
 const ventana=()=>({id:"ventana",nombre:Puente.plat==="web"?"Ventana de impresión del navegador":"Ventana de impresión de "+Puente.nombre,con:"sistema",clase:"hoja"});
 return{NOM,revisar,agregar,porIP,imprimir,sistema,get lista(){return lista},get instaladas(){return sis},todas:()=>[...lista,...sis,ventana()],ver:id=>[...lista,...sis,ventana()].find(p=>p.id===id),
  quitar(id){lista=lista.filter(p=>p.id!==id);if(localStorage.getItem("pv.impdef")===id)localStorage.removeItem("pv.impdef");guarda()},cambiar(id,x){const p=lista.find(p=>p.id===id);if(p){Object.assign(p,x);guarda()}},
  get def(){return localStorage.getItem("pv.impdef")},set def(id){localStorage.setItem("pv.impdef",id)}}
})();
