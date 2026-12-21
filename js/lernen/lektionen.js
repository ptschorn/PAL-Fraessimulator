/* ===== Befehle: Erklärung, Adressen, Beispiele und Übung je Befehl – AUTOMATISCH ERZEUGT, nicht von Hand bearbeiten =====
   Quelle: befehle/befehle.json (bearbeiten im Editor unter „Befehle“), erzeugt mit: python tools/befehle.py
   Aufbau eines Befehls:
     { id, g: Gruppe, k: Kurzzeichen, t: Titel, s: Kurzbeschreibung, d: ausführliche Erklärung (HTML),
       p: [[Adresse, Bedeutung, 'Pflicht' | 'optional' | 'eine davon' | ''], …], m?: Merke,
       ex: Beispielprogramm  oder  exs: [{ t, note, code }, …] (mehrere Beispiele),
       task: { q, ctx, sol, post, hint, need?: [[Muster, Meldung], …], state?: [...] } } */
const LESSONS = [
 {
  "g": "Grundlagen",
  "id": "aufbau",
  "k": "%  N  M30",
  "t": "Aufbau eines PAL-Programms",
  "d": "<p>Ein CNC-Programm besteht aus <b>Sätzen</b> – ein Satz pro Zeile. Jeder Satz enthält <b>Wörter</b>: ein Adressbuchstabe und eine Zahl, z. B. <code>G1</code>, <code>X20</code>, <code>F300</code>.</p>\n<p>Die erste Zeile ist der <b>Programmkopf</b> mit <code>%</code> und Programmnummer, dahinter ein Kommentar in Klammern. Am Ende steht <code>M30</code>. Satznummern <code>N10</code>, <code>N20</code> … sind freiwillig, werden aber für Sprünge mit G23 gebraucht.</p>\n<p>Die meisten Befehle sind <b>modal (selbsthaltend)</b>: <code>G1</code> oder <code>F300</code> gelten so lange, bis sie überschrieben werden. Deshalb muss man <code>G1</code> nicht in jeden Satz schreiben.</p>\n<p>Koordinaten beziehen sich auf den <b>Werkstücknullpunkt W</b>. In allen Übungen liegt er links vorne auf der Oberseite des Rohteils 100 × 80 × 20 mm: X nach rechts, Y nach hinten, Z nach oben – im Material ist Z also negativ.</p>",
  "p": [
   [
    "%1",
    "Programmkopf mit Programmnummer",
    "Pflicht"
   ],
   [
    "N…",
    "Satznummer (freiwillig)",
    "optional"
   ],
   [
    "( … ) / ;",
    "Kommentar",
    "optional"
   ],
   [
    "G…",
    "Wegbedingung: wie verfahren wird",
    ""
   ],
   [
    "M…",
    "Zusatzfunktion: Spindel, Kühlmittel, Ende",
    ""
   ],
   [
    "X Y Z",
    "Koordinaten",
    ""
   ],
   [
    "M30",
    "Programmende",
    "Pflicht"
   ]
  ],
  "m": "Ein Satz = eine Zeile. Modale Befehle gelten weiter, bis ein anderer Befehl derselben Gruppe kommt.",
  "ex": "%10 (ERSTES PROGRAMM)\nN10 G17 G54 G90 G94 (EBENE, NULLPUNKT, ABSOLUT, MM/MIN)\nN20 T1 M6 (SCHAFTFRAESER D10 EINWECHSELN)\nN30 S3000 F300 M3 (DREHZAHL, VORSCHUB, SPINDEL RECHTS)\nN40 G0 X20 Y20 Z2 (EILGANG UEBER DEN STARTPUNKT)\nN50 G1 Z-2 (EINTAUCHEN)\nN60 X80 (G1 GILT WEITER)\nN70 Y60\nN80 G0 Z50\nN90 M30 (PROGRAMMENDE)",
  "task": {
   "q": "Dem Programm fehlt der letzte Satz. Ergänze das Programmende.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50",
   "post": "",
   "sol": "M30",
   "need": [
    [
     "\\bM30\\b",
     "Das Programmende heißt M30."
    ]
   ],
   "hint": "Eine Zusatzfunktion (M) mit der Nummer 30."
  },
  "s": "So ist ein PAL-Programm aufgebaut: Programmkopf, Sätze aus einzelnen Wörtern und Programmende."
 },
 {
  "g": "Wegbedingungen",
  "id": "g0",
  "k": "G0",
  "t": "G0 – Eilgang",
  "d": "<p><code>G0</code> verfährt mit der <b>höchsten Geschwindigkeit</b> der Maschine (Eilgang). Ein Vorschub F wird dabei nicht verwendet.</p>\n<p>Eilgang ist zum <b>Positionieren</b> da: zum Werkzeugwechsel, über den nächsten Bearbeitungspunkt, nach oben aus dem Material. Im Material darf nie im Eilgang gefahren werden – der Simulator meldet dann eine Kollision.</p>\n<p>Mit <code>X Y Z</code> wird der Zielpunkt angegeben. Fehlt eine Achse, bleibt sie stehen. In der Vorschau ist der Eilgang <b>rot gestrichelt</b>.</p>\n<p>Nach PAL 2020 gibt es bei G0 <b>keine Positionierlogik</b> mehr: Mit X, Y und Z in einem Satz fahren alle Achsen gleichzeitig auf einer Geraden. Deshalb in zwei Sätzen programmieren – beim Anfahren erst X/Y, dann Z, beim Wegfahren erst Z, dann X/Y.</p>",
  "p": [
   [
    "X Y Z",
    "Zielpunkt (G90 absolut, G91 inkremental)",
    "mind. eine Achse"
   ],
   [
    "XA XI …",
    "einzelne Achse absolut bzw. inkremental",
    "mind. eine Achse"
   ]
  ],
  "m": "Erst in Z auf sichere Höhe, dann in X/Y – und nur außerhalb des Materials im Eilgang fahren.",
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z50 (UEBER DEN ERSTEN PUNKT)\nG0 Z2 (SICHERHEITSABSTAND)\nG0 X90 Y70 (AM ROHTEIL VORBEI POSITIONIEREN)\nG0 Z50\nM30",
  "task": {
   "q": "Fahre im Eilgang auf den Punkt X30 Y40 Z5.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X0 Y0 Z50",
   "post": "M30",
   "sol": "G0 X30 Y40 Z5",
   "hint": "G0 und danach die drei Koordinaten des Zielpunkts."
  },
  "s": "Verfährt im Eilgang ohne Bearbeitung zum Zielpunkt – nur außerhalb des Materials."
 },
 {
  "g": "Wegbedingungen",
  "id": "g1",
  "k": "G1",
  "t": "G1 – Gerade mit Vorschub",
  "d": "<p><code>G1</code> fährt auf einer <b>Geraden</b> mit dem programmierten <b>Vorschub F</b> zum Zielpunkt. Damit wird zerspant: Eintauchen in Z, Nuten, Konturen.</p>\n<p>Der Vorschub steht im selben oder einem früheren Satz, z. B. <code>F300</code> = 300 mm/min (bei G94). Er ist modal und gilt, bis ein neuer Wert kommt.</p>\n<p>G1 ist der <b>Einschaltzustand</b>: Steht beim Programmstart noch keine Wegbedingung, gilt G1 (mit F0 – also erst einen Vorschub programmieren).</p>\n<p>In der Vorschau sind G1-Bahnen <b>grün</b>; das zerspante Material wird dunkler dargestellt.</p>",
  "p": [
   [
    "X Y Z",
    "Endpunkt der Geraden",
    "mind. eine Achse"
   ],
   [
    "XA XI …",
    "einzelne Achse absolut bzw. inkremental",
    "optional"
   ],
   [
    "D AS",
    "Länge und Winkel (eigene Lektion)",
    "statt Endpunkt"
   ],
   [
    "RN",
    "Rundung (+) / Fase (−) zum nächsten Element",
    "optional"
   ],
   [
    "F",
    "Vorschub in mm/min (modal, gilt weiter)",
    "optional"
   ]
  ],
  "m": "Ohne Vorschub F kann G1 nicht fahren – F einmal setzen, danach gilt er weiter.",
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2\nG1 Z-2 F150 (EINTAUCHEN MIT KLEINEM VORSCHUB)\nG1 X80 Y20 F300\nG1 X80 Y60\nG1 X20 Y20\nG0 Z50\nM30",
  "task": {
   "q": "Fräse mit dem Vorschub F250 eine gerade Nut von der aktuellen Position zum Punkt X80 Y60.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2\nG1 Z-2 F150",
   "post": "G0 Z50\nM30",
   "sol": "G1 X80 Y60 F250",
   "state": [
    "F"
   ],
   "hint": "G1, der Endpunkt X/Y und der neue Vorschub F im selben Satz."
  },
  "s": "Verfährt auf einer Geraden mit Vorschub F – die Grundbewegung beim Fräsen."
 },
 {
  "g": "Wegbedingungen",
  "id": "g1das",
  "k": "G1 D AS",
  "t": "G1 mit Länge D und Winkel AS",
  "d": "<p>Ist der Endpunkt einer Geraden nicht bemaßt, kann sie über ihre <b>Länge D</b> und den <b>Anstiegswinkel AS</b> programmiert werden.</p>\n<p>AS wird von der <b>positiven X-Achse</b> aus gemessen, <b>gegen den Uhrzeigersinn positiv</b>: AS0 nach rechts, AS90 nach hinten (+Y), AS180 nach links.</p>\n<p>Statt D kann auch eine Koordinate angegeben werden, z. B. <code>G1 AS30 X80</code>: Die Steuerung berechnet den fehlenden Y-Wert selbst.</p>",
  "p": [
   [
    "D",
    "Länge der Geraden",
    "eine davon"
   ],
   [
    "AS",
    "Winkel zur X-Achse (Grad, gegen den Uhrzeigersinn positiv)",
    "Pflicht"
   ],
   [
    "X oder Y",
    "statt D: eine Koordinate des Endpunkts",
    "oder D"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2\nG1 D40 AS30 (40 MM UNTER 30 GRAD)\nG1 AS0 X90 (WAAGERECHT BIS X90)\nG1 D30 AS90\nG0 Z50\nM30",
  "task": {
   "q": "Fräse vom Punkt X10 Y10 aus eine 50 mm lange Gerade unter 45° nach rechts hinten.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2",
   "post": "G0 Z50\nM30",
   "sol": "G1 D50 AS45",
   "need": [
    [
     "\\bD",
     "Programmiere die Länge mit D."
    ],
    [
     "\\bAS",
     "Programmiere den Winkel mit AS."
    ]
   ],
   "hint": "G1 mit D (Länge) und AS (Winkel zur X-Achse)."
  },
  "s": "Gerade über ihre Länge D und den Winkel AS statt über den Endpunkt."
 },
 {
  "g": "Wegbedingungen",
  "id": "g2",
  "k": "G2",
  "t": "G2 – Kreis im Uhrzeigersinn",
  "d": "<p><code>G2</code> fräst einen <b>Kreisbogen im Uhrzeigersinn</b> – gesehen von oben auf die XY-Ebene (von +Z).</p>\n<p>Angegeben werden der <b>Endpunkt X Y</b> und der <b>Mittelpunkt</b>. Mit <code>I</code> und <code>J</code> wird der Mittelpunkt <b>inkremental vom Startpunkt</b> aus angegeben: I ist der Abstand in X, J der Abstand in Y – jeweils mit Vorzeichen.</p>\n<p>Beispiel: Start X20 Y40, Mittelpunkt X40 Y40 → <code>I20 J0</code>. Ist ein Wert 0, darf er entfallen: <code>I20</code> genügt. In der Vorschau sind G2-Bögen <b>blau</b>.</p>\n<p>Statt I/J kann der Bogen auch über den <b>Radius R</b> (eigener Eintrag „Kreisbögen mit Radius R“) oder den absoluten Mittelpunkt IA/JA programmiert werden.</p>",
  "p": [
   [
    "X Y",
    "Endpunkt des Bogens",
    "Pflicht"
   ],
   [
    "I J",
    "Mittelpunkt, inkremental vom Startpunkt (ein Wert 0 darf entfallen)",
    "eine davon"
   ],
   [
    "IA JA",
    "Mittelpunkt absolut (statt I J)",
    "eine davon"
   ],
   [
    "R",
    "Radius statt Mittelpunkt (R− für Bogen > 180°, eigene Lektion)",
    "eine davon"
   ],
   [
    "AO",
    "Öffnungswinkel (statt Endpunkt)",
    "optional"
   ],
   [
    "RN",
    "Rundung (+) / Fase (−) zum nächsten Element",
    "optional"
   ],
   [
    "AS",
    "Anstiegswinkel der Verfahrstrecke",
    "optional"
   ]
  ],
  "m": "I und J immer vom Startpunkt des Bogens zum Mittelpunkt messen – nicht vom Nullpunkt.",
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y40 Z2\nG1 Z-2\nG2 X40 Y60 I20 J0 (VIERTELKREIS R20)\nG2 X60 Y40 I0 J-20 (NAECHSTER VIERTELKREIS)\nG0 Z50\nM30",
  "task": {
   "q": "Fräse im Uhrzeigersinn einen Viertelkreis vom Startpunkt X30 Y20 zum Punkt X50 Y40. Der Mittelpunkt liegt bei X50 Y20. Gib den Mittelpunkt mit I und J an.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X30 Y20 Z2\nG1 Z-2",
   "post": "G0 Z50\nM30",
   "sol": "G2 X50 Y40 I20 J0",
   "need": [
    [
     "\\bI",
     "Gib den Mittelpunkt mit I (und J) an."
    ]
   ],
   "hint": "I = 50 − 30, J = 20 − 20."
  },
  "s": "Fräst einen Kreisbogen im Uhrzeigersinn; der Mittelpunkt steht mit I und J vom Startpunkt aus."
 },
 {
  "g": "Wegbedingungen",
  "id": "g3",
  "k": "G3",
  "t": "G3 – Kreis gegen den Uhrzeigersinn",
  "d": "<p><code>G3</code> fräst einen Kreisbogen <b>gegen den Uhrzeigersinn</b> – von oben auf die XY-Ebene gesehen. Die Adressen sind dieselben wie bei G2.</p>\n<p>Angegeben werden der <b>Endpunkt X Y</b> und mit <code>I</code> und <code>J</code> der <b>Mittelpunkt, inkremental vom Startpunkt</b> aus: I ist der Abstand in X, J der Abstand in Y – jeweils mit Vorzeichen.</p>\n<p>Beispiel: Start X60 Y20, Mittelpunkt X40 Y20 → <code>I-20 J0</code>. Mit I/J ist auch ein <b>Vollkreis</b> möglich: Start- und Endpunkt sind dann gleich. G3-Bögen sind in der Vorschau <b>violett</b>.</p>",
  "p": [
   [
    "X Y",
    "Endpunkt des Bogens",
    "Pflicht"
   ],
   [
    "I J",
    "Mittelpunkt, inkremental vom Startpunkt (ein Wert 0 darf entfallen)",
    "eine davon"
   ],
   [
    "IA JA",
    "Mittelpunkt absolut (statt I J)",
    "eine davon"
   ],
   [
    "R",
    "Radius statt Mittelpunkt (R− für Bogen > 180°, eigene Lektion)",
    "eine davon"
   ],
   [
    "AO",
    "Öffnungswinkel (statt Endpunkt)",
    "optional"
   ],
   [
    "RN",
    "Rundung (+) / Fase (−) zum nächsten Element",
    "optional"
   ],
   [
    "AS",
    "Anstiegswinkel der Verfahrstrecke",
    "optional"
   ]
  ],
  "m": "G2 = Uhrzeigersinn, G3 = Gegenuhrzeigersinn – immer von oben betrachtet.",
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X60 Y20 Z2\nG1 Z-2\nG3 X40 Y40 I-20 J0 (VIERTELKREIS R20)\nG3 X20 Y20 I0 J-20 (NAECHSTER VIERTELKREIS)\nG0 Z50\nM30",
  "task": {
   "q": "Fräse gegen den Uhrzeigersinn einen Viertelkreis vom Startpunkt X70 Y30 zum Punkt X50 Y50. Der Mittelpunkt liegt bei X50 Y30. Gib den Mittelpunkt mit I und J an.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X70 Y30 Z2\nG1 Z-2",
   "post": "G0 Z50\nM30",
   "sol": "G3 X50 Y50 I-20 J0",
   "need": [
    [
     "\\bI",
     "Gib den Mittelpunkt mit I (und J) an."
    ]
   ],
   "hint": "I = 50 − 70, J = 30 − 30."
  },
  "s": "Fräst einen Kreisbogen gegen den Uhrzeigersinn; der Mittelpunkt steht mit I und J vom Startpunkt aus."
 },
 {
  "g": "Wegbedingungen",
  "id": "kreisr",
  "k": "G2/G3 R",
  "t": "Kreisbögen mit Radius R",
  "d": "<p>Statt des Mittelpunkts kann bei <code>G2</code> und <code>G3</code> der <b>Radius R</b> angegeben werden. Das ist praktisch, wenn in der Zeichnung nur der Radius bemaßt ist.</p>\n<p>Zwischen Start- und Endpunkt passen zwei Bögen mit demselben Radius. Das Vorzeichen entscheidet: <code>R</code> positiv (bzw. ohne Vorzeichen) wählt den <b>kurzen</b> Bogen bis 180°, <code>R-</code> den <b>langen</b> Bogen über 180°.</p>\n<p>Ein <b>Vollkreis</b> lässt sich mit R nicht programmieren – dafür braucht man I/J. Ist der Radius kleiner als der halbe Abstand Start–Endpunkt, gibt es keinen Bogen; der Simulator meldet dann einen Fehler.</p>",
  "p": [
   [
    "G2 G3",
    "Drehrichtung: im / gegen den Uhrzeigersinn",
    "eine davon"
   ],
   [
    "X Y",
    "Endpunkt des Bogens",
    "Pflicht"
   ],
   [
    "R",
    "Radius: R+ kurzer Bogen ≤ 180°, R− langer Bogen > 180°",
    "Pflicht"
   ]
  ],
  "m": "R+ = kurzer Bogen, R− = langer Bogen. Für einen Vollkreis I/J verwenden.",
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X60 Y20 Z2\nG1 Z-2\nG3 X40 Y40 R20 (KURZER BOGEN, 90 GRAD)\nG3 X60 Y60 R-20 (LANGER BOGEN, 270 GRAD)\nG2 X80 Y40 R20 (IM UHRZEIGERSINN, KURZ)\nG0 Z50\nM30",
  "task": {
   "q": "Fräse gegen den Uhrzeigersinn einen Viertelkreis mit dem Radius 20 mm vom Startpunkt X60 Y20 zum Punkt X40 Y40. Programmiere mit R.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X60 Y20 Z2\nG1 Z-2",
   "post": "G0 Z50\nM30",
   "sol": "G3 X40 Y40 R20",
   "need": [
    [
     "\\bR[+-]?\\d",
     "Programmiere den Radius mit R."
    ]
   ],
   "hint": "Viertelkreis = kurzer Bogen, also R ohne Minus."
  },
  "s": "Kreisbogen mit G2/G3 über den Radius R statt über den Mittelpunkt."
 },
 {
  "g": "Wegbedingungen",
  "id": "kreisvar",
  "k": "IA JA AO",
  "t": "Kreisbögen: IA/JA und Öffnungswinkel AO",
  "d": "<p>Ist der Mittelpunkt <b>absolut</b> bemaßt, schreibt man <code>IA</code> und <code>JA</code> statt I und J – dann muss nichts umgerechnet werden.</p>\n<p>Ist der Endpunkt nicht bekannt, aber der <b>Öffnungswinkel</b> des Bogens, wird er mit <code>AO</code> angegeben. Der Endpunkt X/Y entfällt dann. AO braucht immer einen Mittelpunkt (I/J oder IA/JA).</p>",
  "p": [
   [
    "IA JA",
    "Mittelpunkt absolut",
    "Pflicht"
   ],
   [
    "AO",
    "Öffnungswinkel des Bogens in Grad (statt Endpunkt)",
    "oder X Y"
   ],
   [
    "X Y",
    "Endpunkt (entfällt bei AO)",
    "oder AO"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X30 Y40 Z2\nG1 Z-2\nG2 X70 Y40 IA50 JA40 (HALBKREIS, MITTELPUNKT ABSOLUT)\nG3 IA80 JA40 AO180 (HALBKREIS UEBER DEN OEFFNUNGSWINKEL)\nG0 Z50\nM30",
  "task": {
   "q": "Fräse vom Startpunkt X50 Y20 gegen den Uhrzeigersinn einen Dreiviertelkreis (270°) um den Mittelpunkt X50 Y40. Programmiere mit IA, JA und AO.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X50 Y20 Z2\nG1 Z-2",
   "post": "G0 Z50\nM30",
   "sol": "G3 IA50 JA40 AO270",
   "need": [
    [
     "\\bIA",
     "Gib den Mittelpunkt absolut mit IA/JA an."
    ],
    [
     "\\bAO",
     "Gib den Öffnungswinkel mit AO an."
    ]
   ],
   "hint": "G3, Mittelpunkt IA50 JA40 und AO270 – ohne X/Y."
  },
  "s": "Kreisbogen mit absolutem Mittelpunkt IA JA und Öffnungswinkel AO statt Endpunkt."
 },
 {
  "g": "Wegbedingungen",
  "id": "helix",
  "k": "G2/G3 + Z",
  "t": "Schraubenlinie (Helix)",
  "d": "<p>Wird bei <code>G2</code> oder <code>G3</code> zusätzlich eine <b>Z-Koordinate</b> programmiert, fährt das Werkzeug auf einer <b>Schraubenlinie</b>: Während es den Kreis fährt, verändert sich Z gleichmäßig.</p>\n<p>So taucht ein Fräser schonend ins Material ein, statt senkrecht zu bohren. Mit Start- gleich Endpunkt in X/Y entsteht ein voller Umlauf.</p>",
  "p": [
   [
    "X Y",
    "Endpunkt in der Ebene",
    "Pflicht"
   ],
   [
    "I J",
    "Mittelpunkt",
    "Pflicht"
   ],
   [
    "Z",
    "Endtiefe am Ende des Bogens",
    "Pflicht"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X60 Y40 Z2\nG1 Z0 F200\nG3 X60 Y40 I-10 J0 Z-2 (1. UMLAUF)\nG3 X60 Y40 I-10 J0 Z-4 (2. UMLAUF)\nG3 X60 Y40 I-10 J0 (BODEN AUSFRAESEN)\nG0 Z50\nM30",
  "task": {
   "q": "Tauche auf einer Schraubenlinie ein: ein voller Umlauf gegen den Uhrzeigersinn um den Mittelpunkt X50 Y40 (Start X60 Y40), dabei von Z0 auf Z-3.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X60 Y40 Z2\nG1 Z0 F200",
   "post": "G0 Z50\nM30",
   "sol": "G3 X60 Y40 I-10 J0 Z-3",
   "need": [
    [
     "\\bZ",
     "Für die Schraubenlinie gehört Z in den Kreissatz."
    ]
   ],
   "hint": "Endpunkt = Startpunkt, I = −10, J = 0, dazu Z-3."
  },
  "s": "Kreisbogen mit gleichzeitiger Bewegung in Z – zum Eintauchen auf einer Schraubenlinie."
 },
 {
  "g": "Wegbedingungen",
  "id": "rnp",
  "k": "RN+",
  "t": "RN+ – Verrundung zwischen zwei Elementen",
  "d": "<p>Mit <code>RN</code> mit positivem Wert wird die Ecke am <b>Ende eines Satzes</b> zum nächsten Konturelement <b>verrundet</b>. Der Wert ist der Rundungsradius.</p>\n<p>Programmiert wird die <b>theoretische Ecke</b> – die Steuerung berechnet die Übergänge selbst. RN steht in dem Satz, der zur Ecke hinführt. Es geht bei G1, G2, G3 und G11–G13, nur in der Ebene G17.</p>",
  "p": [
   [
    "RN+…",
    "Rundungsradius zum nächsten Element (Pluszeichen darf fehlen)",
    "Pflicht"
   ],
   [
    "X Y",
    "theoretischer Eckpunkt",
    "Pflicht"
   ]
  ],
  "m": "RN steht im Satz vor der Ecke und wirkt zwischen diesem und dem nächsten Element.",
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2 F200\nG1 X80 Y10 RN10\nG1 X80 Y70 RN10\nG1 X10 Y70 RN10\nG1 X10 Y10\nG0 Z50\nM30",
  "task": {
   "q": "Die Ecke bei X60 Y10 soll mit dem Radius 8 mm verrundet werden. Schreibe den Satz, der zur Ecke X60 Y10 fährt.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2 F200",
   "post": "G1 X60 Y50\nG0 Z50\nM30",
   "sol": "G1 X60 Y10 RN8",
   "need": [
    [
     "\\bRN\\+?\\d",
     "Die Rundung wird mit RN (positiv) programmiert."
    ]
   ],
   "hint": "G1 zum Eckpunkt X60 Y10 und RN8 im selben Satz."
  },
  "s": "Fügt zwischen zwei Elementen eine Rundung mit dem Radius RN ein."
 },
 {
  "g": "Wegbedingungen",
  "id": "rnm",
  "k": "RN−",
  "t": "RN− – Fase zwischen zwei Elementen",
  "d": "<p>Ein <b>negativer</b> RN-Wert erzeugt an der Ecke eine <b>Fase</b>. Der Betrag ist die Fasenlänge entlang der beiden Kanten (bei 90°-Ecken: Fase 5 × 45° bei <code>RN-5</code>).</p>\n<p>Auch hier wird die theoretische Ecke programmiert; RN− steht im Satz, der zur Ecke führt.</p>",
  "p": [
   [
    "RN-…",
    "Fase zum nächsten Element",
    "Pflicht"
   ],
   [
    "X Y",
    "theoretischer Eckpunkt",
    "Pflicht"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2 F200\nG1 X80 Y10 RN-8\nG1 X80 Y70 RN-8\nG1 X10 Y70\nG0 Z50\nM30",
  "task": {
   "q": "An der Ecke X60 Y10 soll eine Fase von 5 mm entstehen. Schreibe den Satz zur Ecke X60 Y10.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2 F200",
   "post": "G1 X60 Y50\nG0 Z50\nM30",
   "sol": "G1 X60 Y10 RN-5",
   "need": [
    [
     "\\bRN-\\d",
     "Die Fase wird mit negativem RN programmiert."
    ]
   ],
   "hint": "Wie die Rundung, aber mit Minus: RN-5."
  },
  "s": "Fügt zwischen zwei Elementen eine Fase mit der Länge RN ein."
 },
 {
  "g": "Wegbedingungen",
  "id": "g9091",
  "k": "G90 G91",
  "t": "G90 / G91 – Absolutmaß und Kettenmaß",
  "d": "<p><code>G90</code> (Standard): Alle Koordinaten beziehen sich auf den <b>Werkstücknullpunkt</b>.</p>\n<p><code>G91</code>: Koordinaten sind <b>Abstände vom aktuellen Punkt</b> (Kettenmaß, inkremental). <code>G91 G1 X20</code> fährt 20 mm nach rechts – egal wo das Werkzeug steht.</p>\n<p>Einzelne Achsen lassen sich unabhängig davon festlegen: <code>XA</code>, <code>YA</code>, <code>ZA</code> sind immer absolut, <code>XI</code>, <code>YI</code>, <code>ZI</code> immer inkremental. Beide Befehle G90/G91 sind modal – nach G91 also wieder auf G90 zurückschalten.</p>",
  "p": [
   [
    "G90",
    "Absolutmaß (Bezug Werkstücknullpunkt)",
    ""
   ],
   [
    "G91",
    "Kettenmaß (Bezug aktueller Punkt)",
    ""
   ],
   [
    "XA YA ZA",
    "diese Achse absolut",
    "optional"
   ],
   [
    "XI YI ZI",
    "diese Achse inkremental",
    "optional"
   ]
  ],
  "m": "Nach einem Abschnitt in G91 immer wieder G90 programmieren.",
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2\nG1 Z-2\nG91 G1 X30 (30 MM NACH RECHTS)\nG1 Y20 (20 MM NACH HINTEN)\nG90 G1 X20 Y20 (ZURUECK, ABSOLUT)\nG1 XI10 YA60 (X INKREMENTAL, Y ABSOLUT)\nG0 Z50\nM30",
  "task": {
   "q": "Fahre von der aktuellen Position mit G1 im Kettenmaß 20 mm nach rechts und 10 mm nach hinten. Schalte danach wieder auf Absolutmaß.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X30 Y20 Z2\nG1 Z-2",
   "post": "G1 X80 Y20\nG0 Z50\nM30",
   "sol": "G91 G1 X20 Y10\nG90",
   "need": [
    [
     "\\bG91\\b",
     "Benutze das Kettenmaß G91."
    ],
    [
     "\\bG90\\b",
     "Schalte danach mit G90 auf Absolutmaß zurück."
    ]
   ],
   "hint": "Zwei Sätze: G91 G1 X… Y… und danach G90."
  },
  "s": "Legt fest, ob Koordinaten vom Nullpunkt (G90) oder vom letzten Punkt (G91) gemessen werden."
 },
 {
  "g": "Wegbedingungen",
  "id": "g7071",
  "k": "G70 G71",
  "t": "G70 / G71 – Maße in Zoll oder Millimeter",
  "d": "<p><code>G71</code> ist die Grundeinstellung: Alle Maße und Vorschübe gelten in <b>Millimeter</b>. Mit <code>G70</code> werden sie in <b>Zoll</b> (inch) angegeben: 1 Zoll = 25,4 mm.</p>\n<p>Beide Befehle sind modal. Nach <code>G70</code> gelten auch Vorschub (Zoll/min), Radien und Zyklusmaße in Zoll – bis <code>G71</code> zurückschaltet. Winkel, Drehzahl und Zeiten bleiben unverändert.</p>\n<p>Der Simulator rechnet intern in mm. Die Positionsanzeige zeigt deshalb auch nach G70 Millimeter.</p>",
  "p": [
   [
    "G70",
    "Maße in Zoll (inch)",
    ""
   ],
   [
    "G71",
    "Maße in Millimeter (Grundeinstellung)",
    ""
   ]
  ],
  "m": "Zoll mal 25,4 ergibt Millimeter. Nach einem Programmteil in Zoll mit G71 zurückschalten.",
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG70 (AB HIER ZOLL)\nG0 X1 Y1 Z0.1 (X 25,4 MM, Y 25,4 MM)\nG1 Z-0.04 F12 (12 ZOLL/MIN = 305 MM/MIN)\nG1 X3\nG1 Y2\nG0 Z0.2\nG71 (WIEDER MILLIMETER)\nG0 Z50\nM30",
  "task": {
   "q": "Schalte auf Maße in Zoll um und fahre im Eilgang auf X1 Y2 Z0.1 (Zoll).",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
   "post": "G71\nG0 Z50\nM30",
   "sol": "G70\nG0 X1 Y2 Z0.1",
   "need": [
    [
     "\\bG70\\b",
     "Zoll werden mit G70 eingeschaltet."
    ]
   ],
   "hint": "Erst G70, dann G0 mit den Zollwerten."
  },
  "s": "Legt fest, ob Maße in Zoll (G70) oder Millimeter (G71) gelten."
 },
 {
  "g": "Wegbedingungen",
  "id": "g1011",
  "k": "G10 G11",
  "t": "G10 / G11 – Polarkoordinaten",
  "d": "<p>Bei Teilen mit Winkeln und Radien ist es oft einfacher, Punkte <b>polar</b> anzugeben: über einen <b>Pol</b>, den <b>Abstand RP</b> und den <b>Winkel AP</b>.</p>\n<p><code>G10</code> fährt polar im Eilgang, <code>G11</code> polar mit Vorschub auf einer Geraden. Der Pol wird mit <code>IA JA</code> (absolut) oder <code>I J</code> (inkremental zur Werkzeugposition) gesetzt und bleibt gespeichert.</p>\n<p>AP ist der Winkel zur X-Achse, gegen den Uhrzeigersinn positiv. Mit <code>AI</code> wird der Winkel inkremental zum letzten Punkt angegeben.</p>",
  "p": [
   [
    "IA JA",
    "Pol absolut",
    "optional"
   ],
   [
    "I J",
    "Pol inkremental zur Werkzeugposition",
    "optional"
   ],
   [
    "RP",
    "Polarradius (Abstand zum Pol)",
    "Pflicht"
   ],
   [
    "AP",
    "Polarwinkel absolut",
    "eine davon"
   ],
   [
    "AI",
    "Polarwinkel inkremental",
    "eine davon"
   ],
   [
    "Z",
    "Höhe (bei G10)",
    "optional"
   ],
   [
    "RN",
    "Rundung (+) / Fase (−) zum nächsten Element (G11)",
    "optional"
   ]
  ],
  "m": "Der Pol bleibt gespeichert – er muss nur einmal angegeben werden.",
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG10 IA50 JA40 RP30 AP0 Z2 (POL SETZEN, ERSTER ECKPUNKT)\nG1 Z-2\nG11 RP30 AP60 (SECHSECK UM DEN POL)\nG11 RP30 AP120\nG11 RP30 AP180\nG11 RP30 AP240\nG11 RP30 AP300\nG11 RP30 AP360\nG0 Z50\nM30",
  "task": {
   "q": "Fräse mit Vorschub polar zum Punkt mit dem Abstand 25 mm und dem Winkel 90° um den Pol X50 Y40.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X75 Y40 Z2\nG1 Z-2",
   "post": "G0 Z50\nM30",
   "sol": "G11 IA50 JA40 RP25 AP90",
   "need": [
    [
     "\\bG11\\b",
     "Mit Vorschub polar fahren: G11."
    ]
   ],
   "hint": "G11 mit Pol IA/JA, RP und AP."
  },
  "s": "Verfährt über Polarkoordinaten: Abstand RP und Winkel AP um einen Pol."
 },
 {
  "g": "Wegbedingungen",
  "id": "g1213",
  "k": "G12 G13",
  "t": "G12 / G13 – Kreis um den Pol",
  "d": "<p><code>G12</code> fährt einen Kreisbogen <b>um den Pol im Uhrzeigersinn</b>, <code>G13</code> <b>gegen den Uhrzeigersinn</b>. Der Pol ist dabei der Kreismittelpunkt, der Radius ergibt sich aus dem Abstand des Werkzeugs zum Pol.</p>\n<p>Angegeben wird nur der <b>Endwinkel AP</b> (absolut) oder der <b>überstrichene Winkel AI</b> (inkremental). Der Pol wird wie bei G10/G11 mit IA JA gesetzt oder bleibt vom vorherigen Satz erhalten.</p>",
  "p": [
   [
    "IA JA",
    "Pol = Kreismittelpunkt",
    "Pflicht"
   ],
   [
    "AP",
    "Endwinkel absolut",
    "eine davon"
   ],
   [
    "AI",
    "Winkel inkremental",
    "eine davon"
   ],
   [
    "RP",
    "Radius (optional)",
    "optional"
   ],
   [
    "RN",
    "Rundung (+) / Fase (−) zum nächsten Element",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X80 Y40 Z2\nG1 Z-2\nG13 IA50 JA40 AP180 (HALBKREIS GEGEN DEN UHRZEIGERSINN)\nG12 AP90 (ZURUECK IM UHRZEIGERSINN BIS 90 GRAD)\nG0 Z50\nM30",
  "task": {
   "q": "Fräse gegen den Uhrzeigersinn um den Pol X50 Y40 bis zum Winkel 180°.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X80 Y40 Z2\nG1 Z-2",
   "post": "G0 Z50\nM30",
   "sol": "G13 IA50 JA40 AP180",
   "need": [
    [
     "\\bG13\\b",
     "Gegen den Uhrzeigersinn um den Pol: G13."
    ]
   ],
   "hint": "G13, Pol IA50 JA40, Endwinkel AP180."
  },
  "s": "Fräst einen Kreisbogen um den Pol, angegeben über Endwinkel und Radius."
 },
 {
  "g": "Wegbedingungen",
  "id": "g4",
  "k": "G4",
  "t": "G4 – Verweilzeit",
  "d": "<p><code>G4</code> lässt die Achsen für eine bestimmte Zeit <b>stehen</b>, die Spindel dreht weiter. Die Zeit steht unter der Adresse <code>U</code> in Sekunden.</p>\n<p>Typisch ist das Verweilen am <b>Bohrungsgrund</b> oder beim Senken, damit der Grund sauber freigeschnitten wird.</p>",
  "p": [
   [
    "U",
    "Verweilzeit in Sekunden",
    "Pflicht"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT7 M6 (NC-ANBOHRER)\nS2000 F150 M3\nG0 X50 Y40 Z2\nG1 Z-3\nG4 U2 (2 SEKUNDEN VERWEILEN)\nG0 Z50\nM30",
  "task": {
   "q": "Lass das Werkzeug am Bohrungsgrund 1,5 Sekunden verweilen.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT7 M6\nS2000 F150 M3\nG0 X50 Y40 Z2\nG1 Z-3",
   "post": "G0 Z50\nM30",
   "sol": "G4 U1.5",
   "state": [
    "dwell"
   ],
   "hint": "G4 mit der Adresse U."
  },
  "s": "Wartet U Sekunden an der aktuellen Position, z. B. am Bohrungsgrund."
 },
 {
  "g": "Wegbedingungen",
  "id": "g9",
  "k": "G9",
  "t": "G9 – Genauhalt",
  "d": "<p>An Ecken bremst die Steuerung normalerweise nicht vollständig ab, die Ecke wird leicht „überschliffen“. <code>G9</code> erzwingt einen <b>Genauhalt</b>: Die Achsen fahren exakt auf den Endpunkt, bevor der nächste Satz beginnt.</p>\n<p>G9 wirkt <b>nur in dem Satz</b>, in dem es steht (satzweise). Im Simulator hat es keine sichtbare Wirkung.</p>",
  "p": [
   [
    "G9",
    "Genauhalt am Ende dieses Satzes",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2\nG9 G1 X80 (SCHARFE ECKE BEI X80)\nG1 Y70\nG0 Z50\nM30",
  "task": {
   "q": "Die Ecke am Ende des Satzes nach X80 soll scharf werden. Schreibe den Satz G1 X80 mit Genauhalt.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2",
   "post": "G1 Y70\nG0 Z50\nM30",
   "sol": "G9 G1 X80",
   "need": [
    [
     "\\bG9\\b",
     "Der Genauhalt heißt G9."
    ]
   ],
   "hint": "G9 zusätzlich in den Satz schreiben."
  },
  "s": "Fährt die Ecke am Satzende exakt an, statt sie zu verschleifen.",
  "m": "Ohne G9 wird die Ecke leicht verschliffen."
 },
 {
  "g": "Wegbedingungen",
  "id": "g14",
  "k": "G14",
  "t": "G14 – Werkzeugwechselpunkt anfahren",
  "d": "<p><code>G14</code> fährt im Eilgang zum <b>Werkzeugwechselpunkt</b> der Maschine. Mit <code>H</code> wird die Reihenfolge der Achsen gewählt:</p>\n<p><code>H1</code> (Standard, auch ohne H): erst Z hoch, dann X/Y. <code>H2</code>: erst X/Y, dann Z. <code>H0</code>: alle Achsen gleichzeitig.</p>\n<p>H1 ist die sichere Wahl, weil das Werkzeug zuerst aus dem Werkstück herausfährt.</p>",
  "p": [
   [
    "H1",
    "erst Z, dann X/Y (Standard)",
    "optional"
   ],
   [
    "H2",
    "erst X/Y, dann Z",
    "optional"
   ],
   [
    "H0",
    "alle Achsen gleichzeitig",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X50 Y40 Z2\nG1 Z-2\nG1 X80\nG0 Z5\nG14 (ERST Z, DANN X/Y)\nM30",
  "task": {
   "q": "Das Werkzeug steht bereits frei über dem Werkstück. Fahre den Werkzeugwechselpunkt so an, dass zuerst X/Y und danach Z verfahren werden.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X50 Y40 Z2\nG1 Z-2\nG1 X80\nG0 Z5",
   "post": "M30",
   "sol": "G14 H2",
   "need": [
    [
     "\\bG14\\b",
     "Der Werkzeugwechselpunkt wird mit G14 angefahren."
    ]
   ],
   "hint": "G14 mit H2."
  },
  "s": "Fährt den Werkzeugwechselpunkt an – mit der Reihenfolge der Achsen nach H."
 },
 {
  "g": "Wegbedingungen",
  "id": "ebenen",
  "k": "G17 G18 G19",
  "t": "G17 / G18 / G19 – Bearbeitungsebene",
  "d": "<p>Die Ebene legt fest, in welchen zwei Achsen Kreise, Radiuskorrektur und Polarkoordinaten wirken.</p>\n<p><code>G17</code>: XY-Ebene (Standard, Draufsicht). <code>G18</code>: ZX-Ebene – Kreismittelpunkt mit <code>K</code> (Z) und <code>I</code> (X). <code>G19</code>: YZ-Ebene – Mittelpunkt mit <code>J</code> und <code>K</code>.</p>\n<p>Radiuskorrektur, RN und Polarkoordinaten funktionieren nur in G17. Nach einer Bearbeitung in G18/G19 deshalb wieder <code>G17</code> wählen.</p>",
  "p": [
   [
    "G17",
    "Ebene XY",
    ""
   ],
   [
    "G18",
    "Ebene ZX, Mittelpunkt K I",
    ""
   ],
   [
    "G19",
    "Ebene YZ, Mittelpunkt J K",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT3 M6 (RADIUSFRAESER D6)\nS4000 F300 M3\nG0 X20 Y40 Z5\nG1 Z0\nG18 G2 X30 Z-10 I10 K0 (BOGEN IN DER ZX-EBENE)\nG1 X70\nG17 (ZURUECK IN DIE XY-EBENE)\nG0 Z50\nM30",
  "task": {
   "q": "Nach dem Bogen in der ZX-Ebene folgt eine Polarbewegung. Stelle vorher wieder die Standardebene ein.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT3 M6\nS4000 F300 M3\nG0 X20 Y40 Z5\nG1 Z0\nG18 G2 X30 Z-10 I10 K0\nG1 X40",
   "post": "G11 IA50 JA40 RP10 AP90\nG0 Z50\nM30",
   "sol": "G17",
   "need": [
    [
     "\\bG17\\b",
     "Die XY-Ebene heißt G17."
    ]
   ],
   "hint": "Die XY-Ebene."
  },
  "s": "Wählt die Ebene, in der Kreise, Radiuskorrektur und Zyklen wirken."
 },
 {
  "g": "Fräserradiuskorrektur",
  "id": "g4142",
  "k": "G41 G42",
  "t": "G41 / G42 – Fräserradiuskorrektur",
  "d": "<p>Programmiert wird die <b>Kontur des Werkstücks</b>. Damit sie maßhaltig wird, muss der Fräsermittelpunkt um den Fräserradius versetzt fahren. Das übernimmt die Radiuskorrektur.</p>\n<p><code>G41</code>: Werkzeug fährt <b>links</b> der Kontur, <code>G42</code>: <b>rechts</b> der Kontur – jeweils <b>in Vorschubrichtung</b> gesehen. Mit M3 ergibt G41 Gleichlauffräsen: außen im Uhrzeigersinn umfahren, innen gegen den Uhrzeigersinn.</p>\n<p>Im Satz mit G41/G42 steht der <b>erste Konturpunkt</b>. Die Korrektur bleibt aktiv, bis sie mit <code>G40</code> abgewählt wird. Mit <code>TR</code> kann ein Korrekturwert zum Radius addiert werden (z. B. für ein Aufmaß).</p>",
  "p": [
   [
    "G41",
    "Werkzeug links der Kontur",
    ""
   ],
   [
    "G42",
    "Werkzeug rechts der Kontur",
    ""
   ],
   [
    "X Y",
    "erster Konturpunkt",
    "Pflicht"
   ],
   [
    "TR",
    "Korrekturwert zum Werkzeugradius",
    "optional"
   ],
   [
    "Z",
    "Frästiefe",
    "optional"
   ],
   [
    "G45 G46 G47",
    "tangential anfahren mit DL bzw. RR (eigene Lektionen)",
    "optional"
   ],
   [
    "WV",
    "Sicherheitsebene",
    "optional"
   ],
   [
    "O1 / O2",
    "erst zustellen / Zustellung beim Anfahren",
    "optional"
   ]
  ],
  "m": "Links/rechts immer in Fahrtrichtung betrachten. Programmiert wird die Werkstückkontur (gelb), der Fräser fährt um seinen Radius versetzt daneben.",
  "exs": [
   {
    "t": "G41 – Außenkontur im Uhrzeigersinn",
    "note": "Fräser links der Kontur, also außen. Gleichlauf – die übliche Wahl für Außenkonturen.",
    "code": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2 F150\nG41 G1 X20 Y20 F300 (KORREKTUR LINKS, 1. KONTURPUNKT)\nG1 Y60 (IM UHRZEIGERSINN: NACH HINTEN ...)\nG1 X80 (... NACH RECHTS ...)\nG1 Y20 (... NACH VORN ...)\nG1 X20 (... NACH LINKS)\nG40 G1 X10 Y10 (KORREKTUR AUS)\nG0 Z50\nM30"
   },
   {
    "t": "G42 – Außenkontur gegen den Uhrzeigersinn",
    "note": "Dieselbe Kontur, andere Umlaufrichtung: Jetzt liegt die Außenseite rechts – also G42 (Gegenlauf).",
    "code": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2 F150\nG42 G1 X20 Y20 F300 (KORREKTUR RECHTS, 1. KONTURPUNKT)\nG1 X80 (GEGEN DEN UHRZEIGERSINN: NACH RECHTS ...)\nG1 Y60 (... NACH HINTEN ...)\nG1 X20 (... NACH LINKS ...)\nG1 Y20 (... NACH VORN)\nG40 G1 X10 Y10 (KORREKTUR AUS)\nG0 Z50\nM30"
   },
   {
    "t": "G41 – Innenkontur gegen den Uhrzeigersinn",
    "note": "Bei einer Innenkontur (Durchbruch, Taschenrand) liegt das Innere links, wenn gegen den Uhrzeigersinn gefahren wird – G41, Gleichlauf.",
    "code": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X50 Y40 Z2 (UEBER DER MITTE)\nG1 Z-2 F150\nG41 G1 X50 Y20 F300 (KORREKTUR LINKS, MITTE UNTERE KANTE)\nG1 X80\nG1 Y60\nG1 X20\nG1 Y20\nG1 X50\nG40 G1 X50 Y40 (KORREKTUR AUS, ZURUECK IN DIE MITTE)\nG0 Z50\nM30"
   },
   {
    "t": "Falsche Seite: G42 im Uhrzeigersinn",
    "note": "Wie das erste Beispiel, aber mit G42: Der Fräser fährt innen – der Zapfen wird rundum 10 mm zu klein. So sieht ein typischer Fehler aus.",
    "code": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2\nG1 Z-2 F150\nG42 G1 X20 Y20 F300 (FALSCH: KORREKTUR RECHTS)\nG1 Y60\nG1 X80\nG1 Y20\nG1 X20\nG40 G1 X10 Y10\nG0 Z50\nM30"
   }
  ],
  "task": {
   "q": "Die Außenkontur wird diesmal gegen den Uhrzeigersinn umfahren (zuerst nach X90 Y10). Schalte die passende Radiuskorrektur ein und fahre den ersten Konturpunkt X10 Y10 an.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X-10 Y-10 Z2\nG1 Z-3 F200",
   "post": "G1 X90 Y10\nG1 X90 Y70\nG1 X10 Y70\nG1 X10 Y10\nG40 G1 X-10 Y-10\nG0 Z50\nM30",
   "sol": "G42 G1 X10 Y10",
   "need": [
    [
     "\\bG42\\b",
     "Gegen den Uhrzeigersinn außen liegt der Fräser rechts der Kontur."
    ]
   ],
   "hint": "Fahrtrichtung nach rechts (+X), das Material liegt links (oben) – der Fräser muss rechts davon fahren."
  },
  "s": "Versetzt die Fräsermitte um den Radius neben die Kontur – links (G41) oder rechts (G42)."
 },
 {
  "g": "Fräserradiuskorrektur",
  "id": "g40",
  "k": "G40",
  "t": "G40 – Radiuskorrektur aufheben",
  "d": "<p><code>G40</code> schaltet die Fräserradiuskorrektur ab. Der Abwahlsatz fährt <b>vom letzten (korrigierten) Konturpunkt zum programmierten Punkt</b> – dieser Punkt sollte außerhalb des Werkstücks liegen.</p>\n<p>Ohne G40 rechnet die Steuerung jede weitere Bewegung versetzt – auch Positionierungen. Viele Befehle (z. B. Werkzeugwechsel, Zyklen) sind bei aktiver Korrektur nicht erlaubt.</p>",
  "p": [
   [
    "G40",
    "Korrektur aus",
    ""
   ],
   [
    "X Y",
    "Punkt nach dem Abwählen",
    "optional"
   ],
   [
    "G45 G46 G47",
    "tangential abfahren (eigene Lektionen)",
    "optional"
   ],
   [
    "WV",
    "Rückzugsebene beim Abfahren",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X-10 Y-10 Z2\nG1 Z-3 F200\nG41 G1 X10 Y10\nG1 X10 Y70\nG1 X90 Y70\nG1 X90 Y10\nG1 X10 Y10\nG40 G1 X-10 Y-10 (KORREKTUR AUS, WEG VON DER KONTUR)\nG0 Z50\nM30",
  "task": {
   "q": "Die Kontur ist fertig. Schalte die Radiuskorrektur ab und fahre mit Vorschub zum Punkt X-10 Y-10.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X-10 Y-10 Z2\nG1 Z-3 F200\nG41 G1 X10 Y10\nG1 X10 Y70\nG1 X90 Y70\nG1 X90 Y10\nG1 X10 Y10",
   "post": "G0 Z50\nM30",
   "sol": "G40 G1 X-10 Y-10",
   "need": [
    [
     "\\bG40\\b",
     "Die Korrektur wird mit G40 abgewählt."
    ]
   ],
   "hint": "G40 zusammen mit G1 und dem Zielpunkt."
  },
  "s": "Schaltet die Fräserradiuskorrektur wieder aus."
 },
 {
  "g": "Fräserradiuskorrektur",
  "id": "g45",
  "k": "G45",
  "t": "G45 – tangential auf einer Geraden an- und abfahren",
  "d": "<p>Beim An- und Abfahren direkt auf die Kontur entsteht leicht eine Marke. Besser ist es, <b>tangential</b> in die Kontur einzufahren. <code>G45</code> erledigt das auf einer <b>Geraden der Länge DL</b>.</p>\n<p>Anfahren: <code>G41 G45 DL10 X… Y… Z… WV2</code> – X/Y ist der erste Konturpunkt, Z die Frästiefe, WV die Sicherheitsebene, bis zu der im Eilgang gefahren wird. Abfahren: <code>G40 G45 DL10 WV5</code> mit WV als Rückzugsebene.</p>\n<p>Mit <code>O1</code> (Standard) wird erst zugestellt und dann angefahren, mit <code>O2</code> geschieht die Zustellung während der Anfahrbewegung.</p>",
  "p": [
   [
    "DL",
    "Länge der An-/Abfahrgeraden",
    "Pflicht"
   ],
   [
    "X Y",
    "erster Konturpunkt",
    "Pflicht"
   ],
   [
    "Z",
    "Frästiefe",
    "optional"
   ],
   [
    "WV",
    "Sicherheits- bzw. Rückzugsebene",
    "optional"
   ],
   [
    "O1 / O2",
    "erst zustellen / Zustellung beim Anfahren",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X-10 Y-10 Z5\nG41 G45 DL10 X10 Y10 Z-3 WV2 (TANGENTIAL ANFAHREN)\nG1 X10 Y70\nG1 X90 Y70\nG1 X90 Y10\nG1 X10 Y10\nG40 G45 DL10 WV5 (TANGENTIAL ABFAHREN)\nG0 Z50\nM30",
  "task": {
   "q": "Fahre die Kontur tangential auf einer 15 mm langen Geraden an: Korrektur links, erster Konturpunkt X10 Y10, Frästiefe Z-3, Sicherheitsebene 2 mm.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X-10 Y-10 Z5",
   "post": "G1 X10 Y70\nG1 X90 Y70\nG1 X90 Y10\nG1 X10 Y10\nG40 G45 DL10 WV5\nG0 Z50\nM30",
   "sol": "G41 G45 DL15 X10 Y10 Z-3 WV2",
   "need": [
    [
     "\\bG45\\b",
     "Tangential auf einer Geraden: G45."
    ],
    [
     "\\bDL",
     "Die Länge der Anfahrgeraden steht unter DL."
    ]
   ],
   "hint": "G41 G45 DL… X… Y… Z… WV…"
  },
  "s": "Fährt die Kontur tangential auf einer Geraden an bzw. von ihr weg."
 },
 {
  "g": "Fräserradiuskorrektur",
  "id": "g46",
  "k": "G46",
  "t": "G46 – tangential im Viertelkreis an- und abfahren",
  "d": "<p><code>G46</code> fährt die Kontur <b>tangential auf einem Viertelkreis</b> an bzw. verlässt sie so. <code>RR</code> ist der Radius der Bahn des <b>Fräsermittelpunkts</b>.</p>\n<p>Der Aufbau ist wie bei G45: <code>G41 G46 RR8 X… Y… Z… WV2</code> zum Anfahren, <code>G40 G46 RR8 WV5</code> zum Abfahren.</p>",
  "p": [
   [
    "RR",
    "Radius der Fräsermittelpunktsbahn",
    "Pflicht"
   ],
   [
    "X Y",
    "erster Konturpunkt",
    "Pflicht"
   ],
   [
    "Z",
    "Frästiefe",
    "optional"
   ],
   [
    "WV",
    "Sicherheits- bzw. Rückzugsebene",
    "optional"
   ],
   [
    "O1 / O2",
    "erst zustellen / Zustellung beim Anfahren",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X-10 Y-10 Z5\nG41 G46 RR8 X10 Y10 Z-3 WV2\nG1 X10 Y70\nG1 X90 Y70\nG1 X90 Y10\nG1 X20 Y10\nG40 G46 RR8 WV5\nG0 Z50\nM30",
  "task": {
   "q": "Fahre die Kontur im Viertelkreis mit RR10 an: Korrektur links, erster Konturpunkt X10 Y10, Tiefe Z-3, Sicherheitsebene 2 mm.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X-10 Y-10 Z5",
   "post": "G1 X10 Y70\nG1 X90 Y70\nG1 X90 Y10\nG1 X20 Y10\nG40 G46 RR8 WV5\nG0 Z50\nM30",
   "sol": "G41 G46 RR10 X10 Y10 Z-3 WV2",
   "need": [
    [
     "\\bG46\\b",
     "Im Viertelkreis: G46."
    ]
   ],
   "hint": "G41 G46 RR10 X… Y… Z… WV…"
  },
  "s": "Fährt die Kontur tangential im Viertelkreis an bzw. von ihr weg."
 },
 {
  "g": "Fräserradiuskorrektur",
  "id": "g47",
  "k": "G47",
  "t": "G47 – tangential im Halbkreis an- und abfahren",
  "d": "<p><code>G47</code> fährt <b>tangential auf einem Halbkreis</b> an bzw. ab. Das eignet sich besonders für <b>Innenkonturen</b> wie Kreistaschen: Der Fräser startet in der Mitte und läuft weich in die Kontur hinein.</p>\n<p>Programmiert wird wie bei G46 mit <code>RR</code>, <code>X Y Z</code> und <code>WV</code>.</p>",
  "p": [
   [
    "RR",
    "Radius der Fräsermittelpunktsbahn",
    "Pflicht"
   ],
   [
    "X Y",
    "erster Konturpunkt",
    "Pflicht"
   ],
   [
    "Z",
    "Frästiefe",
    "optional"
   ],
   [
    "WV",
    "Sicherheits- bzw. Rückzugsebene",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X50 Y40 Z5\nG41 G47 RR6 X70 Y40 Z-3 WV2 (IM HALBKREIS IN DIE BOHRUNG)\nG3 X70 Y40 I-20 J0 (VOLLKREIS R20, GLEICHLAUF)\nG40 G1 G47 RR6 WV5\nG0 Z50\nM30",
  "task": {
   "q": "Fahre die Kreiskontur (R20 um X50 Y40) im Halbkreis mit RR6 an: Korrektur links, erster Konturpunkt X70 Y40, Tiefe Z-4, Sicherheitsebene 2 mm.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X50 Y40 Z5",
   "post": "G3 X70 Y40 I-20 J0\nG40 G1 G47 RR6 WV5\nG0 Z50\nM30",
   "sol": "G41 G47 RR6 X70 Y40 Z-4 WV2",
   "need": [
    [
     "\\bG47\\b",
     "Im Halbkreis: G47."
    ]
   ],
   "hint": "G41 G47 RR6 X70 Y40 Z-4 WV2"
  },
  "s": "Fährt die Kontur tangential im Halbkreis an bzw. von ihr weg."
 },
 {
  "g": "Nullpunkte und Transformationen",
  "id": "g54",
  "k": "G54…G57",
  "t": "G54 – G57 – einstellbare Nullpunkte",
  "d": "<p>Mit <code>G54</code> bis <code>G57</code> wird ein <b>Werkstücknullpunkt</b> aus der Nullpunkttabelle aktiviert. Die Werte (Lage im Maschinenkoordinatensystem) werden beim Einrichten ermittelt und eingetragen – im Simulator unter „Rohteil / Nullpunkt“.</p>\n<p>So lassen sich mehrere Werkstücke oder Spannstellen mit demselben Programmteil bearbeiten. Die Nullpunkte sind modal.</p>\n<p>In den Übungen liegt <b>G54</b> links vorne oben am Rohteil, <b>G55</b> 50 mm weiter rechts und 40 mm weiter hinten.</p>",
  "p": [
   [
    "G54",
    "1. einstellbarer Nullpunkt",
    ""
   ],
   [
    "G55 G56 G57",
    "weitere Nullpunkte aus der Tabelle",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG54 (NULLPUNKT 1)\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG55 (NULLPUNKT 2: X+50 Y+40 GEGENUEBER G54)\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG54\nG0 Z50\nM30",
  "task": {
   "q": "Wechsle auf den Nullpunkt G55 und fahre dort im Eilgang auf X0 Y0 Z5.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5",
   "post": "G1 Z-1\nG1 X20\nG0 Z50\nM30",
   "sol": "G55 G0 X0 Y0 Z5",
   "need": [
    [
     "\\bG55\\b",
     "Der zweite Nullpunkt heißt G55."
    ]
   ],
   "hint": "G55 und G0 X0 Y0 Z5 – in einem oder zwei Sätzen."
  },
  "s": "Wählt den Werkstücknullpunkt W aus der Nullpunkttabelle."
 },
 {
  "g": "Nullpunkte und Transformationen",
  "id": "g59",
  "k": "G59",
  "t": "G59 – Nullpunkt verschieben und drehen",
  "d": "<p><code>G59</code> verschiebt den aktiven Nullpunkt zusätzlich und kann ihn <b>drehen</b>.</p>\n<p><code>XA YA ZA</code>: Verschiebung <b>absolut</b> zum eingestellten Nullpunkt (G54…). <code>XI YI ZI</code>: Verschiebung <b>inkremental</b> zur bisherigen Verschiebung. <code>WA</code> dreht das Koordinatensystem absolut, <code>WI</code> inkremental (Grad, gegen den Uhrzeigersinn positiv).</p>\n<p>Damit lässt sich eine Geometrie an anderer Stelle und unter einem Winkel wiederholen, ohne die Koordinaten umzurechnen. Aufgehoben wird mit <code>G50</code> oder <code>G53</code>.</p>",
  "p": [
   [
    "XA YA ZA",
    "Verschiebung absolut zum Nullpunkt",
    "optional"
   ],
   [
    "XI YI ZI",
    "Verschiebung inkremental",
    "optional"
   ],
   [
    "WA",
    "Drehung absolut (Grad)",
    "optional"
   ],
   [
    "WI",
    "Drehung inkremental",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG59 XA40 YA30 WA30 (VERSCHIEBEN UND 30 GRAD DREHEN)\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG59 XA60 YA60 WA90\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG50\nG0 Z50\nM30",
  "task": {
   "q": "Verschiebe den Nullpunkt absolut um X40 Y30 und drehe ihn um 30°, damit die Figur dort erneut gefräst wird.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5",
   "post": "G0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG50\nG0 Z50\nM30",
   "sol": "G59 XA40 YA30 WA30",
   "need": [
    [
     "\\bG59\\b",
     "Verschieben und Drehen: G59."
    ],
    [
     "\\bWA",
     "Die Drehung absolut steht unter WA."
    ]
   ],
   "hint": "G59 XA… YA… WA…"
  },
  "s": "Verschiebt und dreht den Nullpunkt für die folgenden Sätze."
 },
 {
  "g": "Nullpunkte und Transformationen",
  "id": "g58",
  "k": "G58",
  "t": "G58 – Nullpunkt polar verschieben",
  "d": "<p><code>G58</code> verschiebt den Nullpunkt <b>polar</b>: um die Strecke <code>RP</code> unter dem Winkel <code>AP</code>. Zusätzlich sind Verschiebung in Z (<code>ZI</code>/<code>ZA</code>) und eine Drehung (<code>WI</code>/<code>WA</code>) möglich.</p>\n<p>Praktisch für Geometrien, die auf einem Kreis oder unter einem Winkel angeordnet sind. Aufgehoben wird mit <code>G50</code>.</p>",
  "p": [
   [
    "RP",
    "Verschiebestrecke",
    "optional"
   ],
   [
    "AP",
    "Winkel der Verschiebung",
    "optional"
   ],
   [
    "ZI ZA",
    "Verschiebung in Z",
    "optional"
   ],
   [
    "WI WA",
    "Drehung inkremental / absolut",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG58 RP40 AP45 (40 MM UNTER 45 GRAD)\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG50\nG0 Z50\nM30",
  "task": {
   "q": "Verschiebe den Nullpunkt polar um 30 mm unter 45°.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5",
   "post": "G0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG50\nG0 Z50\nM30",
   "sol": "G58 RP30 AP45",
   "need": [
    [
     "\\bG58\\b",
     "Polar verschieben: G58."
    ]
   ],
   "hint": "G58 mit RP und AP."
  },
  "s": "Verschiebt den Nullpunkt polar über Strecke und Winkel."
 },
 {
  "g": "Nullpunkte und Transformationen",
  "id": "g50",
  "k": "G50",
  "t": "G50 – Verschiebungen aufheben",
  "d": "<p><code>G50</code> hebt die mit <code>G58</code> und <code>G59</code> programmierten <b>Verschiebungen und Drehungen</b> auf. Danach gilt wieder der eingestellte Nullpunkt (z. B. G54).</p>",
  "p": [
   [
    "G50",
    "G58/G59 aufheben",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG59 XA50 YA40\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG50 (WIEDER G54 OHNE VERSCHIEBUNG)\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG0 Z50\nM30",
  "task": {
   "q": "Die verschobene Figur ist fertig. Hebe die Verschiebung auf, damit die nächste Figur wieder am Nullpunkt G54 entsteht.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG59 XA50 YA40\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5",
   "post": "G0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG0 Z50\nM30",
   "sol": "G50",
   "need": [
    [
     "\\bG50\\b",
     "Verschiebungen aufheben: G50."
    ]
   ],
   "hint": "Ein Befehl ohne Adressen."
  },
  "s": "Hebt Verschiebungen und Drehungen aus G58 und G59 wieder auf."
 },
 {
  "g": "Nullpunkte und Transformationen",
  "id": "g53",
  "k": "G53",
  "t": "G53 – alle Nullpunkte aufheben",
  "d": "<p><code>G53</code> hebt <b>alle</b> Nullpunktverschiebungen und Drehungen auf – auch G54 bis G57. Danach beziehen sich die Koordinaten auf den <b>Maschinennullpunkt M</b>.</p>\n<p>Das wird z. B. genutzt, um eine feste Maschinenposition anzufahren. Danach muss wieder ein Werkstücknullpunkt gewählt werden. Der Simulator weist mit einer Meldung darauf hin, dass dann im Maschinenkoordinatensystem gerechnet wird.</p>",
  "p": [
   [
    "G53",
    "alle Nullpunkte aus – Maschinenkoordinaten",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5\nG53 G0 Z150 (MASCHINENKOORDINATE Z150)\nG54 G0 X50 Y40\nM30",
  "task": {
   "q": "Hebe alle Nullpunkte auf und fahre im Eilgang auf die Maschinenposition X150 Y75 Z150.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5",
   "post": "G54\nM30",
   "sol": "G53 G0 X150 Y75 Z150",
   "need": [
    [
     "\\bG53\\b",
     "Alle Nullpunkte aufheben: G53."
    ]
   ],
   "hint": "G53 und danach G0 mit den Maschinenkoordinaten."
  },
  "s": "Schaltet alle Nullpunkte aus – es gelten die Maschinenkoordinaten."
 },
 {
  "g": "Nullpunkte und Transformationen",
  "id": "g1516",
  "k": "G15 G16",
  "t": "G15 / G16 – Bearbeitungsebene schwenken",
  "d": "<p>Mit <code>G15</code> wird die <b>Bearbeitungsebene geschwenkt</b>, z. B. um auf einer Schräge oder einer Fase zu fräsen und senkrecht dazu zu bohren. Die Werkzeugachse steht danach senkrecht auf der neuen Ebene. Programmiert wird dort wie gewohnt in der <b>XY-Ebene (G17)</b>.</p>\n<p><code>AM</code>, <code>BM</code> und <code>CM</code> sind die Drehwinkel um die X-, Y- und Z-Achse des <b>Maschinenkoordinatensystems</b>. Gedreht wird um den aktuellen Nullpunkt – meist wird er vorher mit <code>G59</code> an die Kante der Schräge gelegt. Die positive Drehrichtung folgt der Rechte-Hand-Regel.</p>\n<p><code>G16</code> dreht die <b>aktuelle Ebene</b> inkrementell weiter: <code>AR</code>, <code>BR</code>, <code>CR</code> um ihre X-, Y- und Z-Achse. Mehrere G16 setzen aneinander auf.</p>\n<p><code>G15</code> ohne Winkel <b>setzt das Schwenken zurück</b>, danach hebt <code>G50</code> die Nullpunktverschiebung auf. Die 3D-Ansicht rechnet mit einem Volumenmodell – schräge Bohrungen und Taschen werden mit ihren überhängenden Wänden genau dargestellt.</p>",
  "p": [
   [
    "AM BM CM",
    "G15: Drehwinkel um X / Y / Z der Maschine",
    "eine davon"
   ],
   [
    "AR BR CR",
    "G16: Drehung um X / Y / Z der aktuellen Ebene",
    "eine davon"
   ],
   [
    "G15",
    "ohne Winkel: Schwenken zurücksetzen",
    ""
   ]
  ],
  "m": "Erst Nullpunkt mit G59 an die Schräge, dann schwenken – am Ende G15 und G50.",
  "exs": [
   {
    "t": "Fase mit BM",
    "note": "G15 BM45: Fase an der rechten Kante, zwei Bohrungen senkrecht zur Fase.",
    "code": "%1 (UEBUNG)\nG17 G54 G90 G94\nT5 M6 (PLANFRAESER D40)\nS1500 F600 M3\nG59 XA90 (W3 AN DIE KANTE DER FASE)\nG15 BM45 (EBENE UM 45 GRAD SCHWENKEN)\nG0 X7 Y-25\nG0 Z5\nG1 Z3.5 F300\nG1 Y105 F600\nG0 Z5\nG0 Y-25\nG1 Z0 F300\nG1 Y105 F600\nG0 Z30\nG15 (ZURUECKSCHWENKEN)\nG0 Z50\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG15 BM45\nG81 ZI-10 V2\nG79 X7.07 Y20 Z0\nG79 X7.07 Y60 Z0\nG0 Z30\nG15\nG50\nG0 Z50\nM30"
   },
   {
    "t": "Schräge mit AM",
    "note": "G15 AM30: Schräge 30° an der vorderen Kante (fällt nach −Y ab), zwei Bohrungen senkrecht zur Schräge.",
    "code": "%1 (UEBUNG)\nG17 G54 G90 G94\nT5 M6 (PLANFRAESER D40)\nS1500 F600 M3\nG59 YA17.321 (W2 AN DIE OBERKANTE DER SCHRAEGE)\nG15 AM30 (EBENE UM 30 GRAD UM X SCHWENKEN)\nG0 X-25 Y-10\nG0 Z5\nG1 Z4.5 F300\nG1 X125 F600\nG0 Z10\nG0 X-25\nG1 Z0 F300\nG1 X125 F600\nG0 Z30\nG15 (ZURUECKSCHWENKEN)\nG0 Z50\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG15 AM30\nG81 ZI-10 V2\nG79 X30 Y-10 Z0\nG79 X70 Y-10 Z0\nG0 Z30\nG15\nG50\nG0 Z50\nM30"
   }
  ],
  "task": {
   "q": "Der Nullpunkt liegt schon an der Kante der Fase. Schwenke die Bearbeitungsebene um 45° um die Y-Achse der Maschine.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT5 M6\nS1500 F600 M3\nG59 XA90",
   "post": "G0 X7 Y-25\nG0 Z5\nG1 Z3.5 F300\nG1 Y105 F600\nG0 Z5\nG0 Y-25\nG1 Z0 F300\nG1 Y105 F600\nG0 Z30\nG15\nG50\nG0 Z50\nM30",
   "sol": "G15 BM45",
   "need": [
    [
     "\\bG15\\b",
     "Mit maschinenfesten Winkeln wird mit G15 geschwenkt."
    ],
    [
     "\\bBM",
     "Um die Y-Achse der Maschine dreht BM."
    ]
   ],
   "hint": "G15 und der Winkel um die Y-Achse: BM…"
  },
  "s": "Schwenkt die Bearbeitungsebene, um auf Schrägen zu fräsen und senkrecht dazu zu bohren."
 },
 {
  "g": "Nullpunkte und Transformationen",
  "id": "g66",
  "k": "G66",
  "t": "G66 – Spiegeln",
  "d": "<p><code>G66</code> spiegelt die folgenden Bewegungen. <code>G66 X</code> kehrt das Vorzeichen der <b>X-Werte</b> um (Spiegelung an der Y-Achse), <code>G66 Y</code> das der <b>Y-Werte</b> (Spiegelung an der X-Achse), <code>G66 X Y</code> beides.</p>\n<p>Gespiegelt wird am aktuellen Nullpunkt – meist verschiebt man ihn vorher mit G59 in die Symmetrieachse. Ein neuer G66-Satz ersetzt den vorherigen; <code>G66</code> ohne Adresse hebt das Spiegeln auf. Beim Spiegeln wird aus G2 ein G3 und umgekehrt.</p>",
  "p": [
   [
    "X",
    "an der Y-Achse spiegeln (X wird negativ)",
    "optional"
   ],
   [
    "Y",
    "Y-Werte spiegeln (an der X-Achse)",
    "optional"
   ],
   [
    "G66",
    "ohne Adresse: Spiegeln aus",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG59 XA50 YA40 (NULLPUNKT IN DIE MITTE)\nG0 X10 Y10 Z2\nG1 Z-1\nG1 X30 Y10\nG1 X10 Y25\nG1 X10 Y10\nG0 Z5\nG66 X (AN DER Y-ACHSE)\nG0 X10 Y10\nG1 Z-1\nG1 X30 Y10\nG1 X10 Y25\nG1 X10 Y10\nG0 Z5\nG66\nG50\nG0 Z50\nM30",
  "task": {
   "q": "Das Dreieck soll ein zweites Mal entstehen – an der X-Achse gespiegelt (Y-Werte negativ).",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG59 XA50 YA40\nG0 X10 Y10 Z2\nG1 Z-1\nG1 X30 Y10\nG1 X10 Y25\nG1 X10 Y10\nG0 Z5",
   "post": "G0 X10 Y10\nG1 Z-1\nG1 X30 Y10\nG1 X10 Y25\nG1 X10 Y10\nG0 Z5\nG66\nG50\nG0 Z50\nM30",
   "sol": "G66 Y",
   "need": [
    [
     "\\bG66\\b",
     "Spiegeln: G66."
    ]
   ],
   "hint": "Y-Werte negativ → G66 mit Adresse Y."
  },
  "s": "Spiegelt die folgenden Koordinaten an einer Achse."
 },
 {
  "g": "Programmsteuerung",
  "id": "g22",
  "k": "G22",
  "t": "G22 – Unterprogramm aufrufen",
  "d": "<p>Wiederkehrende Abläufe schreibt man einmal als <b>Unterprogramm</b> und ruft es mit <code>G22 L… H…</code> auf: <code>L</code> ist die Nummer, <code>H</code> die Anzahl der Durchläufe.</p>\n<p>Das Unterprogramm steht <b>unter dem Hauptprogramm</b> (nach M30), beginnt mit der Kopfzeile <code>%L10</code> und endet mit <code>M17</code>. Oft wird es inkremental (G91) geschrieben – dann setzt jeder Durchlauf dort an, wo der vorige aufgehört hat.</p>",
  "p": [
   [
    "L",
    "Nummer des Unterprogramms (%L…)",
    "Pflicht"
   ],
   [
    "H",
    "Anzahl der Durchläufe",
    "optional"
   ],
   [
    "%L…",
    "Kopf des Unterprogramms",
    "Pflicht"
   ],
   [
    "M17",
    "Ende des Unterprogramms",
    "Pflicht"
   ]
  ],
  "m": "Im Unterprogramm mit G91 gearbeitet? Am Ende wieder G90 – entweder im Unterprogramm oder nach dem Aufruf.",
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y20 Z2\nG22 L10 H4 (UNTERPROGRAMM 4-MAL)\nG90 G0 Z50\nM30\n\n%L10 (NUT 10 MM, DANN 20 MM WEITER)\nG91 G1 Z-4\nG1 Y40\nG0 Z4\nG0 X20 Y-40\nM17",
  "task": {
   "q": "Rufe das Unterprogramm L20 dreimal auf.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X10 Y10 Z2",
   "post": "G90 G0 Z50\nM30\n\n%L20 (QUADRAT 10 MM)\nG91 G1 Z-3\nG1 X10\nG1 Y10\nG1 X-10\nG1 Y-10\nG0 Z3\nG0 X25 Y15\nM17",
   "sol": "G22 L20 H3",
   "need": [
    [
     "\\bG22\\b",
     "Unterprogramm aufrufen: G22."
    ]
   ],
   "hint": "G22 mit L (Nummer) und H (Anzahl)."
  },
  "s": "Ruft ein Unterprogramm auf, auch mehrfach hintereinander."
 },
 {
  "g": "Programmsteuerung",
  "id": "g23",
  "k": "G23",
  "t": "G23 – Programmteil wiederholen",
  "d": "<p><code>G23</code> wiederholt einen Abschnitt des Programms. Angegeben werden die <b>Satznummer des ersten</b> und die <b>des letzten Satzes</b> sowie mit <code>H</code> die <b>Anzahl der Wiederholungen</b>.</p>\n<p>Die Sätze werden dabei zusätzlich zum ersten Durchlauf ausgeführt: <code>H2</code> heißt, der Abschnitt läuft insgesamt dreimal. Die betroffenen Sätze brauchen Satznummern.</p>",
  "p": [
   [
    "N…",
    "Startsatznummer",
    "Pflicht"
   ],
   [
    "N…",
    "Endsatznummer",
    "Pflicht"
   ],
   [
    "H",
    "Anzahl der Wiederholungen",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nN10 G0 X10 Y10 Z2\nN20 G91 G1 Z-3 (TIEFER)\nN30 G90 G1 X90\nN40 G0 Z2\nN50 G0 X10 Y20\nN60 G23 N20 N50 H2 (ZWEIMAL WIEDERHOLEN)\nN70 G0 Z50\nN80 M30",
  "task": {
   "q": "Wiederhole die Sätze N60 bis N90 zweimal, damit insgesamt drei Bohrungsreihen entstehen.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nN40 G0 X20 Y20 Z2\nN50 G1 Z-2\nN60 G91 G1 X20\nN70 G1 Z-2\nN80 G0 Z2\nN90 G90 G1 Z-2",
   "post": "G0 Z50\nM30",
   "sol": "G23 N60 N90 H2",
   "need": [
    [
     "\\bG23\\b",
     "Programmteil wiederholen: G23."
    ]
   ],
   "hint": "G23 N(Start) N(Ende) H(Anzahl)."
  },
  "s": "Wiederholt einen Programmteil zwischen zwei Satznummern."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g72",
  "k": "G72",
  "t": "G72 – Rechtecktasche",
  "d": "<p><code>G72</code> fräst eine <b>Rechtecktasche</b> mit Länge <code>LP</code> (X), Breite <code>BP</code> (Y) und Eckenradius <code>RN</code>. Die Tiefe wird in Schritten <code>D</code> zugestellt.</p>\n<p>Mit <code>H1</code> wird geschruppt, mit <code>H4</code> geschlichtet, mit <code>H14</code> beides. <code>AK</code>/<code>AL</code> sind Aufmaße für Rand und Boden. Der Setzpunkt <code>EP</code> legt fest, welcher Punkt der Tasche beim Aufruf angefahren wird: EP0 Mitte (Standard), EP1 rechts oben, EP2 links oben, EP3 links unten, EP4 rechts unten.</p><p class=\"zk\">Ein Zyklus wird erst <b>definiert</b> und dann an einer Position <b>aufgerufen</b> (G79, G76, G77, G78). Gemeinsame Adressen: <code>ZI</code> Tiefe ab Materialoberfläche (negativ) oder <code>ZA</code> Tiefe absolut, <code>V</code> Sicherheitsabstand über der Oberfläche, <code>W</code> Rückzugsebene absolut, <code>E</code> Eintauchvorschub.</p>",
  "p": [
   [
    "LP BP",
    "Länge / Breite",
    "Pflicht"
   ],
   [
    "RN",
    "Eckenradius",
    "optional"
   ],
   [
    "ZI ZA",
    "Tiefe ab Oberfläche / absolut",
    "eine davon"
   ],
   [
    "D",
    "Zustellung je Schnitt",
    "Pflicht"
   ],
   [
    "V",
    "Sicherheitsabstand über der Oberfläche",
    "Pflicht"
   ],
   [
    "W",
    "Rückzugsebene absolut",
    "optional"
   ],
   [
    "AK AL",
    "Aufmaß Rand / Boden",
    "optional"
   ],
   [
    "H",
    "1 Schruppen, 4 Schlichten, 14 beides",
    "optional"
   ],
   [
    "EP",
    "Setzpunkt: 0 Mitte (Standard), 1 rechts oben, 2 links oben, 3 links unten, 4 rechts unten",
    "optional"
   ],
   [
    "E",
    "Eintauchvorschub",
    "optional"
   ],
   [
    "LZ BZ",
    "Länge / Breite des zentrischen Zapfens",
    "optional"
   ],
   [
    "RZ",
    "Verrundungsradius des Zapfens",
    "optional"
   ],
   [
    "HA HI",
    "Zapfenhöhe absolut / ab Taschenboden (≤ Materialoberfläche)",
    "optional"
   ],
   [
    "QM",
    "Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen",
    "optional"
   ],
   [
    "BA WA",
    "Stufenbreite / Stufentiefe (mit QM2)",
    "optional"
   ],
   [
    "CB",
    "Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)",
    "optional"
   ],
   [
    "CM",
    "Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50) – bei flachen Taschen klein wählen, sonst fräst die Spitze in den Boden",
    "optional"
   ],
   [
    "RM",
    "Mindestradius der Schruppbahnen in % des Fräserdurchmessers",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG72 ZI-6 LP60 BP40 RN8 D3 V2 W10 H1 (TASCHE DEFINIEREN)\nG79 X50 Y40 Z0 (AUFRUF IN DER MITTE)\nG0 Z50\nM30",
  "task": {
   "q": "Definiere eine Rechtecktasche 50 × 30 mm mit Eckenradius 6 mm, Tiefe 6 mm ab Oberfläche, Zustellung 3 mm, Sicherheitsabstand 2 mm, nur Schruppen. Der Aufruf folgt danach.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
   "post": "G79 X50 Y40 Z0\nG0 Z50\nM30",
   "sol": "G72 ZI-6 LP50 BP30 RN6 D3 V2 H1",
   "need": [
    [
     "\\bG72\\b",
     "Rechtecktasche: G72."
    ]
   ],
   "hint": "G72 ZI… LP… BP… RN… D… V… H1"
  },
  "s": "Zyklus für eine Rechtecktasche: Größe, Tiefe und Zustellung festlegen, dann mit G79 & Co. aufrufen."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g73",
  "k": "G73",
  "t": "G73 – Kreistasche",
  "d": "<p><code>G73</code> fräst eine <b>Kreistasche</b> mit dem Radius <code>R</code>. Aufgerufen wird sie am <b>Mittelpunkt</b>.</p>\n<p>Mit <code>RZ</code> bleibt in der Mitte ein Zapfen stehen (Ringnut). Die übrigen Adressen sind wie bei G72.</p><p class=\"zk\">Ein Zyklus wird erst <b>definiert</b> und dann an einer Position <b>aufgerufen</b> (G79, G76, G77, G78). Gemeinsame Adressen: <code>ZI</code> Tiefe ab Materialoberfläche (negativ) oder <code>ZA</code> Tiefe absolut, <code>V</code> Sicherheitsabstand über der Oberfläche, <code>W</code> Rückzugsebene absolut, <code>E</code> Eintauchvorschub.</p>",
  "p": [
   [
    "R",
    "Taschenradius",
    "Pflicht"
   ],
   [
    "RZ",
    "Zapfenradius (optional)",
    "optional"
   ],
   [
    "ZI ZA",
    "Tiefe ab Oberfläche / absolut",
    "eine davon"
   ],
   [
    "D",
    "Zustellung je Schnitt",
    "Pflicht"
   ],
   [
    "V",
    "Sicherheitsabstand über der Oberfläche",
    "Pflicht"
   ],
   [
    "W",
    "Rückzugsebene absolut",
    "optional"
   ],
   [
    "AK AL",
    "Aufmaß Rand / Boden",
    "optional"
   ],
   [
    "H",
    "1 Schruppen, 4 Schlichten, 14 beides",
    "optional"
   ],
   [
    "E",
    "Eintauchvorschub",
    "optional"
   ],
   [
    "HA HI",
    "Zapfenhöhe absolut / ab Taschenboden (mit RZ)",
    "optional"
   ],
   [
    "QM",
    "Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen",
    "optional"
   ],
   [
    "BA WA",
    "Stufenbreite / Stufentiefe (mit QM2)",
    "optional"
   ],
   [
    "CB",
    "Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)",
    "optional"
   ],
   [
    "CM",
    "Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50) – bei flachen Taschen klein wählen, sonst fräst die Spitze in den Boden",
    "optional"
   ],
   [
    "RM",
    "Mindestradius der Schruppbahnen in % des Fräserdurchmessers",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG73 ZI-5 R20 D2.5 V2 W10 H1\nG79 X50 Y40 Z0\nG0 Z50\nM30",
  "task": {
   "q": "Definiere eine Kreistasche mit Radius 15 mm, Tiefe 5 mm ab Oberfläche, Zustellung 2,5 mm, Sicherheitsabstand 2 mm, Schruppen.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
   "post": "G79 X50 Y40 Z0\nG0 Z50\nM30",
   "sol": "G73 ZI-5 R15 D2.5 V2 H1",
   "need": [
    [
     "\\bG73\\b",
     "Kreistasche: G73."
    ]
   ],
   "hint": "G73 ZI… R… D… V… H1"
  },
  "s": "Zyklus für eine Kreistasche, wahlweise mit Zapfen in der Mitte."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g74",
  "k": "G74",
  "t": "G74 – Nut",
  "d": "<p><code>G74</code> fräst eine <b>gerade Nut mit runden Enden</b>: Länge <code>LP</code> (über alles, in X), Breite <code>BP</code>.</p>\n<p>Setzpunkt <code>EP</code>: EP3 linker Bogenmittelpunkt (Standard), EP0 Mitte der Nut, EP1 rechter Bogenmittelpunkt. Mit <code>AR</code> beim Aufruf G79 lässt sich die Nut drehen.</p><p class=\"zk\">Ein Zyklus wird erst <b>definiert</b> und dann an einer Position <b>aufgerufen</b> (G79, G76, G77, G78). Gemeinsame Adressen: <code>ZI</code> Tiefe ab Materialoberfläche (negativ) oder <code>ZA</code> Tiefe absolut, <code>V</code> Sicherheitsabstand über der Oberfläche, <code>W</code> Rückzugsebene absolut, <code>E</code> Eintauchvorschub.</p>",
  "p": [
   [
    "LP BP",
    "Länge / Breite",
    "Pflicht"
   ],
   [
    "ZI ZA",
    "Tiefe ab Oberfläche / absolut",
    "eine davon"
   ],
   [
    "D",
    "Zustellung je Schnitt",
    "Pflicht"
   ],
   [
    "V",
    "Sicherheitsabstand über der Oberfläche",
    "Pflicht"
   ],
   [
    "W",
    "Rückzugsebene absolut",
    "optional"
   ],
   [
    "EP",
    "Setzpunkt: 3 linker Bogenmittelpunkt (Standard), 0 Mitte, 1 rechter Bogenmittelpunkt",
    "optional"
   ],
   [
    "H",
    "1 Schruppen, 4 Schlichten, 14 beides",
    "optional"
   ],
   [
    "AK AL",
    "Aufmaß Rand / Boden",
    "optional"
   ],
   [
    "E",
    "Eintauchvorschub",
    "optional"
   ],
   [
    "QM",
    "Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen",
    "optional"
   ],
   [
    "BA WA",
    "Stufenbreite / Stufentiefe (mit QM2)",
    "optional"
   ],
   [
    "CB",
    "Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)",
    "optional"
   ],
   [
    "CM",
    "Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50) – bei flachen Taschen klein wählen, sonst fräst die Spitze in den Boden",
    "optional"
   ],
   [
    "RM",
    "Mindestradius der Schruppbahnen in % des Fräserdurchmessers",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG74 ZI-4 LP60 BP12 D2 V2 W10 EP0 H1\nG79 X50 Y40 Z0\nG79 X50 Y15 Z0 AR10 (GEDREHT)\nG0 Z50\nM30",
  "task": {
   "q": "Definiere eine Nut 60 × 12 mm, Tiefe 4 mm, Zustellung 2 mm, Sicherheitsabstand 2 mm. Setzpunkt soll die Nutmitte sein.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
   "post": "G79 X50 Y40 Z0\nG0 Z50\nM30",
   "sol": "G74 ZI-4 LP60 BP12 D2 V2 EP0",
   "need": [
    [
     "\\bG74\\b",
     "Nut: G74."
    ],
    [
     "\\bEP0",
     "Setzpunkt Mitte: EP0."
    ]
   ],
   "hint": "G74 ZI… LP… BP… D… V… EP0"
  },
  "s": "Zyklus für eine gerade Nut mit runden Enden."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g75",
  "k": "G75",
  "t": "G75 – Kreisbogennut",
  "d": "<p><code>G75</code> fräst eine <b>Nut auf einem Kreisbogen</b>. Aufgerufen wird am <b>Kreismittelpunkt</b> (<code>EP0</code>, Standard). Mit <code>EP1</code> liegt der Aufrufpunkt in der Mitte des Nutanfangs, mit <code>EP3</code> in der Mitte des Nutendes.</p>\n<p><code>RP</code> ist der Radius der Nutmitte, <code>BP</code> die Nutbreite, <code>AN</code> der Startwinkel, <code>AO</code> der Öffnungswinkel (oder <code>AP</code> der Endwinkel).</p><p class=\"zk\">Ein Zyklus wird erst <b>definiert</b> und dann an einer Position <b>aufgerufen</b> (G79, G76, G77, G78). Gemeinsame Adressen: <code>ZI</code> Tiefe ab Materialoberfläche (negativ) oder <code>ZA</code> Tiefe absolut, <code>V</code> Sicherheitsabstand über der Oberfläche, <code>W</code> Rückzugsebene absolut, <code>E</code> Eintauchvorschub.</p>",
  "p": [
   [
    "BP",
    "Nutbreite",
    "Pflicht"
   ],
   [
    "RP",
    "Radius der Nutmitte",
    "Pflicht"
   ],
   [
    "AN",
    "Startwinkel",
    "Pflicht"
   ],
   [
    "AO AP",
    "Öffnungswinkel / Endwinkel",
    "eine davon"
   ],
   [
    "ZI ZA",
    "Tiefe ab Oberfläche / absolut",
    "eine davon"
   ],
   [
    "D",
    "Zustellung je Schnitt",
    "Pflicht"
   ],
   [
    "V",
    "Sicherheitsabstand über der Oberfläche",
    "Pflicht"
   ],
   [
    "EP",
    "Setzpunkt: EP0 Kreismitte (Standard) · EP1 Nutanfang · EP3 Nutende",
    "optional"
   ],
   [
    "W",
    "Rückzugsebene absolut",
    "optional"
   ],
   [
    "AK AL",
    "Aufmaß Rand / Boden",
    "optional"
   ],
   [
    "H",
    "1 Schruppen, 4 Schlichten, 14 beides",
    "optional"
   ],
   [
    "E",
    "Eintauchvorschub",
    "optional"
   ],
   [
    "QM",
    "Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen",
    "optional"
   ],
   [
    "BA WA",
    "Stufenbreite / Stufentiefe (mit QM2)",
    "optional"
   ],
   [
    "CB",
    "Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)",
    "optional"
   ],
   [
    "CM",
    "Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50) – bei flachen Taschen klein wählen, sonst fräst die Spitze in den Boden",
    "optional"
   ],
   [
    "RM",
    "Mindestradius der Schruppbahnen in % des Fräserdurchmessers",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG75 ZI-3 BP10 RP30 AN30 AO120 D3 V2 W10\nG79 X50 Y20 Z0\nG0 Z50\nM30",
  "task": {
   "q": "Definiere eine Kreisbogennut: Breite 10 mm, Radius der Nutmitte 30 mm, Start bei 0°, Öffnungswinkel 90°, Tiefe 3 mm, Zustellung 3 mm, Sicherheitsabstand 2 mm.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
   "post": "G79 X30 Y20 Z0\nG0 Z50\nM30",
   "sol": "G75 ZI-3 BP10 RP30 AN0 AO90 D3 V2",
   "need": [
    [
     "\\bG75\\b",
     "Kreisbogennut: G75."
    ]
   ],
   "hint": "G75 ZI… BP… RP… AN… AO… D… V…"
  },
  "s": "Zyklus für eine Nut auf einem Kreisbogen."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g34",
  "k": "G34 G35 G37",
  "t": "G34 / G35 / G37 – Konturtasche eröffnen und Technologie",
  "d": "<p>Mit dem <b>Konturtaschenzyklus</b> werden Taschen mit beliebiger Kontur ausgeräumt – auch mit Inseln, die stehen bleiben. Er besteht aus mehreren Sätzen in fester Reihenfolge:</p>\n<p><code>G34</code> eröffnet den Zyklus mit der <b>Tiefe</b> (<code>ZA</code> absolut oder <code>ZI</code> ab Oberfläche) und den Aufmaßen <code>AK</code> (Rand) und <code>AL</code> (Boden). Mit <code>T</code> und <code>D</code> im G34-Satz wird an den Eintauchpunkten <b>vorgebohrt</b>. Dazu gehören optional <code>DM</code> (kleinste Zustellung), <code>DR</code> (Reduzierwert), <code>VB</code> (Sicherheitsabstand zum Bohrgrund) und die Verweilzeit <code>U</code> mit der Einheit <code>O</code>.</p>\n<p><code>G35</code> legt das <b>Schruppen</b> fest: Werkzeug <code>T</code>, größte Zustelltiefe <code>D</code> ab Materialoberfläche, Drehzahl <code>S</code>, Vorschub <code>F</code> und Eintauchvorschub <code>E</code> (ohne E gilt E&nbsp;=&nbsp;F). <code>RM</code> ist der kleinste Radius der Schruppbahnen in Prozent des Fräserdurchmessers.</p>\n<p><code>G37</code> legt das <b>Schlichten</b> fest: <code>H4</code> fräst das Aufmaß ab, erst den Rand, dann den Boden. Mit <code>QM</code> wird die Bearbeitungsart gewählt: <code>QM1</code> Schlichten, <code>QM-1</code> Fasen der Oberkanten mit einem Fasenfräser (Breite <code>CB</code>), <code>QM2</code> eine <b>Stufe</b> am Rand (Breite <code>BA</code>, Tiefe <code>WA</code>) – die Maße wie bei G72. <code>EC</code> ist die Anzahl der Leerschnitte.</p>\n<p>Danach kommen die Konturen (G38 … G80) und der Aufruf G39. Die Werkzeuge wechselt der Zyklus selbst ein. Trochoidales HSC-Fräsen und Restschruppen (G36) sind im Simulator nicht umgesetzt.</p>",
  "p": [
   [
    "ZI ZA",
    "Tiefe der Tasche (G34)",
    "eine davon"
   ],
   [
    "AK AL",
    "Aufmaß Rand / Boden (G34)",
    "optional"
   ],
   [
    "T D",
    "Werkzeug / größte Zustelltiefe (G35, G37) – in G34: Vorbohren",
    "Pflicht"
   ],
   [
    "DM DR VB",
    "Vorbohren: kleinste Zustellung, Reduzierwert, Abstand zum Bohrgrund",
    "optional"
   ],
   [
    "U O",
    "Vorbohren: Verweilzeit und ihre Einheit",
    "optional"
   ],
   [
    "S F",
    "Drehzahl, Vorschub",
    "optional"
   ],
   [
    "E",
    "Eintauchvorschub (Standard E = F)",
    "optional"
   ],
   [
    "RM",
    "kleinster Radius der Fräsbahnen in % von Ø",
    "optional"
   ],
   [
    "H",
    "G37: H4 erst Rand, dann Boden",
    "optional"
   ],
   [
    "QM",
    "G37: QM1 Schlichten · QM-1 Fasen · QM2 Stufe",
    "optional"
   ],
   [
    "CB",
    "QM-1: Fasenbreite",
    "optional"
   ],
   [
    "BA WA",
    "QM2: Stufenbreite / Stufentiefe",
    "optional"
   ],
   [
    "EC",
    "G37: Anzahl der Leerschnitte",
    "optional"
   ]
  ],
  "m": "Reihenfolge: G34 → G35 (→ G36) → G37 → G38 … G80 → G39.",
  "exs": [
   {
    "t": "Tabellenbuch",
    "note": "Bearbeitungsbeispiel aus dem Tabellenbuch, ohne die gedrehte Ebene (G15).",
    "code": "%1 (UEBUNG)\nG17 G54 G90 G94\nG59 XA10 YA40 (NULLPUNKT W2 IN DIE TASCHENMITTE LINKS)\nG34 ZA-10 AK0.5 AL0.1 (TIEFE, AUFMASSE)\nG35 T1 D6 S2380 F760 E100 M13 (SCHRUPPEN)\nG37 T1 D6 S2380 F470 E100 H4 M13 (SCHLICHTEN)\nG38 H1 (TASCHE)\nG0 X38 Y25 (P1 STARTPUNKT)\nG3 X16.333 Y12.472 R25 (P2)\nG3 X16.333 Y-12.472 I3.667 J-12.472 (P3)\nG3 X59.667 Y-12.472 R25 (P4)\nG3 X59.667 Y12.472 I-3.667 J12.472 (P5)\nG3 X38 Y25 R25 (P1)\nG80\nG39 ZA0 V2 (AUFRUF)\nG0 Z50\nM30"
   },
   {
    "t": "Vorbohren und Stufe",
    "note": "Vorbohren mit T2 an der Eintauchstelle, dann eine Stufe am Rand mit QM2.",
    "code": "%1 (UEBUNG)\nG17 G54 G90 G94\nG59 XA10 YA40\nG34 ZA-10 AK0.5 AL0.1 T2 D4 VB1 (VORBOHREN MIT T2)\nG35 T1 D5 S2380 F760 E100 M13\nG37 T1 D10 S2380 F470 E100 H4 M13 QM2 BA2 WA2\nG38 H1 (TASCHE)\nG0 X38 Y25 (P1 STARTPUNKT)\nG3 X16.333 Y12.472 R25 (P2)\nG3 X16.333 Y-12.472 I3.667 J-12.472 (P3)\nG3 X59.667 Y-12.472 R25 (P4)\nG3 X59.667 Y12.472 I-3.667 J12.472 (P5)\nG3 X38 Y25 R25 (P1)\nG80\nG39 ZA0 V2\nG0 Z50\nM30"
   }
  ],
  "task": {
   "q": "Eröffne den Konturtaschenzyklus: Tiefe absolut −10 mm, Aufmaß am Rand 0,5 mm und am Boden 0,1 mm.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nG59 XA10 YA40\n",
   "post": "G35 T1 D6 S2380 F760 E100 M13\nG38 H1 (TASCHE)\nG0 X38 Y25 (P1 STARTPUNKT)\nG3 X16.333 Y12.472 R25 (P2)\nG3 X16.333 Y-12.472 I3.667 J-12.472 (P3)\nG3 X59.667 Y-12.472 R25 (P4)\nG3 X59.667 Y12.472 I-3.667 J12.472 (P5)\nG3 X38 Y25 R25 (P1)\nG80\nG39 ZA0 V2\nG0 Z50\nM30",
   "sol": "G34 ZA-10 AK0.5 AL0.1",
   "need": [
    [
     "\\bG34\\b",
     "Der Konturtaschenzyklus wird mit G34 eröffnet."
    ]
   ],
   "hint": "G34 ZA… AK… AL…"
  },
  "s": "Eröffnet den Konturtaschenzyklus und legt Werkzeuge und Technologie für Schruppen und Schlichten fest."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g38",
  "k": "G38 G80",
  "t": "G38 / G80 – Kontur der Tasche beschreiben",
  "d": "<p><code>G38</code> beschreibt eine Kontur des Konturtaschenzyklus. <code>H1</code> ist eine <b>Tasche</b>, <code>H2</code> eine <b>Insel</b> (bleibt stehen), <code>H3</code> eine Tasche in einer Insel.</p>\n<p>Nach G38 folgt der <b>Startpunkt</b> mit <code>G0</code>, dann die Konturelemente mit <code>G1</code>, <code>G2</code>, <code>G3</code> zurück zum Startpunkt, abgeschlossen mit <code>G80</code>. Zwischen zwei Elementen sind Rundungen und Fasen mit <code>RN</code> möglich. Die Sätze werden dabei nicht abgefahren, sondern nur gespeichert.</p>\n<p>Es dürfen mehrere Taschen und Inseln programmiert werden – jede mit eigenem G38 … G80. Ein Kreis wird aus zwei Halbkreisen zusammengesetzt.</p>",
  "p": [
   [
    "H",
    "H1 Tasche · H2 Insel · H3 Tasche in einer Insel",
    "Pflicht"
   ],
   [
    "G0",
    "Startpunkt der Kontur",
    "Pflicht"
   ],
   [
    "G1 G2 G3",
    "Konturelemente bis zurück zum Start",
    "Pflicht"
   ],
   [
    "RN",
    "Rundung / Fase zwischen zwei Elementen",
    "optional"
   ],
   [
    "G80",
    "Ende der Konturbeschreibung",
    "Pflicht"
   ]
  ],
  "m": "Startpunkt mit G0, Kontur geschlossen bis zum Startpunkt, dann G80.",
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nG59 XA10 YA40 (NULLPUNKT W2 IN DIE TASCHENMITTE LINKS)\nG34 ZA-10 AK0.5 AL0.1 (TIEFE, AUFMASSE)\nG35 T1 D6 S2380 F760 E100 M13 (SCHRUPPEN)\nG37 T1 D6 S2380 F470 E100 H4 M13 (SCHLICHTEN)\nG38 H1 (TASCHE)\nG0 X38 Y25 (P1 STARTPUNKT)\nG3 X16.333 Y12.472 R25 (P2)\nG3 X16.333 Y-12.472 I3.667 J-12.472 (P3)\nG3 X59.667 Y-12.472 R25 (P4)\nG3 X59.667 Y12.472 I-3.667 J12.472 (P5)\nG3 X38 Y25 R25 (P1)\nG80\nG38 H2 (RUNDE INSEL R8 IN DER MITTE)\nG0 X46 Y0\nG3 X30 Y0 R8\nG3 X46 Y0 R8\nG80\nG39 ZA0 V2\nG0 Z50\nM30",
  "task": {
   "q": "Ergänze in der Mitte der Tasche (X38 Y0) eine runde Insel mit Radius 8 mm. Beginne rechts bei X46 Y0 und beschreibe den Kreis mit zwei Halbkreisen.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nG59 XA10 YA40 (NULLPUNKT W2 IN DIE TASCHENMITTE LINKS)\nG34 ZA-10 AK0.5 AL0.1 (TIEFE, AUFMASSE)\nG35 T1 D6 S2380 F760 E100 M13 (SCHRUPPEN)\nG37 T1 D6 S2380 F470 E100 H4 M13 (SCHLICHTEN)\nG38 H1 (TASCHE)\nG0 X38 Y25 (P1 STARTPUNKT)\nG3 X16.333 Y12.472 R25 (P2)\nG3 X16.333 Y-12.472 I3.667 J-12.472 (P3)\nG3 X59.667 Y-12.472 R25 (P4)\nG3 X59.667 Y12.472 I-3.667 J12.472 (P5)\nG3 X38 Y25 R25 (P1)\nG80\n",
   "post": "G39 ZA0 V2\nG0 Z50\nM30",
   "sol": "G38 H2\nG0 X46 Y0\nG3 X30 Y0 R8\nG3 X46 Y0 R8\nG80",
   "need": [
    [
     "\\bG38\\b",
     "Konturen werden mit G38 beschrieben."
    ],
    [
     "\\bH2\\b",
     "Eine Insel ist H2."
    ],
    [
     "\\bG80\\b",
     "Die Konturbeschreibung endet mit G80."
    ]
   ],
   "hint": "G38 H2 · G0 X46 Y0 · G3 X30 Y0 R8 · G3 X46 Y0 R8 · G80"
  },
  "s": "Beschreibt die Kontur einer Tasche oder Insel für den Konturtaschenzyklus."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g39",
  "k": "G39",
  "t": "G39 – Konturtasche aufrufen",
  "d": "<p><code>G39</code> führt den Konturtaschenzyklus aus. Mit <code>ZA</code> (absolut) bzw. <code>ZI</code> wird die <b>Materialoberfläche</b> angegeben, <code>V</code> ist der Abstand der Sicherheitsebene von der Materialoberfläche.</p>\n<p>Bearbeitet wird, was vorher festgelegt wurde: mit G35 wird geschruppt, mit G37 geschlichtet. Die Tasche wird <b>konturparallel</b> ausgeräumt.</p>",
  "p": [
   [
    "ZA ZI",
    "Materialoberfläche",
    "eine davon"
   ],
   [
    "V",
    "Sicherheitsabstand über der Materialoberfläche",
    "Pflicht"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nG59 XA10 YA40 (NULLPUNKT W2 IN DIE TASCHENMITTE LINKS)\nG34 ZA-10 AK0.5 AL0.1 (TIEFE, AUFMASSE)\nG35 T1 D6 S2380 F760 E100 M13 (SCHRUPPEN)\nG37 T1 D6 S2380 F470 E100 H4 M13 (SCHLICHTEN)\nG38 H1 (TASCHE)\nG0 X38 Y25 (P1 STARTPUNKT)\nG3 X16.333 Y12.472 R25 (P2)\nG3 X16.333 Y-12.472 I3.667 J-12.472 (P3)\nG3 X59.667 Y-12.472 R25 (P4)\nG3 X59.667 Y12.472 I-3.667 J12.472 (P5)\nG3 X38 Y25 R25 (P1)\nG80\nG39 ZA0 V2 (AUFRUF WIE IM TABELLENBUCH)\nG0 Z50\nM30",
  "task": {
   "q": "Rufe die Konturtasche auf: Materialoberfläche ZA0, Sicherheitsabstand 3 mm.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nG59 XA10 YA40 (NULLPUNKT W2 IN DIE TASCHENMITTE LINKS)\nG34 ZA-10 AK0.5 AL0.1 (TIEFE, AUFMASSE)\nG35 T1 D6 S2380 F760 E100 M13 (SCHRUPPEN)\nG37 T1 D6 S2380 F470 E100 H4 M13 (SCHLICHTEN)\nG38 H1 (TASCHE)\nG0 X38 Y25 (P1 STARTPUNKT)\nG3 X16.333 Y12.472 R25 (P2)\nG3 X16.333 Y-12.472 I3.667 J-12.472 (P3)\nG3 X59.667 Y-12.472 R25 (P4)\nG3 X59.667 Y12.472 I-3.667 J12.472 (P5)\nG3 X38 Y25 R25 (P1)\nG80\n",
   "post": "G0 Z50\nM30",
   "sol": "G39 ZA0 V3",
   "need": [
    [
     "\\bG39\\b",
     "Aufruf der Konturtasche: G39."
    ]
   ],
   "hint": "G39 ZA… V…"
  },
  "s": "Führt den Konturtaschenzyklus aus: Tasche schruppen und schlichten, Inseln bleiben stehen."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g81",
  "k": "G81",
  "t": "G81 – Bohren",
  "d": "<p><code>G81</code> ist der einfache <b>Bohrzyklus</b>: Eilgang auf Sicherheitsabstand, mit Vorschub auf Tiefe, im Eilgang zurück.</p><p class=\"zk\">Ein Zyklus wird erst <b>definiert</b> und dann an einer Position <b>aufgerufen</b> (G79, G76, G77, G78). Gemeinsame Adressen: <code>ZI</code> Tiefe ab Materialoberfläche (negativ) oder <code>ZA</code> Tiefe absolut, <code>V</code> Sicherheitsabstand über der Oberfläche, <code>W</code> Rückzugsebene absolut, <code>E</code> Eintauchvorschub.</p><p>Die Bohrtiefe <code>ZI</code> gilt bis zur <b>Bohrerspitze</b>.</p>",
  "p": [
   [
    "ZI ZA",
    "Bohrtiefe ab Oberfläche / absolut",
    "eine davon"
   ],
   [
    "V",
    "Sicherheitsabstand über der Oberfläche",
    "Pflicht"
   ],
   [
    "W",
    "Rückzugsebene absolut",
    "optional"
   ],
   [
    "F",
    "Vorschub",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-15 V2 W10\nG79 X20 Y20 Z0\nG79 X80 Y20 Z0\nG79 X50 Y60 Z0\nG0 Z50\nM30",
  "task": {
   "q": "Definiere den Bohrzyklus: Tiefe 25 mm ab Oberfläche (durch), Sicherheitsabstand 2 mm, Rückzugsebene Z10.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\n",
   "post": "G79 X30 Y40 Z0\nG79 X70 Y40 Z0\nG0 Z50\nM30",
   "sol": "G81 ZI-25 V2 W10",
   "need": [
    [
     "\\bG81\\b",
     "Bohren: G81."
    ]
   ],
   "hint": "G81 ZI… V… W…"
  },
  "s": "Bohrzyklus: in einem Zug auf Tiefe bohren."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g82",
  "k": "G82",
  "t": "G82 – Tiefbohren mit Spanbruch",
  "d": "<p><code>G82</code> bohrt in <b>Zustellungen D</b>. Nach jeder Zustellung fährt der Bohrer nur ein kleines Stück zurück, damit der <b>Span bricht</b>. Voreinstellung: Rückzug um 1 mm (<code>VB</code>) mit einer Verweildauer von 1 Umdrehung.</p>\n<p>Optional: <code>DA</code> ist die erste Anbohrtiefe, gebohrt mit dem Anbohrvorschub <code>E</code>.</p><p class=\"zk\">Ein Zyklus wird erst <b>definiert</b> und dann an einer Position <b>aufgerufen</b> (G79, G76, G77, G78). Gemeinsame Adressen: <code>ZI</code> Tiefe ab Materialoberfläche (negativ) oder <code>ZA</code> Tiefe absolut, <code>V</code> Sicherheitsabstand über der Oberfläche, <code>W</code> Rückzugsebene absolut, <code>E</code> Eintauchvorschub.</p>",
  "p": [
   [
    "ZI ZA",
    "Bohrtiefe absolut / ab Oberfläche (negativ)",
    "eine davon"
   ],
   [
    "D",
    "Zustelltiefe",
    "Pflicht"
   ],
   [
    "V",
    "Sicherheitsabstand über der Oberfläche",
    "Pflicht"
   ],
   [
    "E",
    "Anbohrvorschub",
    "optional"
   ],
   [
    "W",
    "Rückzugsebene absolut",
    "optional"
   ],
   [
    "VB",
    "Rückzug nach jeder Zustellung (Voreinstellung 1 mm)",
    "optional"
   ],
   [
    "DA",
    "Anbohrtiefe inkremental",
    "optional"
   ],
   [
    "DR DM",
    "Reduzierwert / Mindestzustellung",
    "optional"
   ],
   [
    "U",
    "Verweilzeit am Bohrgrund",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG82 ZI-18 D5 V2 W10\nG79 X30 Y40 Z0\nG79 X70 Y40 Z0\nG0 Z50\nM30",
  "task": {
   "q": "Definiere Tiefbohren mit Spanbruch: Tiefe 18 mm, Zustellung 4 mm, Sicherheitsabstand 2 mm, Rückzugsebene Z10.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\n",
   "post": "G79 X50 Y40 Z0\nG0 Z50\nM30",
   "sol": "G82 ZI-18 D4 V2 W10",
   "need": [
    [
     "\\bG82\\b",
     "Spanbruch: G82."
    ]
   ],
   "hint": "G82 ZI… D… V… W…"
  },
  "s": "Tiefbohren in Stufen; nach jeder Zustellung kurzer Rückzug zum Spanbrechen."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g83",
  "k": "G83",
  "t": "G83 – Tiefbohren mit Entspanen",
  "d": "<p><code>G83</code> bohrt ebenfalls in Zustellungen <code>D</code>, fährt aber nach jeder Zustellung <b>ganz heraus</b> auf den Sicherheitsabstand V (Voreinstellung). So werden die Späne aus tiefen Bohrungen entfernt. Danach fährt der Bohrer im Eilgang wieder bis <code>VB</code> über den Bohrgrund und bohrt weiter.</p><p class=\"zk\">Ein Zyklus wird erst <b>definiert</b> und dann an einer Position <b>aufgerufen</b> (G79, G76, G77, G78). Gemeinsame Adressen: <code>ZI</code> Tiefe ab Materialoberfläche (negativ) oder <code>ZA</code> Tiefe absolut, <code>V</code> Sicherheitsabstand über der Oberfläche, <code>W</code> Rückzugsebene absolut, <code>E</code> Eintauchvorschub.</p>",
  "p": [
   [
    "ZI ZA",
    "Bohrtiefe absolut / ab Oberfläche (negativ)",
    "eine davon"
   ],
   [
    "D",
    "Zustelltiefe",
    "Pflicht"
   ],
   [
    "V",
    "Sicherheitsabstand über der Oberfläche",
    "Pflicht"
   ],
   [
    "E",
    "Anbohrvorschub",
    "optional"
   ],
   [
    "W",
    "Rückzugsebene absolut",
    "optional"
   ],
   [
    "VB",
    "Sicherheitsabstand zum Bohrgrund",
    "optional"
   ],
   [
    "DA",
    "Anbohrtiefe inkremental",
    "optional"
   ],
   [
    "DR DM",
    "Reduzierwert / Mindestzustellung",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG83 ZI-18 D6 V2 W10\nG79 X50 Y40 Z0\nG0 Z50\nM30",
  "task": {
   "q": "Definiere Tiefbohren mit Entspanen: Tiefe 18 mm, Zustellung 6 mm, Sicherheitsabstand 2 mm, Rückzugsebene Z10.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\n",
   "post": "G79 X50 Y40 Z0\nG0 Z50\nM30",
   "sol": "G83 ZI-18 D6 V2 W10",
   "need": [
    [
     "\\bG83\\b",
     "Entspanen: G83."
    ]
   ],
   "hint": "Wie G82, nur mit G83."
  },
  "s": "Tiefbohren in Stufen; nach jeder Zustellung ganz heraus zum Entspanen."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g84",
  "k": "G84",
  "t": "G84 – Gewindebohren",
  "d": "<p><code>G84</code> schneidet ein Gewinde mit dem Gewindebohrer. Unter <code>F</code> steht hier die <b>Gewindesteigung in mm/U</b> (M8: 1,25), im Zyklussatz die Drehrichtung: <code>M3</code> Rechtsgewinde, <code>M4</code> Linksgewinde.</p>\n<p>Am Grund kehrt die Spindel um und der Gewindebohrer fährt heraus. Das Kernloch (bei M8: Ø 6,8) muss vorher gebohrt sein.</p><p class=\"zk\">Ein Zyklus wird erst <b>definiert</b> und dann an einer Position <b>aufgerufen</b> (G79, G76, G77, G78). Gemeinsame Adressen: <code>ZI</code> Tiefe ab Materialoberfläche (negativ) oder <code>ZA</code> Tiefe absolut, <code>V</code> Sicherheitsabstand über der Oberfläche, <code>W</code> Rückzugsebene absolut, <code>E</code> Eintauchvorschub.</p>",
  "p": [
   [
    "ZI ZA",
    "Gewindetiefe",
    "eine davon"
   ],
   [
    "F",
    "Steigung in mm/U",
    "Pflicht"
   ],
   [
    "M3 M4",
    "Rechts- / Linksgewinde",
    "eine davon"
   ],
   [
    "V",
    "Sicherheitsabstand über der Oberfläche",
    "Pflicht"
   ],
   [
    "W",
    "Rückzugsebene absolut",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT8 M6 (GEWINDEBOHRER M8)\nS400 M3\nG84 ZI-15 F1.25 M3 V5 W10\nG79 X50 Y40 Z0\nG0 Z50\nM30",
  "task": {
   "q": "Definiere das Gewindebohren M8 (Steigung 1,25 mm) als Rechtsgewinde: Tiefe 15 mm, Sicherheitsabstand 5 mm, Rückzugsebene Z10.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT8 M6 (GEWINDEBOHRER M8)\nS400 M3\n",
   "post": "G79 X50 Y40 Z0\nG0 Z50\nM30",
   "sol": "G84 ZI-15 F1.25 M3 V5 W10",
   "need": [
    [
     "\\bG84\\b",
     "Gewindebohren: G84."
    ],
    [
     "\\bM3\\b",
     "Rechtsgewinde: M3 im Zyklussatz."
    ]
   ],
   "hint": "G84 ZI… F… M3 V… W…"
  },
  "s": "Gewindebohren mit dem Gewindebohrer; der Vorschub F ist die Steigung."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g8586",
  "k": "G85 G86",
  "t": "G85 / G86 – Reiben und Ausdrehen",
  "d": "<p><code>G85</code> <b>Reiben</b>: Die Reibahle fährt mit Vorschub auf Tiefe und mit dem <b>Rückzugsvorschub E</b> wieder heraus – nicht im Eilgang, damit die Bohrungswand nicht beschädigt wird.</p>\n<p><code>G86</code> <b>Ausdrehen</b>: mit einem Ausdrehwerkzeug auf Tiefe; die Spindel hält am Grund an, bevor herausgefahren wird.</p><p class=\"zk\">Ein Zyklus wird erst <b>definiert</b> und dann an einer Position <b>aufgerufen</b> (G79, G76, G77, G78). Gemeinsame Adressen: <code>ZI</code> Tiefe ab Materialoberfläche (negativ) oder <code>ZA</code> Tiefe absolut, <code>V</code> Sicherheitsabstand über der Oberfläche, <code>W</code> Rückzugsebene absolut, <code>E</code> Eintauchvorschub.</p>",
  "p": [
   [
    "ZI ZA",
    "Tiefe",
    "eine davon"
   ],
   [
    "E",
    "Rückzugsvorschub (G85)",
    "optional"
   ],
   [
    "V",
    "Sicherheitsabstand über der Oberfläche",
    "Pflicht"
   ],
   [
    "W",
    "Rückzugsebene absolut",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG85 ZI-15 E300 V2 W10 (REIBEN)\nG79 X30 Y40 Z0\nG86 ZI-15 V2 W10 (AUSDREHEN)\nG79 X70 Y40 Z0\nG0 Z50\nM30",
  "task": {
   "q": "Definiere das Reiben: Tiefe 15 mm, Rückzugsvorschub 300 mm/min, Sicherheitsabstand 2 mm, Rückzugsebene Z10.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\n",
   "post": "G79 X50 Y40 Z0\nG0 Z50\nM30",
   "sol": "G85 ZI-15 E300 V2 W10",
   "need": [
    [
     "\\bG85\\b",
     "Reiben: G85."
    ]
   ],
   "hint": "G85 ZI… E… V… W…"
  },
  "s": "Reiben (G85) und Ausdrehen (G86) einer vorgebohrten Bohrung.",
  "m": "Beim Ausdrehen (G86) steht die Spindel während des Rückzugs."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g87",
  "k": "G87",
  "t": "G87 – Bohrfräsen",
  "d": "<p><code>G87</code> erzeugt eine Bohrung mit einem <b>Fräser</b>: Er fährt auf einer <b>Schraubenlinie</b> in die Tiefe und am Grund einen Vollkreis. So lassen sich beliebige Durchmesser mit einem Werkzeug herstellen.</p>\n<p><code>R</code> ist der Bohrungsradius, <code>D</code> die Zustellung je Umlauf, <code>BG2</code>/<code>BG3</code> die Richtung (im / gegen den Uhrzeigersinn).</p><p class=\"zk\">Ein Zyklus wird erst <b>definiert</b> und dann an einer Position <b>aufgerufen</b> (G79, G76, G77, G78). Gemeinsame Adressen: <code>ZI</code> Tiefe ab Materialoberfläche (negativ) oder <code>ZA</code> Tiefe absolut, <code>V</code> Sicherheitsabstand über der Oberfläche, <code>W</code> Rückzugsebene absolut, <code>E</code> Eintauchvorschub.</p>",
  "p": [
   [
    "R",
    "Radius der Bohrung",
    "Pflicht"
   ],
   [
    "ZI ZA",
    "Bohrungstiefe ab Oberfläche / absolut",
    "eine davon"
   ],
   [
    "D",
    "Zustellung pro Schraubenlinie (Helix-Steigung)",
    "Pflicht"
   ],
   [
    "BG",
    "BG2 im Uhrzeigersinn, BG3 gegen den Uhrzeigersinn (ohne: BG3)",
    "optional"
   ],
   [
    "V",
    "Sicherheitsabstand über der Oberfläche",
    "Pflicht"
   ],
   [
    "W",
    "Rückzugsebene absolut",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG87 ZI-10 R10 D2 V2 W10 BG3\nG79 X50 Y40 Z0\nG0 Z50\nM30",
  "task": {
   "q": "Definiere Bohrfräsen für eine Bohrung Ø 16 mm, Tiefe 10 mm, Zustellung 2 mm je Umlauf, Sicherheitsabstand 2 mm, gegen den Uhrzeigersinn.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
   "post": "G79 X50 Y40 Z0\nG0 Z50\nM30",
   "sol": "G87 ZI-10 R8 D2 V2 BG3",
   "need": [
    [
     "\\bG87\\b",
     "Bohrfräsen: G87."
    ]
   ],
   "hint": "R ist der Radius: 16 / 2."
  },
  "s": "Fräst eine Bohrung auf einer Schraubenlinie."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g88",
  "k": "G88",
  "t": "G88 – Innengewindefräsen",
  "d": "<p><code>G88</code> fräst ein <b>Innengewinde</b> mit dem Gewindefräser auf einer Schraubenlinie. <code>DN</code> ist der Nenndurchmesser, <code>D</code> die Steigung: <code>D+</code> von oben nach unten, <code>D−</code> von unten nach oben. <code>Q</code> ist die Anzahl der Gewinderillen am Fräser.</p>\n<p>Rechtsgewinde: <code>BG2</code> mit D+ oder <code>BG3</code> mit D−. Das Kernloch muss vorher gebohrt sein.</p><p class=\"zk\">Ein Zyklus wird erst <b>definiert</b> und dann an einer Position <b>aufgerufen</b> (G79, G76, G77, G78). Gemeinsame Adressen: <code>ZI</code> Tiefe ab Materialoberfläche (negativ) oder <code>ZA</code> Tiefe absolut, <code>V</code> Sicherheitsabstand über der Oberfläche, <code>W</code> Rückzugsebene absolut, <code>E</code> Eintauchvorschub.</p>",
  "p": [
   [
    "DN",
    "Nenndurchmesser des Gewindes",
    "Pflicht"
   ],
   [
    "D",
    "Steigung: D+ von oben nach unten, D− von unten nach oben",
    "Pflicht"
   ],
   [
    "Q",
    "Anzahl der Gewinderillen am Fräser",
    "Pflicht"
   ],
   [
    "BG",
    "BG2 im Uhrzeigersinn, BG3 gegen den Uhrzeigersinn",
    "optional"
   ],
   [
    "ZI ZA",
    "Gewindetiefe",
    "eine davon"
   ],
   [
    "V",
    "Sicherheitsabstand über der Oberfläche",
    "Pflicht"
   ],
   [
    "W",
    "Rückzugsebene absolut",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT10 M6 (GEWINDEFRAESER P1,5)\nS3000 F300 M3\nG88 ZI-12 DN16 D1.5 Q1 V2 W10 BG2 (M16, RECHTSGEWINDE VON OBEN)\nG79 X50 Y40 Z0\nG0 Z50\nM30",
  "task": {
   "q": "Definiere ein Innengewinde M20 × 1,5 als Rechtsgewinde, von unten nach oben gefräst (BG3): Tiefe 12 mm, Fräser mit einer Rille, Sicherheitsabstand 2 mm.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT10 M6 (GEWINDEFRAESER P1,5)\nS3000 F300 M3\n",
   "post": "G79 X50 Y40 Z0\nG0 Z50\nM30",
   "sol": "G88 ZI-12 DN20 D-1.5 Q1 V2 BG3",
   "need": [
    [
     "\\bG88\\b",
     "Innengewindefräsen: G88."
    ],
    [
     "\\bBG3\\b",
     "Die Richtung ist BG3."
    ]
   ],
   "hint": "Von unten nach oben → D negativ."
  },
  "s": "Fräst ein Innengewinde auf einer Schraubenlinie."
 },
 {
  "g": "Bearbeitungszyklen",
  "id": "g80",
  "k": "G80",
  "t": "G80 – Zyklusdefinition löschen",
  "d": "<p>Eine Zyklusdefinition bleibt gespeichert, bis sie durch eine neue ersetzt oder mit <code>G80</code> gelöscht wird. Nach G80 führt ein Aufruf wie G79 zu einer Fehlermeldung – so wird verhindert, dass versehentlich ein alter Zyklus ausgeführt wird.</p>",
  "p": [
   [
    "G80",
    "Zyklusdefinition löschen",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-10 V2 W10\nG79 X30 Y40 Z0\nG79 X70 Y40 Z0\nG80 (ZYKLUS LOESCHEN)\nG0 Z50\nM30",
  "task": {
   "q": "Alle Bohrungen sind gebohrt. Lösche die Zyklusdefinition.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-10 V2 W10\nG79 X30 Y40 Z0\nG79 X70 Y40 Z0",
   "post": "G0 Z50\nM30",
   "sol": "G80",
   "need": [
    [
     "\\bG80\\b",
     "Zyklus löschen: G80."
    ]
   ],
   "hint": "Ein Befehl ohne Adressen."
  },
  "s": "Löscht die gespeicherte Zyklusdefinition."
 },
 {
  "g": "Zyklusaufrufe",
  "id": "g79",
  "k": "G79",
  "t": "G79 – Zyklusaufruf an einem Punkt",
  "d": "<p><code>G79</code> ruft den zuletzt definierten Zyklus an <b>einem Punkt</b> auf. <code>X Y</code> ist der Bezugspunkt der Geometrie (z. B. Bohrungs- oder Taschenmitte), <code>Z</code> die <b>Materialoberfläche</b> an dieser Stelle.</p>\n<p>Mit <code>AR</code> wird die Geometrie (z. B. eine Tasche) um diesen Winkel gedreht.</p>",
  "p": [
   [
    "X Y",
    "Bezugspunkt der Geometrie",
    "optional"
   ],
   [
    "Z",
    "Materialoberfläche (ohne: aktuelle Position)",
    "optional"
   ],
   [
    "AR",
    "Drehung der Zyklusgeometrie",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-10 V2 W10\nG79 X20 Y20 Z0\nG79 X80 Y60 Z0\nG0 Z50\nM30",
  "task": {
   "q": "Rufe den definierten Bohrzyklus am Punkt X30 Y40 auf. Die Materialoberfläche liegt bei Z0.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-10 V2 W10\n",
   "post": "G0 Z50\nM30",
   "sol": "G79 X30 Y40 Z0",
   "need": [
    [
     "\\bG79\\b",
     "Aufruf an einem Punkt: G79."
    ]
   ],
   "hint": "G79 X… Y… Z…"
  },
  "s": "Führt den definierten Zyklus an einem Punkt aus.",
  "m": "V und ZI des Zyklus zählen ab der Materialoberfläche Z am Aufrufpunkt."
 },
 {
  "g": "Zyklusaufrufe",
  "id": "g78",
  "k": "G78",
  "t": "G78 – Zyklusaufruf an einem Polarpunkt",
  "d": "<p><code>G78</code> ruft den Zyklus an einem <b>polar bemaßten Punkt</b> auf: Pol <code>IA JA</code> (oder inkremental <code>I J</code>), Abstand <code>RP</code>, Winkel <code>AP</code>, dazu <code>Z</code> für die Oberfläche.</p>",
  "p": [
   [
    "IA JA",
    "Pol (I J inkremental)",
    "Pflicht"
   ],
   [
    "RP",
    "Abstand zum Pol",
    "Pflicht"
   ],
   [
    "AP",
    "Winkel",
    "Pflicht"
   ],
   [
    "Z",
    "Materialoberfläche (ohne: aktuelle Position)",
    "optional"
   ],
   [
    "AR",
    "Drehung der Geometrie",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-10 V2 W10\nG78 IA50 JA40 RP25 AP30 Z0\nG78 IA50 JA40 RP25 AP150 Z0\nG78 IA50 JA40 RP25 AP270 Z0\nG0 Z50\nM30",
  "task": {
   "q": "Rufe den Bohrzyklus polar auf: Pol X50 Y40, Abstand 25 mm, Winkel 45°, Oberfläche Z0.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-10 V2 W10\n",
   "post": "G0 Z50\nM30",
   "sol": "G78 IA50 JA40 RP25 AP45 Z0",
   "need": [
    [
     "\\bG78\\b",
     "Aufruf an einem Polarpunkt: G78."
    ]
   ],
   "hint": "G78 IA… JA… RP… AP… Z…"
  },
  "s": "Führt den Zyklus an einem Punkt in Polarkoordinaten aus.",
  "m": "V und ZI des Zyklus zählen ab der Materialoberfläche Z am Aufrufpunkt."
 },
 {
  "g": "Zyklusaufrufe",
  "id": "g76",
  "k": "G76",
  "t": "G76 – Zyklusaufruf auf einer Geraden",
  "d": "<p><code>G76</code> ruft den Zyklus mehrfach auf einer <b>Geraden</b> auf: <code>X Y</code> ist der erste Punkt, <code>AS</code> die Richtung, <code>D</code> der Abstand der Punkte und <code>O</code> ihre Anzahl, <code>Z</code> die Oberfläche.</p>\n<p>Mit <code>Q1</code> entsteht ein Rahmen, mit <code>Q2</code> ein Gitter; die zweite Richtung wird dann mit <code>AI DI OI</code> angegeben.</p>",
  "p": [
   [
    "X Y",
    "erster Punkt",
    "optional"
   ],
   [
    "Z",
    "Materialoberfläche",
    "optional"
   ],
   [
    "AS",
    "Winkel der Geraden zur X-Achse",
    "Pflicht"
   ],
   [
    "D",
    "Abstand der Aufrufpunkte",
    "Pflicht"
   ],
   [
    "O",
    "Anzahl der Aufrufpunkte",
    "Pflicht"
   ],
   [
    "Q1 Q2",
    "Rahmen / Gitter mit AI DI OI",
    "optional"
   ],
   [
    "AR",
    "Drehwinkel des Objekts",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-10 V2 W10\nG76 X20 Y20 Z0 AS0 D20 O4 (VIER BOHRUNGEN IN X)\nG76 X20 Y50 Z0 AS0 D20 O4 Q2 AI90 DI15 OI2 (GITTER 4 X 2)\nG0 Z50\nM30",
  "task": {
   "q": "Bohre 5 Bohrungen auf einer Linie in X-Richtung: erste Bohrung bei X10 Y40, Abstand 20 mm, Oberfläche Z0.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-10 V2 W10\n",
   "post": "G0 Z50\nM30",
   "sol": "G76 X10 Y40 Z0 AS0 D20 O5",
   "need": [
    [
     "\\bG76\\b",
     "Aufruf auf einer Geraden: G76."
    ]
   ],
   "hint": "G76 X… Y… Z… AS0 D… O…"
  },
  "s": "Führt den Zyklus an mehreren Punkten auf einer Geraden aus.",
  "m": "V und ZI des Zyklus zählen ab der Materialoberfläche Z am Aufrufpunkt."
 },
 {
  "g": "Zyklusaufrufe",
  "id": "g77",
  "k": "G77",
  "t": "G77 – Zyklusaufruf auf einem Lochkreis",
  "d": "<p><code>G77</code> ruft den Zyklus auf einem <b>Lochkreis</b> auf: Mittelpunkt <code>IA JA</code>, Radius <code>R</code>, Startwinkel <code>AN</code>, Teilungswinkel <code>AI</code> (oder Endwinkel <code>AP</code>), Anzahl <code>O</code>, Oberfläche <code>Z</code>.</p>\n<p>Mit <code>Q1</code> wird die Zyklusgeometrie mitgedreht, <code>RI OI</code> erzeugen konzentrische Kreise.</p>\n<p><code>H</code> legt die Rückfahrt fest: <code>H1</code> (Standard) zwischen den Positionen auf die Sicherheitsebene, <code>H2</code> auf die Rückzugsebene, <code>H3</code> wie H1, aber auf dem <b>Teilkreis</b> zur nächsten Position – z. B. um einen Zapfen herum. Der Vorschub dafür ist <code>FP</code>, sonst F.</p>",
  "p": [
   [
    "IA JA",
    "Lochkreismittelpunkt",
    "Pflicht"
   ],
   [
    "R",
    "Lochkreisradius",
    "Pflicht"
   ],
   [
    "AN",
    "Startwinkel",
    "Pflicht"
   ],
   [
    "AI AP",
    "Segmentwinkel / Endwinkel",
    "eine davon"
   ],
   [
    "O",
    "Anzahl der Aufrufpunkte",
    "Pflicht"
   ],
   [
    "Z",
    "Materialoberfläche",
    "Pflicht"
   ],
   [
    "H",
    "H1 Sicherheitsebene · H2 Rückzugsebene · H3 auf dem Teilkreis",
    "optional"
   ],
   [
    "FP",
    "Positioniervorschub bei H3",
    "optional"
   ],
   [
    "RI",
    "Radiusinkrement konzentrischer Kreise",
    "optional"
   ],
   [
    "OI",
    "Anzahl konzentrischer Kreise",
    "optional"
   ],
   [
    "Q1",
    "Zyklusgeometrie an jedem Punkt mitdrehen",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-10 V2 W10\nG77 IA50 JA40 R25 AN0 AI60 O6 Z0\nG0 Z50\nM30",
  "task": {
   "q": "Bohre 8 Bohrungen auf einem Lochkreis mit Radius 30 mm um X50 Y40, beginnend bei 0°, gleichmäßig verteilt. Oberfläche Z0.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\nG81 ZI-10 V2 W10\n",
   "post": "G0 Z50\nM30",
   "sol": "G77 IA50 JA40 R30 AN0 AI45 O8 Z0",
   "need": [
    [
     "\\bG77\\b",
     "Lochkreis: G77."
    ]
   ],
   "hint": "360° / 8 = 45° Teilungswinkel."
  },
  "s": "Führt den Zyklus an mehreren Punkten auf einem Lochkreis aus.",
  "m": "V und ZI des Zyklus zählen ab der Materialoberfläche Z am Aufrufpunkt."
 },
 {
  "g": "Technologie",
  "id": "tm6",
  "k": "T M6",
  "t": "T und M6 – Werkzeugwechsel",
  "d": "<p>Mit <code>T</code> wird das Werkzeug aus der <b>Werkzeugtabelle</b> gewählt, mit <code>M6</code> wird es <b>eingewechselt</b>. Die Spindel fährt dazu im Eilgang senkrecht nach oben auf die Höhe des Werkzeugwechselpunkts, X und Y bleiben stehen. Den ganzen Werkzeugwechselpunkt fährt nur <code>G14</code> an. Nach PAL 2020 steht der Werkzeugwechsel in einem eigenen Satz <code>T… M6</code>, die Schnittdaten folgen im nächsten Satz (z. B. <code>S2000 F150 M3</code>). <code>T</code> ohne M6 wählt das Werkzeug nur vor.</p>\n<p><code>T0 M6</code> legt das Werkzeug ab. Mit <code>TC</code> wird gewählt, aus welchem <b>Korrekturspeicher</b> Länge und Radius des Werkzeugs genommen werden (Standard TC1). Mit <code>TR</code> und <code>TL</code> werden Radius und Länge des Werkzeugs <b>inkrementell verändert</b>: <code>T9 TR0.5 TL0.1 M6</code> lässt beim Schruppen 0,5 mm am Rand und 0,1 mm am Boden stehen. Die Werte gelten bis zum nächsten Werkzeugwechsel oder <code>TC</code>.</p>\n<p>Werkzeuge in den Übungen: T1 Schaftfräser Ø10, T2 Bohrer Ø8, T3 Radiusfräser Ø6, T4 Fasenfräser, T5 Planfräser Ø40, T7 NC-Anbohrer, T8 Gewindebohrer M8, T10 Gewindefräser.</p>",
  "p": [
   [
    "T",
    "Werkzeugnummer aus der Werkzeugtabelle",
    "Pflicht"
   ],
   [
    "M6",
    "Werkzeug einwechseln",
    "Pflicht"
   ],
   [
    "T0 M6",
    "Werkzeug ablegen",
    ""
   ],
   [
    "TC",
    "Nummer des Korrekturspeichers",
    "optional"
   ],
   [
    "TR TL",
    "Radius / Länge inkrementell verändern (Aufmaß)",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT7 M6 (NC-ANBOHRER)\nS2000 F150 M3\nG0 X50 Y40 Z2\nG1 Z-3\nG0 Z50\nT2 M6 (BOHRER D8)\nS2000 F150 M3\nG0 X50 Y40 Z2\nG1 Z-15\nG0 Z50\nM30",
  "task": {
   "q": "Wechsle den Radiusfräser T3 ein.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6\nS3000 F300 M3\nG0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50",
   "post": "S4000 M3\nG0 X50 Y40 Z2\nG0 Z50\nM30",
   "sol": "T3 M6",
   "state": [
    "tool"
   ],
   "hint": "T mit der Nummer und M6."
  },
  "s": "Wählt ein Werkzeug und wechselt es in die Spindel ein."
 },
 {
  "g": "Technologie",
  "id": "g9495",
  "k": "F G94 G95",
  "t": "F mit G94 / G95 – Vorschub",
  "d": "<p><code>F</code> steht für den Vorschub. Bei <code>G94</code> (Standard) ist F der <b>Vorschub in mm/min</b>.</p>\n<p>Bei <code>G95</code> ist F der <b>Vorschub in mm je Umdrehung</b>. Die Steuerung berechnet den Vorschub aus der Drehzahl: vf = f · n, z. B. F0.1 bei 2000 1/min = 200 mm/min. G95 ist beim Bohren üblich.</p>",
  "p": [
   [
    "G94 F",
    "Vorschub in mm/min (Standard)",
    ""
   ],
   [
    "G95 F",
    "Vorschub in mm je Umdrehung",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6\nS2000 M3\nG95 F0.1 (0,1 MM/U = 200 MM/MIN)\nG0 X50 Y40 Z2\nG1 Z-15\nG0 Z50\nG94\nM30",
  "task": {
   "q": "Stelle für das Bohren einen Vorschub von 0,12 mm pro Umdrehung ein.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT2 M6\nS2000 M3",
   "post": "G0 X50 Y40 Z2\nG1 Z-15\nG0 Z50\nM30",
   "sol": "G95 F0.12",
   "state": [
    "feedMode",
    "F"
   ],
   "hint": "G95 und F."
  },
  "s": "Legt fest, ob der Vorschub F in mm/min oder in mm/U gilt."
 },
 {
  "g": "Technologie",
  "id": "g9697",
  "k": "S G97 G96 G92",
  "t": "S mit G97 / G96 / G92 – Drehzahl",
  "d": "<p><code>S</code> steht für die Drehzahl. Bei <code>G97</code> (Standard) ist S die <b>Drehzahl in 1/min</b>.</p>\n<p>Bei <code>G96</code> ist S die <b>Schnittgeschwindigkeit vc in m/min</b>. Die Steuerung berechnet die Drehzahl aus dem Werkzeugdurchmesser: n = vc · 1000 / (π · d). Mit <code>G92 S…</code> wird dafür eine <b>Höchstdrehzahl</b> festgelegt.</p>",
  "p": [
   [
    "G97 S",
    "Drehzahl in 1/min (Standard)",
    ""
   ],
   [
    "G96 S",
    "Schnittgeschwindigkeit vc in m/min",
    ""
   ],
   [
    "G92 S",
    "Höchstdrehzahl für G96",
    "optional"
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (D10)\nG92 S5000 (HOECHSTENS 5000 1/MIN)\nG96 S120 M3 (VC 120 M/MIN = 3820 1/MIN)\nF300\nG0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50\nM30",
  "task": {
   "q": "Begrenze die Drehzahl auf 4000 1/min und stelle dann eine konstante Schnittgeschwindigkeit von 200 m/min ein.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6",
   "post": "F300 M3\nG0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50\nM30",
   "sol": "G92 S4000\nG96 S200",
   "state": [
    "spMode",
    "n"
   ],
   "hint": "Erst G92 S…, dann G96 S…."
  },
  "s": "Legt die Drehzahl fest – direkt oder über die Schnittgeschwindigkeit."
 },
 {
  "g": "Zusatzfunktionen",
  "id": "m345",
  "k": "M3 M4 M5",
  "t": "M3 / M4 / M5 – Spindel",
  "d": "<p><code>M3</code> schaltet die Spindel im <b>Uhrzeigersinn</b> (rechts) ein, <code>M4</code> <b>gegen den Uhrzeigersinn</b> (links), <code>M5</code> hält sie an. Die Drehzahl S steht meist im selben Satz.</p>\n<p>Die üblichen rechtsschneidenden Fräser und Bohrer brauchen M3. Fräsen mit stehender Spindel meldet der Simulator als Kollision.</p>",
  "p": [
   [
    "M3",
    "Spindel rechts",
    ""
   ],
   [
    "M4",
    "Spindel links",
    ""
   ],
   [
    "M5",
    "Spindel aus",
    ""
   ],
   [
    "S",
    "Drehzahl",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6\nS3000 F300 M3 (SPINDEL RECHTS)\nG0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50\nM5 (SPINDEL AUS)\nM30",
  "task": {
   "q": "Schalte die Spindel rechtsdrehend mit 2500 1/min ein.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6\nF300",
   "post": "G0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50\nM30",
   "sol": "S2500 M3",
   "state": [
    "spindle",
    "n"
   ],
   "hint": "S… und M3 in einem Satz."
  },
  "s": "Schaltet die Spindel rechts, links oder aus."
 },
 {
  "g": "Zusatzfunktionen",
  "id": "m89",
  "k": "M8 M9 M13…",
  "t": "M8 / M9 / M13 / M14 / M15 – Kühlmittel",
  "d": "<p><code>M8</code> schaltet das <b>Kühlmittel</b> ein, <code>M9</code> aus.</p>\n<p>Kombiniert: <code>M13</code> = Spindel rechts <b>und</b> Kühlmittel an, <code>M14</code> = Spindel links und Kühlmittel an, <code>M15</code> = Spindel und Kühlmittel aus. Im Simulator ist der Kühlmittelstrahl in der 3D-Ansicht zu sehen.</p>",
  "p": [
   [
    "M8",
    "Kühlmittel an",
    ""
   ],
   [
    "M9",
    "Kühlmittel aus",
    ""
   ],
   [
    "M13",
    "Spindel rechts + Kühlmittel",
    ""
   ],
   [
    "M14",
    "Spindel links + Kühlmittel",
    ""
   ],
   [
    "M15",
    "Spindel und Kühlmittel aus",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6\nS3000 F300 M13 (SPINDEL RECHTS UND KUEHLMITTEL)\nG0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50\nM15 (BEIDES AUS)\nM30",
  "task": {
   "q": "Schalte mit einem einzigen Befehl die Spindel rechtsdrehend und das Kühlmittel ein (Drehzahl 3000 1/min).",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6\nF300",
   "post": "G0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50\nM30",
   "sol": "S3000 M13",
   "state": [
    "spindle",
    "coolant",
    "n"
   ],
   "need": [
    [
     "\\bM13\\b",
     "Spindel rechts und Kühlmittel zusammen: M13."
    ]
   ],
   "hint": "S3000 und eine kombinierte M-Funktion."
  },
  "s": "Schaltet das Kühlmittel ein oder aus, auch zusammen mit der Spindel."
 },
 {
  "g": "Zusatzfunktionen",
  "id": "m01",
  "k": "M0 M1",
  "t": "M0 / M1 – Programmierter Halt",
  "d": "<p><code>M0</code> hält das Programm an, z. B. zum Umspannen, Messen oder Späne entfernen. Weiter geht es mit <b>Zyklus-Start</b>.</p>\n<p><code>M1</code> ist ein <b>wahlweiser Halt</b>: Er wirkt nur, wenn an der Maschine „wahlweiser Halt“ eingeschaltet ist. Im Simulator wird M1 übergangen.</p>",
  "p": [
   [
    "M0",
    "programmierter Halt",
    ""
   ],
   [
    "M1",
    "wahlweiser Halt",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50\nM0 (HALT: MASS PRUEFEN)\nG0 X20 Y60 Z2\nG1 Z-2\nG1 X80\nG0 Z50\nM30",
  "task": {
   "q": "Nach der ersten Nut soll das Programm anhalten, damit gemessen werden kann.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50",
   "post": "G0 X20 Y60 Z2\nG1 Z-2\nG1 X80\nG0 Z50\nM30",
   "sol": "M0",
   "state": [
    "stops"
   ],
   "hint": "Programmierter Halt."
  },
  "s": "Hält das Programm an – immer (M0) oder wahlweise (M1)."
 },
 {
  "g": "Zusatzfunktionen",
  "id": "m1730",
  "k": "M17 M30",
  "t": "M17 / M30 – Unterprogramm- und Programmende",
  "d": "<p><code>M30</code> beendet das <b>Hauptprogramm</b> und setzt es auf den Anfang zurück.</p>\n<p><code>M17</code> beendet ein <b>Unterprogramm</b>: Das Programm springt zurück in den Satz nach dem Aufruf G22.</p>",
  "p": [
   [
    "M17",
    "Unterprogrammende",
    ""
   ],
   [
    "M30",
    "Programmende",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2\nG22 L5 H2\nG90 G0 Z50\nM30 (ENDE HAUPTPROGRAMM)\n\n%L5\nG91 G1 Z-2\nG1 X60\nG0 Z2\nG0 X-60 Y20\nM17 (ENDE UNTERPROGRAMM)",
  "task": {
   "q": "Das Unterprogramm L5 hat kein Ende. Ergänze den letzten Satz.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X20 Y20 Z2\nG22 L5 H2\nG90 G0 Z50\nM30\n\n%L5\nG91 G1 Z-2\nG1 X60\nG0 Z2\nG0 X-60 Y20",
   "post": "",
   "sol": "M17",
   "need": [
    [
     "\\bM17\\b",
     "Ein Unterprogramm endet mit M17."
    ]
   ],
   "hint": "Nicht M30 – das beendet das Hauptprogramm."
  },
  "s": "Beendet ein Unterprogramm (M17) bzw. das Hauptprogramm (M30)."
 },
 {
  "g": "Zusatzfunktionen",
  "id": "m60",
  "k": "M60",
  "t": "M60 – konstanter Vorschub",
  "d": "<p><code>M60</code> schaltet den <b>konstanten Vorschub</b> ein: Der programmierte Vorschub F gilt an jeder Stelle der Bahn, auch in Ecken und auf Kreisbögen.</p>\n<p>M60 ist die Grundeinstellung beim Programmstart. Manche Steuerungen passen den Vorschub sonst an Innenecken und kleinen Radien automatisch an, damit die Schneide nicht überlastet wird.</p>",
  "p": [
   [
    "M60",
    "konstanter Vorschub (Grundeinstellung)",
    ""
   ]
  ],
  "ex": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nM60 (KONSTANTER VORSCHUB)\nG0 X20 Y20 Z2\nG1 Z-2\nG1 X80 Y20\nG3 X80 Y60 R20\nG1 X20\nG0 Z50\nM30",
  "task": {
   "q": "Schalte den konstanten Vorschub ein.",
   "ctx": "%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n",
   "post": "G0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50\nM30",
   "sol": "M60",
   "need": [
    [
     "\\bM60\\b",
     "Konstanter Vorschub: M60."
    ]
   ],
   "hint": "Eine Zusatzfunktion mit der Nummer 60."
  },
  "s": "Hält den programmierten Vorschub überall konstant – auch in Ecken und Bögen."
 }
];
for (const l of LESSONS) if (l.exs && l.exs.length) l.ex = l.exs[0].code;
if (typeof module !== 'undefined') module.exports = LESSONS;
