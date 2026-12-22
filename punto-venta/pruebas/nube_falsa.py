# Imita lo indispensable de Supabase (inicio de sesión y RPC) sobre un Postgres local, solo para pruebas.
import http.server,json,subprocess,uuid,sys
DB=['psql','-h','/tmp','-p','5544','-U','postgres','-d','pv','-qAtX','-v','ON_ERROR_STOP=1']
U={}
FUNCION=None  # las pruebas ponen aquí la función de investigación
def sql(q,**v):
    a=DB+sum([['-v',f'{k}={x}'] for k,x in v.items()],[])
    return subprocess.run(a,input=q,capture_output=True,text=True)
class H(http.server.BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def out(s,c,o):
        b=json.dumps(o).encode() if not isinstance(o,bytes) else o
        s.send_response(c);[s.send_header(*h) for h in [('Access-Control-Allow-Origin','*'),('Access-Control-Allow-Headers','*'),('Access-Control-Allow-Methods','*'),('Content-Type','application/json'),('Content-Length',str(len(b)))]];s.end_headers();s.wfile.write(b)
    def do_OPTIONS(s):s.out(200,{})
    def do_PUT(s):
        d=json.loads(s.rfile.read(int(s.headers['Content-Length'])));i=s.headers['Authorization'][7:]
        for e,u in U.items():
            if u[1]==i:U[e]=(d['password'],i)
        s.out(200,{})
    def do_POST(s):
        d=json.loads(s.rfile.read(int(s.headers['Content-Length'])) or '{}');p=s.path
        ses=lambda i,e:{'access_token':i,'refresh_token':'r'+i,'expires_in':3600,'user':{'id':i,'email':e}}
        if p.startswith('/functions/v1/') and FUNCION:return s.out(*FUNCION(p,d,s.headers.get('Authorization','')[7:]))
        if p.startswith('/auth/v1/signup'):
            if d['email'] in U:return s.out(422,{'msg':'User already registered'})
            i=str(uuid.uuid4());U[d['email']]=(d['password'],i);sql(f"insert into auth.users values('{i}')");return s.out(200,ses(i,d['email']))
        if 'grant_type=password' in p:
            u=U.get(d['email']);return s.out(200,ses(u[1],d['email'])) if u and u[0]==d['password'] else s.out(400,{'msg':'Invalid login credentials'})
        if 'grant_type=refresh' in p:return s.out(200,ses(d['refresh_token'][1:],''))
        f=p.split('/')[-1];uid=s.headers.get('Authorization','')[7:]
        cast={'p_ops':'jsonb','p_desde':'bigint','p_tope':'int','p_negocio':'text' if f=='pv_crear_negocio' else 'uuid'}
        args=','.join(f"{k}=>:'{k}'::{cast.get(k,'text')}" for k in d)
        r=sql(f"begin;set local role authenticated;set local request.uid='{uid}';select coalesce(to_jsonb(public.{f}({args})),'null');commit;",**{k:(json.dumps(v) if k=='p_ops' else v) for k,v in d.items()})
        if r.returncode:return s.out(400,{'message':r.stderr.split('ERROR:')[-1].strip().split('\n')[0]})
        s.out(200,r.stdout.strip().encode())
if __name__=='__main__':http.server.ThreadingHTTPServer(('127.0.0.1',5545),H).serve_forever()
