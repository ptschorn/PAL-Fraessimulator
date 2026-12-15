# PAL-Frässimulator

CNC-Fräsprogramme nach PAL im Browser schreiben, prüfen und in 3D simulieren – mit Tutorial, Befehlsübersicht und Befehlsübungen.

Starten: `index.html` im Browser öffnen (keine Installation, kein Server nötig).

## Bereiche

| Bereich | Inhalt |
|---|---|
| Startseite | Auswahl der vier Bereiche; unten rechts ? (Hilfe zur Bedienung) und i (Info) |
| Tutorial | geführter Kurs in 7 Kapiteln: Info-Schritte, Aufgaben und Projekte nach Zeichnung |
| Befehlsübersicht | jeder Befehl mit Erklärung, Adressen, Merksatz und animiertem Beispiel |
| Befehlsübungen | eine Übung je Befehl, automatisch geprüft mit dem PAL-Interpreter |
| Freies Fräsen | Programm, Simulation, Werkzeuge, Rohteil/Nullpunkt, Projekte |

Aus allen Lernbereichen lassen sich Programme in der 3D-Simulation ausführen. Das eigene Programm aus „Freies Fräsen“ wird dabei zwischengespeichert und beim Zurückgehen wiederhergestellt.

Direkt aufrufbar über die Adresse: `index.html#start`, `#tutorial`, `#befehle`, `#uebungen`, `#fraesen`.

## Ordner

```
index.html               Gerüst mit allen Bildschirmen
css/simulator.css        Grundlayout, Bedienfeld, Simulator
css/lernen.css           Befehlsübersicht und Tutorial
css/start.css            Startseite, Softkeys je Bereich
css/design.css           gemeinsame dunkle Designsprache (zuletzt geladen)
js/pal-kern.js           Parser, Interpreter, Rohteilmodell (auch in Node nutzbar), inkl. Konturtaschenzyklus G34–G39
js/beispiele.js          Voreinstellungen, Werkzeugtabelle, Beispielprojekte
js/befehlshilfe.js       Befehlshilfe im Programmeditor
js/oberflaeche.js        Bildschirme, Editor, 3D-Darstellung, Simulation
js/lernen/lektionen.js   Inhalte je Befehl: Erklärung, Beispiel (Befehlsübersicht) und Übung (Befehlsübungen)
js/lernen/tutorial-kurs.js  Inhalte des Tutorials: Kapitel mit Info-Schritten, Aufgaben und Projekten
js/lernen/pruefung.js    Auswertung: Bahnvergleich (Aufgaben) und Werkstückvergleich per Tiefenkarte (Projekte)
js/lernen/gemeinsam.js   Vorschau (Draufsicht/Vorderansicht), Syntaxfarben, Fortschritt
js/lernen/befehle.js     Bildschirm Befehlsübersicht
js/lernen/grafiken.js    technische Grafiken je Befehl (Maße und Adressen)
js/lernen/uebungen.js    Bildschirm Befehlsübungen
js/lernen/tutorial.js    Bildschirm Tutorial (Freischaltung, Zeichnung, Prüfung)
js/start.js              Startseite
tests/test-lektionen.js  prüft alle Lektionen: node tests/test-lektionen.js
tests/test-tutorial.js   prüft den Kurs inkl. Alternativlösungen: node tests/test-tutorial.js
```

Die Skripte sind normale `<script>`-Dateien (keine ES-Module), damit `index.html` auch direkt von der Festplatte läuft.

## Neue Lektion anlegen

In `js/lernen/lektionen.js` einen Eintrag mit `add('Gruppe', { … })` ergänzen: `id`, `k` (Kurzname), `t` (Titel), `d` (Erklärung als HTML), `p` (Adressen), `m` (Merksatz), `ex` (Beispielprogramm) und `task` (`q` Aufgabe, `ctx` Programm davor, `post` Programm danach, `sol` Lösung, optional `need`, `state`, `hint`). Danach `node tests/test-lektionen.js` ausführen.

## Tutorial erweitern

In `js/lernen/tutorial-kurs.js` je Kapitel `{ id, t, steps: [...] }`. Ein Schritt hat `id`, `type` (`info`, `aufgabe`, `projekt`), `t`, `d` (HTML), optional `demo` (Vorführprogramm), `ref` (Lektions-IDs zum Nachschlagen) und `task`.
Projekte bekommen `task.mode: 'cut'` und eine `zeichnung` mit `dims` – je Maß `[x1, y1, x2, y2, Abstand, Text]` in mm (Text `R…` zeichnet einen Radiuspfeil) – und `notes`. Die Zeichnung selbst wird aus der Musterlösung berechnet. Danach `node tests/test-tutorial.js` ausführen.
