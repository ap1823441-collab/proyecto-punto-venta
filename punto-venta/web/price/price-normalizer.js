"use strict";
/* Entiende textos: nombres, variantes, piezas por paquete, medidas e importes. No toca la pantalla ni los datos guardados. */
const PriceNormalizer=(()=>{
 const DIA=864e5,r2=x=>Math.round((x+Number.EPSILON)*100)/100,num=x=>Number.isFinite(+x)?+x:0;
 // ---------- Texto ----------
 const VACIAS=new Set("de del la el los las con para por y e en un una unos unas al pza pzas pieza piezas".split(" "));
 const raiz=t=>/\d/.test(t)||t.length<4?t:t.replace(/ces$/,"z").replace(/([lrnd])es$/,"$1").replace(/s$/,"");
 const norma=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/(\d+)\s*(?:hojas?|hjs?|hj|h)\b/g,"$1h").replace(/(\d+)\s*(ml|mm|cm|gr?|kg|lts?|pzs?|m|oz)\b/g,(x,n,u)=>n+u.replace(/^gr$/,"g").replace(/^lts?$/,"l").replace(/^pzs?$/,"pz")).replace(/[^a-z0-9.]+/g," ").replace(/\.(?!\d)|(?<!\d)\./g," ").replace(/\s+/g," ").trim();
 const fichas=s=>[...new Set(norma(s).split(" ").filter(t=>t&&!VACIAS.has(t)).map(raiz))];
 const pares=s=>{const r=[];for(let i=0;i<s.length-1;i++)r.push(s.slice(i,i+2));return r};
 function parecido(a,b){if(a===b)return 1;if(/\d/.test(a)||/\d/.test(b))return 0;const c=Math.min(a.length,b.length);if(c>=3&&(a.startsWith(b)||b.startsWith(a)))return.85;if(c<4)return 0;const x=pares(a),y=pares(b).slice();let n=0;for(const p of x){const i=y.indexOf(p);if(i>=0){n++;y.splice(i,1)}}const d=2*n/(x.length+pares(b).length);return Math.max(d>=.6?d*.95:0,c>4&&Math.abs(a.length-b.length)<3?errores(a,b):0)}
 // Letras cambiadas, de más, de menos o volteadas.
 function errores(a,b){let p2=[],p1=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const p=[i];for(let j=1;j<=b.length;j++){p[j]=Math.min(p1[j]+1,p[j-1]+1,p1[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])p[j]=Math.min(p[j],p2[j-2]+1)}p2=p1;p1=p}const v=1-p1[b.length]/Math.max(a.length,b.length);return v>=.72?v:0}
 // Parecido entre dos nombres, de 0 a 1. «100 hojas» y «200 hojas» nunca son el mismo producto.
 const similar=(a,b)=>similarF(fichas(a),fichas(b));
 function similarF(A,B){if(!A.length||!B.length)return 0;const nu=l=>l.filter(t=>/\d/.test(t)),na=nu(A),nb=nu(B);let s=0;const libres=B.slice();for(const t of A){let m=0,k=-1;libres.forEach((u,i)=>{const p=parecido(t,u);if(p>m){m=p;k=i}});if(k>=0){s+=m;libres.splice(k,1)}}const r=2*s/(A.length+B.length);if(r>.5&&choque(A,B))return .5;return na.length&&nb.length&&(na.some(t=>!nb.includes(t))&&nb.some(t=>!na.includes(t)))?Math.min(r,.5):r}
 const codigo=c=>{const t=String(c??"").trim().replace(/[\s-]/g,"").toUpperCase();return/^\d{12}$/.test(t)?"0"+t:t};
 // ---------- Variantes que no son el mismo producto ----------
 const GRUPOS=[["rayado",[["raya","rayado","renglon"],["cuadro","cuadriculado","cuadricula"]]],["cuadro",[["c5"],["c7"]]],["color",["azul","rojo","negro","verde","amarillo","morado","rosa","blanco","naranja","cafe","gris","dorado","plateado"].map(x=>[x,x.replace(/o$/,"a")])],["tamaño de hoja",[["carta"],["oficio"],["a4"]]],["formato",[["profesional"],["italiana"],["francesa"]]],["tamaño",[["chico","pequeno"],["mediano"],["grande"]]],["punto",[["fino"],["medio"],["grueso"]]],["dureza",[["hb"],["2b"],["4b"],["6b"],["2h"]]],["punta",[["roma"],["pico","puntiaguda"]]]];
 const enGrupo=(F,g)=>g.map((l,i)=>l.some(x=>F.includes(x))?i:-1).filter(i=>i>=0);
 function choque(A,B){for(const[t,g]of GRUPOS){const a=enGrupo(A,g),b=enGrupo(B,g);if(a.length&&b.length&&!a.some(x=>b.includes(x)))return t}return""}

 // ---------- Presentación: cuántas piezas trae y cuánto mide cada una ----------
 const CONJ=/\b(colores|crayones|crayolas|acuarelas|plumones|gises|plastilinas?|temperas|fichas|clips|chinches|tachuelas|grapas|ligas|sobres|etiquetas)\b/,CUENTA="piezas?|pzas?|pz|pzs|unidades|uds?|cuadernos|libretas|lapices|plumas|boligrafos|marcadores|gomas|borradores|paquetes|rollos|blocks?|blocs?|tijeras|reglas|folders?|carpetas|botes|frascos|tubos|barras|sacapuntas|correctores|cintas";
 const NUM={dos:2,tres:3,cuatro:4,cinco:5,seis:6,ocho:8,diez:10,doce:12,veinte:20};
 // Devuelve {piezas, medida, um, conj}. um: kg, l o m por pieza. Si no lo dice, son 1 pieza y sin medida.
 function presentacion(t){t=String(t??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/(\d),(\d{3})\b/g,"$1$2").replace(/\b(dos|tres|cuatro|cinco|seis|ocho|diez|doce|veinte)\b/g,x=>NUM[x]);let n=1,m,conj="";
  const p=(r)=>{m=t.match(r);return m?+m[1]:0},doc=/\bmedia docena\b/.test(t)?6:p(/\b(\d+)\s*docenas\b/)*12||(/\bdocena\b/.test(t)?12:0),gr=/\bgruesa\b/.test(t)?144:0;
  const cu=p(new RegExp("\\b(\\d+)\\s*(?:"+CUENTA+")\\b")),caja=p(/\b(?:caja|paquete|paq|pack|bolsa|blister|juego|set|kit|display|bulto|tira|carton|exhibidor|estuche|bote)\s*(?:con|de|c\/|x|\*)?\s*(\d+)\b(?!\s*(?:hojas?|hjs?|h\b|colores|mm|cm|m\b|mts?|ml|l\b|lt|g\b|gr|kg|pulg|x|\.\d))/),con=p(/(?:\bcon|\bc\/|\bx)\s*(\d+)\b(?!\s*(?:hojas?|hjs?|h\b|colores|mm|cm|m\b|mts?|ml|l\b|lt|g\b|gr|kg|x|pulg|\.\d))/),pk=p(/\b(\d+)\s*-?\s*(?:pack|pk)\b/);
  const dim=/\d\s*(?:cm|mm)?\s*x\s*\d/.test(t),v=doc||gr||pk||cu||caja||(dim?0:con);
  // «24 colores» o «100 clips» describen el producto; «paquete de 3 cajas de colores» sí son 3.
  if(CONJ.test(t)&&!doc&&!gr&&!pk){const varias=p(/\b(\d+)\s*(?:cajas|paquetes|estuches|juegos|sets|blocks?)\b/);if(varias)n=varias;else if(v)conj=v}else if(v)n=v;
  if(!(n>=1&&n<=20000))n=1;let medida=0,um="";const papel=/\b(papel|hojas?|cartulina|opalina|bond|couche)\b/.test(t),F=[[/(\d+(?:\.\d+)?)\s*(?:kgs?|kilos?|kilogramos?)\b/,"kg",1],[/(\d+(?:\.\d+)?)\s*(?:lts?|l|litros?)\b/,"l",1],[/(\d+(?:\.\d+)?)\s*(?:ml|mililitros?)\b/,"l",.001],[/(\d+(?:\.\d+)?)\s*(?:grs?|g|gramos?)\b/,"kg",.001,papel],[/(\d+(?:\.\d+)?)\s*(?:mts?|m|metros?)\b/,"m",1]];
  for(const[r,u,k,no]of F){m=no?null:t.match(r);if(m&&+m[1]>0){medida=Math.round(+m[1]*k*1e6)/1e6;um=u;break}}
  return{piezas:n,medida,um,conj}}
 // ---------- ¿Es lo que busco? ----------
 // Compara lo pedido con el título publicado y explica por qué. nivel: alta, media o baja.
 function coincide(pedido,titulo){const A=fichas(pedido),B=fichas(titulo);if(!B.length)return{p:.65,nivel:"media",por:["No dice el nombre exacto"]};if(!A.length)return{p:.65,nivel:"media",por:["Sin nombre para comparar"]};const esta=A.map(t=>Math.max(0,...B.map(u=>parecido(t,u)))),si=A.filter((t,i)=>esta[i]>=.8),no=A.filter((t,i)=>esta[i]<.8);let p=esta.reduce((a,b)=>a+b,0)/A.length*.88+similarF(A,B)*.12;const por=[],x=choque(A,B),na=A.filter(t=>/^\d/.test(t)),nb=B.filter(t=>/^\d/.test(t)),un=t=>t.replace(/^[\d.]+/,""),dif=na.filter(t=>!nb.includes(t)&&nb.some(u=>un(u)&&un(u)===un(t)));
  if(si.length)por.push("Coincide: "+si.join(", "));if(x){p=Math.min(p,.4);por.push("Es otro "+x)}if(dif.length){p=Math.min(p,.4);por.push("Otra medida: pediste "+dif.join(", "))}if(no.length)por.push("No dice: "+no.join(", "));return{p:Math.round(p*100)/100,nivel:p>=.85?"alta":p>=.62?"media":"baja",por}}
 // ---------- Importes ----------
 function importe(t){if(typeof t==="number")return Number.isFinite(t)&&t>=0&&t<=1e7?r2(t):NaN;const s=String(t??"").replace(/mxn|pesos|m\.?n\.?|\$|\s/gi,"");if(!/^\d{1,3}(,\d{3})+(\.\d+)?$|^\d+(\.\d+)?$/.test(s))return NaN;const n=+s.replace(/,/g,"");return n<=1e7?r2(n):NaN}
 return{DIA,r2,num,norma,fichas,parecido,similar,similarF,choque,codigo,presentacion,coincide,importe}
})();
if(typeof module!=="undefined")module.exports=PriceNormalizer;
