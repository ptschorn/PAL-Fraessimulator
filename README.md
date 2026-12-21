# CNC-Lab

CNC-Fräsprogramme nach PAL im Browser schreiben, prüfen und in 3D simulieren – mit Tutorial, Befehlsübersicht und Befehlsübungen.

Starten: `index.html` im Browser öffnen (keine Installation, kein Server nötig).
Mit allen Funktionen (mehrere Tutorials, Tutorial-Editor mit gespeicherten Blöcken): `Lokal-starten.bat` (Windows) bzw. `Lokal-starten.command` (Mac) – siehe `Lokal-testen.md`.

## Bereiche

| Bereich | Inhalt |
|---|---|
| Startseite | Auswahl der vier Bereiche, Anleitung, Einstellungen, Info |
| Tutorial | geführter Kurs: Info-Seiten aus Blöcken, Aufgaben und Projekte nach Zeichnung; mehrere Tutorials möglich |
| Befehlsübersicht | jeder Befehl mit Erklärung, Adressen, Grafik, Merksatz und animiertem Beispiel |
| Befehlsübungen | automatisch erzeugte Übungen (G1, G2/G3, G41/G42, Zyklen) |
| Freies Fräsen | Programm, Simulation, Werkzeuge, Rohteil/Nullpunkt, Projekte |
| Editor | `editor.html` – Startseite mit drei Bereichen (nur lokal): **Tutorials** erstellen und als Datei speichern, **Aufgaben-Baukasten** (`#baukasten`, Projektaufgaben aus gewählten Bestandteilen mit Aufgabennummer, z. B. `B2-WG0JPC-1721`, direkt ins Tutorial übernehmen) und **Befehle** (`#befehle`) bearbeiten. |

Direkt aufrufbar über die Adresse: `index.html#start`, `#tutorial`, `#befehle`, `#uebungen`, `#fraesen`, `#hilfe`.

## Aufbau

Die Skripte sind normale `<script>`-Dateien (keine ES-Module, kein Build-Schritt), damit das Tool per Doppelklick, auf github.io und als SCORM-Paket gleich läuft. Jede Datei stellt ein globales Modul bereit (`PAL`, `LERN`, `TUT`, `BLOCKS` …); die Reihenfolge der `<script>`-Zeilen in `index.html` ist die Abhängigkeitsreihenfolge.

```
index.html                 Gerüst mit allen Bildschirmen
editor.html                Tutorial-Editor
css/                       simulator.css (Grundlayout), lernen.css, start.css, editor.css, design.css (zuletzt)

js/pal-kern.js             Parser, Interpreter, Rohteilmodell (auch in Node nutzbar)
js/beispiele.js            Voreinstellungen, Werkzeugtabelle, Beispielprojekte
js/befehlshilfe.js         Befehlshilfe im Programmeditor
js/oberflaeche.js          Simulator-Oberfläche: Zustand, Interpretation, Bildschirme, Hauptschleife
js/sim/                    Teile der Simulator-Oberfläche (bekommen gemeinsame Werte über UI):
  eingabe.js               Programmeditor, Tastenfeld, Befehlshilfe
  werkzeuge.js             Werkzeugtabelle
  rohteil.js               Rohteil und Nullpunkte
  dateien.js               Projekte und Programmbibliothek
  ansicht2d.js             2D-Simulation (Draufsicht, Vorderansicht)
  ansicht3d.js             3D-Darstellung (WebGPU), Umschalten 3D/2D
  ton.js                   Geräusche
js/hilfe.js, js/start.js   Anleitung, Startseite

befehle/befehle.json       Inhalte je Befehl (Befehlsübersicht) – Quelle, bearbeiten im Editor unter „Befehle“
js/lernen/lektionen.js     daraus erzeugte Kopie für den Simulator (python tools/befehle.py)
js/lernen/grafiken.js      technische Grafiken je Befehl
js/lernen/generator.js     Aufgaben der Befehlsübungen, zeichnung.js: technische Zeichnungen dazu
js/lernen/pruefung.js      Auswertung: Bahnvergleich und Werkstückvergleich (Tiefenkarte)
js/lernen/gemeinsam.js     Vorschau, Syntaxfarben, Darstellung eines Befehls, Fortschritt
js/lernen/bloecke.js       Seitenblöcke der Tutorials (Text, Merke, Befehl, Programmbeispiel …)
js/lernen/tutorial.js      Bildschirm Tutorial; tutorials.js: Tutorial-Dateien finden und auswählen
js/lernen/tutorial-kurs.js eingebauter Grundkurs – AUTOMATISCH ERZEUGT aus tutorials/grundkurs.json
js/editor.js               Editor: Startseite, Tutorials; befehle-editor.js: Befehle, baukasten-editor.js: Aufgaben-Baukasten
js/lernen/baukasten.js     Aufgaben-Baukasten: Aufgabe aus Auswahl + Zufallszahl, Aufgabennummern (Format B2)

tutorials/                 Tutorial-Dateien (*.json) und liste.json
bausteine/bausteine.json   gespeicherte Blöcke des Editors
lokal-server.py            lokaler Server (darf nur bausteine/bausteine.json schreiben)
tools/                     Hilfsskripte (Python), siehe unten
tests/                     Tests (Node)
```

