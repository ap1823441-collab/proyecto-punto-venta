"use strict";
/* IPP: el idioma estándar de las impresoras de red (HP, Brother y otras). No depende de la plataforma:
   recibe una función «enviar(uri, bytes)» que cada sistema implementa con su propia red. */
const IPP=(()=>{
 const T={int:0x21,bool:0x22,enum:0x23,res:0x32,kw:0x44,uri:0x45,charset:0x47,lang:0x48,mime:0x49,name:0x42},enc=new TextEncoder(),dec=new TextDecoder();let sec=1;
 const J=l=>{const r=new Uint8Array(l.reduce((a,x)=>a+x.length,0));let p=0;for(const x of l){r.set(x,p);p+=x.length}return r},u16=n=>Uint8Array.of(n>>8&255,n&255),i32=n=>Uint8Array.of(n>>24&255,n>>16&255,n>>8&255,n&255);
 const val=(t,v)=>t===T.int||t===T.enum?i32(v):t===T.bool?Uint8Array.of(v?1:0):t===T.res?J([i32(v),i32(v),Uint8Array.of(3)]):enc.encode(String(v));
 const attr=(t,n,v)=>{const a=enc.encode(n),b=val(t,v);return J([Uint8Array.of(t),u16(a.length),a,u16(b.length),b])};
 const grupo=(n,c)=>J([attr(0x34,n,""),...c.flatMap(([k,t,v])=>[attr(0x4a,"",k),t===0x34?grupo("",v):attr(t,"",v)]),attr(0x37,"","")]);
 const msg=(op,uri,A,tr=[],datos=new Uint8Array())=>J([Uint8Array.of(2,0),u16(op),i32(sec++),Uint8Array.of(1),attr(T.charset,"attributes-charset","utf-8"),attr(T.lang,"attributes-natural-language","es"),attr(T.uri,"printer-uri",uri),...A,...(tr.length?[Uint8Array.of(2),...tr]:[]),Uint8Array.of(3),datos]);
 function leer(b){if(b.length<9)throw new Error("La impresora dio una respuesta incompleta.");const v=new DataView(b.buffer,b.byteOffset,b.length),r={estado:v.getUint16(2),a:{}};let p=8,n="",niv=0;
  while(p<b.length){const t=b[p++];if(t===3)break;if(t<16)continue;const ln=v.getUint16(p);p+=2;const k=dec.decode(b.subarray(p,p+ln));p+=ln;const lv=v.getUint16(p);p+=2;const d=b.subarray(p,p+lv),q=p;p+=lv;
   if(t===0x34){if(!niv&&ln)n=k;niv++;continue}if(t===0x37){niv--;continue}if(niv)continue;if(ln)n=k;
   (r.a[n]??=[]).push(t===T.int||t===T.enum?v.getInt32(q):t===T.bool?!!d[0]:t===T.res?Math.round(v.getInt32(q)*(d[8]===4?2.54:1)):t===0x33?[v.getInt32(q),v.getInt32(q+4)]:dec.decode(d))}
  return r}
 const MOTIVO=[["media-empty","Sin papel"],["media-needed","Falta papel"],["media-jam","Papel atorado"],["media-low","Queda poco papel"],["toner-empty","Sin tóner"],["toner-low","Tóner bajo"],["marker-supply-empty","Sin tinta"],["marker-supply-low","Tinta baja"],["cover-open","Tapa abierta"],["door-open","Puerta abierta"],["input-tray-missing","Falta la bandeja"],["offline","Fuera de línea"],["paused","En pausa"],["moving-to-paused","En pausa"],["shutdown","Apagándose"],["connecting","Conectando"],["output-area-full","Bandeja de salida llena"],["opc-life","Tambor por cambiar"]];
 const motivos=l=>[...new Set((l||[]).filter(x=>x!=="none").map(x=>MOTIVO.find(([k])=>x.startsWith(k))?.[1]||"Aviso: "+x))];
 async function capacidades(enviar,uri){const r=leer(await enviar(uri,msg(0x0b,uri,[attr(T.kw,"requested-attributes","all")])));if(r.estado>=0x400)throw new Error("La impresora no quiso dar sus datos (código "+r.estado.toString(16)+").");const a=r.a,L=k=>a[k]||[],f=L("document-format-supported"),u=L("urf-supported");
  return{nombre:L("printer-info")[0]||L("printer-name")[0]||"",modelo:L("printer-make-and-model")[0]||"",formatos:f,papeles:L("media-supported"),tipos:L("media-type-supported"),bandejas:L("media-source-supported"),calidades:L("print-quality-supported"),lados:L("sides-supported"),duplex:L("sides-supported").some(x=>x.startsWith("two")),modos:L("print-color-mode-supported"),color:L("color-supported")[0]===true||L("print-color-mode-supported").includes("color"),
   resol:L("printer-resolution-supported"),pwgRes:L("pwg-raster-document-resolution-supported"),pwgTipos:L("pwg-raster-document-type-supported"),reverso:L("pwg-raster-document-sheet-back")[0]||"normal",urf:u,intentos:L("print-rendering-intent-supported"),optim:L("print-content-optimize-supported"),salidas:L("output-bin-supported"),copias:(L("copies-supported")[0]||[1,1])[1]||1,mediaCol:L("media-col-supported"),
   estado:L("printer-state")[0],avisos:motivos(L("printer-state-reasons")),acepta:L("printer-is-accepting-jobs")[0]!==false,tinta:L("marker-names").map((n,i)=>({n,v:L("marker-levels")[i]})).filter(x=>x.v>=0)}}
 async function encontrar(enviar,host,puerto=631,ruta){let ult;for(const r of [...new Set([ruta,"/ipp/print","/ipp/printer","/ipp/port1","/ipp","/"].filter(Boolean))]){const uri=`ipp://${host}:${puerto}${r[0]==="/"?r:"/"+r}`;try{return{uri,caps:await capacidades(enviar,uri)}}catch(e){ult=e;if(/rechaz|no respondi|refused|unreach|timed? ?out/i.test(e.message))break}}throw ult||new Error("Sin respuesta")}
 const mm=n=>{const m=/_([\d.]+)x([\d.]+)(mm|in)$/.exec(n);return m?[m[1]*(m[3]==="in"?25.4:1),m[2]*(m[3]==="in"?25.4:1)]:null};
 // ¿La impresora dice que acepta este tamaño? null = no lo informa.
 function aceptaPapel(c,w,h){const M=(c?.papeles||[]).map(n=>[n,mm(n)]).filter(x=>x[1]);if(!M.length)return null;const[a,b]=[Math.min(w,h),Math.max(w,h)];if(M.some(([n,d])=>!/^custom_(min|max)/.test(n)&&Math.abs(Math.min(...d)-a)<1.6&&Math.abs(Math.max(...d)-b)<1.6))return true;
  const mi=M.find(x=>x[0].startsWith("custom_min"))?.[1],ma=M.find(x=>x[0].startsWith("custom_max"))?.[1];return!!(mi&&ma&&a>=mi[0]-1&&b>=mi[1]-1&&a<=ma[0]+1&&b<=ma[1]+1)}
 // Elige el formato y la resolución que la impresora declara aceptar.
 function formato(c,dpi,duplex){const f=c.formatos;const res=l=>{const s=l.filter(Boolean).sort((a,b)=>a-b);if(!s.length)return{dpi:300,factor:1};const e=s.find(x=>x>=dpi&&x<=400)||s.filter(x=>x<=400).at(-1);return e?{dpi:e,factor:1}:{dpi:s[0]/Math.ceil(s[0]/400),factor:Math.ceil(s[0]/400)}};
  if(f.includes("application/pdf"))return{f:"pdf",mime:"application/pdf",dpi,factor:1};
  if(f.includes("image/pwg-raster"))return{f:"pwg",mime:"image/pwg-raster",...res(c.pwgRes.length?c.pwgRes:c.resol)};
  if(f.includes("image/urf"))return{f:"urf",mime:"image/urf",...res((c.urf.find(x=>/^RS\d/.test(x))||"").slice(2).split("-").map(Number))};
  if(f.includes("image/jpeg"))return{f:"jpeg",mime:"image/jpeg",dpi,factor:1};return null}
 async function imprimir(enviar,uri,c,mime,datos,o){const notas=[],t=[],col=[["media-size",0x34,[["x-dimension",T.int,Math.round(Math.min(o.w,o.h)*100)],["y-dimension",T.int,Math.round(Math.max(o.w,o.h)*100)]]]];
  if(o.tipo&&o.tipo!=="normal"){if(c.tipos.includes(o.tipo))col.push(["media-type",T.kw,o.tipo]);else notas.push("La impresora no ofrece ese tipo de papel; usará el que tenga configurado.")}
  if(o.bandeja&&c.bandejas.includes(o.bandeja))col.push(["media-source",T.kw,o.bandeja]);
  t.push(attr(T.int,"copies",o.copias));if(c.lados.length)t.push(attr(T.kw,"sides",o.duplex==="longEdge"&&c.duplex?"two-sided-long-edge":o.duplex==="shortEdge"&&c.duplex?"two-sided-short-edge":"one-sided"));if(o.duplex!=="simplex"&&!c.duplex)notas.push("Esta impresora no imprime por las dos caras sola.");
  const m=o.gris?"monochrome":"color";if(c.modos.includes(m))t.push(attr(T.kw,"print-color-mode",m));if(c.calidades.includes(o.cal))t.push(attr(T.enum,"print-quality",o.cal));if(o.intento&&c.intentos.includes(o.intento))t.push(attr(T.kw,"print-rendering-intent",o.intento));if(o.optim&&c.optim.includes(o.optim))t.push(attr(T.kw,"print-content-optimize",o.optim));t.push(grupo("media-col",col));
  const r=leer(await enviar(uri,msg(2,uri,[attr(T.name,"requesting-user-name","PALOMINA POS"),attr(T.name,"job-name",o.titulo.slice(0,60)),attr(T.mime,"document-format",mime)],t,datos),90000));
  if(r.estado>=0x400)throw new Error(({0x040a:"La impresora no acepta este formato de documento.",0x040b:"La impresora no acepta esa combinación de papel y opciones.",0x0507:"La impresora está ocupada. Intenta en un momento.",0x0506:"La impresora no está aceptando trabajos."})[r.estado]||"La impresora rechazó el trabajo (código "+r.estado.toString(16)+").");
  return{trabajo:r.a["job-id"]?.[0],nota:notas.join(" ")}}
 async function trabajo(enviar,uri,id){const r=leer(await enviar(uri,msg(9,uri,[attr(T.int,"job-id",id)])));const e=r.a["job-state"]?.[0];return{e,fin:e>=7,bien:e===9,texto:({3:"en espera",4:"detenido",5:"imprimiendo",6:"detenido por la impresora",7:"cancelado",8:"interrumpido por un error",9:"terminado"})[e]||"sin datos",avisos:motivos((r.a["job-state-reasons"]||[]).filter(x=>!/^job-|^processing|^none/.test(x)))}}
 return{capacidades,encontrar,imprimir,trabajo,formato,aceptaPapel,leer,msg,attr,T}
})();
if(typeof module!=="undefined")module.exports=IPP;
