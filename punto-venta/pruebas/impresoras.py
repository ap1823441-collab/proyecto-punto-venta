"""Conexión con impresoras: usa la app real y las conexiones de red reales del programa de computadora (escritorio/red.js)
contra una impresora IPP y una térmica de prueba, con lectores independientes escritos en Python."""
import http.server, socketserver, threading, struct, subprocess, sys, json, functools, base64
from playwright.sync_api import sync_playwright
mal = 0
def ok(n, c):
    global mal; print('ok   ' if c else 'FALLA', n, flush=True); mal += not c
cfg = {'formatos': ['application/pdf'], 'estado': 3, 'motivos': ['none'], 'fin': 9, 'lados': ['one-sided', 'two-sided-long-edge']}; rec = []
def dec(b):
    p = 8; out = []; n = ''
    while True:
        t = b[p]; p += 1
        if t == 3: return out, b[p:]
        if t < 16: continue
        l, = struct.unpack('>H', b[p:p+2]); p += 2; k = b[p:p+l].decode(); p += l; l, = struct.unpack('>H', b[p:p+2]); p += 2; v = b[p:p+l]; p += l; n = k or n
        out.append((n, struct.unpack('>i', v)[0] if t in (0x21, 0x23) else v.decode()))
def at(t, n, v):
    v = struct.pack('>i', v) if isinstance(v, int) else v if isinstance(v, bytes) else v.encode(); return bytes([t]) + struct.pack('>H', len(n)) + n.encode() + struct.pack('>H', len(v)) + v
