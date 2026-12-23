"use strict";
/* Motor de páginas. Un documento es una lista de páginas con instrucciones en milímetros.
   La vista previa, la impresión, el PDF y WhatsApp salen de estas mismas instrucciones. */
const Hoja=(()=>{
 const F="Arial,Helvetica,sans-serif",K=20,med=document.createElement("canvas").getContext("2d");
 const ancho=(t,s,b)=>{med.font=`${b?"bold ":""}${s*K}px ${F}`;return med.measureText(t).width/K};
 function partir(t,s,b,w){const r=[];for(const par of String(t).split("\n")){let l="";
   for(let p of par.split(/\s+/)){if(l&&ancho(l+" "+p,s,b)>w){r.push(l);l=""}
    while(ancho(p,s,b)>w&&p.length>1){let n=p.length-1;while(n>1&&ancho(p.slice(0,n),s,b)>w)n--;if(l){r.push(l);l=""}r.push(p.slice(0,n));p=p.slice(n)}
    l=l?l+" "+p:p}
   r.push(l)}return r}
 // Escribe de arriba abajo y crea páginas nuevas cuando ya no cabe.
 class Flujo{
  constructor({w,h,mg,rollo}){Object.assign(this,{w,h:rollo?1e5:h,mg,rollo,pags:[[]],y:mg});this.a=w-2*mg;this.base=rollo?3.4:4}
  get p(){return this.pags.at(-1)}
  cabe(n){if(this.y+n<=this.h-this.mg||this.rollo)return true;this.pags.push([]);this.y=this.mg;return false}
  esp(n){this.y+=n;return this}
  texto(t,{s=this.base,b=false,al="i",x=this.mg,a=this.a,col="#000"}={}){for(const l of partir(t,s,b,a)){this.cabe(s*1.3);this.p.push({t:"txt",x:al==="c"?x+a/2:al==="d"?x+a:x,y:this.y+s,s,b,al,txt:l,col});this.y+=s*1.3}return this}
  par(i,d,{s=this.base,b=false}={}){const wd=ancho(d,s,b)+2,L=partir(i,s,b,this.a-wd);this.cabe(s*1.3*L.length);this.p.push({t:"txt",x:this.mg+this.a,y:this.y+s,s,b:true,al:"d",txt:d,col:"#000"});return this.texto(i,{s,b,a:this.a-wd})}
  linea(g=.25,disc=true){this.cabe(3);this.p.push({t:"lin",x1:this.mg,y1:this.y+1.5,x2:this.mg+this.a,y2:this.y+1.5,g,disc});this.y+=3;return this}
  tabla(cols,filas,{s=this.rollo?3:3.6}={}){const tot=cols.reduce((a,c)=>a+c.w,0),X=[];let x=this.mg;for(const c of cols){const a=this.a*c.w/tot;X.push({x,a:a-1.5,al:c.al||"i"});x+=a}
   const fila=(v,b)=>{const C=v.map((t,i)=>partir(t,s,b,X[i].a)),alto=Math.max(...C.map(c=>c.length))*s*1.25+2;if(!this.cabe(alto)&&!b)cab();
    C.forEach((c,i)=>c.forEach((l,j)=>this.p.push({t:"txt",x:X[i].al==="d"?X[i].x+X[i].a:X[i].x,y:this.y+s+1+j*s*1.25,s,b,al:X[i].al,txt:l,col:"#000"})));this.y+=alto;this.p.push({t:"lin",x1:this.mg,y1:this.y,x2:this.mg+this.a,y2:this.y,g:b?.4:.15})};
   const cab=()=>fila(cols.map(c=>c.t),true);cab();if(!filas.length)this.texto("Sin registros.",{s});filas.forEach(f=>fila(f.map(String),false));return this}
  fin(){const h=this.rollo?Math.max(40,Math.ceil(this.y+this.mg)):this.h;if(this.pags.length>1&&!this.p.length)this.pags.pop();return{w:this.w,h,mg:this.mg,rollo:this.rollo,pags:this.pags}}
 }
 // Coloca una imagen dentro de un marco. px,py de -1 a 1 mueven el encuadre.
 function encajar(im,x,y,w,h,{aj="contener",zoom=1,px=0,py=0}){const iw=im.width,ih=im.height,b=aj==="llenar"?Math.max(w/iw,h/ih):aj==="original"?25.4/300:Math.min(w/iw,h/ih),e=b*zoom,dw=iw*e,dh=ih*e;
  const ox=x+(w-dw)/2+px*Math.abs(w-dw)/2,oy=y+(h-dh)/2+py*Math.abs(h-dh)/2,x1=Math.max(x,ox),y1=Math.max(y,oy),x2=Math.min(x+w,ox+dw),y2=Math.min(y+h,oy+dh);
  return x2<=x1||y2<=y1?null:{t:"img",im,sx:(x1-ox)/e,sy:(y1-oy)/e,sw:(x2-x1)/e,sh:(y2-y1)/e,x:x1,y:y1,w:x2-x1,h:y2-y1}}
 const REJA={1:[1,1],2:[1,2],4:[2,2],6:[2,3],9:[3,3]};
 function fotos({w,h,mg},ims,o){const A=w-2*mg,B=h-2*mg,g=o.por===1&&!o.tam?0:3,lista=ims.flatMap(i=>Array(o.n).fill(i)),pags=[];let c,f,cw,ch;
  if(o.tam){[cw,ch]=o.tam;const cab=(a,b)=>Math.max(0,Math.floor((A+g+.01)/(a+g)))*Math.max(0,Math.floor((B+g+.01)/(b+g)));if(cab(ch,cw)>cab(cw,ch)&&o.girarMarco!==false&&!cab(cw,ch))[cw,ch]=[ch,cw];
   c=Math.floor((A+g+.01)/(cw+g));f=Math.floor((B+g+.01)/(ch+g));if(!c||!f)return{w,h,mg,pags:[[]],aviso:"Ese tamaño de foto no cabe en el papel. Usa un papel más grande o menos margen."}}
  else{[c,f]=REJA[o.por]||[1,1];if((w>h)!==(c>f)&&c!==f)[c,f]=[f,c];cw=(A-g*(c-1))/c;ch=(B-g*(f-1))/f}
  const tx=mg+(A-(c*cw+(c-1)*g))/2,ty=o.tam?mg:mg+(B-(f*ch+(f-1)*g))/2;
  lista.forEach((im,i)=>{const k=i%(c*f);if(!k)pags.push([]);const x=tx+(k%c)*(cw+g),y=ty+Math.floor(k/c)*(ch+g),op=encajar(im,x,y,cw,ch,o);if(op)pags.at(-1).push(op);if(o.guias)pags.at(-1).push({t:"rec",x,y,w:cw,h:ch,g:.15,disc:true,col:"#888"})});
  return{w,h,mg,pags:pags.length?pags:[[]],porPag:c*f,marco:[cw,ch]}}

 async function dibujar(doc,i,dpi,{gris=false,girar=false,ajuste=null,fondo="#fff",lienzo}={}){
  const e=dpi/25.4,c=lienzo||document.createElement("canvas"),W=Math.round(doc.w*e),H=Math.round(doc.h*e);c.width=girar?H:W;c.height=girar?W:H;const x=c.getContext("2d",{willReadFrequently:true});
  x.fillStyle=fondo;x.fillRect(0,0,c.width,c.height);if(girar){x.translate(H,0);x.rotate(Math.PI/2)}
  const t=doc.tx||{dx:0,dy:0,e:1},X=v=>((v-doc.w/2)*t.e+doc.w/2+t.dx)*e,Y=v=>((v-doc.h/2)*t.e+doc.h/2+t.dy)*e,S=v=>v*t.e*e;
  const piezas=new Map(),fl=[];if(ajuste){if(ajuste.brillo!==100)fl.push(`brightness(${ajuste.brillo}%)`);if(ajuste.contraste!==100)fl.push(`contrast(${ajuste.contraste}%)`);if(ajuste.sat!==100)fl.push(`saturate(${ajuste.sat}%)`)}if(gris)fl.push("grayscale(1)");
  x.imageSmoothingQuality="high";
  for(const o of doc.pags[i]){x.save();
   if(o.t==="txt"){x.font=`${o.b?"bold ":""}${S(o.s)}px ${F}`;x.textAlign=o.al==="c"?"center":o.al==="d"?"right":"left";x.fillStyle=gris&&o.col!=="#fff"?"#000":o.col;x.fillText(o.txt,X(o.x),Y(o.y))}
   else if(o.t==="lin"||o.t==="rec"){x.strokeStyle=o.col||"#000";x.lineWidth=Math.max(1,S(o.g));if(o.disc)x.setLineDash([S(1),S(1)]);x.beginPath();if(o.t==="lin"){x.moveTo(X(o.x1),Y(o.y1));x.lineTo(X(o.x2),Y(o.y2))}else x.rect(X(o.x),Y(o.y),S(o.w),S(o.h));x.stroke()}
   else if(o.t==="caja"){x.fillStyle=o.col;x.fillRect(X(o.x),Y(o.y),S(o.w),S(o.h))}
   else if(o.t==="img"){if(fl.length)x.filter=fl.join(" ");x.drawImage(o.im,o.sx,o.sy,o.sw,o.sh,X(o.x),Y(o.y),S(o.w),S(o.h))}
   else if(o.t==="pdf"){const v0=o.pag.getViewport({scale:1,rotation:(o.pag.rotate+(o.rot||0))%360}),v=o.pag.getViewport({scale:S(o.w)/v0.width,rotation:(o.pag.rotate+(o.rot||0))%360}),k=document.createElement("canvas");k.width=Math.max(1,Math.round(v.width));k.height=Math.max(1,Math.round(v.height));await o.pag.render({canvas:k,canvasContext:k.getContext("2d"),viewport:v,intent:"print"}).promise;if(fl.length)x.filter=fl.join(" ");x.drawImage(k,X(o.x),Y(o.y),S(o.w),S(o.h))}
   // Página del Centro PRO: se dibuja una vez y se repite. Las posiciones caen en puntos enteros para no perder nitidez.
   else if(o.t==="fn"){const W=Math.max(1,Math.round(S(o.r?o.h:o.w))),H=Math.max(1,Math.round(S(o.r?o.w:o.h))),px=Math.round(X(o.x)),py=Math.round(Y(o.y));if(o.linea){x.translate(px,py);o.pinta(x,S(1))}else{const k=o.clave+W+"x"+H;let z=piezas.get(k);if(!z){z=document.createElement("canvas");z.width=W;z.height=H;const y=z.getContext("2d");y.scale(W/(o.pw*e),H/(o.ph*e));o.pinta(y,e);if(piezas.size>12)piezas.clear();piezas.set(k,z)}if(fl.length)x.filter=fl.join(" ");if(o.r){x.translate(px+H,py);x.rotate(Math.PI/2);x.drawImage(z,0,0)}else x.drawImage(z,px,py)}}
   x.restore()}
  return c}
 return{Flujo,fotos,encajar,dibujar,ancho,partir}
})();
