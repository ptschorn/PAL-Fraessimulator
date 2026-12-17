# Eigene Tutorials lokal auf dem Mac testen

## Kurzfassung

1. Tutorial im Editor speichern → Datei in den Ordner `tutorials/` legen.
2. In `tutorials/liste.json` den Dateinamen eintragen (siehe unten).
<<<<<<< Updated upstream
3. **`Lokal-starten.command`** (Mac) bzw. **`Lokal-starten.bat`** (Windows) doppelklicken → der Browser öffnet die App.
=======
3. **`Lokal-starten.command`** im Finder doppelklicken → der Browser öffnet die App.
>>>>>>> Stashed changes
4. Startseite → Tutorial. Bei mehreren Tutorials erscheint die Auswahl.

## 1. Server starten

### Variante A – Doppelklick
`Lokal-starten.command` doppelklicken. Es öffnet sich ein Terminalfenster und danach der Browser mit `http://localhost:8000`.

Beim **ersten Mal** blockiert macOS die Datei evtl. („nicht verifizierter Entwickler“):
Rechtsklick auf die Datei → **Öffnen** → **Öffnen** bestätigen. Danach geht Doppelklick.

Falls „keine Berechtigung“ gemeldet wird, einmalig im Terminal:
```
chmod +x ~/Dev/PAL-Fraessimulator/Lokal-starten.command
```

<<<<<<< Updated upstream
### Windows
`Lokal-starten.bat` doppelklicken. Es öffnet sich ein Konsolenfenster und danach der Browser.
Voraussetzung ist Python (python.org oder Microsoft Store). Ohne Python meldet die Datei das.
Fragt die Windows-Firewall nach, genügt „Private Netzwerke“ – oder abbrechen, für `localhost` ist keine Freigabe nötig.

### Variante B – Terminal
```
cd ~/Dev/PAL-Fraessimulator
python3 lokal-server.py 8000 --browser
```
Der Browser öffnet sich selbst. Ist Port 8000 belegt, nimmt der Server den nächsten freien – die Adresse steht im Fenster.
=======
### Variante B – Terminal
```
cd ~/Dev/PAL-Fraessimulator
python3 -m http.server 8000
```
Dann im Browser öffnen: <http://localhost:8000>
>>>>>>> Stashed changes
Editor: <http://localhost:8000/editor.html>

### Beenden
Im Terminalfenster **Ctrl+C** drücken oder das Fenster schließen.

## 2. Tutorial bekannt machen: `tutorials/liste.json`

Lokal kann die App den Ordner nicht selbst durchsuchen (das klappt nur auf github.io).
Deshalb stehen alle Tutorial-Dateien in `tutorials/liste.json`:

```json
["grundkurs.json", "mein-kurs.json"]
```

- **Bequem:** Im Editor auf **„Liste erstellen…“** klicken und den Ordner `tutorials` wählen
  (Chrome/Edge schreiben die Datei direkt; Safari lädt sie herunter → in `tutorials/` verschieben).
- Steht nur **eine** Datei in der Liste, wird sie automatisch genommen, bei mehreren wählen die Schüler.

## 3. Nach Änderungen

- Tutorial im Editor erneut speichern (gleicher Dateiname) → im Browser **neu laden** (Cmd+R).
- Lädt der Browser noch die alte Version: **Cmd+Shift+R** (ohne Zwischenspeicher).
- Der Lernstand wird je Tutorial getrennt gespeichert. Zum Neubeginnen im Tutorial auf „Zurücksetzen“ bzw. ein privates Fenster nutzen.

<<<<<<< Updated upstream
## Gespeicherte Blöcke (Editor)

Blöcke, die im Editor mit ★ gespeichert werden, landen in **`bausteine/bausteine.json`** im Projektordner:

- **Über `Lokal-starten` gestartet:** automatisch – `lokal-server.py` erlaubt dem Editor, genau diese eine Datei zu schreiben (nur auf diesem Rechner erreichbar).
- **`editor.html` per Doppelklick (Chrome/Edge):** einmal oben bei „★ Gespeicherte Blöcke“ → „📁 Projektordner verbinden“ und den Ordner `PAL-Fraessimulator` wählen. Danach automatisch; nach einem Neustart des Browsers fragt er evtl. einmal nach der Erlaubnis.
- **Sonst** (z. B. Safari, Firefox per Doppelklick) liegen sie nur im Browser.

Die Datei kann mit ins Git-Repository – dann hast du die Blöcke auf jedem Rechner.

=======
>>>>>>> Stashed changes
## Gut zu wissen

- `index.html` per **Doppelklick** (ohne Server) zeigt nur den eingebauten Grundkurs – der Browser darf dann keine Dateien aus dem Ordner nachladen.
- Der **Editor** funktioniert auch per Doppelklick; seine Vorschau rechts zeigt das Tutorial genau so, wie es die Schüler sehen.
- Auf **github.io** genügt es, die Datei in `tutorials/` zu pushen; neue Dateien erscheinen nach spätestens ca. 10 Minuten.