class H(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(s, *a): pass
    def do_POST(s):
        b = s.rfile.read(int(s.headers['Content-Length'])); op, = struct.unpack('>H', b[2:4])
        if s.path != '/ipp/port1': s.send_response(404); s.send_header('Content-Length', '0'); s.end_headers(); return
        a, d = dec(b); rec.append((op, a, d)); r = b'\2\0\0\0' + b[4:8] + b'\1' + at(0x47, 'attributes-charset', 'utf-8') + at(0x48, 'attributes-natural-language', 'es')
        if op == 11:
            r += b'\4'
            for k, t, vs in [('printer-info', 0x41, ['Brother Prueba']), ('printer-make-and-model', 0x41, ['Brother MFC']), ('printer-state', 0x23, [cfg['estado']]), ('printer-state-reasons', 0x44, cfg['motivos']), ('document-format-supported', 0x49, cfg['formatos']), ('media-supported', 0x44, ['na_letter_8.5x11in', 'iso_a4_210x297mm', 'custom_min_76x51mm', 'custom_max_216x340mm']), ('media-type-supported', 0x44, ['stationery', 'photographic-glossy']), ('media-source-supported', 0x44, ['tray-1', 'manual']), ('print-color-mode-supported', 0x44, ['monochrome', 'color']), ('print-quality-supported', 0x23, [3, 4, 5]), ('sides-supported', 0x44, cfg['lados']), ('marker-names', 0x42, ['Negro', 'Cian']), ('marker-levels', 0x21, [80, 9]), ('pwg-raster-document-resolution-supported', 0x32, [struct.pack('>iib', 600, 600, 3)]), ('pwg-raster-document-sheet-back', 0x44, ['rotated']), ('urf-supported', 0x44, ['V1.4', 'RS300-600'])]:
                for i, v in enumerate(vs): r += at(t, '' if i else k, v)
            r += at(0x34, 'media-col-default', '') + at(0x4a, '', 'media-type') + at(0x44, '', 'x') + at(0x37, '', '')
        if op == 2: r += b'\2' + at(0x21, 'job-id', 7) + at(0x23, 'job-state', 5)
        if op == 9: r += b'\2' + at(0x23, 'job-state', cfg['fin'])
        r += b'\3'; s.send_response(200); s.send_header('Transfer-Encoding', 'chunked'); s.end_headers()
        for i in range(0, len(r), 200): x = r[i:i+200]; s.wfile.write(b'%x\r\n' % len(x) + x + b'\r\n')
        s.wfile.write(b'0\r\n\r\n')
term = {'resp': b'\x12\x12\x12'}; tdatos = []
class T(socketserver.BaseRequestHandler):
    def handle(s):
        d = b''; s.request.settimeout(5)
        try:
            while True:
                x = s.request.recv(65536)
                if not x: break
                d += x
                if d == b'\x10\4\1\x10\4\2\x10\4\4' or d == b'\x10\4\1': s.request.sendall(term['resp'][:len(d)//3])
        except OSError: pass
        tdatos.append(d)
class S(socketserver.ThreadingTCPServer): allow_reuse_address = True; daemon_threads = True
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
for srv in [http.server.ThreadingHTTPServer(('127.0.0.1', 5631), H), S(('127.0.0.1', 9100), T), http.server.ThreadingHTTPServer(('127.0.0.1', 5549), functools.partial(Q, directory='web'))]: threading.Thread(target=srv.serve_forever, daemon=True).start()
# Proceso Node con el mismo módulo de red del programa. 192.168.7.x apunta aquí a este equipo, solo en la prueba.
nodo = subprocess.Popen(['node', '-e', """const net=require('net'),oc=net.connect;const cambia=o=>{if(o&&/^192\\.168\\.7\\./.test(o.host))o.host=o.host.endsWith('.99')?'127.0.0.2':'127.0.0.1';return o};net.connect=function(o,...a){return oc.call(this,cambia(o),...a)};net.createConnection=net.connect;const oS=net.Socket.prototype.connect;net.Socket.prototype.connect=function(...a){const o=Array.isArray(a[0])?a[0][0]:a[0];cambia(o);return oS.apply(this,a)};
const red=require('./escritorio/red');require('readline').createInterface({input:process.stdin}).on('line',async l=>{const{f,d}=JSON.parse(l);let r;try{const b=Buffer.from(d.b64,'base64');r={ok:true,v:(f==='ipp'?await red.ipp(d.uri,b,d.ms):await red.tcp(d.host,d.puerto,b,d.lee)).toString('base64')}}catch(e){r={ok:false,error:e.message}}console.log(JSON.stringify(r))})"""], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
def pedir(f, d):
    if f in ('ipp', 'tcp'): nodo.stdin.write(json.dumps({'f': f, 'd': d}) + '\n'); nodo.stdin.flush(); return json.loads(nodo.stdout.readline())
    if f == 'buscar': return {'ok': True, 'v': [{'nombre': 'Brother <b>x</b>', 'host': '192.168.7.5', 'puerto': 5631, 'ruta': '/ipp/port1'}]}
    if f == 'listar': return {'ok': True, 'v': [{'name': 'HP1', 'displayName': 'HP Smart Tank'}]}
    hechos.append((f, d)); return {'ok': True, 'v': 'Windows recibió el trabajo.' if f == 'imprimir' else None}
hechos = []
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={'width': 1366, 'height': 768}); g.set_default_timeout(15000); err = []; g.on('pageerror', lambda e: err.append(str(e)))
    g.expose_function('__pedir', pedir); g.add_init_script("window.escritorio={plataforma:'win32',pedir:(f,d)=>window.__pedir(f,d||{})};window.__abiertos=[];window.open=u=>{__abiertos.push(u)}")
    g.goto('http://127.0.0.1:5549/'); g.click('[data-paso=local]'); g.fill('#lu', 'Ana'); g.fill('#lp', '1234'); g.fill('#lr', 's'); g.click('#lbtn'); g.wait_for_selector('#salir'); g.click('[data-t=inv]'); g.click('#dprod summary'); g.fill('#pn', 'Cuaderno'); g.fill('#pp', '20'); g.fill('#ps', '9'); g.click('#gprod'); g.click('[data-t=vender]'); g.click('#res button'); g.click('#cobrar'); g.click('[data-t=impr]'); g.click('#impr [data-sub=rap]'); g.click('#imod [data-ci=ticket]')
    msj = lambda: g.inner_text('.ci-msj')
    def listo(): g.wait_for_selector('#ci:not(.ocup)'); g.wait_for_timeout(250)
    tab = lambda t: g.click(f'.ci-tabs [data-v={t}]')
    tab('impresora'); g.click('[data-a=buscar]'); listo(); ok('buscar solo dice detectada', 'Detectada en 192.168.7.5. Falta conectar.' in g.inner_text('#ci-enc') and '<b>x</b>' in g.inner_text('#ci-enc'))
    g.click('[data-a=conectar]'); listo(); ok('conecta y muestra tinta', 'Conectada y lista' in g.inner_text('.ci-panel') and 'Cian 9%' in g.inner_text('.ci-panel')); g.screenshot(path='/tmp/i1.png')
    g.fill('#ci-ip', '192.168.7.99'); g.click('[data-a=ip]'); listo(); ok('IP sin impresora no se da por conectada', 'No hubo respuesta' in msj())
    g.fill('#ci-ip', '8.8.8.8'); g.click('[data-a=ip]'); listo(); ok('no acepta direcciones de internet', 'No hubo respuesta' in msj() or 'red' in msj())
    tab('principal'); ok('papel y tipos segun la impresora', 'no lo ofrece' in g.inner_text('.ci-panel [data-k=pap]') and g.locator('.ci-panel [data-k=tipo] option').count() == 3)
    g.select_option('.ci-panel [data-k=pap]', 'oficio'); g.select_option('.ci-panel [data-k=tipo]', 'photographic-glossy'); g.select_option('.ci-panel [data-k=cal]', '5'); g.select_option('.ci-panel [data-k=dup]', 'longEdge'); g.fill('.ci-panel [data-k=cop]', '2'); g.wait_for_timeout(300)
    def imprime(): rec.clear(); g.click('footer [data-a=imprimir]'); listo(); return next((x for x in rec if x[0] == 2), None)
    r = imprime(); x = dict(r[1]); mc = [v for k, v in r[1] if k == 'media-col']; ok('PDF directo con papel, tipo, calidad, copias y dos caras', r[2][:5] == b'%PDF-' and 21600 in mc and 34000 in mc and 'photographic-glossy' in mc and (x['copies'], x['sides'], x['print-quality']) == (2, 'two-sided-long-edge', 5) and 'terminó' in msj())
    for f, firma in [('image/pwg-raster', b'RaS2'), ('image/urf', b'UNIRAST\0'), ('image/jpeg', b'\xff\xd8\xff')]:
        cfg['formatos'] = [f, 'application/octet-stream']; r = imprime(); ok('sin PDF usa ' + f, r and r[2].startswith(firma) and dict(r[1])['document-format'] == f)
    cfg['formatos'] = ['application/postscript']; imprime(); ok('formato incompatible explica alternativa', 'ventana de impresión' in msj()); cfg['formatos'] = ['application/pdf']
    cfg['estado'] = 5; cfg['motivos'] = ['media-empty-error']; r = imprime(); ok('sin papel: no envia y avisa', r is None and 'Sin papel' in msj()); cfg['estado'] = 3; cfg['motivos'] = ['none']
    cfg['fin'] = 8; imprime(); ok('trabajo interrumpido no se reporta como bueno', 'interrumpido' in msj() and '⚠️' in msj()); cfg['fin'] = 9
    tab('avanzado'); g.click('.ci-panel [data-a=avz]'); g.select_option('.ci-panel [data-k=bandeja]', 'manual'); r = imprime(); ok('bandeja del fabricante', 'manual' in [v for k, v in r[1] if k == 'media-col'])
    # térmica
    tab('impresora'); g.fill('#ci-ip', '192.168.7.6:9100'); g.click('[data-a=ip]'); listo(); ok('termica pide confirmar', 'Respondió como impresora de tickets' in g.inner_text('.ci-panel')); g.click('[data-a=esterm][data-v="80"]'); listo(); ok('termica conectada', 'Conectada y lista' in msj())
    tdatos.clear(); g.click('footer [data-a=imprimir]'); listo(); ok('ticket ESC/POS enviado', any(d.startswith(b'\x1b@\x1dv0\0\x48\0') and d.endswith(b'\x1dVB\0') for d in tdatos) and 'sin errores' in msj()); ok('termica solo ofrece papel de ticket', g.evaluate("(()=>{document.querySelector('.ci-tabs [data-v=principal]').click();return [...document.querySelectorAll('.ci-panel [data-k=pap] option')].map(o=>o.value).join()})()") == 't80,t58')
    term['resp'] = b'\x1a\x32\x72'; g.click('footer [data-a=imprimir]'); listo(); ok('termica sin papel avisa', 'Sin papel' in msj()); term['resp'] = b''; tab('impresora'); g.click('[data-a=rev] >> nth=1'); listo(); ok('termica muda: no afirma estar lista', 'no informa su estado' in msj())
    # sistema (Windows)
    tab('principal'); g.select_option('.ci-panel [data-k=imp]', 'sis:HP1'); g.wait_for_timeout(300); g.click('footer [data-a=imprimir]'); listo(); f, d = hechos[-1]; ok('instalada en Windows: paginas como imagen', f == 'imprimir' and d['impresora'] == 'HP1' and base64.b64decode(d['imagenes'][0])[:3] == b'\xff\xd8\xff')
    g.click('footer [data-a=wa]'); g.fill('#wa-t', '5512345678'); g.click('[data-a=waenv]'); g.wait_for_selector('[data-a=waenv]:enabled'); f, d = hechos[-1]; ok('WhatsApp en Windows: copia PDF y abre el chat', f == 'copiar' and d['archivos'][0]['nombre'].endswith('.pdf') and 'wa.me/525512345678' in g.evaluate('__abiertos.at(-1)') and 'Ctrl + V' in g.inner_text('.ci-wamsj'))
    ok('sin errores ' + str(err), not err); b.close()
nodo.kill()
# descubrimiento mDNS
js = '''const m=require("./escritorio/mdns");const L=x=>Buffer.concat([...x.map(y=>Buffer.concat([Buffer.from([Buffer.byteLength(y)]),Buffer.from(y)])),Buffer.from([0])]),R=(n,t,d)=>{const h=Buffer.alloc(10);h.writeUInt16BE(t,0);h.writeUInt16BE(1,2);h.writeUInt16BE(d.length,8);return Buffer.concat([n,h,d])};const s={srv:{},a:{},txt:{}},h=Buffer.alloc(12);h.writeUInt16BE(1,6);h.writeUInt16BE(3,10);const S=["HP Láser","_ipp","_tcp","local"];m.leer(Buffer.concat([h,R(L(S.slice(1)),12,L(S)),R(L(S),33,Buffer.concat([Buffer.from([0,0,0,0,2,119]),L(["hp1","local"])])),R(L(["hp1","local"]),1,Buffer.from([192,168,1,9])),R(L(S),16,Buffer.concat([Buffer.from([12]),Buffer.from("rp=ipp/print")]))]),s);console.log(JSON.stringify(m.lista(s)))'''
ok('descubre impresora anunciada', json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True).stdout) == [{'nombre': 'HP Láser', 'host': '192.168.1.9', 'puerto': 631, 'ruta': '/ipp/print'}])
sys.exit(bool(mal))
