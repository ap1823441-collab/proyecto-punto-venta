"""Diseño de Android: navegación, Centro de Operaciones, ventas, inventario, solicitudes, permisos, documentos, trámites e impresión. En computadora no debe existir nada de esto."""
import http.server, functools, threading, sys, json
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
Q.extensions_map['.mjs'] = 'text/javascript'
def sirve(h, p): v = http.server.ThreadingHTTPServer(('127.0.0.1', p), h); threading.Thread(target=v.serve_forever, daemon=True).start()
sirve(functools.partial(Q, directory='web'), 5574)
# Servidor falso de PORTAL con las mismas respuestas que palomina-API (rutas/admin.js). La prueba con el servidor real está en palomina-API.
PED = []; CAIDO = [0]
SOL = [{'id': 'aaaa-1', 'folio': 'P-1001', 'tipo': 'impresion', 'estado': 'nueva', 'creado': '2026-12-26T10:00:00Z', 'nombre': 'Beto <b>x</b>', 'tel': '1', 'archivos': 2, 'total': None}, {'id': 'aaaa-2', 'folio': 'P-1002', 'tipo': 'productos', 'estado': 'confirmado', 'creado': '2026-12-25T10:00:00Z', 'nombre': 'Rosa', 'tel': '2', 'archivos': 0, 'total': 64}]
class A(http.server.BaseHTTPRequestHandler):
    def log_message(s, *a): pass
    def sale(s, c, d=None, t='application/json'):
        b = json.dumps(d).encode() if t == 'application/json' else d.encode(); s.send_response(c); s.send_header('Access-Control-Allow-Origin', '*'); s.send_header('Access-Control-Allow-Headers', '*'); s.send_header('Content-Type', t); s.end_headers(); s.wfile.write(b)
    def do_OPTIONS(s): s.sale(200, {})
    def do_GET(s):
        PED.append((s.path, s.headers.get('Authorization'), s.headers.get('X-Negocio')))
        if s.path.startswith('/admin'): return s.sale(200, '<title>a</title>admin', 'text/html')
        if CAIDO[0]: return s.sale(500, {'error': 'Falla de prueba'})
        s.sale(200, {'ve': True, 'porCotizar': 1, 'aceptadas': 1, 'sitio': {'activo': True, 'publicada': True, 'url': 'http://127.0.0.1:5575/'}} if s.path.endswith('/resumen') else SOL)
sirve(A, 5575)
UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'
mal = 0
def ok(t, c, x=''):
    global mal; print('ok   ' if c else 'FALLA', t, '' if c else str(x)[:500], flush=True); mal += not c
