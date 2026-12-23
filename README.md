# CNC-Lab

CNC-Fräs- und Drehprogramme nach PAL im Browser schreiben, prüfen und in 2D/3D simulieren – mit Tutorial, Befehlsübersicht und Befehlsübungen.

Starten: `Lokal-starten.bat` (Windows) bzw. `Lokal-starten.command` (Mac) – siehe `Lokal-testen.md`. CNC-Lab braucht einen Webserver (lokaler Server, GitHub Pages, Moodle); per Doppelklick auf `index.html` erscheint eine Fehlermeldung.

## Bereiche

| Bereich | Inhalt |
|---|---|
| Startseite | zwei Reihen: Fräsen (vier Bereiche) und Drehen (zwei Bereiche); Anleitung, Einstellungen, Info |
| Tutorial | geführter Kurs: Info-Seiten aus Blöcken, Aufgaben und Projekte nach Zeichnung; mehrere Tutorials möglich |
| Befehlsübersicht | jeder Befehl mit Erklärung, Adressen, Grafik, Merksatz und animiertem Beispiel |
| Befehlsübungen | automatisch erzeugte Übungen (G1, G2/G3, G41/G42, Zyklen) |
| Freies Fräsen | Programm, Simulation, Werkzeuge, Rohteil/Nullpunkt, Projekte |
| Freies Drehen | `drehen.html` – Programm, Simulation (Halbschnitt 2D und Drehteil 3D, Bauteil herausnehmen, Messen, STL), Werkzeuge mit Wendeplatten nach ISO (CNMG, WNMG, SNMG, TNMG, DNMG, DCMT, VBMT, VNMG, Bohrstangen CCMT/DCMT/TCMT, Einstech- und Gewindeplatten, Bohrer), Rohteil/Nullpunkt, Projekte |
| Befehlsübersicht Drehen | `drehen.html#befehle` – alle Drehbefehle (G0–G4, G9, RN, G40–G42, G45–G47, G50, G53–G57, G59, G70/G71, G90–G92, G94–G97, T/TC, M, G22/G23, G81/G82, G84, G85, G86/G88, G31, G33) mit Beispiel |
| Editor | `editor.html` – Startseite mit drei Bereichen (nur lokal): **Tutorials** erstellen und als Datei speichern, **Aufgaben-Baukasten** (`#baukasten`, Projektaufgaben aus gewählten Bestandteilen mit Aufgabennummer, z. B. `B2-WG0JPC-1721`, direkt ins Tutorial übernehmen) und **Befehle** (`#befehle`) bearbeiten. |

Direkt aufrufbar über die Adresse: `index.html#start`, `#tutorial`, `#befehle`, `#uebungen`, `#fraesen`, `#hilfe`; Drehen: `drehen.html#drehen`, `drehen.html#befehle`.

## Aufbau

Die Skripte sind normale `<script>`-Dateien (keine ES-Module, kein Build-Schritt), damit das Tool über den lokalen Server, auf github.io und als SCORM-Paket gleich läuft. Jede Datei stellt ein globales Modul bereit (`NC`, `PAL`, `LEHR`, `TUT` …); die Reihenfolge der `<script data-src>`-Zeilen in `index.html` ist die Abhängigkeitsreihenfolge. `js/sim/befehle-laden.js` lädt zuerst die Befehle (`befehle/*.json`) und startet dann diese Skripte der Reihe nach.

