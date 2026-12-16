#!/usr/bin/env python3
"""Erzeugt js/lernen/tutorial-kurs.js aus tutorials/grundkurs.json.

Der Grundkurs wird nur noch an einer Stelle gepflegt: tutorials/grundkurs.json (im Tutorial-Editor).
tutorial-kurs.js ist die eingebaute Kopie für den Start per Doppelklick (dann darf der Browser
keine Dateien nachladen). Nach jeder Änderung am Grundkurs ausführen:

    python tools/grundkurs.py
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tutorials', 'grundkurs.json')
DST = os.path.join(ROOT, 'js', 'lernen', 'tutorial-kurs.js')

HEAD = """/* ===== Eingebauter Grundkurs – AUTOMATISCH ERZEUGT, nicht von Hand bearbeiten =====
   Quelle: tutorials/grundkurs.json (bearbeiten im Tutorial-Editor), erzeugt mit: python tools/grundkurs.py
   Wird verwendet, wenn der Simulator keine Tutorial-Dateien nachladen kann (Start per Doppelklick).
   Aufbau eines Schritts: { id, type: 'info' | 'aufgabe' | 'projekt', t, blocks: [...], task?, zeichnung?, ref? }
   Blöcke siehe js/lernen/bloecke.js. */
"""


def build():
    with open(SRC, encoding='utf-8') as f:
        kurs = json.load(f)
    if kurs.get('format') != 'pal-tutorial':
        raise SystemExit('grundkurs.json ist keine Tutorial-Datei (format: pal-tutorial)')
    meta = {k: kurs.get(k, '') for k in ('id', 'titel', 'beschreibung', 'autor')}
    body = json.dumps(kurs['kapitel'], ensure_ascii=False, indent=1)
    js = (HEAD + 'const KURS = ' + body + ';\n'
          + 'const KURS_META = ' + json.dumps(meta, ensure_ascii=False) + ';\n'
          + "if (typeof module !== 'undefined') module.exports = KURS;\n")
    with open(DST, 'w', encoding='utf-8', newline='\n') as f:
        f.write(js)
    n = sum(len(c['steps']) for c in kurs['kapitel'])
    print(f'tutorial-kurs.js erzeugt: {len(kurs["kapitel"])} Kapitel, {n} Schritte')


if __name__ == '__main__':
    build()
