"use strict";
/* Modelo del proyecto: páginas, capas, grupos, orden, alineación, deshacer y validación de archivos importados. No toca la pantalla. */
const ProMod=(()=>{
 const id=()=>Math.random().toString(36).slice(2,8)+Date.now().toString(36).slice(-3),cop=x=>JSON.parse(JSON.stringify(x)),nu=(v,a,b,d=0)=>Number.isFinite(+v)?Math.min(b,Math.max(a,+v)):d,st=(v,n=200)=>String(v??"").slice(0,n),color=(v,d="#0f1b2d")=>/^#[0-9a-f]{3,8}$/i.test(v)?v:d;
 const NOM={txt:"Texto",img:"Imagen",fig:"Figura",lin:"Línea",ico:"Icono",qr:"Código QR",bar:"Código de barras",tab:"Tabla",stk:"Sticker"};
 const DEF={txt:{txt:"Escribe aquí",f:"Montserrat",s:24,b:false,i:false,u:false,al:"c",col:"#0f1b2d",int:1.2,borde:null,arco:0},img:{a:"",rec:{x:0,y:0,w:1,h:1},br:100,co:100,sa:100,gris:false,forma:"",borde:null},fig:{k:"rect",red:0,rel:"#1667ff",rel2:"",ang:90,borde:null},lin:{g:1,col:"#0f1b2d",disc:false,punta:false},ico:{k:"estrella",col:"#1667ff",lleno:false},qr:{txt:"https://",col:"#000000",fondo:"#ffffff"},bar:{txt:"123456789012",col:"#000000",ver:true},tab:{filas:[["Producto","Precio"],["",""],["",""]],s:11,col:"#0f1b2d",cab:"#1667ff",cabt:"#ffffff",borde:{c:"#9db0c8",g:.25,disc:false}},stk:{sk:"",lib:""}};
 const FIG={rect:"Rectángulo",redondo:"Redondeado",elipse:"Círculo",tri:"Triángulo",rombo:"Rombo",penta:"Pentágono",hexa:"Hexágono",estrella:"Estrella",corazon:"Corazón",flecha:"Flecha",globo:"Globo",cinta:"Cinta",sello:"Sello",arco:"Media luna",ola:"Ola"};
 // Contornos extra para marcos. No salen en la lista normal de figuras.
 const FORMAS={nube:"Nube",flor:"Flor",ondas:"Ondas",escudo:"Escudo",placa:"Placa",estampilla:"Estampilla",ventana:"Ventana",boleto:"Boleto",osito:"Osito",gota:"Gota"},nomForma=k=>FIG[k]||FORMAS[k]||(/^[ps]\d+$/.test(k)?(k[0]==="p"?"Polígono de ":"Estrella de ")+k.slice(1):"Figura");
 const elemento=(t,x={})=>({id:id(),t,n:x.n||NOM[t],x:20,y:20,w:60,h:30,r:0,op:1,som:null,...cop(DEF[t]),...x});
 const pagina=(x={})=>({id:id(),fondo:"#ffffff",els:[],q:1,...x});
 const nuevo=(x={})=>({v:1,id:"pr"+id(),n:"Diseño sin título",w:215.9,h:279.4,u:"cm",mg:10,forma:"",reja:0,guias:{x:[],y:[]},pags:[pagina()],imp:{},cot:{},cli:"",tipo:"diseno",f:Date.now(),...x});
 const pag=(p,i)=>p.pags[Math.min(p.pags.length-1,Math.max(0,i))];
 // Caja que ocupa un elemento ya girado.
 function caja(e){const a=(e.r||0)*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),w=e.w*c+e.h*s,h=e.w*s+e.h*c;return{x:e.x+(e.w-w)/2,y:e.y+(e.h-h)/2,w,h}}
 const union=E=>{const C=E.map(caja),x=Math.min(...C.map(c=>c.x)),y=Math.min(...C.map(c=>c.y));return{x,y,w:Math.max(...C.map(c=>c.x+c.w))-x,h:Math.max(...C.map(c=>c.y+c.h))-y}};
 // Al tocar un elemento agrupado se elige todo su grupo.
 const conGrupo=(P,ids)=>{const g=new Set(P.els.filter(e=>ids.includes(e.id)&&e.g).map(e=>e.g));return P.els.filter(e=>ids.includes(e.id)||e.g&&g.has(e.g)).map(e=>e.id)};
 function agrupar(P,ids){const L=P.els.filter(e=>ids.includes(e.id));if(L.length<2)return null;const g="g"+id(),top=P.els.indexOf(L.at(-1)),ant=P.els.slice(0,top+1).filter(e=>!ids.includes(e.id)),des=P.els.slice(top+1);L.forEach(e=>e.g=g);P.els=[...ant,...L,...des];return g}
 const desagrupar=(P,ids)=>P.els.forEach(e=>{if(ids.includes(e.id))delete e.g});
 // d: 1 sube, -1 baja, Infinity al frente, -Infinity al fondo. Un grupo se mueve completo.
 function orden(P,ids,d){const S=P.els.filter(e=>ids.includes(e.id)),R=P.els.filter(e=>!ids.includes(e.id));if(!S.length||!R.length)return;let k=R.filter(e=>P.els.indexOf(e)<P.els.indexOf(d>0?S.at(-1):S[0])).length;
  if(d===Infinity)k=R.length;else if(d===-Infinity)k=0;else{const g=(d>0?R[k]:R[k-1])?.g;k+=d;if(g)while(d>0?R[k]?.g===g:R[k-1]?.g===g)k+=d}k=Math.min(R.length,Math.max(0,k));P.els=[...R.slice(0,k),...S,...R.slice(k)]}
 // Pone las capas en el lugar de otra (arrastrar en la lista de capas).
 function llevar(P,ids,sobre,encima){const S=P.els.filter(e=>ids.includes(e.id)),R=P.els.filter(e=>!ids.includes(e.id)),k=R.findIndex(e=>e.id===sobre);if(k<0||!S.length)return;P.els=[...R.slice(0,k+(encima?1:0)),...S,...R.slice(k+(encima?1:0))]}
 function mover(E,dx,dy){E.forEach(e=>{if(!e.bl){e.x+=dx;e.y+=dy}})}
 // a: izq, cx, der, arr, cy, aba. Con un solo objeto se alinea contra la hoja.
 function alinear(p,P,ids,a){const U=unidades(P,ids),M=U.length>1?union(U.flat()):{x:0,y:0,w:p.w,h:p.h};for(const g of U){const c=union(g),dx=a==="izq"?M.x-c.x:a==="cx"?M.x+(M.w-c.w)/2-c.x:a==="der"?M.x+M.w-c.w-c.x:0,dy=a==="arr"?M.y-c.y:a==="cy"?M.y+(M.h-c.h)/2-c.y:a==="aba"?M.y+M.h-c.h-c.y:0;mover(g,dx,dy)}}
 const unidades=(P,ids)=>{const G=new Map();for(const e of P.els)if(ids.includes(e.id)){const k=e.g||e.id;if(!G.has(k))G.set(k,[]);G.get(k).push(e)}return[...G.values()]};
 function distribuir(P,ids,eje){const U=unidades(P,ids).map(g=>({g,c:union(g)})),k=eje==="x"?"x":"y",t=eje==="x"?"w":"h";if(U.length<3)return false;U.sort((a,b)=>a.c[k]-b.c[k]);const ini=U[0].c[k],fin=U.at(-1).c[k]+U.at(-1).c[t],hue=(fin-ini-U.reduce((s,u)=>s+u.c[t],0))/(U.length-1);let v=ini;for(const u of U){mover(u.g,eje==="x"?v-u.c.x:0,eje==="x"?0:v-u.c.y);v+=u.c[t]+hue}return true}
 function duplicar(P,ids,d=5){const G={},S=P.els.filter(e=>ids.includes(e.id)).map(e=>{const c=cop(e);c.id=id();if(e.g)c.g=G[e.g]??="g"+id();c.x+=d;c.y+=d;delete c.bl;return c});P.els.push(...S);return S.map(e=>e.id)}
 const escalar=(E,f,ox,oy)=>E.forEach(e=>{const cx=ox+(e.x+e.w/2-ox)*f,cy=oy+(e.y+e.h/2-oy)*f;e.w*=f;e.h*=f;e.x=cx-e.w/2;e.y=cy-e.h/2;if(e.s)e.s=Math.max(1,e.s*f);if(e.t==="lin")e.g*=f;if(e.red)e.red*=f;if(e.borde)e.borde.g*=f});
 // Diseños de sticker. No cambian después de crearse: la hoja solo apunta a uno, así editar la biblioteca nunca altera un documento.
 const DIS=new Map(),diseno=k=>DIS.get(k),usados=p=>[...new Set(p.pags.flatMap(g=>g.els.filter(e=>e.t==="stk").map(e=>e.sk)))],registra=d=>{d.id??="d"+id();if(!DIS.has(d.id))DIS.set(d.id,d);return DIS.get(d.id)};
 // Pone dentro del proyecto los diseños que usa, para guardarlo o mandarlo completo.
 const empaca=p=>{const L=usados(p).map(diseno).filter(Boolean);if(L.length)p.dis=cop(L);else delete p.dis;return p};
 const CORTES={circulo:"Círculo",corazon:"Corazón","":"Cuadrado o rectángulo",redondo:"Esquinas redondas",estrella:"Estrella",hexa:"Hexágono",flor:"Flor",nube:"Nube",escudo:"Escudo",ondas:"Ondas",sello:"Sello",osito:"Osito",silueta:"La forma del dibujo"},corte=c=>c&&typeof c==="object"?{b:nu(c.b,0,20),c:color(c.c,"#ffffff"),g:!!c.g}:null;
 // Deshacer y rehacer. Guarda el diseño completo sin las fotos, que van aparte.
 class Historia{constructor(p,tope=120){this.p=p;this.tope=tope;this.L=[this.foto()];this.i=0}
  foto(){const{w,h,forma,guias,mg,pags,corte}=this.p;return JSON.stringify({w,h,forma,guias,mg,pags,corte})}
  guarda(){const s=this.foto();if(s===this.L[this.i])return false;this.L=this.L.slice(0,this.i+1);this.L.push(s);if(this.L.length>this.tope)this.L.shift();this.i=this.L.length-1;return true}
  ir(d){const k=this.i+d;if(k<0||k>=this.L.length)return false;this.i=k;Object.assign(this.p,JSON.parse(this.L[k]));return true}
  get atras(){return this.i>0}get adelante(){return this.i<this.L.length-1}}
 // Revisa un proyecto que viene de un archivo: solo pasan campos conocidos y con valores posibles.
 function validar(x){if(!x||typeof x!=="object"||!Array.isArray(x.pags)||!x.pags.length)throw new Error("Ese archivo no es un proyecto de PALOMINA.");const borde=b=>b&&typeof b==="object"?{c:color(b.c),g:nu(b.g,0,50,.5),disc:!!b.disc}:null;
  const el=e=>{if(!e||!DEF[e.t])return null;const b={id:/^\w{1,24}$/.test(e.id)?e.id:id(),t:e.t,n:st(e.n||NOM[e.t],60),x:nu(e.x,-5000,5000),y:nu(e.y,-5000,5000),w:nu(e.w,.2,5000,20),h:nu(e.h,.2,5000,20),r:nu(e.r,-3600,3600),op:nu(e.op,0,1,1),som:e.som?{x:nu(e.som.x,-50,50,1),y:nu(e.som.y,-50,50,1),b:nu(e.som.b,0,50,2),c:color(e.som.c,"#00000066")}:null};if(e.bl)b.bl=true;if(e.oc)b.oc=true;if(e.marco)b.marco=st(e.marco,60);if(e.fijo)b.fijo=true;if(/^\w{1,24}$/.test(e.serie||""))b.serie=e.serie;if(e.deco&&typeof e.deco==="object")b.deco={k:st(e.deco.k,12),c:color(e.deco.c,"#1667ff"),c2:color(e.deco.c2,"#ffffff"),e:st(e.deco.e,40)};if(/^\w{1,24}$/.test(e.g||""))b.g=e.g;
   for(const[k,d]of Object.entries(DEF[e.t])){const v=e[k];b[k]=k==="borde"?borde(v):k==="rec"?{x:nu(v?.x,0,1),y:nu(v?.y,0,1),w:nu(v?.w,.001,1,1),h:nu(v?.h,.001,1,1)}:k==="filas"?(Array.isArray(v)?v:d).slice(0,100).map(f=>(Array.isArray(f)?f:[]).slice(0,30).map(c=>st(c,300))):typeof d==="boolean"?!!v:typeof d==="number"?nu(v,-1e4,1e4,d):/^(col|cab|cabt|fondo|rel)$/.test(k)?(v===""?"":color(v,d)):k==="rel2"?(v?color(v,""):""):st(v??d,k==="txt"?4000:80)}
   if(e.t==="tab"&&!b.filas.length)b.filas=cop(DEF.tab.filas);return b};
  const p=nuevo({n:st(x.n||"Proyecto importado",80),w:nu(x.w,10,2000,215.9),h:nu(x.h,10,2000,279.4),u:["mm","cm","in"].includes(x.u)?x.u:"cm",mg:nu(x.mg,0,100,10),forma:["circulo","redondo"].includes(x.forma)||x.tipo==="sticker"&&(CORTES[x.forma]||/^[ps]\d{1,2}$/.test(x.forma))?x.forma:"",reja:nu(x.reja,0,100),guias:{x:(x.guias?.x||[]).slice(0,60).map(v=>nu(v,-1e3,3e3)),y:(x.guias?.y||[]).slice(0,60).map(v=>nu(v,-1e3,3e3))},cli:st(x.cli,60),tipo:["diseno","foto","sticker"].includes(x.tipo)?x.tipo:"diseno",imp:x.imp&&typeof x.imp==="object"?cop(x.imp):{},cot:x.cot&&typeof x.cot==="object"?cop(x.cot):{}});
  p.pags=x.pags.slice(0,300).map(g=>pagina({fondo:g?.fondo===""?"":color(g?.fondo,"#ffffff"),q:Math.floor(nu(g?.q,1,5000,1)),els:(Array.isArray(g?.els)?g.els:[]).slice(0,2000).map(el).filter(Boolean)}));if(corte(x.corte))p.corte=corte(x.corte);
  for(const d of (Array.isArray(x.dis)?x.dis:[]).slice(0,300))if(/^\w{1,24}$/.test(d?.id||"")&&!DIS.has(d.id))registra({id:d.id,n:st(d.n||"Sticker",60),w:nu(d.w,5,1000,50),h:nu(d.h,5,1000,50),forma:CORTES[d.forma]||/^[ps]\d{1,2}$/.test(d.forma)?d.forma:"",fondo:d.fondo?color(d.fondo,""):"",corte:corte(d.corte),els:(Array.isArray(d.els)?d.els:[]).slice(0,400).map(el).filter(e=>e&&e.t!=="stk")});return p}
 const recursos=p=>[...new Set([...p.pags,...(p.dis||[]),...usados(p).map(diseno).filter(Boolean)].flatMap(g=>g.els.filter(e=>e.a).map(e=>e.a)))];
 return{NOM,DEF,FIG,FORMAS,nomForma,id,cop,elemento,pagina,nuevo,pag,caja,union,conGrupo,agrupar,desagrupar,orden,llevar,mover,alinear,distribuir,unidades,duplicar,escalar,Historia,validar,recursos,diseno,registra,usados,empaca,CORTES}
})();
if(typeof module!=="undefined")module.exports=ProMod;
