"""Lokaler Webserver für CNC-Lab (Simulator und Editor).

Wie „python -m http.server“, zusätzlich darf der Editor die gespeicherten Blöcke
in bausteine/bausteine.json und die Befehle in befehle/befehle.json schreiben
(daraus wird js/lernen/lektionen.js gleich mit erzeugt). Erreichbar nur auf diesem Rechner (127.0.0.1).
Start: python lokal-server.py [PORT]   (wird von Lokal-starten.bat / .command aufgerufen)
"""
import http.server
import json
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
try:
    from befehle import js_text as befehle_js   # tools/befehle.py
except ImportError:
    def befehle_js(_):
        raise ValueError('tools/befehle.py fehlt')
WRITABLE = {'/bausteine/bausteine.json', '/befehle/befehle.json'}   # nur diese Dateien dürfen geschrieben werden


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')   # Änderungen sofort sichtbar
        super().end_headers()

    def do_GET(self):
        if self.path.split('?')[0] == '/__pal/ping':
            body = b'{"pal": true, "schreiben": true}'
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def do_PUT(self):
        path = self.path.split('?')[0]
        if path not in WRITABLE:
            self.send_error(403, 'Schreiben nur für bausteine/bausteine.json und befehle/befehle.json erlaubt')
            return
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        try:
            parsed = json.loads(data.decode('utf-8'))
            js = befehle_js(parsed) if path == '/befehle/befehle.json' else None
        except ValueError as e:
            self.send_error(400, f'Ungültige Datei: {e}')
            return
        target = os.path.join(ROOT, *path.strip('/').split('/'))
        os.makedirs(os.path.dirname(target), exist_ok=True)
        tmp = target + '.tmp'
        with open(tmp, 'wb') as f:
            f.write(data)
        os.replace(tmp, target)
        if js is not None:   # eingebaute Kopie für den Simulator gleich mit erzeugen
            dst = os.path.join(ROOT, 'js', 'lernen', 'lektionen.js')
            with open(dst + '.tmp', 'w', encoding='utf-8', newline='\n') as f:
                f.write(js)
            os.replace(dst + '.tmp', dst)
        self.send_response(204)
        self.end_headers()

    def log_message(self, *a):
        pass


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    open_browser = '--browser' in sys.argv
    port = int(args[0]) if args else 8000
    server = None
    for p in range(port, port + 20):          # belegten Port überspringen
        try:
            server = http.server.ThreadingHTTPServer(('127.0.0.1', p), Handler)
            break
        except OSError:
            continue
    if server is None:
        print(f'FEHLER: Kein freier Port zwischen {port} und {port + 19} gefunden.')
        sys.exit(1)
    url = f'http://localhost:{server.server_address[1]}'
    print('CNC-Lab läuft:')
    print(f'  Simulator:        {url}')
    print(f'  Tutorial-Editor:  {url}/editor.html')
    print()
    print('Dieses Fenster offen lassen. Zum Beenden: Fenster schließen oder Strg+C.')
    if open_browser:
        import threading
        import webbrowser
        threading.Timer(0.5, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