```
index.html                 Gerüst mit allen Bildschirmen
editor.html                Tutorial-Editor
drehen.html                Drehen: Programm, Simulation, Werkzeuge, Rohteil, Projekte, Befehlsübersicht
css/                       simulator.css (Grundlayout), lernen.css, start.css, editor.css, drehen.css, design.css (zuletzt)

js/nc-basis.js             gemeinsam für beide Interpreter: Sätze zerlegen, M-Funktionen, Unterprogramme und Wiederholungen,
                           Geometrie (Geraden, Bögen, RN, Radiuskorrektur, An-/Abfahren) – auch in Node nutzbar
js/pal-kern.js             Fräsen: Interpreter mit Zyklen, Rohteilmodell (Höhenfeld und 3D-Volumen)
js/dreh/kern.js            Drehen: Interpreter mit Zyklen, Werkzeugformen
js/beispiele.js            Fräsen: Voreinstellungen, Werkzeugtabelle, Beispielprojekte; js/dreh/beispiele.js: Drehen
js/befehlshilfe.js         Fräsen: Befehlshilfe und Tastenbelegung; js/dreh/hilfe.js: Drehen (aus befehle/drehen.json erzeugt)
js/oberflaeche.js          Fräsen: Oberfläche – Zustand, Interpretation, Bildschirme, Hauptschleife
js/dreh/app.js             Drehen: Oberfläche (gleicher Aufbau)

js/sim/                    Oberfläche, gemeinsam für Fräsen und Drehen (Maschinenabhängiges kommt über UI bzw. UI.MACH):
  grund.js                 Zahlenformate, Speichern im Browser, Herunterladen, Voreinstellungen
  rahmen.js                Syntaxfarben, Meldungen mit Filter, Programmliste, Reiter, Dialoge, Einstellungen
  eingabe.js               Programmeditor, Eingabezeile, Tastenfeld, Befehlshilfe, Rückgängig
  skizze.js                kleine Skizzen der Befehlshilfe (ohne Beschriftung) und Zeichenhilfen
  steuerung.js             Simulation abspielen: Start, Pause, Einzelsatz, Zeitleiste, Halt M0, Tempo, Menü „Ansicht“
  werkzeugtabelle.js       Werkzeugtabelle (Liste, Eingabefelder, Farbe, Übernehmen)
  bauteil.js               Bauteil herausnehmen, Messen
  lektion.js               Programme aus Befehlsübersicht, Übungen und Tutorial öffnen und wieder zurück
  dateien.js               Projekte und Programmbibliothek
  befehle-laden.js         lädt Befehle und Grafiken beim Start und startet danach die übrigen Skripte
js/sim/ nur Fräsen:        werkzeuge.js, rohteil.js, volumen.js (3D-Modell in Hintergrund-Threads), ansicht2d.js, ansicht3d.js (WebGPU), ton.js
js/fertigteil.js           Fräsen: exaktes Fertigteil (Manifold) für „Bauteil berechnen“ und STL
js/dreh/ nur Drehen:       werkzeuge.js, rohteil.js, material.js (Werkstoff im Halbschnitt), fraesmodell.js (räumlicher Abtrag angetriebener Werkzeuge; Sätze in G17/G19 rechnet js/pal-kern.js), fertigteil.js (exaktes Bauteil beim Herausnehmen, mit js/fertigteil.js und Manifold), ansicht.js (2D und 3D mit WebGL2), maschine.js (Schrägbett-Drehmaschine mit Revolver, Reitstock, Verkleidung mit Schiebetür und Bedienpult; in 3D ist die Werkzeugebene damit um 45° nach hinten gekippt)
js/hilfe.js, js/start.js   Anleitung, Startseite

js/lernen/befehlsseite.js  Befehlsübersicht, gemeinsam für Fräsen und Drehen: Seite, Suche, Darstellung eines Befehls, Steuerung der Vorschau
js/lernen/befehle.js       Fräsen: Übersicht nach dem Tabellenbuch; js/dreh/befehle-seite.js: Drehen mit Halbschnitt-Vorschau
befehle/fraesen.json       Befehle Fräsen (Befehlsübersicht, Übungen) – einzige Quelle, bearbeiten im Editor unter „Befehle“
befehle/drehen.json        Befehle Drehen (Befehlsübersicht, Befehlshilfe) – ebenso
befehle/bilder/fraesen/    Grafik je Befehl als SVG, Dateiname = Kennung (z. B. g81.svg); ebenso befehle/bilder/drehen/
js/lernen/generator.js     Aufgaben der Befehlsübungen, zeichnung.js: technische Zeichnungen dazu
js/lernen/pruefung.js      Auswertung: Bahnvergleich und Werkstückvergleich (Tiefenkarte)
js/lernen/gemeinsam.js     Vorschau Fräsen (Draufsicht und Schnitt) für Befehle, Übungen und Tutorial
js/lernen/bloecke.js       Seitenblöcke der Tutorials (Text, Merke, Befehl, Programmbeispiel …)
js/lernen/tutorial.js      Bildschirm Tutorial; tutorials.js: Tutorial-Dateien finden und auswählen
js/lernen/tutorial-kurs.js eingebauter Grundkurs – AUTOMATISCH ERZEUGT aus tutorials/grundkurs.json
js/editor.js               Editor: Startseite, Tutorials; befehle-editor.js: Befehle, baukasten-editor.js: Aufgaben-Baukasten,
                           grafik-editor.js: Grafiken der Befehlsübersicht (SVG mit Bausteinen)
js/lernen/baukasten.js     Aufgaben-Baukasten: Aufgabe aus Auswahl + Zufallszahl, Aufgabennummern (Format B2)

tutorials/                 Tutorial-Dateien (*.json) und liste.json
bausteine/bausteine.json   gespeicherte Blöcke des Editors
lokal-server.py            lokaler Server – CNC-Lab immer darüber öffnen; darf nur bausteine/bausteine.json, befehle/*.json und die Grafiken schreiben
tools/                     Hilfsskripte (Python), siehe unten
tests/                     Tests (Node)
```

## Hilfsskripte (Python 3)

| Befehl | Zweck |
|---|---|
| `python tools/grundkurs.py` | `tutorial-kurs.js` aus `tutorials/grundkurs.json` erzeugen – nach jeder Änderung am Grundkurs |
| `python tools/liste.py` | `tutorials/liste.json` aus allen Tutorial-Dateien erzeugen |
| `python tools/version.py [x.y.z]` | Versionsnummer erhöhen bzw. setzen (index.html und drehen.html) |
| `python tools/scorm.py` | SCORM-Paket für Moodle bauen → `SCORM/CNC-Lab-SCORM-<Version>.zip` |

## Tests (Node)

