import subprocess,sys,time
from playwright.sync_api import sync_playwright
from util import va
S=[subprocess.Popen([sys.executable,'pruebas/nube_falsa.py']),subprocess.Popen([sys.executable,'-m','http.server','5547','-d','web','--bind','127.0.0.1'],stderr=subprocess.DEVNULL)];time.sleep(1)
mal=0
def ok(n,c):
    global mal;print('ok ' if c else 'FALLA',n);mal+=not c
def hasta(f,s=10):
    t=time.time()
    while time.time()-t<s:
        if f():return True
        P0.wait_for_timeout(150)
    return False
try:
  with sync_playwright() as p:
    b=p.chromium.launch();err=[]
    def eq(w,h):
        c=b.new_context(viewport={'width':w,'height':h},service_workers='block');g=c.new_page();g.set_default_timeout(6000);g.on('pageerror',lambda e:err.append(str(e)));g.on('console',lambda m:err.append(m.text) if m.type=='error' and 'ERR_' not in m.text and 'status of 4' not in m.text else None);g.goto('http://127.0.0.1:5547/');return c,g
    ca,A=eq(1280,900);P0=A
    A.screenshot(path='/tmp/s0.png')
    A.click('[data-paso=nube]');A.fill('#xu','http://127.0.0.1:5545');A.fill('#xk','sb_secret_1234567');A.click('#xcon');A.wait_for_timeout(200)
    ok('rechaza clave secreta','secreta' in A.inner_text('#emsg2'))
    A.fill('#xk','sb_publishable_123456');A.click('#xcon');A.click('#xnueva');A.screenshot(path='/tmp/n1.png');A.click('[data-cuenta=admin]');A.fill('#yn1','La Estrella');A.fill('#yn2','Ana');A.fill('#ym','ana@x.mx');A.fill('#yp','clave12345');A.fill('#yp2','otra');A.click('#xreg');A.wait_for_timeout(200)
    ok('avisa si las claves no coinciden','iguales' in A.inner_text('#emsg2'));A.fill('#yp2','clave12345');A.click('#xreg');A.wait_for_selector('#salir')
    ok('negocio creado',A.inner_text('#nom')=='La Estrella')
    va(A,'inv','imp');A.fill('#imp','Cuaderno\t10\t20\t30\t750\nLapiz\t2\t5\t100\nForro\t3\t8\t1');A.click('#gimp')
    ok('carga y sincroniza',hasta(lambda:'✅' in A.inner_text('#estado')))
    va(A,'cajas','usu');A.click('#cajas summary:has-text("Crear usuario")');A.fill('#un','Beto');A.click('#ginv');A.wait_for_selector('#invita textarea');cod=A.input_value('#invita textarea')
    cb,B=eq(390,844)
    B.click('[data-paso=codigo]');B.fill('#xcod','hola '+cod);B.click('#xcodb');B.fill('#ym','beto@x.mx');B.fill('#yp','clave12345');B.fill('#yp2','clave12345');B.click('#xreg');B.wait_for_selector('#salir')
    ok('cajero ve productos y no finanzas',B.locator('#res button').count()==3 and B.evaluate("['fin','cajas','rep','inv'].every(t=>document.querySelector(`#nav [data-t=${t}]`).hidden)"))
    s=lambda g,n:g.evaluate("n=>all('p').find(p=>p.n===n).s",n)
    B.click('#res button:has-text("Cuaderno")');B.click('#cobrar')
    ok('venta del celular llega a la computadora',hasta(lambda:s(A,'Cuaderno')==29))
    cb.set_offline(True)
    for _ in range(2):B.click('#res button:has-text("Cuaderno")');B.click('#cobrar')
    va(A,'vender');A.fill('#buscar','5*750');A.press('#buscar','Enter');A.click('#cobrar')
    va(A,'inv','cat');A.click('#lprod .r:has-text("Cuaderno") [data-ed]');A.fill('#pp','22');A.click('#gprod')
    ok('sin internet sigue vendiendo',hasta(lambda:'Sin internet' in B.inner_text('#estado')) and s(B,'Cuaderno')==27)
    B.screenshot(path='/tmp/s1.png')
    # cerrar y abrir sin internet: la app ya instalada trae sus archivos, aqui solo se corta la nube
    cb.set_offline(False);B.route('**/5545/**',lambda r:r.abort());B.route('http://127.0.0.1:5545/**',lambda r:r.abort());B.reload();B.wait_for_selector('#salir')
    ok('al reabrir sin nube conserva ventas pendientes',s(B,'Cuaderno')==27 and B.evaluate('Nube.pendientes')>=1)
    B.unroute('http://127.0.0.1:5545/**');B.evaluate('Nube.sincronizar()')
    ok('al volver, ambos quedan exactos',hasta(lambda:s(A,'Cuaderno')==22 and s(B,'Cuaderno')==22 and B.evaluate("all('p').find(p=>p.n==='Cuaderno').precio")==22))
    ok('mismas ventas en los dos',A.evaluate("all('v').length")==4==B.evaluate("all('v').length"))
    va(A,'fin','ven');x=A.locator('#hist [data-del]').first;x.click();A.locator('#hist [data-del]').first.click()
    ok('borrar venta regresa mercancia',hasta(lambda:s(B,'Cuaderno')==27))
    va(A,'cajas','usu');A.check('[data-perm$="|inv"]')
    ok('permiso nuevo llega al cajero',hasta(lambda:B.evaluate("!document.querySelector('#nav [data-t=inv]').hidden")))
    # fiado, abono, encargo
    va(B,'vender');B.click('#res button:has-text("Lapiz")');B.select_option('#pago','Fiado');B.click('text=Cliente y descuento');B.fill('#cli','Luis');B.click('#cobrar')
    ok('fiado llega',(va(A,'fin','cob'),hasta(lambda:'Luis' in A.inner_html('#deu')))[1])
    va(A,'fin','cob');A.fill('#am','2');A.click('#gab');ok('abono llega al otro equipo',hasta(lambda:B.evaluate("all('v').find(v=>v.pago==='Fiado').abonos.length")==1))
    # espera
    B.click('#res button:has-text("Forro")');B.click('#espera');B.click('#res button:has-text("Lapiz")');B.click('[data-esp="0"]')
    ok('tickets en espera se intercambian','Forro' in B.inner_text('#carrito') and B.locator('[data-esp]').count()==1);B.click('#vaciar')
    va(B,'impr','rap');B.click('#imod [data-ci=ticket]');B.wait_for_timeout(500);ok('cajero no ve reportes de finanzas',B.locator('.ci-docs [data-v=finanzas], .ci-docs [data-v=corte]').count()==0 and B.locator('.ci-docs [data-v=ticket]').count()==1);B.click('.ci-tit [data-a=cerrar]')
    va(A,'impr','tar');A.fill('[data-ta="papeles.0.col"]','6');A.fill('[data-ta="gasto.col"]','2');A.click('[data-pa=guardatar]');ok('tarifas PRO llegan al cajero',hasta(lambda:B.evaluate("D.tarifas&&D.tarifas.papeles[0].col")==6))
    va(B,'impr');B.click('#impr [data-sub=docs]');B.click('#impr [data-sub=rap]');B.fill('[data-tr=rp] [data-c=copias]','10');B.click('[data-tr=rp] [data-pa=ticket]');hasta(lambda:B.evaluate("Object.keys(cart).length")==1);va(B,'vender');B.click('#res button:has-text("Lapiz")');nv=A.evaluate("all('v').length");B.click('#cobrar')
    ok('cajero cobra impresiones junto con un producto y llega a la nube',hasta(lambda:A.evaluate("all('v').length")==nv+1) and A.evaluate("all('v').some(v=>v.total===65&&v.items.some(i=>/Impresiones a color/.test(i.n)&&i.q===10&&i.costo===2))") and A.evaluate("all('p').length")==3);print(A.evaluate("JSON.stringify(all('v').at(-1))")[:600]);ok('servidor sin pendientes',hasta(lambda:B.evaluate('Nube.pendientes')==0))
    B.evaluate("put(uid('l'),{t:'l',n:'Luis',tel:'5512345678'})");ok('telefono de cliente llega al otro equipo',hasta(lambda:A.evaluate("all('l').length")==1))
    # segundo negocio separado
    A.click('#xcambiar');A.click('text=+ Crear otro negocio');A.fill('#xn1','Abarrotes');A.fill('#xn2','Ana');A.click('#xcrear');A.wait_for_selector('#salir')
    ok('segundo negocio empieza vacio',A.evaluate("all('p').length")==0 and A.inner_text('#nom')=='Abarrotes')
    A.click('#xcambiar');A.click('[data-neg]:has-text("La Estrella")');A.wait_for_selector('#salir');ok('regresa al primero completo',A.evaluate("all('p').length")==3)
    # administrador crea cuentas completas
    va(A,'cajas','usu');A.fill('#un','Rosa');A.fill('#um','rosa@x.mx');A.fill('#uc','rosa12345');A.select_option('#ur','admin');A.click('#gusr');ok('crea otro administrador',hasta(lambda:'Usuario creado' in A.inner_text('#umsg') and 'Rosa' in A.inner_text('#lusr')) and A.evaluate("D[yo.id].n")=='Ana');A.screenshot(path='/tmp/n2.png')
    k=A.input_value('#invita textarea');cd,X=eq(390,844);X.click('[data-paso=codigo]');X.fill('#xcod',k);X.click('#xcodb');X.fill('#xm','rosa@x.mx');X.fill('#xp1','rosa12345');X.click('#xent');X.wait_for_selector('#salir');ok('el nuevo administrador entra con todo',X.evaluate("!document.querySelector('#nav [data-t=cajas]').hidden") and X.evaluate("all('p').length")==3)
    va(X,'cajas','usu');X.click('#cajas [data-sub=neg]');X.click('text=Cambiar mi contraseña');X.fill('#cpn','nueva12345');X.click('#gcp');X.wait_for_timeout(400);X.click('#salir');X.fill('#xm','rosa@x.mx');X.fill('#xp1','nueva12345');X.click('#xent');X.wait_for_selector('#salir');ok('cambia su contraseña y vuelve a entrar',True);cd.close()
    A.fill('#un','Otro');A.fill('#um','beto@x.mx');A.fill('#uc','rosa12345');A.click('#gusr');ok('correo repetido se explica',hasta(lambda:'ya tiene cuenta' in A.inner_text('#umsg')))
    # baja
    va(A,'cajas','usu');q=A.locator('#lusr .r:has-text("Beto") [data-del]');q.click();q.click();ok('empleado dado de baja sale solo',hasta(lambda:B.is_visible('#entrada') and 'acceso' in B.inner_text('#emsg2'),15))
    # modo solo este equipo y respaldo viejo
    cc,C=eq(390,844);C.click('[data-paso=local]');C.fill('#lu','Ana');C.fill('#lp','1234');C.fill('#lr','sol');C.click('#lbtn');C.wait_for_selector('#salir')
    C.click('#salir');C.click('#lnuevo summary');C.fill('#zn','Memo');C.fill('#zp','9876');C.fill('#za','Ana');C.fill('#zc','mala');C.click('#zg');C.wait_for_timeout(200);ok('sin autorizacion no crea',C.evaluate("all('u').length")==1);C.screenshot(path='/tmp/n3.png')
    C.fill('#zc','1234');C.click('#zg');C.wait_for_timeout(200);C.fill('#lu','Memo');C.fill('#lp','9876');C.click('#lbtn');C.wait_for_selector('#salir');ok('usuario creado en la entrada ya ingresa',C.evaluate("document.querySelector('#nav [data-t=fin]').hidden"));C.click('#salir');C.fill('#lu','Ana');C.fill('#lp','1234');C.click('#lbtn');C.wait_for_selector('#salir')
    open('/tmp/r.json','w').write('{"p1":{"t":"p","n":"Goma","c":"","costo":1,"precio":3,"s":9,"min":3},"v1":{"t":"v","f":1,"items":[{"id":"p1","q":1,"n":"Goma","costo":1}],"total":3,"costo":1,"pago":"Efectivo"},"u1":{"t":"u","n":"X"}}')
    va(C,'cajas','dat');C.set_input_files('#rest','/tmp/r.json');C.wait_for_timeout(300);C.reload();C.wait_for_timeout(300);ok('respaldo en modo local',C.evaluate("D.p1.s")==9)
    va(A,'cajas','dat');A.set_input_files('#rest','/tmp/r.json');ok('respaldo viejo sube a la nube',hasta(lambda:'Se recuperaron 2' in A.inner_text('#rmsg') and '✅' in A.inner_text('#estado')) and s(A,'Goma')==9)
    ok('sin errores de pantalla '+str(err),not err);b.close()
finally:[x.kill() for x in S]
sys.exit(bool(mal))
