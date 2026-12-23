import sys,time,os,subprocess;sys.path.insert(0,'punto-venta/pruebas');os.makedirs('prueba',exist_ok=True)
import funciones_android as A
def vivo(): return subprocess.run(['adb','get-state'],capture_output=True,text=True).stdout.strip()=='device'
def paso(n,f):
    try:f();print('PASO',n,'ok' if vivo() else 'MURIO',flush=True)
    except BaseException as e:print('PASO',n,'ERROR',str(e)[:200],'vivo' if vivo() else 'MURIO',flush=True)
    if not vivo():print('RESULTADO MURIO en',n);sys.exit(0)
A.abrir();paso('entrar',lambda:A.entrar(True));paso('abrir impresion',lambda:(A.menu('Impresión'),time.sleep(8)))
if os.environ['V']!='apagado':
    paso('ver',lambda:A.esperar(exacto='Formas y marcos'));paso('formas',lambda:(A.directo(exacto='Formas y marcos'),A.esperar(txt='Medida fija')));paso('insertar',lambda:(A.directo(exacto='Insertar'),A.esperar(txt='No se puede modificar'),time.sleep(3)));paso('foto',lambda:A.foto('IMG10'))
    paso('mas',lambda:(A.directo(exacto='Más'),time.sleep(3)))
print('RESULTADO VIVO')
