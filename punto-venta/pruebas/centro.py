"""Centro de impresión en el navegador: documentos, vista previa, PDF, formatos de impresora y WhatsApp."""
import http.server, functools, threading, sys, re, subprocess, json, base64, os
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
from util import va
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
Q.extensions_map['.mjs'] = 'text/javascript'
v = http.server.ThreadingHTTPServer(('127.0.0.1', 5548), functools.partial(Q, directory='web')); threading.Thread(target=v.serve_forever, daemon=True).start()
mal = 0
def ok(n, c):
    global mal; print('ok   ' if c else 'FALLA', n, flush=True); mal += not c
im = Image.new('RGB', (900, 1200), '#3a7'); d = ImageDraw.Draw(im); d.ellipse((250, 200, 650, 700), fill='#fc9'); d.rectangle((0, 0, 60, 60), fill='red'); im.save('/tmp/foto.jpg')
Image.new('RGB', (800, 500), '#46c').save('/tmp/foto2.png')
with sync_playwright() as p:
    b = p.chromium.launch(); err = []
    def nueva(w, h, **k):
        c = b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True, **k); g = c.new_page(); g.set_default_timeout(8000)
        g.on('pageerror', lambda e: err.append(str(e))); g.on('console', lambda m: err.append(m.text) if m.type == 'error' else None)
        g.goto('http://127.0.0.1:5548/'); g.click('[data-paso=local]'); g.fill('#lu', 'Ana'); g.fill('#lp', '1234'); g.fill('#lr', 'sol'); g.click('#lbtn'); g.wait_for_selector('#salir')
        va(g,'inv','imp'); g.fill('#imp', '\n'.join(f'Producto {i} con nombre largo\t10\t{20+i}\t{i}\t75{i:03}' for i in range(1, 91))); g.click('#gimp'); g.wait_for_timeout(300)
        va(g,'vender'); g.fill('#buscar', '3*75005'); g.press('#buscar', 'Enter'); g.click('#cobrar'); return c, g
    L = lambda g: g.wait_for_timeout(450)
    hojas = lambda g: g.locator('.ci-hojas canvas').count()
    info = lambda g: g.inner_text('.ci-hojas figcaption >> nth=0')
    c, A = nueva(1366, 768)
    A.click('#ticket [data-ci=ticket] >> nth=0'); L(A); ok('la venta abre su ticket', '80 mm' in info(A) and A.is_enabled('footer [data-a=imprimir]')); A.screenshot(path='/tmp/c1.png')
    ok('hoja completa visible sin desplazarse', A.evaluate("(()=>{const v=document.querySelector('.ci-vista');return v.scrollHeight<=v.clientHeight+2&&document.documentElement.scrollHeight<=innerHeight+2||document.body.classList.contains('ci-abierto')})()"))
    for k in ['nota','cotizacion','etiquetas','precios','inventario','surtido','cartel','corte','finanzas','gastos','cliente','foto','archivo']:
        A.click(f'.ci-docs [data-v={k}]'); L(A); ok('documento ' + k, hojas(A) == 1 and A.locator('.ci-docs .on').get_attribute('data-v') == k)
    A.click('.ci-docs [data-v=inventario]'); L(A); n = int(A.inner_text('.ci-pag').split(' de ')[1]); ok(f'varias paginas ({n})', n > 1)
    A.click('[data-a=todas]'); L(A); ok('ver todas las paginas', hojas(A) == n); A.click('[data-a=todas]'); A.click('.ci-barra [data-a=sig]'); L(A); ok('pasar pagina', A.inner_text('.ci-pag').startswith('2'))
    z = A.inner_text('.ci-zoom'); A.click('[data-a=mas]'); L(A); ok('ampliar', A.inner_text('.ci-zoom') != z); A.click('[data-a=completa]')
    A.click('[data-a=girar]'); L(A); ok('girar hoja', info(A).startswith('279 mm')); A.click('[data-a=girar]')
    A.click('[data-a=marg]'); L(A); ok('ocultar margenes', A.locator('.ci-hojas i').count() == 0); A.click('[data-a=marg]')
    with A.expect_download() as dl: A.click('[data-a=guardar]')
    dl.value.save_as('/tmp/inv.pdf'); r = subprocess.run(['pdfinfo', '/tmp/inv.pdf'], capture_output=True, text=True).stdout
    ok('PDF valido, mismas paginas y carta', re.search(rf'Pages:\s+{n}\b', r) and '612' in r and '79' in r and subprocess.run(['qpdf', '--check', '/tmp/inv.pdf'], capture_output=True).returncode == 0)
    # la vista previa y el PDF son la misma imagen
    A.click('.ci-docs [data-v=foto]'); L(A); ok('sin foto no deja imprimir', A.is_disabled('footer [data-a=imprimir]'))
    A.set_input_files('#ci-foto', ['/tmp/foto.jpg', '/tmp/foto2.png']); L(A); L(A)
    A.click('.ci-tabs [data-v=accesos]'); A.screenshot(path='/tmp/c2.png'); A.click('.rap [data-v=cred]'); L(A); ok('acceso credencial en papel 4x6', '102 mm' in info(A) and 'caben' in A.inner_text('.ci-info')); A.screenshot(path='/tmp/c3.png')

    A.click('.ci-tabs [data-v=accesos]'); A.click('.rap [data-v=f46]'); L(A); foto = lambda: A.evaluate("document.querySelector('.ci-hojas canvas').toDataURL()"); a1 = foto()
    A.click('.ci-tabs [data-v=composicion]'); A.fill('.ci-panel [data-k=zoom]', '180'); L(A); a2 = foto(); bx = A.locator('.ci-hojas canvas').bounding_box(); A.mouse.move(bx['x']+80, bx['y']+80); A.mouse.down(); A.mouse.move(bx['x']+130, bx['y']+120, steps=4); A.mouse.up(); L(A); a3 = foto(); ok('ampliar y arrastrar cambian el encuadre', a1 != a2 != a3); A.screenshot(path='/tmp/c4.png')
    A.click('[data-a=centrar]'); L(A); ok('centrar regresa', foto() == a2)
    with A.expect_download() as dl: A.click('[data-a=guardar]')
    dl.value.save_as('/tmp/f.pdf'); subprocess.run(['pdftoppm', '-r', '60', '-png', '-singlefile', '/tmp/f.pdf', '/tmp/f']); open('/tmp/v.png', 'wb').write(base64.b64decode(foto().split(',')[1]))
    from PIL import ImageChops, ImageStat
    x = Image.open('/tmp/f.png').convert('RGB'); y = Image.open('/tmp/v.png').convert('RGB').resize(x.size); ok('PDF identico a la vista previa', max(ImageStat.Stat(ImageChops.difference(x, y)).mean) < 3)
    # PDF externo
    A.click('.ci-docs [data-v=archivo]'); A.set_input_files('#ci-arch', '/tmp/inv.pdf'); A.wait_for_timeout(1500); ok('abre un PDF y muestra sus paginas', A.inner_text('.ci-pag').endswith(f'de {n}') and A.is_enabled('footer [data-a=wa]')); A.screenshot(path='/tmp/c5.png')
    # tabuladores, impresora, avanzado
    A.click('.ci-docs [data-v=ticket]'); A.click('.ci-tabs [data-v=impresora]'); A.click('#ci-mias'); ok('navegador explica por que no hay conexion directa', 'no permite conectarse' in A.inner_text('#mi .cu')); A.click('#mi-cerrar'); A.click('.ci-tabs [data-v=avanzado]'); ok('avanzado oculto', A.locator('.ci-panel [data-k=dpi]').count() == 0); A.click('.ci-panel [data-a=avz]'); ok('avanzado se muestra', A.locator('.ci-panel [data-k=dpi]').count() == 1)
    # WhatsApp
    A.evaluate("window.__c=[];navigator.canShare=()=>true;navigator.share=async d=>{__c.push(d.files.map(f=>[f.name,f.type,f.size]))};0")
    A.click('footer [data-a=wa]'); A.fill('#wa-n', 'Luis'); A.fill('#wa-t', '55 1234 5678'); A.click('[data-a=waguarda]'); A.screenshot(path='/tmp/c6.png')
    for f in ['pdf', 'img', 'muestra']: A.select_option('#wa-f', f); A.click('[data-a=waenv]'); A.wait_for_selector('[data-a=waenv]:enabled')
    q = A.evaluate('__c'); ok('WhatsApp recibe PDF, imagen y muestra', [x[0][1] for x in q] == ['application/pdf', 'image/jpeg', 'image/jpeg'] and all(x[0][2] > 2000 for x in q)); ok('no afirma envio', 'confirma' in A.inner_text('.ci-wamsj'))
    A.evaluate("window.open=(u)=>{__c.push(u)};0"); A.click('[data-a=watxt]'); ok('chat con numero de Mexico', 'wa.me/525512345678?text=' in A.evaluate('__c.at(-1)')); ok('telefono guardado', A.evaluate("all('l')[0].tel") == '5512345678')
    A.click('.ven header button'); A.keyboard.press('Escape'); ok('cerrar regresa a vender', A.is_hidden('#ci') and A.is_visible('#vender'))
    # formatos de impresora: se decodifican con un lector independiente
    A.evaluate("Impr.abrir('ticket')"); L(A)
    js = """async o=>{const L=new Hoja.Flujo({w:216,h:279,mg:12});L.texto('Prueba ñ',{s:20,b:true}).linea();L.p.push({t:'caja',x:100,y:100,w:50,h:50,col:'#d22'});L.pags.push([{t:'caja',x:10,y:10,w:30,h:30,col:'#22d'}]);const d=L.fin();const r={};for(const f of ['pwg','urf'])for(const k of [1,2])for(const g of [0,1])r[f+k+g]=Salida.b64(await Salida[f](d,{dpi:75,factor:k,gris:!!g,duplex:'longEdge',cal:4}));const R=document.createElement('canvas');const c=await Hoja.dibujar(d,0,75,{});r.png=c.toDataURL().split(',')[1];const T=new Hoja.Flujo({w:80,h:0,mg:4,rollo:true});T.texto('TICKET',{s:10,b:true,al:'c'});r.esc=Salida.b64(await Salida.escpos(T.fin(),{puntos:576,cortar:true,cajon:true,copias:2}));return r}"""
    r = {k: base64.b64decode(v) for k, v in A.evaluate(js).items()}
    def lineas(b, p, w, h, n):
        out = bytearray()
        while len(out) < w*h*n:
            rep = b[p] + 1; p += 1; l = bytearray()
            while len(l) < w*n:
                c = b[p]; p += 1
                if c < 128: l += b[p:p+n] * (c+1); p += n
                else: k = 257-c; l += b[p:p+n*k]; p += n*k
            assert len(l) == w*n, (len(l), w*n); out += l * rep
        return bytes(out), p
    ref = Image.open(__import__('io').BytesIO(r['png'])).convert('RGB'); I = lambda b, p: int.from_bytes(b[p:p+4], 'big')
    for k in (1, 2):
        for g in (0, 1):
            n = 1 if g else 3; md = 'L' if g else 'RGB'; X = ref.resize((ref.width*k, ref.height*k), 0).convert(md)
            b_ = r[f'pwg{k}{g}']; w, h = I(b_, 4+372), I(b_, 4+376); d1, p1 = lineas(b_, 4+1796, w, h, n); d2, p2 = lineas(b_, p1+1796, w, h, n)
            ok(f'PWG x{k} {md}', b_[:4] == b'RaS2' and b_[4:13] == b'PwgRaster' and I(b_, 4+276) == 75*k and I(b_, 4+392) == w*n and I(b_, 4+452) == 2 and I(b_, 4+272) == 1 and p2 == len(b_) and max(ImageStat.Stat(ImageChops.difference(Image.frombytes(md, (w, h), d1), X)).mean) < 1)
            b_ = r[f'urf{k}{g}']; w, h = I(b_, 24), I(b_, 28); d1, p1 = lineas(b_, 12+32, w, h, n); d2, p2 = lineas(b_, p1+32, w, h, n); ok(f'URF x{k} {md}', b_[:8] == b'UNIRAST\0' and I(b_, 8) == 2 and b_[12] == 8*n and I(b_, 32) == 75*k and p2 == len(b_) and Image.frombytes(md, (w, h), d1).size == X.size and max(ImageStat.Stat(ImageChops.difference(Image.frombytes(md, (w, h), d1), X)).mean) < 1)
    e = r['esc']; uno = e[:len(e)//2]; p_ = 2; fil = 0; neg = 0
    while uno[p_:p_+4] == b'\x1dv0\0': bw = uno[p_+4]+256*uno[p_+5]; hh = uno[p_+6]+256*uno[p_+7]; neg += sum(bin(x).count('1') for x in uno[p_+8:p_+8+bw*hh]); p_ += 8+bw*hh; fil += hh
    ok('ESC/POS: 72 mm utiles, texto, corte, cajon y 2 copias', bw == 72 and fil == 320 and neg > 2000 and uno[p_:] == b'\x1bd\x04\x1dVB\0\x1bp\0\x19\xfa' and e[:len(uno)] == e[len(uno):])
    # celular
    c2, B = nueva(390, 844, device_scale_factor=2, has_touch=True); B.click('#ticket [data-ci=ticket] >> nth=0'); L(B); B.screenshot(path='/tmp/m1.png'); ok('celular: botones y vista previa a la vista', all(B.locator(s).bounding_box()['y'] < 844 for s in ['footer [data-a=imprimir]', 'footer [data-a=wa]', '.ci-hojas canvas']) and B.evaluate("document.documentElement.scrollWidth") <= 390)
    vis = lambda x: B.is_visible(x); ok('celular: diseño sencillo de la muestra', all(vis(f'.ci-rapido [data-k={k}]') for k in ['doc', 'imp', 'pap', 'cal']) and not vis('.ci-tabs') and B.locator('.ci-vista').bounding_box()['height'] > 300)
    B.select_option('.ci-rapido [data-k=doc]', 'foto'); L(B); B.set_input_files('.ci-rapido [data-file=foto]', '/tmp/foto.jpg'); L(B); L(B); ok('celular: elegir foto desde la vista sencilla', B.is_enabled('#ci-imprimir') and '(1 lista)' in B.inner_text('.ci-rapido')); B.select_option('.ci-rapido [data-k=pap]', 'foto5x7'); B.select_option('.ci-rapido [data-k=cal]', '5'); L(B); ok('celular: tamaño y calidad se aplican', '127 mm' in info(B) and B.evaluate("document.querySelector('.ci-panel [data-k=cal]').value") == '5'); B.screenshot(path='/tmp/m5.png')
    B.select_option('.ci-rapido [data-k=imp]', '_nueva'); L(B); ok('celular: agregar impresora abre Mis impresoras', vis('#mi') and 'Mis impresoras' in B.inner_text('#mi header')); B.click('#mi-cerrar'); L(B); ok('celular: cerrar regresa al documento', vis('.ci-rapido')); B.select_option('.ci-rapido [data-k=doc]', 'ticket'); L(B); B.click('#ci-mas'); L(B); B.screenshot(path='/tmp/m2.png')
    dedo = "()=>{const f=document.querySelector('.ci-hojas figure'),r=f.getBoundingClientRect(),e=(t,y)=>f.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:1,pointerType:'touch',clientX:r.x+50,clientY:r.y+y}));f.setPointerCapture=()=>{};e('pointerdown',10);e('pointermove',400);e('pointerup',400)}"; tinta = "()=>{const c=document.querySelector('.ci-hojas canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]<100)n++;return n}"
    n0 = B.evaluate(tinta); B.evaluate(dedo); L(B); ok('deslizar el dedo no mueve el ticket', B.evaluate(tinta) == n0 > 500)
    B.click('.ci-tabs [data-v=composicion]'); B.evaluate(dedo); L(B); ok('en Composicion se mueve sin salirse', 'contenido movido' in B.evaluate("document.querySelector('.ci-info').textContent") and B.evaluate(tinta) > 200); B.click('.ci-panel [data-a=centrar]'); L(B); ok('centrar restablece', B.evaluate(tinta) == n0)
    B.click('footer [data-a=wa]'); B.screenshot(path='/tmp/m3.png'); B.click('.ven header button'); B.click('#ci-listo'); B.select_option('.ci-rapido [data-k=doc]', 'finanzas'); L(B); ok('celular: cambiar documento', '216 mm' in info(B)); B.screenshot(path='/tmp/m4.png')
    ok('sin errores ' + str(err[:4]), not err); b.close()
sys.exit(bool(mal))
