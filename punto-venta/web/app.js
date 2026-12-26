"use strict";
/* Núcleo del punto de venta: datos, venta, inventario, cuentas y acceso. Las pantallas nuevas están en modulos.js. */
const $=i=>document.getElementById(i),m=n=>(n<0?"-$":"$")+Math.abs(n).toFixed(2),esc=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
let modo=null,pausa=false,refBaja=null,VD={},D={},dl=null,listo=false,local=false,cart={},edit=null,arm=null;
// Lista por tipo, guardada en memoria hasta que algo cambie (evita recorrer todo en cada dibujo).
let TC={};
const all=t=>(TC[t]??=Object.entries(D).filter(([,d])=>d.t===t).map(([id,d])=>({...d,id}))).slice();
const uid=t=>t+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const num=i=>Math.max(0,parseFloat($(i)?.value)||0);
// Un cambio suelto se guarda de inmediato; dentro de enLote, todo se guarda junto o no se guarda nada.
let sucios=new Set();
const falloGuardar=e=>{console.error(e);$("rechazo").textContent="⚠️ No se pudo guardar en este equipo. Descarga tu respaldo y libera espacio."};
async function put(id,d){TC={};
 try{if(modo==="nube"){const x=Nube.cambio(id,d,refBaja);TC={};render();await x;return}
  if(d)D[id]=d;else delete D[id];sucios.add(id);render();if(!pausa)await guardarLocal()}catch(e){falloGuardar(e)}}
async function guardarLocal(){const ids=[...sucios];sucios.clear();if(ids.length)await Local.escribir(ids.map(id=>[id,D[id]]))}
async function enLote(f){pausa=true;if(modo==="nube")Nube.lote(true);try{await f()}finally{pausa=false;try{if(modo==="nube")await Nube.lote(false);else await guardarLocal()}catch(e){falloGuardar(e)}render()}}
// Bitácora: quién hizo qué. No se edita ni se borra.
const anotar=(acc,txt,mas={})=>put(uid("b"),{t:"b",f:Date.now(),u:yo?yo.n:"",acc,txt,...mas});
// Historial de costo y precio de cada producto. Solo se agrega.
const historia=(pid,a,b,mot)=>{const x={ca:+a?.costo||0,cn:+b.costo||0,pa:+a?.precio||0,pn:+b.precio||0};if(x.ca!==x.cn||x.pa!==x.pn)put(uid("h"),{t:"h",f:Date.now(),pid,...x,mot,u:yo?yo.n:""})};
const row=(txt,der,btn="")=>`<div class="r"><span>${txt}</span><span>${der}</span>${btn}</div>`;
const del=id=>`<button data-del="${id}">${arm===id?"¿Seguro?":"Borrar"}</button>`;
const pr=(id,q)=>D[id].may&&D[id].mq&&q>=D[id].mq?D[id].may:D[id].precio;
const subtotal=()=>Object.entries(cart).reduce((a,[id,q])=>a+(D[id]?linea(id,q):0),0);
const cobrado=(v,forma)=>v.pago===forma?v.total:v.pago==="Mixto"?(v.pagos||[]).reduce((a,x)=>a+(x.pago===forma?x.monto:0),0):0;
const dinero=(desde,forma,hasta=Infinity)=>all("v").reduce((a,v)=>a+(v.f>=desde&&v.f<hasta?cobrado(v,forma):0)+(v.abonos||[]).reduce((s,x)=>s+(x.pago===forma&&x.f>=desde&&x.f<hasta?x.monto:0),0),0);
const debe=v=>Math.round((v.total-(v.abonos||[]).reduce((a,x)=>a+x.monto,0))*100)/100;
function extras(){const meta=D.meta?D.meta.v:0,hoy=all("v").filter(v=>v.f>=new Date().setHours(0,0,0,0)).reduce((a,v)=>a+v.total,0);
 $("mtxt").textContent="Hoy llevas "+m(hoy)+(meta?(hoy>=meta?" · ¡Meta cumplida!":" · faltan "+m(meta-hoy)):"");$("mbar").value=meta?Math.min(1,hoy/meta):0;
 if(document.activeElement!==$("meta"))$("meta").value=meta||"";
 const F=all("v").filter(v=>v.pago==="Fiado"&&debe(v)>0),sel=$("asel").value;
 $("deu").innerHTML=F.map(v=>row(`${esc(v.cliente)}<br><small>${new Date(v.f).toLocaleDateString("es-MX")}</small>`,m(debe(v)))).join("")||"<small>Nadie te debe.</small>";
 $("asel").innerHTML=F.map(v=>`<option value="${v.id}">${esc(v.cliente)} (${m(debe(v))})</option>`).join("");if(F.some(v=>v.id===sel))$("asel").value=sel;
 $("gab").disabled=!listo||!F.length;$("gimp").disabled=!listo;$("meta").disabled=!listo;
}
const total=()=>Math.max(0,Math.round((subtotal()*(1-Math.min(100,num("desc"))/100)-premio())*100)/100);
const etiqueta=n=>{let h=0;for(const c of n)h=(h*31+c.charCodeAt(0))%6;return h};
const mini=p=>p.img?`<img class="mini" src="${esc(p.img)}" alt="">`:`<span class="mini t${etiqueta(p.cat||p.n)}" aria-hidden="true">${esc(p.n.trim()[0]||"?").toUpperCase()}</span>`;
const buscaP=(p,q)=>(p.n+" "+(p.c||"")+" "+(p.sku||"")).toLowerCase().includes(q);
function calcVD(){VD={};for(const v of all("v"))for(const x of v.items)VD[x.id]=(VD[x.id]||0)+x.q}
function pintaVender(){calcVD();
 const P=all("p").sort(porN),q=$("buscar").value.toLowerCase().replace(/^\d+\s*\*\s*/,"").trim();
 $("res").innerHTML=P.filter(p=>buscaP(p,q)&&(!cat||p.cat===cat)).sort((a,b)=>vendidos(b.id)-vendidos(a.id)).slice(0,60).map(p=>`<button data-add="${p.id}" ${cabe(p.id)?"":"disabled"}>${mini(p)}<span class="pn">${esc(p.n)}</span><b>${m(p.precio)}</b><small>${p.serv?"Servicio":"Quedan "+p.s}${promo(p)?" · "+(p.pro==="3x2"?"3x2":"2ª al 50%"):""}</small></button>`).join("")||`<p class="vacio">${P.length?"No hay coincidencias. Prueba con otro nombre o código.":"Todavía no hay productos. Agrégalos en «Productos»."}</p>`;
 const C=Object.entries(cart).filter(([id])=>D[id]),piezas=C.reduce((a,[,n])=>a+n,0);$("ncar").textContent=piezas||"";
 $("carrito").innerHTML=C.map(([id,n])=>`<div class="r">${D[id].t==="p"?mini(D[id]):""}<span>${esc(D[id].n)}<br><small>${m(linea(id,n)/n)} c/u</small></span><span class="cant"><button data-menos="${id}" aria-label="Quitar uno">−</button><input data-cant="${id}" type="number" min="0" value="${n}" aria-label="Cantidad de ${esc(D[id].n)}"><button data-add="${id}" ${cabe(id)?"":"disabled"} aria-label="Agregar uno">+</button></span><b>${m(linea(id,n))}</b></div>`).join("")||'<p class="vacio">Toca un producto para agregarlo.</p>';
 const t=total(),r=num("recibe"),s=subtotal(),mx=$("pago").value==="Mixto";$("total").textContent=m(t);$("subt").innerHTML=s>t+.004?`Subtotal ${m(s)} · Descuento −${m(s-t)}`:"";$("mixto").hidden=!mx;const ef=$("pago").value==="Efectivo";$("recibe").parentNode.hidden=!ef;$("vender").querySelector(".bill").hidden=!ef;
 if(mx){const f=Math.round((t-num("mx1")-num("mx2")-num("mx3"))*100)/100;$("cambio").textContent=f>0?"Faltan "+m(f):f<0?"Sobran "+m(-f)+". Ajusta los montos.":"Los pagos cuadran ✓"}
 else $("cambio").textContent=$("pago").value==="Efectivo"&&r?(r>=t?"Cambio: "+m(r-t):"Faltan "+m(t-r)):"";
 $("cobrar").disabled=!listo||!C.length;$("cobrar").textContent="Cobrar "+m(t);guardaCarrito()}
