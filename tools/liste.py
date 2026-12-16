#!/usr/bin/env python3
"""tutorials/liste.json aus allen Tutorial-Dateien im Ordner tutorials erzeugen.

Nötig für den Betrieb außerhalb von github.io (lokaler Server, Moodle/SCORM):
dort kann der Simulator den Ordner nicht selbst durchsuchen und liest stattdessen die Liste.

    python tools/liste.py
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, 'tutorials')


def main():
    names = []
    for n in sorted(os.listdir(DIR)):
        if not n.endswith('.json') or n == 'liste.json':
            continue
        try:
            with open(os.path.join(DIR, n), encoding='utf-8') as f:
                d = json.load(f)
        except ValueError:
            print(f'  übersprungen (kein gültiges JSON): {n}')
            continue
        if d.get('format') != 'pal-tutorial':
            print(f'  übersprungen (keine Tutorial-Datei): {n}')
            continue
        names.append(n)
    names.sort(key=lambda n: (n != 'grundkurs.json', n))
    with open(os.path.join(DIR, 'liste.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(names, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(f'liste.json: {len(names)} Tutorial(s): ' + ', '.join(names))


if __name__ == '__main__':
    main()
