#!/usr/bin/env python3
"""SCORM-Paket (SCORM 2004) für Moodle bauen.

    python tools/scorm.py

Ergebnis: SCORM/CNC-Lab-SCORM-<Version>.zip
Das Paket ist der normale Simulator plus Moodle-Anbindung (tools/scorm/scorm.js): Programme,
Einrichtung und Lernfortschritt werden pro Person in Moodle gespeichert. Der Editor gehört nicht dazu.
Die normale Version im Projektordner wird nicht verändert.
"""
import os
import re
import sys
import zipfile
from xml.sax.saxutils import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from version import current  # noqa: E402

# was ins Paket gehört
INCLUDE_DIRS = ['css', 'img', 'js', 'tutorials', 'befehle']
EXCLUDE = {'css/editor.css', 'js/editor.js', 'js/baukasten-editor.js', 'js/befehle-editor.js', 'js/grafik-editor.js', 'js/lernen/baukasten.js',
           'befehle/befehle.json', 'js/lernen/lektionen.js', 'js/dreh/befehle.js',
           'js/lernen/grafiken.js', 'js/dreh/grafiken.js'}   # alte Dateien, nicht mehr benutzt
EXTRA = {'js/scorm.js': 'tools/scorm/scorm.js', 'js/lz-string.min.js': 'tools/scorm/lz-string.min.js'}

INLINE = """<script>
  // Anzeige des Speicherorts im Dialog „Über“ (SCORM-Paket)
  (() => {
    const el = document.getElementById('scormInfo'), I = window.PALSCORM; if (!el || !I) return;
    const show = () => { el.textContent = I.mode === 'moodle' ? 'Moodle (pro Person)' + (I.saved ? ' · zuletzt gespeichert ' + I.saved.toLocaleTimeString('de-DE') : '') + (I.error ? ' · ' + I.error : '') : 'Browser (kein Moodle gefunden)' + (I.error ? ' · ' + I.error : ''); };
    window.PALSCORM_onsave = show; show();
  })();
</script>
"""
ANLEITUNG = ('<p>In Moodle werden Programm, Einrichtung und der Fortschritt im Tutorial und in den Übungen '
             '<b>für jede Person in Moodle</b> gespeichert – so geht es auf jedem Gerät dort weiter, wo man aufgehört hat. '
             'Moodle erhält außerdem den Fortschritt im Tutorial und als Punkte die Zahl der Übungsbereiche (0–12), '
             'in denen mindestens eine Aufgabe gelöst wurde. Außerhalb von Moodle bleibt alles nur in diesem Browser.</p>')


def patch(html, name, anleitung=True):
    steps = [
        # Moodle-Anbindung vor allen anderen Skripten laden (direkt nach dem Farbschema-Skript)
        (r'(<script>try \{ const t = localStorage\.getItem\(\'pal-theme\'\).*?</script>\n)',
         lambda m: m.group(1) + '<script src="js/lz-string.min.js"></script>\n<script src="js/scorm.js"></script>\n'),
        # Dialog „Über“: Speicherort anzeigen
        (r'<dt>Daten</dt><dd>.*?</dd>', lambda m: '<dt>Speicherort</dt><dd id="scormInfo">Browser</dd>'),
        (r'</body>', lambda m: INLINE + '</body>'),
    ]
    if anleitung:      # Anleitung (nur index.html): Abschnitt „Wo werden Daten gespeichert?“
        steps.append((r'<p>Programm, Einrichtung, Fortschritt im Tutorial und in den Übungen bleiben <b>nur in diesem Browser</b>.*?</p>',
                      lambda m: ANLEITUNG))
    for pat, rep in steps:
        html, n = re.subn(pat, rep, html, count=1, flags=re.S)
        if n != 1:
            raise SystemExit(f'{name}: Stelle für das SCORM-Paket nicht gefunden ({pat[:40]} …)')
    return html


def files():
    out = {}
    for d in INCLUDE_DIRS:
        for base, _, names in os.walk(os.path.join(ROOT, d)):
            for n in names:
                if n.startswith('.') or n.endswith('.tmp'):
                    continue
                rel = os.path.relpath(os.path.join(base, n), ROOT).replace(os.sep, '/')
                if rel not in EXCLUDE:
                    out[rel] = os.path.join(ROOT, rel)
    for rel, src in EXTRA.items():
        out[rel] = os.path.join(ROOT, src)
    return out


def manifest(version, names):
    fl = '\n'.join(f'      <file href="{escape(n)}"/>' for n in sorted(names))
    return f'''<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="PAL_Fraessimulator_SCORM" version="{version}"
  xmlns="http://www.imsglobal.org/xsd/imscp_v1p1"
  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_v1p3"
  xmlns:adlseq="http://www.adlnet.org/xsd/adlseq_v1p3"
  xmlns:adlnav="http://www.adlnet.org/xsd/adlnav_v1p3"
  xmlns:imsss="http://www.imsglobal.org/xsd/imsss"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsglobal.org/xsd/imscp_v1p1 imscp_v1p1.xsd http://www.adlnet.org/xsd/adlcp_v1p3 adlcp_v1p3.xsd http://www.adlnet.org/xsd/adlseq_v1p3 adlseq_v1p3.xsd http://www.adlnet.org/xsd/adlnav_v1p3 adlnav_v1p3.xsd http://www.imsglobal.org/xsd/imsss imsss_v1p0.xsd">
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>2004 4th Edition</schemaversion>
  </metadata>
  <organizations default="ORG_PAL">
    <organization identifier="ORG_PAL">
      <title>CNC-Lab</title>
      <item identifier="ITEM_PAL" identifierref="RES_PAL">
        <title>CNC-Lab</title>
      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="RES_PAL" type="webcontent" adlcp:scormType="sco" href="index.html">
{fl}
    </resource>
  </resources>
</manifest>
'''


def main():
    version = current()
    seiten = {}
    for name in ('index.html', 'drehen.html'):
        with open(os.path.join(ROOT, name), encoding='utf-8') as f:
            seiten[name] = patch(f.read(), name, anleitung=name == 'index.html')
    fs = files()
    names = list(fs) + list(seiten)
    os.makedirs(os.path.join(ROOT, 'SCORM'), exist_ok=True)
    target = os.path.join(ROOT, 'SCORM', f'CNC-Lab-SCORM-{version}.zip')
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('imsmanifest.xml', manifest(version, names))
        for name, html in seiten.items():
            z.writestr(name, html)
        for rel, src in sorted(fs.items()):
            z.write(src, rel)
    print(f'SCORM-Paket erstellt: SCORM/{os.path.basename(target)} ({len(names)} Dateien, {os.path.getsize(target) // 1024} KB)')


if __name__ == '__main__':
    main()
