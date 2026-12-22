"use strict";
// Busca impresoras que se anuncian en el WiFi (mDNS/Bonjour).
const dgram=require("dgram"),os=require("os");
function pregunta(){const h=Buffer.alloc(12);h.writeUInt16BE(1,4);return Buffer.concat([h,...["_ipp","_tcp","local"].map(x=>Buffer.concat([Buffer.from([x.length]),Buffer.from(x)])),Buffer.from([0,0,12,0x80,1])])}
function nombre(b,p){const l=[];let fin=null,n=0;while(n++<128){const c=b[p];if(c===undefined)throw new Error("corto");if(!c){p++;break}if((c&0xc0)===0xc0){fin??=p+2;p=((c&0x3f)<<8)|b[p+1];continue}l.push(b.toString("utf8",p+1,p+1+c));p+=c+1}return[l,fin??p]}
function leer(b,s){let p=12;for(let i=b.readUInt16BE(4);i--;)p=nombre(b,p)[1]+4;
 for(let i=b.readUInt16BE(6)+b.readUInt16BE(8)+b.readUInt16BE(10);i--;){const[l,q]=nombre(b,p),k=l.join(".").toLowerCase(),t=b.readUInt16BE(q),n=b.readUInt16BE(q+8),d=q+10;p=d+n;
  if(t===33)(s.srv[k]={l,puerto:b.readUInt16BE(d+4),host:nombre(b,d+6)[0].join(".").toLowerCase()});
  if(t===1&&n===4)s.a[k]=[...b.subarray(d,d+4)].join(".");
  if(t===16){const x={};for(let j=d;j<p;){const v=b.toString("utf8",j+1,j+1+b[j]),e=v.indexOf("=");if(e>0)x[v.slice(0,e).toLowerCase()]=v.slice(e+1);j+=b[j]+1}s.txt[k]=x}}}
const lista=s=>Object.entries(s.srv).filter(([k,v])=>k.endsWith("._ipp._tcp.local")&&s.a[v.host]).map(([k,v])=>({nombre:s.txt[k]?.ty||v.l[0],host:s.a[v.host],puerto:v.puerto,ruta:"/"+(s.txt[k]?.rp||"ipp/print").replace(/^\//,"")}));
function buscar(ms=4000){const s={srv:{},a:{},txt:{}},ips=Object.values(os.networkInterfaces()).flat().filter(x=>x.family==="IPv4"&&!x.internal).map(x=>x.address);
 const cs=ips.map(ip=>{const c=dgram.createSocket({type:"udp4",reuseAddr:true});c.on("error",()=>{});c.on("message",m=>{try{leer(m,s)}catch(e){}});c.bind(0,ip,()=>{try{c.setMulticastInterface(ip);c.setMulticastTTL(255)}catch(e){}const q=()=>c.send(pregunta(),5353,"224.0.0.251",()=>{});q();setTimeout(q,1000).unref()});return c});
 return new Promise(r=>setTimeout(()=>{cs.forEach(c=>{try{c.close()}catch(e){}});r(lista(s))},ms))}
module.exports={buscar,leer,lista,pregunta};