```
node tests/test-lektionen.js   alle Befehle: Beispiele und Übungen (Fräsen), Aufbau von fraesen.json und drehen.json
node tests/test-tutorial.js    Grundkurs: Lösungen, Alternativen, Programmbeispiele, Übereinstimmung mit grundkurs.json
node tests/test-bloecke.js     Blockformat, Umwandlung älterer Tutorial-Dateien
node tests/test-generator.js   automatisch erzeugte Befehlsübungen
node tests/test-fraesteile.js  Fräsen: Werkstück jedes Befehls und Zyklus gegen die Sollform (Simulation und berechnetes Fertigteil)
node tests/test-drehteile.js   Drehen: Werkstück jedes Befehls und Zyklus gegen das Sollprofil
node tests/test-hilfe.js       Befehlshilfe und Tastenfeld: jeder unterstützte Befehl hat Taste, Hilfe und Skizze
node tests/test-grafik.js      Grafik-Editor: jeder Baustein lässt sich zeichnen, verschieben und in der Größe ziehen
node tests/test-drehfraesen.js Drehen: angetriebene Werkzeuge (G17, G19), Umspannen (G30), Pinole, Werkzeugkorrektur – Beispiele nach Tabellenbuch
node tests/test-drehen.js      Drehen: alle Beispiele und Beispielprojekte ohne Fehler, Eilgang im Werkstoff oder Futterkollision
node tests/test-baukasten.js   Aufgaben-Baukasten: Musterlösungen, Nummern, feste Nummern bleiben gleich (--viel: alle Kombinationen)
```

## Grundkurs und Tutorials bearbeiten

Der Grundkurs wird nur in `tutorials/grundkurs.json` gepflegt (im Tutorial-Editor öffnen, speichern), danach `python tools/grundkurs.py` ausführen. Weitere Tutorials einfach als Datei in `tutorials/` legen; auf github.io werden sie automatisch gefunden, sonst `python tools/liste.py`.

## Befehle bearbeiten

CNC-Lab mit `Lokal-starten` öffnen, dann `editor.html` → „Befehle“. Oben links zwischen Fräsen und Drehen umschalten. Dort lässt sich jeder Befehl vollständig bearbeiten (Kurzzeichen, Titel, Adressen, Merksatz, Beispiele; beim Fräsen zusätzlich ausführliche Erklärung für Tutorials und Übung), neu anlegen oder löschen; rechts zeigt die echte Befehlsübersicht den Stand. „Speichern“ schreibt `befehle/fraesen.json` bzw. `befehle/drehen.json` über den lokalen Server – Simulator und Befehlsübersicht lesen diese Dateien direkt, nach dem Neuladen ist alles übernommen. Läuft der Server nicht, zeigt der Editor einen Hinweis und speichert nicht.

Simulator und Editor brauchen einen Webserver (lokaler Server, GitHub Pages, Moodle): Per Doppelklick geöffnet erscheint eine Fehlermeldung, weil der Browser dann keine Dateien nachladen darf.

## Grafiken bearbeiten

`editor.html` → „Grafiken“ (oder im Befehle-Editor „Grafik bearbeiten →“). Links den Befehl wählen, daneben die Bausteine: Werkstück im Schnitt, Platte, Tasche, Bohrung, Schraubstock, Werkzeuge (Schaft-, Radiusfräser, Bohrer, Zentrierbohrer, Senker, Gewindebohrer, Draufsicht), Bahnen (Vorschub, Eilgang, Kontur, Kreisbögen, Hilfs- und Mittellinien, auch Punkt für Punkt zeichnen), Maße, Winkel, Hinweislinien, Adressen, Texte, Punkte, Nullpunkt und Achsenkreuz. Rechts die Einstellungen des gewählten Elements bzw. die Prüfung, welche Adressen des Befehls in der Grafik vorkommen. Auf der Zeichenfläche verschiebt Ziehen das Element; eckige Griffe am Rahmen ändern die Größe (Shift = Seitenverhältnis, auch mehrere Elemente zusammen), runde Griffe einzelne Punkte und Maße, Doppelklick fügt bei Linien Punkte ein oder entfernt sie, Strg/⌘+Klick wählt das verdeckte Element darunter. Eine Grafik kann mehrere Ansichten untereinander haben. Vorhandene Grafiken öffnen sich als einzelne SVG-Elemente und bleiben vollständig bearbeitbar; das Modell der Bausteine wird als `<metadata id="cnclab-grafik">` in der Datei gespeichert. Speichern nur über den lokalen Server.

Die Grafik je Befehl ist eine SVG-Datei `befehle/bilder/<bereich>/<kennung>.svg` (mehrere Ansichten: `<svg class="graf-ansichten">` mit verschachtelten `<svg class="graf">`); Beschriftungen mit `class="gp" data-p="…"` werden beim Überfahren der passenden Adresse hervorgehoben. Ändert man die Kennung, muss die Datei mit umbenannt werden (der Test meldet verwaiste Grafiken). Von Hand geändert: danach `node tests/test-lektionen.js`.
