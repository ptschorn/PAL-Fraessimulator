/* ===== Eingebauter Grundkurs – AUTOMATISCH ERZEUGT, nicht von Hand bearbeiten =====
   Quelle: tutorials/grundkurs.json (bearbeiten im Tutorial-Editor), erzeugt mit: python tools/grundkurs.py
   Wird verwendet, wenn der Simulator keine Tutorial-Dateien nachladen kann (Start per Doppelklick).
   Aufbau eines Schritts: { id, type: 'info' | 'aufgabe' | 'projekt', t, blocks: [...], task?, zeichnung?, ref? }
   Blöcke siehe js/lernen/bloecke.js. */
const KURS = [
 {
  "id": "k1",
  "t": "Erste Schritte",
  "steps": [
   {
    "id": "k0",
    "type": "info",
    "t": "So funktioniert das Tutorial",
    "blocks": [
     {
      "type": "text",
      "html": "<p>In diesem Tutorial lernst du, <b>CNC-Fräsprogramme nach PAL</b> zu schreiben – vom ersten Satz bis zum kompletten Programm nach technischer Zeichnung. Jeder Befehl wird erklärt, du probierst ihn sofort selbst aus und siehst in der Simulation, was die Maschine daraus macht.</p>\n<p>Der Kurs hat <b>7 Kapitel</b>, die aufeinander aufbauen: Programmaufbau und Koordinaten, gerade Nuten mit G1, Absolut- und Kettenmaß, Kreisbögen, Konturen mit Fräserradiuskorrektur, Taschen mit Zyklen und zum Schluss Bohrzyklen mit einem Abschlussprojekt.</p>"
     },
     {
      "type": "ueberschrift",
      "text": "Drei Arten von Schritten",
      "stil": "titel"
     },
     {
      "type": "tabelle",
      "rows": [
       [
        "Info",
        "Erklärt einen Befehl oder ein Thema, oft mit Programmbeispiel in der Vorschau. Mit „Verstanden – weiter“ geht es zum nächsten Schritt."
       ],
       [
        "Aufgabe",
        "Du ergänzt einen oder wenige Sätze in einem vorgegebenen Programm. Geprüft wird, ob das Werkzeug genau den richtigen Weg fährt."
       ],
       [
        "Projekt",
        "Du schreibst ein ganzes Programm nach Zeichnung. Geprüft wird das fertige Werkstück – welchen Weg du wählst, ist dir überlassen."
       ]
      ]
     },
     {
      "type": "ueberschrift",
      "text": "So arbeitest du",
      "stil": "titel"
     },
     {
      "type": "text",
      "html": "<ul>\n<li><b>Links</b> stehen alle Schritte. Ein Haken ✓ zeigt, was du schon erledigt hast. Die Schritte werden nacheinander freigeschaltet.</li>\n<li><b>In der Mitte</b> steht die Erklärung bzw. die Aufgabe. Bei Aufgaben schreibst du deine Sätze in das Eingabefeld und drückst <b>„Prüfen“</b>. Kommst du nicht weiter, hilft <b>„Tipp“</b> – und notfalls <b>„Lösung zeigen“</b>.</li>\n<li><b>Rechts</b> siehst du die Vorschau: Draufsicht und Schnitt. Bei Aufgaben ist das Ziel gestrichelt eingezeichnet, bei Projekten das fertige Werkstück. Mit „Abspielen“ läuft dein Programm ab.</li>\n<li><b>„In 3D testen“</b> bzw. <b>„Im Simulator öffnen“</b> öffnet das Programm in der großen 3D-Simulation. Mit dem grünen Knopf unten kommst du zurück.</li>\n<li><b>„Nachschlagen“</b> öffnet die Befehlsübersicht mit allen Adressen und Beispielen. Deine Eingabe bleibt dabei erhalten.</li>\n<li>Unten wechselst du mit <b>◀ Schritt</b> und <b>Schritt ▶</b>; <b>„Offener Schritt“</b> springt zum ersten noch nicht erledigten Schritt.</li>\n</ul>"
     },
     {
      "type": "text",
      "html": "<p>In allen Aufgaben ist das <b>Rohteil 100 × 80 × 20 mm</b> groß, der <b>Werkstücknullpunkt</b> liegt links vorne auf der Oberseite. Als Werkzeuge stehen unter anderem <b>T1</b> (Schaftfräser Ø10) und <b>T2</b> (Spiralbohrer Ø8) bereit.</p>\n<p>Dein Fortschritt und deine Eingaben werden automatisch gespeichert. Wenn du später weitermachst, geht es dort weiter, wo du aufgehört hast.</p>"
     },
     {
      "type": "merke",
      "text": "Fehler gehören dazu: Die Prüfung sagt dir, was nicht stimmt, und die Simulation zeigt, was dein Programm wirklich macht. Ändern, erneut prüfen – so lernst du am meisten."
     }
    ]
   },
   {
    "id": "k1a",
    "type": "info",
    "t": "Was ist ein CNC-Programm?",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Eine CNC-Fräsmaschine (CNC = <i>Computerized Numerical Control</i>) bewegt Werkzeug und Werkstück nicht von Hand, sondern nach einem <b>Programm</b>. Die Steuerung liest dieses Programm <b>Satz für Satz</b> von oben nach unten und führt jeden Satz aus, bevor sie den nächsten liest.</p>\n<p>Ein Satz enthält alles, was für einen Arbeitsschritt nötig ist: wohin gefahren wird, wie schnell, mit welchem Werkzeug, ob die Spindel dreht. Er besteht aus <b>Wörtern</b> – jeweils ein Adressbuchstabe und eine Zahl: <code>G0</code> heißt „im Eilgang fahren“, <code>X20</code> ist die Zielkoordinate in X, <code>F300</code> der Vorschub.</p>\n<p>Die Buchstaben haben feste Bedeutungen: <b>G</b> steht für Wegbedingungen (wie gefahren wird), <b>M</b> für Zusatzfunktionen (Spindel, Kühlmittel, Programmende), <b>X Y Z</b> für Koordinaten, <b>S</b> für die Drehzahl, <b>F</b> für den Vorschub, <b>T</b> für das Werkzeug.</p>\n<p>In der Ausbildung und in den IHK-Prüfungen wird nach dem <b>PAL-Programmiersystem</b> programmiert. Es legt fest, welche Befehle es gibt und wie sie geschrieben werden – unabhängig vom Steuerungshersteller. Genau dieses System lernst du hier.</p>\n<p>Rechts siehst du ein kleines Programm, das eine Nut fräst. Spiel es ab und beobachte, welcher Satz gerade läuft.</p>"
     },
     {
      "type": "erklaerung",
      "id": "aufbau",
      "titel": "%  N  M30 – Aufbau eines PAL-Programms",
      "html": "<p>Ein CNC-Programm besteht aus <b>Sätzen</b> – ein Satz pro Zeile. Jeder Satz enthält <b>Wörter</b>: ein Adressbuchstabe und eine Zahl, z. B. <code>G1</code>, <code>X20</code>, <code>F300</code>.</p>\n<p>Die erste Zeile ist der <b>Programmkopf</b> mit <code>%</code> und Programmnummer, dahinter ein Kommentar in Klammern. Am Ende steht <code>M30</code>. Satznummern <code>N10</code>, <code>N20</code> … sind freiwillig, werden aber für Sprünge mit G23 gebraucht.</p>\n<p>Die meisten Befehle sind <b>modal (selbsthaltend)</b>: <code>G1</code> oder <code>F300</code> gelten so lange, bis sie überschrieben werden. Deshalb muss man <code>G1</code> nicht in jeden Satz schreiben.</p>\n<p>Koordinaten beziehen sich auf den <b>Werkstücknullpunkt W</b>. In allen Übungen liegt er links vorne auf der Oberseite des Rohteils 100 × 80 × 20 mm: X nach rechts, Y nach hinten, Z nach oben – im Material ist Z also negativ.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Der Befehl im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "aufbau"
     },
     {
      "type": "programm",
      "titel": "Programmbeispiel",
      "code": "%1 (ERSTES PROGRAMM)\nG17 G54 G90 G94 (GRUNDEINSTELLUNGEN)\nT1 M6 (WERKZEUG 1 EINWECHSELN)\nS3000 F300 M3 (SPINDEL AN)\nG0 X20 Y40 Z2 (UEBER DEN START)\nG1 Z-2 F150 (EINTAUCHEN)\nG1 X80 F300 (NUT FRAESEN)\nG0 Z50 (HOCHFAHREN)\nM30 (PROGRAMMENDE)",
      "zeigen": false,
      "auto": true
     }
    ]
   },
   {
    "id": "k1b",
    "type": "info",
    "t": "Koordinaten und Werkstücknullpunkt",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Die Maschine hat drei Achsen, die senkrecht aufeinander stehen: <b>X</b> (links–rechts), <b>Y</b> (vorne–hinten) und <b>Z</b> (unten–oben). Die Richtungen kann man sich mit der <b>rechten Hand</b> merken: Daumen = X, Zeigefinger = Y, Mittelfinger = Z.</p>\n<p>Jede Maschine hat einen festen <b>Maschinennullpunkt M</b>. Für das Programmieren ist er unpraktisch – die Maße auf der Zeichnung beziehen sich auf das Werkstück. Deshalb wird beim Einrichten ein <b>Werkstücknullpunkt W</b> festgelegt und in die Nullpunkttabelle eingetragen. Mit <code>G54</code> wird er im Programm aktiviert; ab dann beziehen sich alle Koordinaten auf W.</p>\n<p>In diesem Tutorial liegt W immer <b>links vorne oben</b> auf dem Rohteil (100 × 80 × 20 mm). Die Oberseite liegt also bei <b>Z0</b>. <b>Im Material ist Z negativ</b> – Z-2 heißt „2 mm tief“. Über dem Werkstück ist Z positiv.</p>\n<p>Das Programmbeispiel fährt über dem Rohteil die vier Ecken ab. In der Draufsicht siehst du X und Y, unten in der Ansicht von vorn die Höhe Z.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g54",
      "titel": "G54…G57 – G57 – einstellbare Nullpunkte",
      "html": "<p>Mit <code>G54</code> bis <code>G57</code> wird ein <b>Werkstücknullpunkt</b> aus der Nullpunkttabelle aktiviert. Die Werte (Lage im Maschinenkoordinatensystem) werden beim Einrichten ermittelt und eingetragen – im Simulator unter „Rohteil / Nullpunkt“.</p>\n<p>So lassen sich mehrere Werkstücke oder Spannstellen mit demselben Programmteil bearbeiten. Die Nullpunkte sind modal.</p>\n<p>In den Übungen liegt <b>G54</b> links vorne oben am Rohteil, <b>G55</b> 50 mm weiter rechts und 40 mm weiter hinten.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Der Befehl im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g54"
     },
     {
      "type": "programm",
      "titel": "Programmbeispiel",
      "code": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X0 Y0 Z10 (LINKS VORNE)\nG0 X100 (RECHTS VORNE)\nG0 Y80 (RECHTS HINTEN)\nG0 X0 (LINKS HINTEN)\nG0 Y0 Z2 (ZURUECK, TIEFER)\nG0 Z50\nM30",
      "zeigen": false,
      "auto": true
     }
    ]
   },
   {
    "id": "k1k",
    "type": "info",
    "t": "Der Programmkopf",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Jedes Programm beginnt mit dem <b>Programmkopf</b>: <code>%</code>, einer Programmnummer und einem Kommentar mit dem Namen des Teils. Danach folgt ein Satz mit den <b>Grundeinstellungen</b>, die für das ganze Programm gelten:</p>\n<table class=\"lpar\"><tr><td>G17</td><td>Bearbeitungsebene XY – Kreise und Konturen liegen in der Draufsicht</td></tr>\n<tr><td>G54</td><td>Werkstücknullpunkt aktivieren</td></tr>\n<tr><td>G90</td><td>Absolutmaß – alle Koordinaten beziehen sich auf W (mehr in Kapitel 3)</td></tr>\n<tr><td>G94</td><td>Vorschub F in mm pro Minute</td></tr></table>\n<p>Diese Befehle sind <b>modal</b>: Sie bleiben wirksam, bis ein anderer Befehl derselben Gruppe kommt. Man schreibt sie deshalb nur einmal an den Anfang. In den folgenden Aufgaben ist der Programmkopf vorgegeben.</p>"
     },
     {
      "type": "erklaerung",
      "id": "ebenen",
      "titel": "G17 G18 G19 – Bearbeitungsebene",
      "html": "<p>Die Ebene legt fest, in welchen zwei Achsen Kreise, Radiuskorrektur und Polarkoordinaten wirken.</p>\n<p><code>G17</code>: XY-Ebene (Standard, Draufsicht). <code>G18</code>: ZX-Ebene – Kreismittelpunkt mit <code>K</code> (Z) und <code>I</code> (X). <code>G19</code>: YZ-Ebene – Mittelpunkt mit <code>J</code> und <code>K</code>.</p>\n<p>Radiuskorrektur, RN und Polarkoordinaten funktionieren nur in G17. Nach einer Bearbeitung in G18/G19 deshalb wieder <code>G17</code> wählen.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Der Befehl im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "ebenen"
     }
    ]
   },
   {
    "id": "k1w",
    "type": "info",
    "t": "Werkzeug und Spindel",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Bevor gefräst werden kann, braucht die Spindel ein <b>Werkzeug</b>. Alle Werkzeuge stehen in der <b>Werkzeugtabelle</b> der Maschine – mit Nummer, Art, Durchmesser und Schneidenlänge. Im Programm wird nur die Nummer genannt. In diesem Tutorial ist <b>T1</b> ein Schaftfräser mit 10 mm Durchmesser, <b>T2</b> ein Spiralbohrer mit 8 mm.</p>\n<p>Danach muss die <b>Spindel</b> eingeschaltet werden. Dazu gehören die <b>Drehzahl S</b> und die Drehrichtung. Die Drehzahl hängt vom Werkzeugdurchmesser d und der Schnittgeschwindigkeit v<sub>c</sub> ab, die der Werkstoff verträgt:</p>\n<p class=\"kform\">n = v<sub>c</sub> · 1000 / (π · d)&nbsp;&nbsp;– z. B. v<sub>c</sub> = 94 m/min, d = 10 mm → n ≈ 3000 1/min</p>\n<p>Fräsen mit stehender Spindel zerstört das Werkzeug – der Simulator meldet das als Kollision.</p>"
     },
     {
      "type": "erklaerung",
      "id": "tm6",
      "titel": "T M6 – Werkzeugwechsel",
      "html": "<p>Mit <code>T</code> wird das Werkzeug aus der <b>Werkzeugtabelle</b> gewählt, mit <code>M6</code> wird es <b>eingewechselt</b>. Die Spindel fährt dazu im Eilgang senkrecht nach oben auf die Höhe des Werkzeugwechselpunkts, X und Y bleiben stehen. Den ganzen Werkzeugwechselpunkt fährt nur <code>G14</code> an. Nach PAL 2020 steht der Werkzeugwechsel in einem eigenen Satz <code>T… M6</code>, die Schnittdaten folgen im nächsten Satz (z. B. <code>S2000 F150 M3</code>). <code>T</code> ohne M6 wählt das Werkzeug nur vor.</p>\n<p><code>T0 M6</code> legt das Werkzeug ab. Mit <code>TC</code> wird gewählt, aus welchem <b>Korrekturspeicher</b> Länge und Radius des Werkzeugs genommen werden (Standard TC1). Mit <code>TR</code> und <code>TL</code> können Korrekturwerte für Radius und Länge angegeben werden.</p>\n<p>Werkzeuge in den Übungen: T1 Schaftfräser Ø10, T2 Bohrer Ø8, T3 Radiusfräser Ø6, T4 Fasenfräser, T5 Planfräser Ø40, T7 NC-Anbohrer, T8 Gewindebohrer M8, T10 Gewindefräser.</p>"
     },
     {
      "type": "erklaerung",
      "id": "m345",
      "titel": "M3 M4 M5 – Spindel",
      "html": "<p><code>M3</code> schaltet die Spindel im <b>Uhrzeigersinn</b> (rechts) ein, <code>M4</code> <b>gegen den Uhrzeigersinn</b> (links), <code>M5</code> hält sie an. Die Drehzahl S steht meist im selben Satz.</p>\n<p>Die üblichen rechtsschneidenden Fräser und Bohrer brauchen M3. Fräsen mit stehender Spindel meldet der Simulator als Kollision.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Die Befehle im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "tm6"
     },
     {
      "type": "befehl",
      "id": "m345"
     }
    ]
   },
   {
    "id": "k1c",
    "type": "aufgabe",
    "t": "Werkzeug einwechseln",
    "ref": [
     "tm6"
    ],
    "task": {
     "q": "Wechsle das Werkzeug 1 ein.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\n",
     "post": "S3000 F300 M3\nG0 X50 Y40 Z5\nM30",
     "sol": "T1 M6",
     "state": [
      "tool"
     ],
     "hint": "T1 und M6 in einem Satz."
    },
    "blocks": [
     {
      "type": "text",
      "html": "<p>Mit <code>T</code> und der Nummer wird das Werkzeug gewählt, <code>M6</code> wechselt es ein.</p>"
     }
    ]
   },
   {
    "id": "k1d",
    "type": "aufgabe",
    "t": "Spindel einschalten",
    "ref": [
     "m345"
    ],
    "task": {
     "q": "Schalte die Spindel mit 3000 1/min ein.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6\nF300",
     "post": "G0 X50 Y40 Z5\nM30",
     "sol": "S3000 M3",
     "state": [
      "spindle",
      "n"
     ],
     "hint": "S3000 und M3."
    },
    "blocks": [
     {
      "type": "text",
      "html": "<p><code>M3</code> schaltet die Spindel im Uhrzeigersinn ein, die Drehzahl steht unter <code>S</code>.</p>"
     }
    ]
   },
   {
    "id": "k1g",
    "type": "info",
    "t": "Positionieren im Eilgang",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Zwischen den Bearbeitungen muss das Werkzeug an die nächste Stelle gebracht werden. Das geschieht im <b>Eilgang</b> <code>G0</code> – mit der höchsten Geschwindigkeit der Maschine, ohne zu zerspanen.</p>\n<p>Weil der Eilgang so schnell ist, darf er <b>nur außerhalb des Materials</b> verwendet werden. Üblich ist: erst über die Startposition fahren und dabei knapp über dem Werkstück bleiben – dem <b>Sicherheitsabstand</b>, meist 2 mm (Z2). Erst von dort geht es mit Vorschub ins Material.</p>\n<p>Beim Wegfahren gilt die umgekehrte Reihenfolge: erst in Z nach oben, dann in X/Y – sonst streift das Werkzeug womöglich Spannmittel oder Werkstück.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g0",
      "titel": "G0 – Eilgang",
      "html": "<p><code>G0</code> verfährt mit der <b>höchsten Geschwindigkeit</b> der Maschine (Eilgang). Ein Vorschub F wird dabei nicht verwendet.</p>\n<p>Eilgang ist zum <b>Positionieren</b> da: zum Werkzeugwechsel, über den nächsten Bearbeitungspunkt, nach oben aus dem Material. Im Material darf nie im Eilgang gefahren werden – der Simulator meldet dann eine Kollision.</p>\n<p>Mit <code>X Y Z</code> wird der Zielpunkt angegeben. Fehlt eine Achse, bleibt sie stehen. In der Vorschau ist der Eilgang <b>rot gestrichelt</b>.</p>\n<p>Nach PAL 2020 gibt es bei G0 <b>keine Positionierlogik</b> mehr: Mit X, Y und Z in einem Satz fahren alle Achsen gleichzeitig auf einer Geraden. Deshalb in zwei Sätzen programmieren – beim Anfahren erst X/Y, dann Z, beim Wegfahren erst Z, dann X/Y.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Der Befehl im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g0"
     },
     {
      "type": "programm",
      "titel": "Programmbeispiel",
      "code": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z50 (UEBER DEN START, HOCH)\nG0 Z2 (AUF SICHERHEITSABSTAND)\nG0 Z50 (WIEDER HOCH)\nG0 X80 Y60 (ZUM NAECHSTEN PUNKT)\nG0 Z2\nG0 Z50\nM30",
      "zeigen": false,
      "auto": true
     }
    ]
   },
   {
    "id": "k1e",
    "type": "aufgabe",
    "t": "Im Eilgang positionieren",
    "ref": [
     "g0"
    ],
    "task": {
     "q": "Fahre im Eilgang über den Punkt X20 Y20, 2 mm über das Werkstück.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
     "post": "G0 Z50\nM30",
     "sol": "G0 X20 Y20 Z2",
     "hint": "G0, dann X, Y und Z2."
    },
    "blocks": []
   }
  ]
 },
 {
  "id": "k2",
  "t": "Gerade Nuten fräsen",
  "steps": [
   {
    "id": "k2a",
    "type": "info",
    "t": "Fräsen mit G1 und Vorschub F",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Zerspant wird mit <code>G1</code>: Das Werkzeug fährt auf einer <b>Geraden</b> zum Zielpunkt, und zwar mit dem programmierten <b>Vorschub F</b>. Die Steuerung sorgt dafür, dass alle beteiligten Achsen gleichzeitig ankommen – auch schräge Geraden sind also möglich.</p>\n<p>Der Vorschub hängt davon ab, wie viel jede Schneide pro Umdrehung abnehmen darf (Zahnvorschub f<sub>z</sub>), von der Zähnezahl z und der Drehzahl n:</p>\n<p class=\"kform\">v<sub>f</sub> = n · z · f<sub>z</sub>&nbsp;&nbsp;– z. B. 3000 · 3 · 0,033 mm ≈ 300 mm/min</p>\n<p>Eine Nut entsteht immer in derselben Reihenfolge:</p>\n<p>1. Im Eilgang über den Startpunkt auf Z2.<br>2. Mit <b>kleinerem Vorschub eintauchen</b>, z. B. <code>G1 Z-2 F150</code> – ein Schaftfräser schneidet nach unten schlechter als seitlich.<br>3. Mit dem Arbeitsvorschub die Nut fräsen.<br>4. Im Eilgang nach oben.</p>\n<p><code>G1</code> und <code>F</code> sind modal: Ein Satz kann deshalb auch nur <code>X80</code> lauten – er wird dann mit G1 und dem letzten Vorschub ausgeführt. Die Nut wird so breit wie der Fräser, das Werkzeug fährt auf ihrer Mittellinie.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g1",
      "titel": "G1 – Gerade mit Vorschub",
      "html": "<p><code>G1</code> fährt auf einer <b>Geraden</b> mit dem programmierten <b>Vorschub F</b> zum Zielpunkt. Damit wird zerspant: Eintauchen in Z, Nuten, Konturen.</p>\n<p>Der Vorschub steht im selben oder einem früheren Satz, z. B. <code>F300</code> = 300 mm/min (bei G94). Er ist modal und gilt, bis ein neuer Wert kommt.</p>\n<p>G1 ist der <b>Einschaltzustand</b>: Steht beim Programmstart noch keine Wegbedingung, gilt G1 (mit F0 – also erst einen Vorschub programmieren).</p>\n<p>In der Vorschau sind G1-Bahnen <b>grün</b>; das zerspante Material wird dunkler dargestellt.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g9495",
      "titel": "F G94 G95 – Vorschub",
      "html": "<p>Der Vorschub steht unter <code>F</code>. Die Einheit wird mit einer Wegbedingung festgelegt:</p>\n<p><code>G94</code> (Standard beim Fräsen): F in <b>mm/min</b>. <code>G95</code>: F in <b>mm je Umdrehung</b> – die Steuerung rechnet dann mit der Drehzahl, z. B. F0,1 bei 2000 1/min = 200 mm/min. G95 ist beim Bohren üblich.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Die Befehle im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g1"
     },
     {
      "type": "befehl",
      "id": "g9495"
     },
     {
      "type": "programm",
      "titel": "Programmbeispiel",
      "code": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2\nG1 Z-2 F150 (EINTAUCHEN)\nG1 X80 F300\nY60 (G1 GILT WEITER)\nX20\nG0 Z50\nM30",
      "zeigen": false,
      "auto": true
     }
    ]
   },
   {
    "id": "k2b",
    "type": "aufgabe",
    "t": "Eintauchen",
    "ref": [
     "g1"
    ],
    "task": {
     "q": "Tauche mit G1 auf 2 mm Tiefe ein, Vorschub 150 mm/min.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2",
     "post": "G1 X80 F300\nG0 Z50\nM30",
     "sol": "G1 Z-2 F150",
     "need": [
      [
       "F150(?![\\d.,])",
       "Gib den Eintauchvorschub F150 an."
      ]
     ],
     "hint": "G1 Z-2 F150"
    },
    "blocks": [
     {
      "type": "text",
      "html": "<p>Das Werkzeug steht über dem Startpunkt auf Z2. Jetzt taucht es senkrecht ins Material ein – mit kleinerem Vorschub.</p>"
     }
    ]
   },
   {
    "id": "k2c",
    "type": "aufgabe",
    "t": "Eine Gerade fräsen",
    "ref": [
     "g1"
    ],
    "task": {
     "q": "Fräse mit F300 eine Nut nach rechts bis X80.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2\nG1 Z-2 F150",
     "post": "G0 Z50\nM30",
     "sol": "G1 X80 F300",
     "state": [
      "F"
     ],
     "hint": "G1 X80 F300"
    },
    "blocks": []
   },
   {
    "id": "k2e",
    "type": "info",
    "t": "Das Programmende",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Nach der letzten Bearbeitung fährt das Werkzeug im Eilgang <b>aus dem Material</b> und auf eine sichere Höhe, z. B. <code>G0 Z50</code>. Erst dann wird das Programm beendet.</p>\n<p><code>M30</code> beendet das Hauptprogramm: Die Spindel und das Kühlmittel werden abgeschaltet, und das Programm wird auf den Anfang zurückgesetzt – bereit für das nächste Werkstück. <code>M17</code> beendet dagegen ein Unterprogramm; das kommt später.</p>"
     },
     {
      "type": "erklaerung",
      "id": "m1730",
      "titel": "M17 M30 – Unterprogramm- und Programmende",
      "html": "<p><code>M30</code> beendet das <b>Hauptprogramm</b> und setzt es auf den Anfang zurück.</p>\n<p><code>M17</code> beendet ein <b>Unterprogramm</b>: Das Programm springt zurück in den Satz nach dem Aufruf G22.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Der Befehl im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "m1730"
     }
    ]
   },
   {
    "id": "k2d",
    "type": "aufgabe",
    "t": "Programm beenden",
    "ref": [
     "g0",
     "m1730"
    ],
    "task": {
     "q": "Fahre das Werkzeug im Eilgang auf Z50 und beende das Programm.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2\nG1 Z-2 F150\nG1 X80 F300",
     "post": "",
     "sol": "G0 Z50\nM30",
     "need": [
      [
       "\\bM30\\b",
       "Das Programm endet mit M30."
      ]
     ],
     "hint": "Zwei Sätze: G0 Z50 und M30."
    },
    "blocks": []
   },
   {
    "id": "k2p",
    "type": "projekt",
    "t": "Projekt: Rahmennut",
    "ref": [
     "g0",
     "g1"
    ],
    "zeichnung": {
     "dims": [
      [
       20,
       20,
       80,
       20,
       -12
      ],
      [
       20,
       20,
       20,
       60,
       12
      ],
      [
       0,
       0,
       20,
       0,
       -6
      ],
      [
       0,
       0,
       0,
       20,
       6
      ]
     ],
     "notes": [
      "Nutmitte als Rechteck 60 × 40",
      "Nutbreite 10 (Fräser Ø10), Tiefe 2"
     ]
    },
    "task": {
     "mode": "cut",
     "q": "Schreibe das Programm für die Rahmennut.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
     "sol": "G0 X20 Y20 Z2\nG1 Z-2 F150\nG1 X80 F300\nG1 Y60\nG1 X20\nG1 Y20\nG0 Z50\nM30",
     "need": [
      [
       "\\bM30\\b",
       "Das Programm muss mit M30 enden."
      ]
     ],
     "hint": "Über X20 Y20 positionieren, eintauchen, dann X80 – Y60 – X20 – Y20, hochfahren, M30."
    },
    "blocks": [
     {
      "type": "text",
      "html": "<p>Jetzt schreibst du ein ganzes Bearbeitungsprogramm. Fräse eine <b>rechteckige Nut</b> nach der Zeichnung: 2 mm tief, mit dem Schaftfräser Ø10 – die Nut wird also 10 mm breit, das Werkzeug fährt auf der Mittellinie.</p>\n<p>Programmkopf und Werkzeug sind vorgegeben. Ergänze Anfahren, Eintauchen, die vier Geraden, Hochfahren und das Programmende.</p>"
     }
    ]
   }
  ]
 },
 {
  "id": "k3",
  "t": "Absolut- und Kettenmaß",
  "steps": [
   {
    "id": "k3a",
    "type": "info",
    "t": "G90 und G91",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Zeichnungen werden auf zwei Arten bemaßt: Entweder gehen alle Maße von einer Bezugskante aus (<b>Bezugsbemaßung</b>), oder die Maße reihen sich aneinander (<b>Kettenbemaßung</b>). Für beide Fälle gibt es die passende Programmierart.</p>\n<p><code>G90</code> – <b>Absolutmaß</b>: Jede Koordinate ist der Abstand vom Werkstücknullpunkt W. <code>X80</code> heißt „fahre zur Stelle X = 80“. Das ist die Grundeinstellung im Programmkopf.</p>\n<p><code>G91</code> – <b>Kettenmaß</b> (inkremental): Jede Koordinate ist der Abstand vom <b>aktuellen Punkt</b>. <code>X15</code> heißt „fahre 15 mm weiter nach rechts“, <code>Y-10</code> „10 mm nach vorn“. Das Vorzeichen gibt die Richtung an.</p>\n<p>Beide sind modal. Nach einem Abschnitt in G91 muss wieder <code>G90</code> programmiert werden – sonst werden alle folgenden Koordinaten als Abstände verstanden, und das Werkzeug fährt an eine ganz andere Stelle. Soll nur eine einzelne Achse anders gerechnet werden, gibt es <code>XA</code> (immer absolut) und <code>XI</code> (immer inkremental).</p>"
     },
     {
      "type": "erklaerung",
      "id": "g9091",
      "titel": "G90 G91 – Absolutmaß und Kettenmaß",
      "html": "<p><code>G90</code> (Standard): Alle Koordinaten beziehen sich auf den <b>Werkstücknullpunkt</b>.</p>\n<p><code>G91</code>: Koordinaten sind <b>Abstände vom aktuellen Punkt</b> (Kettenmaß, inkremental). <code>G91 G1 X20</code> fährt 20 mm nach rechts – egal wo das Werkzeug steht.</p>\n<p>Einzelne Achsen lassen sich unabhängig davon festlegen: <code>XA</code>, <code>YA</code>, <code>ZA</code> sind immer absolut, <code>XI</code>, <code>YI</code>, <code>ZI</code> immer inkremental. Beide Befehle G90/G91 sind modal – nach G91 also wieder auf G90 zurückschalten.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Der Befehl im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g9091"
     },
     {
      "type": "programm",
      "titel": "Programmbeispiel",
      "code": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2 F150\nG91 G1 X20 F300 (20 NACH RECHTS)\nY20 (20 NACH HINTEN)\nX20\nY20\nG90 G0 Z50\nM30",
      "zeigen": false,
      "auto": true
     }
    ]
   },
   {
    "id": "k3b",
    "type": "aufgabe",
    "t": "Im Kettenmaß fahren",
    "ref": [
     "g9091"
    ],
    "task": {
     "q": "Fahre mit G1 im Kettenmaß 30 mm nach rechts und 20 mm nach hinten. Schalte danach wieder auf Absolutmaß.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2\nG1 Z-2 F150\nF300",
     "post": "G1 X80 Y20\nG0 Z50\nM30",
     "sol": "G91 G1 X30 Y20\nG90",
     "need": [
      [
       "\\bG91\\b",
       "Benutze das Kettenmaß G91."
      ],
      [
       "\\bG90\\b",
       "Schalte danach mit G90 zurück."
      ]
     ],
     "hint": "G91 G1 X30 Y20, dann G90."
    },
    "blocks": []
   },
   {
    "id": "k3p",
    "type": "projekt",
    "t": "Projekt: Treppennut",
    "ref": [
     "g9091",
     "g1"
    ],
    "zeichnung": {
     "dims": [
      [
       10,
       10,
       26,
       10,
       -8
      ],
      [
       26,
       10,
       26,
       24,
       -8
      ],
      [
       10,
       10,
       74,
       10,
       -16
      ],
      [
       74,
       10,
       74,
       66,
       -14
      ],
      [
       0,
       0,
       10,
       0,
       -6
      ],
      [
       0,
       0,
       0,
       10,
       6
      ]
     ],
     "notes": [
      "4 Stufen: je 16 nach rechts, 14 nach hinten",
      "Start X10 Y10, Ende X74 Y66",
      "Nutbreite 10, Tiefe 2"
     ]
    },
    "task": {
     "mode": "cut",
     "q": "Schreibe das Programm für die Treppennut.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
     "sol": "G0 X10 Y10 Z2\nG1 Z-2 F150\nG91 G1 X16 F300\nY14\nX16\nY14\nX16\nY14\nX16\nY14\nG90 G0 Z50\nM30",
     "need": [
      [
       "\\bM30\\b",
       "Das Programm muss mit M30 enden."
      ]
     ],
     "hint": "Nach dem Eintauchen in G91 abwechselnd X16 und Y14, viermal. Danach G90."
    },
    "blocks": [
     {
      "type": "text",
      "html": "<p>Fräse eine <b>Treppennut</b> nach der Zeichnung, 2 mm tief. Die Stufen sind aneinandergereiht bemaßt – ideal für das Kettenmaß. Ob du G90 oder G91 verwendest, ist dir überlassen; geprüft wird das fertige Werkstück.</p>"
     }
    ]
   }
  ]
 },
 {
  "id": "k4",
  "t": "Kreisbögen",
  "steps": [
   {
    "id": "k4a",
    "type": "info",
    "t": "Kreisbögen mit G2 und G3",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Für Rundungen, Bögen und Kreise gibt es zwei Befehle, die sich nur in der <b>Drehrichtung</b> unterscheiden. Betrachtet wird immer <b>von oben</b> auf die XY-Ebene (wie in der Draufsicht):</p>\n<table class=\"lpar\"><tr><td>G2</td><td>Kreisbogen im Uhrzeigersinn</td></tr><tr><td>G3</td><td>Kreisbogen gegen den Uhrzeigersinn</td></tr></table>\n<p>Ein Kreisbogen ist durch drei Dinge festgelegt: den <b>Startpunkt</b> (dort steht das Werkzeug bereits), den <b>Endpunkt</b> (X Y im Satz) und den <b>Mittelpunkt</b>. Den Mittelpunkt kann man auf zwei Arten angeben:</p>\n<p><b>Mit I und J</b>: I ist der Abstand in X, J der Abstand in Y – gemessen <b>vom Startpunkt des Bogens zum Mittelpunkt</b>, mit Vorzeichen. Liegt der Mittelpunkt rechts vom Start, ist I positiv; liegt er darunter, ist J negativ. Ein häufiger Fehler ist, I und J vom Nullpunkt aus zu messen.</p>\n<p><b>Mit R</b>: Statt des Mittelpunkts wird der Radius angegeben. Weil zwischen zwei Punkten zwei Bögen mit gleichem Radius passen, gilt: <code>R</code> positiv = kurzer Bogen bis 180°, <code>R-</code> = langer Bogen über 180°. Ein Vollkreis geht mit R nicht.</p>\n<p>So prüfst du die Richtung: Stell dir vor, du stehst im Mittelpunkt und schaust zum Werkzeug. Läuft es wie ein Uhrzeiger, ist es G2.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g2",
      "titel": "G2 – Kreis im Uhrzeigersinn",
      "html": "<p><code>G2</code> fräst einen <b>Kreisbogen im Uhrzeigersinn</b> – gesehen von oben auf die XY-Ebene (von +Z).</p>\n<p>Angegeben werden der <b>Endpunkt X Y</b> und der <b>Mittelpunkt</b>. Mit <code>I</code> und <code>J</code> wird der Mittelpunkt <b>inkremental vom Startpunkt</b> aus angegeben: I ist der Abstand in X, J der Abstand in Y – jeweils mit Vorzeichen.</p>\n<p>Beispiel: Start X20 Y40, Mittelpunkt X40 Y40 → <code>I20 J0</code>. Ist ein Wert 0, darf er entfallen: <code>I20</code> genügt. In der Vorschau sind G2-Bögen <b>blau</b>.</p>\n<p>Statt I/J kann der Bogen auch über den <b>Radius R</b> (eigener Eintrag „Kreisbögen mit Radius R“) oder den absoluten Mittelpunkt IA/JA programmiert werden.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g3",
      "titel": "G3 – Kreis gegen den Uhrzeigersinn",
      "html": "<p><code>G3</code> fräst einen Kreisbogen <b>gegen den Uhrzeigersinn</b> – von oben auf die XY-Ebene gesehen. Die Adressen sind dieselben wie bei G2.</p>\n<p>Angegeben werden der <b>Endpunkt X Y</b> und mit <code>I</code> und <code>J</code> der <b>Mittelpunkt, inkremental vom Startpunkt</b> aus: I ist der Abstand in X, J der Abstand in Y – jeweils mit Vorzeichen.</p>\n<p>Beispiel: Start X60 Y20, Mittelpunkt X40 Y20 → <code>I-20 J0</code>. Mit I/J ist auch ein <b>Vollkreis</b> möglich: Start- und Endpunkt sind dann gleich. G3-Bögen sind in der Vorschau <b>violett</b>.</p>"
     },
     {
      "type": "erklaerung",
      "id": "kreisr",
      "titel": "G2/G3 R – Kreisbögen mit Radius R",
      "html": "<p>Statt des Mittelpunkts kann bei <code>G2</code> und <code>G3</code> der <b>Radius R</b> angegeben werden. Das ist praktisch, wenn in der Zeichnung nur der Radius bemaßt ist.</p>\n<p>Zwischen Start- und Endpunkt passen zwei Bögen mit demselben Radius. Das Vorzeichen entscheidet: <code>R</code> positiv (bzw. ohne Vorzeichen) wählt den <b>kurzen</b> Bogen bis 180°, <code>R-</code> den <b>langen</b> Bogen über 180°.</p>\n<p>Ein <b>Vollkreis</b> lässt sich mit R nicht programmieren – dafür braucht man I/J. Ist der Radius kleiner als der halbe Abstand Start–Endpunkt, gibt es keinen Bogen; der Simulator meldet dann einen Fehler.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Die Befehle im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g2"
     },
     {
      "type": "befehl",
      "id": "g3"
     },
     {
      "type": "befehl",
      "id": "kreisr"
     },
     {
      "type": "programm",
      "titel": "Programmbeispiel",
      "code": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X30 Y40 Z2\nG1 Z-2 F150\nG2 X50 Y60 I20 J0 F300 (UHRZEIGERSINN, MITTELPUNKT X50 Y40)\nG3 X70 Y40 R20 (GEGEN DEN UHRZEIGERSINN, RADIUS 20)\nG0 Z50\nM30",
      "zeigen": false,
      "auto": true
     }
    ]
   },
   {
    "id": "k4b",
    "type": "aufgabe",
    "t": "Bogen mit I und J",
    "ref": [
     "g2"
    ],
    "task": {
     "q": "Fräse im Uhrzeigersinn vom Startpunkt X30 Y30 zum Punkt X50 Y50. Der Mittelpunkt liegt bei X50 Y30.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X30 Y30 Z2\nG1 Z-2 F150\nF300",
     "post": "G0 Z50\nM30",
     "sol": "G2 X50 Y50 I20 J0",
     "need": [
      [
       "\\bI",
       "Gib den Mittelpunkt mit I und J an."
      ]
     ],
     "hint": "I = 50 − 30, J = 30 − 30."
    },
    "blocks": []
   },
   {
    "id": "k4c",
    "type": "aufgabe",
    "t": "Bogen mit Radius",
    "ref": [
     "kreisr"
    ],
    "task": {
     "q": "Fräse gegen den Uhrzeigersinn einen Viertelkreis mit Radius 20 vom Startpunkt X70 Y30 zum Punkt X50 Y50.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X70 Y30 Z2\nG1 Z-2 F150\nF300",
     "post": "G0 Z50\nM30",
     "sol": "G3 X50 Y50 R20",
     "need": [
      [
       "\\bR\\+?\\d",
       "Programmiere mit R."
      ]
     ],
     "hint": "G3 X50 Y50 R20"
    },
    "blocks": []
   },
   {
    "id": "k4v",
    "type": "info",
    "t": "Weitere Kreisangaben und Schraubenlinie",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Manchmal ist der Mittelpunkt eines Bogens <b>absolut</b> bemaßt, z. B. „Mittelpunkt bei X50 Y40“. Dann schreibt man <code>IA</code> und <code>JA</code> und muss nichts umrechnen. Ist statt des Endpunkts der <b>Winkel</b> des Bogens bekannt, gibt <code>AO</code> den Öffnungswinkel an.</p>\n<p>Kommt zu einem Kreisbogen eine <b>Z-Koordinate</b> hinzu, fährt das Werkzeug eine <b>Schraubenlinie</b>. So taucht ein Fräser schonend ins Material ein, statt senkrecht nach unten zu bohren.</p>"
     },
     {
      "type": "erklaerung",
      "id": "kreisvar",
      "titel": "IA JA AO – Kreisbögen: IA/JA und Öffnungswinkel AO",
      "html": "<p>Ist der Mittelpunkt <b>absolut</b> bemaßt, schreibt man <code>IA</code> und <code>JA</code> statt I und J – dann muss nichts umgerechnet werden.</p>\n<p>Ist der Endpunkt nicht bekannt, aber der <b>Öffnungswinkel</b> des Bogens, wird er mit <code>AO</code> angegeben. Der Endpunkt X/Y entfällt dann. AO braucht immer einen Mittelpunkt (I/J oder IA/JA).</p>"
     },
     {
      "type": "erklaerung",
      "id": "helix",
      "titel": "G2/G3 + Z – Schraubenlinie (Helix)",
      "html": "<p>Wird bei <code>G2</code> oder <code>G3</code> zusätzlich eine <b>Z-Koordinate</b> programmiert, fährt das Werkzeug auf einer <b>Schraubenlinie</b>: Während es den Kreis fährt, verändert sich Z gleichmäßig.</p>\n<p>So taucht ein Fräser schonend ins Material ein, statt senkrecht zu bohren. Mit Start- gleich Endpunkt in X/Y entsteht ein voller Umlauf.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Die Befehle im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "kreisvar"
     },
     {
      "type": "befehl",
      "id": "helix"
     }
    ]
   },
   {
    "id": "k4p",
    "type": "projekt",
    "t": "Projekt: Langloch-Nut",
    "ref": [
     "g1",
     "g2",
     "g3",
     "kreisr"
    ],
    "zeichnung": {
     "dims": [
      [
       30,
       25,
       70,
       25,
       -12
      ],
      [
       85,
       25,
       85,
       55,
       -10
      ],
      [
       30,
       40,
       15,
       40,
       0,
       "R15"
      ],
      [
       0,
       0,
       30,
       0,
       -6
      ],
      [
       0,
       0,
       0,
       25,
       6
      ]
     ],
     "notes": [
      "Mittellinie: Geraden Y25 und Y55 von X30 bis X70",
      "Halbkreise R15 um X30 Y40 und X70 Y40",
      "Nutbreite 10, Tiefe 2"
     ]
    },
    "task": {
     "mode": "cut",
     "q": "Schreibe das Programm für die Langloch-Nut.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
     "sol": "G0 X30 Y25 Z2\nG1 Z-2 F150\nG1 X70 F300\nG3 X70 Y55 I0 J15\nG1 X30\nG3 X30 Y25 I0 J-15\nG0 Z50\nM30",
     "need": [
      [
       "\\bM30\\b",
       "Das Programm muss mit M30 enden."
      ]
     ],
     "hint": "Start X30 Y25. Gerade bis X70, Halbkreis G3 nach X70 Y55 (Mittelpunkt 15 mm darüber), Gerade bis X30, Halbkreis zurück."
    },
    "blocks": [
     {
      "type": "text",
      "html": "<p>Fräse eine geschlossene Nut in Form eines <b>Langlochs</b>: zwei Geraden, verbunden durch zwei Halbkreise. Die Zeichnung zeigt die Mittellinie der Nut, 2 mm tief.</p>"
     }
    ]
   }
  ]
 },
 {
  "id": "k5",
  "t": "Konturen fräsen",
  "steps": [
   {
    "id": "k5a",
    "type": "info",
    "t": "Fräserradiuskorrektur",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Bisher fuhr der <b>Fräsermittelpunkt</b> genau auf den programmierten Koordinaten – für Nuten ist das richtig. Bei einer <b>Kontur</b> aber soll die <b>Werkstückkante</b> auf Maß liegen, und die Kante entsteht am <b>Rand</b> des Fräsers. Der Mittelpunkt muss also um den Fräserradius neben der Kontur fahren.</p>\n<p>Diese Umrechnung übernimmt die Steuerung. Programmiert werden die <b>Maße aus der Zeichnung</b>, und mit einem Befehl wird festgelegt, auf welcher Seite der Fräser fährt – <b>in Fahrtrichtung gesehen</b>:</p>\n<table class=\"lpar\"><tr><td>G41</td><td>Fräser links der Kontur</td></tr><tr><td>G42</td><td>Fräser rechts der Kontur</td></tr><tr><td>G40</td><td>Korrektur aus – der Mittelpunkt fährt wieder auf den Koordinaten</td></tr></table>\n<p>Welche Seite richtig ist, hängt von der Umlaufrichtung ab. Mit Spindel M3 gilt: <b>G41 ergibt Gleichlauffräsen</b>, das bessere Oberflächen liefert. Eine Außenkontur wird dafür im Uhrzeigersinn umfahren, eine Innenkontur (Tasche) gegen den Uhrzeigersinn.</p>\n<p>Wichtig für den Ablauf: Die Korrektur wird <b>außerhalb</b> des Werkstücks eingeschaltet, im selben Satz wird der erste Konturpunkt angefahren. Am Ende fährt der Satz mit <code>G40</code> wieder von der Kontur weg.</p>\n<p>Im Programmbeispiel entsteht ein Zapfen 80 × 60 mm mit <b>G41</b>. In der Vorschau ist die <b>programmierte Kontur gelb</b> eingezeichnet, die türkisen Kreise zeigen, wo der Fräser gefahren ist: Er läuft <b>neben</b> der Kontur, 5 mm (sein Radius) nach außen versetzt. Unten in der Karte kannst du weitere Beispiele abspielen – auch eines mit der falschen Seite.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g4142",
      "titel": "G41 G42 – Fräserradiuskorrektur",
      "html": "<p>Programmiert wird die <b>Kontur des Werkstücks</b>. Damit sie maßhaltig wird, muss der Fräsermittelpunkt um den Fräserradius versetzt fahren. Das übernimmt die Radiuskorrektur.</p>\n<p><code>G41</code>: Werkzeug fährt <b>links</b> der Kontur, <code>G42</code>: <b>rechts</b> der Kontur – jeweils <b>in Vorschubrichtung</b> gesehen. Mit M3 ergibt G41 Gleichlauffräsen: außen im Uhrzeigersinn umfahren, innen gegen den Uhrzeigersinn.</p>\n<p>Im Satz mit G41/G42 steht der <b>erste Konturpunkt</b>. Die Korrektur bleibt aktiv, bis sie mit <code>G40</code> abgewählt wird. Mit <code>TR</code> kann ein Korrekturwert zum Radius addiert werden (z. B. für ein Aufmaß).</p>"
     },
     {
      "type": "erklaerung",
      "id": "g40",
      "titel": "G40 – Radiuskorrektur aufheben",
      "html": "<p><code>G40</code> schaltet die Fräserradiuskorrektur ab. Der Abwahlsatz fährt <b>vom letzten (korrigierten) Konturpunkt zum programmierten Punkt</b> – dieser Punkt sollte außerhalb des Werkstücks liegen.</p>\n<p>Ohne G40 rechnet die Steuerung jede weitere Bewegung versetzt – auch Positionierungen. Viele Befehle (z. B. Werkzeugwechsel, Zyklen) sind bei aktiver Korrektur nicht erlaubt.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Die Befehle im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g4142"
     },
     {
      "type": "befehl",
      "id": "g40"
     },
     {
      "type": "programm",
      "titel": "Programmbeispiel",
      "code": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X-10 Y-10 Z2\nG1 Z-3 F150\nG41 G1 X10 Y10 F300 (KORREKTUR LINKS, 1. KONTURPUNKT)\nG1 Y70\nG1 X90\nG1 Y10\nG1 X10\nG40 G1 X-10 Y-10 (KORREKTUR AUS)\nG0 Z50\nM30",
      "zeigen": false,
      "auto": true
     }
    ]
   },
   {
    "id": "k5b",
    "type": "aufgabe",
    "t": "Korrektur einschalten",
    "ref": [
     "g4142"
    ],
    "task": {
     "q": "Die Kontur wird im Uhrzeigersinn umfahren (zuerst nach oben). Schalte die passende Radiuskorrektur ein und fahre mit G1 den ersten Konturpunkt X10 Y10 an.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X-10 Y-10 Z2\nG1 Z-3 F150\nF300",
     "post": "G1 Y70\nG1 X90\nG1 Y10\nG1 X10\nG40 G1 X-10 Y-10\nG0 Z50\nM30",
     "sol": "G41 G1 X10 Y10",
     "need": [
      [
       "\\bG41\\b",
       "Außen im Uhrzeigersinn liegt der Fräser links: G41."
      ]
     ],
     "hint": "G41 G1 X10 Y10"
    },
    "blocks": []
   },
   {
    "id": "k5r",
    "type": "info",
    "t": "G42 und die richtige Seite",
    "ref": [
     "g4142"
    ],
    "blocks": [
     {
      "type": "text",
      "html": "<p>Mit <code>G42</code> fährt der Fräser <b>rechts</b> der Kontur. Welche Korrektur stimmt, entscheidet allein die <b>Fahrtrichtung</b> – stell dir vor, du gehst auf der Kontur entlang:</p>\n<table class=\"lpar\"><tr><td>Außenkontur im Uhrzeigersinn</td><td>Material des Werkstücks rechts, Fräser links → <b>G41</b></td></tr>\n<tr><td>Außenkontur gegen den Uhrzeigersinn</td><td>Werkstück links, Fräser rechts → <b>G42</b></td></tr>\n<tr><td>Innenkontur gegen den Uhrzeigersinn</td><td>Fräser links (innen) → <b>G41</b></td></tr>\n<tr><td>Innenkontur im Uhrzeigersinn</td><td>Fräser rechts (innen) → <b>G42</b></td></tr></table>\n<p>Das Programmbeispiel zeigt dieselbe Kontur wie vorher, aber <b>gegen den Uhrzeigersinn</b> umfahren – deshalb mit G42. Das Ergebnis ist derselbe Zapfen. Der Unterschied liegt in der Schnittart: G41 mit M3 ist Gleichlauf, G42 Gegenlauf.</p>\n<p><b>Wird die falsche Seite gewählt</b>, fährt der Fräser auf der anderen Seite der Kontur: Ein Zapfen wird um den Fräserdurchmesser zu klein, eine Bohrung zu groß. Achte in der Vorschau darauf, auf welcher Seite der gelben Linie die Fräserkreise liegen.</p>"
     },
     {
      "type": "programm",
      "titel": "Programmbeispiel",
      "code": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X-10 Y-10 Z2\nG1 Z-3 F150\nG42 G1 X10 Y10 F300 (KORREKTUR RECHTS, 1. KONTURPUNKT)\nG1 X90 (GEGEN DEN UHRZEIGERSINN)\nG1 Y70\nG1 X10\nG1 Y10\nG40 G1 X-10 Y-10 (KORREKTUR AUS)\nG0 Z50\nM30",
      "zeigen": false,
      "auto": true
     }
    ]
   },
   {
    "id": "k5s",
    "type": "aufgabe",
    "t": "G42 einschalten",
    "ref": [
     "g4142"
    ],
    "task": {
     "q": "Diesmal wird die Außenkontur gegen den Uhrzeigersinn umfahren (zuerst nach rechts). Schalte die passende Radiuskorrektur ein und fahre mit G1 den ersten Konturpunkt X10 Y10 an.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X-10 Y-10 Z2\nG1 Z-3 F150\nF300",
     "post": "G1 X90\nG1 Y70\nG1 X10\nG1 Y10\nG40 G1 X-10 Y-10\nG0 Z50\nM30",
     "sol": "G42 G1 X10 Y10",
     "need": [
      [
       "\\bG42\\b",
       "Gegen den Uhrzeigersinn außen liegt der Fräser rechts: G42."
      ]
     ],
     "hint": "Fahrtrichtung nach rechts, das Werkstück liegt links (oben) – der Fräser muss rechts davon fahren."
    },
    "blocks": []
   },
   {
    "id": "k5t",
    "type": "info",
    "t": "Tangential an- und abfahren",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Fährt der Fräser <b>senkrecht</b> auf die Kontur zu, hinterlässt er an dieser Stelle oft eine kleine Marke. Besser ist es, <b>tangential</b> einzufahren – so, wie ein Auto auf die Autobahn auffährt.</p>\n<p>Dafür gibt es drei Befehle, die zusammen mit G41/G42 (Anfahren) bzw. G40 (Abfahren) stehen: auf einer <b>Geraden</b> (G45), im <b>Viertelkreis</b> (G46) oder im <b>Halbkreis</b> (G47). Im selben Satz stehen der erste Konturpunkt, die Frästiefe Z und die Sicherheitsebene <code>WV</code> – die Steuerung erzeugt die ganze Anfahrbewegung selbst.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g45",
      "titel": "G45 – tangential auf einer Geraden an- und abfahren",
      "html": "<p>Beim An- und Abfahren direkt auf die Kontur entsteht leicht eine Marke. Besser ist es, <b>tangential</b> in die Kontur einzufahren. <code>G45</code> erledigt das auf einer <b>Geraden der Länge DL</b>.</p>\n<p>Anfahren: <code>G41 G45 DL10 X… Y… Z… WV2</code> – X/Y ist der erste Konturpunkt, Z die Frästiefe, WV die Sicherheitsebene, bis zu der im Eilgang gefahren wird. Abfahren: <code>G40 G45 DL10 WV5</code> mit WV als Rückzugsebene.</p>\n<p>Mit <code>O1</code> (Standard) wird erst zugestellt und dann angefahren, mit <code>O2</code> geschieht die Zustellung während der Anfahrbewegung.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g46",
      "titel": "G46 – tangential im Viertelkreis an- und abfahren",
      "html": "<p><code>G46</code> fährt die Kontur <b>tangential auf einem Viertelkreis</b> an bzw. verlässt sie so. <code>RR</code> ist der Radius der Bahn des <b>Fräsermittelpunkts</b>.</p>\n<p>Der Aufbau ist wie bei G45: <code>G41 G46 RR8 X… Y… Z… WV2</code> zum Anfahren, <code>G40 G46 RR8 WV5</code> zum Abfahren.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g47",
      "titel": "G47 – tangential im Halbkreis an- und abfahren",
      "html": "<p><code>G47</code> fährt <b>tangential auf einem Halbkreis</b> an bzw. ab. Das eignet sich besonders für <b>Innenkonturen</b> wie Kreistaschen: Der Fräser startet in der Mitte und läuft weich in die Kontur hinein.</p>\n<p>Programmiert wird wie bei G46 mit <code>RR</code>, <code>X Y Z</code> und <code>WV</code>.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Die Befehle im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g45"
     },
     {
      "type": "befehl",
      "id": "g46"
     },
     {
      "type": "befehl",
      "id": "g47"
     }
    ]
   },
   {
    "id": "k5c",
    "type": "info",
    "t": "Ecken runden und fasen",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Werkstückecken sind selten scharf: Meist sind sie <b>gerundet</b> oder <b>gefast</b>. Die Übergangspunkte auszurechnen wäre mühsam – deshalb programmiert man die <b>theoretische Ecke</b> (wo sich die beiden Kanten treffen würden) und schreibt <code>RN</code> in denselben Satz:</p>\n<table class=\"lpar\"><tr><td>RN+… / RN…</td><td>Rundung mit diesem Radius</td></tr><tr><td>RN-…</td><td>Fase mit dieser Länge</td></tr></table>\n<p>RN steht in dem Satz, der <b>zur Ecke hinführt</b>, und wirkt zwischen diesem und dem nächsten Element. Deshalb kann die allererste Ecke einer Kontur nicht gerundet werden – man beginnt eine Kontur am besten in der Mitte einer Seite.</p>"
     },
     {
      "type": "erklaerung",
      "id": "rnp",
      "titel": "RN+ – Verrundung zwischen zwei Elementen",
      "html": "<p>Mit <code>RN</code> mit positivem Wert wird die Ecke am <b>Ende eines Satzes</b> zum nächsten Konturelement <b>verrundet</b>. Der Wert ist der Rundungsradius.</p>\n<p>Programmiert wird die <b>theoretische Ecke</b> – die Steuerung berechnet die Übergänge selbst. RN steht in dem Satz, der zur Ecke hinführt. Es geht bei G1, G2, G3 und G11–G13, nur in der Ebene G17.</p>"
     },
     {
      "type": "erklaerung",
      "id": "rnm",
      "titel": "RN− – Fase zwischen zwei Elementen",
      "html": "<p>Ein <b>negativer</b> RN-Wert erzeugt an der Ecke eine <b>Fase</b>. Der Betrag ist die Fasenlänge entlang der beiden Kanten (bei 90°-Ecken: Fase 5 × 45° bei <code>RN-5</code>).</p>\n<p>Auch hier wird die theoretische Ecke programmiert; RN− steht im Satz, der zur Ecke führt.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Die Befehle im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "rnp"
     },
     {
      "type": "befehl",
      "id": "rnm"
     },
     {
      "type": "programm",
      "titel": "Programmbeispiel",
      "code": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2 F150\nG1 X80 Y10 RN10 F300 (ECKE GERUNDET)\nG1 X80 Y70 RN-8 (ECKE GEFAST)\nG1 X10 Y70\nG0 Z50\nM30",
      "zeigen": false,
      "auto": true
     }
    ]
   },
   {
    "id": "k5d",
    "type": "aufgabe",
    "t": "Ecke runden",
    "ref": [
     "rnp"
    ],
    "task": {
     "q": "Die Ecke bei X60 Y10 soll mit Radius 6 gerundet werden. Schreibe den Satz, der zur Ecke fährt.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2 F150\nF300",
     "post": "G1 X60 Y50\nG0 Z50\nM30",
     "sol": "G1 X60 Y10 RN6",
     "need": [
      [
       "\\bRN\\+?\\d",
       "Rundung mit RN programmieren."
      ]
     ],
     "hint": "G1 X60 Y10 RN6"
    },
    "blocks": []
   },
   {
    "id": "k5p",
    "type": "projekt",
    "t": "Projekt: Zapfen mit Rundungen und Fase",
    "ref": [
     "g4142",
     "g40",
     "rnp",
     "rnm"
    ],
    "zeichnung": {
     "dims": [
      [
       10,
       10,
       90,
       10,
       -10
      ],
      [
       90,
       10,
       90,
       70,
       -10
      ],
      [
       0,
       0,
       10,
       0,
       -4
      ],
      [
       0,
       0,
       0,
       10,
       4
      ]
     ],
     "notes": [
      "3 Ecken R8, rechts vorne Fase 6",
      "Zapfenhöhe 4 (Tiefe Z-4)",
      "Fräser Ø10"
     ]
    },
    "task": {
     "mode": "cut",
     "q": "Schreibe das Programm für den Zapfen.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
     "sol": "G0 X-10 Y40 Z2\nG1 Z-4 F150\nG41 G1 X10 Y40 F300\nG1 Y70 RN8\nG1 X90 RN8\nG1 Y10 RN-6\nG1 X10 RN8\nG1 Y40\nG40 G1 X-10 Y40\nG0 Z50\nM30",
     "need": [
      [
       "\\bG4[12]\\b",
       "Arbeite mit Fräserradiuskorrektur (G41 oder G42)."
      ],
      [
       "\\bM30\\b",
       "Das Programm muss mit M30 enden."
      ]
     ],
     "hint": "Von X-10 Y40 aus mit G41 an X10 Y40, dann im Uhrzeigersinn: Y70 RN8, X90 RN8, Y10 RN-6, X10 RN8, Y40. Mit G40 wieder heraus."
    },
    "blocks": [
     {
      "type": "text",
      "html": "<p>Fräse den <b>Zapfen</b> nach der Zeichnung, 4 mm tief: Außenmaß 80 × 60, drei Ecken mit R8 gerundet, die Ecke rechts vorne mit einer Fase 6 mm. Arbeite mit Radiuskorrektur.</p>\n<p>Tipp: Fahre die Kontur nicht an einer Ecke an, sondern in der Mitte einer Seite – dort kann keine Rundung stehen.</p>"
     }
    ]
   }
  ]
 },
 {
  "id": "k6",
  "t": "Taschen mit Zyklen",
  "steps": [
   {
    "id": "k6a",
    "type": "info",
    "t": "Was ist ein Zyklus?",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Eine Tasche Bahn für Bahn zu programmieren hieße: viele Zustellungen in die Tiefe, auf jeder Ebene das Material von innen nach außen abtragen, am Ende den Rand sauber nachfahren. Das wären Dutzende Sätze – und bei jeder Maßänderung müsste man alles neu rechnen.</p>\n<p>Ein <b>Zyklus</b> ist ein fertiges Bearbeitungsprogramm in der Steuerung, das man nur noch mit den Maßen füttert. Die Steuerung berechnet alle Bahnen selbst. Im PAL-System gibt es Zyklen für Taschen und Nuten (<code>G72</code>–<code>G75</code>) und für Bohrungen (<code>G81</code>–<code>G88</code>).</p>\n<h4>Zwei Schritte: definieren und aufrufen</h4>\n<p>Jeder Zyklus wird in <b>zwei Sätzen</b> programmiert:</p>\n<p>1. <b>Definieren</b>: Der Zyklusbefehl (z. B. <code>G72</code>) mit allen Maßen – Länge, Breite, Tiefe, Zustellung. Dabei bewegt sich noch nichts. Die Definition wird gespeichert.<br>\n2. <b>Aufrufen</b>: Mit <code>G79</code> und einer Position wird die gespeicherte Bearbeitung ausgeführt. Weil die Definition erhalten bleibt, kann man dieselbe Tasche an mehreren Stellen aufrufen – mit je einem kurzen Satz.</p>\n<h4>Die Höhen eines Zyklus</h4>\n<p>Jeder Zyklus arbeitet mit denselben Höhen, die man kennen muss:</p>\n<table class=\"lpar\">\n<tr><td>Z beim Aufruf</td><td>die <b>Materialoberfläche</b> an der Aufrufstelle (bei uns Z0)</td></tr>\n<tr><td>V</td><td><b>Sicherheitsabstand</b> über der Oberfläche – bis dorthin wird im Eilgang gefahren, danach mit Vorschub</td></tr>\n<tr><td>ZI / ZA</td><td><b>Tiefe</b>: ZI ab der Oberfläche (negativ, z. B. ZI-5), ZA als absolute Z-Koordinate</td></tr>\n<tr><td>W</td><td><b>Rückzugsebene</b> (absolut): Dorthin fährt das Werkzeug nach dem Zyklus – hoch genug, um zur nächsten Stelle zu fahren</td></tr>\n<tr><td>D</td><td><b>Zustellung</b>: wie tief pro Durchgang gefräst wird. Eine Tasche 5 mm tief mit D2.5 wird in zwei Ebenen gefräst</td></tr>\n<tr><td>E</td><td>Eintauchvorschub</td></tr></table>\n<h4>Schruppen und Schlichten</h4>\n<p>Taschenzyklen können <b>schruppen</b> (<code>H1</code>: Material schnell abtragen) und <b>schlichten</b> (<code>H4</code>: die Endkontur sauber nachfahren) oder beides (<code>H14</code>). Damit beim Schruppen etwas für das Schlichten übrig bleibt, gibt es die <b>Aufmaße</b> <code>AK</code> (am Rand) und <code>AL</code> (am Boden).</p>\n<p>Auf den nächsten Seiten werden die Taschenzyklen einzeln erklärt.</p>"
     },
     {
      "type": "programm",
      "titel": "Programmbeispiel",
      "code": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG72 ZI-5 LP40 BP30 RN6 D2.5 V2 H1 (TASCHE DEFINIEREN)\nG79 X30 Y40 Z0 (AUFRUF 1)\nG79 X72 Y40 Z0 (AUFRUF 2)\nG0 Z50\nM30",
      "zeigen": false,
      "auto": true
     }
    ]
   },
   {
    "id": "k6r",
    "type": "info",
    "t": "Die Rechtecktasche G72",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Die Rechtecktasche ist der wichtigste Taschenzyklus. Ihre Grundmaße sind die Länge <code>LP</code> in X-Richtung, die Breite <code>BP</code> in Y-Richtung und der Eckenradius <code>RN</code>. Der Eckenradius darf nicht kleiner sein als der Fräserradius – sonst passt der Fräser nicht in die Ecke.</p>\n<p>Beim Aufruf mit G79 gibt der <b>Setzpunkt</b> <code>EP</code> an, welcher Punkt der Tasche an der Aufrufposition liegt. Ohne EP ist es die Mitte – das ist meist am einfachsten.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g72",
      "titel": "G72 – Rechtecktasche",
      "html": "<p><code>G72</code> fräst eine <b>Rechtecktasche</b> mit Länge <code>LP</code> (X), Breite <code>BP</code> (Y) und Eckenradius <code>RN</code>. Die Tiefe wird in Schritten <code>D</code> zugestellt.</p>\n<p>Mit <code>H1</code> wird geschruppt, mit <code>H4</code> geschlichtet, mit <code>H14</code> beides. <code>AK</code>/<code>AL</code> sind Aufmaße für Rand und Boden. Der Setzpunkt <code>EP</code> legt fest, welcher Punkt der Tasche beim Aufruf angefahren wird: EP0 Mitte (Standard), EP1 rechts oben, EP2 links oben, EP3 links unten, EP4 rechts unten.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Der Befehl im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g72"
     }
    ]
   },
   {
    "id": "k6b",
    "type": "aufgabe",
    "t": "Rechtecktasche definieren",
    "ref": [
     "g72"
    ],
    "task": {
     "q": "Definiere eine Rechtecktasche 40 × 30 mm mit Eckenradius 5, Tiefe 4 mm ab Oberfläche, Zustellung 2 mm, Sicherheitsabstand 2 mm, Schruppen.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
     "post": "G79 X50 Y40 Z0\nG0 Z50\nM30",
     "sol": "G72 ZI-4 LP40 BP30 RN5 D2 V2 H1",
     "need": [
      [
       "\\bG72\\b",
       "Rechtecktasche: G72."
      ]
     ],
     "hint": "G72 ZI-4 LP40 BP30 RN5 D2 V2 H1"
    },
    "blocks": []
   },
   {
    "id": "k6k",
    "type": "info",
    "t": "Die Kreistasche G73",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Die Kreistasche braucht als Maß nur den <b>Radius R</b>. Aufgerufen wird sie immer an ihrem <b>Mittelpunkt</b>. Ansonsten funktioniert sie wie die Rechtecktasche – mit Tiefe, Zustellung, Sicherheitsabstand und der Wahl zwischen Schruppen und Schlichten.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g73",
      "titel": "G73 – Kreistasche",
      "html": "<p><code>G73</code> fräst eine <b>Kreistasche</b> mit dem Radius <code>R</code>. Aufgerufen wird sie am <b>Mittelpunkt</b>.</p>\n<p>Mit <code>RZ</code> bleibt in der Mitte ein Zapfen stehen (Ringnut). Die übrigen Adressen sind wie bei G72.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Der Befehl im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g73"
     }
    ]
   },
   {
    "id": "k6g",
    "type": "info",
    "t": "Der Zyklusaufruf G79",
    "blocks": [
     {
      "type": "text",
      "html": "<p><code>G79</code> führt den zuletzt definierten Zyklus an <b>einer</b> Stelle aus. Die Steuerung fährt dabei selbstständig im Eilgang über die Stelle, auf den Sicherheitsabstand, bearbeitet und fährt zurück auf die Rückzugsebene.</p>\n<p>Wird danach ein neuer Zyklus definiert, ersetzt er den alten. Mit <code>G80</code> kann eine Definition auch ausdrücklich gelöscht werden.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g79",
      "titel": "G79 – Zyklusaufruf an einem Punkt",
      "html": "<p><code>G79</code> ruft den zuletzt definierten Zyklus an <b>einem Punkt</b> auf. <code>X Y</code> ist der Bezugspunkt der Geometrie (z. B. Bohrungs- oder Taschenmitte), <code>Z</code> die <b>Materialoberfläche</b> an dieser Stelle.</p>\n<p>Mit <code>AR</code> wird die Geometrie (z. B. eine Tasche) um diesen Winkel gedreht.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g80",
      "titel": "G80 – Zyklusdefinition löschen",
      "html": "<p>Eine Zyklusdefinition bleibt gespeichert, bis sie durch eine neue ersetzt oder mit <code>G80</code> gelöscht wird. Nach G80 führt ein Aufruf wie G79 zu einer Fehlermeldung – so wird verhindert, dass versehentlich ein alter Zyklus ausgeführt wird.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Die Befehle im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g79"
     },
     {
      "type": "befehl",
      "id": "g80"
     }
    ]
   },
   {
    "id": "k6c",
    "type": "aufgabe",
    "t": "Zyklus aufrufen",
    "ref": [
     "g79"
    ],
    "task": {
     "q": "Die Kreistasche ist definiert. Rufe sie mit Mittelpunkt X70 Y40 auf, die Oberfläche liegt bei Z0.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG73 ZI-5 R12 D2.5 V2 H1",
     "post": "G0 Z50\nM30",
     "sol": "G79 X70 Y40 Z0",
     "need": [
      [
       "\\bG79\\b",
       "Aufruf an einem Punkt: G79."
      ]
     ],
     "hint": "G79 X70 Y40 Z0"
    },
    "blocks": []
   },
   {
    "id": "k6n",
    "type": "info",
    "t": "Nuten: G74 und G75",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Zwei weitere Taschenzyklen erzeugen <b>Nuten</b> in voller Breite – anders als die Nuten in Kapitel 2 kann eine Zyklus-Nut breiter sein als der Fräser.</p>\n<p><code>G74</code> ist eine <b>gerade Nut</b> mit runden Enden, <code>G75</code> eine <b>Nut auf einem Kreisbogen</b>. Beide werden wie die Taschen definiert und mit G79 aufgerufen.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g74",
      "titel": "G74 – Nut",
      "html": "<p><code>G74</code> fräst eine <b>gerade Nut mit runden Enden</b>: Länge <code>LP</code> (über alles, in X), Breite <code>BP</code>.</p>\n<p>Setzpunkt <code>EP</code>: EP3 linker Bogenmittelpunkt (Standard), EP0 Mitte der Nut, EP1 rechter Bogenmittelpunkt. Mit <code>AR</code> beim Aufruf G79 lässt sich die Nut drehen.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g75",
      "titel": "G75 – Kreisbogennut",
      "html": "<p><code>G75</code> fräst eine <b>Nut auf einem Kreisbogen</b>. Aufgerufen wird am <b>Kreismittelpunkt</b> (<code>EP0</code>, Standard). Mit <code>EP1</code> liegt der Aufrufpunkt in der Mitte des Nutanfangs, mit <code>EP3</code> in der Mitte des Nutendes.</p>\n<p><code>RP</code> ist der Radius der Nutmitte, <code>BP</code> die Nutbreite, <code>AN</code> der Startwinkel, <code>AO</code> der Öffnungswinkel (oder <code>AP</code> der Endwinkel).</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Die Befehle im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g74"
     },
     {
      "type": "befehl",
      "id": "g75"
     }
    ]
   },
   {
    "id": "k6p",
    "type": "projekt",
    "t": "Projekt: Taschenplatte",
    "ref": [
     "g72",
     "g73",
     "g79"
    ],
    "zeichnung": {
     "dims": [
      [
       0,
       0,
       30,
       0,
       -6
      ],
      [
       30,
       0,
       75,
       0,
       -6
      ],
      [
       0,
       0,
       0,
       40,
       6
      ],
      [
       10,
       55,
       50,
       55,
       6
      ],
      [
       10,
       25,
       10,
       55,
       5
      ],
      [
       75,
       40,
       87,
       40,
       0,
       "R12"
      ]
     ],
     "notes": [
      "Rechtecktasche 40 × 30, R5, Tiefe 5, Mitte X30 Y40",
      "Kreistasche R12, Tiefe 6, Mitte X75 Y40"
     ]
    },
    "task": {
     "mode": "cut",
     "q": "Schreibe das Programm für die Taschenplatte.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
     "sol": "G72 ZI-5 LP40 BP30 RN5 D2.5 V2 H1\nG79 X30 Y40 Z0\nG73 ZI-6 R12 D3 V2 H1\nG79 X75 Y40 Z0\nG0 Z50\nM30",
     "need": [
      [
       "\\bG72\\b",
       "Die Rechtecktasche mit G72 fräsen."
      ],
      [
       "\\bG73\\b",
       "Die Kreistasche mit G73 fräsen."
      ],
      [
       "\\bM30\\b",
       "Das Programm muss mit M30 enden."
      ]
     ],
     "hint": "Erst G72 definieren und mit G79 X30 Y40 Z0 aufrufen, dann G73 definieren und mit G79 X75 Y40 Z0 aufrufen."
    },
    "blocks": [
     {
      "type": "text",
      "html": "<p>Fräse die beiden Taschen nach der Zeichnung mit Zyklen: links eine <b>Rechtecktasche</b> 40 × 30, Ecken R5, 5 mm tief; rechts eine <b>Kreistasche</b> R12, 6 mm tief.</p>\n<p>Die Zustellung darfst du frei wählen – geprüft wird nur das fertige Werkstück.</p>"
     }
    ]
   }
  ]
 },
 {
  "id": "k7",
  "t": "Bohren und Abschlussprojekt",
  "steps": [
   {
    "id": "k7a",
    "type": "info",
    "t": "Bohrzyklen",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Bohrungen werden ebenfalls mit Zyklen hergestellt – nach demselben Muster wie Taschen: <b>definieren</b>, dann <b>aufrufen</b>. Auch die Höhen sind dieselben: Sicherheitsabstand <code>V</code>, Tiefe <code>ZI</code>/<code>ZA</code>, Rückzugsebene <code>W</code>. Die Bohrtiefe gilt bis zur <b>Bohrerspitze</b>.</p>\n<p>Welcher Bohrzyklus passt, hängt von der Bohrung ab:</p>\n<table class=\"lpar\"><tr><td>G81</td><td>einfache, kurze Bohrungen</td></tr>\n<tr><td>G82</td><td>tiefe Bohrungen in langspanendem Werkstoff – kurzes Zurückziehen bricht den Span</td></tr>\n<tr><td>G83</td><td>tiefe Bohrungen – ganz herausfahren, damit die Späne aus dem Loch kommen</td></tr>\n<tr><td>G84</td><td>Gewindebohren mit dem Gewindebohrer</td></tr>\n<tr><td>G85 / G86</td><td>Reiben / Ausdrehen für genaue Bohrungen</td></tr></table>\n<h4>Werkzeugwechsel im Programm</h4>\n<p>Für das Bohren wird ein anderes Werkzeug gebraucht. Ein Programm darf beliebig viele Werkzeugwechsel enthalten: <code>T2 M6</code> wechselt den Spiralbohrer Ø8 ein. Danach müssen <b>Drehzahl und Vorschub neu</b> gesetzt werden – ein Bohrer braucht andere Werte als ein Fräser – und die Spindel wird wieder mit M3 eingeschaltet.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g81",
      "titel": "G81 – Bohren",
      "html": "<p><code>G81</code> ist der einfache <b>Bohrzyklus</b>: Eilgang auf Sicherheitsabstand, mit Vorschub auf Tiefe, im Eilgang zurück.</p><p>Die Bohrtiefe <code>ZI</code> gilt bis zur <b>Bohrerspitze</b>.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g82",
      "titel": "G82 – Tiefbohren mit Spanbruch",
      "html": "<p><code>G82</code> bohrt in <b>Zustellungen D</b>. Nach jeder Zustellung fährt der Bohrer nur ein kleines Stück zurück, damit der <b>Span bricht</b>. Voreinstellung: Rückzug um 1 mm (<code>VB</code>) mit einer Verweildauer von 1 Umdrehung.</p>\n<p>Optional: <code>DA</code> ist die erste Anbohrtiefe, gebohrt mit dem Anbohrvorschub <code>E</code>.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g83",
      "titel": "G83 – Tiefbohren mit Entspanen",
      "html": "<p><code>G83</code> bohrt ebenfalls in Zustellungen <code>D</code>, fährt aber nach jeder Zustellung <b>ganz heraus</b> auf den Sicherheitsabstand V (Voreinstellung). So werden die Späne aus tiefen Bohrungen entfernt. Danach fährt der Bohrer im Eilgang wieder bis <code>VB</code> über den Bohrgrund und bohrt weiter.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g84",
      "titel": "G84 – Gewindebohren",
      "html": "<p><code>G84</code> schneidet ein Gewinde mit dem Gewindebohrer. Unter <code>F</code> steht hier die <b>Gewindesteigung in mm/U</b> (M8: 1,25), im Zyklussatz die Drehrichtung: <code>M3</code> Rechtsgewinde, <code>M4</code> Linksgewinde.</p>\n<p>Am Grund kehrt die Spindel um und der Gewindebohrer fährt heraus. Das Kernloch (bei M8: Ø 6,8) muss vorher gebohrt sein.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Die Befehle im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g81"
     },
     {
      "type": "befehl",
      "id": "g82"
     },
     {
      "type": "befehl",
      "id": "g83"
     },
     {
      "type": "befehl",
      "id": "g84"
     },
     {
      "type": "programm",
      "titel": "Programmbeispiel",
      "code": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-12 V2 W10 (BOHRZYKLUS)\nG79 X20 Y20 Z0\nG79 X80 Y20 Z0\nG0 Z50\nM30",
      "zeigen": false,
      "auto": true
     }
    ]
   },
   {
    "id": "k7b",
    "type": "aufgabe",
    "t": "Bohrzyklus definieren",
    "ref": [
     "g81"
    ],
    "task": {
     "q": "Definiere den Bohrzyklus: 15 mm tief, Sicherheitsabstand 2 mm, Rückzugsebene Z10.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT2 M6\nS2000 F150 M3",
     "post": "G79 X30 Y40 Z0\nG79 X70 Y40 Z0\nG0 Z50\nM30",
     "sol": "G81 ZI-15 V2 W10",
     "need": [
      [
       "\\bG81\\b",
       "Bohren: G81."
      ]
     ],
     "hint": "G81 ZI-15 V2 W10"
    },
    "blocks": []
   },
   {
    "id": "k7m",
    "type": "info",
    "t": "Bohrbilder: mehrere Aufrufe auf einmal",
    "blocks": [
     {
      "type": "text",
      "html": "<p>Oft liegen viele gleiche Bohrungen in einem regelmäßigen Muster – in einer Reihe, als Gitter oder auf einem <b>Lochkreis</b>. Statt jede Bohrung mit G79 einzeln aufzurufen, gibt es Aufrufe für ganze Bohrbilder:</p>\n<table class=\"lpar\"><tr><td>G76</td><td>Aufrufe auf einer Geraden (auch Rahmen oder Gitter)</td></tr>\n<tr><td>G77</td><td>Aufrufe auf einem Lochkreis</td></tr>\n<tr><td>G78</td><td>ein Aufruf an einem polar bemaßten Punkt</td></tr></table>\n<p>Beim Lochkreis wird der <b>Teilungswinkel</b> aus der Anzahl berechnet: 6 Bohrungen gleichmäßig verteilt → 360° / 6 = 60°. Der <b>Startwinkel</b> <code>AN</code> wird von der X-Achse gegen den Uhrzeigersinn gemessen.</p>\n<p>Diese Aufrufe funktionieren mit jedem Zyklus – auch mit Taschen.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g76",
      "titel": "G76 – Zyklusaufruf auf einer Geraden",
      "html": "<p><code>G76</code> ruft den Zyklus mehrfach auf einer <b>Geraden</b> auf: <code>X Y</code> ist der erste Punkt, <code>AS</code> die Richtung, <code>D</code> der Abstand der Punkte und <code>O</code> ihre Anzahl, <code>Z</code> die Oberfläche.</p>\n<p>Mit <code>Q1</code> entsteht ein Rahmen, mit <code>Q2</code> ein Gitter; die zweite Richtung wird dann mit <code>AI DI OI</code> angegeben.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g77",
      "titel": "G77 – Zyklusaufruf auf einem Lochkreis",
      "html": "<p><code>G77</code> ruft den Zyklus auf einem <b>Lochkreis</b> auf: Mittelpunkt <code>IA JA</code>, Radius <code>R</code>, Startwinkel <code>AN</code>, Teilungswinkel <code>AI</code> (oder Endwinkel <code>AP</code>), Anzahl <code>O</code>, Oberfläche <code>Z</code>.</p>\n<p>Mit <code>Q1</code> wird die Zyklusgeometrie mitgedreht, <code>RI OI</code> erzeugen konzentrische Kreise.</p>\n<p><code>H</code> legt die Rückfahrt fest: <code>H1</code> (Standard) zwischen den Positionen auf die Sicherheitsebene, <code>H2</code> auf die Rückzugsebene, <code>H3</code> wie H1, aber auf dem <b>Teilkreis</b> zur nächsten Position – z. B. um einen Zapfen herum. Der Vorschub dafür ist <code>FP</code>, sonst F.</p>"
     },
     {
      "type": "erklaerung",
      "id": "g78",
      "titel": "G78 – Zyklusaufruf an einem Polarpunkt",
      "html": "<p><code>G78</code> ruft den Zyklus an einem <b>polar bemaßten Punkt</b> auf: Pol <code>IA JA</code> (oder inkremental <code>I J</code>), Abstand <code>RP</code>, Winkel <code>AP</code>, dazu <code>Z</code> für die Oberfläche.</p>"
     },
     {
      "type": "ueberschrift",
      "stil": "abschnitt",
      "text": "Die Befehle im Einzelnen"
     },
     {
      "type": "befehl",
      "id": "g76"
     },
     {
      "type": "befehl",
      "id": "g77"
     },
     {
      "type": "befehl",
      "id": "g78"
     },
     {
      "type": "programm",
      "titel": "Programmbeispiel",
      "code": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-12 V2 W10\nG76 X15 Y12 Z0 AS0 D20 O4 (VIER BOHRUNGEN IN EINER REIHE)\nG77 IA60 JA50 R18 AN0 AI90 O4 Z0 (LOCHKREIS MIT 4 BOHRUNGEN)\nG0 Z50\nM30",
      "zeigen": false,
      "auto": true
     }
    ]
   },
   {
    "id": "k7c",
    "type": "aufgabe",
    "t": "Lochkreis aufrufen",
    "ref": [
     "g77"
    ],
    "task": {
     "q": "Rufe den Bohrzyklus auf einem Lochkreis auf: Mitte X50 Y40, Radius 25, 6 Bohrungen gleichmäßig verteilt, erste bei 0°. Oberfläche Z0.",
     "ctx": "%1 (TUTORIAL)\nG17 G54 G90 G94\nT2 M6\nS2000 F150 M3\nG81 ZI-10 V2 W10",
     "post": "G0 Z50\nM30",
     "sol": "G77 IA50 JA40 R25 AN0 AI60 O6 Z0",
     "need": [
      [
       "\\bG77\\b",
       "Lochkreis: G77."
      ]
     ],
     "hint": "360° / 6 = 60° Teilungswinkel."
    },
    "blocks": []
   },
   {
    "id": "k7p",
    "type": "projekt",
    "t": "Abschlussprojekt: Flanschplatte",
    "ref": [
     "aufbau",
     "tm6",
     "g73",
     "g79",
     "g81",
     "g77"
    ],
    "zeichnung": {
     "dims": [
      [
       50,
       40,
       65,
       40,
       0,
       "R15"
      ],
      [
       50,
       40,
       74.2,
       54,
       0,
       "R28"
      ],
      [
       0,
       40,
       50,
       40,
       -34,
       "50"
      ],
      [
       100,
       0,
       100,
       40,
       -6,
       "40"
      ]
     ],
     "notes": [
      "Kreistasche R15, Tiefe 5",
      "6 × Ø8 durch, Lochkreis R28, erste Bohrung 30°",
      "T1 Schaftfräser Ø10, T2 Spiralbohrer Ø8"
     ]
    },
    "task": {
     "mode": "cut",
     "q": "Schreibe das komplette Programm für die Flanschplatte.",
     "ctx": "",
     "sol": "%2 (FLANSCHPLATTE)\nG17 G54 G90 G94\nT1 M6\nS3000 F300 M3\nG73 ZI-5 R15 D2.5 V2 W10 H1\nG79 X50 Y40 Z0\nT2 M6\nS2000 F150 M3\nG81 ZI-22 V2 W10\nG77 IA50 JA40 R28 AN30 AI60 O6 Z0\nG0 Z50\nM30",
     "need": [
      [
       "\\bT1\\b",
       "Die Tasche mit T1 fräsen."
      ],
      [
       "\\bT2\\b",
       "Die Bohrungen mit T2 bohren."
      ],
      [
       "\\bM30\\b",
       "Das Programm muss mit M30 enden."
      ]
     ],
     "hint": "Aufbau: Kopf mit %, G17 G54 G90 G94 – T1 M6, S/F/M3, G73 + G79 – T2 M6, S/F/M3, G81 + G77 – G0 Z50, M30."
    },
    "blocks": [
     {
      "type": "text",
      "html": "<p>Zum Abschluss schreibst du ein <b>komplettes Programm</b> – vom Programmkopf bis M30:</p>\n<p>1. Mit dem Schaftfräser <b>T1</b> (S3000, F300) eine <b>Kreistasche</b> R15, 5 mm tief, in der Mitte X50 Y40.<br>2. Mit dem Spiralbohrer <b>T2</b> (S2000, F150) <b>6 Durchgangsbohrungen</b> (ZI-22) auf einem Lochkreis R28 um die Mitte, erste Bohrung bei 30°.</p>"
     }
    ]
   }
  ]
 }
];
const KURS_META = {"id": "grundkurs", "titel": "Grundkurs PAL-Fräsen", "beschreibung": "Vom ersten Satz bis zum kompletten Programm nach Zeichnung – 7 Kapitel mit Erklärungen, Aufgaben und Projekten.", "autor": "Patrick Tschorn"};
if (typeof module !== 'undefined') module.exports = KURS;
