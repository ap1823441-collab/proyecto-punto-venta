"use strict";
/* Códigos de barras: genera Code 128 y EAN-13, y lee EAN-13, UPC-A, EAN-8 y Code 128 de una imagen. */
const Barras=(()=>{
 const L=["3211","2221","2122","1411","1132","1231","1114","1312","1213","3112"],G=L.map(x=>[...x].reverse().join("")),PAR=["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];
 const C="212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232".match(/.{6}/g).concat("2331112"),INV=new Map(C.map((x,i)=>[x,i]));
 const control=t=>{let s=0;[...t].reverse().forEach((c,i)=>s+=+c*(i%2?1:3));return(10-s%10)%10};
 const valido=t=>/^\d+$/.test(t)&&control(t.slice(0,-1))===+t.at(-1);
 // Devuelve los anchos alternados barra/espacio, empezando con barra.
 function ean13(t){let r="111";const p=PAR[+t[0]];for(let i=1;i<7;i++)r+=(p[i-1]==="L"?L:G)[+t[i]];r+="11111";for(let i=7;i<13;i++)r+=L[+t[i]];return r+"111"}
 function c128(t){const v=[104,...[...t].map(c=>c.charCodeAt(0)-32)];v.push(v.reduce((a,x,i)=>a+x*(i||1),0)%103,106);return v.map(x=>C[x]).join("")}
 function crear(t){t=String(t);if(/^\d{12}$/.test(t)&&valido(t))t="0"+t;if(/^\d{13}$/.test(t)&&valido(t))return ean13(t);return/^[\x20-\x7e]{1,30}$/.test(t)?c128(t):null}
 const dist=(a,i,pat,mod)=>{let e=0,m=0;for(let k=0;k<pat.length;k++){const d=Math.abs(a[i+k]/mod-pat[k]);e+=d;m=Math.max(m,d)}return m>.85?9:e/pat.length};
 const suma=(a,i,n)=>{let s=0;for(let k=0;k<n;k++)s+=a[i+k];return s};
 const digito=(a,i,g)=>{const mod=suma(a,i,4)/7;let b=9,d=-1,t="L";for(let k=0;k<10;k++){let x=dist(a,i,L[k],mod);if(x<b)[b,d,t]=[x,k,"L"];if(g){x=dist(a,i,G[k],mod);if(x<b)[b,d,t]=[x,k,"G"]}}return b<.38?[d,t]:null};
 function leeEAN(a,i,n){const mod=suma(a,i,3)/3;if(dist(a,i,"111",mod)>.45||a[i-1]<mod*4)return null;let p=i+3,t="",par="";for(let k=0;k<n;k++){const d=digito(a,p,n===6);if(!d)return null;t+=d[0];par+=d[1];p+=4}if(dist(a,p,"11111",suma(a,p,5)/5)>.5)return null;p+=5;for(let k=0;k<n;k++){const d=digito(a,p,false);if(!d)return null;t+=d[0];p+=4}if(dist(a,p,"111",mod)>.7||!(a[p+3]>=mod*3))return null;
  if(n===6){const f=PAR.indexOf(par);if(f<0)return null;t=f+t}return valido(t)?t:null}
 function leeC128(a,i){let p=i,v=[];for(;p+6<=a.length;p+=6){const mod=suma(a,p,6)/11;let b=9,d=-1;for(let k=0;k<106;k++){const x=dist(a,p,C[k],mod);if(x<b)[b,d]=[x,k]}if(!v.length&&(d<103||b>.35||a[i-1]<mod*5))return null;if(p+7<=a.length&&dist(a,p,C[106],suma(a,p,7)/13)<.35&&v.length>2){const c=v.pop();if(v.reduce((s,x,k)=>s+x*(k||1),0)%103!==c)return null;return texto(v)}if(b>.4)return null;v.push(d)}return null}
 function texto(v){let m=v[0],r="";for(const x of v.slice(1)){if(x===99&&m!==105){m=105;continue}if(x===100&&m!==104){m=104;continue}if(x===101&&m!==103){m=103;continue}if(m===105){if(x<100)r+=String(x).padStart(2,"0")}else if(x<96){r+=m===103&&x>63?"":String.fromCharCode(x+32)}}return r||null}
 function fila(px,w,y,grosor,h){const l=new Float32Array(w);for(let k=-grosor;k<=grosor;k++){const o=Math.min(h-1,Math.max(0,y+k))*w*4;for(let x=0;x<w;x++)l[x]+=px[o+x*4]*.3+px[o+x*4+1]*.59+px[o+x*4+2]*.11}
  // Umbral local: tolera sombras. Los bordes se calculan con fracción de pixel.
  const R=Math.max(12,w>>5),runs=[];const lo=new Float32Array(w),hi=new Float32Array(w),B=R;for(let b=0;b*B<w;b++){let a=1e9,z=-1;for(let x=b*B;x<Math.min(w,(b+1)*B);x++){a=Math.min(a,l[x]);z=Math.max(z,l[x])}for(let x=b*B;x<Math.min(w,(b+1)*B);x++){lo[x]=a;hi[x]=z}}
  const u=x=>{const a=Math.min(lo[Math.max(0,x-B)],lo[x],lo[Math.min(w-1,x+B)]),z=Math.max(hi[Math.max(0,x-B)],hi[x],hi[Math.min(w-1,x+B)]);return z-a<18*(2*grosor+1)?a-1:(a+z)/2};let neg=false,ini=0,ua=u(0);for(let x=1;x<w;x++){const t=u(x),n=l[x]<t;if(n!==neg){const a=l[x-1]-ua,b=l[x]-t,p=a===b?x:x-1+Math.min(1,Math.max(0,a/(a-b)));runs.push(p-ini);ini=p;neg=n}ua=t}runs.push(w-ini);return runs}
 // Lee varias líneas de la imagen, en los dos sentidos. Pide que dos líneas coincidan.
 function leer({data,width:w,height:h}){const v=new Map();for(let k=0;k<25;k++){const y=Math.round(h*(.5+(k%2?-1:1)*Math.ceil(k/2)*.034));if(y<0||y>=h)continue;const a=fila(data,w,y,1,h);for(const r of[a,a.slice().reverse()]){for(let i=1;i<r.length-24;i+=2){const t=leeEAN(r,i,6)||(r.length-i>=43?leeEAN(r,i,4):null)||leeC128(r,i);if(t){const n=(v.get(t)||0)+1;if(n>1)return t.length===13&&t[0]==="0"?t.slice(1):t;v.set(t,n);break}}}}return null}
 // Dibuja el código dentro de un marco en milímetros, como instrucciones del motor de páginas.
 function dibujar(p,t,x,y,w,h){const r=crear(t);if(!r)return false;const n=[...r].reduce((a,c)=>a+ +c,0)+20,e=w/n;if(e<.19)return false;let q=x+10*e;[...r].forEach((c,i)=>{if(!(i%2))p.push({t:"caja",x:q,y,w:c*e,h,col:"#000"});q+=c*e});return true}
 return{crear,leer,dibujar,valido,control}
})();
