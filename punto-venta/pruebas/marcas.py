"""Equipos de prueba que contestan como suelen hacerlo distintas marcas. Son programas, no impresoras reales: sirven para revisar el protocolo."""
import http.server, socketserver, threading, struct, ssl, subprocess, os, socket
def at(t, n, v):
    v = struct.pack('>i', v) if isinstance(v, int) else v if isinstance(v, bytes) else v.encode(); return bytes([t]) + struct.pack('>H', len(n.encode())) + n.encode() + struct.pack('>H', len(v)) + v
def dec(b):
    p = 8; out = []; n = ''
    while True:
        t = b[p]; p += 1
        if t == 3: return out, b[p:]
        if t < 16: continue
        l, = struct.unpack('>H', b[p:p + 2]); p += 2; k = b[p:p + l].decode(); p += l; l, = struct.unpack('>H', b[p:p + 2]); p += 2; v = b[p:p + l]; p += l; n = k or n
        out.append((n, struct.unpack('>i', v)[0] if t in (0x21, 0x23) else v.decode(errors='replace')))
def equipo(marca, modelo, puerto, ruta='/ipp/print', formatos=('application/pdf', 'image/urf'), version=2, tls='', color=True, papeles=('na_letter_8.5x11in', 'iso_a4_210x297mm'), duplex=True, uuid=None, host='127.0.0.1', idioma=False):
    E = {'rec': [], 'estado': 3, 'motivos': ['none'], 'fin': 9, 'acepta': True, 'corta': False, 'formatos': list(formatos), 'papeles': list(papeles), 'uuid': uuid or f'urn:uuid:0000-{marca}-{host}-{puerto}'.lower()}
    class H(http.server.BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'
        def log_message(s, *a): pass
        def do_POST(s):
            b = s.rfile.read(int(s.headers['Content-Length'])); op, = struct.unpack('>H', b[2:4])
            if tls == '426' and not getattr(s.connection, 'cipher', None): s.send_response(426); s.send_header('Upgrade', 'TLS/1.2'); s.send_header('Content-Length', '0'); s.end_headers(); return
            if s.path != ruta: s.send_response(404); s.send_header('Content-Length', '0'); s.end_headers(); return
            a, d = dec(b); cod = 0
            if b[0] > version: cod = 0x0503
            elif idioma and any(k == 'attributes-natural-language' and v != 'en' for k, v in a): cod = 0x0400
            elif op == 2 and dict(a).get('document-format') not in E['formatos']: cod = 0x040a
            if not cod: E['rec'].append((op, a, d))
            r = bytes([version, 0 if version > 1 else 1]) + struct.pack('>H', cod) + b[4:8] + b'\1' + at(0x47, 'attributes-charset', 'utf-8') + at(0x48, 'attributes-natural-language', 'en')
            if op == 11 and not cod:
                r += b'\4'
                for k, t, vs in [('printer-info', 0x41, [f'{marca} {modelo}']), ('printer-make-and-model', 0x41, [f'{marca} {modelo}']), ('printer-uuid', 0x45, [E['uuid']]), ('printer-device-id', 0x41, [f'MFG:{marca};MDL:{modelo};CMD:PWG;']), ('printer-state', 0x23, [E['estado']]), ('printer-state-reasons', 0x44, E['motivos']), ('printer-is-accepting-jobs', 0x22, [b'\1' if E['acepta'] else b'\0']), ('document-format-supported', 0x49, E['formatos']), ('media-supported', 0x44, E['papeles']), ('media-type-supported', 0x44, ['stationery', 'photographic-glossy']), ('media-source-supported', 0x44, ['tray-1']), ('print-color-mode-supported', 0x44, ['monochrome', 'color'] if color else ['monochrome']), ('color-supported', 0x22, [b'\1' if color else b'\0']), ('print-quality-supported', 0x23, [4, 5]), ('sides-supported', 0x44, ['one-sided', 'two-sided-long-edge'] if duplex else ['one-sided']), ('printer-resolution-supported', 0x32, [struct.pack('>iib', 300, 300, 3)]), ('pwg-raster-document-resolution-supported', 0x32, [struct.pack('>iib', 300, 300, 3)]), ('urf-supported', 0x44, ['V1.4', 'RS300'])]:
                    for i, v in enumerate(vs): r += at(t, '' if i else k, v)
            if op == 2 and not cod:
                if E['corta']: s.connection.close(); return
                r += b'\2' + at(0x21, 'job-id', len(E['rec'])) + at(0x23, 'job-state', 5)
            if op == 9 and not cod: r += b'\2' + at(0x23, 'job-state', E['fin'])
            r += b'\3'; s.send_response(200); s.send_header('Content-Length', str(len(r))); s.end_headers(); s.wfile.write(r)
    class V(http.server.ThreadingHTTPServer):
        daemon_threads = True
        def get_request(s):
            c, a = s.socket.accept()
            if tls:  # el mismo puerto atiende conexión normal y protegida, como hacen muchas impresoras
                c.settimeout(5)
                try:
                    if c.recv(1, socket.MSG_PEEK) == b'\x16': c = E['ctx'].wrap_socket(c, server_side=True)
                    elif tls == 'solo': c.close(); raise OSError('solo TLS')
                except (ssl.SSLError, OSError) as e: raise OSError(e)
                c.settimeout(None)
            return c, a
    if tls: certificado(E)
    v = V((host, puerto), H); threading.Thread(target=v.serve_forever, daemon=True).start(); E['srv'] = v; return E
def certificado(E, n='uno'):
    d = '/tmp/marcas'; os.makedirs(d, exist_ok=True); k, c = f'{d}/{n}.key', f'{d}/{n}.pem'
    if not os.path.exists(c): subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', k, '-out', c, '-days', '90', '-subj', '/CN=impresora-' + n], check=True, capture_output=True)
    x = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); x.load_cert_chain(c, k); E['ctx'] = x
