"use strict";
/* Usa el módulo de red real del programa (escritorio/red.js), pero 192.168.7.N lleva a 127.0.7.N de este equipo. Así se prueban varias impresoras a la vez sin tocar otra red.
   Los puertos menores a 1024 se cambian porque aquí no hay permiso para abrirlos. Solo se usa en las pruebas. */
const net=require("net"),dgram=require("dgram"),os=require("os"),P={631:6310,443:4430,515:5150,80:8010,161:16100,5353:15353,3702:13702},ida=h=>h.replace(/^192\.168\.7\./,"127.0.7."),oS=net.Socket.prototype.connect,oc=dgram.createSocket;
net.Socket.prototype.connect=function(...a){const o=Array.isArray(a[0])?a[0][0]:a[0];if(o&&/^192\.168\./.test(o.host)){o.host=ida(o.host);o.port=P[o.port]||o.port}return oS.apply(this,a)};
os.networkInterfaces=()=>({wifi:[{family:"IPv4",internal:false,address:"192.168.7.2",netmask:"255.255.255.0"}]});
dgram.createSocket=(...a)=>{const s=oc(...a),env=s.send,on=s.on,bi=s.bind;s.setMulticastInterface=()=>{};s.setMulticastTTL=()=>{};
 s.bind=function(p,h,f){return bi.call(s,p,"0.0.0.0",f)};s.send=(b,p,h,f)=>{const L=h==="192.168.7.255"?Array.from({length:30},(_,i)=>"127.0.7."+(i+1)):h==="224.0.0.251"||h==="239.255.255.250"?["127.0.7.250"]:[ida(h)];for(const x of L)env.call(s,b,P[p]||p,x,f)};
 s.on=function(e,f){return on.call(s,e,e!=="message"?f:(m,r)=>{r.address=r.address.replace(/^127\.0\.7\./,"192.168.7.");f(m,r)})};return s};
const red=require("../escritorio/red"),t=b=>b.toString("base64");
const F={ipp:async(d,b)=>{const r=await red.ipp(d.uri,b,d.ms,d.huella||"");return{datos:t(r.datos),huella:r.huella}},tcp:async(d,b)=>t(await red.tcp(d.host,d.puerto,b,d.lee)),udp:async(d,b)=>(await red.udp({...d,datos:b})).map(x=>({host:x.host,datos:t(x.datos)})),barrer:d=>red.barrer(d)};
require("http").createServer((q,r)=>{let s="";q.on("data",x=>s+=x);q.on("end",async()=>{const h={"Access-Control-Allow-Origin":"*"};if(q.method!=="POST")return r.writeHead(204,h).end();const{f,d}=JSON.parse(s);let v;try{v={ok:true,v:await F[f](d,Buffer.from(d.b64||"","base64"))}}catch(e){v={ok:false,error:e.message}}r.writeHead(200,h).end(JSON.stringify(v))})}).listen(5550,"127.0.0.1",()=>console.log("lista"));
