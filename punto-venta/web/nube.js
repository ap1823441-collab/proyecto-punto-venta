"use strict";
// Guarda todo en el equipo y lo sincroniza con la nube. Sin internet se sigue vendiendo.
const Nube=(()=>{
 let cfg=null,ses=null,neg=null,base={},cola=[],version=0,esq=0,info=null,db=null,ocupado=false,pend=false,timer=null,avisar=()=>{},pintar=()=>{},fuera=()=>{};
 const lee=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},guarda=(k,v)=>v?localStorage.setItem(k,JSON.stringify(v)):localStorage.removeItem(k);
 const esp=()=>ses.uid+"|"+neg;
 const abrirDB=()=>new Promise((ok,no)=>{if(db)return ok(db);const r=indexedDB.open("puntoventa",1);
  r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("reg",{keyPath:["e","id"]});d.createObjectStore("cola",{keyPath:["e","n"]});d.createObjectStore("meta",{keyPath:"e"})};
  r.onsuccess=()=>ok(db=r.result);r.onerror=()=>no(r.error)});
 const tx=f=>new Promise((ok,no)=>{const t=db.transaction(["reg","cola","meta"],"readwrite",{durability:"strict"});f(n=>t.objectStore(n));t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error)});
 const todo=(n,e)=>new Promise((ok,no)=>{const r=db.transaction(n).objectStore(n).getAll(IDBKeyRange.bound([e],[e,[]]));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
 const uno=e=>new Promise((ok,no)=>{const r=db.transaction("meta").objectStore("meta").get(e);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});

 async function pedir(ruta,datos,conSesion,metodo="POST",ms=20000){
  let r;const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);
  try{r=await fetch(cfg.u+ruta,{method:metodo,signal:c.signal,headers:{apikey:cfg.k,"Content-Type":"application/json",...(conSesion?{Authorization:"Bearer "+(conSesion===true?ses.t:conSesion)}:{})},body:JSON.stringify(datos)})}
  catch(e){throw Object.assign(new Error("Sin conexión a internet"),{red:true})}finally{clearTimeout(t)}
  const j=await r.json().catch(()=>null);
  if(!r.ok)throw Object.assign(new Error(j?.message||j?.msg||j?.error_description||"Error del servidor ("+r.status+")"),{red:r.status>=500||r.status===429,estado:r.status});
  return j}
 function sesion(j,correo){ses={t:j.access_token,r:j.refresh_token,x:Date.now()+(j.expires_in||3600)*1000,uid:j.user.id,correo:correo||j.user.email};guarda("pv.ses",ses)}
 async function vigente(){if(ses.x-Date.now()>60000)return;
  try{sesion(await pedir("/auth/v1/token?grant_type=refresh_token",{refresh_token:ses.r}),ses.correo)}
  catch(e){if(e.red)throw e;throw Object.assign(new Error("Tu sesión venció. Vuelve a entrar para subir los cambios."),{vencida:true})}}
 const rpc=async(f,d={})=>{await vigente();return pedir("/rest/v1/rpc/"+f,d,true)};

 function aplicarOp(doc,o){
  if(o.k==="del"||o.k==="baja")return null;
  if(o.k==="set")return o.d.t==="p"?{...o.d,s:doc?.s||0}:o.d;
  if(!doc)return null;
  if(o.k==="mov")return{...doc,s:(doc.s||0)+o.n};
  if(o.k==="abono")return{...doc,abonos:[...(doc.abonos||[]),o.a]};
  if(o.k==="entregar")return{...doc,entregado:true};
  if(o.k==="miembro")return{...doc,perm:o.perm};
  if(o.k==="avance"){const{resp,respn,...x}=o.a;return{...doc,...(resp?{resp,respn}:{}),est:x.est,fin:x.est==="hecha"||x.est==="canc"?x.f:0,nts:[...(doc.nts||[]),x]}}
  return doc}
 const recalcular=id=>{let d=base[id]||null;for(const o of cola)if(o.id===id)d=aplicarOp(d,o);if(d)D[id]=d;else delete D[id]};
 const igual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 // Convierte "así quedó el registro" en la operación mínima, para que dos cajas no se pisen.
 function operaciones(id,d,ref){const a=D[id],sin=x=>{const{s,id,...r}=x;return r};
  if(!d)return a?.t==="u"?[{k:"baja",id}]:[{k:"del",id}];
  if(d.t==="u")return[{k:"miembro",id,perm:d.perm||{}}];
  if(d.t==="p"){const o=[],n=(d.s||0)-(a?.s||0);if(!a||!igual(sin(a),sin(d)))o.push({k:"set",id,d:sin(d)});if(n)o.push({k:"mov",id,n,...(ref?{ref}:{})});return o}
  if(a&&d.t==="v"){const x=a.abonos||[],y=d.abonos||[];
   if(y.length===x.length+1&&igual(y.slice(0,-1),x)&&igual({...a,abonos:0},{...d,abonos:0}))return[{k:"abono",id,a:y.at(-1)}];
   if(d.entregado&&!a.entregado&&igual({...a,entregado:0},{...d,entregado:0}))return[{k:"entregar",id}]}
  if(a&&d.t==="w"){const x=a.nts||[],y=d.nts||[],sinw=({nts,est,fin,resp,respn,...r})=>r;if(y.length===x.length+1&&igual(y.slice(0,-1),x)&&igual(sinw(a),sinw(d)))return[{k:"avance",id,a:{...y.at(-1),...(a.resp!==d.resp?{resp:d.resp,respn:d.respn}:{})}}]}
  return igual(a,d)?[]:[{k:"set",id,d}]}
 let n=0,buf=null;
 // Varios cambios como uno solo: la venta y sus existencias se guardan juntas.
 async function lote(abre){if(abre){buf=[];return}const ops=buf||[];buf=null;if(!ops.length)return;await tx(s=>ops.forEach(o=>s("cola").put({e:esp(),n:o.n_,o})));estado();clearTimeout(timer);timer=setTimeout(sincronizar,150)}
 async function cambio(id,d,ref){
  const ops=operaciones(id,d,ref).map(o=>({...o,op:crypto.randomUUID(),n_:Date.now()*1000+(n++%1000)}));if(!ops.length)return;
  cola.push(...ops);recalcular(id);if(buf){buf.push(...ops);return}
  await tx(s=>ops.forEach(o=>s("cola").put({e:esp(),n:o.n_,o})));
  estado();clearTimeout(timer);timer=setTimeout(sincronizar,150)}
 const estado=t=>avisar(t||(cola.length?`Guardado en este equipo. Subiendo ${cola.length} cambios…`:"✅ Todo guardado y sincronizado"),cola.length);

 async function sincronizar(){
  if(!neg)return;if(ocupado||buf){pend=true;return}
  ocupado=true;pend=false;clearTimeout(timer);const mio=neg;
  try{for(;;){
    const lote=cola.slice(0,300),r=await rpc("pv_sincronizar",{p_negocio:neg,p_desde:version,p_ops:lote.map(({n_,...o})=>o)});
    if(neg!==mio)return;
    const antes=info&&JSON.stringify([info.rol,info.perm]),ahora=JSON.stringify([r.yo.rol,r.yo.perm]),reinicia=antes&&antes!==ahora&&version>0;
    const subidas=new Set(lote.map(o=>o.op)),ids=new Set(lote.map(o=>o.id));
    cola=cola.filter(o=>!subidas.has(o.op));info=r.yo;const nuevo=esq!==(r.esq||0);esq=r.esq||0;
    if(reinicia){Object.keys(base).forEach(i=>ids.add(i));base={};version=0}
    else{r.registros.forEach(x=>{ids.add(x.id);if(x.d)base[x.id]=x.d;else delete base[x.id]});version=r.version}
    const miembros=Object.fromEntries(r.miembros.map(x=>[x.id,{t:"u",n:x.n,rol:x.rol,perm:x.perm}]));
    for(const i in base)if(base[i].t==="u"&&!miembros[i]){ids.add(i);delete base[i]}
    for(const i in miembros)if(!igual(miembros[i],base[i])){ids.add(i);base[i]=miembros[i]}
    await tx(s=>{const e=esp();lote.forEach(o=>s("cola").delete([e,o.n_]));
     if(reinicia)s("reg").delete(IDBKeyRange.bound([e],[e,[]]));
     else r.registros.forEach(x=>x.d?s("reg").put({e,id:x.id,d:x.d}):s("reg").delete([e,x.id]));
     s("meta").put({e,version,esq,info,miembros})});
    ids.forEach(recalcular);if(ids.size||nuevo)pintar();
    if(r.rechazadas.length)avisar("",cola.length,"⚠️ No se aceptó un cambio: "+[...new Set(r.rechazadas.map(x=>x.motivo))].join(". "));
    if(!reinicia&&!r.mas&&!cola.length)break}
   estado()}
  catch(e){if(/SIN_ACCESO/.test(e.message)){const s=esp();neg=null;await tx(t=>["reg","cola"].forEach(x=>t(x).delete(IDBKeyRange.bound([s],[s,[]])))).catch(()=>{});guarda("pv.neg");fuera("Ya no tienes acceso a este negocio.")}
   else if(e.vencida)avisar("🔑 "+e.message,cola.length);
   else avisar(e.red?"📴 Sin internet. Puedes seguir vendiendo"+(cola.length?`; faltan ${cola.length} cambios por subir.`:"."):"⚠️ "+e.message,cola.length)}
  finally{ocupado=false;clearTimeout(timer);if(neg)timer=setTimeout(sincronizar,pend?50:document.hidden?30000:6000)}}

 addEventListener("online",()=>sincronizar());document.addEventListener("visibilitychange",()=>{if(!document.hidden)sincronizar()});
 const b64=s=>btoa(unescape(encodeURIComponent(s))),d64=s=>decodeURIComponent(escape(atob(s)));
 return{
  iniciar(a,p,f){avisar=a;pintar=p;fuera=f;cfg=lee("pv.cfg")||window.CONEXION||null;ses=lee("pv.ses");if(!cfg?.u)cfg=null;return{conectado:!!cfg,sesion:!!ses,negocio:lee("pv.neg")}},
  conectar(u,k){u=u.trim().replace(/\/+$/,"");if(!/^https:\/\/[\w.-]+$/.test(u)&&!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(u))throw new Error("La dirección debe verse así: https://xxxx.supabase.co");
   if(k.trim().length<10||/^sb_secret_/.test(k.trim()))throw new Error("Pega la clave pública (publishable o anon), nunca la secreta.");
   try{if(JSON.parse(d64(k.trim().split(".")[1])).role==="service_role")throw 1}catch(e){if(e===1)throw new Error("Esa es la clave secreta. Usa la pública (publishable o anon).")}
   cfg={u,k:k.trim()};guarda("pv.cfg",cfg)},
  codigo:(c="")=>"PV1."+b64(JSON.stringify({...cfg,c})),
  leerCodigo(t){const x=String(t).match(/PV1\.([A-Za-z0-9+/=]+)/);if(!x)throw new Error("Ese código no es válido. Cópialo completo.");let j;try{j=JSON.parse(d64(x[1]))}catch(e){throw new Error("El código está incompleto.")}this.conectar(j.u,j.k);return j.c||""},
  async entrar(correo,clave){sesion(await pedir("/auth/v1/token?grant_type=password",{email:correo,password:clave}).catch(e=>{throw e.red?e:new Error(/confirm/i.test(e.message)?"Primero confirma tu correo con el enlace que recibiste.":"Correo o contraseña incorrectos.")}),correo)},
  async registrar(correo,clave){const j=await pedir("/auth/v1/signup",{email:correo,password:clave}).catch(e=>{throw e.red?e:new Error(/already/i.test(e.message)?"Ese correo ya tiene cuenta. Toca «Entrar».":e.message)});if(!j.access_token)throw new Error("Te mandamos un correo. Ábrelo, confirma tu cuenta y luego toca «Entrar».");sesion(j,correo)},
  // El administrador da de alta una cuenta completa sin salir de la suya.
  async crearUsuario(nombre,correo,clave,rol){
   const c=await rpc("pv_invitar",{p_negocio:neg,p_nombre:nombre,p_rol:rol});
   const j=await pedir("/auth/v1/signup",{email:correo,password:clave}).catch(e=>{throw e.red?e:new Error(/already/i.test(e.message)?"Ese correo ya tiene cuenta. Usa «Invitar con código» para agregarlo.":e.message)});
   if(!j.access_token)return{codigo:c};
   await pedir("/rest/v1/rpc/pv_unirse",{p_codigo:c},j.access_token);sincronizar();return{codigo:""}},
  async cambiarClave(clave){await vigente();await pedir("/auth/v1/user",{password:clave},true,"PUT")},
  rpc,sincronizar,cambio,lote,
  // Funciones que corren en el servidor (guardan claves que la app nunca ve).
  async funcion(f,d){await vigente();return pedir("/functions/v1/"+f,{...d,negocio:neg},true,"POST",150000)},
  async abrir(id){await abrirDB();neg=id;guarda("pv.neg",id);const e=esp(),[r,q,mt]=[await todo("reg",e),await todo("cola",e),await uno(e)];
   base=Object.fromEntries(r.map(x=>[x.id,x.d]));Object.assign(base,mt?.miembros||{});version=mt?.version||0;info=mt?.info||null;esq=mt?.esq||0;
   cola=q.map(x=>({...x.o,n_:x.n}));D={};new Set([...Object.keys(base),...cola.map(o=>o.id)]).forEach(recalcular);
   await sincronizar();return info},
  cerrarNegocio(){neg=null;clearTimeout(timer);guarda("pv.neg");D={}},
  salir(){this.cerrarNegocio();ses=null;guarda("pv.ses")},
  // Sesión vigente para PORTAL, que revisa los permisos en su propio servidor.
  async token(){await vigente();return ses.t},get negocio(){return neg},get esquema(){return esq},
  get pendientes(){return cola.length},get uid(){return ses?.uid},get hay(){return!!ses}}
})();
