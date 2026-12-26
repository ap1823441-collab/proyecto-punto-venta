"""Usa la app ya instalada en un Android virtual, tocando la pantalla como una persona."""
import base64, os, re, subprocess, sys, time
import xml.etree.ElementTree as ET
P = 'mx.palomina.pos'
os.makedirs('prueba', exist_ok=True)
res = []

def adb(*a):
    return subprocess.run(['adb', *a], capture_output=True, text=True, errors='replace', timeout=60).stdout

visto = False
def nodos(xml):
    r = []
    for n in ET.fromstring(xml).iter('node'):
        x1, y1, x2, y2 = map(int, re.findall(r'-?\d+', n.get('bounds')))
        r.append({'id': n.get('resource-id').split('/')[-1], 'txt': (n.get('text') + ' ' + n.get('content-desc')).strip(),
                  'cls': n.get('class'), 'pkg': n.get('package'), 'x': (x1 + x2) // 2, 'y': (y1 + y2) // 2, 'w': x2 - x1, 'h': y2 - y1})
    return r

def ver():
    for _ in range(5):
        adb('shell', 'rm', '-f', '/sdcard/v.xml'); adb('shell', 'uiautomator', 'dump', '/sdcard/v.xml')
        s = adb('shell', 'cat', '/sdcard/v.xml')
        if '<hierarchy' in s:
            L = nodos(s[s.index('<'):]); w = [n for n in L if n['txt'].strip() == 'Wait' and n['pkg'] == 'android']
            if not w: return L
            print('aviso ajeno cerrado:', [n['txt'] for n in L if 'respond' in n['txt']], flush=True); adb('shell', 'input', 'tap', str(w[0]['x']), str(w[0]['y'])); time.sleep(2); continue
        time.sleep(1)
    global visto
    if not visto:
        visto = True
        for c in ('adb devices', 'pgrep -a qemu | cut -c1-120', 'free -m', 'uptime', 'adb shell uptime', "adb shell dumpsys window | grep -m2 mCurrentFocus", 'adb logcat -d -t 60 | cut -c1-200', 'sudo dmesg | tail -8'): print('$', c, '\n' + subprocess.run('timeout 20 ' + c if not c.startswith('sudo') else c, shell=True, capture_output=True, text=True, errors='replace').stdout, flush=True)
    raise RuntimeError('No se pudo leer la pantalla')

def cumple(n, id=None, txt=None, cls=None, exacto=None):
    if exacto is not None and n['txt'].strip() != exacto: return False
    return (id is None or n['id'] == id) and (txt is None or txt in n['txt']) and (cls is None or n['cls'].endswith(cls))

def esperar(seg=20, **q):
    fin = time.time() + seg
    while time.time() < fin:
        r = [n for n in ver() if cumple(n, **q)]
        if r: return r[0]
        time.sleep(1)
    raise RuntimeError(f'No apareció {q}')

ANCHO, ALTO = map(int, re.findall(r'(\d+)x(\d+)', adb('shell', 'wm', 'size'))[-1]) if 'unittest' not in sys.argv else (1080, 2400)

def tocar(menu=False, **q):
    """Desliza hasta que el elemento quede visible, sin contar la barra de abajo, y lo toca."""
    for i in range(16):
        r = [n for n in ver() if cumple(n, **q) and n['w'] > 10 and n['h'] > 10]
        r = [n for n in r if (n['y'] > ALTO * .82 if menu else ALTO * .06 < n['y'] < ALTO * .8)]
        if r:
            adb('shell', 'input', 'tap', str(r[-1]['x']), str(r[-1]['y'])); time.sleep(1); return
        if not menu:
            a, b = (.7, .4) if i < 11 else (.35, .75)
            adb('shell', 'input', 'swipe', str(ANCHO // 2), str(int(ALTO * a)), str(ANCHO // 2), str(int(ALTO * b)), '400')
        if i == 3: adb('shell', 'cmd', 'statusbar', 'collapse')
        time.sleep(.6)
    raise RuntimeError(f'No pude tocar {q}')

def escribir(id, t):
    tocar(id=id); adb('shell', 'input', 'text', t); time.sleep(.5)

def arriba():
    for _ in range(6): adb('shell', 'input', 'swipe', str(ANCHO // 2), str(int(ALTO * .3)), str(ANCHO // 2), str(int(ALTO * .78)), '150')

def directo(**q):
    n = [x for x in [esperar(**q)] + [n for n in ver() if cumple(n, **q)] if x['w'] > 10][-1]
    adb('shell', 'input', 'tap', str(n['x']), str(n['y'])); time.sleep(1.2)

BARRA = ['Inicio', 'Ventas', 'Inventario', 'Solicitudes']
MODULO = {'Vender': 'Ventas', 'Productos': 'Inventario', 'Impresión': 'Centro de Impresión PRO', 'Finanzas': 'Finanzas y reportes', 'PRICE': 'PALOMINA PRICE', 'PORTAL': 'PORTAL ADMIN'}
def alfrente():
    """Pantalla que se está usando. mCurrentFocus a veces trae la de otra ventana."""
    m = re.search(r'topResumedActivity=(.*)', adb('shell', 'dumpsys', 'activity', 'activities')); return m.group(1)[:120] if m else ''

def enpanel(t):
    """Toca algo del panel que se abre abajo en el Centro PRO, desplazándolo si hace falta."""
    for i in range(9):
        r = [n for n in ver() if n['txt'].strip() == t and n['w'] > 10 and n['h'] > 10 and ALTO * .57 < n['y'] < ALTO * .89]
        if r: adb('shell', 'input', 'tap', str(r[-1]['x']), str(r[-1]['y'])); time.sleep(1.2); return
        a, b = (.84, .66) if i < 6 else (.66, .84)
        adb('shell', 'input', 'swipe', str(ANCHO // 2), str(int(ALTO * a)), str(ANCHO // 2), str(int(ALTO * b)), '400'); time.sleep(.7)
    raise RuntimeError(f'No encontré en el panel: {t}')

def menu(t):
    """Barra de abajo o pantalla «Más». El contador del botón va después del nombre: «Ventas, 3»."""
    t = MODULO.get(t, t); b = lambda n: re.compile(re.escape(n) + r'(, \d+)?$')
    if [n for n in ver() if n['txt'].strip() == 'Volver al Centro de impresión' and n['w'] > 10]: directo(exacto='Volver al Centro de impresión')  # el editor usa toda la pantalla
    def pestana(n):
        for i in range(6):
            r = [x for x in ver() if b(n).match(x['txt'].strip()) and x['y'] > ALTO * .86 and x['w'] > 10]
            if r: adb('shell', 'input', 'tap', str(r[-1]['x']), str(r[-1]['y'])); time.sleep(1); return
            time.sleep(1)
        raise RuntimeError('No está en la barra: ' + n)
    if t in BARRA: pestana(t); arriba(); return
    pestana('Más'); arriba(); fila(t); arriba()

def fila(t):
    """Toca una fila cuyo texto empieza con t; las filas traen también su explicación."""
    for i in range(12):
        r = [n for n in ver() if n['txt'].strip().startswith(t) and n['cls'].endswith('Button') and n['w'] > ANCHO * .3 and ALTO * .1 < n['y'] < ALTO * .89]  # la última fila queda justo arriba de la barra
        if r: adb('shell', 'input', 'tap', str(r[0]['x']), str(r[0]['y'])); time.sleep(1.2); return
        a, c = (.7, .45) if i < 8 else (.4, .75)
        adb('shell', 'input', 'swipe', str(ANCHO // 2), str(int(ALTO * a)), str(ANCHO // 2), str(int(ALTO * c)), '400'); time.sleep(.6)
    raise RuntimeError('No encontré la fila: ' + t)

def menu_vieja(t):
    if t in ('Inicio', 'Vender', 'Productos', 'Impresión'): tocar(menu=True, exacto=t)
    else: tocar(menu=True, exacto='Más'); directo(exacto=t)
    arriba()

def abrir():
    adb('shell', 'cmd', 'statusbar', 'collapse')  # la cortina de notificaciones puede quedar abierta y tapar la app
    adb('shell', 'am', 'start', '-n', f'{P}/.MainActivity')  # sin -W: tras borrar datos, Android a veces no contesta
    t = time.time()
    while time.time() - t < 45:  # la primera pantalla de la app tiene que aparecer sola
        time.sleep(2)
        if [n for n in ver() if n['pkg'] == P and ('PALOMINA' in n['txt'] or 'PALOMINA' in n['txt'] or n['id'] in ('lu', 'ci-imprimir', 'nom'))]:
            if time.time() - t > 15: print(f'arranque lento: {time.time() - t:.0f} s')
            return
    subprocess.run(['bash', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'diagnostico.sh')])
    raise RuntimeError('La app no mostró su pantalla en 45 segundos')

def paquete_visible(patron, seg=25):
    fin = time.time() + seg
    while time.time() < fin:
        if any(re.search(patron, n['pkg']) for n in ver()): return
        time.sleep(1)
    raise RuntimeError('No se abrió la ventana del sistema: ' + patron)

def foto(k):
    t = base64.b64encode(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout).decode()
    print('\n'.join(f'{k} ' + t[i:i + 3000] for i in range(0, len(t), 3000)))

def prueba(nombre, f):
    try: f(); ok, det = True, ''
    except Exception as e:
        ok, det = False, str(e)
        if f in UNA_VEZ_MAS:  # otra app del teléfono virtual pudo interrumpir: se reabre, se entra y se repite una sola vez
            for l in [l for l in subprocess.run(['timeout', '25', 'adb', 'logcat', '-d', '-b', 'all', '-t', '6000'], capture_output=True, text=True, errors='replace').stdout.splitlines() if re.search(r'am_kill|lowmemorykiller|has died|ANR in|FATAL EXCEPTION|START u0|am_crash|Killing|am_proc_died|Fatal signal|wm_on_stop|am_low_memory', l)][-35:]: print('  ', l[:220])
            print('reintento:', nombre, '|', det, flush=True); foto(f'IMGR{len(res) + 1}')
            try: adb('shell', 'am', 'force-stop', P); abrir(); esperar(id='lu'); entrar(False); esperar(txt='Centro de operaciones'); f(); ok, det = True, '(al segundo intento)'
            except Exception as e2: det += ' | segundo intento: ' + str(e2)
    res.append((nombre, ok, det)); print('ok   ' if ok else 'FALLA', nombre, det, flush=True)
    img = subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout
    with open(f'prueba/{len(res)}.png', 'wb') as s: s.write(img)
    if len(res) == 3 or not ok:
        t = base64.b64encode(img).decode(); print('\n'.join(f'IMG{len(res) if ok else "F" + str(len(res))} ' + t[i:i + 3000] for i in range(0, len(t), 3000)))

def entrar(primera):
    for i in range(4 if primera else 0):  # recién abierta, a veces se pierde el primer toque
        try:
            b = [n for n in ver() if 'Usar solo en este equipo' in n['txt'] and n['w'] > 10]
            if b: adb('shell', 'input', 'tap', str(b[-1]['x']), str(b[-1]['y']))
            esperar(txt='Crea tu administrador', seg=20); break
        except RuntimeError:
            if i == 3: raise
    escribir('lu', 'Ana'); escribir('lp', 'prueba1234')
    if primera: escribir('lr', 'sol')
    tocar(id='lbtn'); dentro()

def dentro(seg=25):
    fin = time.time() + seg
    while time.time() < fin:
        if [n for n in ver() if n['id'] in ('dnav', 'salir', 'ptitulo') or n['txt'].strip() in ('Cerrar sesión', 'Solicitudes')]: return
        time.sleep(1)
    raise RuntimeError('No entró')

def producto():
    menu('Productos'); foto('IMG30'); directo(txt='Agregar producto')
    for i, t in [('pn', 'Libreta'), ('pco', '10'), ('pp', '20'), ('ps', '5')]: escribir(i, t)
    tocar(id='gprod'); time.sleep(1); esperar(txt='Guardado: Libreta'); menu('Vender'); esperar(txt='Quedan 5')

def cobra(n):
    tocar(txt=n, cls='Button'); directo(txt='Ver ticket'); tocar(id='cobrar'); esperar(txt='Venta guardada'); tocar(exacto='Nueva venta'); arriba()

def venta():
    cobra('Libreta'); foto('IMG31'); esperar(txt='Quedan 4')

def modulos():
    """El APK trae la navegación nueva: las cinco secciones, los diez módulos de «Más» y el botón Atrás."""
    menu('Inicio'); esperar(txt='Accesos rápidos'); foto('IMG32'); menu('Ventas'); esperar(id='buscar'); menu('Inventario'); esperar(id='bprod'); menu('Solicitudes'); esperar(txt='Encargos'); tocar(exacto='PORTAL', cls='Button'); esperar(txt='todavía no está conectado'); foto('IMG33')
    faltan = []
    for k, (t, x) in enumerate({'Centro de Impresión PRO': 'Crear hoja', 'PORTAL ADMIN': 'Conectar a la nube', 'PALOMINA PRICE': 'Investigar', 'Clientes y fidelización': '+ Cliente', 'Compras y proveedores': 'Proveedores', 'Finanzas y reportes': 'Por cobrar', 'Documentos': 'Abrir PDF, Word o Excel', 'Trámites y servicios': 'Constancia de Situación Fiscal', 'Configuración': 'Usuarios'}.items()):
        try: menu(t); esperar(txt=x); print('módulo abierto:', t, flush=True)
        except RuntimeError as e: faltan.append(f'{t}: {e}')
        foto(f'IMG{34 + k}')
    if faltan: raise RuntimeError(' | '.join(faltan))
    menu('Inicio'); menu('Ventas'); adb('shell', 'input', 'keyevent', '4'); time.sleep(1.5); esperar(txt='Accesos rápidos')
    if P not in alfrente(): raise RuntimeError('Atrás sacó de la app')

def persistencia():
    adb('shell', 'am', 'force-stop', P); abrir(); esperar(id='lu'); entrar(False); esperar(txt='Centro de operaciones'); foto('IMG1'); menu('Vender'); esperar(txt='Quedan 4')

def panel(**q):
    """Toca algo dentro del panel de opciones del centro de impresión."""
    for i in range(14):
        r = [n for n in ver() if cumple(n, **q) and n['w'] > 10 and n['h'] > 10 and ALTO * .47 < n['y'] < ALTO * .83]
        if r: adb('shell', 'input', 'tap', str(r[-1]['x']), str(r[-1]['y'])); time.sleep(1); return
        a, b = (.78, .56) if i < 10 else (.56, .8)
        adb('shell', 'input', 'swipe', str(ANCHO // 2), str(int(ALTO * a)), str(ANCHO // 2), str(int(ALTO * b)), '350'); time.sleep(.6)
    raise RuntimeError(f'No encontré {q}')

def boton(id):
    n = esperar(id=id); adb('shell', 'input', 'tap', str(n['x']), str(n['y'])); time.sleep(1)

def centro():
    if not [n for n in ver() if n['id'] == 'ci-imprimir']: menu('Documentos'); fila('Ticket de venta'); esperar(id='ci-imprimir')

def atras_a_app():
    for _ in range(4):
        if [n for n in ver() if n['id'] in ('ci-imprimir', 'waenv')]: return
        adb('shell', 'input', 'keyevent', '4'); time.sleep(1.5)
    abrir()

def imprimir():
    centro(); adb('shell', 'input', 'swipe', str(ANCHO // 2), str(int(ALTO * .2)), str(ANCHO // 2), str(int(ALTO * .35)), '300'); time.sleep(1)  # deslizar no debe mover el contenido
    foto('IMG4'); boton('ci-imprimir'); paquete_visible('printspooler'); time.sleep(4); foto('IMG9')
    h = [n for n in ver() if n['id'] == 'page_content']
    if h and h[0]['w'] > h[0]['h']: raise RuntimeError('El ticket sale acostado')
    atras_a_app()

def whatsapp():
    centro(); boton('ci-wa'); boton('waenv'); time.sleep(5)
    log = adb('logcat', '-d', '-s', 'RECEPTOR'); m = re.search(r'accion=(\S+) tipo=(\S+) bytes=(\d+) inicio=(\S+)', log)
    if not m: raise RuntimeError('El archivo no llegó')
    print('recibido:', m.group(0)); atras_a_app()
    if m.group(2) != 'application/pdf' or int(m.group(3)) < 5000 or m.group(4) != '%PDF-': raise RuntimeError('Llegó incompleto: ' + m.group(0))
    esperar(txt='WhatsApp se abrió con el archivo listo'); boton('wacerrar')

def mas():
    if [n for n in ver() if n['id'] == 'ci-mas' and n['w'] > 10]: boton('ci-mas')

def conectar(ip):
    """Abre «Mis impresoras», escribe la dirección y prueba la conexión, sin guardar todavía."""
    centro(); mas(); n = [n for n in ver() if n['id'] == 'ci-t-impresora']
    if not n or n[0]['w'] < 20: raise RuntimeError('No se ve la pestaña Impresora')
    adb('shell', 'input', 'tap', str(n[0]['x']), str(n[0]['y'])); time.sleep(1); panel(id='ci-mias'); esperar(exacto='Cerrar Mis impresoras')
    otra(ip)

def otra(ip):
    arriba(); tocar(exacto='Agregar manualmente'); escribir('mi-ip', ip); tocar(id='mi-probar')

def primera(t):
    """Toca el primer botón visible con ese texto: las impresoras guardadas van antes que las del sistema."""
    for i in range(14):
        r = [n for n in ver() if n['txt'].strip() == t and n['w'] > 10 and n['h'] > 10 and ALTO * .12 < n['y'] < ALTO * .95]
        if r: n = min(r, key=lambda n: (n['y'], n['x'])); adb('shell', 'input', 'tap', str(n['x']), str(n['y'])); time.sleep(1); return
        adb('shell', 'input', 'swipe', str(ANCHO // 2), str(int(ALTO * .7)), str(ANCHO // 2), str(int(ALTO * .5)), '400'); time.sleep(.6)
    raise RuntimeError('No encontré: ' + t)

def cerrar(): boton('mi-cerrar'); esperar(id='ci-imprimir')

def ipp():
    conectar(os.environ['IPP']); esperar(txt='contestó por IPP', seg=30); tocar(exacto='Guardar impresora'); esperar(txt='Conectada y lista', seg=30); arriba(); foto('IMG5'); primera('Imprimir página de prueba'); esperar(txt='La impresora confirmó que terminó', seg=90)
    d = os.environ['COLA']; l = [os.path.join(r, x) for r, _, fs in os.walk(d) for x in fs]; print('archivos en la impresora:', [(x, os.path.getsize(x)) for x in l])
    if not any(os.path.getsize(x) > 5000 and open(x, 'rb').read(5) in (b'%PDF-', b'RaS2P') for x in l): raise RuntimeError('La impresora no recibió el documento')
    cerrar()

def marcas():
    """Conexiones que antes se rechazaban, con las funciones nativas de Android: IPP 1.1, conexión protegida (426) y otra ruta. Son programas, no equipos físicos."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import marcas as M
    L = [('Canon', M.equipo('Canon', 'Prueba 1.1', 8711, version=1, formatos=('image/jpeg', 'image/pwg-raster')), 8711), ('HP', M.equipo('HP', 'Prueba protegida', 8712, tls='426'), 8712), ('Kyocera', M.equipo('Kyocera', 'Prueba ruta', 8713, ruta='/printers/lp1', idioma=True), 8713)]
    for i, (n, e, p) in enumerate(L):
        ip = f'10.0.2.2:{p}'
        if i: otra(ip)
        else: conectar(ip)
        esperar(txt='contestó por IPP', seg=40); tocar(exacto='Guardar impresora'); esperar(txt='quedó agregada', seg=30); print('conectada:', n)
    arriba(); foto('IMG22')
    for n, e, p in L:  # página de prueba en cada una
        arriba(); e['rec'].clear(); k = 0
        for _ in range(16):
            v = ver(); t = [x for x in v if x['txt'].strip().startswith(n + ' Prueba') and ALTO * .12 < x['y'] < ALTO * .7 and x['h'] > 5]; b = [x for x in v if t and x['txt'].strip() == 'Imprimir página de prueba' and x['y'] > t[0]['y'] and x['y'] < ALTO * .95 and x['h'] > 10]
            if b: b = min(b, key=lambda x: x['y']); adb('shell', 'input', 'tap', str(b['x']), str(b['y'])); k = 1; break
            adb('shell', 'input', 'swipe', str(ANCHO // 2), str(int(ALTO * .7)), str(ANCHO // 2), str(int(ALTO * .52)), '400'); time.sleep(.6)
        if not k: raise RuntimeError('No vi la tarjeta de ' + n)
        fin = time.time() + 60
        while time.time() < fin and not any(z[0] == 9 for z in e['rec']): time.sleep(1)
        T = [z for z in e['rec'] if z[0] == 2]; print(n, 'recibió', [(dict(z[1])['document-format'], len(z[2])) for z in T])
        if len(T) != 1 or len(T[0][2]) < 3000: raise RuntimeError(f'{n}: llegaron {len(T)} trabajos')
        time.sleep(3)
    # Búsqueda nativa. La red virtual no deja pasar avisos Bonjour; la revisión completa sí llega al equipo anfitrión.
    arriba(); boton('mi-buscar'); esperar(id='mi-buscar', seg=60); tocar(exacto='Buscar más a fondo'); esperar(id='mi-buscar', seg=120); arriba(); foto('IMG23'); L = [n['txt'] for n in ver()]; print('búsqueda:', [t for t in L if 'ncontr' in t or '10.0.2' in t][:6])
    if not any('Encontradas en tu red' in t for t in L): raise RuntimeError('La revisión completa no encontró la térmica del equipo anfitrión')
    cerrar()

def portal():
    boton('ci-cerrar'); menu('PORTAL'); esperar(txt='Tu página web, desde el punto de venta', seg=15); esperar(txt='Conectar a la nube'); foto('IMG24'); menu('Inicio')

def varias():
    try: marcas()
    except Exception:
        adb('shell', 'am', 'force-stop', P); abrir(); esperar(id='lu'); entrar(False); raise

def termica():
    conectar('10.0.2.2:9100'); esperar(txt='Contestó como impresora de tickets', seg=30); tocar(txt='Guardar como tickets de 80 mm'); esperar(txt='Conectada y lista', seg=30); cerrar()
    boton('ci-imprimir'); esperar(txt='ticket recibido, sin errores', seg=40); b = open('/tmp/termica.bin', 'rb').read(); print('térmica recibió', len(b), 'bytes')
    if not (b.startswith(b'\x1b@\x1dv0\0\x48\0') and b.endswith(b'\x1dVB\0')): raise RuntimeError('El ticket llegó mal')

def actualizar(version):
    try: sube_version(version)
    except Exception:
        foto('IMGACT'); print('al fallar estaba instalada:', re.findall(r'versionName=(\S+)', adb('shell', 'dumpsys', 'package', P))[:1], '| pantalla:', [n['txt'] for n in ver() if n['txt'].strip()][:14])  # que un tropiezo aquí no deje la versión vieja puesta para las demás pruebas
        adb('uninstall', P); adb('install', 'apk/PALOMINA-POS.apk'); adb('shell', 'pm', 'clear', P); time.sleep(3); abrir(); raise

def sube_version(version):
    """Instala una versión ya publicada, guarda datos y pone la nueva encima, como lo hará el usuario."""
    adb('uninstall', P); adb('install', f'anteriores/{version}.apk'); abrir(); entrar(True)
    if version == '1.1.12':
        tocar(menu=True, txt='Productos'); arriba()
        for i, t in [('pn', 'Goma'), ('pco', '2'), ('pp', '7'), ('ps', '9')]: escribir(i, t)
        tocar(id='gprod'); time.sleep(1); tocar(menu=True, txt='Vender'); arriba()
    else:
        menu_vieja('Productos'); tocar(txt='+ Agregar producto')
        for i, t in [('pn', 'Goma'), ('pco', '2'), ('pp', '7'), ('ps', '9')]: escribir(i, t)
        tocar(id='gprod'); time.sleep(1); menu_vieja('Vender')
    esperar(txt='Quedan 9'); tocar(txt='Goma', cls='Button'); tocar(id='cobrar'); esperar(txt='Venta guardada')
    adb('shell', 'am', 'force-stop', P); s = adb('install', '-r', 'apk/PALOMINA-POS.apk')
    if 'Success' not in s: raise RuntimeError('No se instaló encima: ' + s)
    abrir(); esperar(id='lu'); entrar(False); esperar(txt='Centro de operaciones'); menu('Vender'); esperar(txt='Goma'); esperar(txt='Quedan 8'); foto('IMG2'); print('de', version, 'a', adb('shell', 'dumpsys', 'package', P).split('versionName=')[1][:12])
    adb('shell', 'am', 'force-stop', P); time.sleep(2); adb('shell', 'pm', 'clear', P); time.sleep(3); adb('logcat', '-c'); abrir()

def caja():
    menu('Finanzas'); directo(exacto='Caja'); escribir('cf', '100'); tocar(id='abrecaja'); esperar(txt='Caja abierta'); foto('IMG6'); menu('Vender'); cobra('Libreta'); menu('Finanzas'); directo(exacto='Caja'); esperar(txt='$120.00')

def escaner():
    menu('Vender'); directo(id='escanear'); time.sleep(3)
    b = [n for n in ver() if 'foreground_only' in n['id'] or 'permission_allow' in n['id']]
    if not b: raise RuntimeError('Android no pidió permiso de cámara')
    adb('shell', 'input', 'tap', str(b[0]['x']), str(b[0]['y'])); esperar(txt='Acerca el código', seg=30); time.sleep(2); foto('IMG7'); directo(id='dno'); esperar(id='escanear')

def precios():
    menu('PRICE'); directo(id='pivoz'); time.sleep(4); f = alfrente()
    if P in f: print('voz:', esperar(txt='no tiene dictado', seg=8)['txt'])
    else: print('voz: abrió el dictado de Android', f.strip()); adb('shell', 'input', 'keyevent', '4'); esperar(txt='No te escuché')
    foco = lambda: alfrente()
    directo(exacto='Foto'); time.sleep(5); f = foco()
    if P in f or 'picker' in f.lower(): raise RuntimeError('«Foto» no abrió la cámara: ' + f)
    print('foto: abrió', f.strip())
    for _ in range(4):
        if P in foco(): break
        adb('shell', 'input', 'keyevent', '4'); time.sleep(2)
    escribir('piq', 'libreta'); adb('shell', 'input', 'keyevent', '66'); esperar(txt='Mismo nombre'); foto('IMG8'); tocar(id='pibus'); esperar(txt='Conecta tu nube'); foto('IMG9'); arriba()
    tocar(txt='Mercado Libre'); time.sleep(4); f = alfrente()
    if P in f: raise RuntimeError('El enlace de la tienda no abrió fuera de la app: ' + f)
    adb('shell', 'am', 'force-stop', 'com.android.chrome'); abrir(); menu('Productos'); menu('PRICE'); arriba(); escribir('piq', 's'); esperar(txt='Ver ficha'); tocar(exacto='Ver ficha'); directo(exacto='Calcular precio'); esperar(txt='Lo que te cuesta'); esperar(txt='Recomendado'); esperar(txt='$15.50')

def archivos():
    centro(); boton('ci-cerrar'); menu('Configuración'); directo(exacto='Datos y respaldo'); tocar(id='rest'); paquete_visible('documentsui'); adb('shell', 'input', 'keyevent', '4'); time.sleep(2); abrir()

def cola():
    return {os.path.join(r, x) for r, _, fs in os.walk(os.environ['COLA']) for x in fs}

def pro():
    """Editor PRO en el teléfono: diseñar, imprimir por Android, mandar al ticket y cobrar."""
    abrir(); menu('Impresión'); esperar(txt='21.6 cm'); foto('IMG15'); tocar(exacto='Crear hoja'); esperar(txt='Carta · 1 de 1')
    directo(exacto='Insertar'); directo(exacto='Formas'); directo(exacto='Círculo'); esperar(txt='Carta · 1 de 1'); foto('IMG16'); directo(exacto='Deshacer')  # la hoja no cambia
    directo(exacto='Stickers'); directo(exacto='Crear sticker'); esperar(exacto='Editor de stickers'); esperar(exacto='Corazón'); foto('IMG10'); directo(exacto='Corazón'); directo(exacto='Cerrar panel'); directo(exacto='Insertar'); directo(exacto='Formas'); directo(exacto='Rectángulo')
    directo(exacto='Agregar a hoja'); esperar(txt='como máximo'); directo(exacto='10'); esperar(exacto='Agregar 10'); foto('IMG17'); directo(exacto='Agregar 10'); esperar(txt='10 stickers agregados de 5 × 5 cm'); esperar(txt='Carta · 1 de 1'); foto('IMG18'); time.sleep(4)
    directo(exacto='Insertar'); directo(exacto='Marcos'); directo(exacto='Insertar marco'); directo(exacto='Editar'); esperar(txt='No se puede modificar'); directo(exacto='Repetir en la hoja'); directo(exacto='Llenar la hoja'); esperar(txt='acomodados de 10 × 15 cm'); foto('IMG13'); time.sleep(5)
    directo(exacto='IA Diseño'); directo(exacto='Acomodar todo'); time.sleep(2); foto('IMG19'); directo(exacto='Imprimir'); esperar(txt='Configuración de impresión')
    n = [n for n in ver() if n['txt'].strip() == 'Imprimir' and n['cls'].endswith('Button') and n['w'] > 10 and n['y'] < ALTO * .9][-1]; antes = cola(); adb('shell', 'input', 'tap', str(n['x']), str(n['y'])); fin = time.time() + 90  # va a la impresora predeterminada, conectada en una prueba anterior
    while time.time() < fin and not cola() - antes: time.sleep(1)
    nuevos = [(x, os.path.getsize(x), open(x, 'rb').read(5)) for x in cola() - antes]; print('diseño en la impresora:', nuevos); foto('IMG11')
    if not any(z > 3000 and c in (b'%PDF-', b'RaS2P') for _, z, c in nuevos): raise RuntimeError('El diseño no llegó a la impresora')
    for i in range(8):  # el botón se bloquea mientras la impresora contesta
        time.sleep(6); directo(txt='Agregar al ticket')
        if [n for n in ver() if 'Agregado al ticket: $5.00' in n['txt']]: break
    else: raise RuntimeError('No se agregó al ticket')
    foto('IMG12'); directo(txt='Ir a cobrar'); esperar(txt='a color tamaño Carta'); tocar(id='cobrar'); esperar(txt='Venta guardada'); menu('Impresión')
    for t in ('Plantillas', 'PDF, Word y Excel', 'Varias fotos por hoja', 'Trabajos de impresión', 'Tarifas'):  # cada módulo abre desde la portada y regresa a ella
        arriba(); fila(t); esperar(exacto='Volver al diseño'); time.sleep(1.5); directo(exacto='Volver al diseño'); esperar(txt='Crear hoja')
    foto('IMG14')

def fotografias():
    """Elige una foto real con el selector de Android y prueba cantidad, llenar y filas."""
    from PIL import Image; im = Image.new('RGB', (900, 700)); im.putdata([(x * 255 // 900, y * 255 // 700, 160) for y in range(700) for x in range(900)]); im.save('/tmp/cobrivofoto.jpg'); adb('push', '/tmp/cobrivofoto.jpg', '/sdcard/Download/cobrivofoto.jpg'); adb('shell', 'am', 'broadcast', '-a', 'android.intent.action.MEDIA_SCANNER_SCAN_FILE', '-d', 'file:///sdcard/Download/cobrivofoto.jpg'); time.sleep(3)
    abrir(); menu('Impresión'); tocar(txt='Varias fotos por hoja', cls='Button')
    for vez, boton_ in enumerate(('Agregar fotos', 'Agregar otra', 'Agregar otra')):  # la primera versión fallaba solo a veces
        directo(txt=boton_); time.sleep(4); L = ver(); r = [n for n in L if ('cobrivofoto' in n['txt'] or 'Photo taken' in n['txt'] or n['txt'].endswith('.jpg')) and n['w'] > 10]
        if not r: raise RuntimeError('El selector no mostró la foto: ' + str([n['txt'] for n in L if n['txt'].strip()][:25]))
        adb('shell', 'input', 'tap', str(r[0]['x']), str(r[0]['y'])); time.sleep(3); b = [n for n in ver() if n['txt'].strip() in ('Select', 'Open', 'SELECT', 'OPEN', 'Add', 'Add (1)')]
        adb('shell', 'touch', '/sdcard/Download/cobrivofoto.jpg'); adb('shell', 'am', 'broadcast', '-a', 'android.intent.action.MEDIA_SCANNER_SCAN_FILE', '-d', 'file:///sdcard/Download/cobrivofoto.jpg')  # la galería la actualiza mientras se abre
        if b: adb('shell', 'input', 'tap', str(b[0]['x']), str(b[0]['y'])); time.sleep(2)
        try: esperar(txt='1 imagen' if not vez else f'{vez + 1} de {vez + 1} imágenes')
        except Exception: raise RuntimeError(f'La foto {vez + 1} no entró: ' + str([n['txt'] for n in ver() if '⚠' in n['txt']]))
    esperar(txt='Llenar toda la hoja'); esperar(txt='máximo'); esperar(exacto='Agregar al ticket'); foto('IMG20'); directo(exacto='6'); time.sleep(2); foto('IMG21'); print('FOTOS: 3 elegidas y acomodadas en Android')

def barra():
    """La hora y la batería deben leerse: fondo oscuro con íconos claros."""
    from PIL import Image; import io
    abrir(); im = Image.open(io.BytesIO(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout)).convert('L')
    z = sorted(im.crop((0, 10, im.width, 90)).getdata()); print('barra de estado: fondo', z[len(z) // 2], 'íconos', z[-20])
    if z[len(z) // 2] > 60 or z[-20] < 180: raise RuntimeError('La barra de estado no se lee')

def registro():
    """Falla solo por errores de la propia app; los del sistema se muestran para revisarlos."""
    uid = re.search(r'(?:userId|appId|uid)[=:](\d+)', adb('shell', 'dumpsys', 'package', P)).group(1)
    lineas = adb('logcat', '-d', '-v', 'threadtime,uid').splitlines(); open('prueba/registro-funciones.txt', 'w').write('\n'.join(lineas))
    if not adb('shell', 'pidof', P).strip(): raise RuntimeError('La app no sigue abierta')
    propios = []
    for k, l in enumerate(lineas):
        mia = re.match(r'\S+ \S+\s+' + uid + r'\s', l) or re.match(r'\S+ \S+\s+u0_a' + str(int(uid) - 10000) + r'\s', l)
        cierre = f'Process: {P}' in l or f'ANR in {P}' in l
        web = mia and re.search(r'Uncaught|Content Security Policy|Refused to|FATAL', l)
        binder = 'Uncaught remote exception' in l
        if cierre or web: propios.append(l)
        if cierre or web or binder:
            print(f'--- línea {k} (app={uid}, es de la app={bool(cierre or web)}, cliente es la app={("UID " + uid) in l})'); print('\n'.join(x[:260] for x in lineas[max(0, k - 4):k + 22]))
    if propios: raise RuntimeError(' | '.join(propios)[:500])

UNA_VEZ_MAS = (precios, imprimir, whatsapp, ipp, termica, archivos, pro)  # fotografias no se repite: ahí se escondió una falla real
def asentar(seg=240):
    """Recién encendido, el Android virtual va tan cargado que su pantalla de inicio deja de responder y sus avisos tapan la app. Se espera a que se calme.
    Sin avisos, Android cierra lo que no responde: si fuera nuestra app, la prueba falla igual."""
    adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1'); adb('shell', 'am', 'force-stop', 'com.google.android.apps.nexuslauncher')
    ini = time.time(); carga = 99
    while time.time() - ini < seg:
        try: carga = float(adb('shell', 'cat', '/proc/loadavg').split()[0])
        except (IndexError, ValueError, subprocess.TimeoutExpired): pass
        if carga < 4: break
        time.sleep(10)
    print(f'Android en calma tras {time.time() - ini:.0f} s, carga {carga}', flush=True)

if __name__ == '__main__' and 'unittest' not in sys.argv:
    asentar()
    adb('shell', 'settings', 'put', 'secure', 'show_ime_with_hard_keyboard', '0'); adb('shell', 'am', 'force-stop', P); time.sleep(2); adb('shell', 'pm', 'clear', P); time.sleep(3); adb('logcat', '-c'); abrir()
    for n, f in [(f'Actualizar desde la versión {v} conserva los datos', lambda v=v: actualizar(v)) for v in ('1.1.12', '1.7.51', '1.7.55') if os.path.exists(f'anteriores/{v}.apk')] + [('Crear administrador y entrar', lambda: entrar(True)), ('Alta de producto e inventario', producto), ('Venta descuenta inventario', venta),
                 ('Navegación nueva: módulos y botón Atrás', modulos), ('Los datos siguen tras cerrar la app', persistencia), ('Abrir caja, vender y cuadrar el efectivo', caja), ('Permiso y cámara del escáner', escaner), ('Investigador de precios y calculadora', precios), ('Impresión con la ventana de Android', imprimir), ('Archivo entregado a WhatsApp (receptor de prueba)', whatsapp), ('Impresión directa IPP por red', ipp), ('Impresión directa ESC/POS por red', termica), ('Varias marcas: IPP 1.1, conexión protegida y búsqueda', varias), ('Módulo PORTAL explica cómo conectarse', portal), ('Abre el selector de archivos', archivos), ('Editor PRO: diseñar, imprimir y cobrar', pro), ('Fotografías: elegir, llenar y cantidad por hoja', fotografias), ('La barra de estado se lee', barra), ('Sin errores críticos en Logcat', registro)]: prueba(n, f)
    bien = all(o for _, o, _ in res)
    open('prueba/resultado.md', 'w').write('Pruebas en Android 14 virtual:\n\n' + '\n'.join(f"- {'✅' if o else '❌'} {n}{': ' + d if d else ''}" for n, o, d in res) + '\n- ⚪ No se prueban aquí: papel real, Bluetooth, USB, WhatsApp real y Supabase.\n')
    open('prueba/funciones.txt', 'w').write('si' if bien else 'no')
