"""Impresora de tickets de prueba: contesta el estado ESC/POS y guarda lo recibido."""
import socketserver
class T(socketserver.BaseRequestHandler):
    def handle(s):
        d = b''; s.request.settimeout(8)
        try:
            while x := s.request.recv(65536):
                d += x
                if d in (b'\x10\4\1', b'\x10\4\1\x10\4\2\x10\4\4'): s.request.sendall(b'\x12' * (len(d) // 3))
        except OSError: pass
        if len(d) > 100: open('/tmp/termica.bin', 'wb').write(d)
class S(socketserver.ThreadingTCPServer): allow_reuse_address = True
S(('0.0.0.0', 9100), T).serve_forever()