function pintaProductos(){const q=$("bprod").value.toLowerCase().trim(),f=$("fprod").value,P=all("p").sort(porN).filter(p=>buscaP(p,q)&&(!f||(f==="bajo"?!p.serv&&p.s<=p.min:f==="agot"?!p.serv&&p.s<=0:p.cat===f.slice(2))));$("gprod").disabled=!listo;
 const c=[...new Set(all("p").map(p=>p.cat).filter(Boolean))].sort();$("fprod").innerHTML=[["","Todos"],["bajo","Por acabarse"],["agot","Agotados"],...c.map(x=>["c:"+x,x])].map(([v,t])=>`<option value="${esc(v)}" ${v===f?"selected":""}>${esc(t)}</option>`).join("");$("lcat").innerHTML=c.map(x=>`<option value="${esc(x)}">`).join("");
 $("nprod").textContent=P.length+" producto"+(P.length===1?"":"s");
 $("lprod").innerHTML=P.slice(0,300).map(p=>`<div class="r">${mini(p)}<span>${esc(p.n)}<br><small>${[p.c,p.sku&&"SKU "+p.sku,p.cat].filter(Boolean).map(esc).join(" · ")||"Sin código"}</small></span><span class="der"><b>${m(p.precio)}</b><br><small>ganas ${m(p.precio-(p.costo||0))}</small></span><span class="chip ${p.serv?"":p.s<=0?"mal":p.s<=p.min?"avi":"bien"}">${p.serv?"Servicio":p.s+" pzas"}</span><span class="acc"><button data-ed="${p.id}">Editar</button>${p.serv?"":`<button data-aj="${p.id}">Ajustar</button>`}<button data-kar="${p.id}">Movimientos</button><button data-vari="${p.id}">Variante</button><button data-ci="etiquetas" data-cid="${p.id}" aria-label="Imprimir etiqueta de ${esc(p.n)}">Etiqueta</button>${del(p.id)}</span></div>`).join("")||'<p class="vacio">No hay productos con ese filtro.</p>'}
function pintaGastos(){$("ggas").disabled=!listo;$("lgas").innerHTML=all("g").sort((a,b)=>b.f-a.f).slice(0,200).map(g=>row(`${esc(g.n)}<br><small>${esc(g.tipo)} · ${new Date(g.f).toLocaleDateString("es-MX")}${g.prov?" · "+esc(g.prov):""}${g.caja?" · de la caja":""}</small>`,m(g.monto),del(g.id))).join("")||'<p class="vacio">Sin gastos anotados.</p>'}
const porN=(a,b)=>a.n.localeCompare(b.n);
// Solo se dibuja la pantalla que está abierta.
let sec="vender";
const PINTA={inicio:()=>pintaInicio(),vender(){pintaVender();cajas();extras();mas();clientes();resumen();ofertas();puntosUI()},inv(){pintaProductos();cajas();extras();mas()},gas(){compras();pintaGastos();pintaCompras()},
 prec:()=>pintaPrec(),clie:()=>pintaClientes(),fin(){finanzas(all("p"));cajas();extras();mas();clientes();resumen();pintaCaja()},rep:()=>pintaReportes(),impr:()=>pintaImpr(),cajas:()=>pintaConfig()};
function render(){if(pausa)return;TC={};for(const i in LIB)D[i]??=LIB[i];marca();acceso();if(yo&&D[yo.id]){avisos();PINTA[sec]?.();if(ver&&sec==="vender")$("cobrar").disabled=$("genc").disabled=true}}
function periodo(){const n=+$("per").value;if(!n)return 0;const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-n+1);return+d}
function finanzas(P){
 const ini=periodo(),V=all("v").filter(v=>v.f>=ini).sort((a,b)=>b.f-a.f),G=all("g").filter(g=>g.f>=ini);
 const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0),ven=sum(V,v=>v.total),cos=sum(V,v=>v.costo),merc=g=>g.tipo==="Compra de mercancía";
 const gas=sum(G.filter(g=>!merc(g)),g=>g.monto),com=sum(G.filter(merc),g=>g.monto),net=ven-cos-gas;
 const deben=all("v").filter(v=>v.pago==="Fiado").reduce((a,v)=>a+debe(v),0),abierto=$("bal").querySelector("details")?.open;
 $("bal").innerHTML="<div class=\"tarjetas\">"+[["🛒 Vendiste",ven],[net<0?"📉 Perdiste":"💰 Ganaste",Math.abs(net)],["⏳ Te deben",deben]].map(([t,x])=>`<div>${t}<b>${m(x)}</b></div>`).join("")+`</div><details ${abierto?"open":""}><summary class="sec">Ver todas las cuentas</summary>`+
 row("Ventas ("+V.length+")",m(ven))+row("Costo de lo vendido",m(cos))+row("Ganancia bruta",m(ven-cos))+row("Gastos",m(gas))+row("Margen neto",ven?(net/ven*100).toFixed(1)+"%":"—")+row("Ticket promedio",m(V.length?ven/V.length:0))+
 ["Efectivo","Tarjeta","Transferencia"].map(f=>row("Cobrado en "+f.toLowerCase(),m(dinero(ini,f)))).join("")+
 row("Compras de mercancía",m(com))+row("Flujo de dinero (cobrado − gastos − compras)",m(["Efectivo","Tarjeta","Transferencia"].reduce((a,f)=>a+dinero(ini,f),0)-gas-com))+row("Inventario actual, a costo",m(sum(P,p=>p.serv?0:(p.costo||0)*Math.max(0,p.s))));
 const c={};V.forEach(v=>v.items.forEach(i=>c[i.n]=(c[i.n]||0)+i.q));
 const top=Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,5),low=P.filter(p=>!p.serv&&p.s<=p.min),quietos=P.filter(p=>p.s>0&&!c[p.n]&&!V.some(v=>v.items.some(i=>i.partes?.some(x=>x.id===p.id)))).slice(0,5);
 $("tips").innerHTML="<h2>Para vender más</h2>"+row("Más vendidos",top.map(([n,q])=>esc(n)+" ("+q+")").join(", ")||"Sin ventas")+row("Surte pronto",low.map(p=>esc(p.n)).join(", ")||"Todo bien")+row("Sin venta: ponlos a la vista o en paquete",quietos.map(p=>esc(p.n)).join(", ")||"Ninguno");
 $("hist").innerHTML=(V.filter(v=>!$("bven").value||JSON.stringify([v.cliente,v.peds,v.vendedor,v.items.map(i=>i.n),v.total]).toLowerCase().includes($("bven").value.toLowerCase())).slice(0,100).map(v=>row(`${v.items.map(i=>i.q+" "+esc(i.n)).join(", ")}<br><small>${new Date(v.f).toLocaleString("es-MX")} · ${esc(v.pago)}${v.vendedor?" · "+esc(v.vendedor):""}${v.peds?" · Pedido "+esc(v.peds.join(", ")):""}</small>`,m(v.total),`<button data-ci="${v.entrega!==undefined?"nota":"ticket"}" data-cid="${v.id}" aria-label="Imprimir o enviar">🖨️</button>`+del(v.id))).join("")||"<p class=\"vacio\">Sin ventas en este periodo.</p>")}
function hay(p){return p.serv?Infinity:p.s}
const partes=id=>D[id].t==="k"?D[id].items:D[id].t==="z"?[]:[{id,q:1}];
// Conceptos sueltos del ticket (trabajos de impresión). Viven con el carrito, no en el catálogo. tr es el trabajo al que pertenecen.
let LIB={};
function agregarLibre(L,tr=""){for(const i in LIB)if(tr&&LIB[i].tr===tr&&cart[i]){delete cart[i]}const ids=L.map(c=>{const id=uid("z");LIB[id]=D[id]={t:"z",n:String(c.n).slice(0,120),precio:+c.precio||0,costo:+c.costo||0,serv:true,s:0,min:0,tr};cart[id]=Math.max(1,Math.floor(c.q)||1);return id});guardaCarrito();render();return ids}
function limpiaLibres(todo){const u=new Set([...Object.keys(cart),...esperas.flatMap(e=>Object.keys(e.t))]);for(const i in LIB)if(todo||!u.has(i)){delete LIB[i];if(D[i]?.t==="z")delete D[i]}}
const usado=pid=>Object.entries(cart).reduce((a,[id,q])=>a+(D[id]?partes(id).filter(c=>c.id===pid).reduce((s,c)=>s+c.q*q,0):0),0);
const cabe=id=>!!D[id]&&partes(id).every(c=>D[c.id]&&hay(D[c.id])>=usado(c.id)+c.q);
function agregar(id){if(cabe(id))cart[id]=(cart[id]||0)+1;render()}
function mover(items,signo){const c={};items.forEach(i=>(i.partes||[{id:i.id,q:1}]).forEach(x=>c[x.id]=(c[x.id]||0)+x.q*i.q));
 Object.entries(c).forEach(([id,q])=>{if(D[id]&&!D[id].serv)put(id,{...D[id],s:D[id].s+signo*q})})}
