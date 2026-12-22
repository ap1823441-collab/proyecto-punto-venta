import http.server,struct,threading,subprocess,sys,json,socket
rec=[]
def dec(b):
    p=8;out=[];n=''
    while True:
        t=b[p];p+=1
        if t==3:return out,b[p:]
        if t<16:out.append(('grupo',t));continue
        l,=struct.unpack('>H',b[p:p+2]);p+=2;k=b[p:p+l].decode();p+=l;l,=struct.unpack('>H',b[p:p+2]);p+=2;v=b[p:p+l];p+=l
        n=k or n;out.append((n,t,struct.unpack('>i',v)[0] if t in(0x21,0x23) else v.decode()))
def at(t,n,v):v=v if isinstance(v,bytes) else v.encode();return bytes([t])+struct.pack('>H',len(n))+n.encode()+struct.pack('>H',len(v))+v
class H(http.server.BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def do_POST(s):
        b=s.rfile.read(int(s.headers['Content-Length']));op,=struct.unpack('>H',b[2:4])
        if s.path!='/ipp/port1':s.send_response(404);s.end_headers();return
        a,d=dec(b);rec.append((op,a,d));r=b'\x02\x00\x00\x00'+b[4:8]+b'\x01'+at(0x47,'attributes-charset','utf-8')+at(0x48,'attributes-natural-language','es')
        if op==11:
            r+=b'\x04'+at(0x41,'printer-make-and-model','Brother MFC Prueba')
            for k,t,vs in [('document-format-supported',0x49,['image/urf','application/pdf']),('media-type-supported',0x44,['stationery','photographic-glossy']),('print-color-mode-supported',0x44,['monochrome','color']),('sides-supported',0x44,['one-sided','two-sided-long-edge'])]:
                for i,v in enumerate(vs):r+=at(t,'' if i else k,v)
            r+=at(0x34,'media-col-default','')+at(0x4a,'','media-type')+at(0x44,'','trampa')+at(0x37,'','')
        r+=b'\x03';s.send_response(200);s.send_header('Content-Length',str(len(r)));s.end_headers();s.wfile.write(r)
v=http.server.ThreadingHTTPServer(('127.0.0.1',5631),H);threading.Thread(target=v.serve_forever,daemon=True).start()
js='''const i=require("./escritorio/ipp"),m=require("./escritorio/mdns");(async()=>{const e=await i.encontrar("127.0.0.1",5631);const r=await i.imprimir(e.uri,Buffer.from("%PDF-prueba"),{w:340,h:216,copias:3,color:false,duplex:"longEdge",tipo:"photographic-glossy",titulo:"Año"});
const L=x=>Buffer.concat([...x.map(y=>Buffer.concat([Buffer.from([Buffer.byteLength(y)]),Buffer.from(y)])),Buffer.from([0])]),R=(n,t,d)=>{const h=Buffer.alloc(10);h.writeUInt16BE(t,0);h.writeUInt16BE(1,2);h.writeUInt16BE(d.length,8);return Buffer.concat([n,h,d])};
const s={srv:{},a:{},txt:{}},h=Buffer.alloc(12);h.writeUInt16BE(1,6);h.writeUInt16BE(3,10);const S=["HP Láser [A1]","_ipp","_tcp","local"],ptr=Buffer.from([0xc0,12]);
const srv=Buffer.concat([Buffer.from([0,0,0,0,2,119]),L(["hp1","local"])]);m.leer(Buffer.concat([h,R(L(S.slice(1)),12,L(S)),R(L(S),33,srv),R(L(["hp1","local"]),1,Buffer.from([192,168,1,9])),R(L(S),16,Buffer.concat(["rp=ipp/print","ty=HP LaserJet"].map(y=>Buffer.concat([Buffer.from([y.length]),Buffer.from(y)]))))]),s);
console.log(JSON.stringify({e,r,l:m.lista(s)}))})().catch(e=>{console.error(e);process.exit(1)})'''
o=json.loads(subprocess.run(['node','-e',js],capture_output=True,text=True,check=True).stdout)
op,a,d=rec[-1];x={k[0]:k[2] for k in a if k[0]!='grupo'};mc=[k[2] for k in a if k[0]=='media-col']
t=[('encuentra la ruta',o['e']['uri'].endswith('/ipp/port1')),('lee capacidades',o['e']['caps']['tipos']==['stationery','photographic-glossy'] and o['e']['caps']['pdf'] and o['e']['caps']['duplex']),('manda PDF intacto',op==2 and d==b'%PDF-prueba'),('copias, caras y color',(x['copies'],x['sides'],x['print-color-mode'])==(3,'two-sided-long-edge','monochrome')),('oficio y papel fotografico',21600 in mc and 34000 in mc and 'photographic-glossy' in mc),('descubre impresora anunciada',o['l']==[{'nombre':'HP LaserJet','host':'192.168.1.9','puerto':631,'ruta':'/ipp/print'}])]
for n,c in t:print('ok ' if c else 'FALLA',n)
sys.exit(not all(c for _,c in t))
