"use strict";
/* Convierte las páginas en PDF, imagen, formatos de impresora (PWG, URF) y tickets térmicos (ESC/POS). */
const Salida=(()=>{
 const enc=new TextEncoder(),juntar=l=>{const r=new Uint8Array(l.reduce((a,x)=>a+x.length,0));let p=0;for(const x of l){r.set(x,p);p+=x.length}return r};
 const b64=u=>{let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)},de64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const imagen=(c,tipo="image/jpeg",q=.92)=>new Promise((ok,no)=>c.toBlob(async b=>b?ok(new Uint8Array(await b.arrayBuffer())):no(new Error("No se pudo crear la imagen.")),tipo,q));
 const hex=s=>"<FEFF"+[...String(s)].flatMap(c=>c.length>1?[c.charCodeAt(0),c.charCodeAt(1)]:[c.charCodeAt(0)]).map(n=>n.toString(16).padStart(4,"0")).join("").toUpperCase()+">";
 async function pdf(doc,o){const P=[],pos=[0];let n=0;const pon=x=>{const u=typeof x==="string"?enc.encode(x):x;P.push(u);n+=u.length},obj=(k,x)=>{pos[k]=n;pon(`${k} 0 obj\n`);(Array.isArray(x)?x:[x]).forEach(pon);pon("\nendobj\n")};
  pon("%PDF-1.4\n%");pon(new Uint8Array([226,227,207,211]));pon("\n");const N=doc.pags.length,pt=v=>(v*72/25.4).toFixed(2),lz=document.createElement("canvas"),W=pt(o.girar?doc.h:doc.w),H=pt(o.girar?doc.w:doc.h);
  for(let i=0;i<N;i++){const c=await Hoja.dibujar(doc,i,o.dpi,{...o,lienzo:lz}),j=await imagen(c),k=4+i*3,q=`q ${W} 0 0 ${H} 0 0 cm /I Do Q`;
   obj(k,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${k+1} 0 R>>>>/Contents ${k+2} 0 R>>`);
   obj(k+1,[`<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>stream\n`,j,"\nendstream"]);obj(k+2,`<</Length ${q.length}>>stream\n${q}\nendstream`)}
  obj(2,`<</Type/Pages/Count ${N}/Kids[${Array.from({length:N},(_,i)=>`${4+i*3} 0 R`).join(" ")}]>>`);obj(1,"<</Type/Catalog/Pages 2 0 R>>");obj(3,`<</Title ${hex(o.titulo||"Documento")}/Producer(PALOMINA POS)>>`);
  const x=n,T=4+N*3;pon(`xref\n0 ${T}\n0000000000 65535 f \n`);for(let i=1;i<T;i++)pon(String(pos[i]).padStart(10,"0")+" 00000 n \n");pon(`trailer<</Size ${T}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x}\n%%EOF`);return juntar(P)}

 // Compresión por líneas que comparten PWG Raster y URF.
 function lineas(px,w,h,canales,f){const W=w*f,out=[];let fila=new Uint8Array(w*canales),ant=null,rep=0;const nl=w*canales;
  const cod=l=>{const r=[];let i=0;const ig=(a,b)=>{for(let k=0;k<canales;k++)if(l[a*canales+k]!==l[b*canales+k])return false;return true},pon=p=>{for(let k=0;k<canales;k++)r.push(l[p*canales+k])};
   if(f>1){while(i<w){let j=i+1;while(j<w&&ig(i,j))j++;let q=(j-i)*f;while(q){const z=Math.min(128,q);r.push(z-1);pon(i);q-=z}i=j}return Uint8Array.from(r)}
   while(i<w){let j=i+1;while(j<w&&j-i<128&&ig(i,j))j++;if(j-i>1||i===w-1){r.push(j-i-1);pon(i);i=j}else{j=i+1;while(j<w&&j-i<128&&!(j+1<w&&ig(j,j+1)))j++;const z=j-i;if(z===1)r.push(0);else r.push(257-z);for(let k=i;k<j;k++)pon(k);i=j}}return Uint8Array.from(r)};
  const sal=()=>{while(rep){const z=Math.min(256,rep);out.push(Uint8Array.of(z-1),ant);rep-=z}};
  let prev=null;for(let y=0;y<h;y++){for(let x=0,s=y*w*4,d=0;x<w;x++,s+=4)if(canales===3){fila[d++]=px[s];fila[d++]=px[s+1];fila[d++]=px[s+2]}else fila[d++]=(px[s]*77+px[s+1]*151+px[s+2]*28)>>8;
   let same=prev!==null;if(same)for(let k=0;k<nl;k++)if(prev[k]!==fila[k]){same=false;break}
   if(same)rep+=f;else{sal();ant=cod(fila);rep=f;prev=fila;fila=new Uint8Array(nl)}}
  sal();return juntar(out)}
 function vuelta(c){const r=document.createElement("canvas");r.width=c.width;r.height=c.height;const x=r.getContext("2d",{willReadFrequently:true});x.translate(c.width,c.height);x.rotate(Math.PI);x.drawImage(c,0,0);return r}
 async function trama(doc,o,formato){const P=[],N=doc.pags.length,f=o.factor||1,res=o.dpi*f,can=o.gris?1:3,dup=o.duplex!=="simplex",corto=o.duplex==="shortEdge";
  if(formato==="pwg")P.push(enc.encode("RaS2"));else{const h=new Uint8Array(12);h.set(enc.encode("UNIRAST"));new DataView(h.buffer).setUint32(8,N);P.push(h)}
  for(let i=0;i<N;i++){let c=await Hoja.dibujar(doc,i,o.dpi,o);if(dup&&i%2&&o.girarReverso)c=vuelta(c);const w=c.width,h=c.height,px=c.getContext("2d").getImageData(0,0,w,h).data;
   if(formato==="pwg"){const H=new Uint8Array(1796),v=new DataView(H.buffer),s=(p,t)=>H.set(enc.encode(t).subarray(0,63),p),u=(p,n)=>v.setUint32(p,n);s(0,"PwgRaster");if(o.tipo&&o.tipo!=="normal")s(128,o.tipo);u(272,dup?1:0);u(276,res);u(280,res);u(340,1);u(352,Math.round(w*f*72/res));u(356,Math.round(h*f*72/res));u(368,dup&&corto?1:0);u(372,w*f);u(376,h*f);u(384,8);u(388,8*can);u(392,w*f*can);u(400,can===3?19:18);u(420,can);u(452,N);u(456,1);u(460,1);u(484,o.cal||4);P.push(H)}
   else{const H=new Uint8Array(32),v=new DataView(H.buffer);H[0]=8*can;H[1]=can===3?1:0;H[2]=dup?(corto?2:3):1;H[3]=o.cal||4;v.setUint32(12,w*f);v.setUint32(16,h*f);v.setUint32(20,res);P.push(H)}
   P.push(lineas(px,w,h,can,f))}
  return juntar(P)}

 // Tickets térmicos: imagen de puntos con difuminado, en bandas para no llenar la memoria de la impresora.
 async function escpos(doc,o){const pts=o.puntos,dpi=203.2,P=[Uint8Array.of(27,64)];
  for(let i=0;i<doc.pags.length;i++){const c=await Hoja.dibujar(doc,i,dpi,{...o,gris:true}),w=Math.min(pts,c.width),h=c.height,px=c.getContext("2d").getImageData((c.width-w)>>1,0,w,h).data,g=new Float32Array(w*h);
   for(let k=0;k<w*h;k++)g[k]=px[k*4];const B=Math.ceil(w/8),bits=new Uint8Array(B*h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x,n=g[k]<128,e=g[k]-(n?0:255);if(n)bits[y*B+(x>>3)]|=128>>(x&7);if(e){if(x+1<w)g[k+1]+=e*7/16;if(y+1<h){if(x)g[k+w-1]+=e*3/16;g[k+w]+=e*5/16;if(x+1<w)g[k+w+1]+=e/16}}}
   for(let y=0;y<h;y+=128){const n=Math.min(128,h-y);P.push(Uint8Array.of(29,118,48,0,B&255,B>>8,n&255,n>>8),bits.subarray(y*B,(y+n)*B))}
   P.push(Uint8Array.of(27,100,4));if(o.cortar)P.push(Uint8Array.of(29,86,66,0))}
  if(o.cajon)P.push(Uint8Array.of(27,112,0,25,250));const uno=juntar(P);return juntar(Array(o.copias||1).fill(uno))}
 return{pdf,pwg:(d,o)=>trama(d,o,"pwg"),urf:(d,o)=>trama(d,o,"urf"),escpos,imagen,b64,de64,juntar}
})();
