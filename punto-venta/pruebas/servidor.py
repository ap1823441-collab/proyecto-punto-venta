import sys,json,threading,concurrent.futures as cf
sys.path.insert(0,'pruebas');import nube_falsa as nf,urllib.request as R,http.server
srv=http.server.ThreadingHTTPServer(('127.0.0.1',5546),nf.H);threading.Thread(target=srv.serve_forever,daemon=True).start()
def call(p,d,t=''):
    try:return json.load(R.urlopen(R.Request('http://127.0.0.1:5546'+p,json.dumps(d).encode(),{'Authorization':'Bearer '+t})))
    except R.HTTPError as e:return json.load(e)
rpc=lambda t,f,**d:call('/rest/v1/rpc/'+f,d,t)
A,B,C=[call('/auth/v1/signup',{'email':e,'password':'x'*8})['access_token'] for e in 'abc']
n1=rpc(A,'pv_crear_negocio',p_negocio='Uno',p_nombre='Ana');n2=rpc(B,'pv_crear_negocio',p_negocio='Dos',p_nombre='Beto')
s=lambda t,n,ops=[],d=0:rpc(t,'pv_sincronizar',p_negocio=n,p_desde=d,p_ops=ops)
def ok(n,c):print('ok ' if c else 'FALLA',n);globals().__setitem__('mal',globals().get('mal',0)+(not c))
get=lambda t,n,i:next((x['d'] for x in s(t,n)['registros'] if x['id']==i),None)
ok('negocio ajeno bloqueado','SIN_ACCESO' in s(B,n1)['message'])
s(A,n1,[{'op':'1','k':'set','id':'p1','d':{'t':'p','n':'Lapiz','s':99}},{'op':'2','k':'mov','id':'p1','n':10}])
ok('existencia solo por movimientos',get(A,n1,'p1')['s']==10)
s(A,n1,[{'op':'2','k':'mov','id':'p1','n':10}]);ok('reenvio no duplica',get(A,n1,'p1')['s']==10)
ok('otro negocio no ve producto',get(B,n2,'p1') is None)
cod=rpc(A,'pv_invitar',p_negocio=n1,p_nombre='Caro',p_rol='cajero')
ok('cajero se une',rpc(C,'pv_unirse',p_codigo=cod)==n1);ok('invitacion un solo uso','message' in rpc(B,'pv_unirse',p_codigo=cod))
ok('cajero no invita','message' in rpc(C,'pv_invitar',p_negocio=n1,p_nombre='Z',p_rol='admin'))
r=s(C,n1,[{'op':'c1','k':'set','id':'g1','d':{'t':'g','monto':5}},{'op':'c2','k':'set','id':'p1','d':{'t':'p','precio':1}},{'op':'c3','k':'mov','id':'p1','n':5},{'op':'c4','k':'del','id':'p1'},{'op':'c5','k':'set','id':'k1','d':{'t':'k'}},{'op':'c6','k':'miembro','id':A,'perm':{}},{'op':'c7','k':'set','id':'zz','d':{'t':'u'}}])
ok('cajero: 7 abusos rechazados',len(r['rechazadas'])==7)
r=s(C,n1,[{'op':'v1','k':'mov','id':'p1','n':-2},{'op':'v2','k':'set','id':'v1','d':{'t':'v','total':20,'pago':'Efectivo','vendedor':'Ana','abonos':[]}}])
ok('cajero vende y queda su nombre',not r['rechazadas'] and get(A,n1,'v1')['vendedor']=='Caro' and get(A,n1,'p1')['s']==8)
ok('cajero no altera venta',s(C,n1,[{'op':'v3','k':'set','id':'v1','d':{'t':'v','total':1}}])['rechazadas'])
ok('cajero guarda telefono de cliente',not s(C,n1,[{'op':'l1','k':'set','id':'l1','d':{'t':'l','n':'Luis','tel':'55'}}])['rechazadas'])
s(A,n1,[{'op':'g','k':'set','id':'g9','d':{'t':'g','monto':5}}]);ok('gastos ocultos al cajero',get(C,n1,'g9') is None and get(A,n1,'g9'))
s(A,n1,[{'op':'f','k':'set','id':'vf','d':{'t':'v','total':100,'pago':'Fiado','abonos':[]}}])
s(A,n1,[{'op':'ab1','k':'abono','id':'vf','a':{'f':1,'monto':70}}]);s(A,n1,[{'op':'ab2','k':'abono','id':'vf','a':{'f':2,'monto':70}}])
ok('abonos no pasan de la deuda',sum(x['monto'] for x in get(A,n1,'vf')['abonos'])==100)
for i in 'xy':s(A,n1,[{'op':'d'+i,'k':'mov','id':'p1','n':2,'ref':'v1'},{'op':'e'+i,'k':'del','id':'v1'}])
ok('borrar dos veces regresa mercancia una vez',get(A,n1,'p1')['s']==10)
v0=s(A,n1)['version'];seen=set();stop=False
def lector():
    d=v0
    while True:
        fin=stop;r=s(A,n1,[],d);seen.update(x['id'] for x in r['registros']);d=r['version']
        if fin:return
