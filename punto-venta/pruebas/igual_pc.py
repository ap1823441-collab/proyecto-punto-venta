"""Compara la versión de computadora con otra copia del proyecto: mismas acciones, mismas pantallas, píxel por píxel. Uso: igual_pc.py CARPETA_ANTERIOR"""
import http.server, functools, threading, sys, io
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
Q.extensions_map['.mjs'] = 'text/javascript'
def sirve(d, p): v = http.server.ThreadingHTTPServer(('127.0.0.1', p), functools.partial(Q, directory=d)); threading.Thread(target=v.serve_forever, daemon=True).start()
sirve(sys.argv[1] + '/web', 5571); sirve('web', 5572); mal = n = 0
def tomas(b, puerto, w, h):
    g = b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce').new_page(); g.clock.install(time='2026-12-22T12:00:00'); L = []; F = lambda k: (g.clock.run_for(9500), g.wait_for_timeout(350), L.append((k, g.screenshot(animations='disabled', caret='hide'))))
    g.goto(f'http://127.0.0.1:{puerto}/'); g.click('[data-paso=local]')
    for i, t in [('lu', 'Ana'), ('lp', '1234'), ('lr', 'sol')]: g.fill('#' + i, t)
    g.click('#lbtn')
    for _ in range(40):
        g.clock.run_for(100); g.wait_for_timeout(50)
        if g.is_visible('#salir'): break
    for t in ['inicio', 'vender', 'inv', 'prec', 'gas', 'clie', 'fin', 'rep', 'cajas']: g.evaluate("t=>ir(t)", t); F(t)
    g.evaluate("ir('impr')")
    for _ in range(60):
        g.clock.run_for(100); g.wait_for_timeout(50)
        if g.evaluate("Pro.listo"): break
    F('impr'); g.evaluate("(()=>{for(const[t,x,y,w,h,o]of[['txt',20,20,120,20,{txt:'Hola'}],['fig',20,60,50,50,{k:'estrella'}],['img',90,60,60,40,{}],['qr',20,130,40,40,{txt:'x'}],['tab',90,130,90,40,{}],['ico',90,190,30,30,{k:'e:⭐'}],['lin',20,200,60,5,{}]])ProEd.el().push(ProMod.elemento(t,{x,y,w,h,...o}));ProEd.el().forEach(ProDib.ajustar);ProEd.guarda();ProEd.panel()})()"); F('impr con objetos')
    for i in range(7): g.evaluate("i=>ProEd.elegir([ProEd.el()[i].id])", i); F(f'impr objeto {i}')
    g.evaluate("ProEd.herramienta('fig')"); F('lista de figuras')
    if g.locator('.ptabs [data-piz=imprimir]').is_visible(): g.click('.ptabs [data-piz=imprimir]'); F('imprimir y cobrar')
    for s in ['rap', 'docs', 'fotos', 'stk', 'plan', 'hist', 'tar']: g.evaluate("s=>ir('impr',s)", s); F('impr ' + s)
    g.evaluate("document.documentElement.dataset.theme='dark';ir('impr','dis')"); F('impr oscuro'); dom = g.evaluate("[!!document.querySelector('.mvp'),document.body.className]"); g.close(); return L, dom
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in [(1440, 900), (1280, 850), (1024, 768), (820, 1000), (390, 844)]:
        A, _ = tomas(b, 5571, w, h); B, dom = tomas(b, 5572, w, h); dif = []
        for (k, x), (_, y) in zip(A, B):
            n += 1; i, j = (Image.open(io.BytesIO(z)).convert('RGB') for z in (x, y)); c = ImageChops.difference(i, j).point(lambda v: 255 if v > 10 else 0).getbbox() if i.size == j.size else 'tamaño'  # el navegador varía hasta 7 niveles de 255 entre dos corridas iguales
            if c: dif.append((k, c)); i.save(f'/tmp/pc-a-{w}-{k}.png'); j.save(f'/tmp/pc-b-{w}-{k}.png')
        mal += len(dif) + (dom != [False, '']); print('ok   ' if not dif and dom == [False, ''] else 'FALLA', f'{w} × {h}: {len(A)} pantallas idénticas' if not dif else dif, '' if dom == [False, ''] else dom, flush=True)
print(f'{n} pantallas comparadas, {mal} diferencias'); sys.exit(1 if mal else 0)
