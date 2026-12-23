"""Lokaler Webserver für CNC-Lab (Simulator und Editor).

Wie „python -m http.server“, zusätzlich darf der Editor die gespeicherten Blöcke
in bausteine/bausteine.json, die Befehle in befehle/fraesen.json und befehle/drehen.json
und die Grafiken in befehle/bilder/<bereich>/<kennung>.svg schreiben.
Simulator und Editor lesen die Befehle direkt aus diesen Dateien – deshalb CNC-Lab immer über
diesen Server öffnen, nicht per Doppelklick. Erreichbar nur auf diesem Rechner (127.0.0.1).
Start: python lokal-server.py [PORT]   (wird von Lokal-starten.bat / .command aufgerufen)
"""
import http.server
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
WRITABLE = {'/bausteine/bausteine.json', '/befehle/fraesen.json', '/befehle/drehen.json'}   # nur diese Dateien dürfen geschrieben werden
SVG_PATH = re.compile(r'^/befehle/bilder/(fraesen|drehen)/[A-Za-z0-9_-]+\.svg$')   # Grafiken je Befehl (Editor „Grafiken“)


def check_befehle(d):
    """Grobe Prüfung vor dem Schreiben, damit keine kaputte Befehlsdatei entsteht."""
    if not isinstance(d, dict) or d.get('format') != 'pal-befehle' or not isinstance(d.get('befehle'), list) or not d['befehle']:
        raise ValueError('keine Befehlsdatei (format: pal-befehle)')
    ids = set()
    for b in d['befehle']:
        for f in ('id', 'g', 'k', 't'):
            if not isinstance(b.get(f), str) or not b[f].strip():
                raise ValueError(f'Befehl ohne Feld „{f}“: {b.get("id") or b.get("k")}')
        if b['id'] in ids:
            raise ValueError(f'Kennung doppelt: {b["id"]}')
        ids.add(b['id'])


def check_svg(t):
    """Grafik: ein SVG ohne Skripte (wird in die Seite eingesetzt)."""
    t = t.strip()
    if not t.startswith('<svg') or not t.endswith('</svg>'):
        raise ValueError('keine SVG-Datei')
    if re.search(r'<script|\son[a-z]+\s*=|javascript:', t, re.I):
        raise ValueError('SVG enthält Skripte')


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
        is_svg = bool(SVG_PATH.match(path))
        if path not in WRITABLE and not is_svg:
            self.send_error(403, 'Schreiben nur für bausteine/bausteine.json, befehle/*.json und befehle/bilder/*/*.svg erlaubt')
            return
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        try:
            if is_svg:
                check_svg(data.decode('utf-8'))
            else:
                parsed = json.loads(data.decode('utf-8'))
                if path.startswith('/befehle/'):
                    check_befehle(parsed)
        except ValueError as e:
            self.send_error(400, f'Ungültige Datei: {e}')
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
