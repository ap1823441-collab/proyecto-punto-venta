"use strict";
/* Mensajes para encontrar impresoras en la red: mDNS/Bonjour, SNMP y WSD. Solo arma y lee bytes; la red la pone cada plataforma.
   SNMP se usa para identificar y consultar estado, nunca para imprimir. */
const Descubre=(()=>{
 const enc=new TextEncoder(),dec=new TextDecoder(),J=l=>{const r=new Uint8Array(l.reduce((a,x)=>a+x.length,0));let p=0;for(const x of l){r.set(x,p);p+=x.length}return r},u16=n=>[n>>8&255,n&255];
 // ---------- mDNS ----------
 const TIPOS={_ipp:"ipp",_ipps:"ipps","_pdl-datastream":"9100",_printer:"lpd"};
 function mdnsPregunta(){const q=Object.keys(TIPOS);return J([Uint8Array.of(0,0,0,0,...u16(q.length),0,0,0,0,0,0),...q.map(t=>J([...[t,"_tcp","local"].map(x=>{const b=enc.encode(x);return J([Uint8Array.of(b.length),b])}),Uint8Array.of(0,0,12,0x80,1)]))])}
 function nom(b,p){const l=[];let fin=null,n=0;while(n++<128){const c=b[p];if(c===undefined)throw new Error("corto");if(!c){p++;break}if((c&0xc0)===0xc0){fin??=p+2;p=(c&0x3f)<<8|b[p+1];continue}l.push(dec.decode(b.subarray(p+1,p+1+c)));p+=c+1}return[l,fin??p]}
 const nuevo=()=>({srv:{},a:{},txt:{},de:{}});
 function mdnsLee(b,s,de=""){const v=new DataView(b.buffer,b.byteOffset,b.length);let p=12;for(let i=v.getUint16(4);i--;)p=nom(b,p)[1]+4;
  for(let i=v.getUint16(6)+v.getUint16(8)+v.getUint16(10);i--;){const[l,q]=nom(b,p),k=l.join(".").toLowerCase(),t=v.getUint16(q),n=v.getUint16(q+8),d=q+10;p=d+n;if(p>b.length)return;
   if(t===33){s.srv[k]={l,puerto:v.getUint16(d+4),host:nom(b,d+6)[0].join(".")};s.de[k]=de}if(t===1&&n===4)s.a[k]=[...b.subarray(d,d+4)].join(".");
   if(t===16){const x={};for(let j=d;j<p;){const c=dec.decode(b.subarray(j+1,j+1+b[j])),e=c.indexOf("=");if(e>0)x[c.slice(0,e).toLowerCase()]=c.slice(e+1);j+=b[j]+1}s.txt[k]=x}}}
 // Si la impresora no mandó su dirección IPv4, sirve la dirección desde la que contestó.
 const mdnsLista=s=>Object.entries(s.srv).map(([k,v])=>{const t=Object.keys(TIPOS).find(t=>k.endsWith("."+t+"._tcp.local"));return t&&{proto:TIPOS[t],host:s.a[v.host.toLowerCase()]||s.de[k],puerto:v.puerto,red:v.host,nombre:v.l[0],txt:s.txt[k]||{}}}).filter(x=>x?.host);
 // ---------- SNMP v1 ----------
 const OID={desc:"1.3.6.1.2.1.1.1.0",red:"1.3.6.1.2.1.1.5.0",equipo:"1.3.6.1.2.1.25.3.2.1.3.1",estado:"1.3.6.1.2.1.25.3.5.1.1.1",error:"1.3.6.1.2.1.25.3.5.1.2.1"};
 const tlv=(t,b)=>J([b.length<128?Uint8Array.of(t,b.length):Uint8Array.of(t,0x82,...u16(b.length)),b]),oid=s=>{const p=s.split(".").map(Number),o=[p[0]*40+p[1]];for(let v of p.slice(2)){const z=[v&127];while(v>127){v=Math.floor(v/128);z.unshift(128|v&127)}o.push(...z)}return Uint8Array.from(o)};
 const snmpPregunta=(L,id=1)=>tlv(0x30,J([tlv(2,Uint8Array.of(0)),tlv(4,enc.encode("public")),tlv(0xa0,J([tlv(2,Uint8Array.of(id>>8&127,id&255)),tlv(2,Uint8Array.of(0)),tlv(2,Uint8Array.of(0)),tlv(0x30,J(L.map(k=>tlv(0x30,J([tlv(6,oid(OID[k])),Uint8Array.of(5,0)])))))]))]));
 function snmpLee(b){const uno=(b,p)=>{const t=b[p];let l=b[p+1];p+=2;if(l&128){const n=l&127;l=0;for(let i=0;i<n;i++)l=l*256+b[p++]}if(t===undefined||p+l>b.length)throw new Error("corto");return[t,b.subarray(p,p+l),p+l]},int=x=>{let n=0;for(const y of x)n=n*256+y;return n};
  let[,c]=uno(b,0),p=uno(c,0)[2];p=uno(c,p)[2];const[t,pdu]=uno(c,p);if(t!==0xa2)throw new Error("no es respuesta");p=uno(pdu,0)[2];const[,er,p2]=uno(pdu,p),[,,p3]=uno(pdu,p2),[,L]=uno(pdu,p3),r={},N=Object.fromEntries(Object.entries(OID).map(([k,v])=>[oid(v).join(),k]));if(int(er))return null;
  for(let i=0;i<L.length;){const[,x,s]=uno(L,i);i=s;const[,k,q]=uno(x,0),[tv,v]=uno(x,q),n=N[[...k].join()];if(n)r[n]=tv===2?int(v):n==="error"?[...v]:dec.decode(v).replace(/[\0-\x1f\ufffd]+/g," ").trim()}return r}
 // Estado según Host Resources MIB. Si no lo informa, no se inventa.
 const FALLA=[[0x80,"Queda poco papel"],[0x40,"Sin papel"],[0x20,"Tinta o tóner bajo"],[0x10,"Sin tinta o tóner"],[8,"Tapa abierta"],[4,"Papel atorado"],[2,"Fuera de línea"],[1,"Pide servicio"]];
 function snmpEstado(r){if(!r)return null;const e=Array.isArray(r.error)?r.error[0]||0:0,a=FALLA.filter(([b])=>e&b).map(x=>x[1]),mal=!!(e&0x5f);if(![3,4,5].includes(r.estado)&&!a.length)return null;return{imprime:r.estado===4,mal,avisos:a}}
 // ---------- WSD ----------
 const wsdPregunta=id=>enc.encode(`<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" xmlns:wsa="http://schemas.xmlsoap.org/ws/2004/08/addressing" xmlns:wsd="http://schemas.xmlsoap.org/ws/2005/04/discovery" xmlns:wprt="http://schemas.microsoft.com/windows/2006/08/wdp/print"><soap:Header><wsa:To>urn:schemas-xmlsoap-org:ws:2005:04:discovery</wsa:To><wsa:Action>http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe</wsa:Action><wsa:MessageID>urn:uuid:${id}</wsa:MessageID></soap:Header><soap:Body><wsd:Probe><wsd:Types>wprt:PrintDeviceType</wsd:Types></wsd:Probe></soap:Body></soap:Envelope>`);
 const wsdEs=b=>/PrintDeviceType/.test(dec.decode(b))&&/ProbeMatch/.test(dec.decode(b));
 return{TIPOS,OID,mdnsPregunta,mdnsLee,mdnsLista,nuevo,snmpPregunta,snmpLee,snmpEstado,wsdPregunta,wsdEs}
})();
if(typeof module!=="undefined")module.exports=Descubre;
