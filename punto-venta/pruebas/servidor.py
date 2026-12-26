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
# Un pedido de PORTAL se cobra una sola vez, aunque dos cajas lo intenten a la vez
s(A,n1,[{'op':'pe0','k':'set','id':'p8','d':{'t':'p','n':'Folder','precio':5}},{'op':'pe1','k':'mov','id':'p8','n':100}])
def cobra(i):t=[A,C][i%2];return s(t,n1,[{'op':f'pv{i}','k':'set','id':f'ped{i}','d':{'t':'v','total':10,'pago':'Efectivo','peds':['P-ABC234'],'items':[{'id':'p8','q':2,'n':'Folder','p':10,'partes':[{'id':'p8','q':1}]}]}},{'op':f'pm{i}','k':'mov','id':'p8','n':-2,'ref':f'ped{i}'}])['rechazadas']
with cf.ThreadPoolExecutor(8) as e:R8=list(e.map(cobra,range(8)))
g=[i for i in range(8) if not R8[i]];ok('8 cajas cobran el mismo pedido: queda una venta',len(g)==1 and sum(1 for x in s(A,n1)['registros'] if x['d'] and x['d'].get('peds'))==1)
ok('el rechazo dice qué pasó y no baja existencias',all('P-ABC234' in R8[i][0]['motivo'] for i in range(8) if i not in g) and get(A,n1,'p8')['s']==98)
v=get(A,n1,f'ped{g[0]}');s(A,n1,[{'op':'pf','k':'set','id':f'ped{g[0]}','d':{k:x for k,x in v.items() if k!='peds'}}]);ok('el folio no se quita después',get(A,n1,f'ped{g[0]}')['peds']==['P-ABC234'])
ok('repetir el mismo envío no duplica',not cobra(g[0]) and get(A,n1,'p8')['s']==98)
ok('folios mal formados: rechazados',s(A,n1,[{'op':'pg','k':'set','id':'pedx','d':{'t':'v','total':1,'pago':'Efectivo','peds':'P-ABC234'}}])['rechazadas'])
s(A,n1,[{'op':'ph','k':'mov','id':'p8','n':2,'ref':f'ped{g[0]}'},{'op':'pi','k':'del','id':f'ped{g[0]}'}]);ok('si se cancela la venta, el pedido se puede cobrar otra vez',not cobra(20) and get(A,n1,'p8')['s']==98)
u=lambda:nf.sql("select md5(string_agg(pg_get_functiondef(p.oid)||coalesce(p.proacl::text,''),'' order by p.proname)) from pg_proc p where pronamespace='public'::regnamespace").stdout
a0=u();M4=[nf.sql(open('servidor/migraciones/'+x).read()) for x in ('004_cobro_unico_e_indices.sql','005_tareas_y_clientes.sql')];ok('las migraciones y la instalación completa dejan lo mismo',not any(x.returncode for x in M4) and a0==u())
ok('ninguna relación sin índice',nf.sql("select conrelid::regclass from pg_constraint c where contype='f' and connamespace='public'::regnamespace and not exists(select 1 from pg_index i where i.indrelid=c.conrelid and (i.indkey::int2[])[0:cardinality(c.conkey)-1]@>c.conkey)").stdout.strip()=='')
s(A,n1,[{'op':'k9','k':'set','id':'a2','d':{'t':'a','fondo':100}},{'op':'ka','k':'set','id':'o1','d':{'t':'o','items':[]}}]);ok('caja y ordenes ocultas al cajero',get(A,n1,'a2')['fondo']==100 and get(C,n1,'a2') is None and get(C,n1,'o1') is None);ok('apertura no se modifica',s(A,n1,[{'op':'kb','k':'set','id':'a2','d':{'t':'a','fondo':1}}])['rechazadas'])
S=lambda t,op,i,d,k='set':s(t,n1,[{'op':'cat'+op,'k':k,'id':i,'d':d}])['rechazadas']
Q={'t':'q','fid':'f1','prov':'Tony','precio':54.32,'tipo':'pub','f':1766400000000}
ok('catalogo: ficha y cotizacion',not S(A,'m1','f1',{'t':'f','n':'Cuaderno'}) and not S(A,'m2','q1',Q) and get(A,n1,'q1')['u']=='Ana')
ok('cotizacion exige ficha y precio valido',S(A,'m3','q2',{**Q,'fid':'nada'}) and S(A,'m4','q3',{**Q,'precio':-1}) and S(A,'m5','q4',{**Q,'precio':'x'}) and S(A,'m6','q5',{**Q,'tipo':'otro'}))
ok('cotizacion no se reescribe, solo se comprueba',S(A,'m7','q1',{**get(A,n1,'q1'),'precio':1}) and not S(A,'m8','q1',{**get(A,n1,'q1'),'tipo':'comp'}) and get(A,n1,'q1')['precio']==54.32 and get(A,n1,'q1')['tipo']=='comp')
S(A,'m9','h1',{'t':'h','pid':'p7','pa':9,'pn':10,'f':1766400000000});S(A,'ma','h1',{'t':'h','pn':99});ok('historial no se altera ni se borra',get(A,n1,'h1')['pn']==10 and S(A,'mb','h1',None,'del') and S(A,'mc','q1',None,'del') and S(A,'md','f1',None,'del'))
ok('cajero no ve ni toca el catalogo',get(C,n1,'f1') is None and get(C,n1,'q1') is None and get(C,n1,'h1') is None and S(C,'me','f2',{'t':'f','n':'X'}) and S(C,'mf','x1',{'t':'x','precio':1,'est':'pend'}))
pc=next(x['id'] for x in s(A,n1)['miembros'] if x['n']=='Caro');s(A,n1,[{'op':'catmg','k':'miembro','id':pc,'perm':{'inv':True}}])
S(C,'mh','p7',{**get(C,n1,'p7'),'precio':1,'n':'Pluma azul'});x=get(A,n1,'p7');ok('empleado con inventario edita pero no cambia el precio',x['precio']==9 and x['n']=='Pluma azul')
ok('empleado propone y no aprueba',not S(C,'mi','x2',{'t':'x','pid':'p7','precio':12,'est':'pend'}) and S(C,'mj','x3',{'t':'x','pid':'p7','precio':12,'est':'ok'}) and S(C,'mk','x2',{'t':'x','pid':'p7','precio':12,'est':'ok'}) and get(A,n1,'x2')['u']=='Caro' and not S(A,'ml','x2',{**get(A,n1,'x2'),'est':'ok'}))
ok('investigar: tope diario y permiso',[rpc(C,'pv_permiso_investigar',p_negocio=n1,p_tope=2) for _ in range(2)]==[1,2] and 'message' in rpc(C,'pv_permiso_investigar',p_negocio=n1,p_tope=2) and 'SIN_ACCESO' in rpc(B,'pv_permiso_investigar',p_negocio=n1)['message'])
s(A,n1,[{'op':'catmm','k':'miembro','id':pc,'perm':{}}]);ok('sin permiso no gasta busquedas','message' in rpc(C,'pv_permiso_investigar',p_negocio=n1))
ok('vistas del dueño y cerradas a la app',nf.sql("select nombre from public.catalogo_maestro;select precio from public.cotizaciones").stdout.split()==['Cuaderno','54.32'] and nf.sql("set role authenticated;select * from public.cotizaciones").returncode!=0)
# Tareas e incidencias
import datetime as dt
hoy=dt.date.today().isoformat();ms=int(dt.datetime.now().timestamp()*1000);W=lambda **k:{'t':'w','tipo':'tarea','n':'Limpiar','det':'','resp':'','vence':'',**k}
D5=nf.sql(f"insert into auth.users values('55555555-5555-5555-5555-555555555555')");DD='55555555-5555-5555-5555-555555555555';rpc(DD,'pv_unirse',p_codigo=rpc(A,'pv_invitar',p_negocio=n1,p_nombre='Dani',p_rol='cajero'))
ok('la app sabe que el servidor admite lo nuevo',s(A,n1)['esq']==5)
ok('admin asigna y el servidor pone autor, nombre y estado',not S(A,'tk1','tk1',W(resp=C,vence=hoy,por='Otro',est='hecha')) and (lambda x:(x['por'],x['respn'],x['est'],x['nts'])==('Ana','Caro','pend',[]))(get(A,n1,'tk1')))
ok('la tarea ajena no llega a otro empleado',get(C,n1,'tk1') and get(DD,n1,'tk1') is None)
av=lambda t,op,i,**a:s(t,n1,[{'op':'av'+op,'k':'avance','id':i,'a':a}])['rechazadas']
ok('nadie avanza una tarea ajena, ni desde fuera de la app',av(DD,'1','tk1',est='hecha') and get(A,n1,'tk1')['est']=='pend')
ok('empleado no asigna a otro ni reescribe',S(C,'tk2','tk2',W(resp=DD)) and S(C,'tk3','tk1',W(n='X')))
ok('empleado avanza y termina la suya',not av(C,'2','tk1',est='proc',x='voy') and not av(C,'3','tk1',est='hecha') and (lambda x:x['est']=='hecha' and x['fin']>0 and [y['u'] for y in x['nts']]==['Caro','Caro'])(get(A,n1,'tk1')))
ok('empleado no reabre ni cancela',av(C,'4','tk1',est='pend') and not av(A,'5','tk1',est='pend',x='falta') and av(C,'6','tk1',est='canc'))
S(A,'tk4','tk4',W());ok('sin asignar la ven todos y quien la toma se la queda',get(DD,n1,'tk4') and not av(DD,'7','tk4',est='proc') and get(A,n1,'tk4')['respn']=='Dani' and get(C,n1,'tk4') is None and av(C,'8','tk4',est='hecha'))
S(A,'tk5','tk4',{**get(A,n1,'tk4'),'resp':C,'nts':[],'est':'hecha'});x=get(A,n1,'tk4');ok('reasignar conserva la historia',x['respn']=='Caro' and len(x['nts'])==1 and x['est']=='proc' and get(DD,n1,'tk4') is None)
ok('incidencia: privada y exige decir cómo se resolvió',not S(DD,'tk6','tk6',W(tipo='inc',n='Faltó dinero')) and get(C,n1,'tk6') is None and get(A,n1,'tk6') and av(A,'9','tk6',est='hecha') and not av(A,'10','tk6',est='hecha',x='Apareció'))
ok('tareas no se borran y datos malos se rechazan',S(A,'tk7','tk6',None,'del') and S(A,'tk8','tk8',W(n=' ')) and S(A,'tk9','tk9',W(vence='mañana')) and S(A,'tka','tka',W(tipo='z')) and av(A,'11','tk4',est='otro'))
with cf.ThreadPoolExecutor(8) as e:list(e.map(lambda i:av(A,f'n{i}','tk4',est='proc',x=f'n{i}'),range(16)))
ok('16 notas a la vez, ninguna se pierde',len(get(A,n1,'tk4')['nts'])==17)
# Puntos
V=lambda i,tot,**k:{'t':'v','total':tot,'sub':tot,'pago':'Efectivo','abonos':[],'items':[],'f':ms,**k}
pts=lambda c,n='':float(nf.sql(f"select public.pv_puntos('{n1}','{c}','{n}')").stdout)
S(A,'l1','lc',{'t':'l','n':'Rosa Peña','ant':['Rosa']});S(A,'l2','vc1',V(1,300,cliente='Rosa Peña',cid='lc'));S(A,'l3','vc2',V(1,250,cliente='ROSA'));S(A,'l4','vc3',V(1,900,cliente='Rosa Peña',cid='lc',pago='Fiado'))
ok('puntos por cliente, con su nombre anterior y sin lo que debe',pts('lc')==55 and pts('','rosa peña')==55)
ok('canje con saldo: venta limpia',not S(C,'l5','vc4',V(1,75,sub=100,cliente='Rosa Peña',cid='lc',canje=50)) and 'rev' not in get(A,n1,'vc4') and pts('lc')==12)
r=S(C,'l6','vc5',V(1,75,sub=100,cliente='Rosa Peña',cid='lc',canje=50));I=[x['d'] for x in s(A,n1)['registros'] if x['d'] and (x['d'].get('ref') or {}).get('id')=='vc5']
ok('canje sin saldo: la venta se guarda y abre una incidencia',not r and 'puntos' in get(A,n1,'vc5')['rev'] and len(I)==1 and I[0]['tipo']=='inc' and get(C,n1,'w'+'r'+__import__('hashlib').md5(b'vc5').hexdigest()) is None)
ok('canje inventado: rechazado',S(C,'l7','vc6',V(1,1,canje=-500)) and S(C,'l8','vc7',V(1,1,canje=20)))
S(A,'c1','vc4',{**get(A,n1,'vc4'),'canje':0,'cid':'zz'});ok('los puntos usados y el cliente de una venta no se cambian después',get(A,n1,'vc4')['canje']==50 and get(A,n1,'vc4')['cid']=='lc')
ok('cupones y correcciones de puntos no existen en el POS: son de CLUB',S(A,'e1','e1',{'t':'e','cod':'REGRESO10','tipo':'pct','val':10}) and S(A,'y1','y1',{'t':'y','cid':'lc','n':20,'mot':'x'}))
S(A,'u1','ld',{'t':'l','n':'Rosy P'});S(A,'u2','vc8',V(1,100,cliente='Rosy P',cid='ld'));b0=pts('lc');s(A,n1,[{'op':'u3','k':'set','id':'lc','d':{**get(A,n1,'lc'),'ant':['Rosa','Rosy P']}},{'op':'u4','k':'del','id':'ld'}])
ok('unir fichas suma los puntos en el servidor sin tocar ventas',pts('lc')==b0+10 and get(A,n1,'vc8')['cliente']=='Rosy P' and get(A,n1,'ld') is None)
S(A,'cz','lz',{'t':'l','n':'Zoe'});S(A,'cy','vz',V(1,600,cliente='Zoe',cid='lz'))
with cf.ThreadPoolExecutor(8) as e:list(e.map(lambda i:S([A,C][i%2],f'cz{i}',f'cz{i}',V(1,1,sub=26,cliente='Zoe',cid='lz',canje=50)),range(8)))
ok('8 cajas canjean los mismos puntos: 8 ventas guardadas, 7 por revisar',sum(bool(get(A,n1,f'cz{i}')) for i in range(8))==8 and sum(bool(get(A,n1,f'cz{i}').get('rev')) for i in range(8))==7)
ok('funciones nuevas cerradas a la app',all(nf.sql(f"set role authenticated;select public.{q}").returncode for q in (f"pv_puntos('{n1}','','')",)))
s(A,n1,[{'op':'bj','k':'baja','id':C}]);ok('cajero dado de baja pierde acceso','SIN_ACCESO' in s(C,n1).get('message',''))
r=nf.sql(f"set role authenticated;set request.uid='{A}';select * from public.registros");ok('tablas cerradas',r.returncode!=0)
r=nf.sql(f"set role authenticated;select public.pv_aplicar('{n1}',null,'{{}}')");ok('funcion interna cerrada',r.returncode!=0)
sys.exit(bool(mal))