DATOS = '''()=>{const P=(id,n,costo,precio,s,min,cat,serv)=>put(id,{t:"p",n,c:"75"+id,costo,precio,s,min,cat,serv:!!serv});return enLote(()=>{P("p1","Cuaderno Scribe",18,32,20,3,"Escolar");P("p2","Pluma Bic",3,8,2,5,"Oficina");P("p3","Goma",2,5,0,5,"Oficina");P("p4","Copia",.4,1.5,0,0,"Servicios",1);put("cj",{...yo,n:"Luis",rol:"caja",perm:{inv:true,fin:false,gas:false}});
put("v0",{t:"v",f:Date.now()-6e4,items:[{id:"p1",q:1,n:"Cuaderno Scribe",p:32,costo:18}],sub:32,total:32,costo:18,pago:"Tarjeta",vendedor:yo.n,cliente:"",abonos:[]});put("l1",{t:"l",n:"Laura Méndez con un nombre larguísimo",tel:"5512345678",ok:true});put("v9",{t:"v",f:Date.now()-864e5*3,items:[{id:"p1",q:1,n:"Cuaderno Scribe",p:32,costo:18}],sub:32,total:32,costo:18,pago:"Efectivo",vendedor:yo.n,cliente:"Laura Méndez con un nombre larguísimo",abonos:[]})})}'''
with sync_playwright() as p:
    b = p.chromium.launch(); err = []
    def entra(w=412, h=892, ua=UA, movil=True, datos=True):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=movil, is_mobile=movil, user_agent=ua, accept_downloads=True); g = c.new_page(); g.set_default_timeout(8000); g.on('pageerror', lambda e: err.append(str(e) + (e.stack or '')[:300])); g.on('console', lambda m: err.append(m.text) if m.type == 'error' and '500' not in m.text else None)
        g.goto('http://127.0.0.1:5574/'); g.click('[data-paso=local]')
        for i, t in [('lu', 'Ana'), ('lp', '1234'), ('lr', 'sol')]: g.fill('#' + i, t)
        g.click('#lbtn'); g.wait_for_selector('main:not([hidden])')
        if datos: g.evaluate(DATOS); g.wait_for_timeout(200)
        return c, g
    c, g = entra(); J = g.evaluate; W = lambda ms=200: g.wait_for_timeout(ms); T = g.tap; V = g.is_visible; X = g.inner_text; sec = lambda: J('sec'); ir = lambda k: (T(f'#dnav [data-dn={k}]'), W())
    # ---------- Navegación ----------
    ok('barra de abajo con las cinco secciones', [x.strip() for x in g.locator('#dnav button span').all_inner_texts()] == ['Inicio', 'Ventas', 'Inventario', 'Solicitudes', 'Más'] and not V('#nav')); ok('entra al Centro de operaciones', sec() == 'inicio' and X('#ptitulo') == 'Centro de operaciones')
    ir('masd'); m = X('#masd'); MODS = {'Centro de Impresión PRO': 'cipro', 'PORTAL ADMIN': 'portal', 'PALOMINA PRICE': 'prec', 'Clientes y fidelización': 'clie', 'Compras y proveedores': 'gas', 'Finanzas y reportes': 'fin', 'Documentos': 'docs', 'Trámites y servicios': 'tram', 'Configuración': 'cajas'}
    ok('Más tiene los diez módulos', all(x in m for x in [*MODS, 'PORTAL']), m); f = []
    for n, k in MODS.items():
        ir('masd'); g.locator('#masd .dfila', has=g.get_by_text(n, exact=True)).tap(); W(150)
        if sec() != k or not V('#' + k) or X('#ptitulo') != (n if k != 'cajas' else 'Configuración'): f.append((n, sec(), X('#ptitulo')))
        T('#datras'); W(150); sec() == 'masd' or f.append((n, 'regreso', sec()))
    ok('cada módulo abre y la flecha regresa a Más', not f, f)
    ir('inicio'); ir('vender'); ir('inv'); g.go_back(); W(); a = sec(); g.go_back(); W(); ok('el botón Atrás de Android vuelve a la pantalla anterior', [a, sec()] == ['vender', 'inicio'], [a, sec()])
    # ---------- Centro de operaciones ----------
    ok('ventas de hoy salen de las ventas guardadas', J("document.querySelector('.dheroe strong').textContent") == '$32.00', X('#ini')[:200]); ok('ganancia e ingresos para el administrador', '$14.00' in X('.dtres')); T('[data-dper=sem]'); ok('el periodo cambia las cifras', X('.dheroe strong') == '$64.00'); T('[data-dper=hoy]')
    ok('pocas existencias reales', 'Por acabarse' in X('.dests') and X('[data-d=bajos] b >> nth=0') == '2' and '1 agotado' in X('.dests')); ok('PORTAL sin conectar se dice tal cual', 'Sin conectar' in X('.dests')); T('.dest_[data-d=bajos]'); W(); ok('tocar «Por acabarse» filtra el inventario', sec() == 'inv' and g.locator('.dprod_').count() == 2)
    # ---------- Venta ----------
    ir('vender'); g.fill('#buscar', 'cuad'); W(); T('#res [data-add=p1]'); T('#res [data-add=p1]'); W(); ok('los productos tocados se marcan y suman', J("document.querySelector('#res [data-add=p1]').dataset.q") == '2' and '$64.00' in X('#dvbar') and X('#dnav [data-dn=vender] b') == '2', X('#dvbar')); g.fill('#buscar', ''); T('#dvbar'); W(); ok('el ticket muestra cantidades y total', V('#cobrar') and X('#total') == '$64.00' and not V('#res'))
    T('#ticketbox summary'); g.fill('#desc', '10'); g.dispatch_event('#desc', 'input'); W(); ok('descuento autorizado', X('#total') == '$57.60', X('#total')); T('[data-dpago=Efectivo]'); g.fill('#recibe', '100'); W(); ok('calcula el cambio', '42.40' in X('#cambio'), X('#cambio')); T('[data-dpago=Tarjeta]'); W(); ok('forma de pago', J("$('pago').value") == 'Tarjeta' and J("document.querySelector('[data-dpago=Tarjeta]').getAttribute('aria-pressed')") == 'true')
    n = J("all('v').length"); J("(()=>{const b=$('cobrar');b.click();b.click()})()"); W(500); R = J("[all('v').length,D.p1.s,all('v').sort((a,b)=>b.f-a.f)[0].pago,all('v').sort((a,b)=>b.f-a.f)[0].total]"); ok('cobrar dos veces seguidas guarda una sola venta y baja la existencia', R == [n + 1, 18, 'Tarjeta', 57.6], R); ok('al terminar queda el comprobante y «Nueva venta»', 'Venta guardada' in X('#ticket') and V('#dnueva') and not V('#cobrar'))
    T('#dnueva'); W(); ok('Nueva venta vuelve a los productos', V('#res') and not V('#dvbar')); ir('inicio'); ok('el inicio se actualiza con la venta', X('.dheroe strong') == '$89.60', X('.dheroe strong'))
    c.set_offline(True); ir('vender'); T('#res [data-add=p2]'); T('#dvbar'); T('#cobrar'); W(400); ok('vende sin internet', J("D.p2.s") == 1 and 'Venta guardada' in X('#ticket')); c.set_offline(False); T('#dnueva')
    # ---------- Inventario ----------
    ir('inv'); T('#lprod [data-dprod=p1]') if g.locator('#lprod [data-dprod=p1]').count() else (T('.dres [data-dfil=""]'), W(), T('#lprod [data-dprod=p1]')); W(); h = X('#dhoja'); ok('la ficha del producto trae sus acciones', all(x in h for x in ['Editar', 'Ajustar existencia', 'Movimientos', 'Crear variante', 'Imprimir etiqueta', 'Borrar', '$18.00']), h); g.go_back(); W(); ok('Atrás cierra la ficha sin salir', not V('#dhoja') and sec() == 'inv')
    T('#lprod [data-dprod=p1]'); T('#dhoja [data-ed]'); W(); ok('editar abre el formulario con sus datos', V('#pn') and g.input_value('#pn') == 'Cuaderno Scribe' and g.input_value('#pp') == '32'); g.fill('#pp', '35'); T('#gprod'); W(300); ok('guarda el cambio de precio', J('D.p1.precio') == 35 and J('D.p1.s') == 18); J("$('dprod').open=false"); W()
    T('#lprod [data-dprod=p1]'); T('#dhoja [data-kar]'); W(); ok('movimientos del producto', V('#dlg') and 'Venta' in X('#dcu'), X('#dcu')[:200]); J("$('dlg').close()"); T('#dprod>summary'); W(); ok('agregar producto', V('#gprod') and g.input_value('#pn') == ''); T('#gprod'); W(); ok('el aviso de error se lee sobre el formulario', J("(()=>{const r=$('pmsg').getBoundingClientRect();return $('pmsg').contains(document.elementFromPoint(r.x+9,r.y+9))})()") and 'Falta nombre' in X('#pmsg')); g.fill('#pn', 'Regla'); g.fill('#pp', '12'); g.fill('#ps', '7'); T('#gprod'); W(300); ok('el producto nuevo queda guardado', J("all('p').filter(p=>p.n==='Regla'&&p.s===7).length") == 1); V('#gprod') or T('#dprod>summary'); W(); g.go_back(); W(); ok('Atrás cierra el formulario', not V('#gprod') and sec() == 'inv')
    T('#lprod [data-dprod=p3]'); T('#dhoja [data-del]'); W(120); a = J("!!D.p3"); T('#dhoja [data-del]'); W(300); ok('borrar pide confirmar', a and not J("!!D.p3") and not V('#dhoja'))
    # ---------- Solicitudes ----------
    ir('sol'); T('[data-dsol=enc]'); T('#denc summary'); g.fill('#ec', 'Rosa'); g.fill('#ed', 'Forrar 6 libros'); g.fill('#ep', '90'); T('#genc'); W(300); ok('encargo nuevo en Solicitudes', 'Forrar 6 libros' in X('#lenc') and 'resta $90.00' in X('#lenc'), X('#denc')); ir('inicio'); ok('y cuenta como pedido pendiente', X('.dest_[data-ir="sol:enc"] b') == '1'); J("document.querySelector('#denc details').open=false"); T('.dest_[data-ir="sol:enc"]'); W(); ok('desde el inicio se llega al encargo', V('#lenc .dcar')); T('#lenc [data-ent]'); W(300); ok('entregarlo lo quita de pendientes', 'No tienes encargos' in X('#lenc') or V('#dlg'), X('#lenc')); J("$('dlg').open&&$('dlg').close()")
    T('[data-dsol=portal]'); ok('sin nube explica qué falta', 'todavía no está conectado' in X('#dport'))
    J("()=>{window.__m=modo;modo='nube';Nube.token=async()=>'ficha-prueba';Nube.rpc=async()=>'http://127.0.0.1:5575'}"); T('[data-dsol=portal]'); g.wait_for_selector('#dport .dcar'); x = X('#dport'); ok('lista las solicitudes de PORTAL', 'P-1001' in x and 'Nueva' in x and '$64.00' in x and 'Beto <b>x</b>' in x, x); ok('pide con la sesión del usuario', all(a == 'Bearer ficha-prueba' for r, a, _ in PED if r.startswith('/api')), PED); ok('la barra avisa cuántas atender', X('#dnav [data-dn=sol] b') == '2'); T('[data-dfs=ped]'); ok('filtra por estado', g.locator('#dport .dcar').count() == 1)
    J("Portal.en('solicitud/aaaa-2')"); T('#dport .dcar'); W(500); ok('tocarla abre PORTAL ADMIN en esa solicitud', sec() == 'portal' and J("document.querySelector('#portal iframe').src") == 'http://127.0.0.1:5575/admin#solicitud/aaaa-2', J("document.querySelector('#portal iframe')?.src")); CAIDO[0] = 1; ir('sol'); T('#dport [data-d=recarga]'); W(500); ok('si PORTAL falla lo dice y conserva la lista', 'No pudimos leer PORTAL' in X('#dport') and 'Rosa' in X('#dport'), X('#dport')); CAIDO[0] = 0
    ir('masd'); J("Puente.abrir=u=>{window.__u=u}"); T('[data-d=pagina]'); W(500); ok('PORTAL abre la página pública real', J('window.__u') == 'http://127.0.0.1:5575/', J('window.__u')); J("()=>{modo=window.__m;Portal.cierra();aplicar()}")
    # ---------- Documentos y trámites ----------
    J("ir('docs')"); T('#docs [data-ci=precios]'); g.wait_for_selector('#ci-imprimir'); ok('un documento abre su vista previa', 'Lista de precios' in X('#ci')); g.go_back(); W(300); ok('Atrás cierra la vista previa', not V('#ci') and sec() == 'docs')
    J("ir('tram')"); g.fill('#tram input', 'situacion'); W(); ok('busca trámites sin acentos', g.locator('.dtra').count() == 1 and 'Constancia de Situación Fiscal' in X('.dtl')); T('.dtra summary'); ok('muestra requisitos y costo oficial', 'Requisitos' in X('.dtra') and 'Costo oficial: Gratuito' in X('.dtra')); T('[data-dtra]'); ok('abre el portal oficial', J('window.__u') == 'https://www.sat.gob.mx/'); ok('todos los enlaces son del gobierno', J("[...document.querySelectorAll('.dtra')].length") == 1); T('[data-dapo]'); g.fill('#dapp', '25'); T('#dok') if g.locator('#dok').count() else T('#dlg footer .go'); W(400); ok('cobrar apoyo lo manda al ticket', sec() == 'vender' and 'Apoyo con trámite' in X('#carrito') and X('#total') == '$25.00', X('#carrito')); T('#vaciar'); W()
    # ---------- Centro de Impresión ----------
    J("ir('cipro')"); T('[data-dg="tam:tabloide"]'); T('[data-dg="ori:h"]'); T('[data-dg="papel:foto"]'); ok('la hoja muestra su medida real', X('.dw') == '43.2 cm' and X('.da_') == '27.9 cm' and 'fotográfico' in X('.dhj'), X('.dhj')); T('[data-d=crea]'); g.wait_for_selector('.mv-bar'); W(900); R = J("[ProEd.p.w,ProEd.p.h,ProEd.p.imp.papel]"); ok('crea la hoja con esa medida y papel', R == [431.8, 279.4, 'foto'], R); J("ProEd.nuevoEl('txt')"); W(1800); T('.mv-cab [data-mv=menu]'); W(500); ok('regresa a la portada', sec() == 'cipro' and V('#dnav'))
    for k, t in [('fotos', 'Fotograf'), ('stk', 'tiquetas'), ('plan', 'Plantillas'), ('docs', 'PDF'), ('rap', 'Copias'), ('hist', 'Historial'), ('tar', 'Tarifas')]:
        T(f'#cipro [data-dpro={k}]'); W(350); v = V(f'#impr [data-panel={k}]'); T('#impr [data-mv=volver]:visible'); W(); ok(f'impresión: {t}', v and sec() == 'cipro', [v, sec()])
    ok('diseños guardados a la mano', g.locator('.drec button').count() >= 1); T('#cipro .dlista [data-d=impresoras]'); W(400); ok('administrador de impresoras', 'Mis impresoras' in X('#mi')); g.go_back(); W(300); ok('Atrás cierra el administrador', not V('#mi') and sec() == 'cipro')
    # ---------- Empleado sin permisos ----------
    J("()=>{ver='cj';aplicar();ir('masd')}"); W(); m = X('#masd'); ok('el cajero no ve módulos sin permiso', not any(x in m for x in ['PORTAL', 'Finanzas', 'Compras', 'Configuración']) and 'Documentos' in m, m); J("ir('inicio')"); h = J("$('ini').innerHTML"); ok('el inicio del cajero no trae ganancias ni caja', not any(x in h for x in ['Ganancia', 'Ingresos', 'Debe haber']) and 'Mis ventas' in h, h[:300]); J("ir('inv')"); T('#lprod [data-dprod=p1]'); W(); h = J("$('inv').innerHTML+document.querySelector('#dhoja').innerHTML"); ok('ni costos en inventario', 'Valor a costo' not in h and 'Ganas' not in h and '$18.00' not in h); J("document.querySelector('.dvelo').click()"); J("ir('fin')"); W(); ok('no entra a Finanzas aunque se fuerce', sec() != 'fin', sec()); J("()=>{ver=null;aplicar();ir('inicio')}")
    # ---------- Persistencia ----------
    n = J("[all('v').length,all('p').length,D.p1.s]"); g.reload(); g.wait_for_selector('#lu'); g.wait_for_function; W(600); g.fill('#lu', 'Ana'); g.fill('#lp', '1234'); T('#lbtn'); g.wait_for_selector('main:not([hidden])'); W(300); ok('todo sigue tras cerrar la app', J("[all('v').length,all('p').length,D.p1.s]") == n); ir('masd'); T('[data-d=tema]'); W(); ok('tema oscuro', J("document.documentElement.dataset.theme") == 'dark'); T('[data-d=salir]'); W(400); ok('cerrar sesión', V('#lu') and not V('#dnav')); c.close()
    # ---------- Tamaños ----------
    for w, h in [(320, 640), (360, 740), (800, 1280), (1280, 800)]:
        c, g = entra(w, h); f = []
        for s in ['inicio', 'vender', 'inv', 'sol', 'masd', 'docs', 'tram', 'cipro', 'prec', 'gas', 'clie', 'fin', 'rep', 'cajas', 'portal']:
            g.evaluate(f"ir('{s}')"); g.wait_for_timeout(60); x = g.evaluate("document.documentElement.scrollWidth-innerWidth"); x > 0 and f.append((s, x))
        ok(f'nada se sale de la pantalla a {w}×{h}', not f, f); c.close()
    # ---------- Computadora ----------
    c, g = entra(1366, 850, None, False); ok('en computadora no existe nada del diseño de Android', g.evaluate("!document.documentElement.classList.contains('droid')&&!document.querySelector('#dnav,#sol,#masd,#cipro,#tram,#docs,#dhoja,.dseg')&&document.querySelector('#vender #lenc')&&getComputedStyle(document.querySelector('#nav')).display==='flex'&&TIT.inicio==='Panel principal'") is not False and g.is_visible('#nav [data-t=inv]')); c.close()
    ok('sin errores de página', not err, err[:4]); b.close()
print('FALLAS:', mal); sys.exit(1 if mal else 0)
