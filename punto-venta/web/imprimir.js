"use strict";
const Impr=(()=>{
 const PAPEL={carta:["Carta",216,279],oficio:["Oficio mexicano (21.6 × 34 cm)",216,340],oficio33:["Oficio 21.6 × 33 cm",216,330],legal:["Legal (21.6 × 35.6 cm)",216,356],a4:["A4",210,297],media:["Media carta",140,216],foto4x6:["Foto 4 × 6 pulgadas",102,152],foto5x7:["Foto 5 × 7 pulgadas",127,178],t80:["Ticket 80 mm",80,0],t58:["Ticket 58 mm",58,0],e62:["Etiqueta 62 × 29 mm",62,29],otro:["Otra medida…",0,0]};
 const TIPO={normal:"Normal",stationery:"Normal","photographic-glossy":"Fotográfico brillante","photographic-matte":"Fotográfico mate",photographic:"Fotográfico",cardstock:"Opalina o cartulina",labels:"Adhesivo o etiquetas",envelope:"Sobre",transparency:"Acetato","stationery-heavyweight":"Grueso","stationery-lightweight":"Delgado","stationery-inkjet":"Mate para tinta","stationery-recycled":"Reciclado","stationery-bond":"Bond","stationery-letterhead":"Membretado","stationery-colored":"De color"};
 const DOC={ticket:"Ticket de venta",nota:"Nota de encargo o fiado",etiquetas:"Etiquetas de precio",foto:"Fotos (infantil, credencial, hoja completa)",archivo:"Archivo PDF",cartel:"Cartel u oferta",inventario:"Lista de inventario",surtido:"Lista de surtido",corte:"Reporte del día"};
 const FOTO={hoja:["Hoja completa",0,0],inf:["Infantil 2.5 × 3 cm",25,30],cred:["Credencial 3.5 × 4.5 cm",35,45],dip:["Diploma 5 × 7 cm",50,70],f10:["10 × 15 cm",100,150]};
 const E=window.escritorio,A=window.Capacitor?.Plugins?.Impresora,lee=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
 let sis=[],ip=lee("pv.imps",[]),pref=lee("pv.pref",{}),venta="",foto="",pdf=null,trabajo=null,turno=0;
 const opt=(o,s)=>Object.entries(o).map(([v,t])=>`<option value="${esc(v)}" ${v===s?"selected":""}>${esc(Array.isArray(t)?t[0]:t)}</option>`).join("");
 const elegida=()=>{const v=$("iimp").value;return v.startsWith("ip:")?ip.find(x=>x.uri===v.slice(3)):null};
 const fecha=f=>new Date(f).toLocaleString("es-MX",{dateStyle:"short",timeStyle:"short"});
 function tipos(){const p=elegida(),t=$("itip").value,lista=p?.caps?.tipos?.filter(x=>TIPO[x]);
  const o=lista?.length?Object.fromEntries([["normal","Automático"],...lista.map(x=>[x,TIPO[x]])]):Object.fromEntries(["normal","photographic-glossy","photographic-matte","cardstock","labels","envelope"].map(x=>[x,TIPO[x]]));
  $("itip").innerHTML=opt(o,t);
  $("itipl").hidden=!E;$("iimpl").hidden=!E;
  $("inota").textContent=A?"En el celular, al tocar «Imprimir» se abre la ventana de Android: ahí eliges la impresora y, si tu modelo lo permite, el tipo de papel.":!E?"Aquí eliges la impresora y el tipo de papel en la ventana de impresión del navegador.":p?(p.caps.pdf?"Se manda directo a la impresora por WiFi.":"⚠️ Este modelo no recibe PDF directo. Instálala en la computadora y elígela de la lista."):E.plataforma==="win32"&&$("itip").value!=="normal"?"En Windows el tipo de papel se confirma con «Más opciones de la impresora».":""}
 function impresoras(){const v=$("iimp").value||pref[$("idoc").value]?.imp;
  $("iimp").innerHTML=(sis.length?`<optgroup label="Instaladas en esta computadora">${sis.map(x=>`<option value="s:${esc(x.name)}">${esc(x.displayName||x.name)}</option>`).join("")}</optgroup>`:"")+(ip.length?`<optgroup label="Agregadas por WiFi">${ip.map(x=>`<option value="ip:${esc(x.uri)}">${esc(x.nombre)}</option>`).join("")}</optgroup>`:"")||'<option value="">No hay impresoras</option>';
  if(v&&[...$("iimp").options].some(o=>o.value===v))$("iimp").value=v;tipos()}
 function panel(){const lista=ip.map((x,i)=>`<div class="r"><span>${esc(x.nombre)}<br><small>${esc(x.caps.modelo||"")} ${x.caps.color?"· color":"· blanco y negro"}${x.caps.duplex?" · dos caras":""}${x.caps.pdf?"":" · sin PDF directo"}</small></span><button data-iprob="${i}">Revisar</button><button data-iquit="${i}">Quitar</button></div>`).join("");
  $("iwifi").innerHTML=E?`<p><small>La impresora y la computadora deben estar en el mismo WiFi.</small></p><button class="go" id="ibus">🔍 Buscar impresoras</button><div id="ienc"></div><h2>¿No aparece?</h2><label>Escribe su dirección IP (está en el menú de red de la impresora)<input id="iip" placeholder="192.168.1.50" inputmode="decimal"></label><p><button id="iagr">Agregar por IP</button> <small id="iwmsg" role="status"></small></p><h2>Agregadas</h2>${lista||"<small>Ninguna todavía.</small>"}`
   :A?`<ol><li>Toca el botón de abajo.</li><li>Elige el servicio de impresión: el de Android, HP o Brother.</li><li>Tus impresoras WiFi aparecerán solas.</li></ol><button class="go" id="iaj">Abrir ajustes de impresión</button> <small id="iwmsg"></small><p><small>Si no aparece la tuya, instala desde Play Store el complemento de servicio de impresión de HP o de Brother.</small></p>`
   :"<p>Agregar impresoras por WiFi funciona en el programa de computadora. Aquí se usan las que ya tenga este equipo.</p>"}
 const guardar=()=>localStorage.setItem("pv.imps",JSON.stringify(ip));
 async function agregar(q,msg){msg.textContent="Preguntando a la impresora…";const p=await E.consultar(q);if(!p.ok){msg.textContent=p.error;return}
  ip=ip.filter(x=>x.uri!==p.uri);ip.push({uri:p.uri,nombre:p.caps.nombre||p.caps.modelo||q.host,caps:p.caps});guardar();panel();impresoras();$("iimp").value="ip:"+p.uri;tipos();$("iwmsg").textContent="Impresora agregada ✅";vista()}

 function opciones(){const d=$("idoc").value,V=all("v").sort((a,b)=>b.f-a.f),sel=(t,h)=>`<label>${t}<select id="io1">${h}</select></label>`;let h="";
  if(d==="ticket"||d==="nota")h=sel("¿Cuál?",V.filter(v=>d==="ticket"||v.pago==="Fiado").slice(0,100).map(v=>`<option value="${esc(v.id)}" ${v.id===venta?"selected":""}>${esc(fecha(v.f)+" · "+m(v.total)+(v.cliente?" · "+v.cliente:""))}</option>`).join("")||'<option value="">No hay ventas</option>');
  if(d==="etiquetas")h=sel("Producto",'<option value="">Todos</option>'+all("p").sort((a,b)=>a.n.localeCompare(b.n)).map(p=>`<option value="${esc(p.id)}">${esc(p.n)}</option>`).join(""))+'<label>Etiquetas de cada uno<input id="io2" type="number" min="1" max="200" value="1"></label>';
  if(d==="foto")h='<label>Foto o imagen<input id="iof" type="file" accept="image/*"></label>'+sel("Tamaño",opt(FOTO))+'<label>¿Cuántas?<input id="io2" type="number" min="1" max="100" value="1"></label><label>Ajuste<select id="io3"><option value="contain">Que se vea completa</option><option value="cover">Llenar (recorta orillas)</option></select></label>';
  if(d==="archivo")h='<label>Archivo PDF<input id="iof" type="file" accept="application/pdf,.pdf"></label>';
  if(d==="cartel")h='<label>Título<input id="io1" value="¡OFERTA!" maxlength="60"></label><label>Texto<textarea id="io2" rows="3" maxlength="300"></textarea></label><label>Precio<input id="io3" maxlength="20"></label>';
  $("iops").innerHTML=h}
 const val=i=>$(i)?.value??"";
 function cuerpo(d,rollo){const cab=`<div class="c"><b class="g">${esc(negocio())}</b></div>`,tabla=(c,f)=>`<table><thead><tr>${c.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${f.map(x=>`<tr>${x.map(y=>`<td>${esc(y)}</td>`).join("")}</tr>`).join("")||'<tr><td>Sin registros.</td></tr>'}</tbody></table>`;
  if(d==="ticket"||d==="nota"){const v=D[val("io1")];if(!v)return"<p>Elige una venta.</p>";const ab=(v.abonos||[]);
   return cab+`<p>${esc(fecha(v.f))}${v.cliente?"<br>Cliente: "+esc(v.cliente):""}${v.vendedor?"<br>Atendió: "+esc(v.vendedor):""}${v.entrega?"<br>Entrega: "+esc(v.entrega):""}</p><hr>${v.items.map(i=>`<p>${esc(i.q+" × "+i.n)}</p>`).join("")}<hr><p class="t"><span>Total</span><b>${m(v.total)}</b></p>`+(v.pago==="Fiado"?ab.map(a=>`<p class="t"><span>Abono ${esc(new Date(a.f).toLocaleDateString("es-MX"))}</span><span>${m(a.monto)}</span></p>`).join("")+`<p class="t"><span>Resta</span><b>${m(debe(v))}</b></p>`:`<p>Pago: ${esc(v.pago)}</p>`)+(d==="nota"?'<p style="margin-top:14mm;border-top:1px solid #000" class="c">Firma del cliente</p>':'<p class="c">¡Gracias por tu compra!</p>')}
  if(d==="etiquetas"){const P=val("io1")?[{...D[val("io1")]}]:all("p"),n=Math.min(200,Math.max(1,+val("io2")||1)),L=P.filter(p=>p.n).flatMap(p=>Array(n).fill(p)).slice(0,1000);return`<div class="${rollo?"":"ets"}">${L.map(p=>`<div class="et">${esc(p.n)}<b>${m(p.precio)}</b></div>`).join("")}</div>`}
  if(d==="foto"){if(!foto)return"<p>Elige una foto.</p>";const[,w,h]=FOTO[val("io1")],n=Math.min(100,Math.max(1,+val("io2")||1)),fit=val("io3")==="cover"?"cover":"contain";return Array(n).fill(w?`<img src="${foto}" style="width:${w}mm;height:${h}mm;object-fit:${fit};margin:0 2mm 2mm 0;outline:.2mm dashed #aaa">`:`<img class="full" src="${foto}" style="object-fit:${fit}">`).join("")}
  if(d==="cartel")return`<div class="cartel"><h1>${esc(val("io1"))}</h1><p>${esc(val("io2")).replace(/\n/g,"<br>")}</p><b>${esc(val("io3"))}</b></div>`;
  if(d==="inventario")return cab+`<h2>Inventario al ${esc(new Date().toLocaleDateString("es-MX"))}</h2>`+tabla(["Producto","Código","Precio","Quedan"],all("p").filter(p=>!p.serv).sort((a,b)=>a.n.localeCompare(b.n)).map(p=>[p.n,p.c||"",m(p.precio),p.s]));
  if(d==="surtido")return cab+"<h2>Lista de surtido</h2>"+tabla(["Pedir","Producto","Quedan"],all("p").filter(p=>!p.serv&&p.s<=p.min).map(p=>[Math.max(1,p.min*2-p.s),p.n,p.s]));
  if(d==="corte"){const h=new Date().setHours(0,0,0,0),V=all("v").filter(v=>v.f>=h),c=all("c").filter(c=>c.f>=h).at(-1);return cab+`<h2>Reporte del ${esc(new Date().toLocaleDateString("es-MX"))}</h2><p class="t"><span>Ventas</span><b>${V.length}</b></p><p class="t"><span>Total vendido</span><b>${m(V.reduce((a,v)=>a+v.total,0))}</b></p>${["Efectivo","Tarjeta","Transferencia"].map(f=>`<p class="t"><span>Cobrado en ${f.toLowerCase()}</span><b>${m(dinero(h,f))}</b></p>`).join("")}${c?`<p class="t"><span>Diferencia del corte</span><b>${m(c.dif)}</b></p>`:""}`}
  return""}
 function medidas(){const k=$("ipap").value;let[,w,h]=PAPEL[k];if(k==="otro"){w=Math.min(330,Math.max(25,+$("ian").value||100));h=Math.min(500,Math.max(25,+$("ial").value||150))}
  if(h&&$("iori").value&&k!=="e62")[w,h]=[Math.max(w,h),Math.min(w,h)];return{w,h}}
 function pagina(w,h,rollo,d){const mg=d==="foto"?5:rollo?3:w<110?2:12;return`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src data:;style-src 'unsafe-inline'"><title>${esc(DOC[d])}</title><style>
@page{size:${w}mm ${h||200}mm;margin:${mg}mm}*{box-sizing:border-box}html,body{margin:0;background:#fff;color:#000}body{font:${rollo?"3.4mm":"4mm"}/1.35 Arial,Helvetica,sans-serif;overflow-wrap:anywhere}
@media screen{body{padding:${mg}mm;width:${w}mm}}p{margin:1mm 0}hr{border:0;border-top:.3mm dashed #000}.c{text-align:center}.g{font-size:1.5em}.t{display:flex;justify-content:space-between;gap:3mm}h2{font-size:1.4em;margin:3mm 0}
table{width:100%;border-collapse:collapse}th,td{text-align:left;border-bottom:.2mm solid #999;padding:1.5mm}tr{break-inside:avoid}.ets{display:grid;grid-template-columns:repeat(${Math.max(1,Math.floor((w-2*mg)/60))},1fr);gap:2mm}
.et{border:.2mm dashed #888;padding:2mm;text-align:center;break-inside:avoid;min-height:${h&&h<40?h-2*mg-1:24}mm}.et b{display:block;font-size:2em}.full{display:block;width:${w-2*mg}mm;height:${(h||w*1.4)-2*mg-1}mm;break-after:page}.full:last-child{break-after:auto}
.cartel{text-align:center;display:flex;flex-direction:column;justify-content:center;min-height:${(h||100)-2*mg-1}mm}.cartel h1{font-size:${w*.13}mm;line-height:1.05;margin:0 0 5mm}.cartel p{font-size:${w*.06}mm}.cartel b{font-size:${w*.2}mm;line-height:1.1}
${$("icol").value?"":"body{filter:grayscale(1)}"}</style></head><body>${cuerpo(d,rollo)}</body></html>`}
 async function vista(){const t=++turno,d=$("idoc").value,V=$("visor");trabajo=null;$("ibtn").disabled=true;$("imed").hidden=$("ipap").value!=="otro";$("ipdf").hidden=$("idlg").hidden=!E;
  let{w,h}=medidas();V.innerHTML="";
  if(d==="archivo"){if(!pdf){V.textContent="Elige un archivo PDF.";return}
   trabajo={pdf:pdf.b64,w,h};$("ibtn").disabled=false;
   if(A||E){V.textContent="📄 "+pdf.nombre+(E?". Toca «Ver en PDF» para revisarlo.":". Lo verás completo al tocar «Imprimir».")}else{const f=document.createElement("iframe");f.className="pdf";f.src=pdf.url;V.append(f)}return}
  const rollo=!h,caja=document.createElement("div"),f=document.createElement("iframe");caja.className="hoja";f.setAttribute("sandbox","allow-same-origin allow-modals");f.title="Vista previa";caja.append(f);V.append(caja);
  const k=96/25.4,cargar=x=>new Promise(r=>{f.onload=r;f.srcdoc=x});let html=pagina(w,h,rollo,d);f.style.width=w*k+"px";f.style.height="10px";await cargar(html);if(t!==turno)return;
  const alto=f.contentDocument.documentElement.scrollHeight/k;if(rollo){h=Math.max(A?w+1:40,Math.ceil(alto)+4);html=pagina(w,h,true,d);await cargar(html);if(t!==turno)return}
  const ver=Math.max(h,alto),esc_=Math.min(1.4,(V.clientWidth-28)/(w*k)||1);f.style.height=ver*k+"px";f.style.transform=`scale(${esc_})`;caja.style.width=w*k*esc_+"px";caja.style.height=ver*k*esc_+"px";
  if(!rollo&&d!=="foto"&&alto>h+1)caja.style.backgroundImage="none";
  trabajo={html,w,h};$("ibtn").disabled=(d==="foto"&&!foto)||((d==="ticket"||d==="nota")&&!D[val("io1")])}
 async function mandar(dialogo){if(!trabajo)return;const d=$("idoc").value,M=$("imsg2"),o={...trabajo,titulo:DOC[d],copias:Math.min(99,Math.max(1,Math.floor(+$("icop").value)||1)),color:!!$("icol").value,duplex:$("idup").value,tipo:$("itip").value,dialogo,rollo:PAPEL[$("ipap").value][2]===0&&$("ipap").value!=="otro"};
  pref[d]={imp:$("iimp").value,pap:$("ipap").value,tip:$("itip").value,col:$("icol").value,ori:$("iori").value,dup:$("idup").value};localStorage.setItem("pv.pref",JSON.stringify(pref));
  M.textContent="Enviando a la impresora…";$("ibtn").disabled=true;
  try{let r={ok:true};
   if(E){const p=elegida();if(p&&!dialogo){if(!p.caps.pdf)throw new Error("Este modelo no recibe PDF directo. Instálala en la computadora y elígela de la lista.");r=await E.imprimirIP({...o,uri:p.uri})}
    else{if(!p&&!$("iimp").value)throw new Error("Primero agrega o instala una impresora.");r=await E.imprimir({...o,impresora:p?"":$("iimp").value.slice(2)})}}
   else if(A)await A.imprimir(o);
   else if(o.pdf){const f=$("visor").querySelector("iframe");f.contentWindow.focus();f.contentWindow.print()}
   else{const f=$("visor").querySelector("iframe");f.contentWindow.focus();f.contentWindow.print()}
   M.textContent=r.ok?(A||!E?"Listo. Sigue los pasos de la ventana de impresión.":r.nota||"Enviado a la impresora ✅"):"⚠️ "+r.error}
  catch(e){M.textContent="⚠️ "+e.message}finally{$("ibtn").disabled=!trabajo}}
 function preferir(){const p=pref[$("idoc").value],d=$("idoc").value;$("ipap").value=p?.pap||({ticket:"t80",nota:"carta",etiquetas:"carta",foto:"carta"}[d]||"carta");if(p){[["icol",p.col],["iori",p.ori],["idup",p.dup]].forEach(([i,v])=>$(i).value=v);if([...$("iimp").options].some(o=>o.value===p.imp))$("iimp").value=p.imp}tipos();if(p&&[...$("itip").options].some(o=>o.value===p.tip))$("itip").value=p.tip}
 const permitidos=()=>{const u=D[ver||yo?.id];return Object.fromEntries(Object.entries(DOC).filter(([k])=>!u||(k!=="corte"&&k!=="nota"||puede(u,"fin"))&&(k!=="inventario"&&k!=="surtido"||puede(u,"inv"))))};
 async function abrir(d){$("idoc").innerHTML=opt(permitidos(),d||$("idoc").value);if(E){try{sis=await E.listar()}catch(e){sis=[]}}impresoras();panel();opciones();preferir();vista()}
 return{ticket(id){venta=id;document.querySelector('#nav [data-t="impr"]').click();abrir("ticket")},
  iniciar(){$("ipap").innerHTML=opt(PAPEL,"carta");
   document.querySelector('#nav [data-t="impr"]').addEventListener("click",()=>abrir());
   document.addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;
    if(b.dataset.tk)Impr.ticket(b.dataset.tk);
    if(b.id==="iaj"){try{await A.ajustes()}catch(x){$("iwmsg").textContent="Abre Ajustes del celular y busca «Impresión»."}}
    if(b.id==="ibus"){b.disabled=true;$("ienc").textContent="Buscando durante unos segundos…";const l=await E.buscar().catch(()=>[]);b.disabled=false;
     $("ienc").innerHTML=l.map(x=>`<div class="r"><span>${esc(x.nombre)}<br><small>${esc(x.host)}</small></span><button data-ihost="${esc(x.host)}" data-ipuerto="${+x.puerto}" data-iruta="${esc(x.ruta)}">Agregar</button></div>`).join("")||"<p><small>No encontré ninguna. Revisa que esté encendida y en el mismo WiFi, o agrégala por IP.</small></p>"}
    if(b.dataset.ihost){b.disabled=true;await agregar({host:b.dataset.ihost,puerto:+b.dataset.ipuerto,ruta:b.dataset.iruta},$("iwmsg"));b.disabled=false}
    if(b.id==="iagr")agregar({host:$("iip").value.trim()},$("iwmsg"));
    if(b.dataset.iquit){ip.splice(+b.dataset.iquit,1);guardar();panel();impresoras()}
    if(b.dataset.iprob){const x=ip[+b.dataset.iprob],u=new URL(x.uri.replace(/^ipp/,"http"));agregar({host:u.hostname,puerto:+u.port||631,ruta:u.pathname},$("iwmsg"))}});
   $("idoc").onchange=()=>{opciones();preferir();vista()};$("iimp").onchange=()=>{tipos();vista()};$("itip").onchange=tipos;
   ["ipap","icol","iori","ian","ial"].forEach(i=>$(i).onchange=vista);
   $("iops").addEventListener("change",async e=>{if(e.target.id==="iof"){const f=e.target.files[0];if(!f)return;const url=await new Promise((r,n)=>{const l=new FileReader();l.onload=()=>r(l.result);l.onerror=n;l.readAsDataURL(f)});
     if($("idoc").value==="foto"){if(!/^data:image\/(png|jpe?g|webp|gif|bmp);base64,/.test(url)){$("imsg2").textContent="Esa imagen no se puede abrir. Usa JPG o PNG.";return}foto=url}
     else{if(!/^data:application\/pdf;/.test(url)){$("imsg2").textContent="El archivo debe ser PDF.";return}if(pdf)URL.revokeObjectURL(pdf.url);pdf={nombre:f.name,b64:url.split(",")[1],url:URL.createObjectURL(f)}}}vista()});
   $("ibtn").onclick=()=>mandar(false);$("idlg").onclick=()=>mandar(true);$("ipdf").onclick=async()=>{if(trabajo){const r=await E.verPDF(trabajo);if(!r.ok)$("imsg2").textContent="⚠️ "+r.error}}}}
})();