// Turno de caja: empieza con la apertura y termina con el corte.
const turno=()=>{const a=all("a").sort((x,y)=>y.f-x.f)[0],c=all("c").reduce((x,y)=>Math.max(x,y.f),0);return a&&a.f>c?a:null};
const desdeCorte=()=>turno()?.f??Math.max(new Date().setHours(0,0,0,0),...all("c").map(c=>c.f));
function cuentaCaja(){const T=turno(),d=desdeCorte(),J=all("j").filter(x=>x.f>=d),s=(a,k)=>a.filter(k).reduce((x,y)=>x+y.monto,0),r={desde:d,fondo:T?T.fondo:num("cf"),ef:dinero(d,"Efectivo"),ent:s(J,x=>x.tipo==="entrada"),sal:s(J,x=>x.tipo==="salida"),gas:s(all("g"),g=>g.caja&&g.f>=d)};r.esp=Math.round((r.fondo+r.ef+r.ent-r.sal-r.gas)*100)/100;return r}
const esperado=()=>cuentaCaja().esp;
function cajas(){const K=all("k");
 $("paq").innerHTML=K.map(k=>row(esc(k.n),m(k.precio),`<button data-add="${k.id}" ${cabe(k.id)?"":"disabled"}>Agregar</button>`)).join("")||"<small>Arma un ticket y guárdalo abajo como paquete.</small>";
 $("lpaq").innerHTML=K.map(k=>row(`${esc(k.n)}<br><small>${k.items.map(c=>c.q+" "+esc(D[c.id]?D[c.id].n:"(producto borrado)")).join(", ")}</small>`,m(k.precio),del(k.id))).join("")||"<small>Sin paquetes.</small>";
 $("cesp").textContent="Debe haber en caja: "+m(esperado())+($("cc").value?" · Diferencia: "+m(num("cc")-esperado()):"");
 $("gcorte").disabled=$("gpaq").disabled=!listo;
 $("lcor").innerHTML=all("c").sort((a,b)=>b.f-a.f).slice(0,10).map(c=>row(new Date(c.f).toLocaleString("es-MX"),(c.dif<0?"Faltó ":c.dif>0?"Sobró ":"Cuadró ")+m(Math.abs(c.dif)),`<button data-verc="${c.id}">Detalle</button>`+del(c.id))).join("")}
document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;const d=b.dataset;
 if(d.t)ir(d.t)
 if(d.cat!==undefined){cat=d.cat;render()}
 if(d.ver!==undefined){ver=d.ver||null;ir("vender")}
 if(d.canje){canje=!canje;render()}
 if(d.add)agregar(d.add);
 if(d.bill){$("recibe").value=d.bill;render()}
 if(d.ent)put(d.ent,{...D[d.ent],entregado:true});
 if(d.menos){if(!--cart[d.menos])delete cart[d.menos];render()}
 if(d.ed){const p=D[d.ed];limpiar();edit=d.ed;$("dprod").open=true;$("ptit").textContent="Editar producto";[["pn",p.n],["pc",p.c],["pco",p.costo],["pp",p.precio],["ps",p.s],["pm",p.min],["pt",p.serv?"1":""],["pmay",p.may||""],["pmq",p.mq||""],["pcat",p.cat||""],["psug",p.sug||""],["pro",p.pro||""],["pini",p.pini||""],["pfin",p.pfin||""],["pg",""],["psku",p.sku||""]].forEach(([i,v])=>$(i).value=v);$("ptit").scrollIntoView()}
 if(d.del){const id=d.del,x=D[id];if(arm!==id){arm=id;render();return}arm=null;
  enLote(()=>{const q={v:"Canceló venta",p:"Borró producto",g:"Borró gasto",c:"Borró corte",k:"Borró paquete",u:"Quitó usuario",l:"Borró cliente",r:"Borró proveedor",o:"Borró orden",j:"Borró movimiento de caja"}[x.t];if(q)anotar(q,x.t==="v"?m(x.total)+": "+x.items.map(i=>i.q+" "+i.n).join(", ")+(x.cliente?" · "+x.cliente:"")+" · del "+new Date(x.f).toLocaleString("es-MX"):[x.n||x.concepto||"",x.monto?m(x.monto):""].join(" "));refBaja=id;if(x.t==="v"&&x.items)mover(x.items,1);if(x.pid)mover([{id:x.pid,q:x.q}],-1);refBaja=null;
  delete cart[id];return put(id,null)})}});
function limpiar(){edit=null;pmenor=false;pimg=null;pfid=null;pdup="";$("pimgf").value="";$("pmsg").textContent="";$("ptit").textContent="Nuevo producto";["pn","pc","pco","pp","ps","pmay","pmq","pcat","pg","psug","pro","pini","pfin","psku"].forEach(i=>$(i).value="");$("pm").value=3;$("pt").value=""}
$("limpiar").onclick=limpiar;
$("gprod").onclick=()=>{const n=$("pn").value.trim(),c=$("pc").value.trim(),sku=$("psku").value.trim(),falla=t=>{$("pmsg").textContent="⚠️ "+t};if(!n||!num("pp"))return falla("Falta nombre o precio de venta.");
 const otro=all("p").find(p=>p.id!==edit&&((c&&p.c===c)||(sku&&p.sku===sku)));if(otro)return falla(`Ese código ya lo usa «${otro.n}».`);const pare=!edit&&pdup!==n&&Precios.indice(all("p").map(p=>({id:p.id,n:p.n}))).repetidos({n})[0];if(pare&&pare.p>=.9){pdup=n;return falla(`Se parece a «${pare.x.n}», que ya tienes. Si es otro producto, toca Guardar otra vez.`)}
 if(num("pp")<num("pco")&&!pmenor){pmenor=true;return falla("Lo venderías más barato de lo que te cuesta. Toca Guardar otra vez para confirmar.")}pmenor=false;
 const a=edit?D[edit]:null,d={...(a||{}),t:"p",n,c,sku,costo:num("pco"),precio:num("pp"),s:$("pt").value?0:Math.floor(num("ps")),min:num("pm"),serv:!!$("pt").value,may:num("pmay"),mq:num("pmq"),cat:$("pcat").value.trim(),sug:$("psug").value.trim(),pro:$("pro").value,pini:$("pini").value,pfin:$("pfin").value,img:pimg??a?.img??""},id=edit||uid("p"),fid=pfid;
 // Solo un administrador cambia precios de productos que ya existen; los demás dejan una propuesta.
 let prop=0;if(a&&D[yo.id].rol!=="admin"&&(d.precio!==a.precio||(d.may||0)!==(a.may||0))){prop=d.precio!==a.precio?d.precio:-1;d.precio=a.precio;d.may=a.may}
 enLote(()=>{put(id,d);historia(id,a,d,a?"Edición del producto":"Alta");if(prop>0)put(uid("x"),{t:"x",pid:id,precio:prop,antes:a.precio,costo:d.costo,mot:"Edición del producto",f:Date.now(),u:yo.n,est:"pend"});if(fid&&D[fid])put(fid,{...D[fid],pid:id});if(d.s!==(a?.s||0))anotar(a?"Ajuste de inventario":"Existencia inicial",`${n}: ${a?.s||0} → ${d.s}`,{pid:id,q:d.s-(a?.s||0),mot:a?"Edición del producto":"Alta"});if(a&&(a.precio!==d.precio||a.costo!==d.costo))anotar("Cambio de precio",`${n}: ${m(a.precio)} → ${m(d.precio)}`,{pid:id})});limpiar();$("pmsg").textContent=prop>0?"✅ Guardado. El precio nuevo espera la aprobación de un administrador.":prop?"✅ Guardado. El precio de mayoreo solo lo cambia un administrador.":"✅ Guardado: "+n;$("dprod").open=false};
let pmenor=false,pimg=null,pfid=null,pdup="";
async function achicar(f){const b=await createImageBitmap(f),c=document.createElement("canvas");c.width=c.height=160;const k=Math.min(160/b.width,160/b.height),x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,160,160);x.drawImage(b,(160-b.width*k)/2,(160-b.height*k)/2,b.width*k,b.height*k);return c.toDataURL("image/jpeg",.8)}
$("pimgf").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{pimg=await achicar(f);$("pmsg").textContent="Foto lista. Toca Guardar."}catch(x){$("pmsg").textContent="⚠️ No pude abrir esa foto."}};
$("ggas").onclick=()=>{const n=$("gc").value.trim(),monto=num("gm");if(!n||!monto)return;put(uid("g"),{t:"g",n,monto,tipo:$("gt").value,f:Date.now(),caja:$("gcaja").checked,u:yo?yo.n:""});$("gc").value=$("gm").value=""};
// Pedidos de PORTAL que van en este ticket: folio → sus conceptos. La venta los guarda en «peds» y así cada pedido se cobra una sola vez.
let ped={};const pedVivos=()=>Object.keys(ped).filter(f=>ped[f].some(i=>cart[i])),ventaDe=f=>all("v").find(v=>v.peds?.includes(f));
// Cada ticket nace con su número: aunque la app se cierre al cobrar, la misma venta no se registra dos veces.
let vid=uid("v"),cobrando=false;
$("cobrar").onclick=async()=>{if(cobrando||ver)return;
 const items=Object.entries(cart).filter(([id])=>D[id]&&partes(id).every(c=>D[c.id])).map(([id,q])=>({id,q,n:D[id].n,p:Math.round(linea(id,q)*100)/100,partes:partes(id),costo:D[id].t==="z"?D[id].costo:partes(id).reduce((a,c)=>a+(D[c.id].costo||0)*c.q,0),...(D[id].tr?{tr:D[id].tr}:{})}));if(!items.length)return;
 const pago=$("pago").value,avisa=(t,el)=>{$("ticket").textContent="⚠️ "+t;el?.focus()},v={t:"v",f:Date.now(),items,sub:Math.round(subtotal()*100)/100,total:total(),costo:items.reduce((a,i)=>a+i.costo*i.q,0),pago,cliente:$("cli").value.trim(),abonos:[],vendedor:yo?yo.n:"",canje:premio()?50:0};const ficha_=deCliente(v.cliente);if(ficha_?.id)v.cid=ficha_.id;const peds=pedVivos(),ya=peds.find(ventaDe);if(ya)return avisa(`El pedido ${ya} ya se cobró. Quita sus conceptos del ticket.`);if(peds.length)v.peds=peds;
 if(pago==="Fiado"&&!v.cliente){$("cli").closest("details").open=true;return avisa("Escribe el nombre del cliente.",$("cli"))}
 if(pago==="Efectivo"&&$("recibe").value&&num("recibe")<v.total)return avisa("El efectivo no alcanza. Faltan "+m(v.total-num("recibe"))+".",$("recibe"));
 if(pago==="Mixto"){v.pagos=[["Efectivo","mx1"],["Tarjeta","mx2"],["Transferencia","mx3"]].map(([p,i])=>({pago:p,monto:num(i)})).filter(x=>x.monto);if(Math.abs(v.pagos.reduce((a,x)=>a+x.monto,0)-v.total)>.004)return avisa("Los pagos no suman el total.",$("mx1"))}
 const id=vid;if(D[id]){nuevoTicket();return render()}cobrando=true;$("cobrar").disabled=true;const cam=pago==="Efectivo"&&num("recibe")?num("recibe")-v.total:0;
 // La venta va primero y las salidas dependen de ella: si el servidor no la acepta, tampoco baja la existencia.
 try{await enLote(()=>{const x=put(id,v);refBaja=id;try{mover(items,-1)}finally{refBaja=null}nuevoTicket();return x})}finally{cobrando=false}const tr=[...new Set(items.map(i=>i.tr).filter(Boolean))];if(tr.length)document.dispatchEvent(new CustomEvent("trabajovendido",{detail:{tr,venta:id}}));
 $("ticket").innerHTML=`<b class="hecho">✅ Venta guardada: ${m(v.total)}${cam?" · Cambio "+m(cam):""}${peds.length?" · Pedido "+esc(peds.join(", ")):""}</b><span class="acc"><button data-ci="ticket" data-cid="${id}">🖨️ Imprimir ticket</button><button data-ci="ticket" data-cid="${id}" data-ciw>💬 Ticket por WhatsApp</button></span>`;if(matchMedia("(min-width:900px)").matches)$("buscar").focus()};
