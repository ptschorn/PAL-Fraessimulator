#!/usr/bin/env python3
"""Erzeugt js/lernen/lektionen.js aus befehle/befehle.json.

Die Befehle (Befehlsübersicht und Befehlsübungen) werden nur an einer Stelle gepflegt:
befehle/befehle.json – bearbeiten im Editor unter „Befehle“. lektionen.js ist die eingebaute
Kopie für den Simulator (auch beim Start per Doppelklick, dann darf der Browser keine Dateien
nachladen). Der Editor schreibt beide Dateien selbst, wenn er über Lokal-starten läuft oder
der Projektordner verbunden ist. Von Hand nach einer Änderung an befehle.json:

    python tools/befehle.py
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'befehle', 'befehle.json')
DST = os.path.join(ROOT, 'js', 'lernen', 'lektionen.js')

HEAD = """/* ===== Befehle: Erklärung, Adressen, Beispiele und Übung je Befehl – AUTOMATISCH ERZEUGT, nicht von Hand bearbeiten =====
   Quelle: befehle/befehle.json (bearbeiten im Editor unter „Befehle“), erzeugt mit: python tools/befehle.py
   Aufbau eines Befehls:
     { id, g: Gruppe, k: Kurzzeichen, t: Titel, s: Kurzbeschreibung, d: ausführliche Erklärung (HTML),
       p: [[Adresse, Bedeutung, 'Pflicht' | 'optional' | 'eine davon' | ''], …], m?: Merke,
       ex: Beispielprogramm  oder  exs: [{ t, note, code }, …] (mehrere Beispiele),
       task: { q, ctx, sol, post, hint, need?: [[Muster, Meldung], …], state?: [...] } } */
"""
FOOT = """for (const l of LESSONS) if (l.exs && l.exs.length) l.ex = l.exs[0].code;
if (typeof module !== 'undefined') module.exports = LESSONS;
"""


def check(data):
    if not isinstance(data, dict) or data.get('format') != 'pal-befehle' or not isinstance(data.get('befehle'), list):
        raise ValueError('keine Befehlsdatei (format: pal-befehle)')
    ids = set()
    for b in data['befehle']:
        for f in ('id', 'g', 'k', 't'):
            if not isinstance(b.get(f), str) or not b[f].strip():
                raise ValueError(f'Befehl ohne Feld „{f}“: {b.get("id") or b.get("k")}')
        if b['id'] in ids:
            raise ValueError(f'Kennung doppelt: {b["id"]}')
        ids.add(b['id'])
        if not isinstance(b.get('task'), dict):
            raise ValueError(f'Befehl {b["id"]}: Übung fehlt')


def js_text(data):
    check(data)
    body = json.dumps(data['befehle'], ensure_ascii=False, indent=1)
    return HEAD + 'const LESSONS = ' + body + ';\n' + FOOT


def build(src=SRC, dst=DST, quiet=False):
    with open(src, encoding='utf-8') as f:
        data = json.load(f)
    text = js_text(data)
    tmp = dst + '.tmp'
    with open(tmp, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)
    os.replace(tmp, dst)
    if not quiet:
        print(f'lektionen.js erzeugt: {len(data["befehle"])} Befehle')


if __name__ == '__main__':
    try:
        build()
    except ValueError as e:
        sys.exit(f'FEHLER: {e}')
