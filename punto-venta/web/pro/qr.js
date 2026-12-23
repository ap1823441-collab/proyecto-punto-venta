"use strict";
/* Genera códigos QR (texto UTF-8, corrección media, versiones 1 a 40). No usa internet. */
const ProQR=(()=>{
 const EC=[0,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28],BL=[0,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49];
 const EXP=new Uint8Array(512),LOG=new Uint8Array(256);for(let i=0,x=1;i<255;i++){EXP[i]=x;LOG[x]=i;x=x<<1^(x&128?0x11d:0)}for(let i=255;i<512;i++)EXP[i]=EXP[i-255];const mul=(a,b)=>a&&b?EXP[LOG[a]+LOG[b]]:0;
 const crudos=v=>{let r=(16*v+128)*v+64;if(v>1){const n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>6)r-=36}return r},cap=v=>Math.floor(crudos(v)/8)-EC[v]*BL[v];
 function resto(d,g){const r=new Uint8Array(g.length);for(const b of d){const f=b^r[0];r.copyWithin(0,1);r[r.length-1]=0;g.forEach((c,i)=>r[i]^=mul(c,f))}return r}
 function gen(n){const r=new Uint8Array(n);r[n-1]=1;let z=1;for(let i=0;i<n;i++){for(let j=0;j<n;j++){r[j]=mul(r[j],z);if(j+1<n)r[j]^=r[j+1]}z=mul(z,2)}return[...r]}
 const alin=(v,T)=>{if(v===1)return[];const n=Math.floor(v/7)+2,s=v===32?26:Math.ceil((v*4+4)/(n*2-2))*2,r=[6];for(let p=T-7;r.length<n;p-=s)r.splice(1,0,p);return r};
 const MAS=[(x,y)=>(x+y)%2,(x,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
 function castigo(M,T){let r=0,osc=0;const lin=f=>{for(let a=0;a<T;a++){let c=-1,n=0,h="";for(let b=0;b<T;b++){const v=f(a,b);h+=v?1:0;if(v===c){n++;if(n===5)r+=3;else if(n>5)r++}else{c=v;n=1}}for(let i=h.indexOf("1011101");i>=0;i=h.indexOf("1011101",i+1))if(h.slice(Math.max(0,i-4),i)==="0000"||h.slice(i+7,i+11)==="0000")r+=40}};lin((a,b)=>M[a][b]);lin((a,b)=>M[b][a]);
  for(let y=0;y<T;y++)for(let x=0;x<T;x++){if(M[y][x])osc++;if(x+1<T&&y+1<T&&M[y][x]===M[y][x+1]&&M[y][x]===M[y+1][x]&&M[y][x]===M[y+1][x+1])r+=3}return r+Math.floor(Math.abs(osc*20-T*T*10)/(T*T))*10}
 // Devuelve la matriz de cuadros (true = oscuro) o null si el texto no cabe.
 function crear(t){const D=new TextEncoder().encode(String(t));if(!D.length)return null;let v=1;while(v<41&&D.length*8+4+(v<10?8:16)>cap(v)*8)v++;if(v>40)return null;const bits=[],pon=(n,l)=>{for(let i=l-1;i>=0;i--)bits.push(n>>>i&1)};pon(4,4);pon(D.length,v<10?8:16);D.forEach(b=>pon(b,8));const C=cap(v)*8;pon(0,Math.min(4,C-bits.length));pon(0,(8-bits.length%8)%8);for(let p=0xec;bits.length<C;p^=0xec^0x11)pon(p,8);
  const by=[];for(let i=0;i<bits.length;i+=8)by.push(parseInt(bits.slice(i,i+8).join(""),2));const n=BL[v],e=EC[v],tot=Math.floor(crudos(v)/8),cortos=n-tot%n,lc=Math.floor(tot/n),g=gen(e),B=[];for(let i=0,k=0;i<n;i++){const d=by.slice(k,k+=lc-e+(i<cortos?0:1));B.push({d,c:resto(d,g)})}
  const F=[];for(let i=0;i<=lc-e;i++)for(const b of B)if(i<b.d.length)F.push(b.d[i]);for(let i=0;i<e;i++)for(const b of B)F.push(b.c[i]);
  const T=v*4+17,M=Array.from({length:T},()=>Array(T).fill(false)),R=Array.from({length:T},()=>Array(T).fill(false)),f=(x,y,o)=>{if(x>=0&&y>=0&&x<T&&y<T){M[y][x]=!!o;R[y][x]=true}};
  for(let i=0;i<T;i++){f(6,i,i%2===0);f(i,6,i%2===0)}for(const[cx,cy]of[[3,3],[T-4,3],[3,T-4]])for(let y=-4;y<5;y++)for(let x=-4;x<5;x++){const d=Math.max(Math.abs(x),Math.abs(y));f(cx+x,cy+y,d!==2&&d!==4)}
  const P=alin(v,T),u=P.length-1;P.forEach((a,i)=>P.forEach((b,j)=>{if(i===0&&j===0||i===0&&j===u||i===u&&j===0)return;for(let y=-2;y<3;y++)for(let x=-2;x<3;x++)f(a+x,b+y,Math.max(Math.abs(x),Math.abs(y))!==1)}));
  const formato=m=>{let r=m;for(let i=0;i<10;i++)r=r<<1^(r>>>9)*0x537;const b=(m<<10|r)^0x5412,k=i=>b>>>i&1;for(let i=0;i<6;i++)f(8,i,k(i));f(8,7,k(6));f(8,8,k(7));f(7,8,k(8));for(let i=9;i<15;i++)f(14-i,8,k(i));for(let i=0;i<8;i++)f(T-1-i,8,k(i));for(let i=8;i<15;i++)f(8,T-15+i,k(i));f(8,T-8,1)};formato(0);
  if(v>6){let r=v;for(let i=0;i<12;i++)r=r<<1^(r>>>11)*0x1f25;const b=v<<12|r;for(let i=0;i<18;i++){const a=T-11+i%3,c=Math.floor(i/3);f(a,c,b>>>i&1);f(c,a,b>>>i&1)}}
  let k=0;for(let d=T-1;d>0;d-=2){if(d===6)d=5;for(let z=0;z<T;z++)for(let j=0;j<2;j++){const x=d-j,y=(d+1&2)?z:T-1-z;if(!R[y][x]&&k<F.length*8){M[y][x]=!!(F[k>>3]>>>7-(k&7)&1);k++}}}
  let mejor=null,bp=Infinity;for(let m=0;m<8;m++){formato(m);const N=M.map((l,y)=>l.map((c,x)=>R[y][x]?c:c!==(MAS[m](x,y)===0))),p=castigo(N,T);if(p<bp){bp=p;mejor=N}}return mejor}
 return{crear}
})();
if(typeof module!=="undefined")module.exports=ProQR;
