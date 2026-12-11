/* ===== Tutorial: geführter Kurs in Kapiteln ======================================================
   Schritt-Arten:
     info     – Erklärung, optional mit Vorführprogramm (demo) in der Vorschau
                cmds: Lektionen der Befehlsübersicht, die vollständig im Schritt erklärt werden
     aufgabe  – einen oder wenige Sätze ergänzen, geprüft wird die Werkzeugbahn (wie Befehlsübungen)
     projekt  – größere Übung nach Zeichnung, geprüft wird das fertige Werkstück (Tiefenkarte)
   ref: Lektionen der Befehlsübersicht zum Nachschlagen
   Rohteil in allen Schritten: 100 × 80 × 20 mm, Werkstücknullpunkt G54 links vorne oben. */
const KURS = (() => {
  const K = '%1 (TUTORIAL)\nG17 G54 G90 G94\n';
  const KT1 = K + 'T1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n';
  const END = 'G0 Z50\nM30';

  return [
    /* ---------------------------------------------------------------- */
    { id: 'k1', t: 'Erste Schritte', steps: [
      { id: 'k1a', type: 'info', t: 'Was ist ein CNC-Programm?', cmds: ['aufbau'],
        d: `<p>Eine CNC-Fräsmaschine (CNC = <i>Computerized Numerical Control</i>) bewegt Werkzeug und Werkstück nicht von Hand, sondern nach einem <b>Programm</b>. Die Steuerung liest dieses Programm <b>Satz für Satz</b> von oben nach unten und führt jeden Satz aus, bevor sie den nächsten liest.</p>
<p>Ein Satz enthält alles, was für einen Arbeitsschritt nötig ist: wohin gefahren wird, wie schnell, mit welchem Werkzeug, ob die Spindel dreht. Er besteht aus <b>Wörtern</b> – jeweils ein Adressbuchstabe und eine Zahl: <code>G0</code> heißt „im Eilgang fahren“, <code>X20</code> ist die Zielkoordinate in X, <code>F300</code> der Vorschub.</p>
<p>Die Buchstaben haben feste Bedeutungen: <b>G</b> steht für Wegbedingungen (wie gefahren wird), <b>M</b> für Zusatzfunktionen (Spindel, Kühlmittel, Programmende), <b>X Y Z</b> für Koordinaten, <b>S</b> für die Drehzahl, <b>F</b> für den Vorschub, <b>T</b> für das Werkzeug.</p>
<p>In der Ausbildung und in den IHK-Prüfungen wird nach dem <b>PAL-Programmiersystem</b> programmiert. Es legt fest, welche Befehle es gibt und wie sie geschrieben werden – unabhängig vom Steuerungshersteller. Genau dieses System lernst du hier.</p>
<p>Rechts siehst du ein kleines Programm, das eine Nut fräst. Spiel es ab und beobachte, welcher Satz gerade läuft.</p>`,
        demo: `%1 (ERSTES PROGRAMM)
G17 G54 G90 G94 (GRUNDEINSTELLUNGEN)
T1 M6 (WERKZEUG 1 EINWECHSELN)
S3000 F300 M3 (SPINDEL AN)
G0 X20 Y40 Z2 (UEBER DEN START)
G1 Z-2 F150 (EINTAUCHEN)
G1 X80 F300 (NUT FRAESEN)
G0 Z50 (HOCHFAHREN)
M30 (PROGRAMMENDE)` },
      { id: 'k1b', type: 'info', t: 'Koordinaten und Werkstücknullpunkt', cmds: ['g54'],
        d: `<p>Die Maschine hat drei Achsen, die senkrecht aufeinander stehen: <b>X</b> (links–rechts), <b>Y</b> (vorne–hinten) und <b>Z</b> (unten–oben). Die Richtungen kann man sich mit der <b>rechten Hand</b> merken: Daumen = X, Zeigefinger = Y, Mittelfinger = Z.</p>
<p>Jede Maschine hat einen festen <b>Maschinennullpunkt M</b>. Für das Programmieren ist er unpraktisch – die Maße auf der Zeichnung beziehen sich auf das Werkstück. Deshalb wird beim Einrichten ein <b>Werkstücknullpunkt W</b> festgelegt und in die Nullpunkttabelle eingetragen. Mit <code>G54</code> wird er im Programm aktiviert; ab dann beziehen sich alle Koordinaten auf W.</p>
<p>In diesem Tutorial liegt W immer <b>links vorne oben</b> auf dem Rohteil (100 × 80 × 20 mm). Die Oberseite liegt also bei <b>Z0</b>. <b>Im Material ist Z negativ</b> – Z-2 heißt „2 mm tief“. Über dem Werkstück ist Z positiv.</p>
<p>Das Vorführprogramm fährt über dem Rohteil die vier Ecken ab. In der Draufsicht siehst du X und Y, unten in der Ansicht von vorn die Höhe Z.</p>`,
        demo: KT1 + `G0 X0 Y0 Z10 (LINKS VORNE)
G0 X100 (RECHTS VORNE)
G0 Y80 (RECHTS HINTEN)
G0 X0 (LINKS HINTEN)
G0 Y0 Z2 (ZURUECK, TIEFER)
G0 Z50
M30` },
      { id: 'k1k', type: 'info', t: 'Der Programmkopf', cmds: ['ebenen'],
        d: `<p>Jedes Programm beginnt mit dem <b>Programmkopf</b>: <code>%</code>, einer Programmnummer und einem Kommentar mit dem Namen des Teils. Danach folgt ein Satz mit den <b>Grundeinstellungen</b>, die für das ganze Programm gelten:</p>
<table class="lpar"><tr><td>G17</td><td>Bearbeitungsebene XY – Kreise und Konturen liegen in der Draufsicht</td></tr>
<tr><td>G54</td><td>Werkstücknullpunkt aktivieren</td></tr>
<tr><td>G90</td><td>Absolutmaß – alle Koordinaten beziehen sich auf W (mehr in Kapitel 3)</td></tr>
<tr><td>G94</td><td>Vorschub F in mm pro Minute</td></tr></table>
<p>Diese Befehle sind <b>modal</b>: Sie bleiben wirksam, bis ein anderer Befehl derselben Gruppe kommt. Man schreibt sie deshalb nur einmal an den Anfang. In den folgenden Aufgaben ist der Programmkopf vorgegeben.</p>` },
      { id: 'k1w', type: 'info', t: 'Werkzeug und Spindel', cmds: ['tm6', 'm345'],
        d: `<p>Bevor gefräst werden kann, braucht die Spindel ein <b>Werkzeug</b>. Alle Werkzeuge stehen in der <b>Werkzeugtabelle</b> der Maschine – mit Nummer, Art, Durchmesser und Schneidenlänge. Im Programm wird nur die Nummer genannt. In diesem Tutorial ist <b>T1</b> ein Schaftfräser mit 10 mm Durchmesser, <b>T2</b> ein Spiralbohrer mit 8 mm.</p>
<p>Danach muss die <b>Spindel</b> eingeschaltet werden. Dazu gehören die <b>Drehzahl S</b> und die Drehrichtung. Die Drehzahl hängt vom Werkzeugdurchmesser d und der Schnittgeschwindigkeit v<sub>c</sub> ab, die der Werkstoff verträgt:</p>
<p class="kform">n = v<sub>c</sub> · 1000 / (π · d)&nbsp;&nbsp;– z. B. v<sub>c</sub> = 94 m/min, d = 10 mm → n ≈ 3000 1/min</p>
<p>Fräsen mit stehender Spindel zerstört das Werkzeug – der Simulator meldet das als Kollision.</p>` },
      { id: 'k1c', type: 'aufgabe', t: 'Werkzeug einwechseln', ref: ['tm6'],
        d: `<p>Mit <code>T</code> und der Nummer wird das Werkzeug gewählt, <code>M6</code> wechselt es ein.</p>`,
        task: { q: 'Wechsle das Werkzeug 1 ein.', ctx: K, post: 'S3000 F300 M3\nG0 X50 Y40 Z5\nM30', sol: 'T1 M6', state: ['tool'], hint: 'T1 und M6 in einem Satz.' } },
      { id: 'k1d', type: 'aufgabe', t: 'Spindel einschalten', ref: ['m345'],
        d: `<p><code>M3</code> schaltet die Spindel im Uhrzeigersinn ein, die Drehzahl steht unter <code>S</code>.</p>`,
        task: { q: 'Schalte die Spindel mit 3000 1/min ein.', ctx: K + 'T1 M6\nF300', post: 'G0 X50 Y40 Z5\nM30', sol: 'S3000 M3', state: ['spindle', 'n'], hint: 'S3000 und M3.' } },
      { id: 'k1g', type: 'info', t: 'Positionieren im Eilgang', cmds: ['g0'],
        d: `<p>Zwischen den Bearbeitungen muss das Werkzeug an die nächste Stelle gebracht werden. Das geschieht im <b>Eilgang</b> <code>G0</code> – mit der höchsten Geschwindigkeit der Maschine, ohne zu zerspanen.</p>
<p>Weil der Eilgang so schnell ist, darf er <b>nur außerhalb des Materials</b> verwendet werden. Üblich ist: erst über die Startposition fahren und dabei knapp über dem Werkstück bleiben – dem <b>Sicherheitsabstand</b>, meist 2 mm (Z2). Erst von dort geht es mit Vorschub ins Material.</p>
<p>Beim Wegfahren gilt die umgekehrte Reihenfolge: erst in Z nach oben, dann in X/Y – sonst streift das Werkzeug womöglich Spannmittel oder Werkstück.</p>`,
        demo: KT1 + `G0 X20 Y20 Z50 (UEBER DEN START, HOCH)
G0 Z2 (AUF SICHERHEITSABSTAND)
G0 Z50 (WIEDER HOCH)
G0 X80 Y60 (ZUM NAECHSTEN PUNKT)
G0 Z2
G0 Z50
M30` },
      { id: 'k1e', type: 'aufgabe', t: 'Im Eilgang positionieren', ref: ['g0'],
        task: { q: 'Fahre im Eilgang über den Punkt X20 Y20, 2 mm über das Werkstück.', ctx: KT1, post: END, sol: 'G0 X20 Y20 Z2', hint: 'G0, dann X, Y und Z2.' } }
    ] },

    /* ---------------------------------------------------------------- */
    { id: 'k2', t: 'Gerade Nuten fräsen', steps: [
      { id: 'k2a', type: 'info', t: 'Fräsen mit G1 und Vorschub F', cmds: ['g1', 'g9495'],
        d: `<p>Zerspant wird mit <code>G1</code>: Das Werkzeug fährt auf einer <b>Geraden</b> zum Zielpunkt, und zwar mit dem programmierten <b>Vorschub F</b>. Die Steuerung sorgt dafür, dass alle beteiligten Achsen gleichzeitig ankommen – auch schräge Geraden sind also möglich.</p>
<p>Der Vorschub hängt davon ab, wie viel jede Schneide pro Umdrehung abnehmen darf (Zahnvorschub f<sub>z</sub>), von der Zähnezahl z und der Drehzahl n:</p>
<p class="kform">v<sub>f</sub> = n · z · f<sub>z</sub>&nbsp;&nbsp;– z. B. 3000 · 3 · 0,033 mm ≈ 300 mm/min</p>
<p>Eine Nut entsteht immer in derselben Reihenfolge:</p>
<p>1. Im Eilgang über den Startpunkt auf Z2.<br>2. Mit <b>kleinerem Vorschub eintauchen</b>, z. B. <code>G1 Z-2 F150</code> – ein Schaftfräser schneidet nach unten schlechter als seitlich.<br>3. Mit dem Arbeitsvorschub die Nut fräsen.<br>4. Im Eilgang nach oben.</p>
<p><code>G1</code> und <code>F</code> sind modal: Ein Satz kann deshalb auch nur <code>X80</code> lauten – er wird dann mit G1 und dem letzten Vorschub ausgeführt. Die Nut wird so breit wie der Fräser, das Werkzeug fährt auf ihrer Mittellinie.</p>`,
        demo: KT1 + `G0 X20 Y20 Z2
G1 Z-2 F150 (EINTAUCHEN)
G1 X80 F300
Y60 (G1 GILT WEITER)
X20
G0 Z50
M30` },
      { id: 'k2b', type: 'aufgabe', t: 'Eintauchen', ref: ['g1'],
        d: `<p>Das Werkzeug steht über dem Startpunkt auf Z2. Jetzt taucht es senkrecht ins Material ein – mit kleinerem Vorschub.</p>`,
        task: { q: 'Tauche mit G1 auf 2 mm Tiefe ein, Vorschub 150 mm/min.', ctx: KT1 + 'G0 X20 Y20 Z2', post: 'G1 X80 F300\n' + END, sol: 'G1 Z-2 F150',
          need: [['F150(?![\\d.,])', 'Gib den Eintauchvorschub F150 an.']], hint: 'G1 Z-2 F150' } },
      { id: 'k2c', type: 'aufgabe', t: 'Eine Gerade fräsen', ref: ['g1'],
        task: { q: 'Fräse mit F300 eine Nut nach rechts bis X80.', ctx: KT1 + 'G0 X20 Y20 Z2\nG1 Z-2 F150', post: END, sol: 'G1 X80 F300', state: ['F'], hint: 'G1 X80 F300' } },
      { id: 'k2e', type: 'info', t: 'Das Programmende', cmds: ['m1730'],
        d: `<p>Nach der letzten Bearbeitung fährt das Werkzeug im Eilgang <b>aus dem Material</b> und auf eine sichere Höhe, z. B. <code>G0 Z50</code>. Erst dann wird das Programm beendet.</p>
<p><code>M30</code> beendet das Hauptprogramm: Die Spindel und das Kühlmittel werden abgeschaltet, und das Programm wird auf den Anfang zurückgesetzt – bereit für das nächste Werkstück. <code>M17</code> beendet dagegen ein Unterprogramm; das kommt später.</p>` },
      { id: 'k2d', type: 'aufgabe', t: 'Programm beenden', ref: ['g0', 'm1730'],
        task: { q: 'Fahre das Werkzeug im Eilgang auf Z50 und beende das Programm.', ctx: KT1 + 'G0 X20 Y20 Z2\nG1 Z-2 F150\nG1 X80 F300', post: '', sol: 'G0 Z50\nM30',
          need: [['\\bM30\\b', 'Das Programm endet mit M30.']], hint: 'Zwei Sätze: G0 Z50 und M30.' } },
      { id: 'k2p', type: 'projekt', t: 'Projekt: Rahmennut', ref: ['g0', 'g1'],
        d: `<p>Jetzt schreibst du ein ganzes Bearbeitungsprogramm. Fräse eine <b>rechteckige Nut</b> nach der Zeichnung: 2 mm tief, mit dem Schaftfräser Ø10 – die Nut wird also 10 mm breit, das Werkzeug fährt auf der Mittellinie.</p>
<p>Programmkopf und Werkzeug sind vorgegeben. Ergänze Anfahren, Eintauchen, die vier Geraden, Hochfahren und das Programmende.</p>`,
        zeichnung: { dims: [[20, 20, 80, 20, -12], [20, 20, 20, 60, 12], [0, 0, 20, 0, -6], [0, 0, 0, 20, 6]], notes: ['Nutmitte als Rechteck 60 × 40', 'Nutbreite 10 (Fräser Ø10), Tiefe 2'] },
        task: { mode: 'cut', q: 'Schreibe das Programm für die Rahmennut.', ctx: KT1,
          sol: 'G0 X20 Y20 Z2\nG1 Z-2 F150\nG1 X80 F300\nG1 Y60\nG1 X20\nG1 Y20\nG0 Z50\nM30',
          need: [['\\bM30\\b', 'Das Programm muss mit M30 enden.']],
          hint: 'Über X20 Y20 positionieren, eintauchen, dann X80 – Y60 – X20 – Y20, hochfahren, M30.' } }
    ] },

    /* ---------------------------------------------------------------- */
    { id: 'k3', t: 'Absolut- und Kettenmaß', steps: [
      { id: 'k3a', type: 'info', t: 'G90 und G91', cmds: ['g9091'],
        d: `<p>Zeichnungen werden auf zwei Arten bemaßt: Entweder gehen alle Maße von einer Bezugskante aus (<b>Bezugsbemaßung</b>), oder die Maße reihen sich aneinander (<b>Kettenbemaßung</b>). Für beide Fälle gibt es die passende Programmierart.</p>
<p><code>G90</code> – <b>Absolutmaß</b>: Jede Koordinate ist der Abstand vom Werkstücknullpunkt W. <code>X80</code> heißt „fahre zur Stelle X = 80“. Das ist die Grundeinstellung im Programmkopf.</p>
<p><code>G91</code> – <b>Kettenmaß</b> (inkremental): Jede Koordinate ist der Abstand vom <b>aktuellen Punkt</b>. <code>X15</code> heißt „fahre 15 mm weiter nach rechts“, <code>Y-10</code> „10 mm nach vorn“. Das Vorzeichen gibt die Richtung an.</p>
<p>Beide sind modal. Nach einem Abschnitt in G91 muss wieder <code>G90</code> programmiert werden – sonst werden alle folgenden Koordinaten als Abstände verstanden, und das Werkzeug fährt an eine ganz andere Stelle. Soll nur eine einzelne Achse anders gerechnet werden, gibt es <code>XA</code> (immer absolut) und <code>XI</code> (immer inkremental).</p>`,
        demo: KT1 + `G0 X10 Y10 Z2
G1 Z-2 F150
G91 G1 X20 F300 (20 NACH RECHTS)
Y20 (20 NACH HINTEN)
X20
Y20
G90 G0 Z50
M30` },
      { id: 'k3b', type: 'aufgabe', t: 'Im Kettenmaß fahren', ref: ['g9091'],
        task: { q: 'Fahre mit G1 im Kettenmaß 30 mm nach rechts und 20 mm nach hinten. Schalte danach wieder auf Absolutmaß.', ctx: KT1 + 'G0 X20 Y20 Z2\nG1 Z-2 F150\nF300', post: 'G1 X80 Y20\n' + END, sol: 'G91 G1 X30 Y20\nG90',
          need: [['\\bG91\\b', 'Benutze das Kettenmaß G91.'], ['\\bG90\\b', 'Schalte danach mit G90 zurück.']], hint: 'G91 G1 X30 Y20, dann G90.' } },
      { id: 'k3p', type: 'projekt', t: 'Projekt: Treppennut', ref: ['g9091', 'g1'],
        d: `<p>Fräse eine <b>Treppennut</b> nach der Zeichnung, 2 mm tief. Die Stufen sind aneinandergereiht bemaßt – ideal für das Kettenmaß. Ob du G90 oder G91 verwendest, ist dir überlassen; geprüft wird das fertige Werkstück.</p>`,
        zeichnung: { dims: [[10, 10, 26, 10, -8], [26, 10, 26, 24, -8], [10, 10, 74, 10, -16], [74, 10, 74, 66, -14], [0, 0, 10, 0, -6], [0, 0, 0, 10, 6]], notes: ['4 Stufen: je 16 nach rechts, 14 nach hinten', 'Start X10 Y10, Ende X74 Y66', 'Nutbreite 10, Tiefe 2'] },
        task: { mode: 'cut', q: 'Schreibe das Programm für die Treppennut.', ctx: KT1,
          sol: 'G0 X10 Y10 Z2\nG1 Z-2 F150\nG91 G1 X16 F300\nY14\nX16\nY14\nX16\nY14\nX16\nY14\nG90 G0 Z50\nM30',
          need: [['\\bM30\\b', 'Das Programm muss mit M30 enden.']],
          hint: 'Nach dem Eintauchen in G91 abwechselnd X16 und Y14, viermal. Danach G90.' } }
    ] },

    /* ---------------------------------------------------------------- */
    { id: 'k4', t: 'Kreisbögen', steps: [
      { id: 'k4a', type: 'info', t: 'Kreisbögen mit G2 und G3', cmds: ['g2', 'g3', 'kreisr'],
        d: `<p>Für Rundungen, Bögen und Kreise gibt es zwei Befehle, die sich nur in der <b>Drehrichtung</b> unterscheiden. Betrachtet wird immer <b>von oben</b> auf die XY-Ebene (wie in der Draufsicht):</p>
<table class="lpar"><tr><td>G2</td><td>Kreisbogen im Uhrzeigersinn</td></tr><tr><td>G3</td><td>Kreisbogen gegen den Uhrzeigersinn</td></tr></table>
<p>Ein Kreisbogen ist durch drei Dinge festgelegt: den <b>Startpunkt</b> (dort steht das Werkzeug bereits), den <b>Endpunkt</b> (X Y im Satz) und den <b>Mittelpunkt</b>. Den Mittelpunkt kann man auf zwei Arten angeben:</p>
<p><b>Mit I und J</b>: I ist der Abstand in X, J der Abstand in Y – gemessen <b>vom Startpunkt des Bogens zum Mittelpunkt</b>, mit Vorzeichen. Liegt der Mittelpunkt rechts vom Start, ist I positiv; liegt er darunter, ist J negativ. Ein häufiger Fehler ist, I und J vom Nullpunkt aus zu messen.</p>
<p><b>Mit R</b>: Statt des Mittelpunkts wird der Radius angegeben. Weil zwischen zwei Punkten zwei Bögen mit gleichem Radius passen, gilt: <code>R</code> positiv = kurzer Bogen bis 180°, <code>R-</code> = langer Bogen über 180°. Ein Vollkreis geht mit R nicht.</p>
<p>So prüfst du die Richtung: Stell dir vor, du stehst im Mittelpunkt und schaust zum Werkzeug. Läuft es wie ein Uhrzeiger, ist es G2.</p>`,
        demo: KT1 + `G0 X30 Y40 Z2
G1 Z-2 F150
G2 X50 Y60 I20 J0 F300 (UHRZEIGERSINN, MITTELPUNKT X50 Y40)
G3 X70 Y40 R20 (GEGEN DEN UHRZEIGERSINN, RADIUS 20)
G0 Z50
M30` },
      { id: 'k4b', type: 'aufgabe', t: 'Bogen mit I und J', ref: ['g2'],
        task: { q: 'Fräse im Uhrzeigersinn vom Startpunkt X30 Y30 zum Punkt X50 Y50. Der Mittelpunkt liegt bei X50 Y30.', ctx: KT1 + 'G0 X30 Y30 Z2\nG1 Z-2 F150\nF300', post: END, sol: 'G2 X50 Y50 I20 J0',
          need: [['\\bI', 'Gib den Mittelpunkt mit I und J an.']], hint: 'I = 50 − 30, J = 30 − 30.' } },
      { id: 'k4c', type: 'aufgabe', t: 'Bogen mit Radius', ref: ['kreisr'],
        task: { q: 'Fräse gegen den Uhrzeigersinn einen Viertelkreis mit Radius 20 vom Startpunkt X70 Y30 zum Punkt X50 Y50.', ctx: KT1 + 'G0 X70 Y30 Z2\nG1 Z-2 F150\nF300', post: END, sol: 'G3 X50 Y50 R20',
          need: [['\\bR\\+?\\d', 'Programmiere mit R.']], hint: 'G3 X50 Y50 R20' } },
      { id: 'k4v', type: 'info', t: 'Weitere Kreisangaben und Schraubenlinie', cmds: ['kreisvar', 'helix'],
        d: `<p>Manchmal ist der Mittelpunkt eines Bogens <b>absolut</b> bemaßt, z. B. „Mittelpunkt bei X50 Y40“. Dann schreibt man <code>IA</code> und <code>JA</code> und muss nichts umrechnen. Ist statt des Endpunkts der <b>Winkel</b> des Bogens bekannt, gibt <code>AO</code> den Öffnungswinkel an.</p>
<p>Kommt zu einem Kreisbogen eine <b>Z-Koordinate</b> hinzu, fährt das Werkzeug eine <b>Schraubenlinie</b>. So taucht ein Fräser schonend ins Material ein, statt senkrecht nach unten zu bohren.</p>` },
      { id: 'k4p', type: 'projekt', t: 'Projekt: Langloch-Nut', ref: ['g1', 'g2', 'g3', 'kreisr'],
        d: `<p>Fräse eine geschlossene Nut in Form eines <b>Langlochs</b>: zwei Geraden, verbunden durch zwei Halbkreise. Die Zeichnung zeigt die Mittellinie der Nut, 2 mm tief.</p>`,
        zeichnung: { dims: [[30, 25, 70, 25, -12], [85, 25, 85, 55, -10], [30, 40, 15, 40, 0, 'R15'], [0, 0, 30, 0, -6], [0, 0, 0, 25, 6]], notes: ['Mittellinie: Geraden Y25 und Y55 von X30 bis X70', 'Halbkreise R15 um X30 Y40 und X70 Y40', 'Nutbreite 10, Tiefe 2'] },
        task: { mode: 'cut', q: 'Schreibe das Programm für die Langloch-Nut.', ctx: KT1,
          sol: 'G0 X30 Y25 Z2\nG1 Z-2 F150\nG1 X70 F300\nG3 X70 Y55 I0 J15\nG1 X30\nG3 X30 Y25 I0 J-15\nG0 Z50\nM30',
          need: [['\\bM30\\b', 'Das Programm muss mit M30 enden.']],
          hint: 'Start X30 Y25. Gerade bis X70, Halbkreis G3 nach X70 Y55 (Mittelpunkt 15 mm darüber), Gerade bis X30, Halbkreis zurück.' } }
    ] },

    /* ---------------------------------------------------------------- */
    { id: 'k5', t: 'Konturen fräsen', steps: [
      { id: 'k5a', type: 'info', t: 'Fräserradiuskorrektur', cmds: ['g4142', 'g40'],
        d: `<p>Bisher fuhr der <b>Fräsermittelpunkt</b> genau auf den programmierten Koordinaten – für Nuten ist das richtig. Bei einer <b>Kontur</b> aber soll die <b>Werkstückkante</b> auf Maß liegen, und die Kante entsteht am <b>Rand</b> des Fräsers. Der Mittelpunkt muss also um den Fräserradius neben der Kontur fahren.</p>
<p>Diese Umrechnung übernimmt die Steuerung. Programmiert werden die <b>Maße aus der Zeichnung</b>, und mit einem Befehl wird festgelegt, auf welcher Seite der Fräser fährt – <b>in Fahrtrichtung gesehen</b>:</p>
<table class="lpar"><tr><td>G41</td><td>Fräser links der Kontur</td></tr><tr><td>G42</td><td>Fräser rechts der Kontur</td></tr><tr><td>G40</td><td>Korrektur aus – der Mittelpunkt fährt wieder auf den Koordinaten</td></tr></table>
<p>Welche Seite richtig ist, hängt von der Umlaufrichtung ab. Mit Spindel M3 gilt: <b>G41 ergibt Gleichlauffräsen</b>, das bessere Oberflächen liefert. Eine Außenkontur wird dafür im Uhrzeigersinn umfahren, eine Innenkontur (Tasche) gegen den Uhrzeigersinn.</p>
<p>Wichtig für den Ablauf: Die Korrektur wird <b>außerhalb</b> des Werkstücks eingeschaltet, im selben Satz wird der erste Konturpunkt angefahren. Am Ende fährt der Satz mit <code>G40</code> wieder von der Kontur weg.</p>
<p>Im Vorführprogramm entsteht ein Zapfen 80 × 60 mm mit <b>G41</b>. In der Vorschau ist die <b>programmierte Kontur gelb</b> eingezeichnet, die türkisen Kreise zeigen, wo der Fräser gefahren ist: Er läuft <b>neben</b> der Kontur, 5 mm (sein Radius) nach außen versetzt. Unten in der Karte kannst du weitere Beispiele abspielen – auch eines mit der falschen Seite.</p>`,
        demo: KT1 + `G0 X-10 Y-10 Z2
G1 Z-3 F150
G41 G1 X10 Y10 F300 (KORREKTUR LINKS, 1. KONTURPUNKT)
G1 Y70
G1 X90
G1 Y10
G1 X10
G40 G1 X-10 Y-10 (KORREKTUR AUS)
G0 Z50
M30` },
      { id: 'k5b', type: 'aufgabe', t: 'Korrektur einschalten', ref: ['g4142'],
        task: { q: 'Die Kontur wird im Uhrzeigersinn umfahren (zuerst nach oben). Schalte die passende Radiuskorrektur ein und fahre mit G1 den ersten Konturpunkt X10 Y10 an.', ctx: KT1 + 'G0 X-10 Y-10 Z2\nG1 Z-3 F150\nF300', post: 'G1 Y70\nG1 X90\nG1 Y10\nG1 X10\nG40 G1 X-10 Y-10\n' + END, sol: 'G41 G1 X10 Y10',
          need: [['\\bG41\\b', 'Außen im Uhrzeigersinn liegt der Fräser links: G41.']], hint: 'G41 G1 X10 Y10' } },
      { id: 'k5r', type: 'info', t: 'G42 und die richtige Seite', ref: ['g4142'],
        d: `<p>Mit <code>G42</code> fährt der Fräser <b>rechts</b> der Kontur. Welche Korrektur stimmt, entscheidet allein die <b>Fahrtrichtung</b> – stell dir vor, du gehst auf der Kontur entlang:</p>
<table class="lpar"><tr><td>Außenkontur im Uhrzeigersinn</td><td>Material des Werkstücks rechts, Fräser links → <b>G41</b></td></tr>
<tr><td>Außenkontur gegen den Uhrzeigersinn</td><td>Werkstück links, Fräser rechts → <b>G42</b></td></tr>
<tr><td>Innenkontur gegen den Uhrzeigersinn</td><td>Fräser links (innen) → <b>G41</b></td></tr>
<tr><td>Innenkontur im Uhrzeigersinn</td><td>Fräser rechts (innen) → <b>G42</b></td></tr></table>
<p>Die Vorführung zeigt dieselbe Kontur wie vorher, aber <b>gegen den Uhrzeigersinn</b> umfahren – deshalb mit G42. Das Ergebnis ist derselbe Zapfen. Der Unterschied liegt in der Schnittart: G41 mit M3 ist Gleichlauf, G42 Gegenlauf.</p>
<p><b>Wird die falsche Seite gewählt</b>, fährt der Fräser auf der anderen Seite der Kontur: Ein Zapfen wird um den Fräserdurchmesser zu klein, eine Bohrung zu groß. Achte in der Vorschau darauf, auf welcher Seite der gelben Linie die Fräserkreise liegen.</p>`,
        demo: KT1 + `G0 X-10 Y-10 Z2
G1 Z-3 F150
G42 G1 X10 Y10 F300 (KORREKTUR RECHTS, 1. KONTURPUNKT)
G1 X90 (GEGEN DEN UHRZEIGERSINN)
G1 Y70
G1 X10
G1 Y10
G40 G1 X-10 Y-10 (KORREKTUR AUS)
G0 Z50
M30` },
      { id: 'k5s', type: 'aufgabe', t: 'G42 einschalten', ref: ['g4142'],
        task: { q: 'Diesmal wird die Außenkontur gegen den Uhrzeigersinn umfahren (zuerst nach rechts). Schalte die passende Radiuskorrektur ein und fahre mit G1 den ersten Konturpunkt X10 Y10 an.', ctx: KT1 + 'G0 X-10 Y-10 Z2\nG1 Z-3 F150\nF300', post: 'G1 X90\nG1 Y70\nG1 X10\nG1 Y10\nG40 G1 X-10 Y-10\n' + END, sol: 'G42 G1 X10 Y10',
          need: [['\\bG42\\b', 'Gegen den Uhrzeigersinn außen liegt der Fräser rechts: G42.']], hint: 'Fahrtrichtung nach rechts, das Werkstück liegt links (oben) – der Fräser muss rechts davon fahren.' } },
      { id: 'k5t', type: 'info', t: 'Tangential an- und abfahren', cmds: ['g45', 'g46', 'g47'],
        d: `<p>Fährt der Fräser <b>senkrecht</b> auf die Kontur zu, hinterlässt er an dieser Stelle oft eine kleine Marke. Besser ist es, <b>tangential</b> einzufahren – so, wie ein Auto auf die Autobahn auffährt.</p>
<p>Dafür gibt es drei Befehle, die zusammen mit G41/G42 (Anfahren) bzw. G40 (Abfahren) stehen: auf einer <b>Geraden</b> (G45), im <b>Viertelkreis</b> (G46) oder im <b>Halbkreis</b> (G47). Im selben Satz stehen der erste Konturpunkt, die Frästiefe Z und die Sicherheitsebene <code>WV</code> – die Steuerung erzeugt die ganze Anfahrbewegung selbst.</p>` },
      { id: 'k5c', type: 'info', t: 'Ecken runden und fasen', cmds: ['rnp', 'rnm'],
        d: `<p>Werkstückecken sind selten scharf: Meist sind sie <b>gerundet</b> oder <b>gefast</b>. Die Übergangspunkte auszurechnen wäre mühsam – deshalb programmiert man die <b>theoretische Ecke</b> (wo sich die beiden Kanten treffen würden) und schreibt <code>RN</code> in denselben Satz:</p>
<table class="lpar"><tr><td>RN+… / RN…</td><td>Rundung mit diesem Radius</td></tr><tr><td>RN-…</td><td>Fase mit dieser Länge</td></tr></table>
<p>RN steht in dem Satz, der <b>zur Ecke hinführt</b>, und wirkt zwischen diesem und dem nächsten Element. Deshalb kann die allererste Ecke einer Kontur nicht gerundet werden – man beginnt eine Kontur am besten in der Mitte einer Seite.</p>`,
        demo: KT1 + `G0 X10 Y10 Z2
G1 Z-2 F150
G1 X80 Y10 RN10 F300 (ECKE GERUNDET)
G1 X80 Y70 RN-8 (ECKE GEFAST)
G1 X10 Y70
G0 Z50
M30` },
      { id: 'k5d', type: 'aufgabe', t: 'Ecke runden', ref: ['rnp'],
        task: { q: 'Die Ecke bei X60 Y10 soll mit Radius 6 gerundet werden. Schreibe den Satz, der zur Ecke fährt.', ctx: KT1 + 'G0 X10 Y10 Z2\nG1 Z-2 F150\nF300', post: 'G1 X60 Y50\n' + END, sol: 'G1 X60 Y10 RN6',
          need: [['\\bRN\\+?\\d', 'Rundung mit RN programmieren.']], hint: 'G1 X60 Y10 RN6' } },
      { id: 'k5p', type: 'projekt', t: 'Projekt: Zapfen mit Rundungen und Fase', ref: ['g4142', 'g40', 'rnp', 'rnm'],
        d: `<p>Fräse den <b>Zapfen</b> nach der Zeichnung, 4 mm tief: Außenmaß 80 × 60, drei Ecken mit R8 gerundet, die Ecke rechts vorne mit einer Fase 6 mm. Arbeite mit Radiuskorrektur.</p>
<p>Tipp: Fahre die Kontur nicht an einer Ecke an, sondern in der Mitte einer Seite – dort kann keine Rundung stehen.</p>`,
        zeichnung: { dims: [[10, 10, 90, 10, -10], [90, 10, 90, 70, -10], [0, 0, 10, 0, -4], [0, 0, 0, 10, 4]], notes: ['3 Ecken R8, rechts vorne Fase 6', 'Zapfenhöhe 4 (Tiefe Z-4)', 'Fräser Ø10'] },
        task: { mode: 'cut', q: 'Schreibe das Programm für den Zapfen.', ctx: KT1,
          sol: 'G0 X-10 Y40 Z2\nG1 Z-4 F150\nG41 G1 X10 Y40 F300\nG1 Y70 RN8\nG1 X90 RN8\nG1 Y10 RN-6\nG1 X10 RN8\nG1 Y40\nG40 G1 X-10 Y40\nG0 Z50\nM30',
          need: [['\\bG4[12]\\b', 'Arbeite mit Fräserradiuskorrektur (G41 oder G42).'], ['\\bM30\\b', 'Das Programm muss mit M30 enden.']],
          hint: 'Von X-10 Y40 aus mit G41 an X10 Y40, dann im Uhrzeigersinn: Y70 RN8, X90 RN8, Y10 RN-6, X10 RN8, Y40. Mit G40 wieder heraus.' } }
    ] },

    /* ---------------------------------------------------------------- */
    { id: 'k6', t: 'Taschen mit Zyklen', steps: [
      { id: 'k6a', type: 'info', t: 'Was ist ein Zyklus?',
        d: `<p>Eine Tasche Bahn für Bahn zu programmieren hieße: viele Zustellungen in die Tiefe, auf jeder Ebene das Material von innen nach außen abtragen, am Ende den Rand sauber nachfahren. Das wären Dutzende Sätze – und bei jeder Maßänderung müsste man alles neu rechnen.</p>
<p>Ein <b>Zyklus</b> ist ein fertiges Bearbeitungsprogramm in der Steuerung, das man nur noch mit den Maßen füttert. Die Steuerung berechnet alle Bahnen selbst. Im PAL-System gibt es Zyklen für Taschen und Nuten (<code>G72</code>–<code>G75</code>) und für Bohrungen (<code>G81</code>–<code>G88</code>).</p>
<h4>Zwei Schritte: definieren und aufrufen</h4>
<p>Jeder Zyklus wird in <b>zwei Sätzen</b> programmiert:</p>
<p>1. <b>Definieren</b>: Der Zyklusbefehl (z. B. <code>G72</code>) mit allen Maßen – Länge, Breite, Tiefe, Zustellung. Dabei bewegt sich noch nichts. Die Definition wird gespeichert.<br>
2. <b>Aufrufen</b>: Mit <code>G79</code> und einer Position wird die gespeicherte Bearbeitung ausgeführt. Weil die Definition erhalten bleibt, kann man dieselbe Tasche an mehreren Stellen aufrufen – mit je einem kurzen Satz.</p>
<h4>Die Höhen eines Zyklus</h4>
<p>Jeder Zyklus arbeitet mit denselben Höhen, die man kennen muss:</p>
<table class="lpar">
<tr><td>Z beim Aufruf</td><td>die <b>Materialoberfläche</b> an der Aufrufstelle (bei uns Z0)</td></tr>
<tr><td>V</td><td><b>Sicherheitsabstand</b> über der Oberfläche – bis dorthin wird im Eilgang gefahren, danach mit Vorschub</td></tr>
<tr><td>ZI / ZA</td><td><b>Tiefe</b>: ZI ab der Oberfläche (negativ, z. B. ZI-5), ZA als absolute Z-Koordinate</td></tr>
<tr><td>W</td><td><b>Rückzugsebene</b> (absolut): Dorthin fährt das Werkzeug nach dem Zyklus – hoch genug, um zur nächsten Stelle zu fahren</td></tr>
<tr><td>D</td><td><b>Zustellung</b>: wie tief pro Durchgang gefräst wird. Eine Tasche 5 mm tief mit D2.5 wird in zwei Ebenen gefräst</td></tr>
<tr><td>E</td><td>Eintauchvorschub</td></tr></table>
<h4>Schruppen und Schlichten</h4>
<p>Taschenzyklen können <b>schruppen</b> (<code>H1</code>: Material schnell abtragen) und <b>schlichten</b> (<code>H4</code>: die Endkontur sauber nachfahren) oder beides (<code>H14</code>). Damit beim Schruppen etwas für das Schlichten übrig bleibt, gibt es die <b>Aufmaße</b> <code>AK</code> (am Rand) und <code>AL</code> (am Boden).</p>
<p>Auf den nächsten Seiten werden die Taschenzyklen einzeln erklärt.</p>`,
        demo: KT1 + `G72 ZI-5 LP40 BP30 RN6 D2.5 V2 H1 (TASCHE DEFINIEREN)
G79 X30 Y40 Z0 (AUFRUF 1)
G79 X72 Y40 Z0 (AUFRUF 2)
G0 Z50
M30` },
      { id: 'k6r', type: 'info', t: 'Die Rechtecktasche G72', cmds: ['g72'],
        d: `<p>Die Rechtecktasche ist der wichtigste Taschenzyklus. Ihre Grundmaße sind die Länge <code>LP</code> in X-Richtung, die Breite <code>BP</code> in Y-Richtung und der Eckenradius <code>RN</code>. Der Eckenradius darf nicht kleiner sein als der Fräserradius – sonst passt der Fräser nicht in die Ecke.</p>
<p>Beim Aufruf mit G79 gibt der <b>Setzpunkt</b> <code>EP</code> an, welcher Punkt der Tasche an der Aufrufposition liegt. Ohne EP ist es die Mitte – das ist meist am einfachsten.</p>` },
      { id: 'k6b', type: 'aufgabe', t: 'Rechtecktasche definieren', ref: ['g72'],
        task: { q: 'Definiere eine Rechtecktasche 40 × 30 mm mit Eckenradius 5, Tiefe 4 mm ab Oberfläche, Zustellung 2 mm, Sicherheitsabstand 2 mm, Schruppen.', ctx: KT1, post: 'G79 X50 Y40 Z0\n' + END, sol: 'G72 ZI-4 LP40 BP30 RN5 D2 V2 H1',
          need: [['\\bG72\\b', 'Rechtecktasche: G72.']], hint: 'G72 ZI-4 LP40 BP30 RN5 D2 V2 H1' } },
      { id: 'k6k', type: 'info', t: 'Die Kreistasche G73', cmds: ['g73'],
        d: `<p>Die Kreistasche braucht als Maß nur den <b>Radius R</b>. Aufgerufen wird sie immer an ihrem <b>Mittelpunkt</b>. Ansonsten funktioniert sie wie die Rechtecktasche – mit Tiefe, Zustellung, Sicherheitsabstand und der Wahl zwischen Schruppen und Schlichten.</p>` },
      { id: 'k6g', type: 'info', t: 'Der Zyklusaufruf G79', cmds: ['g79', 'g80'],
        d: `<p><code>G79</code> führt den zuletzt definierten Zyklus an <b>einer</b> Stelle aus. Die Steuerung fährt dabei selbstständig im Eilgang über die Stelle, auf den Sicherheitsabstand, bearbeitet und fährt zurück auf die Rückzugsebene.</p>
<p>Wird danach ein neuer Zyklus definiert, ersetzt er den alten. Mit <code>G80</code> kann eine Definition auch ausdrücklich gelöscht werden.</p>` },
      { id: 'k6c', type: 'aufgabe', t: 'Zyklus aufrufen', ref: ['g79'],
        task: { q: 'Die Kreistasche ist definiert. Rufe sie mit Mittelpunkt X70 Y40 auf, die Oberfläche liegt bei Z0.', ctx: KT1 + 'G73 ZI-5 R12 D2.5 V2 H1', post: END, sol: 'G79 X70 Y40 Z0',
          need: [['\\bG79\\b', 'Aufruf an einem Punkt: G79.']], hint: 'G79 X70 Y40 Z0' } },
      { id: 'k6n', type: 'info', t: 'Nuten: G74 und G75', cmds: ['g74', 'g75'],
        d: `<p>Zwei weitere Taschenzyklen erzeugen <b>Nuten</b> in voller Breite – anders als die Nuten in Kapitel 2 kann eine Zyklus-Nut breiter sein als der Fräser.</p>
<p><code>G74</code> ist eine <b>gerade Nut</b> mit runden Enden, <code>G75</code> eine <b>Nut auf einem Kreisbogen</b>. Beide werden wie die Taschen definiert und mit G79 aufgerufen.</p>` },
      { id: 'k6p', type: 'projekt', t: 'Projekt: Taschenplatte', ref: ['g72', 'g73', 'g79'],
        d: `<p>Fräse die beiden Taschen nach der Zeichnung mit Zyklen: links eine <b>Rechtecktasche</b> 40 × 30, Ecken R5, 5 mm tief; rechts eine <b>Kreistasche</b> R12, 6 mm tief.</p>
<p>Die Zustellung darfst du frei wählen – geprüft wird nur das fertige Werkstück.</p>`,
        zeichnung: { dims: [[0, 0, 30, 0, -6], [30, 0, 75, 0, -6], [0, 0, 0, 40, 6], [10, 55, 50, 55, 6], [10, 25, 10, 55, 5], [75, 40, 87, 40, 0, 'R12']], notes: ['Rechtecktasche 40 × 30, R5, Tiefe 5, Mitte X30 Y40', 'Kreistasche R12, Tiefe 6, Mitte X75 Y40'] },
        task: { mode: 'cut', q: 'Schreibe das Programm für die Taschenplatte.', ctx: KT1,
          sol: 'G72 ZI-5 LP40 BP30 RN5 D2.5 V2 H1\nG79 X30 Y40 Z0\nG73 ZI-6 R12 D3 V2 H1\nG79 X75 Y40 Z0\nG0 Z50\nM30',
          need: [['\\bG72\\b', 'Die Rechtecktasche mit G72 fräsen.'], ['\\bG73\\b', 'Die Kreistasche mit G73 fräsen.'], ['\\bM30\\b', 'Das Programm muss mit M30 enden.']],
          hint: 'Erst G72 definieren und mit G79 X30 Y40 Z0 aufrufen, dann G73 definieren und mit G79 X75 Y40 Z0 aufrufen.' } }
    ] },

    /* ---------------------------------------------------------------- */
    { id: 'k7', t: 'Bohren und Abschlussprojekt', steps: [
      { id: 'k7a', type: 'info', t: 'Bohrzyklen',
        cmds: ['g81', 'g82', 'g83', 'g84'],
        d: `<p>Bohrungen werden ebenfalls mit Zyklen hergestellt – nach demselben Muster wie Taschen: <b>definieren</b>, dann <b>aufrufen</b>. Auch die Höhen sind dieselben: Sicherheitsabstand <code>V</code>, Tiefe <code>ZI</code>/<code>ZA</code>, Rückzugsebene <code>W</code>. Die Bohrtiefe gilt bis zur <b>Bohrerspitze</b>.</p>
<p>Welcher Bohrzyklus passt, hängt von der Bohrung ab:</p>
<table class="lpar"><tr><td>G81</td><td>einfache, kurze Bohrungen</td></tr>
<tr><td>G82</td><td>tiefe Bohrungen in langspanendem Werkstoff – kurzes Zurückziehen bricht den Span</td></tr>
<tr><td>G83</td><td>tiefe Bohrungen – ganz herausfahren, damit die Späne aus dem Loch kommen</td></tr>
<tr><td>G84</td><td>Gewindebohren mit dem Gewindebohrer</td></tr>
<tr><td>G85 / G86</td><td>Reiben / Ausdrehen für genaue Bohrungen</td></tr></table>
<h4>Werkzeugwechsel im Programm</h4>
<p>Für das Bohren wird ein anderes Werkzeug gebraucht. Ein Programm darf beliebig viele Werkzeugwechsel enthalten: <code>T2 M6</code> wechselt den Spiralbohrer Ø8 ein. Danach müssen <b>Drehzahl und Vorschub neu</b> gesetzt werden – ein Bohrer braucht andere Werte als ein Fräser – und die Spindel wird wieder mit M3 eingeschaltet.</p>`,
        demo: K + `T2 M6 (SPIRALBOHRER D8)
S2000 F150 M3
G81 ZI-12 V2 W10 (BOHRZYKLUS)
G79 X20 Y20 Z0
G79 X80 Y20 Z0
G0 Z50
M30` },
      { id: 'k7b', type: 'aufgabe', t: 'Bohrzyklus definieren', ref: ['g81'],
        task: { q: 'Definiere den Bohrzyklus: 15 mm tief, Sicherheitsabstand 2 mm, Rückzugsebene Z10.', ctx: K + 'T2 M6\nS2000 F150 M3', post: 'G79 X30 Y40 Z0\nG79 X70 Y40 Z0\n' + END, sol: 'G81 ZI-15 V2 W10',
          need: [['\\bG81\\b', 'Bohren: G81.']], hint: 'G81 ZI-15 V2 W10' } },
      { id: 'k7m', type: 'info', t: 'Bohrbilder: mehrere Aufrufe auf einmal', cmds: ['g76', 'g77', 'g78'],
        d: `<p>Oft liegen viele gleiche Bohrungen in einem regelmäßigen Muster – in einer Reihe, als Gitter oder auf einem <b>Lochkreis</b>. Statt jede Bohrung mit G79 einzeln aufzurufen, gibt es Aufrufe für ganze Bohrbilder:</p>
<table class="lpar"><tr><td>G76</td><td>Aufrufe auf einer Geraden (auch Rahmen oder Gitter)</td></tr>
<tr><td>G77</td><td>Aufrufe auf einem Lochkreis</td></tr>
<tr><td>G78</td><td>ein Aufruf an einem polar bemaßten Punkt</td></tr></table>
<p>Beim Lochkreis wird der <b>Teilungswinkel</b> aus der Anzahl berechnet: 6 Bohrungen gleichmäßig verteilt → 360° / 6 = 60°. Der <b>Startwinkel</b> <code>AN</code> wird von der X-Achse gegen den Uhrzeigersinn gemessen.</p>
<p>Diese Aufrufe funktionieren mit jedem Zyklus – auch mit Taschen.</p>`,
        demo: K + `T2 M6 (SPIRALBOHRER D8)
S2000 F150 M3
G81 ZI-12 V2 W10
G76 X15 Y12 Z0 AS0 D20 O4 (VIER BOHRUNGEN IN EINER REIHE)
G77 IA60 JA50 R18 AN0 AI90 O4 Z0 (LOCHKREIS MIT 4 BOHRUNGEN)
G0 Z50
M30` },
      { id: 'k7c', type: 'aufgabe', t: 'Lochkreis aufrufen', ref: ['g77'],
        task: { q: 'Rufe den Bohrzyklus auf einem Lochkreis auf: Mitte X50 Y40, Radius 25, 6 Bohrungen gleichmäßig verteilt, erste bei 0°. Oberfläche Z0.', ctx: K + 'T2 M6\nS2000 F150 M3\nG81 ZI-10 V2 W10', post: END, sol: 'G77 IA50 JA40 R25 AN0 AI60 O6 Z0',
          need: [['\\bG77\\b', 'Lochkreis: G77.']], hint: '360° / 6 = 60° Teilungswinkel.' } },
      { id: 'k7p', type: 'projekt', t: 'Abschlussprojekt: Flanschplatte', ref: ['aufbau', 'tm6', 'g73', 'g79', 'g81', 'g77'],
        d: `<p>Zum Abschluss schreibst du ein <b>komplettes Programm</b> – vom Programmkopf bis M30:</p>
<p>1. Mit dem Schaftfräser <b>T1</b> (S3000, F300) eine <b>Kreistasche</b> R15, 5 mm tief, in der Mitte X50 Y40.<br>2. Mit dem Spiralbohrer <b>T2</b> (S2000, F150) <b>6 Durchgangsbohrungen</b> (ZI-22) auf einem Lochkreis R28 um die Mitte, erste Bohrung bei 30°.</p>`,
        zeichnung: { dims: [[50, 40, 65, 40, 0, 'R15'], [50, 40, 74.2, 54, 0, 'R28'], [0, 40, 50, 40, -34, '50'], [100, 0, 100, 40, -6, '40']], notes: ['Kreistasche R15, Tiefe 5', '6 × Ø8 durch, Lochkreis R28, erste Bohrung 30°', 'T1 Schaftfräser Ø10, T2 Spiralbohrer Ø8'] },
        task: { mode: 'cut', q: 'Schreibe das komplette Programm für die Flanschplatte.', ctx: '',
          sol: '%2 (FLANSCHPLATTE)\nG17 G54 G90 G94\nT1 M6\nS3000 F300 M3\nG73 ZI-5 R15 D2.5 V2 W10 H1\nG79 X50 Y40 Z0\nT2 M6\nS2000 F150 M3\nG81 ZI-22 V2 W10\nG77 IA50 JA40 R28 AN30 AI60 O6 Z0\nG0 Z50\nM30',
          need: [['\\bT1\\b', 'Die Tasche mit T1 fräsen.'], ['\\bT2\\b', 'Die Bohrungen mit T2 bohren.'], ['\\bM30\\b', 'Das Programm muss mit M30 enden.']],
          hint: 'Aufbau: Kopf mit %, G17 G54 G90 G94 – T1 M6, S/F/M3, G73 + G79 – T2 M6, S/F/M3, G81 + G77 – G0 Z50, M30.' } }
    ] }
  ];
})();
if (typeof module !== 'undefined') module.exports = KURS;
