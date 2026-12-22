"""Investigador de precios de principio a fin: buscar, repetidos, importar Excel, cotizar, comparar, calcular, aprobar y pasar al inventario."""
import http.server, functools, threading, sys, json, os, time, openpyxl
from playwright.sync_api import sync_playwright
from util import va
import nube_falsa as nf
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
v = http.server.ThreadingHTTPServer(('127.0.0.1', 5571), functools.partial(Q, directory='web')); threading.Thread(target=v.serve_forever, daemon=True).start()
nube = http.server.ThreadingHTTPServer(('127.0.0.1', 5572), nf.H); threading.Thread(target=nube.serve_forever, daemon=True).start()
F = os.environ.get('FOTOS', '/tmp/fotos'); os.makedirs(F, exist_ok=True); mal = n_ = 0
def ok(n, c, x=''):
    global mal, n_; print('ok   ' if c else 'FALLA', n, '' if c else str(x)[:700], flush=True); mal += not c; n_ += 1
HOY = time.strftime('%Y-%m-%d')
RESP = json.dumps([
 {'proveedor': 'Tony Superpapelerías', 'producto': 'Cuaderno Espiral de 100 Hojas Profesional C-7 Scribe', 'precio': 54.32, 'enlace': 'https://www.tony.com.mx/cuaderno-espiral-de-100-hojas-profesional-c-7-scribe-1087823/p', 'fecha': HOY, 'envio': None, 'uso': 'ambos'},
 {'proveedor': 'Office Depot', 'producto': 'Cuaderno Profesional Scribe Clásico Cuadro Grande 100 hojas', 'precio': '$69.00', 'enlace': 'https://www.officedepot.com.mx/p/11053', 'fecha': HOY, 'uso': 'venta'},
 {'proveedor': 'Amazon México', 'producto': 'Scribe Cuaderno Profesional Cuadro Grande 100 Hojas', 'precio': 89, 'enlace': 'https://www.amazon.com.mx/dp/B00ZDGVACS', 'fecha': HOY, 'uso': 'venta'},
 {'proveedor': 'Tienda sin liga', 'precio': 20, 'uso': 'compra'}, {'proveedor': 'Tienda mala', 'precio': 'consultar'}], ensure_ascii=False)
