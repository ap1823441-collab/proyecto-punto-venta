"""Usa la app ya instalada en un Android virtual, tocando la pantalla como una persona."""
import base64, os, re, subprocess, sys, time
import xml.etree.ElementTree as ET
P = 'mx.palomina.pos'
os.makedirs('prueba', exist_ok=True)
res = []

def adb(*a):
    return subprocess.run(['adb', *a], capture_output=True, text=True, errors='replace', timeout=60).stdout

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
            return nodos(s[s.index('<'):])
        time.sleep(1)
    raise RuntimeError('No se pudo leer la pantalla')

def cumple(n, id=None, txt=None, cls=None):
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
        time.sleep(.6)
    raise RuntimeError(f'No pude tocar {q}')

def escribir(id, t):
    tocar(id=id); adb('shell', 'input', 'text', t); time.sleep(.5)

def arriba():
    for _ in range(6): adb('shell', 'input', 'swipe', str(ANCHO // 2), str(int(ALTO * .3)), str(ANCHO // 2), str(int(ALTO * .78)), '150')

def menu(t):
    tocar(menu=True, txt=t); arriba()

def abrir():
    adb('shell', 'am', 'start', '-W', '-n', f'{P}/.MainActivity'); time.sleep(4)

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
    except Exception as e: ok, det = False, str(e)
    res.append((nombre, ok, det)); print('ok   ' if ok else 'FALLA', nombre, det, flush=True)
    img = subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout
    with open(f'prueba/{len(res)}.png', 'wb') as s: s.write(img)
    if len(res) in (2, 3):
        t = base64.b64encode(img).decode(); print('\n'.join(f'IMG{len(res)} ' + t[i:i + 3000] for i in range(0, len(t), 3000)))

def entrar(primera):
    if primera: tocar(txt='Usar solo en este equipo'); esperar(txt='Crea tu administrador')
    escribir('lu', 'Ana'); escribir('lp', 'prueba1234')
    if primera: escribir('lr', 'sol')
    tocar(id='lbtn'); esperar(txt='Cerrar sesión')

def producto():
    menu('Productos')
    for i, t in [('pn', 'Libreta'), ('pco', '10'), ('pp', '20'), ('ps', '5')]: escribir(i, t)
    tocar(id='gprod'); time.sleep(1); menu('Vender'); esperar(txt='Quedan 5')

def venta():
    tocar(txt='Libreta', cls='Button'); tocar(id='cobrar'); esperar(txt='Venta guardada')
    arriba(); esperar(txt='Quedan 4')

def persistencia():
    adb('shell', 'am', 'force-stop', P); abrir(); esperar(id='lu'); entrar(False); esperar(txt='Quedan 4')

def vertical():
    """La hoja de la vista previa del sistema debe quedar parada, no acostada."""
    h = [n for n in ver() if n['id'] in ('page_content', 'preview_page', 'content') and n['w'] > 200 and n['h'] > 200]
    print('hojas de la vista previa:', [(n['id'], n['w'], n['h']) for n in h])
    p = [n for n in h if n['id'] == 'page_content']
    if p and p[0]['w'] > p[0]['h']: raise RuntimeError('El ticket sale acostado')

def imprimir():
    menu('Imprimir'); tocar(id='ibtn'); paquete_visible('printspooler'); time.sleep(4); foto('IMG9'); vertical(); adb('shell', 'input', 'keyevent', '4'); time.sleep(2); abrir()

def archivos():
    menu('Finanzas'); tocar(id='rest'); paquete_visible('documentsui'); adb('shell', 'input', 'keyevent', '4'); time.sleep(2); abrir()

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

if __name__ == '__main__' and 'unittest' not in sys.argv:
    adb('shell', 'settings', 'put', 'secure', 'show_ime_with_hard_keyboard', '0'); adb('shell', 'pm', 'clear', P); adb('logcat', '-c'); abrir()
    for n, f in [('Crear administrador y entrar', lambda: entrar(True)), ('Alta de producto e inventario', producto), ('Venta descuenta inventario', venta),
                 ('Los datos siguen tras cerrar la app', persistencia), ('Abre la impresión de Android', imprimir), ('Abre el selector de archivos', archivos), ('Sin errores críticos en Logcat', registro)]: prueba(n, f)
    bien = all(o for _, o, _ in res)
    open('prueba/resultado.md', 'w').write('Pruebas en Android 14 virtual:\n\n' + '\n'.join(f"- {'✅' if o else '❌'} {n}{': ' + d if d else ''}" for n, o, d in res) + '\n- ⚪ Conexión con Supabase e impresión en papel: no se prueban aquí.\n')
    open('prueba/funciones.txt', 'w').write('si' if bien else 'no')
