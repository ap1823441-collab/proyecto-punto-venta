import sys,re,zipfile,os
v,ent,sal=sys.argv[1:4];W='../punto-venta/web/' if not os.path.exists('punto-venta') else 'punto-venta/web/'
css=open(W+'pro/movil.css').read();js=open(W+'pro/movil.js').read();ed=open(W+'pro/editor.js').read()
if 'plano' in v: css=re.sub(r'(radial|linear|conic)-gradient\((?:[^()]|\([^()]*\))*\)','none',css);css=css.replace('background:none,none,none','background:#0b1f44')
if 'sinsombra' in v: css=re.sub(r'box-shadow:[^;}]*','box-shadow:none',css)
if 'sinsinc' in v: js=js.replace('sinc:true','sinc:false')
if 'cpu' in v: ed=ed.replace('c.getContext("2d"),g=G()','c.getContext("2d",{willReadFrequently:true}),g=G()')
if 'sinanim' in v: css=re.sub(r'(transition|animation):[^;}]*','',css)
if 'apagado' in v: js=js.replace('const es=','const es=false&&')
if 'orden' in v: js=js.replace('if(on&&!listo)monta();document.body.classList.toggle("pro-mv",on);','document.body.classList.toggle("pro-mv",on);if(on&&!listo)monta();')
if 'sinlienzo' in v: ed=ed.replace(' function dibuja(){',' function dibuja(){return;')
N={'assets/public/pro/movil.css':css,'assets/public/pro/movil.js':js,'assets/public/pro/editor.js':ed}
a=zipfile.ZipFile(ent);b=zipfile.ZipFile(sal,'w')
for i in a.infolist():
    if i.filename.startswith('META-INF/') and re.search(r'\.(SF|RSA|EC|MF)$',i.filename):continue
    d=N[i.filename].encode() if i.filename in N else a.read(i);b.writestr(i.filename,d,compress_type=i.compress_type)
b.close()
