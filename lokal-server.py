"""Lokaler Webserver für den PAL-Frässimulator und den Tutorial-Editor.

Wie „python -m http.server“, zusätzlich darf der Editor die gespeicherten Blöcke
in bausteine/bausteine.json schreiben. Erreichbar nur auf diesem Rechner (127.0.0.1).
Start: python lokal-server.py [PORT]   (wird von Lokal-starten.bat / .command aufgerufen)
"""
import http.server
import json
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
WRITABLE = {'/bausteine/bausteine.json'}   # nur diese Datei darf geschrieben werden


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
            self.send_error(403, 'Schreiben nur für bausteine/bausteine.json erlaubt')
            return
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        try:
            json.loads(data.decode('utf-8'))
        except ValueError:
            self.send_error(400, 'Kein gültiges JSON')
            return
        target = os.path.join(ROOT, *path.strip('/').split('/'))
        os.makedirs(os.path.dirname(target), exist_ok=True)
        tmp = target + '.tmp'
        with open(tmp, 'wb') as f:
            f.write(data)
        os.replace(tmp, target)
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
    print('PAL-Frässimulator läuft:')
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
