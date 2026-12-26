"""Tareas, incidencias y clientes: en un equipo solo, y en la nube con dos equipos, un empleado y sin internet. Necesita base.sh."""
import http.server, functools, threading, sys, os
sys.path.insert(0, 'pruebas'); import nube_falsa as nf
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
Q.extensions_map['.mjs'] = 'text/javascript'
def sirve(h, p): v = http.server.ThreadingHTTPServer(('127.0.0.1', p), h); threading.Thread(target=v.serve_forever, daemon=True).start()
sirve(functools.partial(Q, directory='web'), 5584); sirve(nf.H, 5585)
UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'
FOTOS = os.environ.get('FOTOS'); mal = 0
def ok(t, c, x=''):
    global mal; print('ok   ' if c else 'FALLA', t, '' if c else str(x)[:500], flush=True); mal += not c
DATOS = '''()=>enLote(()=>{const P=(id,n,costo,precio,s)=>put(id,{t:"p",n,c:"",costo,precio,s,min:1,cat:"Escolar",serv:false});P("p1","Mochila",200,400,20);P("p2","Pluma",3,10,50);
const V=(id,cli,total,d,mas={})=>put(id,{t:"v",f:Date.now()-d*864e5,items:[{id:"p1",q:1,n:"Mochila",p:total,costo:1}],sub:total,total,costo:1,pago:"Efectivo",cliente:cli,abonos:[],vendedor:yo.n,canje:0,...mas});
V("v1","Laura Méndez",600,3);V("v2","laura méndez",400,400);V("v3","Laura Méndez",300,2,{pago:"Fiado"});put("l1",{t:"l",n:"Laura Méndez",tel:"5512345678",mail:"",nota:"",ok:true});put("ve1",{t:"v",f:Date.now(),cliente:"Laura Méndez",total:180,costo:60,pago:"Fiado",entrega:"2099-01-01",items:[{id:"enc",q:1,n:"Forrar libros",costo:60}],abonos:[]})})'''
with sync_playwright() as p:
    b = p.chromium.launch(); err = []
    def pag(w=1280, h=900, movil=False):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=movil, is_mobile=movil, device_scale_factor=2 if FOTOS else 1, locale='es-MX', timezone_id='America/Mexico_City', **({'user_agent': UA} if movil else {})); g = c.new_page(); g.set_default_timeout(8000)
        g.on('pageerror', lambda e: err.append(str(e) + (e.stack or '')[:300])); g.on('console', lambda m: err.append(m.text) if m.type == 'error' and 'ERR_INTERNET' not in m.text and 'Failed to load' not in m.text else None); g.goto('http://127.0.0.1:5584/'); return c, g
    def foto(g, n): FOTOS and g.screenshot(path=f'{FOTOS}/{n}.png')
    def local(w=1280, h=900, movil=False):
        c, g = pag(w, h, movil); g.click('[data-paso=local]')
        for i, t in [('lu', 'Ana'), ('lp', '1234'), ('lr', 'sol')]: g.fill('#' + i, t)
        g.click('#lbtn'); g.wait_for_selector('main:not([hidden])'); g.evaluate(DATOS); g.wait_for_timeout(200); return c, g
    # ================= Un equipo solo =================
    c, g = local(); J = g.evaluate; W = lambda ms=200: g.wait_for_timeout(ms); X = g.inner_text; ir = lambda s: (J(f'ir(...{s.split(":")!r})'), W()); D1 = lambda: J("(()=>{const d=new Date(Date.now()-864e5);return fdia(d)})()")
    J('''async()=>{await put("cj",{...D[yo.id],n:"Luis",rol:"cajero",perm:{}})}'''); g.click('#nav [data-t=pend]'); W()
    ok('sin tareas lo dice', 'No tienes pendientes' in X('#lpend')); g.click('#wnue'); g.click('#dok'); W(); ok('no crea una tarea vacía', 'Escribe de qué' in X('#derr') and J("all('w').length") == 0)
    g.fill('#wn', 'Forrar <b>libros</b>'); g.fill('#wd', 'Con plástico'); g.select_option('#wr', 'cj'); g.fill('#wv', D1()); g.select_option('#wf', 've1'); g.click('#dok'); W()
    ok('la tarea asignada a otro no sale en mis pendientes', J("all('w').length") == 1 and 'No tienes' in X('#lpend')); g.click('[data-vw=todas]'); W(); t = X('#lpend'); ok('en Todas: responsable, atraso y relación, sin interpretar HTML', all(x in t for x in ['Forrar <b>libros</b>', 'A cargo de Luis', 'Atrasada', 'Encargo de Laura']), t)
    g.click('#wninc'); g.fill('#wn', 'Impresora atascada'); g.click('#dok'); W(); g.click('[data-vw=mias]'); W(); ok('la incidencia sin asignar le toca al administrador', 'Impresora atascada' in X('#lpend') and X('#npend') == '1'); ok('avisa en la campana', J("listaAvisos().some(a=>/1 incidencia/.test(a[1]))"))
    g.click('#lpend [data-oper^=fin]'); g.click('#dok'); W(); ok('resolver exige decir cómo', 'cómo se resolvió' in X('#derr')); g.fill('#wx', 'Se quitó el papel'); g.click('#dok'); W(); g.click('[data-vw=fin]'); W(); ok('queda resuelta con su historia', 'Resuelta' in X('#lpend')); g.click('#lpend [data-oper^=ver]'); ok('el detalle guarda quién y qué', 'Ana: Se quitó el papel' in X('#dcu'), X('#dcu')); foto(g, 'escritorio-incidencia'); g.click('[data-oper^=abr]'); W(); ok('el administrador la puede abrir otra vez', J("all('w').find(w=>w.tipo==='inc').est") == 'pend')
    g.reload(); W(400); g.fill('#lu', 'Ana'); g.fill('#lp', '1234'); g.click('#lbtn'); W(800); ok('siguen ahí al reiniciar', J("all('w').length") == 2 and J("all('w').find(w=>w.tipo==='inc').nts.length") == 2)
    # ---------- Puntos ----------
    ok('puntos: suma mayúsculas distintas y no lo que debe', J("puntosDe('LAURA MÉNDEZ')") == 100, J("puntosDe('Laura Méndez')")); ir('clie'); g.click('[data-fic]'); g.click('[data-oper^=mov]'); W(); t = X('#dcu'); ok('historial de puntos explica cada movimiento', '+60' in t and '+40' in t and 'dará 30 al pagarse' in t, t)
    g.click('#dx')
    g.click('[data-fic]'); g.fill('#fin_', 'Laura M. García'); g.click('#dok'); W(); ok('cambiar el nombre conserva compras y puntos', J("[puntosDe('Laura M. García'),puntosDe('Laura Méndez'),dirClientes().size,deCliente('Laura M. García').V.length]") == [100, 100, 1, 4], J("[puntosDe('Laura M. García'),dirClientes().size]"))
    J('ficha()'); g.fill('#fin_', 'laura méndez'); g.click('#dok'); W(); ok('no deja crear otro cliente con el nombre anterior', 'Ya existe' in X('#derr')); g.click('#dx')
    # ---------- Tareas del cliente y fichas repetidas ----------
    J("ficha('Laura M. García')"); W(); g.click('[data-oper^=tcl]'); W(); ok('la tarea nace ligada al cliente', J("$('wf').value") == 'l1'); g.fill('#wn', 'Avisar que llegó su mochila'); g.click('#dok'); W(); J("ficha('Laura M. García')"); W(); t = X('#dcu'); ok('la ficha junta sus tareas y las de sus encargos', 'Avisar que llegó' in t and 'Forrar <b>libros</b>' in t, t); foto(g, 'escritorio-ficha'); g.locator('#dcu [data-oper^=ver]', has_text='Ver').first.click(); W(); ok('desde ahí se abre la tarea', 'Seguimiento' in X('#dcu')); J("$('dlg').close()")
    J("""()=>enLote(()=>{put("l2",{t:"l",n:"Lau Méndez",tel:"+52 55 1234 5678",mail:"lau@ejemplo.mx",nota:"Prefiere tarde",ok:false});put("w9",{t:"w",tipo:"tarea",n:"Cotizar agenda",det:"",resp:"",respn:"",vence:"",ref:{id:"l2",n:"Lau Méndez"},por:yo.n,porid:yo.id,f:Date.now(),est:"pend",fin:0,nts:[]});return put("v9",{t:"v",f:Date.now(),items:[{id:"p2",q:1,n:"Pluma",p:200,costo:1}],sub:200,total:200,costo:1,pago:"Efectivo",cliente:"Lau Méndez",cid:"l2",abonos:[],vendedor:yo.n,canje:0})})"""); W()
    ir('clie'); g.select_option('#fcli', 'rep'); W(); ok('encuentra fichas con el mismo teléfono, aunque lleve lada', g.locator('#lclie [data-fic]').count() == 2, X('#lclie')); g.select_option('#fcli', ''); V0 = J("JSON.stringify(all('v').map(v=>[v.id,v.total,v.cliente]).sort())"); J("ficha('Laura M. García')"); W(); ok('la ficha avisa de la otra', 'Mismo teléfono' in X('#dcu')); g.click('[data-oper^=uni]'); W(); t = X('#dcu'); ok('antes de unir enseña el resultado', '120' in t and '5' in t and 'No se borra ninguna venta' in t, t); foto(g, 'escritorio-unir'); g.click('#dok'); W()
    ok('unir junta compras, saldo, puntos, correo y tareas', J("(()=>{const c=deCliente('lau méndez');return[c.n,c.V.length,c.pts,c.debe,c.mail,c.nota,D.w9.ref.id,!!D.l2,dirClientes().size]})()") == ['Laura M. García', 5, 120, 480, 'lau@ejemplo.mx', 'Prefiere tarde', 'l1', False, 1], J("(()=>{const c=deCliente('lau méndez');return[c.n,c.V.length,c.pts,c.debe,c.mail,c.nota,D.w9.ref.id,!!D.l2,dirClientes().size]})()")); ok('ninguna venta cambió y queda en la bitácora', V0 == J("JSON.stringify(all('v').map(v=>[v.id,v.total,v.cliente]).sort())") and J("all('b').some(b=>b.acc==='Clientes'&&b.det?.includes('Unió')||JSON.stringify(b).includes('Unió la ficha'))"))
    # ---------- Cobro, canje y respaldo ----------
    def tick(cli=''): J('nuevoTicket()'); ir('vender'); J("agregar('p1')"); J("$('cli').closest('details').open=true"); g.fill('#cli', cli); W()
    tick('Lau Méndez'); n = J("all('v').length"); J("(()=>{const b=$('cobrar');b.click();b.click()})()"); W(400); v = J("all('v').sort((a,b)=>b.f-a.f)[0]"); ok('la venta queda ligada a la ficha, aunque escriban el nombre anterior', J("all('v').length") == n + 1 and v['cid'] == 'l1' and v['total'] == 400, v); ok('la existencia baja una vez', J('D.p1.s') == 19)
    tick('Laura M. García'); g.click('[data-canje]'); W(); ok('el canje de 50 puntos sigue igual', X('#total') == '$375.00'); g.click('#cobrar'); W(400); ok('y resta los puntos', J("puntosDe('Laura M. García')") == 120 + 40 - 50 + 37, J("puntosDe('Laura M. García')")); ok('el POS no tiene cupones propios', not g.locator('#cup').count() and J("!all('e').length"))
    r = J('''async()=>{const foto=()=>JSON.stringify([all("w").length,all("l").length,all("v").length,puntosDe("Lau Méndez")]),antes=foto(),x=JSON.stringify(D);await enLote(async()=>{for(const i of Object.keys(D))if(/[wl]/.test(D[i].t))await put(i,null)});const medio=all("w").length;const t=new DataTransfer();t.items.add(new File([x],"r.json"));$("rest").files=t.files;await $("rest").onchange({target:$("rest")});return[antes,medio,foto()]}'''); ok('el respaldo incluye tareas y fichas unidas', r[0] == r[2] and r[1] == 0, r)
    # ---------- Empleado ----------
    J('''async()=>{const{id,...d}=all("u").find(u=>u.rol==="admin");await put("cj",{...d,n:"Luis",rol:"cajero",perm:{}});entrar("cj")}'''); W(); ir('pend'); ok('el empleado ve la suya y no la incidencia ajena', 'Forrar' in X('#lpend') and 'Impresora' not in X('#pend')); g.click('[data-vw=todas]'); W(); ok('tampoco en Todas', 'Impresora' not in X('#lpend')); r = J('''async()=>{const i=all("w").find(w=>w.tipo==="inc").id;await avanza(i,"hecha","x");editaTarea("",i);uneFichas("l1","l1");return[D[i].est,$("dlg").open]}'''); ok('ni la avanza ni la edita', r == ['pend', False], r)
    c.close()
    # ================= Android =================
    c, g = local(412, 892, True); J = g.evaluate; X = g.inner_text; W = lambda ms=250: g.wait_for_timeout(ms)
    J('''()=>enLote(()=>{const h=fdia(Date.now());put("w1",{t:"w",tipo:"tarea",n:"Forrar 6 libros de Laura",det:"Plástico transparente, sin burbujas.",resp:yo.id,respn:yo.n,vence:h,ref:{id:"ve1",n:"Encargo de Laura Méndez: Forrar libros"},por:yo.n,porid:yo.id,f:Date.now(),est:"proc",fin:0,nts:[]});put("w2",{t:"w",tipo:"inc",n:"Se terminó el tóner negro",det:"",resp:"",respn:"",vence:"",ref:null,por:"Luis",porid:"x",f:Date.now(),est:"pend",fin:0,nts:[]});return put("l2",{t:"l",n:"Lau Méndez",tel:"5512345678",mail:"",nota:"",ok:false})})'''); W()
    J("ir('inicio')"); W(); ok('Android: tarjeta de tareas en el Centro de Operaciones', '2' in X('.dest_[data-ir=pend]') and '1 para hoy' in X('.dest_[data-ir=pend]')); g.tap('.dest_[data-ir=pend]'); W(); ok('Android: abre la lista', J('sec') == 'pend' and 'Forrar 6 libros' in X('#lpend')); foto(g, 'android-tareas'); g.tap('#datras'); W(); v = J('sec'); J("ir('masd')"); W(); ok('Android: la flecha regresa a donde estabas y también está en Más', v == 'inicio' and 'Tareas e incidencias' in X('#masd'))
    A = lambda: J("[document.documentElement.scrollWidth,innerWidth]"); f = []
    for w in (320, 360, 412):
        g.set_viewport_size({'width': w, 'height': 800})
        for s in ('pend', 'clie'):
            J(f"ir(...{s.split(':')!r})"); W(120); a = A(); a[0] > a[1] and f.append((w, s, a))
        for d in ("editaTarea('tarea')", "verTarea('w1')", "ficha('Laura Méndez')", "uneFichas('l1','l2')", "verPuntos('Laura Méndez')"): J(d); W(80); J("$('dcu').scrollWidth>$('dcu').clientWidth+1") and f.append((w, d)); J("$('dlg').close()")
    ok('Android: nada se sale en 320, 360 y 412', not f, f); g.set_viewport_size({'width': 412, 'height': 892}); J("ir('clie')"); W(); foto(g, 'android-clientes'); J("ficha('Laura Méndez')"); W(); foto(g, 'android-ficha'); J("$('dcu').scrollTop=430"); W(); foto(g, 'android-ficha-tareas'); J("$('dlg').close()"); J("uneFichas('l1','l2')"); W(); foto(g, 'android-unir'); J("$('dlg').close()"); J("verPuntos('Laura Méndez')"); W(); foto(g, 'android-puntos'); J("$('dlg').close()")
    J("agregar('p1');ir('vender')"); g.tap('#dvbar'); W(); g.tap('#ticketbox summary'); g.fill('#cli', 'Laura Méndez'); W(); c.set_offline(True); g.tap('#cobrar'); W(500); ok('Android: cobra ligado a su ficha sin internet', J("all('v').some(v=>v.cid==='l1'&&v.total===400)")); c.close()
    # ================= Nube: dos equipos y un empleado =================
    def entra(correo, cod=''):
        c, g = pag(); g.evaluate("localStorage.setItem('pv.cfg',JSON.stringify({u:'http://127.0.0.1:5585',k:'clave-publica-prueba'}));localStorage.setItem('pv.modo','nube')"); g.reload(); g.fill('#xm', correo); g.fill('#xp1', 'clave12345'); g.click('#xent'); g.wait_for_selector('main:not([hidden])'); return c, g
    import json, urllib.request as R
    call = lambda p, d, t='': json.load(R.urlopen(R.Request('http://127.0.0.1:5585' + p, json.dumps(d).encode(), {'Authorization': 'Bearer ' + t})))
    tk = {k: call('/auth/v1/signup', {'email': k + '@op.mx', 'password': 'clave12345'})['access_token'] for k in ('ana', 'luis', 'eva')}
    neg = call('/rest/v1/rpc/pv_crear_negocio', {'p_negocio': 'Prueba', 'p_nombre': 'Ana'}, tk['ana'])
    for k in ('luis', 'eva'): call('/rest/v1/rpc/pv_unirse', {'p_codigo': call('/rest/v1/rpc/pv_invitar', {'p_negocio': neg, 'p_nombre': k.title(), 'p_rol': 'cajero'}, tk['ana'])}, tk[k])
    ca, a = entra('ana@op.mx'); cl, l = entra('luis@op.mx'); ce, e = entra('eva@op.mx'); sinc = lambda *G: [x.evaluate('Nube.sincronizar()') for x in G] and [x.wait_for_timeout(500) for x in G]
    a.evaluate(DATOS); a.evaluate(f'''()=>enLote(()=>put("w1",{{t:"w",tipo:"tarea",n:"Surtir",det:"",resp:"{tk['luis']}",respn:"Luis",vence:"",ref:null,por:"Ana",porid:yo.id,f:Date.now(),est:"pend",fin:0,nts:[]}}))'''); a.wait_for_timeout(500); sinc(a, l, e)
    ok('nube: la tarea llega solo a quien la tiene', l.evaluate('!!D.w1') and not e.evaluate('!!D.w1')); cl.set_offline(True); l.evaluate('avanza("w1","proc","voy")'); a.evaluate('avanza("w1","pend","es urgente")'); l.wait_for_timeout(300); ok('nube: sin internet el avance queda en el equipo', l.evaluate('D.w1.est') == 'proc'); sinc(a); cl.set_offline(False)
    for _ in range(10):
        sinc(l, a, l)
        if a.evaluate('D.w1.nts.length') == 2: break
    ok('nube: al volver internet se juntan las dos notas', sorted(x['x'] for x in a.evaluate('D.w1.nts')) == ['es urgente', 'voy'] and a.evaluate('D.w1.est') == 'proc' and l.evaluate('D.w1.nts.length') == 2, a.evaluate('D.w1'))
    a.evaluate("put('v2',null)"); a.wait_for_timeout(300); sinc(a, l, e)  # quedan 60 puntos: alcanzan para un solo canje
    for x, k in ((l, cl), (e, ce)):
        k.set_offline(True); x.evaluate("agregar('p1');ir('vender')"); x.evaluate("$('cli').closest('details').open=true"); x.fill('#cli', 'Laura Méndez'); x.wait_for_timeout(150); x.click('[data-canje]'); x.wait_for_timeout(150); x.click('#cobrar'); x.wait_for_timeout(300)
    cl.set_offline(False); sinc(l); ce.set_offline(False)
    for _ in range(10):
        sinc(e, a, l)
        if a.evaluate("all('v').filter(v=>v.canje).length") == 2: break
    V = a.evaluate("all('v').filter(v=>v.canje)"); I = a.evaluate("all('w').filter(w=>w.por==='Sistema')")
    ok('nube: dos cajas sin internet canjean los mismos puntos: no se pierde ninguna venta', len(V) == 2 and sum(bool(v.get('rev')) for v in V) == 1 and a.evaluate('D.p1.s') == 18, V); ok('nube: y se abre una incidencia para el administrador', len(I) == 1 and 'no los tenía' in I[0]['det'] and not e.evaluate("all('w').some(w=>w.por==='Sistema')"), I); a.evaluate("ir('pend')"); a.wait_for_timeout(200); ok('nube: la incidencia aparece en sus pendientes', 'Revisar los puntos' in a.inner_text('#lpend'))
    ok('nube: ningún cambio rechazado', not any('No se aceptó' in x.inner_text('#rechazo') for x in (a, l, e)))
    a.evaluate(f"(()=>{{const{{id,...w}}=all('w').find(w=>w.id==='w1');return put('w1',{{...w,resp:'{tk['eva']}',respn:'Eva'}})}})()"); a.wait_for_timeout(400); sinc(a, l, e); ok('nube: al reasignar se quita del equipo anterior y pasa al nuevo', not l.evaluate('!!D.w1') and e.evaluate('D.w1.nts.length') == 2)
    # ---------- Servidor sin la migración ----------
    s = open('servidor/instalar.sql').read(); i = s.index("create or replace function public.pv_sincronizar"); nf.sql(s[i:s.index('end $$;', i) + 7].replace(", 'esq', 5,", ",")); sinc(a); a.evaluate("ir('pend')"); a.wait_for_timeout(200); t = a.inner_text('#lpend'); a.evaluate("ficha('Laura Méndez')"); a.wait_for_timeout(200)
    ok('servidor sin actualizar: lo dice y no ofrece guardar', 'actualizar tu base' in t and not a.is_visible('#wnue') and not a.locator('#dcu [data-oper^=tcl]').count(), t); nf.sql(s)
    ok('sin errores de la aplicación', not err, err[:4]); b.close()
sys.exit(bool(mal))