function nuevoTicket(){cart={};ped={};vid=uid("v");$("desc").value=0;["recibe","cli","mx1","mx2","mx3"].forEach(i=>$(i).value="");$("pago").value="Efectivo";canje=false}
// El ticket en curso y los que están en espera sobreviven a un cierre inesperado.
const llaveCar=()=>"pv.carrito."+(modo==="nube"?JSON.parse(localStorage.getItem("pv.neg")||'""')+".":"")+(yo?.id||"");
function guardaCarrito(){if(!yo||ver)return;limpiaLibres();try{localStorage.setItem(llaveCar(),JSON.stringify({libres:LIB,cart,ped,vid,esperas,cli:$("cli").value,desc:$("desc").value}))}catch(e){}}
function recuperaCarrito(){esperas=[];nuevoTicket();limpiaLibres(true);try{const c=JSON.parse(localStorage.getItem(llaveCar()));if(c){esperas=c.esperas||[];for(const[i,d]of Object.entries(c.libres||{}))if(/^z\w+$/.test(i)&&d?.t==="z")LIB[i]=D[i]=d;if(!D[c.vid]){cart=Object.fromEntries(Object.entries(c.cart||{}).filter(([i])=>D[i]));vid=c.vid||vid;ped=c.ped||{};$("cli").value=c.cli||"";$("desc").value=c.desc||0;if(Object.keys(cart).length)$("ticket").textContent="Recuperé el ticket que tenías sin cobrar."}}}catch(e){}pintaEsperas()}
$("cc").oninput=cajas;
$("gcorte").onclick=()=>{if(!$("cc").value){$("cesp").textContent="Escribe cuánto efectivo contaste.";return}
 const k=cuentaCaja(),cont=num("cc"),dif=Math.round((cont-k.esp)*100)/100;$("cc").value="";enLote(()=>{put(uid("c"),{t:"c",f:Date.now(),dif,...k,contado:cont,u:yo?yo.n:""});return anotar("Corte de caja",(dif?dif<0?"Faltó "+m(-dif):"Sobró "+m(dif):"Cuadró")+". Contado "+m(cont))})};
$("gpaq").onclick=()=>{const n=$("kn").value.trim(),precio=num("kp"),c={};
 Object.entries(cart).filter(([id])=>D[id]).forEach(([id,q])=>partes(id).forEach(x=>c[x.id]=(c[x.id]||0)+x.q*q));
 const items=Object.entries(c).map(([id,q])=>({id,q}));
 if(!n||!precio||!items.length){$("kmsg").textContent="Agrega productos al ticket y pon nombre y precio.";return}
 nuevoTicket();$("kn").value=$("kp").value="";$("kmsg").textContent="Paquete guardado.";put(uid("k"),{t:"k",n,precio,items})};
$("meta").onchange=()=>put("meta",{t:"m",v:num("meta")});
$("gab").onclick=()=>{const id=$("asel").value,v=D[id];if(!v)return;const monto=Math.min(num("am"),debe(v));if(!monto)return;$("am").value="";put(id,{...v,abonos:[...(v.abonos||[]),{f:Date.now(),monto,pago:$("af").value}]})};
$("gimp").onclick=async()=>{let k=0,mal=0;const lineas=$("imp").value.split("\n").filter(l=>l.trim());
 await enLote(async()=>{for(const l of lineas){const [n,co,p,s,c,cat]=l.split(/\t|;/).map(x=>x.trim()),val=x=>Math.max(0,parseFloat(String(x||"").replace(/[$, ]/g,""))||0);
  if(!n||!val(p)){mal++;continue}
  const ya=all("p").find(x=>x.n.toLowerCase()===n.toLowerCase()),{id,...ant}=ya||{};
  k++;const pid=id||uid("p"),pre=ya&&D[yo.id].rol!=="admin"?ya.precio:val(p);historia(pid,ya,{costo:val(co),precio:pre},"Carga desde Excel");await put(pid,{min:3,...ant,t:"p",n,c:c||ant.c||"",costo:val(co),precio:pre,s:Math.floor(val(s)),cat:cat||ant.cat||""})}});
 $("imsg").textContent=k+" cargados"+(mal?", "+mal+" líneas sin nombre o precio":"");if(!mal)$("imp").value=""};
function compras(){const s=$("xp").value,P=all("p").filter(p=>!p.serv).sort((a,b)=>a.n.localeCompare(b.n));
 $("xp").innerHTML=P.map(p=>`<option value="${p.id}">${esc(p.n)}</option>`).join("");if(P.some(p=>p.id===s))$("xp").value=s;
 $("gcom").disabled=!listo||!P.length;$("rest").disabled=!listo}
// Entra mercancía: sube existencias, promedia el costo y anota el gasto. Devuelve los cambios dentro del lote actual.
function recibir(id,q,monto,prov,mas={}){const p=D[id],antes=Math.max(0,p.s);const nv={...p,s:p.s+q,costo:Math.round((antes*(p.costo||0)+monto)/(antes+q)*100)/100};put(id,nv);historia(id,p,nv,"Compra"+(prov?" a "+prov:""));return put(uid("g"),{t:"g",n:q+" "+p.n,prov,monto,tipo:"Compra de mercancía",f:Date.now(),pid:id,q,u:yo?yo.n:"",...mas})}
$("gcom").onclick=()=>{const id=$("xp").value,p=D[id],q=Math.floor(num("xq")),monto=num("xt");if(!p||!q||!monto){$("xmsg").textContent="Elige producto y escribe piezas y total.";return}
 enLote(()=>recibir(id,q,monto,$("xn").value.trim(),{caja:$("xcaja").checked}));$("xq").value=$("xt").value="";$("xmsg").textContent="✅ Compra registrada."};
$("resp").onclick=async()=>{try{await dl.save({filename:"respaldo-"+MARCA.archivo+"-"+new Date().toISOString().slice(0,10)+".json",data:JSON.stringify(Object.fromEntries(Object.entries(D).filter(([,d])=>d.t!=="z"&&(modo!=="nube"||d.t!=="u"))))});localStorage.setItem("pv.respaldo",Date.now());$("rmsg").textContent="✅ Respaldo descargado.";render()}catch(e){}};
$("rest").onchange=async e=>{const archivo=e.target.files[0];if(!archivo)return;
 try{const datos=Object.entries(JSON.parse(await archivo.text())).filter(([id,d])=>/^\w+$/.test(id)&&d&&/^[pvgkmcnlabjrofqihxw]$/.test(d.t)).map(x=>[x,"flv".indexOf(x[1].t)]).sort((a,b)=>(a[1]<0?2.5:a[1])-(b[1]<0?2.5:b[1])||(+a[0][1].f||0)-(+b[0][1].f||0)).map(x=>x[0]);
  const limpio=(k,v)=>["costo","precio","s","min","may","mq","monto","total","dif","f","v","q","fondo","contado","esp","psug","pmin","pmay","pa","pn","ca","cn"].includes(k)?Number(v)||0:v;
  await enLote(async()=>{for(const [id,d] of datos)await put(id,JSON.parse(JSON.stringify(d),limpio))});
  await anotar("Respaldo","Recuperó "+datos.length+" registros");$("rmsg").textContent="Se recuperaron "+datos.length+" registros."}
 catch(x){$("rmsg").textContent="Ese archivo no es un respaldo válido."}e.target.value=""};
