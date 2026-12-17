#!/bin/bash
# PAL-Frässimulator lokal starten (Doppelklick im Finder)
<<<<<<< Updated upstream
# Startet den lokalen Server (lokal-server.py) und öffnet den Browser.
# Beenden: dieses Terminalfenster schließen oder Ctrl+C drücken.
cd "$(dirname "$0")" || exit 1
python3 lokal-server.py 8000 --browser
=======
# Startet einen kleinen Webserver im Projektordner und öffnet den Browser.
# Beenden: dieses Terminalfenster schließen oder Ctrl+C drücken.

cd "$(dirname "$0")" || exit 1
PORT=8000
while lsof -i :$PORT >/dev/null 2>&1; do PORT=$((PORT+1)); done

echo "PAL-Frässimulator läuft auf  http://localhost:$PORT"
echo "Tutorial-Editor:             http://localhost:$PORT/editor.html"
echo
echo "Zum Beenden: Ctrl+C drücken oder Fenster schließen."
echo

( sleep 1; open "http://localhost:$PORT" ) &
python3 -m http.server $PORT
>>>>>>> Stashed changes
