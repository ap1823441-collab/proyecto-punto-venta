"use strict";
/* Medidas físicas. Todo el Centro PRO guarda milímetros; las unidades solo cambian cómo se escriben. No toca la pantalla. */
const ProMed=(()=>{
 const UN={mm:["Milímetros",1,1],cm:["Centímetros",10,2],in:["Pulgadas",25.4,3]};
 const HOJAS={carta:["Carta",215.9,279.4],oficio:["Oficio",215.9,355.6],oficiomx:["Oficio mexicano",215.9,340],a4:["A4",210,297],a3:["A3",297,420],tabloide:["Tabloide",279.4,431.8],media:["Media carta",139.7,215.9],foto4:["Foto 4 × 6 pulgadas",101.6,152.4],foto5:["Foto 5 × 7 pulgadas",127,177.8],cred:["Credencial",85.6,54]};
 const r2=x=>Math.round((x+Number.EPSILON)*100)/100,a=(mm,u="mm")=>+(mm/UN[u][1]).toFixed(UN[u][2]),de=(v,u="mm")=>{const n=parseFloat(String(v).replace(",","."));return Number.isFinite(n)?n*UN[u][1]:NaN};
 const texto=(w,h,u="cm")=>`${a(w,u)} × ${a(h,u)} ${u==="in"?"pulg":u}`;
 // Reconoce el tamaño aunque esté acostado.
 const cual=(w,h)=>Object.keys(HOJAS).find(k=>{const[,x,y]=HOJAS[k];return Math.abs(x-w)<.6&&Math.abs(y-h)<.6||Math.abs(y-w)<.6&&Math.abs(x-h)<.6})||"";
 const nombre=(w,h)=>{const k=cual(w,h);return k?HOJAS[k][0]:texto(w,h)};
 // Lugares para piezas iguales en una hoja. Prueba derechas, giradas y combinadas, y se queda con la que rinde más.
 function lugares({w,h,mg=0,sep=0,girar=true},pw,ph){const A=w-2*mg,B=h-2*mg,cab=(t,p)=>Math.max(0,Math.floor((t+sep+.05)/(p+sep)));
  const reja=(x0,y0,an,al,r)=>{const cw=r?ph:pw,ch=r?pw:ph,c=cab(an,cw),f=cab(al,ch),L=[];for(let j=0;j<f;j++)for(let i=0;i<c;i++)L.push({x:x0+i*(cw+sep),y:y0+j*(ch+sep),w:cw,h:ch,r:r?90:0});return{L,an:c?c*(cw+sep)-sep:0,al:f?f*(ch+sep)-sep:0,c,f}};
  let ops=[reja(0,0,A,B,0)];
  if(girar&&Math.abs(pw-ph)>.05){ops.push(reja(0,0,A,B,1));
   for(const r of[0,1]){const cw=r?ph:pw,ch=r?pw:ph,C=cab(A,cw),F=cab(B,ch);
    for(let f=1;f<F;f++){const p=reja(0,0,A,f*(ch+sep)-sep,r),y=f*(ch+sep),q=reja(0,y,A,B-y,1-r);if(q.L.length)ops.push({L:[...p.L,...q.L],an:Math.max(p.an,q.an),al:y+q.al})}
    for(let c=1;c<C;c++){const p=reja(0,0,c*(cw+sep)-sep,B,r),x=c*(cw+sep),q=reja(x,0,A-x,B,1-r);if(q.L.length)ops.push({L:[...p.L,...q.L],an:x+q.an,al:Math.max(p.al,q.al)})}}}
  const m=ops.reduce((x,y)=>y.L.length>x.L.length?y:x),dx=mg+(A-m.an)/2,dy=mg+(B-m.al)/2;return m.L.map(o=>({...o,x:o.x+dx,y:o.y+dy}))}
 // «1-3, 5» → [0,1,2,4]. Vacío significa todas.
 function rango(t,n){t=String(t||"").trim();if(!t)return[...Array(n).keys()];const r=[];for(const p of t.split(/[,;\s]+/).filter(Boolean)){const x=p.match(/^(\d+)(?:-(\d+))?$/);if(!x)throw new Error("Escribe las páginas así: 1-3, 5");let[a,b]=[+x[1],+(x[2]||x[1])];if(a<1||b>n||a>b)throw new Error(`Este trabajo tiene ${n} página${n===1?"":"s"}.`);for(;a<=b;a++)if(!r.includes(a-1))r.push(a-1)}return r}
 return{UN,HOJAS,r2,a,de,texto,cual,nombre,lugares,rango}
})();
if(typeof module!=="undefined")module.exports=ProMed;
