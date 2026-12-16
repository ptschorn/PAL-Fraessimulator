#!/bin/bash
# PAL-Frässimulator lokal starten (Doppelklick im Finder)
# Startet den lokalen Server (lokal-server.py) und öffnet den Browser.
# Beenden: dieses Terminalfenster schließen oder Ctrl+C drücken.
cd "$(dirname "$0")" || exit 1
python3 lokal-server.py 8000 --browser