with sync_playwright() as p:
    b = p.chromium.launch(); err = []
    def pag(c):
        g = c.new_page(); g.set_default_timeout(7000); g.on('pageerror', lambda e: err.append(str(e))); g.on('console', lambda m: err.append(m.text) if m.type == 'error' and '40' not in m.text else None); return g
    T = lambda g, t: g.evaluate("t=>all(t)", t); W = lambda g, n=250: g.wait_for_timeout(n); P = lambda g, n: g.evaluate("n=>all('p').find(p=>p.n===n)", n)
    def hasta(g, i, t, s=12):
        for _ in range(s * 8):
            if t in g.inner_text(i): return True
            g.wait_for_timeout(125)
        return False
    c = b.new_context(viewport={'width': 1366, 'height': 850}, accept_downloads=True); c.grant_permissions(['clipboard-read', 'clipboard-write']); A = pag(c); A.goto('http://127.0.0.1:5571/'); A.click('[data-paso=local]')
    for i, t in [('lu', 'Ana'), ('lp', '1234'), ('lr', 'sol')]: A.fill('#' + i, t)
    A.click('#lbtn'); A.wait_for_selector('#salir')
    def prod(g, ver=True, **k):
        va(g, 'inv', 'cat'); g.evaluate("limpiar();$('dprod').open=true")
        for i, t in k.items(): g.fill('#' + i, str(t))
        g.click('#gprod'); W(g)
    prod(A, pn='Lápiz Mirado No. 2', pc='036000291452', pco=4, pp=7, ps=30, pcat='Escritura'); prod(A, pn='Pegamento blanco 110 g', pco=20, pp=22, ps=5)
    # --- investigar desde el formulario de alta
    A.evaluate("limpiar();$('dprod').open=true"); A.fill('#pn', 'Cuaderno profesional Scribe 100 hojas'); A.click('#pinvb'); W(A); ok('«Investigar producto» lleva el nombre', A.is_visible('#prec') and A.input_value('#piq') == 'Cuaderno profesional Scribe 100 hojas' and 'Producto nuevo' in A.inner_text('#pisel'))
    L = A.evaluate("[...document.querySelectorAll('#pilug a')].map(a=>a.href)"); ok('búsquedas reales en 9 lugares', len(L) == 9 and any('mercadolibre.com.mx/cuaderno-profesional-scribe-100h' in x or 'cuaderno-profesional-scribe-100' in x for x in L) and any('amazon.com.mx/s?k=Cuaderno%20profesional' in x for x in L), L)
    ok('sin nube la automática está apagada y lo explica', A.is_disabled('#piauto') and 'Necesita tu nube' in A.inner_text('#piaviso'))
    A.click('#picop'); W(A); ok('copia la petición', 'Cuaderno profesional Scribe 100 hojas' in A.evaluate('navigator.clipboard.readText()'))
    A.fill('#pitxt', 'no encontré nada'); A.click('#pileer'); ok('respuesta sin datos se rechaza', 'No encontré precios' in A.inner_text('#pimsg')); A.fill('#pitxt', 'Claro:\n' + RESP); A.click('#pileer'); W(A); t = A.inner_text('#pirev'); ok('revisión antes de guardar', A.locator('[data-rq]').count() == 4 and 'el precio no es válido' in t and 'Estimación' in t and not T(A, 'q'), t); A.screenshot(path=f'{F}/30-investigar.png', full_page=True)
    A.click('#prgua'); hasta(A, '#pimsg', 'guardadas'); q = T(A, 'q'); f = T(A, 'f')[0]; ok('guarda ficha, 4 cotizaciones y la investigación', len(q) == 4 and len(T(A, 'f')) == 1 and len(T(A, 'i')) == 1 and all(x['fid'] == f['id'] for x in q) and len(T(A, 'p')) == 2); ok('nada se declara comprobado solo', sorted(x['tipo'] for x in q) == ['est', 'pub', 'pub', 'pub'])
    A.fill('#pitxt', RESP); A.click('#pileer'); A.click('#prgua'); W(A); ok('repetir el mismo día no duplica', len(T(A, 'q')) == 4 and len(T(A, 'i')) == 2)
    # --- anotar a mano
    A.click('#pianot'); A.fill('#ap1', 'Mayorista Centro'); A.fill('#ap2', '-5'); A.click('#dok'); W(A); ok('importe inválido se rechaza', 'precio no es válido' in A.inner_text('#derr') and len(T(A, 'q')) == 4)
    for i, t in [('ap2', '480'), ('ap4', '12'), ('ap5', '120'), ('ap6', '2')]: A.fill('#' + i, t)
    A.click('#dcu details >> nth=0 >> summary'); A.select_option('#apf', '4'); A.fill('#apg', '15'); A.select_option('#aph', 'si'); A.check('#apz'); A.screenshot(path=f'{F}/31-anotar.png'); A.click('#dok'); W(A); q = [x for x in T(A, 'q') if x['prov'] == 'Mayorista Centro'][0]; ok('precio de proveedor comprobado', q['tipo'] == 'comp' and q['piezas'] == 12 and q['envio'] == 120 and q['credito'] == 15)
    # --- comparar
    A.click('#prec [data-sub=comp]'); A.fill('#pccant', '24'); W(A); t = A.inner_text('#pcres'); ok('comparador: (960+120)/24 = 45 por pieza', '$45.00' in t and '24 piezas por $1080.00' in t, t[:400]); ok('el mayorista gana en costo completo y condiciones', 'Más económico\nMayorista Centro' in t and 'Mejores condiciones\nMayorista Centro' in t, t[:300]); ok('dice qué dato falta', 'Falta: envío' in t and 'Office Depot' not in t); A.select_option('#pcord', 'dias'); W(A); ok('ordena por entrega', A.locator('#pcres .r b').first.inner_text() == 'Mayorista Centro'); A.screenshot(path=f'{F}/32-comparar.png')
    # --- calcular
    A.locator('#pcres .r:has-text("Mayorista Centro") [data-cusa]').click(); W(A); t = A.inner_text('#kcos'); ok('calculadora toma costo, envío y piezas', '$45.00' in t and '$960.00' in t and '$120.00' in t, t); t = A.inner_text('#kres'); ok('tres precios con mercado real 54.32, 69 y 89', all(x in t for x in ['Competitivo', 'Recomendado', 'Mayor margen', '$66.50', '$69.50', '$54.32 a $89.00', 'Precio mínimo permitido', '$53.00']), t); A.fill('#ka', '10'); A.fill('#kb', '4900'); W(A); t = A.inner_text('#kres'); ok('paquete y punto de equilibrio: 24.50 × 10 y 4900 ÷ 24.50', '$245.00' in t and 'con 200 piezas' in t, t); A.screenshot(path=f'{F}/33-calcular.png')
    A.fill('#k7', '120'); W(A); ok('margen imposible se explica', 'entre 1 y 94' in A.inner_text('#kres')); A.fill('#k7', '35'); W(A)
    # --- al inventario
    A.locator('#kres [data-kpre]').nth(1).click(); W(A); ok('pasa los datos al formulario', A.is_visible('#inv') and A.input_value('#pn').startswith('Cuaderno') and A.input_value('#pp') == '69.5' and A.input_value('#pco') == '45' and not P(A, 'Cuaderno profesional Scribe 100 hojas')); A.fill('#ps', '24'); A.fill('#pcat', 'Cuadernos'); A.click('#gprod'); W(A); x = P(A, 'Cuaderno profesional Scribe 100 hojas'); ok('producto en inventario y enlazado a su ficha', x['s'] == 24 and x['costo'] == 45 and x['precio'] == 69.5 and T(A, 'f')[0]['pid'] == x['id']); ok('historial inicial de costo y precio', any(h['pid'] == x['id'] and h['pn'] == 69.5 and h['cn'] == 45 for h in T(A, 'h')))
    # --- buscador y ficha
    va(A, 'prec', 'bus'); A.fill('#pq', 'cuadreno scrive'); W(A); ok('encuentra con errores al escribir', 'Cuaderno profesional Scribe' in A.inner_text('#pbus') and '24 pzas' in A.inner_text('#pbus')); A.fill('#pq', '0036000291452'); W(A); ok('encuentra por código', 'Lápiz Mirado' in A.inner_text('#pbus') and 'Mismo código' in A.inner_text('#pbus')); A.fill('#pq', 'Cuaderno scribe'); W(A); A.screenshot(path=f'{F}/34-buscar.png'); A.click('#pbus [data-pf]'); W(A); t = A.inner_text('#dcu'); ok('ficha completa', all(k in t for k in ['$69.50', '$45.00', 'Recargo', 'Mercado', 'Tony Superpapelerías', 'Comprobado', 'Publicado', 'Alta']), t[:600]); A.screenshot(path=f'{F}/35-ficha.png')
    A.click('[data-pedi]'); A.fill('#fz2', 'Libreta C7; Profesional Scribe'); A.fill('#fz3', 'Scribe'); A.fill('#fz4', 'C-7'); A.select_option('#fzd', 'apro'); A.click('#dok'); W(A); A.fill('#pq', 'libreta c7'); W(A); ok('nombres alternativos funcionan', 'Cuaderno profesional Scribe' in A.inner_text('#pbus') and T(A, 'f')[0]['val'] == 'apro')
    # --- repetidos
    prod(A, pn='Scribe cuaderno profesional 100 hjs', pp=60, ps=1); ok('avisa de un producto parecido', 'Se parece a «Cuaderno profesional Scribe 100 hojas»' in A.inner_text('#pmsg') and len(T(A, 'p')) == 3, A.inner_text('#pmsg')); A.fill('#pn', 'Cuaderno profesional Scribe 200 hojas'); A.click('#gprod'); W(A); ok('200 hojas sí es otro producto', len(T(A, 'p')) == 4)
    va(A, 'prec', 'cat'); A.click('#pcnue'); A.fill('#fz1', 'Otro'); A.fill('#fz3', 'SCRIBE'); A.fill('#fz4', 'c 7'); A.click('#dok'); W(A); ok('no crea ficha con misma marca y modelo', 'Ya existe' in A.inner_text('#derr')); A.click('#dno')
    # --- consultar catálogo desde el alta
    va(A, 'inv', 'cat'); A.evaluate("limpiar();$('dprod').open=true"); A.fill('#pn', 'lapiz'); A.click('#pconb'); W(A); ok('«Consultar catálogo» encuentra el que ya tienes', 'Ya está en tu inventario' in A.inner_text('#cqr')); A.click('#cqr [data-penv]'); W(A); ok('y abre ese producto', A.input_value('#pn') == 'Lápiz Mirado No. 2' and A.inner_text('#ptit') == 'Editar producto')
    A.fill('#pp', '8'); A.click('#gprod'); W(A); h = [x for x in T(A, 'h') if x['pa'] == 7 and x['pn'] == 8]; ok('cambio de precio queda en la historia', len(h) == 1 and h[0]['u'] == 'Ana')
    # --- importar Excel
    w = openpyxl.Workbook(); s = w.active; [s.append(r) for r in [['Nombre', 'Marca', 'Código de barras', 'Costo', 'Proveedor', 'Categoría'], ['Pluma azul punto medio', 'Bic', 7501014511221, 4.5, 'Mayorista Centro', 'Escritura'], ['Lápiz Mirado No 2', 'Berol', '036000291452', 3.5, 'Mayorista Centro', ''], ['Pluma azul punto medio', '', '', 4, '', ''], ['', 'X', '', 1, '', ''], ['Folder carta', '', '', 'gratis', '', ''], ['Cuaderno profesional Scribe raya', '', '', 50, '', '']]]; w.save('/tmp/imp.xlsx')
    va(A, 'prec', 'cat'); A.set_input_files('#pcimp', '/tmp/imp.xlsx'); A.wait_for_selector('#dlg[open]'); t = A.inner_text('#dcu'); ok('revisa el Excel antes de guardar', all(k in t for k in ['Repetido con el renglón 2', 'falta el nombre', 'no es un importe', 'Mismo código']) and len(T(A, 'f')) == 1, t[:900]); A.screenshot(path=f'{F}/36-importar.png'); A.click('#dok'); hasta(A, '#pcmsg', 'guardados'); L = T(A, 'f'); ok('importa nuevos y completa existentes sin tocar inventario', {x['n'] for x in L} >= {'Pluma azul punto medio', 'Lápiz Mirado No. 2'} and next(x for x in L if x['n'].startswith('Lápiz'))['marca'] == 'Berol' and len(T(A, 'p')) == 4 and P(A, 'Lápiz Mirado No. 2')['costo'] == 4, [x['n'] for x in L])
    n0 = len(T(A, 'f')); A.set_input_files('#pcimp', '/tmp/imp.xlsx'); A.wait_for_selector('#dlg[open]'); A.click('#dok'); W(A, 500); ok('importar dos veces no duplica fichas', len(T(A, 'f')) == n0)
    with A.expect_download() as d: A.click('#pcxls')
    d.value.save_as('/tmp/exp.xlsx'); R = [[x.value for x in r] for r in openpyxl.load_workbook('/tmp/exp.xlsx').active]; ok('exporta Excel', R[0][0] == 'Nombre' and len(R) - 1 == A.evaluate('maestro().length') and any(r[7] == '7501014511221' for r in R), R[:3])
    A.set_input_files('#pcimp', '/tmp/exp.xlsx'); A.wait_for_selector('#dlg[open]'); ok('lo exportado se puede volver a importar', A.evaluate("[...document.querySelectorAll('#dcu .tarjetas b')].map(x=>x.textContent)")[0] == '0' and A.evaluate("[...document.querySelectorAll('#dcu .tarjetas b')].map(x=>x.textContent)")[3] == '0', A.inner_text('#dcu')[:500]); A.click('#dno')
    with A.expect_download() as d: A.click('#pccsv')
    d.value.save_as('/tmp/exp.csv'); A.set_input_files('#pcimp', '/tmp/exp.csv'); A.wait_for_selector('#dlg[open]'); ok('CSV va y vuelve', 'Error\n0' in A.inner_text('#dcu')); A.click('#dno'); A.set_input_files('#pcimp', '/tmp/prod.jpg' if os.path.exists('/tmp/prod.jpg') else '/tmp/imp.xlsx'); W(A, 400); A.keyboard.press('Escape')
    # --- alertas, aumento de costo y aprobación
    A.click('#prec [data-sub=aler]'); W(A); t = A.inner_text('#pal'); ok('alerta de margen bajo', 'Pegamento blanco 110 g' in t and 'Margen de 9.1 %' in t, t[:400]); A.fill('#g1', '30'); A.fill('#g2', '20'); A.click('#greg'); W(A); ok('guarda reglas del negocio', A.evaluate('reglas().minimo') == 20 and A.evaluate('reglas().margen') == 30); A.locator('#pal .r:has-text("Pegamento") [data-asu]').click(); W(A); ok('no cambia sin confirmar', P(A, 'Pegamento blanco 110 g')['precio'] == 22); A.click('#dok'); W(A); ok('precio aprobado: 20/(1−0.30) → 29', P(A, 'Pegamento blanco 110 g')['precio'] == 29 and 'Pegamento' not in A.inner_text('#pal'), P(A, 'Pegamento blanco 110 g'))
    A.evaluate("enLote(()=>recibir(all('p').find(p=>p.n.startsWith('Lápiz')).id,10,40,'Centro'))"); W(A); A.evaluate("enLote(()=>recibir(all('p').find(p=>p.n.startsWith('Lápiz')).id,10,60,'Centro'))"); W(A); t = A.inner_text('#pal'); ok('detecta que subió el costo', 'Tu costo subió de $4.00 a $6.00' in t, t[:500]); A.screenshot(path=f'{F}/37-alertas.png')
    A.evaluate("ir('vender')"); A.click('#campana'); W(A); ok('aviso en la campana', 'margen bajo o costo más alto' in A.inner_text('#pavisos')); A.click('#campana')
    va(A, 'prec', 'pend'); W(A); ok('pendientes de cotizar', 'Cuaderno profesional Scribe 200 hojas' in A.inner_text('#ppl'), A.inner_text('#ppl')[:300]); A.click('#prec [data-sub=hist]'); W(A); ok('historial con fecha y fuente', 'Asistente' in A.inner_text('#phl') and 'Importación' in A.inner_text('#phl') and 'Captura manual' in A.inner_text('#phl'))
    A.evaluate("escoge(all('f')[0].id,'inve')"); W(A); k = len(T(A, 'q')); A.locator('#piq2 [data-qver]').first.click(); A.click('#dok'); W(A); A.locator('#piq2 [data-qan]').last.click(); A.click('#dok'); W(A); ok('comprobar y anular conservan la historia', len(T(A, 'q')) == k and any(x.get('anul') for x in T(A, 'q')) and any(x.get('ver') for x in T(A, 'q')))
    # --- la venta sigue igual y todo sobrevive al cierre y al respaldo
    va(A, 'vender'); A.fill('#buscar', 'scribe 100'); A.press('#buscar', 'Enter'); A.click('#cobrar'); W(A, 500); ok('se vende el producto agregado', P(A, 'Cuaderno profesional Scribe 100 hojas')['s'] == 23 and T(A, 'v')[0]['total'] == 69.5); m0 = A.evaluate("['f','q','i','h','p'].map(t=>all(t).length)"); A.reload(); A.fill('#lu', 'Ana'); A.fill('#lp', '1234'); A.click('#lbtn'); A.wait_for_selector('#salir'); ok('todo sigue al reabrir', A.evaluate("['f','q','i','h','p'].map(t=>all(t).length)") == m0)
    va(A, 'cajas', 'dat')
    with A.expect_download() as d: A.click('#resp')
    d.value.save_as('/tmp/rc.json'); A.click('#cajas [data-sub=neg]'); A.fill('#nneg', 'Palomina'); A.click('#gneg'); W(A); ok('cambiar el nombre no borra las reglas', A.evaluate('reglas().minimo') == 20)
    # --- texto malicioso en una respuesta no se ejecuta
    va(A, 'prec', 'inve'); A.fill('#piq', 'Goma <img src=x onerror=window.__x=1>'); W(A); A.fill('#pitxt', json.dumps([{'proveedor': '<img src=x onerror=window.__x=1>', 'precio': 3, 'enlace': 'javascript:window.__x=1'}])); A.click('#pileer'); W(A); A.click('#prgua'); W(A); A.click('#prec [data-sub=comp]'); W(A); ok('una respuesta con código no se ejecuta', A.evaluate('window.__x') is None and not A.evaluate("[...document.querySelectorAll('#prec a')].some(a=>/^javascript/i.test(a.href))"))
    # --- nube: permisos, propuestas y búsqueda automática
    c2 = b.new_context(viewport={'width': 1200, 'height': 800}); N = pag(c2); N.goto('http://127.0.0.1:5571/'); N.evaluate("()=>{Nube.conectar('http://127.0.0.1:5572','clave-publica-prueba')}"); N.reload(); N.evaluate("async()=>{await Nube.registrar('due@x.mx','secreta88');await abrirNegocio(await Nube.rpc('pv_crear_negocio',{p_negocio:'Palomina',p_nombre:'Dueña'}))}"); N.wait_for_selector('#salir'); va(N, 'cajas', 'dat'); N.set_input_files('#rest', '/tmp/rc.json'); hasta(N, '#rmsg', 'Se recuperaron', 30)
    for _ in range(80):
        if N.evaluate('Nube.pendientes') == 0: break
        W(N, 200)
    ok('el respaldo completo sube a la nube sin rechazos', N.evaluate('Nube.pendientes') == 0 and not N.inner_text('#rechazo') and N.evaluate("['f','q','i','h','p'].map(t=>all(t).length)") == m0, [N.inner_text('#rechazo'), N.evaluate("['f','q','i','h','p'].map(t=>all(t).length)"), m0])
    llam = []
    def fun(ruta, d, tok): llam.append((ruta, d, tok)); return resp_f
    va(N, 'prec', 'inve'); N.fill('#piq', 'Tijeras Maped 13 cm'); W(N); nf.FUNCION = None; N.click('#piauto'); hasta(N, '#pimsg', '⚠️'); ok('si la función no está instalada lo dice', '⚠️' in N.inner_text('#pimsg'), N.inner_text('#pimsg'))
    resp_f = (200, {'cotizaciones': [{'proveedor': 'Tienda A', 'precio': 38, 'enlace': 'https://a.mx/t', 'uso': 'venta', 'fecha': None}], 'descartadas': [{'proveedor': 'Falsa', 'motivo': 'el enlace no salió en la búsqueda'}]}); nf.FUNCION = fun; N.click('#piauto'); hasta(N, '#pirev', 'Tienda A'); ok('búsqueda automática pasa por revisión', 'Falsa' in N.inner_text('#pirev') and not [q for q in T(N, 'q') if q['prov'] == 'Tienda A'] and llam[0][0].endswith('/investigar') and llam[0][1]['negocio'] and llam[0][2]); N.click('#prgua'); W(N, 600); ok('y se guarda con su fuente', [q['fuente'] for q in T(N, 'q') if q['prov'] == 'Tienda A'] == ['Búsqueda automática']); resp_f = (403, {'message': 'Ya usaste las investigaciones automáticas de hoy'}); N.click('#piauto'); ok('respeta el tope diario', hasta(N, '#pimsg', 'Ya usaste'))
    cod = N.evaluate("()=>Nube.rpc('pv_invitar',{p_negocio:JSON.parse(localStorage.getItem('pv.neg')),p_nombre:'Caro',p_rol:'cajero'})"); c3 = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True); C = pag(c3); C.goto('http://127.0.0.1:5571/'); C.evaluate("()=>{Nube.conectar('http://127.0.0.1:5572','clave-publica-prueba')}"); C.reload(); C.evaluate("async c=>{await Nube.registrar('caro@x.mx','secreta88');await abrirNegocio(await Nube.rpc('pv_unirse',{p_codigo:c}))}", cod); C.wait_for_selector('#salir'); ok('cajera sin permiso no ve precios ni cotizaciones', C.evaluate("document.querySelector('#nav [data-t=prec]').hidden") and not T(C, 'q') and not T(C, 'f'))
    for _ in range(60):
        N.evaluate('Nube.sincronizar()'); W(N)
        if N.evaluate("all('u').some(u=>u.n==='Caro')"): break
    N.evaluate("()=>{const u=all('u').find(u=>u.n==='Caro');const{id,...d}=u;return put(id,{...d,perm:{inv:true}})}"); N.evaluate('Nube.sincronizar()')
    for _ in range(60):
        C.evaluate('Nube.sincronizar()'); W(C)
        if T(C, 'q'): break
    pid = P(C, 'Pegamento blanco 110 g')['id']; va(C, 'inv', 'cat'); C.evaluate("id=>document.querySelector(`[data-ed=\"${id}\"]`).click()", pid); C.fill('#pp', '31'); C.click('#gprod'); W(C, 900); ok('empleada propone, no cambia el precio', P(C, 'Pegamento blanco 110 g')['precio'] == 29 and 'espera la aprobación' in C.inner_text('#pmsg'), C.inner_text('#pmsg'))
    for _ in range(40):
        N.evaluate('Nube.sincronizar()'); W(N)
        if T(N, 'x'): break
    va(N, 'prec', 'aler'); W(N); ok('la dueña ve la propuesta', 'Caro propone $31.00' in N.inner_text('#pal'), N.inner_text('#pal')[:300]); N.click('[data-xok]'); W(N, 900); ok('al aprobar cambia el precio y queda la historia', P(N, 'Pegamento blanco 110 g')['precio'] == 31 and any(h['mot'] == 'Propuesta de Caro' for h in T(N, 'h')) and T(N, 'x')[0]['est'] == 'ok' and not N.inner_text('#rechazo'))
    # --- celular
    va(C, 'prec'); w_ = []
    for s in ['bus', 'cat', 'inve', 'comp', 'calc', 'hist', 'pend', 'aler']: C.click(f'#prec [data-sub={s}]'); W(C, 120); w_.append(C.evaluate('document.documentElement.scrollWidth'))
    ok('celular sin desbordes en las 8 secciones', max(w_) <= 390, w_); C.evaluate("escoge(all('f').find(f=>f.n.includes('Scribe')).id,'calc')"); W(C); C.screenshot(path=f'{F}/40-cel-calc.png'); C.click('#prec [data-sub=inve]'); W(C); C.screenshot(path=f'{F}/41-cel-inve.png'); C.evaluate("escoge(all('f').find(f=>f.n.includes('Scribe')).id,'comp')"); W(C); C.screenshot(path=f'{F}/42-cel-comp.png'); C.click('#prec [data-sub=bus]'); C.fill('#pq', 'cuaderno'); W(C); C.screenshot(path=f'{F}/43-cel-bus.png')
    ch = C.evaluate("[...document.querySelectorAll('#prec button,#prec .bot')].filter(b=>b.offsetParent&&b.offsetHeight<36).map(b=>b.textContent)"); ok('botones fáciles de tocar', not ch, ch)
    # --- volumen
    A.evaluate("""async()=>{const L=[];for(let i=0;i<4000;i++)L.push(['fz'+i,{t:'f',n:'Artículo '+['pluma','libreta','folder','goma'][i%4]+' marca'+i%90+' modelo '+i,alias:[],cods:['88'+i],val:'pend',f:1}],['qz'+i,{t:'q',fid:'fz'+i,prov:'P'+i%20,precio:10+i%7,tipo:'pub',uso:'ambos',f:Date.now(),piezas:1,envio:0}]);for(let i=0;i<2000;i++)L.push(['pz'+i,{t:'p',n:'Prod '+i,c:'9'+i,costo:9,precio:20,s:100,min:3}],['gz'+i,{t:'g',tipo:'Compra de mercancía',pid:'pz'+i,q:3,monto:27,n:'x',f:Date.now()-i}]);await Local.escribir(L)}"""); A.reload(); A.fill('#lu', 'Ana'); A.fill('#lp', '1234'); A.click('#lbtn'); A.wait_for_selector('#salir'); ms = {}
    for s in ['bus', 'cat', 'pend', 'aler']: ms[s] = A.evaluate("s=>{const a=performance.now();ir('prec',s);return Math.round(performance.now()-a)}", s)
    ms['escribir'] = A.evaluate("()=>{ir('prec','bus');$('pq').value='libreta marca3';const a=performance.now();$('pq').oninput();return Math.round(performance.now()-a)}"); ms['vender'] = A.evaluate("()=>{const a=performance.now();ir('vender');return Math.round(performance.now()-a)}"); print('     ms con 4000 fichas y 2000 productos:', ms); ok('rápido con catálogo grande', max(ms.values()) < 1500)
    ok('sin errores de pantalla', not err, err[:4]); b.close()
print(f'{n_ - mal} de {n_}'); sys.exit(bool(mal))
