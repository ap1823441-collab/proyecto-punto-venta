"use strict";
/* Administrador de impresoras: búsqueda, conexión, estado real y envío. No conoce marcas: se entiende con cada equipo por su protocolo.
   Una conexión nueva se agrega en `crudo` (envío) y en `revisar` (estado). */
const Impresoras=(()=>{
 const lee=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
 let lista=lee("pv.impresoras",null)||lee("pv.imps",[]).map(x=>({id:"ipp:"+x.uri,nombre:x.nombre,con:"ipp",clase:"hoja",uri:x.uri,caps:null})),sis=[];const enviando=new Set();
 const guarda=()=>{localStorage.setItem("pv.impresoras",JSON.stringify(lista));document.dispatchEvent(new Event("impresoras"))};
 const NOM={ipp:"Red (IPP)",red:"Red (térmica, puerto 9100)",bt:"Bluetooth",usb:"USB",sistema:"Instalada en el equipo",driver:"Con la ventana de impresión"};
 const crudo={red:(p,b,l)=>Puente.tcp(p.host,p.puerto||9100,b,l),bt:(p,b,l)=>Puente.btEnviar(p.mac,b,l),usb:(p,b,l)=>Puente.usbEnviar(p.usb,b,l)};
 // Con conexión protegida se recuerda la identidad (certificado) de la impresora y se exige la misma cada vez.
 const canal=p=>async(u,b,ms)=>{const r=await Puente.ipp(u,b,ms,/^ipps:/.test(u)?p.huella||"":"");if(r.huella)p.huella=r.huella;return r};
 // e: etiqueta corta de estado. Solo se pone lo que la impresora informó.
 const est=(p,t,txt,e)=>{p.estado={t,txt,e,f:Date.now()};if(lista.includes(p))guarda();return p.estado},cambio=(t,mal,ocupada,no)=>mal?/Sin papel|Falta papel/.test(t)?"Sin papel":no?"No disponible":"Error de impresión":ocupada?"Ocupada":"Conectada";
 async function revisar(p){try{
   if(p.con==="sistema")return est(p,"ok","Instalada en "+Puente.nombre+". El sistema vigila su estado.","Instalada");
   if(p.con==="ipp"){p.caps=await IPP.capacidades(canal(p),p.uri);const c=p.caps,malo=c.estado===5||!c.acepta,a=c.avisos.join(", ");return est(p,malo?"error":c.avisos.length?"aviso":"ok",(malo?"Detenida":c.estado===4?"Conectada, imprimiendo":"Conectada y lista")+(a?": "+a:""),cambio(a,malo,c.estado===4,!c.acepta&&c.estado!==5))}
   if(p.con==="driver"){const s=await snmp(p.host,["estado","error"]).then(Descubre.snmpEstado).catch(()=>null);if(s){const a=s.avisos.join(", ");return est(p,s.mal?"error":a?"aviso":"ok",(s.mal?"Conectada, pero no lista":s.imprime?"Conectada, imprimiendo":"Conectada y lista")+(a?": "+a:""),cambio(a,s.mal,s.imprime))}
    const r=await Puente.barrer({host:p.host,puertos:[p.puerto,9100,515,631,80].filter(Boolean),ms:1500});if(!r.length)throw new Error("No respondió en "+p.host+".");return est(p,"aviso","Responde en la red, pero no informa su estado.","Conectada")}
   const r=await crudo[p.con](p,Uint8Array.of(16,4,1,16,4,2,16,4,4),true);
   if(!r.length)return est(p,"aviso","Acepta la conexión, pero no informa su estado. Imprime una página de prueba para confirmar.","Conectada");
   const a=[];if(r[1]&4)a.push("Tapa abierta");if((r[2]&0x60)||(r[1]&0x20))a.push("Sin papel");else if(r[2]&0x0c)a.push("Queda poco papel");const mal=(r[0]&8)||a.includes("Sin papel")||a.includes("Tapa abierta");
   return est(p,mal?"error":a.length?"aviso":"ok",(mal?"Conectada, pero no lista":"Conectada y lista")+(a.length?": "+a.join(", "):""),cambio(a.join(),mal))
  }catch(e){const red=navigator.onLine===false&&["ipp","red","driver"].includes(p.con);return est(p,"sin","Sin conexión. "+(red?"Este equipo no está en ninguna red.":e.message),red?"Sin conexión":"Desconectada")}}
 // La misma impresora no se registra dos veces: se reconoce por su identificador, aunque cambie de dirección.
 const igual=(a,b)=>{const u=a.caps?.uuid,v=b.caps?.uuid;if(a.con!==b.con)return false;if(u&&v)return u===v&&a.caps.modelo===b.caps.modelo;return a.uri||b.uri?a.uri===b.uri:a.host||b.host?a.host===b.host&&(a.puerto||0)===(b.puerto||0):a.id===b.id};
 function agregar(p){const y=lista.find(x=>igual(x,p));if(y){p={...y,...p,id:y.id,nombre:y.propio?y.nombre:p.nombre,propio:y.propio,marca:y.marca||p.marca,modelo:y.modelo||p.modelo};lista=lista.map(x=>x===y?p:x)}else{for(let n=2,b=p.id;lista.some(x=>x.id===p.id);n++)p.id=b+"#"+n;lista.push(p)}if(lista.length===1&&!localStorage.getItem("pv.impdef"))localStorage.setItem("pv.impdef",p.id);guarda();return p}
 // ---------- Identificar un equipo ----------
 const snmp=async(h,L)=>{const r=await Puente.udp({destinos:[h],puerto:161,datos:Descubre.snmpPregunta(L),ms:1500});for(const x of r)try{return Descubre.snmpLee(x.b)}catch(e){}return null};
 const direccion=t=>{const m=/^\s*(?:ipps?:\/\/)?(\d{1,3}(?:\.\d{1,3}){3})(?::(\d+))?(\/\S*)?\s*$/.exec(t);if(!m)throw new Error("Escribe la dirección así: 192.168.1.50");return{host:m[1],puerto:m[2]?+m[2]:0,ruta:m[3]||""}};
 const nombreDe=(c,h)=>c.modelo||c.nombre||h,marcaDe=(m,t)=>m||(/^\w[\w-]+(?=\s)/.exec(t||"")||[""])[0];
 /* Pregunta al equipo qué entiende, sin guardarlo. proto: "" (automático), ipp, ipps, 9100 o driver.
    Contesta {p} si se puede imprimir directo, {termica} si parece de tickets o {driver} si es impresora pero necesita la ventana del sistema. */
 async function probar({host,puerto=0,ruta="",proto="",nombre="",pistas=[]}){const F=[],E=[];const pon=(e,p,r)=>{if(!F.some(x=>x.join()===[e,p,r].join()))F.push([e,p,r])};
  if(proto!=="9100"&&proto!=="driver"){for(const s of pistas)if(s.proto==="ipp"||s.proto==="ipps")pon(s.proto,s.puerto,s.ruta);if(proto)pon(proto,puerto||631,ruta);else if(!pistas.length||puerto){if(puerto!==9100){if(puerto!==443)pon("ipp",puerto||631,ruta);pon("ipps",puerto||631,ruta);if(!puerto)pon("ipps",443,ruta)}}else if(!F.length)pon("ipp",631,ruta)}
  for(let i=0;i<F.length;i++){const[e,pt,r]=F[i],q={};try{const x=await IPP.encontrar(canal(q),host,pt,r,e),c=x.caps,p={id:"ipp:"+x.uri,nombre:nombre||nombreDe(c,host),propio:!!nombre,con:"ipp",clase:"hoja",uri:x.uri,host,caps:c,marca:marcaDe(c.marca,c.modelo),modelo:c.modelo};if(q.huella)p.huella=q.huella;return{p,directo:!!IPP.formato(c,300)}}catch(x){E.push(x);if(/protegida|cerró/.test(x.message)&&e==="ipp"){if(!F.some(z=>z[0]==="ipps"&&z[1]===pt))F.splice(i+1,0,["ipps",pt,r])}}}
  if(proto==="ipp"||proto==="ipps")throw E.at(-1);
  const s=await snmp(host,["equipo","estado"]).catch(()=>null)||await snmp(host,["equipo"]).catch(()=>null),pdl=pistas.some(x=>["9100","lpd","wsd"].includes(x.proto)),ab=await Puente.barrer({host,puertos:[...new Set([puerto,9100,515].filter(Boolean))],ms:1500}).catch(()=>[]),txt=s?.equipo||pistas.find(x=>x.modelo)?.modelo||"",driver={driver:{id:"red:"+host+":driver",nombre:nombre||txt||pistas[0]?.nombre||"Impresora "+host,propio:!!nombre,con:"driver",clase:"hoja",host,puerto:puerto||0,marca:marcaDe("",txt),modelo:txt,caps:null}};
  if(proto==="driver"){if(!s&&!ab.length)throw new Error("No hubo respuesta en "+host+". Revisa que esté encendida y en la misma red.");return driver}
  // A una impresora de hojas nunca se le mandan órdenes de tickets: podría sacar hojas con basura.
  if(proto!=="9100"&&(s?.equipo||pdl))return driver;
  const pt=puerto&&puerto!==631&&puerto!==443?puerto:9100;if(!ab.some(x=>x.puerto===pt)){if(ab.length)return driver;const x=E.find(e=>/contraseña|identidad/.test(e.message));if(x)throw x;throw new Error("No hubo respuesta en "+host+". Revisa que esté encendida, en la misma red y que la dirección sea correcta.")}
  const r=await Puente.tcp(host,pt,Uint8Array.of(16,4,1),true).catch(()=>[]);return{termica:{id:"red:"+host+(pt===9100?"":":"+pt),nombre:nombre||"Térmica "+host,propio:!!nombre,con:"red",clase:"termica",host,puerto:pt,ancho:80},contesta:r.length>0,...driver}}
 async function porIP(texto,puerto,ruta){const d=direccion(texto),r=await probar({host:d.host,puerto:puerto||d.puerto,ruta:ruta||d.ruta});if(r.p){await revisar(r.p);return{p:agregar(r.p)}}return r}
 // ---------- Buscar en la red ----------
 // Junta lo que contestó por cada medio. «avisa» recibe la lista conforme se identifica cada equipo.
 async function buscar(avisa=()=>{},{fondo=false}={}){const H=new Map(),S=Descubre.nuevo(),pon=(h,x,via)=>{if(!h||!/^\d/.test(h))return;const d=H.get(h)||{host:h,nombre:"",modelo:"",red:"",pistas:[],via:[]};if(x.nombre&&!d.nombre)d.nombre=x.nombre;if(x.modelo&&!d.modelo)d.modelo=x.modelo;if(x.red&&!d.red)d.red=x.red.replace(/\.$/,"");if(x.proto&&!d.pistas.some(p=>p.proto===x.proto&&p.puerto===x.puerto&&p.ruta===x.ruta))d.pistas.push({proto:x.proto,puerto:x.puerto,ruta:x.ruta||"",modelo:x.modelo,nombre:x.nombre});if(!d.via.includes(via))d.via.push(via);H.set(h,d)},falla=[];
  const anuncio=x=>{const t=x.txt||{};pon(x.host,{proto:x.proto,puerto:x.puerto,ruta:t.rp?"/"+t.rp.replace(/^\//,""):"",nombre:t.ty||x.nombre,modelo:t.ty||(t.product||"").replace(/^\(|\)$/g,""),red:x.red},"Bonjour")},cuida=async(n,f)=>{try{await f()}catch(e){falla.push(n+": "+e.message)}},id=crypto.randomUUID?.()||"00000000-0000-4000-8000-"+String(Date.now()).padStart(12,"0").slice(-12);
  await Promise.all([cuida("Android",async()=>(await Puente.buscar()).forEach(anuncio)),
   cuida("Bonjour",async()=>{for(const r of await Puente.udp({destinos:["224.0.0.251"],puerto:5353,datos:Descubre.mdnsPregunta(),ms:4500}))try{Descubre.mdnsLee(r.b,S,r.host)}catch(e){}Descubre.mdnsLista(S).forEach(anuncio)}),
   cuida("SNMP",async()=>{for(const r of await Puente.udp({destinos:["difusion"],puerto:161,datos:Descubre.snmpPregunta(["equipo","estado"]),ms:3500}))try{const x=Descubre.snmpLee(r.b);if(x?.equipo)pon(r.host,{nombre:x.equipo,modelo:x.equipo},"SNMP")}catch(e){}}),
   cuida("WSD",async()=>{for(const r of await Puente.udp({destinos:["239.255.255.250"],puerto:3702,datos:Descubre.wsdPregunta(id),ms:3500}))if(Descubre.wsdEs(r.b))pon(r.host,{proto:"wsd",puerto:0},"WSD")}),
   ...(fondo?[cuida("Revisión completa",async()=>{for(const x of await Puente.barrer({puertos:[631,9100,515],ms:600}))pon(x.host,{proto:x.puerto===631?"ipp":x.puerto===9100?"9100":"lpd",puerto:x.puerto},"Puertos")})]:[])]);
  const L=[...H.values()];L.forEach(d=>d.fase="revisando");avisa([...L]);const cola=[...L];await Promise.all([1,2,3,4].map(async()=>{let d;while(d=cola.shift()){try{const solo=d.via.length===1&&d.via[0]==="Puertos",r=await probar({host:d.host,pistas:solo?[]:d.pistas});Object.assign(d,r,{fase:"lista"});const p=r.p||(r.termica&&!r.contesta?r.driver:r.termica||r.driver);d.nombre=r.p?.nombre||d.nombre||p?.nombre;d.modelo||=p?.modelo||"";d.marca=p?.marca||"";d.ya=lista.find(x=>r.p?igual(x,r.p):x.host===d.host)?.id||""}catch(e){d.fase="falla";d.error=e.message}avisa([...L])}}));
  return Object.assign(L,{falla})}
 // Vuelve a conectar. Si cambió de dirección, la busca en la red por su identificador.
 async function reconectar(p,av=()=>{}){let s=await revisar(p);if(s.t!=="sin"||p.con!=="ipp"&&p.con!=="driver"||!Puente.red)return s;av("No contesta en su dirección anterior. La busco en la red…");const L=await buscar(),x=p.con==="ipp"&&p.caps?.uuid&&L.find(d=>d.p?.caps.uuid===p.caps.uuid);
  if(x){Object.assign(p,{uri:x.p.uri,host:x.host,huella:x.p.huella||p.huella});s=await revisar(p);s.txt="Cambió de dirección, ahora es "+x.host+". "+s.txt;guarda()}return s}
 // ---------- Imprimir ----------
 async function imprimir(p,doc,o,av){if(enviando.has(p.id))throw new Error("Ya se está mandando un trabajo a "+p.nombre+". Espera a que termine.");enviando.add(p.id);try{return await manda(p,doc,o,av)}finally{enviando.delete(p.id)}}
 async function manda(p,doc,o,av=()=>{}){
  const girar=!doc.rollo&&doc.w>doc.h,b={...o,girar,titulo:o.titulo||"Documento"};
  if(p.con==="driver"){const r=await manda(ventana(),doc,o,av);return{...r,texto:r.texto+" Busca ahí «"+p.nombre+"»."}}
  if(p.con==="sistema"){av("Preparando el documento…");const d={titulo:b.titulo,w:doc.w,h:doc.h,copias:o.copias,color:!o.gris,duplex:o.duplex,tipo:o.tipo,cal:o.cal,rollo:!!doc.rollo,impresora:p.nombreSistema||"",dialogo:!p.nombreSistema};
   if(Puente.plat==="win32"){d.imagenes=[];for(let i=0;i<doc.pags.length;i++)d.imagenes.push(Salida.b64(await Salida.imagen(await Hoja.dibujar(doc,i,o.dpi,o),"image/jpeg",.95)))}else d.pdf=Salida.b64(await o.pdf());
   const t=await Puente.sistema(d);return{texto:t||"Enviado a la impresora."}}
  if(p.clase==="termica"){if(!doc.rollo)throw new Error("Esta impresora es de tickets. Elige papel Ticket de "+p.ancho+" mm.");av("Enviando a la impresora…");
   await crudo[p.con](p,await Salida.escpos(doc,{...b,puntos:p.ancho===58?384:576}),false);const s=await revisar(p);return{texto:s.t==="ok"?"Impresora: ticket recibido, sin errores.":"Datos enviados. "+s.txt,alerta:s.t==="error"}}
  av("Conectando con la impresora…");const s=await revisar(p);if(s.t==="sin"||s.t==="error")throw new Error(p.nombre+": "+s.txt);const c=p.caps,F=IPP.formato(c,o.dpi);
  // No recibe ningún formato directo: la ventana del sistema usa su controlador. Aún no se le mandó nada, así que no se duplica.
  if(!F){const r=await manda(ventana(),doc,o,av);return{...r,texto:p.nombre+" no acepta PDF ni imágenes directo. "+r.texto}}
  let nota="",dup=o.duplex!=="simplex"&&c.duplex?o.duplex:"simplex",rev=false;const trama=F.f==="pwg"||F.f==="urf",envia=canal(p);
  if(trama&&dup!=="simplex"){if(c.reverso==="flipped"){dup="simplex";nota="Este modelo pide un acomodo especial para dos caras; se imprimió por una. "}else rev=(c.reverso==="rotated"&&dup==="longEdge")||(c.reverso==="manual-tumble"&&dup==="shortEdge")}
  if(IPP.aceptaPapel(c,doc.w,doc.h)===false)nota+="Esta impresora no informa que acepte ese tamaño de hoja: revisa el resultado. ";
  const q={...b,dpi:F.dpi,factor:F.factor,duplex:dup,girarReverso:rev},j={w:doc.w,h:doc.h,copias:o.copias,duplex:dup,tipo:o.tipo,cal:o.cal,gris:o.gris,titulo:b.titulo,bandeja:o.bandeja,intento:o.intento,optim:o.optim};
  av("Preparando "+doc.pags.length+(doc.pags.length>1?" páginas…":" página…"));let r;
  if(F.f==="jpeg"){for(let i=0;i<doc.pags.length;i++)r=await IPP.imprimir(envia,p.uri,c,F.mime,await Salida.imagen(await Hoja.dibujar(doc,i,F.dpi,q)),j)}
  else{const datos=F.f==="pdf"?(girar?await Salida.pdf(doc,q):await o.pdf()):await Salida[F.f](doc,q);av("Enviando a la impresora…");r=await IPP.imprimir(envia,p.uri,c,F.mime,datos,j)}
  nota+=r.nota;if(o.duplex!=="simplex"&&!c.duplex&&!/dos caras/.test(nota))nota+=" No imprime por dos caras sola.";
  if(!r.trabajo)return{texto:"La impresora recibió el documento. "+nota};let t;
  for(let i=0;i<30;i++){try{t=await IPP.trabajo(envia,p.uri,r.trabajo,c)}catch(e){break}if(t.fin)break;av("Trabajo "+r.trabajo+": "+t.texto+(t.avisos.length?" ("+t.avisos.join(", ")+")":"")+"…");await new Promise(z=>setTimeout(z,1500))}
  return{texto:(t?.bien?"La impresora confirmó que terminó.":t?`Trabajo ${r.trabajo}: ${t.texto}.`:"La impresora recibió el documento.")+" "+nota,alerta:!!t?.fin&&!t.bien}}
 async function sistema(){try{sis=(await Puente.sistemaLista()).map(x=>({id:"sis:"+x.name,nombre:x.displayName||x.name,nombreSistema:x.name,con:"sistema",clase:"hoja"}))}catch(e){sis=[]}}
 const ventana=()=>({id:"ventana",nombre:Puente.plat==="web"?"Ventana de impresión del navegador":"Ventana de impresión de "+Puente.nombre,con:"sistema",clase:"hoja"});
 return{NOM,revisar,reconectar,agregar,probar,porIP,direccion,buscar,imprimir,sistema,get lista(){return lista},get instaladas(){return sis},todas:()=>[...lista,...sis,ventana()],ver:id=>[...lista,...sis,ventana()].find(p=>p.id===id),
  quitar(id){lista=lista.filter(p=>p.id!==id);if(localStorage.getItem("pv.impdef")===id)localStorage.removeItem("pv.impdef");guarda()},cambiar(id,x){const p=lista.find(p=>p.id===id);if(p){Object.assign(p,x);guarda()}},
  get def(){return localStorage.getItem("pv.impdef")},set def(id){localStorage.setItem("pv.impdef",id);document.dispatchEvent(new Event("impresoras"))}}
})();
