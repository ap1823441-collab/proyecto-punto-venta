"""Conexión con impresoras: usa la app real y las conexiones de red reales del programa de computadora (escritorio/red.js)
contra varias impresoras de prueba (programas, no equipos físicos), con lectores independientes escritos en Python."""
import http.server, socketserver, threading, struct, subprocess, sys, json, functools, base64, os, atexit
sys.path.insert(0, 'pruebas')
import marcas as M
from PIL import Image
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
        if op == 2 and cfg.get('corta'): s.close_connection = True; s.connection.close(); return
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
for srv in [http.server.ThreadingHTTPServer(('127.0.7.5', 6310), H), S(('127.0.7.6', 9100), T), http.server.ThreadingHTTPServer(('127.0.0.1', 5549), functools.partial(Q, directory='web'))]: threading.Thread(target=srv.serve_forever, daemon=True).start()
# Proceso Node con el mismo módulo de red del programa. 192.168.7.x apunta aquí a este equipo, solo en la prueba.
# Una red con varias marcas a la vez. Cada una contesta distinto.
CANON = M.equipo('Canon', 'PIXMA G3010', 6310, version=1, formatos=('image/jpeg', 'image/pwg-raster'), duplex=False, host='127.0.7.12')
HP = M.equipo('HP', 'Smart Tank 580', 6310, tls='426', host='127.0.7.13')
HPL = M.equipo('HP', 'LaserJet M404', 6310, tls='solo', color=False, host='127.0.7.14')
EPSON = M.equipo('Epson', 'L3250', 6310, idioma=True, formatos=('image/pwg-raster', 'image/jpeg'), host='127.0.7.15')
KYO = M.equipo('Kyocera', 'ECOSYS M2040', 6310, ruta='/printers/lp1', papeles=('na_letter_8.5x11in', 'na_legal_8.5x14in', 'iso_a4_210x297mm'), host='127.0.7.16')
D = {'equipo': '1.3.6.1.2.1.25.3.2.1.3.1', 'estado': '1.3.6.1.2.1.25.3.5.1.1.1', 'error': '1.3.6.1.2.1.25.3.5.1.2.1'}
M.snmp({D['equipo']: 'Ricoh Aficio 1022', D['estado']: 3, D['error']: b'\0'}, 16100, '127.0.7.17'); vieja9100 = M.cruda('127.0.7.17', 9100)
M.snmp({'1.3.6.1.2.1.1.1.0': 'Router'}, 16100, '127.0.7.1')  # contesta SNMP pero no es impresora
ANUN = [('Brother <b>x</b>', '_ipp', 631, 'brother', '192.168.7.5', {'rp': 'ipp/port1', 'ty': 'Brother MFC'}), ('Canon del mostrador', '_ipp', 631, 'canon', '192.168.7.12', {'rp': 'ipp/print'}), ('Canon del mostrador', '_printer', 515, 'canon', '192.168.7.12', {}),
        ('HP Smart Tank', '_ipps', 631, 'hp', '192.168.7.13', {'rp': 'ipp/print'}), ('HP Smart Tank', '_ipp', 631, 'hp', '192.168.7.13', {'rp': 'ipp/print'}), ('Epson', '_ipp', 631, 'epson', '192.168.7.15', {'rp': 'ipp/print'})]
