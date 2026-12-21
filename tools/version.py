#!/usr/bin/env python3
"""Versionsnummer im Dialog „Über“ (index.html und drehen.html) erhöhen oder setzen.

    python tools/version.py          # letzte Stelle +1, z. B. 0.3.21 -> 0.3.22
    python tools/version.py 0.4.0    # Version festlegen
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, 'index.html')
PAT = re.compile(r'(<dt>Version</dt><dd>)(\d+\.\d+\.\d+)(</dd>)')
DREH = os.path.join(ROOT, 'drehen.html')


def current():
    with open(INDEX, encoding='utf-8') as f:
        m = PAT.search(f.read())
    if not m:
        raise SystemExit('Versionsnummer in index.html nicht gefunden')
    return m.group(2)


def main():
    with open(INDEX, encoding='utf-8') as f:
        html = f.read()
    old = current()
    if len(sys.argv) > 1:
        new = sys.argv[1]
        if not re.fullmatch(r'\d+\.\d+\.\d+', new):
            raise SystemExit('Version bitte als Zahl.Zahl.Zahl angeben, z. B. 0.4.0')
    else:
        a, b, c = old.split('.')
        new = f'{a}.{b}.{int(c) + 1}'
    with open(INDEX, 'w', encoding='utf-8', newline='\n') as f:
        f.write(PAT.sub(lambda m: m.group(1) + new + m.group(3), html, count=1))
    if os.path.exists(DREH):
        with open(DREH, encoding='utf-8') as f:
            js = f.read()
        with open(DREH, 'w', encoding='utf-8', newline='\n') as f:
            f.write(PAT.sub(lambda m: m.group(1) + new + m.group(3), js, count=1))
    print(f'Version {old} -> {new}')


if __name__ == '__main__':
    main()