function mas(){
 const E=all("v").filter(v=>v.entrega!==undefined&&!v.entregado).sort((a,b)=>a.entrega.localeCompare(b.entrega));
 $("lenc").innerHTML=E.map(v=>row(`${esc(v.cliente)}: ${esc(v.items[0].n)}<br><small>Entrega ${esc(v.entrega||"sin fecha")} · resta ${m(debe(v))}</small>`,"",`<button data-ci="nota" data-cid="${v.id}" aria-label="Imprimir o enviar nota">🖨️</button><button data-ent="${v.id}">Entregado</button>`)).join("")||"<small>Sin encargos pendientes.</small>";
 $("genc").disabled=!listo;
 const L=all("p").filter(p=>!p.serv&&p.s<=p.min).map(p=>Math.max(1,p.min*2-p.s)+" x "+p.n);
 $("surt").innerHTML=L.length?L.map(x=>row(esc(x),"")).join("")+`<p><a style="color:var(--blue)" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent("Pedido:\n"+L.join("\n"))}">Enviar pedido por WhatsApp</a></p>`:"<small>No falta nada por ahora.</small>";
 const h=new Date(),mes=k=>{const a=+new Date(h.getFullYear(),h.getMonth()-k,1),b=+new Date(h.getFullYear(),h.getMonth()-k+1,1),en=x=>x.f>=a&&x.f<b,V=all("v").filter(en);
  const ven=V.reduce((s,v)=>s+v.total,0);return[ven,ven-V.reduce((s,v)=>s+v.costo,0)-all("g").filter(g=>en(g)&&g.tipo!=="Compra de mercancía").reduce((s,g)=>s+g.monto,0)]};
 const A=mes(0),B=mes(1),max=Math.max(1,A[0],B[0]);
 $("comp").innerHTML="<h2>Este mes contra el anterior</h2>"+[["Este mes",A],["Mes anterior",B]].map(([t,x])=>row(t+"<br><small>Ganancia neta "+m(x[1])+"</small>",m(x[0]))+`<progress max="${max}" value="${x[0]}" style="width:100%"></progress>`).join("")}
$("genc").onclick=()=>{const cliente=$("ec").value.trim(),n=$("ed").value.trim(),total=num("ep");if(!cliente||!n||!total){$("emsg").textContent="Escribe cliente, trabajo y precio.";return}
 const costo=num("eco"),ant=Math.min(num("ea"),total),f=Date.now();
 put(uid("v"),{t:"v",f,cliente,...(deCliente(cliente)?.id?{cid:deCliente(cliente).id}:{}),total,costo,pago:"Fiado",entrega:$("ef").value,items:[{id:"enc",q:1,n,costo}],abonos:ant?[{f,monto:ant,pago:"Efectivo"}]:[]});
 ["ec","ed","ep","eco","ea","ef"].forEach(i=>$(i).value="");$("emsg").textContent="Encargo guardado."};
const vendidos=id=>VD[id]||0;
function clientes(){const L=[...dirClientes().values()].map(c=>({n:c.n,veces:c.V.length,total:c.total})).sort((a,b)=>b.total-a.total),q=$("cli").value.trim(),d=q&&deCliente(q),yo=d&&{veces:d.V.length};
 $("lcli").innerHTML=L.map(c=>`<option value="${esc(c.n)}"></option>`).join("");
 $("cinfo").textContent=yo?"Lleva "+yo.veces+" compras"+(yo.veces>=5?". ¡Cliente frecuente! Puedes darle descuento.":""):"";
 $("frec").innerHTML="<h2>Mejores clientes</h2>"+(L.filter(c=>c.veces).slice(0,5).map(c=>row(`${esc(c.n)}<br><small>${c.veces} compras</small>`,m(c.total),`<button data-ci="cliente" data-cid="${esc(c.n)}" aria-label="Estado de cuenta">📄</button>`)).join("")||"<small>Anota el nombre del cliente al cobrar para verlo aquí.</small>")}
$("cli").oninput=()=>{canje=false;render()};
let cat="";
function resumen(){const C=[...new Set(all("p").map(p=>p.cat).filter(Boolean))].sort();if(cat&&!C.includes(cat))cat="";
 $("cats").innerHTML=C.length?["",...C].map(c=>`<button data-cat="${esc(c)}" class="${c===cat?"go":""}">${esc(c||"Todo")}</button>`).join(" "):"";
 const h=new Date().setHours(0,0,0,0),V=all("v").filter(v=>v.f>=h),ven=V.reduce((a,v)=>a+v.total,0),gan=ven-V.reduce((a,v)=>a+v.costo,0);
 const txt=`Resumen de hoy\nVentas: ${V.length} por ${m(ven)}\nGanancia bruta: ${m(gan)}\nEfectivo recibido: ${m(dinero(h,"Efectivo"))}`;
 $("wres").innerHTML=`<h2>Resumen del día</h2><a style="color:var(--blue)" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Enviar resumen por WhatsApp</a>`}
$("pg").oninput=()=>{if(num("pco")&&$("pg").value)$("pp").value=(num("pco")*(1+num("pg")/100)).toFixed(2)};
let yo=null,ver=null,recuperar=false;
const FUN=[["desc","Dar descuentos"],["fiado","Vender fiado"],["enc","Encargos"],["paq","Vender paquetes"],["clie","Clientes"],["inv","Productos, inventario y precios"],["gas","Compras y gastos"],["fin","Finanzas y corte de caja"],["impr","Imprimir"]];
const puede=(u,k)=>u.rol==="admin"||(u.perm?.[k]??!["inv","gas","fin"].includes(k));
const TIT={inicio:"Panel principal",vender:"Punto de venta",inv:"Productos e inventario",prec:MARCA.price,gas:"Compras y gastos",clie:"Clientes",fin:"Finanzas y caja",impr:"Centro de Impresión PRO",portal:"PORTAL",rep:"Reportes",cajas:"Configuración"};
function ir(t,sub){if(sec==="impr"&&t!=="impr")Pro.salir();sec=t;document.querySelectorAll("main section,#nav [data-t]").forEach(x=>x.classList.remove("on"));document.querySelectorAll(`#nav [data-t="${t}"]`).forEach(b=>{b.classList.add("on")});document.querySelectorAll("#nav [data-t]").forEach(b=>b.classList.contains("on")?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));$(t).classList.add("on");$("ptitulo").textContent=TIT[t];document.body.classList.remove("masnav");if(sub)subir(t,sub);scrollTo(0,0);render();if(t==="portal")Portal.abre()}
function subir(g,s){const S=$(g);S.querySelectorAll("[data-sub]").forEach(b=>{const on=b.dataset.sub===s;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on);if(on){const p=b.parentNode;p.scrollLeft=b.offsetLeft-p.offsetLeft-(p.clientWidth-b.offsetWidth)/2}});S.querySelectorAll("[data-panel]").forEach(p=>p.hidden=p.dataset.panel!==s)}
document.addEventListener("click",e=>{const b=e.target.closest("[data-sub]");if(b){subir(b.closest("section").id,b.dataset.sub);render()}const i=e.target.closest("[data-ir]");if(i)ir(...i.dataset.ir.split(":"))});
function aplicar(){const U=all("u"),real=D[yo.id].rol==="admin";if(ver&&(!D[ver]||!real))ver=null;
 const u=D[ver||yo.id],admin=u.rol==="admin";
 $("quien").innerHTML=ver?`Vista de ${esc(u.n)} (no se puede cobrar) <button data-ver="">Salir de la vista</button>`:esc(u.n)+(admin?" (administrador)":" (cajero)");
 $("nenc").hidden=!puede(u,"enc");$("nusu").hidden=!admin;document.querySelectorAll("#nav [data-t]").forEach(b=>{const t=b.dataset.t;b.hidden=t==="cajas"||t==="portal"?!admin:t==="rep"?!puede(u,"fin"):t==="prec"?!puede(u,"inv"):!["vender","inicio"].includes(t)&&!puede(u,t)});
 const k=$("kn").closest(".f");[k,k.previousElementSibling,$("gpaq").parentNode,$("meta").parentNode,$("rest").closest(".box")].forEach(x=>x.hidden=!admin);
 $("desc").parentNode.hidden=!puede(u,"desc");if(!puede(u,"desc"))$("desc").value=0;
 $("pago").options[3].hidden=$("pago").options[3].disabled=!puede(u,"fiado");if(!puede(u,"fiado")&&$("pago").value==="Fiado")$("pago").value="Efectivo";
 $("genc").closest(".box").hidden=!puede(u,"enc");$("paq").closest(".box").hidden=!puede(u,"paq");
 if(document.querySelector(`#nav [data-t="${sec}"]`).hidden)return ir("vender");
 if(!real||sec!=="cajas")return;
 $("lusr").innerHTML=U.map(x=>row(`${esc(x.n)} <small>${esc(x.rol)}</small>`,"",x.id===yo.id?"":del(x.id))).join("");
 const h=new Date().setHours(0,0,0,0);
 $("lcajas").innerHTML=U.map(x=>{const V=all("v").filter(v=>v.vendedor===x.n).sort((a,b)=>b.f-a.f),H=V.filter(v=>v.f>=h);
  return`<div class="box"><h2>${esc(x.n)} <small>${esc(x.rol)}</small></h2>`+row("Ventas de hoy ("+H.length+")",m(H.reduce((a,v)=>a+v.total,0)))+row("De ellas en efectivo",m(H.filter(v=>v.pago==="Efectivo").reduce((a,v)=>a+v.total,0)))+
  V.slice(0,5).map(v=>row(`<small>${new Date(v.f).toLocaleString("es-MX")} · ${v.items.map(i=>i.q+" "+esc(i.n)).join(", ")}</small>`,m(v.total))).join("")+
  (x.rol==="admin"?"<p><small>Tiene todas las funciones.</small></p>":"<p>"+FUN.map(([f,t])=>`<label style="display:block"><input type="checkbox" data-perm="${x.id}|${f}" ${puede(x,f)?"checked":""}> ${t}</label>`).join("")+`</p><button data-ver="${x.id}">Ver su pantalla</button> ${del(x.id)}`)+"</div>"}).join("")}