def ber(t, b): return bytes([t]) + (bytes([len(b)]) if len(b) < 128 else bytes([0x82]) + struct.pack('>H', len(b))) + b
def oid(s):
    p = [int(x) for x in s.split('.')]; o = [p[0] * 40 + p[1]]
    for v in p[2:]:
        z = [v & 127]
        while v > 127: v >>= 7; z.insert(0, 128 | v & 127)
        o += z
    return bytes(o)
def snmp(datos, puerto, host='127.0.0.1'):
    """Agente SNMP v1 mínimo. datos: {oid: texto, entero o bytes}. Si falta un dato contesta noSuchName, como los equipos reales."""
    u = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); u.bind((host, puerto)); T = {oid(k): v for k, v in datos.items()}
    def tlv(b, p):
        t, l = b[p], b[p + 1]; p += 2
        if l & 128: n = l & 127; l = int.from_bytes(b[p:p + n], 'big'); p += n
        return t, b[p:p + l], p + l
    def corre():
        while True:
            m, a = u.recvfrom(4096); _, c, _ = tlv(m, 0); _, ve, p = tlv(c, 0); _, co, p = tlv(c, p); _, pdu, _ = tlv(c, p); _, rid, p = tlv(pdu, 0); _, _, p = tlv(pdu, p); _, _, p = tlv(pdu, p); _, L, _ = tlv(pdu, p); out = b''; err = i = p = 0
            while p < len(L):
                _, x, p = tlv(L, p); _, k, _ = tlv(x, 0); i += 1; v = T.get(k)
                if v is None: err = err or i; z = ber(5, b'')
                else: z = ber(2, v.to_bytes(max(1, v.bit_length() // 8 + 1), 'big')) if isinstance(v, int) else ber(4, v if isinstance(v, bytes) else v.encode())
                out += ber(0x30, ber(6, k) + z)
            u.sendto(ber(0x30, ber(2, ve) + ber(4, co) + ber(0xa2, ber(2, rid) + ber(2, bytes([2 if err else 0])) + ber(2, bytes([err])) + ber(0x30, out))), a)
    threading.Thread(target=corre, daemon=True).start(); return T
def mdns(anuncios, puerto=15353, host='127.0.7.250'):
    """Contesta una búsqueda Bonjour. anuncios: [(nombre, tipo, puerto, equipo, ip o None, {txt})]."""
    N = lambda l: b''.join(bytes([len(x.encode())]) + x.encode() for x in l) + b'\0'; R = lambda n, t, d: n + struct.pack('>HHIH', t, 1, 120, len(d)) + d
    u = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); u.bind((host, puerto)); pedidos = []
    def corre():
        while True:
            m, a = u.recvfrom(4096); pedidos.append(m)
            for n, t, p, eq, ip, x in anuncios:
                S = N([n, t, '_tcp', 'local']); h = N([eq, 'local']); L = [R(N([t, '_tcp', 'local']), 12, S), R(S, 33, struct.pack('>HHH', 0, 0, p) + h), R(S, 16, b''.join(bytes([len(f'{k}={v}'.encode())]) + f'{k}={v}'.encode() for k, v in x.items()) or b'\0')] + ([R(h, 1, bytes(int(y) for y in ip.split('.')))] if ip else [])
                u.sendto(struct.pack('>HHHHHH', 0, 0x8400, 0, len(L), 0, 0) + b''.join(L), a)
    threading.Thread(target=corre, daemon=True).start(); return pedidos
def cruda(host, puerto, resp=b''):
    """Puerto 9100: guarda lo que llega. Con resp contesta el estado como una térmica."""
    rec = []
    class T(socketserver.BaseRequestHandler):
        def handle(s):
            d = b''; s.request.settimeout(5)
            try:
                while x := s.request.recv(65536):
                    d += x
                    if resp and d in (b'\x10\4\1', b'\x10\4\1\x10\4\2\x10\4\4'): s.request.sendall(resp[:len(d) // 3])
            except OSError: pass
            rec.append(d)
    class S(socketserver.ThreadingTCPServer): allow_reuse_address = True; daemon_threads = True
    threading.Thread(target=S((host, puerto), T).serve_forever, daemon=True).start(); return rec