h=threading.Thread(target=lector);h.start()
with cf.ThreadPoolExecutor(8) as e:list(e.map(lambda i:s([A,C][i%2],n1,[{'op':f'm{i}','k':'mov','id':'p1','n':-1},{'op':f'w{i}','k':'set','id':f'w{i}','d':{'t':'v','total':1,'pago':'Efectivo'}}]),range(60)))
stop=True;h.join()
ok('60 ventas a la vez, inventario exacto',get(A,n1,'p1')['s']==-50);ok('nadie se pierde un cambio',all(f'w{i}' in seen for i in range(60)))
s(A,n1,[{'op':'k1','k':'set','id':'p7','d':{'t':'p','n':'Pluma','costo':4,'precio':9}}]);x=get(C,n1,'p7');ok('cajero no recibe costos',x['precio']==9 and 'costo' not in x and get(A,n1,'p7')['costo']==4)
s(C,n1,[{'op':'k2','k':'set','id':'vk','d':{'t':'v','total':18,'pago':'Efectivo','costo':0,'items':[{'id':'p7','q':2,'n':'Pluma','costo':0,'partes':[{'id':'p7','q':1}]}]}}]);x=get(A,n1,'vk');ok('el servidor calcula el costo de la venta',x['costo']==8 and x['items'][0]['costo']==4 and 'costo' not in get(C,n1,'vk'))
s(C,n1,[{'op':'k3','k':'set','id':'b1','d':{'t':'b','u':'Ana','txt':'x'}}]);ok('bitacora: autor real',get(A,n1,'b1')['u']=='Caro' and get(C,n1,'b1') is None)
ok('bitacora no se borra ni edita',s(A,n1,[{'op':'k4','k':'del','id':'b1'}])['rechazadas'] and s(C,n1,[{'op':'k5','k':'set','id':'b1','d':{'t':'b','txt':'y'}}])['rechazadas'] and get(A,n1,'b1')['txt']=='x')
ok('cajero no abre caja ni ve proveedores',len(s(C,n1,[{'op':'k6','k':'set','id':'a1','d':{'t':'a','fondo':1}},{'op':'k7','k':'set','id':'j1','d':{'t':'j','monto':1}},{'op':'k8','k':'set','id':'r1','d':{'t':'r','n':'X'}}])['rechazadas'])==3)
s(A,n1,[{'op':'k9','k':'set','id':'a2','d':{'t':'a','fondo':100}},{'op':'ka','k':'set','id':'o1','d':{'t':'o','items':[]}}]);ok('caja y ordenes ocultas al cajero',get(A,n1,'a2')['fondo']==100 and get(C,n1,'a2') is None and get(C,n1,'o1') is None);ok('apertura no se modifica',s(A,n1,[{'op':'kb','k':'set','id':'a2','d':{'t':'a','fondo':1}}])['rechazadas'])
s(A,n1,[{'op':'bj','k':'baja','id':C}]);ok('cajero dado de baja pierde acceso','SIN_ACCESO' in s(C,n1).get('message',''))
r=nf.sql(f"set role authenticated;set request.uid='{A}';select * from public.registros");ok('tablas cerradas',r.returncode!=0)
r=nf.sql(f"set role authenticated;select public.pv_aplicar('{n1}',null,'{{}}')");ok('funcion interna cerrada',r.returncode!=0)
sys.exit(bool(mal))