document.addEventListener("change",e=>{const d=e.target.dataset.perm;if(!d)return;const [id,f]=d.split("|"),x=D[id];if(x)enLote(()=>{put(id,{...x,perm:{...x.perm,[f]:e.target.checked}});return anotar("Permisos",(e.target.checked?"Dio":"Quitó")+" «"+FUN.find(z=>z[0]===f)[1]+"» a "+x.n)})});
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join(""),bytes=t=>new TextEncoder().encode(t);
// PBKDF2 con 150 000 vueltas. «viejo» solo sirve para reconocer contraseñas creadas antes y actualizarlas.
const cifrar=async(t,sal)=>"2$"+hex(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:bytes(sal),iterations:150000},await crypto.subtle.importKey("raw",bytes(t),"PBKDF2",false,["deriveBits"]),256));
const viejo=async(t,sal)=>hex(await crypto.subtle.digest("SHA-256",bytes(sal+t)));
const coincide=async(t,u,k="clave")=>!!u?.[k]&&u[k]===await(u[k].startsWith("2$")?cifrar:viejo)(t,u.sal);
// Después de 5 intentos fallidos hay que esperar, cada vez más.
const freno={ver(){const f=JSON.parse(localStorage.getItem("pv.fallos")||'{"n":0,"h":0}');return f.h>Date.now()?Math.ceil((f.h-Date.now())/1000):0},falla(){const f=JSON.parse(localStorage.getItem("pv.fallos")||'{"n":0,"h":0}');f.n++;if(f.n>=5)f.h=Date.now()+Math.min(900,30*2**(f.n-5))*1000;localStorage.setItem("pv.fallos",JSON.stringify(f))},bien(){localStorage.removeItem("pv.fallos")}};
const usuario=n=>all("u").find(u=>u.n.toLowerCase()===n.trim().toLowerCase());
function acceso(){if(modo!=="local"){$("login").hidden=true;document.querySelector("main").hidden=!yo;if(yo&&D[yo.id])aplicar();return}
 const U=all("u"),nuevo=!U.some(u=>u.rol==="admin");
 if(yo&&!D[yo.id])yo=null;
 $("login").hidden=!!yo;document.querySelector("main").hidden=!yo;
 if(yo){aplicar();return}
 $("lform").hidden=!listo;$("lnuevo").hidden=!listo||nuevo||recuperar;
 $("ltit").textContent=!listo?"Cargando…":nuevo?"Crea tu administrador":recuperar?"Nueva contraseña de administrador":"Inicia sesión";
 $("lbtn").textContent=nuevo?"Crear administrador":recuperar?"Cambiar contraseña":"Entrar";
 $("lrl").hidden=!nuevo&&!recuperar;$("lolv").hidden=nuevo;$("lolv").textContent=recuperar?"Volver":"Olvidé mi contraseña"}
function entrar(id){yo={id,n:D[id].n};ver=null;recuperar=false;["lu","lp","lr"].forEach(i=>$(i).value="");$("lmsg").textContent="";recuperaCarrito();ir(D[id].rol==="admin"?"inicio":"vender")}
$("lbtn").onclick=async()=>{const n=$("lu").value.trim(),p=$("lp").value,r=$("lr").value.trim().toLowerCase(),u=usuario(n),falla=t=>$("lmsg").textContent=t;if(!listo)return;if(freno.ver())return falla("Demasiados intentos. Espera "+freno.ver()+" segundos.");
 if(!all("u").some(x=>x.rol==="admin")){if(!n||p.length<4||!r)return falla("Escribe nombre, contraseña de 4 o más caracteres y palabra de recuperación.");
  const id=uid("u"),sal=uid("s");await put(id,{t:"u",n,rol:"admin",sal,clave:await cifrar(p,sal),rec:await cifrar(r,sal)});return entrar(id)}
 if(recuperar){if(!u||u.rol!=="admin"||p.length<4||!await coincide(r,u,"rec")){freno.falla();return falla("Revisa usuario, palabra de recuperación y que la contraseña tenga 4 o más caracteres.")}
  const {id,...d}=u;await put(id,{...d,clave:await cifrar(p,u.sal),rec:await cifrar(r,u.sal)});freno.bien();return entrar(id)}
 if(!await coincide(p,u)){freno.falla();return falla("Usuario o contraseña incorrectos.")}freno.bien();if(!u.clave.startsWith("2$")){const{id,...d}=u;await put(id,{...d,clave:await cifrar(p,u.sal)})}entrar(u.id)};
$("lp").onkeydown=e=>{if(e.key==="Enter")$("lbtn").click()};
$("lolv").onclick=()=>{recuperar=!recuperar;$("lmsg").textContent="";acceso()};
$("salir").onclick=()=>{if(modo==="nube")return salirNube();guardaCarrito();yo=null;ver=null;cart={};$("ticket").textContent="";render()};
$("gusr").onclick=async()=>{if(modo==="nube")return crearEnNube();const n=$("un").value.trim(),p=$("uc").value,rol=$("ur").value,u=usuario(n);
 if(!n||p.length<4){$("umsg").textContent="Escribe nombre y contraseña de 4 o más caracteres.";return}
 if(u&&u.id===yo.id&&rol!=="admin"){$("umsg").textContent="No puedes quitarte el permiso de administrador.";return}
 const sal=u?u.sal:uid("s"),{id,...ant}=u||{};await put(id||uid("u"),{...ant,t:"u",n,rol,sal,clave:await cifrar(p,sal)});
 await anotar("Usuarios","Guardó a "+n+" ("+rol+")");$("un").value=$("uc").value="";$("umsg").textContent="Usuario guardado."};
function ofertas(){const ids=Object.keys(cart).filter(id=>D[id]),en=new Set(ids.flatMap(id=>partes(id).map(x=>x.id)));
 const fijas=[...en].flatMap(id=>(D[id]?.sug||"").split(",").map(n=>all("p").find(p=>p.n.toLowerCase()===n.trim().toLowerCase())?.id));
 const C={};if(ids.length)all("v").slice(-3000).forEach(v=>{const x=v.items.map(i=>i.id);if(x.some(i=>en.has(i)))x.forEach(i=>C[i]=(C[i]||0)+1)});
 const S=[...new Set([...fijas,...Object.keys(C).sort((a,b)=>C[b]-C[a])])].filter(id=>id&&D[id]?.t==="p"&&!en.has(id)&&cabe(id)).slice(0,3);
 $("sug").innerHTML=S.length?"<p><b>¿Se lleva también?</b><br>"+S.map(id=>`<button data-add="${id}">+ ${esc(D[id].n)} ${m(D[id].precio)}</button>`).join(" ")+"</p>":"";
 const txt="Cotización de "+negocio()+"\n"+ids.map(id=>cart[id]+" x "+D[id].n+": "+m(linea(id,cart[id]))).join("\n")+"\nTotal: "+m(total())+"\nVálida por 7 días.";
 $("coti").innerHTML=ids.length?`<a style="color:var(--blue)" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Enviar cotización como texto</a> <button data-ci="cotizacion">🖨️ Cotización en PDF</button>`:""}