M.mdns(ANUN)
nodo = subprocess.Popen(['node', 'pruebas/red_falsa.js'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
nodo.stdout.readline(); atexit.register(nodo.kill)
def pedir(f, d):
    if f == 'listar': return {'ok': True, 'v': [{'name': 'HP1', 'displayName': 'HP Smart Tank'}]}
    hechos.append((f, d)); return {'ok': True, 'v': 'Windows recibió el trabajo.' if f == 'imprimir' else None}
hechos = []
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={'width': 1366, 'height': 768}, bypass_csp=True); g.set_default_timeout(15000); err = []; g.on('pageerror', lambda e: err.append(str(e)))
    g.expose_function('__pedir', pedir); g.add_init_script("window.escritorio={plataforma:'win32',pedir:(f,d)=>['ipp','tcp','udp','barrer'].includes(f)?fetch('http://127.0.0.1:5550',{method:'POST',body:JSON.stringify({f,d})}).then(r=>r.json()):window.__pedir(f,d||{})};window.__abiertos=[];window.open=u=>{__abiertos.push(u)}")
    g.goto('http://127.0.0.1:5549/'); g.click('[data-paso=local]'); g.fill('#lu', 'Ana'); g.fill('#lp', '1234'); g.fill('#lr', 's'); g.click('#lbtn'); g.wait_for_selector('#salir'); g.click('[data-t=inv]'); g.click('#dprod summary'); g.fill('#pn', 'Cuaderno'); g.fill('#pp', '20'); g.fill('#ps', '9'); g.click('#gprod'); g.click('[data-t=vender]'); g.click('#res button'); g.click('#cobrar'); g.click('[data-t=impr]'); g.click('#impr [data-sub=rap]'); g.click('#imod [data-ci=ticket]')
    msj = lambda: g.inner_text('.ci-msj')
    def listo(): g.wait_for_selector('#ci:not(.ocup)'); g.wait_for_timeout(250)
    tab = lambda t: g.click(f'.ci-tabs [data-v={t}]')
    mi = lambda: g.inner_text('#mi .msj')
    def quieto(): g.wait_for_selector('#mi:not(.ocup)'); g.wait_for_timeout(200)
    def abre(): tab('impresora'); g.click('#ci-mias'); g.wait_for_selector('#mi:not([hidden])'); g.wait_for_timeout(300)
    def cierra(): g.click('#mi-cerrar'); g.wait_for_timeout(250)
    def tar(n): return g.locator('#mi .ta[data-id]', has_text=n)
    def manual(ip, proto='', nombre='', puerto=''):
        if not g.locator('#mi-ip').count(): g.click('#mi .dosb [data-mi=manual]')
        g.fill('#mi-ip', ip); g.fill('#mi [data-m=nombre]', nombre); g.select_option('#mi [data-m=proto]', proto)
        if puerto: g.click('#mi [data-ab=_mas] summary'); g.fill('#mi [data-m=puerto]', puerto)
        g.click('#mi-probar'); quieto()
    R = lambda: g.evaluate('Impresoras.lista.map(p=>({id:p.id,nombre:p.nombre,con:p.con,marca:p.marca,modelo:p.modelo,uri:p.uri,host:p.host,huella:p.huella||"",e:p.estado&&p.estado.e,t:p.estado&&p.estado.t}))')
    # Búsqueda
    abre(); g.click('#mi-buscar'); g.wait_for_selector('#mi-buscar', timeout=60000); quieto(); t = g.inner_text('#mi .cu'); g.screenshot(path='/tmp/i0.png', full_page=True)
    E = g.evaluate('document.querySelectorAll("#mi [data-mi=agrega]").length'); ok('busca y encuentra varias marcas a la vez', all(x in t for x in ['Brother', 'PIXMA G3010', 'Smart Tank 580', 'L3250', 'Ricoh Aficio 1022']) and 'Encontradas en tu red (5)' in t)
    ok('el nombre que manda un equipo no se ejecuta como página', not g.locator('#mi b b').count()); ok('un router no aparece como impresora', 'Router' not in t); ok('encontrar no es agregar', not R())
    ok('a una impresora de hojas no le manda órdenes de tickets', not any(vieja9100)); ok('muestra lo que cada una puede', 'Dos caras' in t and 'Una cara' in t and 'Imprime directo' in t and 'necesita la ventana' in t)
    for n in ['Brother', 'PIXMA', 'Smart Tank 580', 'L3250', 'Ricoh']: g.locator('#mi .ta:not([data-id])', has_text=n).locator('[data-mi=agrega]').first.click(); quieto()
    L = R(); ok('agrega cinco, de cuatro fabricantes y más', len(L) == 5 and [x['marca'] for x in L][1:4] == ['Canon', 'HP', 'Epson'] and all(x['t'] == 'ok' for x in L)); ok('la primera queda predeterminada', g.evaluate('Impresoras.def') == L[0]['id'] == 'ipp:ipp://192.168.7.5:631/ipp/port1')
    ok('HP protegida: usa IPPS y recuerda su identidad', L[2]['uri'].startswith('ipps:') and len(L[2]['huella']) == 64)
    # «Buscar más a fondo» encuentra las que no se anuncian y no repite las que ya están
    g.click('#mi [data-mi=fondo]'); g.wait_for_selector('#mi-buscar', timeout=90000); quieto(); t = g.inner_text('#mi .cu'); ok('más a fondo halla las que no se anuncian', 'LaserJet M404' in t and 'ECOSYS M2040' in t and 'Contestó como impresora de tickets' in t and t.count('Ya agregada') == 5)
    # A mano
    manual('192.168.7.99'); ok('IP sin equipo: no se da por conectada ni deja guardar', 'No hubo respuesta' in mi() and not g.locator('#mi [data-mi=guardaM]').count())
    manual('8.8.8.8'); ok('no acepta direcciones de internet', 'de tu red' in mi() or 'No hubo respuesta' in mi()); manual('hola'); ok('dirección mal escrita se explica', '192.168.1.50' in mi())
    manual('192.168.7.14', nombre='Láser oficina'); ok('prueba antes de guardar', 'LaserJet M404 contestó por IPPS' in g.inner_text('#mi .cu') and len(R()) == 5); g.click('#mi [data-mi=guardaM]'); quieto(); ok('se guarda con el nombre elegido', R()[-1]['nombre'] == 'Láser oficina' and R()[-1]['t'] == 'ok')
    manual('192.168.7.16', 'ipp', puerto='631'); g.click('#mi [data-mi=guardaM]'); quieto(); ok('Kyocera con otra ruta entra', R()[-1]['uri'].endswith('/printers/lp1') and R()[-1]['t'] == 'ok')
    manual('192.168.7.12', nombre='Otra vez Canon'); g.click('#mi [data-mi=guardaM]'); quieto(); ok('la misma impresora no se duplica', len(R()) == 7)
    # Página de prueba, por marca
    for n, eq in [('PIXMA', CANON), ('Smart Tank 580', HP), ('L3250', EPSON), ('Láser oficina', HPL), ('ECOSYS', KYO)]:
        x = tar(n) if tar(n).count() else tar('Otra vez Canon'); eq['rec'].clear(); x.locator('[data-mi=prueba]').click(); quieto(); g.wait_for_selector('#mi:not(.ocup)', timeout=40000); T = [z for z in eq['rec'] if z[0] == 2]; f = dict(T[0][1])['document-format'] if T else ''; ok(f'página de prueba en {n} ({f})', len(T) == 1 and f in eq['formatos'] and len(T[0][2]) > 3000 and 'confirmó que terminó' in mi())
    n0 = len(hechos); tar('Ricoh').locator('[data-mi=prueba]').click(); quieto(); g.wait_for_timeout(500); quieto(); ok('sin envío directo usa la ventana del sistema y no afirma que imprimió', len(hechos) == n0 + 1 and hechos[-1][0] == 'imprimir' and hechos[-1][1]['dialogo'] and 'Busca ahí' in mi() and 'Comprueba' in mi() and not any(vieja9100))
    # Estados reales
    def reco(n): tar(n).locator('[data-mi=reco]').click(); quieto(); g.wait_for_selector('#mi:not(.ocup)', timeout=40000); return tar(n).locator('.es').inner_text()
    KYO['estado'] = 4; a = reco('ECOSYS'); KYO['estado'] = 5; KYO['motivos'] = ['media-empty-error']; b_ = reco('ECOSYS'); KYO['motivos'] = ['marker-supply-empty-error']; c_ = reco('ECOSYS'); KYO['estado'] = 3; KYO['motivos'] = ['none']; KYO['acepta'] = False; d_ = reco('ECOSYS'); KYO['acepta'] = True; e_ = reco('ECOSYS'); ok('estados: ocupada, sin papel, error, no disponible y conectada', [a, b_, c_, d_, e_] == ['Ocupada', 'Sin papel', 'Error de impresión', 'No disponible', 'Conectada']); print('    ', a, b_, c_, d_, e_)
    # Color, blanco y negro, tamaños, dobles y sin red
    MAN = "(([n,gris,w,h])=>{const p=Impresoras.lista.find(p=>p.nombre.includes(n)),L=new Hoja.Flujo({w,h,mg:10});L.texto('Hola',{s:20});const d=L.fin(),o={dpi:150,gris,titulo:'x',copias:1,duplex:'simplex',tipo:'normal',cal:4,ajuste:null};window.__man=()=>Impresoras.imprimir(p,d,{...o,pdf:()=>Salida.pdf(d,o)}).then(r=>r.texto,e=>'ERROR '+e.message);return __man()})"
    modo = lambda: dict([z for z in KYO['rec'] if z[0] == 2][-1][1]).get('print-color-mode'); KYO['rec'].clear(); g.evaluate(MAN, ['ECOSYS', False, 215.9, 279.4]); m1 = modo(); g.evaluate(MAN, ['ECOSYS', True, 215.9, 355.6]); m2 = modo(); ok('color y blanco y negro llegan distintos', (m1, m2) == ('color', 'monochrome')); mc = [v for k, v in [z for z in KYO['rec'] if z[0] == 2][-1][1]]; ok('el tamaño oficio llega exacto', 21590 in mc and 35560 in mc)
    KYO['rec'].clear(); r = g.evaluate('Promise.all([__man(),__man()])'); ok('dos toques seguidos: un solo trabajo', len([z for z in KYO['rec'] if z[0] == 2]) == 1 and any('Ya se está mandando' in z for z in r))
    g.context.set_offline(True); s_ = reco('ECOSYS'); ok('sin red lo dice', s_ == 'Sin conexión'); g.context.set_offline(False); ok('al volver la red se reconecta', reco('ECOSYS') == 'Conectada')
    # Identidad cambiada: otra máquina en la misma dirección
    M.certificado(HPL, 'dos'); s_ = reco('Láser oficina'); ok('si cambia la identidad no manda nada', s_ == 'Desconectada' and 'identidad' in tar('Láser oficina').inner_text()); M.certificado(HPL); ok('y vuelve con la suya', reco('Láser oficina') == 'Conectada')
    # Se apaga y vuelve en otra dirección
    KYO['srv'].shutdown(); KYO['srv'].server_close(); s_ = reco('ECOSYS'); ok('apagada: Desconectada', s_ == 'Desconectada')
    OTRA = M.equipo('Epson', 'L3250', 6310, idioma=True, formatos=('image/pwg-raster',), uuid=EPSON['uuid'], host='127.0.7.22'); EPSON['srv'].shutdown(); EPSON['srv'].server_close()
    ANUN.append(('Epson', '_ipp', 631, 'epson2', '192.168.7.22', {'rp': 'ipp/print'})); s_ = reco('L3250'); x = next(z for z in R() if 'L3250' in z['nombre']); ok('cambió de dirección: la vuelve a encontrar', s_ == 'Conectada' and x['host'] == '192.168.7.22' and len(R()) == 7); g.screenshot(path='/tmp/i2.png')
    # Editar, predeterminada y eliminar
    x = tar('ECOSYS'); x.locator('summary').click(); g.wait_for_timeout(150); x.locator('[data-c=nombre]').fill('Copiadora'); tar('ECOSYS').locator('[data-mi=guarda]').click() if tar('ECOSYS').count() else None; quieto(); ok('cambia el nombre', any(z['nombre'] == 'Copiadora' for z in R()))
    tar('Copiadora').locator('[data-mi=def]').click(); quieto(); ok('cambia la predeterminada', 'Copiadora' in g.evaluate('Impresoras.ver(Impresoras.def).nombre'))
    tar('Copiadora').locator('[data-mi=quita]').click(); g.wait_for_timeout(150); ok('eliminar pide confirmar', len(R()) == 7 and 'Seguro' in tar('Copiadora').inner_text()); tar('Copiadora').locator('[data-mi=quita]').click(); g.wait_for_timeout(150); ok('elimina', len(R()) == 6 and not g.evaluate('Impresoras.def'))
    tar('Brother').locator('[data-mi=def]').click(); quieto(); g.keyboard.press('Escape'); g.wait_for_timeout(200); ok('Escape cierra solo esta pantalla y lo de atrás vuelve a servir', g.is_hidden('#mi') and g.is_visible('#ci') and not g.locator('[inert]').count())
    tab('principal')
    # Elegir otra impresora desde el trabajo
    ok('la lista del trabajo ofrece todas y «Agregar otra»', g.locator('.ci-panel [data-k=imp] option').count() == 6 + 1 + 1 + 1); g.select_option('.ci-panel [data-k=imp]', '_nueva'); g.wait_for_selector('#mi:not([hidden])'); cierra()
    g.select_option('.ci-panel [data-k=imp]', 'ipp:ipp://192.168.7.5:631/ipp/port1'); g.wait_for_timeout(500); tab('impresora'); ok('conectada y muestra tinta', 'Conectada y lista' in g.inner_text('.ci-panel') and 'Cian 9%' in g.inner_text('.ci-panel')); g.screenshot(path='/tmp/i1.png')
    tab('principal'); ok('papel y tipos segun la impresora', 'no lo ofrece' in g.inner_text('.ci-panel [data-k=pap]') and g.locator('.ci-panel [data-k=tipo] option').count() == 3)
    g.select_option('.ci-panel [data-k=pap]', 'oficio'); g.select_option('.ci-panel [data-k=tipo]', 'photographic-glossy'); g.select_option('.ci-panel [data-k=cal]', '5'); g.select_option('.ci-panel [data-k=dup]', 'longEdge'); g.fill('.ci-panel [data-k=cop]', '2'); g.wait_for_timeout(300)
    def imprime(): rec.clear(); g.click('footer [data-a=imprimir]'); listo(); return next((x for x in rec if x[0] == 2), None)
    r = imprime(); x = dict(r[1]); mc = [v for k, v in r[1] if k == 'media-col']; ok('PDF directo con papel, tipo, calidad, copias y dos caras', r[2][:5] == b'%PDF-' and 21600 in mc and 34000 in mc and 'photographic-glossy' in mc and (x['copies'], x['sides'], x['print-quality']) == (2, 'two-sided-long-edge', 5) and 'terminó' in msj())
    for f, firma in [('image/pwg-raster', b'RaS2'), ('image/urf', b'UNIRAST\0'), ('image/jpeg', b'\xff\xd8\xff')]:
        cfg['formatos'] = [f, 'application/octet-stream']; r = imprime(); ok('sin PDF usa ' + f, r and r[2].startswith(firma) and dict(r[1])['document-format'] == f)
    cfg['formatos'] = ['application/postscript']; imprime(); ok('sin formato directo usa el sistema y lo explica', 'no acepta PDF ni imágenes directo' in msj() and hechos[-1][0] == 'imprimir' and hechos[-1][1]['dialogo']); cfg['formatos'] = ['application/pdf']
    cfg['estado'] = 5; cfg['motivos'] = ['media-empty-error']; r = imprime(); ok('sin papel: no envia y avisa', r is None and 'Sin papel' in msj()); cfg['estado'] = 3; cfg['motivos'] = ['none']
    cfg['fin'] = 8; imprime(); ok('trabajo interrumpido no se reporta como bueno', 'interrumpido' in msj() and '⚠️' in msj()); cfg['fin'] = 9
    cfg['corta'] = True; imprime(); ok('conexión cortada: avisa y no lo manda dos veces', 'Puede que sí lo haya recibido' in msj() and len([x for x in rec if x[0] == 2]) == 1); cfg['corta'] = False
    tab('avanzado'); g.click('.ci-panel [data-a=avz]'); g.select_option('.ci-panel [data-k=bandeja]', 'manual'); r = imprime(); ok('bandeja del fabricante', 'manual' in [v for k, v in r[1] if k == 'media-col'])
    # térmica
    abre(); manual('192.168.7.6', nombre='Tickets'); ok('térmica: la reconoce y pide el ancho', 'Contestó como impresora de tickets' in g.inner_text('#mi .cu')); g.click('#mi [data-mi=guardaM][data-w="80"]'); quieto(); ok('térmica conectada', 'Conectada y lista' in mi()); cierra(); ok('la impresora agregada queda puesta en el trabajo', g.evaluate("document.querySelector('.ci-panel').textContent").find('Tickets') >= 0)
    tdatos.clear(); g.click('footer [data-a=imprimir]'); listo(); ok('ticket ESC/POS enviado', any(d.startswith(b'\x1b@\x1dv0\0\x48\0') and d.endswith(b'\x1dVB\0') for d in tdatos) and 'sin errores' in msj()); ok('termica solo ofrece papel de ticket', g.evaluate("(()=>{document.querySelector('.ci-tabs [data-v=principal]').click();return [...document.querySelectorAll('.ci-panel [data-k=pap] option')].map(o=>o.value).join()})()") == 't80,t58')
    term['resp'] = b'\x1a\x32\x72'; g.click('footer [data-a=imprimir]'); listo(); ok('termica sin papel avisa', 'Sin papel' in msj()); term['resp'] = b''; abre(); s_ = reco('Tickets'); ok('termica muda: no afirma estar lista', 'no informa su estado' in tar('Tickets').inner_text()); cierra()
    # sistema (Windows)
    tab('principal'); g.select_option('.ci-panel [data-k=imp]', 'sis:HP1'); g.wait_for_timeout(300); g.click('footer [data-a=imprimir]'); listo(); f, d = hechos[-1]; ok('instalada en Windows: paginas como imagen', f == 'imprimir' and d['impresora'] == 'HP1' and base64.b64decode(d['imagenes'][0])[:3] == b'\xff\xd8\xff')
    g.click('footer [data-a=wa]'); g.fill('#wa-t', '5512345678'); g.click('[data-a=waenv]'); g.wait_for_selector('[data-a=waenv]:enabled'); f, d = hechos[-1]; ok('WhatsApp en Windows: copia PDF y abre el chat', f == 'copiar' and d['archivos'][0]['nombre'].endswith('.pdf') and 'wa.me/525512345678' in g.evaluate('__abiertos.at(-1)') and 'Ctrl + V' in g.inner_text('.ci-wamsj'))
    ok('otra impresora en la dirección que dejó la primera no la reemplaza', g.evaluate("(()=>{const u=n=>({id:'ipp:ipp://192.168.7.90:631/ipp/print',nombre:n,con:'ipp',clase:'hoja',uri:'ipp://192.168.7.90:631/ipp/print',caps:{uuid:n,modelo:n}}),n=Impresoras.lista.length,a=Impresoras.agregar(u('A')),b=Impresoras.agregar(u('B')),r=Impresoras.lista.length===n+2&&a.id!==b.id;[a,b].forEach(x=>Impresoras.quitar(x.id));return r})()"))
    ok('sin errores ' + str(err), not err); g.close()
    # Android: la misma pantalla. Las funciones nativas se sustituyen por la red de prueba; las de verdad se prueban en el emulador.
    UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'
    CAP = """const N=(f,d)=>fetch('http://127.0.0.1:5550',{method:'POST',body:JSON.stringify({f,d})}).then(r=>r.json()).then(r=>{if(!r.ok)throw new Error(r.error);return r.v});window.__imp=[];window.Capacitor={Plugins:{Impresora:new Proxy({buscar:async()=>({lista:[{host:'192.168.7.12',puerto:631,proto:'ipp',nombre:'Canon',red:'',txt:{rp:'ipp/print'}}]}),udp:async d=>({lista:await N('udp',{...d,b64:d.datos})}),barrer:async d=>({lista:await N('barrer',d)}),ipp:d=>N('ipp',{...d,b64:d.datos}),tcp:async d=>({datos:await N('tcp',{...d,b64:d.datos,lee:d.leer})}),imprimir:async d=>{__imp.push(d.titulo)}},{get:(o,k)=>k==='then'?undefined:o[k]||(async()=>({lista:[]}))})}};"""
    x = b.new_context(viewport={'width': 412, 'height': 892}, has_touch=True, is_mobile=True, user_agent=UA, bypass_csp=True); g = x.new_page(); g.set_default_timeout(15000); g.on('pageerror', lambda e: err.append(str(e))); g.add_init_script(CAP); ANUN[:] = [a for a in ANUN if a[3] != 'epson']
    g.goto('http://127.0.0.1:5549/'); g.tap('[data-paso=local]'); g.fill('#lu', 'Ana'); g.fill('#lp', '1234'); g.fill('#lr', 's'); g.tap('#lbtn'); g.wait_for_selector('main:not([hidden])'); g.evaluate("ir('impr')"); g.wait_for_selector('.mv-bar'); g.wait_for_timeout(500)
    g.evaluate("MisImp.abrir()"); g.wait_for_timeout(300); g.tap('#mi-buscar'); g.wait_for_selector('#mi-buscar', timeout=60000); quieto(); t = g.inner_text('#mi .cu'); g.screenshot(path='/tmp/a1.png'); ok('Android: encuentra varias marcas', all(z in t for z in ['PIXMA', 'Smart Tank', 'L3250', 'Ricoh', 'Brother']))
    for n in ['PIXMA', 'Smart Tank 580', 'Ricoh']: g.locator('#mi .ta:not([data-id])', has_text=n).locator('[data-mi=agrega]').first.tap(); quieto()
    g.locator('#mi h3', has_text='Mis impresoras').scroll_into_view_if_needed(); g.evaluate("document.querySelector('#mi [data-id]').scrollIntoView()"); g.wait_for_timeout(200); g.screenshot(path='/tmp/a2.png'); ok('Android: nada se sale de la pantalla', g.evaluate("document.querySelector('#mi .cu').scrollWidth<=document.querySelector('#mi .cu').clientWidth&&[...document.querySelectorAll('#mi button')].every(b=>b.getBoundingClientRect().height>=43)"))
    g.evaluate("document.querySelector('#mi .dosb').scrollIntoView()"); g.tap('#mi .dosb [data-mi=manual]'); g.wait_for_timeout(200); g.screenshot(path='/tmp/a3.png'); g.evaluate("document.querySelector('#mi .cu').scrollTop=1e6"); g.wait_for_timeout(150); g.screenshot(path='/tmp/a4.png'); g.tap('#mi-cerrar')
    # Elegir por trabajo, foto e impresión en cada una
    Image.new('RGB', (900, 700), '#c03020').save('/tmp/f.jpg')
    g.evaluate("ir('impr','fotos')"); g.wait_for_timeout(500); g.set_input_files('[data-fo=arch] >> nth=0', '/tmp/f.jpg'); g.wait_for_function('Pro.X.fo&&Pro.X.fo.pags.length>0'); g.wait_for_timeout(800)
    S_ = '[data-tr=fo] [data-c=imp]'; ok('Android: Fotografías ofrece las tres y «Agregar otra»', g.locator(S_ + ' option').count() == 5)
    for n, eq in [('PIXMA', CANON), ('Smart Tank', HP)]:
        g.evaluate("([s,n])=>{const c=document.querySelector(s);c.value=[...c.options].find(o=>o.text.includes(n)).value;c.dispatchEvent(new Event('input',{bubbles:true}));c.dispatchEvent(new Event('change',{bubbles:true}))}", [S_, n]); g.wait_for_timeout(400)
        if eq is CANON: ok('Android: apaga lo que esa impresora no hace', g.evaluate("(()=>{const c=document.querySelector('[data-tr=fo] [data-c=dos]');return c.disabled})()") and 'no la ofrece' in g.inner_text('[data-tr=fo] [data-c=pap]'))
        eq['rec'].clear(); g.evaluate("[...document.querySelectorAll('[data-tr=fo] [data-pa=imprimir]')].at(-1).click()")
        for _ in range(80):
            if any(z[0] == 9 for z in eq['rec']): break
            g.wait_for_timeout(200)
        T = [z for z in eq['rec'] if z[0] == 2]; ok(f'Android: la foto llega a {n} en su formato, una sola vez', len(T) == 1 and dict(T[0][1])['document-format'] in eq['formatos'] and len(T[0][2]) > 5000); g.wait_for_timeout(800)
    ok('Android sin errores ' + str(err), not err); b.close()
nodo.kill()
sys.exit(bool(mal))