## Hilfsskripte (Python 3)

| Befehl | Zweck |
|---|---|
| `python tools/grundkurs.py` | `tutorial-kurs.js` aus `tutorials/grundkurs.json` erzeugen – nach jeder Änderung am Grundkurs |
| `python tools/liste.py` | `tutorials/liste.json` aus allen Tutorial-Dateien erzeugen |
| `python tools/befehle.py` | `js/lernen/lektionen.js` aus `befehle/befehle.json` erzeugen (macht der Editor beim Speichern selbst) |
| `python tools/version.py [x.y.z]` | Versionsnummer erhöhen bzw. setzen |
| `python tools/scorm.py` | SCORM-Paket für Moodle bauen → `SCORM/CNC-Lab-SCORM-<Version>.zip` |

## Tests (Node)

```
node tests/test-lektionen.js   alle Befehle: Beispiele, Übungen, Übereinstimmung mit befehle.json
node tests/test-tutorial.js    Grundkurs: Lösungen, Alternativen, Programmbeispiele, Übereinstimmung mit grundkurs.json
node tests/test-bloecke.js     Blockformat, Umwandlung älterer Tutorial-Dateien
node tests/test-generator.js   automatisch erzeugte Befehlsübungen
node tests/test-baukasten.js   Aufgaben-Baukasten: Musterlösungen, Nummern, feste Nummern bleiben gleich (--viel: alle Kombinationen)
```

## Grundkurs und Tutorials bearbeiten

Der Grundkurs wird nur in `tutorials/grundkurs.json` gepflegt (im Tutorial-Editor öffnen, speichern), danach `python tools/grundkurs.py` ausführen. Weitere Tutorials einfach als Datei in `tutorials/` legen; auf github.io werden sie automatisch gefunden, sonst `python tools/liste.py`.

## Befehle bearbeiten

`editor.html` → „Befehle“. Dort lässt sich jeder Befehl vollständig bearbeiten (Kurzzeichen, Titel, Adressen, Merksatz, Beispiele, ausführliche Erklärung für Tutorials, Übung), neu anlegen oder löschen; rechts zeigt die echte Befehlsübersicht den Stand. „Speichern“ schreibt `befehle/befehle.json` und erzeugt `js/lernen/lektionen.js` – direkt über `Lokal-starten` bzw. in den verbundenen Projektordner, sonst als Download. Von Hand geändert: `python tools/befehle.py`, danach `node tests/test-lektionen.js`. Die Skizzen je Befehl liegen in `js/lernen/grafiken.js` (über die Kennung `id`).