let canje=false;
function promo(p){const h=new Date(),hoy=new Date(h-h.getTimezoneOffset()*60000).toISOString().slice(0,10);return !!p.pro&&(!p.pini||hoy>=p.pini)&&(!p.pfin||hoy<=p.pfin)}
function linea(id,q){const u=pr(id,q);let n=q;if(u===D[id].precio&&promo(D[id]))n=D[id].pro==="3x2"?q-Math.floor(q/3):q-Math.floor(q/2)*.5;return u*n}
function puntos(){return puntosDe($("cli").value)}
function premio(){return canje&&puntos()>=50&&subtotal()>=25?25:0}
function puntosUI(){const n=puntos();$("pts").innerHTML=$("cli").value.trim()?`Puntos: ${n}`+(n>=50?` <button data-canje="1">${canje?"Quitar canje":"Canjear 50 puntos por $25"}</button>`+(canje&&!premio()?" <small>La compra debe ser de $25 o más.</small>":""):""):""}
const extra=document.createElement("details");extra.innerHTML='<summary class="sec">Más opciones (no son obligatorias)</summary><div class="f"></div>';
$("pn").closest(".f").after(extra);["psku","pg","pm","pt","pmay","pmq","pro","pini","pfin","psug","pimgf"].forEach(i=>extra.lastChild.append($(i).parentNode));
const negocio=()=>D.neg?.nom||"Mi papelería";
let logoNuevo="";
function marca(){document.querySelectorAll(".nneg").forEach(x=>x.textContent=negocio());$("nom").textContent=negocio();$("lneg").textContent=negocio();const l=D.neg?.logo||"";$("logo").hidden=!l;if(l.startsWith("data:image/"))$("logo").src=l;if(document.activeElement!==$("nneg"))$("nneg").value=D.neg?.nom||"";$("gneg").disabled=!listo}
$("nlogo").onchange=async e=>{try{const i=await createImageBitmap(e.target.files[0]),k=Math.min(1,200/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=i.width*k;c.height=i.height*k;c.getContext("2d").drawImage(i,0,0,c.width,c.height);logoNuevo=c.toDataURL("image/png");$("nmsg").textContent="Imagen lista, toca Guardar."}catch(x){$("nmsg").textContent="No pude abrir esa imagen."}};
$("gneg").onclick=()=>{put("neg",{...D.neg,t:"n",nom:$("nneg").value.trim(),logo:logoNuevo||D.neg?.logo||""});$("nmsg").textContent="Guardado."};
$("buscar").oninput=render;$("desc").oninput=$("recibe").oninput=$("pago").onchange=$("per").onchange=$("mx1").oninput=$("mx2").oninput=$("mx3").oninput=$("bprod").oninput=$("fprod").onchange=$("bven").oninput=render;
function poner(id,n){delete cart[id];for(let i=0;i<Math.min(n,5000)&&cabe(id);i++)cart[id]=(cart[id]||0)+1;render()}
document.addEventListener("change",e=>{const id=e.target.dataset.cant;if(id)poner(id,Math.floor(+e.target.value)||0)});
document.addEventListener("keydown",e=>{if(e.key==="F2"&&!$("cobrar").disabled){e.preventDefault();$("cobrar").click()}});
$("vaciar").onclick=()=>{nuevoTicket();$("ticket").textContent="";render()};
let esperas=[];const pintaEsperas=()=>$("lespera").innerHTML=esperas.map((e,i)=>`<button data-esp="${i}">▶️ ${esc(e.c||"Ticket "+(i+1))} (${Object.values(e.t).reduce((a,b)=>a+b,0)})</button>`).join(" ");
$("espera").onclick=()=>{if(!Object.keys(cart).length)return;esperas.push({t:cart,ped,c:$("cli").value.trim(),f:Date.now()});nuevoTicket();pintaEsperas();render()};
document.addEventListener("click",e=>{const b=e.target.closest("[data-esp]");if(!b)return;const[x]=esperas.splice(+b.dataset.esp,1);if(Object.keys(cart).length)esperas.push({t:cart,ped,c:$("cli").value.trim()});cart=x.t;ped=x.ped||{};$("cli").value=x.c;pintaEsperas();render()});
$("buscar").onkeydown=e=>{if(e.key!=="Enter")return;const x=e.target.value.trim().match(/^(?:(\d+)\s*\*\s*)?(.*)$/),txt=x[2];if(!txt)return;
 const p=all("p").find(p=>(p.c&&p.c===txt)||(p.sku&&p.sku===txt));let id=p&&p.id;
 if(!id){render();id=$("res").querySelector("[data-add]:not(:disabled)")?.dataset.add}
 if(id){e.target.value="";poner(id,(cart[id]||0)+(+x[1]||1))}};
$("csv").onclick=async()=>{const q=s=>'"'+String(s).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"';
 const f=[["Fecha","Movimiento","Detalle","Monto","Costo"]].concat(all("v").map(v=>[new Date(v.f).toLocaleDateString("es-MX"),"Venta",v.items.map(i=>i.q+" "+i.n).join("; "),v.total,v.costo]),all("g").map(g=>[new Date(g.f).toLocaleDateString("es-MX"),g.tipo,g.n,g.monto,""]));
 try{await dl.save({filename:"cuentas-papeleria.csv",data:"\ufeff"+f.map(r=>r.map(q).join(",")).join("\n")})}catch(e){}};
function preparar(txt){listo=true;$("lbtn").disabled=false;$("estado").textContent=txt;render()}
const nativo=window.Capacitor?.Plugins?.Impresora;
dl={save:async({filename,data})=>{if(nativo)return nativo.guardar({nombre:filename,b64:Salida.b64(new TextEncoder().encode(data))});const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data]));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}};
$("csv").hidden=$("resp").hidden=false;
// Datos de «solo este equipo»: base del navegador (IndexedDB), sin el límite de unos 5 MB que tenía antes.
const Local=(()=>{let db;const abrir=()=>new Promise((ok,no)=>{if(db)return ok(db);const r=indexedDB.open("palomina-local",1);r.onupgradeneeded=()=>r.result.createObjectStore("reg",{keyPath:"id"});r.onsuccess=()=>ok(db=r.result);r.onerror=()=>no(r.error)});
 return{async todo(){await abrir();return new Promise((ok,no)=>{const r=db.transaction("reg").objectStore("reg").getAll();r.onsuccess=()=>ok(Object.fromEntries(r.result.map(x=>[x.id,x.d])));r.onerror=()=>no(r.error)})},
  async escribir(l){await abrir();return new Promise((ok,no)=>{const t=db.transaction("reg","readwrite",{durability:"strict"}),s=t.objectStore("reg");for(const[id,d]of l)d?s.put({id,d}):s.delete(id);t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error)})}}})();
async function usarLocal(){modo="local";localStorage.setItem("pv.modo","local");$("entrada").hidden=true;$("login").hidden=false;$("lbtn").disabled=true;
 try{D=await Local.todo();const v=localStorage.getItem("pos");if(!Object.keys(D).length&&v){const a=JSON.parse(v)||{};await Local.escribir(Object.entries(a));D=await Local.todo();if(Object.keys(D).length!==Object.keys(a).length)throw new Error("migración incompleta")}navigator.storage?.persist?.()}
 catch(e){console.error(e);$("ltit").textContent="No se pudieron abrir los datos";$("lmsg").textContent="Cierra y vuelve a abrir la app. Tus datos anteriores no se borraron.";return}
 preparar("Solo este equipo")}
let codigoInv="",repintar=false,vNegocios=[];
const TXT={e0:"¿Cómo lo quieres usar?",e1:"Copia estos dos datos de tu cuenta de Supabase. Solo se hace una vez.",e2:"Pega el código que te mandó el administrador.",e3:"Entra con tu correo.",e4:"Elige el negocio que vas a usar.",e5:"¿Qué tipo de cuenta quieres crear?",e6:"Llena estos datos. Después entrarás con tu correo y contraseña."};
function paso(p,msg=""){yo=null;$("entrada").hidden=false;$("login").hidden=true;document.querySelector("main").hidden=true;["e0","e1","e2","e3","e4","e5","e6"].forEach(x=>$(x).hidden=x!==p);$("atxt").textContent=TXT[p];$("emsg2").textContent=msg;$("xatras").hidden=p==="e0";$("xatras").textContent=p==="e4"?"Cerrar sesión":"← Volver"}
const boton=(id,f)=>$(id).onclick=async()=>{const b=$(id);b.disabled=true;$("emsg2").textContent="";try{await f()}catch(e){$("emsg2").textContent=e.message}finally{b.disabled=false}};
document.addEventListener("click",e=>{const p=e.target.closest("[data-paso]")?.dataset.paso;if(!p)return;if(p==="local"){yo=null;usarLocal()}else if(p==="codigo")paso("e2");else{localStorage.setItem("pv.modo","nube");paso(localStorage.getItem("pv.cfg")||window.CONEXION?.u?"e3":"e1")}});
$("xatras").onclick=()=>{if(!$("e5").hidden||!$("e6").hidden){codigoInv="";return paso("e3")}if(!$("e4").hidden)Nube.salir();codigoInv="";localStorage.removeItem("pv.modo");paso("e0")};
boton("xcon",async()=>{Nube.conectar($("xu").value,$("xk").value);paso("e3")});
boton("xcodb",async()=>{codigoInv=Nube.leerCodigo($("xcod").value);localStorage.setItem("pv.modo","nube");$("xcod").value="";if(Nube.hay)await trasEntrar();else if(codigoInv)cuentaNueva("usuario");else paso("e3")});
const datosCuenta=()=>{const c=$("xm").value.trim().toLowerCase(),p=$("xp1").value;if(!/^\S+@\S+\.\S+$/.test(c)||p.length<8)throw new Error("Escribe tu correo y una contraseña de 8 o más caracteres.");return[c,p]};
boton("xent",async()=>{await Nube.entrar(...datosCuenta());await trasEntrar()});
let tipoCuenta="admin";
function cuentaNueva(t){tipoCuenta=t;paso("e6");$("xneg6").hidden=t!=="admin";$("yya").hidden=t==="admin"}
$("xnueva").onclick=()=>paso("e5");$("yya").onclick=()=>paso("e3");
document.addEventListener("click",e=>{const c=e.target.closest("[data-cuenta]")?.dataset.cuenta;if(!c)return;if(c==="usuario"&&!codigoInv)paso("e2");else cuentaNueva(c)});
boton("xreg",async()=>{const c=$("ym").value.trim().toLowerCase(),p=$("yp").value,n=$("yn1").value.trim(),tu=$("yn2").value.trim(),ad=tipoCuenta==="admin";
 if(ad&&(!n||!tu))throw new Error("Escribe el nombre del negocio y el tuyo.");
 if(!/^\S+@\S+\.\S+$/.test(c)||p.length<8)throw new Error("Escribe tu correo y una contraseña de 8 o más caracteres.");
 if(p!==$("yp2").value)throw new Error("Las dos contraseñas no son iguales.");
 await Nube.registrar(c,p);$("yp").value=$("yp2").value="";
 if(!ad)return trasEntrar();
 try{await abrirNegocio(await Nube.rpc("pv_crear_negocio",{p_negocio:n,p_nombre:tu}))}catch(e){paso("e4",e.message);$("xn1").value=n;$("xn2").value=tu;$("xnuevo").open=true}});
async function trasEntrar(){$("xp1").value="";
 if(codigoInv){const c=codigoInv;codigoInv="";return abrirNegocio(await Nube.rpc("pv_unirse",{p_codigo:c}))}
 return elegir(true)}
async function elegir(directo){vNegocios=await Nube.rpc("pv_mis_negocios");
 if(directo&&vNegocios.length===1)return abrirNegocio(vNegocios[0].id);
 paso("e4",vNegocios.length?"":"Todavía no tienes negocios. Crea el primero.");$("xnuevo").open=!vNegocios.length;
 $("xnegs").innerHTML=vNegocios.map(n=>`<button class="ancho" data-neg="${esc(n.id)}">🏪 ${esc(n.nombre)} <small>${n.rol==="admin"?"administrador":"cajero"}</small></button>`).join("")}
document.addEventListener("click",async e=>{const b=e.target.closest("[data-neg]");if(!b)return;b.disabled=true;try{await abrirNegocio(b.dataset.neg)}catch(x){$("emsg2").textContent=x.message;b.disabled=false}});
boton("xcrear",async()=>{const a=$("xn1").value.trim(),b=$("xn2").value.trim();if(!a||!b)throw new Error("Escribe el nombre del negocio y el tuyo.");const id=await Nube.rpc("pv_crear_negocio",{p_negocio:a,p_nombre:b});$("xn1").value="";await abrirNegocio(id)});
async function abrirNegocio(id){modo="nube";$("rechazo").textContent="";const info=await Nube.abrir(id);
 if(!info){paso("e4","Necesitas internet la primera vez que abres un negocio en este equipo.");return}
 $("entrada").hidden=true;$("uml").hidden=$("ginv").hidden=false;$("uct").textContent="Contraseña (8 o más caracteres)";$("otro").hidden=$("xcambiar").hidden=false;listo=true;entrar(Nube.uid)}
async function salirNube(){if(Nube.pendientes&&!confirmaSalida){confirmaSalida=true;$("rechazo").textContent=`⚠️ Faltan ${Nube.pendientes} cambios por subir. Si sales, se subirán cuando vuelvas a entrar en este equipo. Toca otra vez para salir.`;setTimeout(()=>confirmaSalida=false,8000);return}
 confirmaSalida=false;Portal.cierra();guardaCarrito();yo=null;ver=null;cart={};listo=false;Nube.salir();paso("e3")}
let confirmaSalida=false;
$("xcambiar").onclick=async()=>{try{const x=await Nube.rpc("pv_mis_negocios");guardaCarrito();Portal.cierra();Nube.cerrarNegocio();cart={};yo=null;vNegocios=x;await elegir(false)}catch(e){$("rechazo").textContent=e.message}};
async function crearEnNube(){const n=$("un").value.trim(),c=$("um").value.trim().toLowerCase(),p=$("uc").value,b=$("gusr");
 if(!n||!/^\S+@\S+\.\S+$/.test(c)||p.length<8){$("umsg").textContent="Escribe nombre, correo y una contraseña de 8 o más caracteres.";return}
 b.disabled=true;$("umsg").textContent="Creando…";$("invita").innerHTML="";
 try{const r=await Nube.crearUsuario(n,c,p,$("ur").value),k=Nube.codigo(r.codigo);$("un").value=$("um").value=$("uc").value="";
  $("umsg").textContent=r.codigo?"Cuenta creada, pero falta que confirme su correo. Después debe abrir la app y usar este código.":"✅ Usuario creado: "+n;
  $("invita").innerHTML=`<p><b>Para entrar en otro equipo</b><br><small>1. Abrir la app y tocar «Tengo un código». 2. Pegar este código. 3. Entrar con ${esc(c)} y su contraseña.</small></p><textarea readonly rows="3">${esc(k)}</textarea><p><button data-copia="${esc(k)}">Copiar</button> <a style="color:var(--blue)" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent("Abre la app "+MARCA.pos+", toca «Tengo un código», pega esto y entra con tu correo "+c+":\n"+k)}">Enviar por WhatsApp</a></p>`}
 catch(e){$("umsg").textContent=e.message}finally{b.disabled=false}}
$("ginv").onclick=()=>invitar();
$("gcp").onclick=async()=>{const p=$("cpn").value;if(p.length<8){$("cpmsg").textContent="Debe tener 8 o más caracteres.";return}try{await Nube.cambiarClave(p);$("cpn").value="";$("cpmsg").textContent="Contraseña cambiada ✅"}catch(e){$("cpmsg").textContent=e.message}};
// En modo de un solo equipo, desde la pantalla de entrada y con autorización de un administrador.
$("zg").onclick=async()=>{const n=$("zn").value.trim(),p=$("zp").value,a=usuario($("za").value),M=$("zmsg");
 if(!n||p.length<4){M.textContent="Escribe un nombre y una contraseña de 4 o más caracteres.";return}
 if(usuario(n)){M.textContent="Ya hay un usuario con ese nombre.";return}
 if(freno.ver()||a?.rol!=="admin"||!await coincide($("zc").value,a)){freno.falla();M.textContent="La autorización del administrador no es correcta.";return}
 const sal=uid("s"),rol=$("zr").value;
 await put(uid("u"),{t:"u",n,rol,sal,clave:await cifrar(p,sal)});["zn","zp","za","zc"].forEach(i=>$(i).value="");M.textContent="✅ Creado. "+n+" ya puede entrar arriba."};
async function invitar(){const n=$("un").value.trim();if(!n){$("umsg").textContent="Escribe el nombre del empleado.";return}
 try{const c=Nube.codigo(await Nube.rpc("pv_invitar",{p_negocio:JSON.parse(localStorage.getItem("pv.neg")),p_nombre:n,p_rol:$("ur").value}));$("un").value="";$("umsg").textContent="";
  $("invita").innerHTML=`<p><b>Invitación para ${esc(n)}</b><br><small>Sirve una sola vez y vence en 7 días. Mándasela solo a esa persona.</small></p><textarea readonly rows="3">${esc(c)}</textarea><p><button data-copia="${esc(c)}">Copiar</button> <a style="color:var(--blue)" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent("Abre la app "+MARCA.pos+", toca «Tengo un código» y pega esto:\n"+c)}">Enviar por WhatsApp</a></p>`}
 catch(e){$("umsg").textContent=e.message}}
const copiar=async(t,el)=>{try{await navigator.clipboard.writeText(t);el.textContent="Copiado ✅"}catch(e){el.textContent=t}};
document.addEventListener("click",e=>{const b=e.target.closest("[data-copia]");if(b)copiar(b.dataset.copia,b)});
$("gcod").onclick=()=>copiar(Nube.codigo(),$("codmsg"));
// No redibujar mientras alguien escribe una cantidad.
const pintarNube=()=>{if(document.activeElement?.dataset?.cant){repintar=true;return}repintar=false;TC={};if(yo)render()};
document.addEventListener("focusout",()=>setTimeout(()=>repintar&&pintarNube(),50));
(async()=>{Impr.iniciar();
 const st=Nube.iniciar((t,n,malo)=>{if(t){$("estado").textContent=t;$("estado").className="chip "+(/^✅/.test(t)?"bien":/^(📴|🔑|⚠️)/u.test(t)?"avi":"")}if(malo)$("rechazo").textContent=malo},pintarNube,t=>paso("e3",t)),mo=localStorage.getItem("pv.modo");
 if(mo==="local"||(!mo&&localStorage.getItem("pos")))return usarLocal();
 modo="nube";if(mo!=="nube")return paso("e0");
 if(!st.conectado)return paso("e1");if(!st.sesion)return paso("e3");
 try{if(st.negocio)await abrirNegocio(st.negocio);else await elegir(true)}catch(e){paso("e3",e.message)}
})();
