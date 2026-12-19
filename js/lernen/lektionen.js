/* ===== Lektionen: je Befehl Erklärung und Beispiel (Befehlsübersicht) und eine Übung (Tutorial) ===== */
const LESSONS = (() => {
  const K = '%1 (UEBUNG)\nG17 G54 G90 G94\n';
  const T1 = K + 'T1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n';
  const END = 'G0 Z50\nM30';
  const L = [];
  const add = (g, o) => L.push({ g, ...o, ex: o.exs ? o.exs[0].code : o.ex });   // exs: mehrere Beispiele mit Titel

  /* ---------------- Grundlagen ---------------- */
  add('Grundlagen', {
    id: 'aufbau', k: '%  N  M30', t: 'Aufbau eines PAL-Programms',
    d: `<p>Ein CNC-Programm besteht aus <b>Sätzen</b> – ein Satz pro Zeile. Jeder Satz enthält <b>Wörter</b>: ein Adressbuchstabe und eine Zahl, z. B. <code>G1</code>, <code>X20</code>, <code>F300</code>.</p>
<p>Die erste Zeile ist der <b>Programmkopf</b> mit <code>%</code> und Programmnummer, dahinter ein Kommentar in Klammern. Am Ende steht <code>M30</code>. Satznummern <code>N10</code>, <code>N20</code> … sind freiwillig, werden aber für Sprünge mit G23 gebraucht.</p>
<p>Die meisten Befehle sind <b>modal (selbsthaltend)</b>: <code>G1</code> oder <code>F300</code> gelten so lange, bis sie überschrieben werden. Deshalb muss man <code>G1</code> nicht in jeden Satz schreiben.</p>
<p>Koordinaten beziehen sich auf den <b>Werkstücknullpunkt W</b>. In allen Übungen liegt er links vorne auf der Oberseite des Rohteils 100 × 80 × 20 mm: X nach rechts, Y nach hinten, Z nach oben – im Material ist Z also negativ.</p>`,
    p: [['%1', 'Programmkopf mit Programmnummer'], ['N…', 'Satznummer (freiwillig)'], ['( … ) / ;', 'Kommentar'], ['G…', 'Wegbedingung: wie verfahren wird'], ['M…', 'Zusatzfunktion: Spindel, Kühlmittel, Ende'], ['X Y Z', 'Koordinaten'], ['M30', 'Programmende']],
    m: 'Ein Satz = eine Zeile. Modale Befehle gelten weiter, bis ein anderer Befehl derselben Gruppe kommt.',
    ex: `%10 (ERSTES PROGRAMM)
N10 G17 G54 G90 G94 (EBENE, NULLPUNKT, ABSOLUT, MM/MIN)
N20 T1 M6 (SCHAFTFRAESER D10 EINWECHSELN)
N30 S3000 F300 M3 (DREHZAHL, VORSCHUB, SPINDEL RECHTS)
N40 G0 X20 Y20 Z2 (EILGANG UEBER DEN STARTPUNKT)
N50 G1 Z-2 (EINTAUCHEN)
N60 X80 (G1 GILT WEITER)
N70 Y60
N80 G0 Z50
N90 M30 (PROGRAMMENDE)`,
    task: {
      q: 'Dem Programm fehlt der letzte Satz. Ergänze das Programmende.',
      ctx: T1 + 'G0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50', post: '', sol: 'M30',
      need: [['\\bM30\\b', 'Das Programmende heißt M30.']], hint: 'Eine Zusatzfunktion (M) mit der Nummer 30.'
    }
  });

  /* ---------------- Wegbedingungen ---------------- */
  add('Wegbedingungen', {
    id: 'g0', k: 'G0', t: 'G0 – Eilgang',
    d: `<p><code>G0</code> verfährt mit der <b>höchsten Geschwindigkeit</b> der Maschine (Eilgang). Ein Vorschub F wird dabei nicht verwendet.</p>
<p>Eilgang ist zum <b>Positionieren</b> da: zum Werkzeugwechsel, über den nächsten Bearbeitungspunkt, nach oben aus dem Material. Im Material darf nie im Eilgang gefahren werden – der Simulator meldet dann eine Kollision.</p>
<p>Mit <code>X Y Z</code> wird der Zielpunkt angegeben. Fehlt eine Achse, bleibt sie stehen. In der Vorschau ist der Eilgang <b>rot gestrichelt</b>.</p>
<p>Nach PAL 2020 gibt es bei G0 <b>keine Positionierlogik</b> mehr: Mit X, Y und Z in einem Satz fahren alle Achsen gleichzeitig auf einer Geraden. Deshalb in zwei Sätzen programmieren – beim Anfahren erst X/Y, dann Z, beim Wegfahren erst Z, dann X/Y.</p>`,
    p: [['X Y Z', 'Zielpunkt (G90 absolut, G91 inkremental)'], ['XA XI …', 'einzelne Achse absolut bzw. inkremental']],
    m: 'Erst in Z auf sichere Höhe, dann in X/Y – und nur außerhalb des Materials im Eilgang fahren.',
    ex: T1 + `G0 X10 Y10 Z50 (UEBER DEN ERSTEN PUNKT)
G0 Z2 (SICHERHEITSABSTAND)
G0 X90 Y70 (AM ROHTEIL VORBEI POSITIONIEREN)
G0 Z50
M30`,
    task: {
      q: 'Fahre im Eilgang auf den Punkt X30 Y40 Z5.',
      ctx: T1 + 'G0 X0 Y0 Z50', post: 'M30', sol: 'G0 X30 Y40 Z5',
      hint: 'G0 und danach die drei Koordinaten des Zielpunkts.'
    }
  });

  add('Wegbedingungen', {
    id: 'g1', k: 'G1', t: 'G1 – Gerade mit Vorschub',
    d: `<p><code>G1</code> fährt auf einer <b>Geraden</b> mit dem programmierten <b>Vorschub F</b> zum Zielpunkt. Damit wird zerspant: Eintauchen in Z, Nuten, Konturen.</p>
<p>Der Vorschub steht im selben oder einem früheren Satz, z. B. <code>F300</code> = 300 mm/min (bei G94). Er ist modal und gilt, bis ein neuer Wert kommt.</p>
<p>G1 ist der <b>Einschaltzustand</b>: Steht beim Programmstart noch keine Wegbedingung, gilt G1 (mit F0 – also erst einen Vorschub programmieren).</p>
<p>In der Vorschau sind G1-Bahnen <b>grün</b>; das zerspante Material wird dunkler dargestellt.</p>`,
    p: [['X Y Z', 'Endpunkt der Geraden'], ['D AS', 'Länge und Winkel (eigene Lektion)'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element'], ['F', 'Vorschub in mm/min (modal, gilt weiter)']],
    m: 'Ohne Vorschub F kann G1 nicht fahren – F einmal setzen, danach gilt er weiter.',
    ex: T1 + `G0 X20 Y20 Z2
G1 Z-2 F150 (EINTAUCHEN MIT KLEINEM VORSCHUB)
G1 X80 Y20 F300
G1 X80 Y60
G1 X20 Y20
G0 Z50
M30`,
    task: {
      q: 'Fräse mit dem Vorschub F250 eine gerade Nut von der aktuellen Position zum Punkt X80 Y60.',
      ctx: T1 + 'G0 X20 Y20 Z2\nG1 Z-2 F150', post: END, sol: 'G1 X80 Y60 F250', state: ['F'],
      hint: 'G1, der Endpunkt X/Y und der neue Vorschub F im selben Satz.'
    }
  });

  add('Wegbedingungen', {
    id: 'g1das', k: 'G1 D AS', t: 'G1 mit Länge D und Winkel AS',
    d: `<p>Ist der Endpunkt einer Geraden nicht bemaßt, kann sie über ihre <b>Länge D</b> und den <b>Anstiegswinkel AS</b> programmiert werden.</p>
<p>AS wird von der <b>positiven X-Achse</b> aus gemessen, <b>gegen den Uhrzeigersinn positiv</b>: AS0 nach rechts, AS90 nach hinten (+Y), AS180 nach links.</p>
<p>Statt D kann auch eine Koordinate angegeben werden, z. B. <code>G1 AS30 X80</code>: Die Steuerung berechnet den fehlenden Y-Wert selbst.</p>`,
    p: [['D', 'Länge der Geraden'], ['AS', 'Winkel zur X-Achse (Grad, gegen den Uhrzeigersinn positiv)'], ['X oder Y', 'statt D: eine Koordinate des Endpunkts']],
    ex: T1 + `G0 X10 Y10 Z2
G1 Z-2
G1 D40 AS30 (40 MM UNTER 30 GRAD)
G1 AS0 X90 (WAAGERECHT BIS X90)
G1 D30 AS90
G0 Z50
M30`,
    task: {
      q: 'Fräse vom Punkt X10 Y10 aus eine 50 mm lange Gerade unter 45° nach rechts hinten.',
      ctx: T1 + 'G0 X10 Y10 Z2\nG1 Z-2', post: END, sol: 'G1 D50 AS45',
      need: [['\\bD', 'Programmiere die Länge mit D.'], ['\\bAS', 'Programmiere den Winkel mit AS.']],
      hint: 'G1 mit D (Länge) und AS (Winkel zur X-Achse).'
    }
  });

  add('Wegbedingungen', {
    id: 'g2', k: 'G2', t: 'G2 – Kreis im Uhrzeigersinn',
    d: `<p><code>G2</code> fräst einen <b>Kreisbogen im Uhrzeigersinn</b> – gesehen von oben auf die XY-Ebene (von +Z).</p>
<p>Angegeben werden der <b>Endpunkt X Y</b> und der <b>Mittelpunkt</b>. Mit <code>I</code> und <code>J</code> wird der Mittelpunkt <b>inkremental vom Startpunkt</b> aus angegeben: I ist der Abstand in X, J der Abstand in Y – jeweils mit Vorzeichen.</p>
<p>Beispiel: Start X20 Y40, Mittelpunkt X40 Y40 → <code>I20 J0</code>. Ist ein Wert 0, darf er entfallen: <code>I20</code> genügt. In der Vorschau sind G2-Bögen <b>blau</b>.</p>
<p>Statt I/J kann der Bogen auch über den <b>Radius R</b> (eigener Eintrag „Kreisbögen mit Radius R“) oder den absoluten Mittelpunkt IA/JA programmiert werden.</p>`,
    p: [['X Y', 'Endpunkt des Bogens'], ['I J', 'Mittelpunkt, inkremental vom Startpunkt (ein Wert 0 darf entfallen)'], ['IA JA', 'Mittelpunkt absolut (statt I J)'], ['R', 'Radius statt Mittelpunkt (R− für Bogen > 180°, eigene Lektion)'], ['AO', 'Öffnungswinkel (statt Endpunkt)'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element'], ['AS', 'Anstiegswinkel der Verfahrstrecke']],
    m: 'I und J immer vom Startpunkt des Bogens zum Mittelpunkt messen – nicht vom Nullpunkt.',
    ex: T1 + `G0 X20 Y40 Z2
G1 Z-2
G2 X40 Y60 I20 J0 (VIERTELKREIS R20)
G2 X60 Y40 I0 J-20 (NAECHSTER VIERTELKREIS)
G0 Z50
M30`,
    task: {
      q: 'Fräse im Uhrzeigersinn einen Viertelkreis vom Startpunkt X30 Y20 zum Punkt X50 Y40. Der Mittelpunkt liegt bei X50 Y20. Gib den Mittelpunkt mit I und J an.',
      ctx: T1 + 'G0 X30 Y20 Z2\nG1 Z-2', post: END, sol: 'G2 X50 Y40 I20 J0',
      need: [['\\bI', 'Gib den Mittelpunkt mit I (und J) an.']],
      hint: 'I = 50 − 30, J = 20 − 20.'
    }
  });

  add('Wegbedingungen', {
    id: 'g3', k: 'G3', t: 'G3 – Kreis gegen den Uhrzeigersinn',
    d: `<p><code>G3</code> fräst einen Kreisbogen <b>gegen den Uhrzeigersinn</b> – von oben auf die XY-Ebene gesehen. Die Adressen sind dieselben wie bei G2.</p>
<p>Angegeben werden der <b>Endpunkt X Y</b> und mit <code>I</code> und <code>J</code> der <b>Mittelpunkt, inkremental vom Startpunkt</b> aus: I ist der Abstand in X, J der Abstand in Y – jeweils mit Vorzeichen.</p>
<p>Beispiel: Start X60 Y20, Mittelpunkt X40 Y20 → <code>I-20 J0</code>. Mit I/J ist auch ein <b>Vollkreis</b> möglich: Start- und Endpunkt sind dann gleich. G3-Bögen sind in der Vorschau <b>violett</b>.</p>`,
    p: [['X Y', 'Endpunkt des Bogens'], ['I J', 'Mittelpunkt, inkremental vom Startpunkt (ein Wert 0 darf entfallen)'], ['IA JA', 'Mittelpunkt absolut (statt I J)'], ['R', 'Radius statt Mittelpunkt (R− für Bogen > 180°, eigene Lektion)'], ['AO', 'Öffnungswinkel (statt Endpunkt)'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element'], ['AS', 'Anstiegswinkel der Verfahrstrecke']],
    m: 'G2 = Uhrzeigersinn, G3 = Gegenuhrzeigersinn – immer von oben betrachtet.',
    ex: T1 + `G0 X60 Y20 Z2
G1 Z-2
G3 X40 Y40 I-20 J0 (VIERTELKREIS R20)
G3 X20 Y20 I0 J-20 (NAECHSTER VIERTELKREIS)
G0 Z50
M30`,
    task: {
      q: 'Fräse gegen den Uhrzeigersinn einen Viertelkreis vom Startpunkt X70 Y30 zum Punkt X50 Y50. Der Mittelpunkt liegt bei X50 Y30. Gib den Mittelpunkt mit I und J an.',
      ctx: T1 + 'G0 X70 Y30 Z2\nG1 Z-2', post: END, sol: 'G3 X50 Y50 I-20 J0',
      need: [['\\bI', 'Gib den Mittelpunkt mit I (und J) an.']],
      hint: 'I = 50 − 70, J = 30 − 30.'
    }
  });

  add('Wegbedingungen', {
    id: 'kreisr', k: 'G2/G3 R', t: 'Kreisbögen mit Radius R',
    d: `<p>Statt des Mittelpunkts kann bei <code>G2</code> und <code>G3</code> der <b>Radius R</b> angegeben werden. Das ist praktisch, wenn in der Zeichnung nur der Radius bemaßt ist.</p>
<p>Zwischen Start- und Endpunkt passen zwei Bögen mit demselben Radius. Das Vorzeichen entscheidet: <code>R</code> positiv (bzw. ohne Vorzeichen) wählt den <b>kurzen</b> Bogen bis 180°, <code>R-</code> den <b>langen</b> Bogen über 180°.</p>
<p>Ein <b>Vollkreis</b> lässt sich mit R nicht programmieren – dafür braucht man I/J. Ist der Radius kleiner als der halbe Abstand Start–Endpunkt, gibt es keinen Bogen; der Simulator meldet dann einen Fehler.</p>`,
    p: [['G2 G3', 'Drehrichtung: im / gegen den Uhrzeigersinn'], ['X Y', 'Endpunkt des Bogens'], ['R', 'Radius: R+ kurzer Bogen ≤ 180°, R− langer Bogen > 180°']],
    m: 'R+ = kurzer Bogen, R− = langer Bogen. Für einen Vollkreis I/J verwenden.',
    ex: T1 + `G0 X60 Y20 Z2
G1 Z-2
G3 X40 Y40 R20 (KURZER BOGEN, 90 GRAD)
G3 X60 Y60 R-20 (LANGER BOGEN, 270 GRAD)
G2 X80 Y40 R20 (IM UHRZEIGERSINN, KURZ)
G0 Z50
M30`,
    task: {
      q: 'Fräse gegen den Uhrzeigersinn einen Viertelkreis mit dem Radius 20 mm vom Startpunkt X60 Y20 zum Punkt X40 Y40. Programmiere mit R.',
      ctx: T1 + 'G0 X60 Y20 Z2\nG1 Z-2', post: END, sol: 'G3 X40 Y40 R20',
      need: [['\\bR[+-]?\\d', 'Programmiere den Radius mit R.']],
      hint: 'Viertelkreis = kurzer Bogen, also R ohne Minus.'
    }
  });

  add('Wegbedingungen', {
    id: 'kreisvar', k: 'IA JA AO', t: 'Kreisbögen: IA/JA und Öffnungswinkel AO',
    d: `<p>Ist der Mittelpunkt <b>absolut</b> bemaßt, schreibt man <code>IA</code> und <code>JA</code> statt I und J – dann muss nichts umgerechnet werden.</p>
<p>Ist der Endpunkt nicht bekannt, aber der <b>Öffnungswinkel</b> des Bogens, wird er mit <code>AO</code> angegeben. Der Endpunkt X/Y entfällt dann. AO braucht immer einen Mittelpunkt (I/J oder IA/JA).</p>`,
    p: [['IA JA', 'Mittelpunkt absolut'], ['AO', 'Öffnungswinkel des Bogens in Grad (statt Endpunkt)'], ['X Y', 'Endpunkt (entfällt bei AO)']],
    ex: T1 + `G0 X30 Y40 Z2
G1 Z-2
G2 X70 Y40 IA50 JA40 (HALBKREIS, MITTELPUNKT ABSOLUT)
G3 IA80 JA40 AO180 (HALBKREIS UEBER DEN OEFFNUNGSWINKEL)
G0 Z50
M30`,
    task: {
      q: 'Fräse vom Startpunkt X50 Y20 gegen den Uhrzeigersinn einen Dreiviertelkreis (270°) um den Mittelpunkt X50 Y40. Programmiere mit IA, JA und AO.',
      ctx: T1 + 'G0 X50 Y20 Z2\nG1 Z-2', post: END, sol: 'G3 IA50 JA40 AO270',
      need: [['\\bIA', 'Gib den Mittelpunkt absolut mit IA/JA an.'], ['\\bAO', 'Gib den Öffnungswinkel mit AO an.']],
      hint: 'G3, Mittelpunkt IA50 JA40 und AO270 – ohne X/Y.'
    }
  });

  add('Wegbedingungen', {
    id: 'helix', k: 'G2/G3 + Z', t: 'Schraubenlinie (Helix)',
    d: `<p>Wird bei <code>G2</code> oder <code>G3</code> zusätzlich eine <b>Z-Koordinate</b> programmiert, fährt das Werkzeug auf einer <b>Schraubenlinie</b>: Während es den Kreis fährt, verändert sich Z gleichmäßig.</p>
<p>So taucht ein Fräser schonend ins Material ein, statt senkrecht zu bohren. Mit Start- gleich Endpunkt in X/Y entsteht ein voller Umlauf.</p>`,
    p: [['X Y', 'Endpunkt in der Ebene'], ['I J', 'Mittelpunkt'], ['Z', 'Endtiefe am Ende des Bogens']],
    ex: T1 + `G0 X60 Y40 Z2
G1 Z0 F200
G3 X60 Y40 I-10 J0 Z-2 (1. UMLAUF)
G3 X60 Y40 I-10 J0 Z-4 (2. UMLAUF)
G3 X60 Y40 I-10 J0 (BODEN AUSFRAESEN)
G0 Z50
M30`,
    task: {
      q: 'Tauche auf einer Schraubenlinie ein: ein voller Umlauf gegen den Uhrzeigersinn um den Mittelpunkt X50 Y40 (Start X60 Y40), dabei von Z0 auf Z-3.',
      ctx: T1 + 'G0 X60 Y40 Z2\nG1 Z0 F200', post: END, sol: 'G3 X60 Y40 I-10 J0 Z-3',
      need: [['\\bZ', 'Für die Schraubenlinie gehört Z in den Kreissatz.']],
      hint: 'Endpunkt = Startpunkt, I = −10, J = 0, dazu Z-3.'
    }
  });

  add('Wegbedingungen', {
    id: 'rnp', k: 'RN+', t: 'RN+ – Verrundung zwischen zwei Elementen',
    d: `<p>Mit <code>RN</code> mit positivem Wert wird die Ecke am <b>Ende eines Satzes</b> zum nächsten Konturelement <b>verrundet</b>. Der Wert ist der Rundungsradius.</p>
<p>Programmiert wird die <b>theoretische Ecke</b> – die Steuerung berechnet die Übergänge selbst. RN steht in dem Satz, der zur Ecke hinführt. Es geht bei G1, G2, G3 und G11–G13, nur in der Ebene G17.</p>`,
    p: [['RN+…', 'Rundungsradius zum nächsten Element (Pluszeichen darf fehlen)'], ['X Y', 'theoretischer Eckpunkt']],
    m: 'RN steht im Satz vor der Ecke und wirkt zwischen diesem und dem nächsten Element.',
    ex: T1 + `G0 X10 Y10 Z2
G1 Z-2 F200
G1 X80 Y10 RN10
G1 X80 Y70 RN10
G1 X10 Y70 RN10
G1 X10 Y10
G0 Z50
M30`,
    task: {
      q: 'Die Ecke bei X60 Y10 soll mit dem Radius 8 mm verrundet werden. Schreibe den Satz, der zur Ecke X60 Y10 fährt.',
      ctx: T1 + 'G0 X10 Y10 Z2\nG1 Z-2 F200', post: 'G1 X60 Y50\n' + END, sol: 'G1 X60 Y10 RN8',
      need: [['\\bRN\\+?\\d', 'Die Rundung wird mit RN (positiv) programmiert.']],
      hint: 'G1 zum Eckpunkt X60 Y10 und RN8 im selben Satz.'
    }
  });

  add('Wegbedingungen', {
    id: 'rnm', k: 'RN−', t: 'RN− – Fase zwischen zwei Elementen',
    d: `<p>Ein <b>negativer</b> RN-Wert erzeugt an der Ecke eine <b>Fase</b>. Der Betrag ist die Fasenlänge entlang der beiden Kanten (bei 90°-Ecken: Fase 5 × 45° bei <code>RN-5</code>).</p>
<p>Auch hier wird die theoretische Ecke programmiert; RN− steht im Satz, der zur Ecke führt.</p>`,
    p: [['RN-…', 'Fase zum nächsten Element'], ['X Y', 'theoretischer Eckpunkt']],
    ex: T1 + `G0 X10 Y10 Z2
G1 Z-2 F200
G1 X80 Y10 RN-8
G1 X80 Y70 RN-8
G1 X10 Y70
G0 Z50
M30`,
    task: {
      q: 'An der Ecke X60 Y10 soll eine Fase von 5 mm entstehen. Schreibe den Satz zur Ecke X60 Y10.',
      ctx: T1 + 'G0 X10 Y10 Z2\nG1 Z-2 F200', post: 'G1 X60 Y50\n' + END, sol: 'G1 X60 Y10 RN-5',
      need: [['\\bRN-\\d', 'Die Fase wird mit negativem RN programmiert.']],
      hint: 'Wie die Rundung, aber mit Minus: RN-5.'
    }
  });

  add('Wegbedingungen', {
    id: 'g9091', k: 'G90 G91', t: 'G90 / G91 – Absolutmaß und Kettenmaß',
    d: `<p><code>G90</code> (Standard): Alle Koordinaten beziehen sich auf den <b>Werkstücknullpunkt</b>.</p>
<p><code>G91</code>: Koordinaten sind <b>Abstände vom aktuellen Punkt</b> (Kettenmaß, inkremental). <code>G91 G1 X20</code> fährt 20 mm nach rechts – egal wo das Werkzeug steht.</p>
<p>Einzelne Achsen lassen sich unabhängig davon festlegen: <code>XA</code>, <code>YA</code>, <code>ZA</code> sind immer absolut, <code>XI</code>, <code>YI</code>, <code>ZI</code> immer inkremental. Beide Befehle G90/G91 sind modal – nach G91 also wieder auf G90 zurückschalten.</p>`,
    p: [['G90', 'Absolutmaß (Bezug Werkstücknullpunkt)'], ['G91', 'Kettenmaß (Bezug aktueller Punkt)'], ['XA YA ZA', 'diese Achse absolut'], ['XI YI ZI', 'diese Achse inkremental']],
    m: 'Nach einem Abschnitt in G91 immer wieder G90 programmieren.',
    ex: T1 + `G0 X20 Y20 Z2
G1 Z-2
G91 G1 X30 (30 MM NACH RECHTS)
G1 Y20 (20 MM NACH HINTEN)
G90 G1 X20 Y20 (ZURUECK, ABSOLUT)
G1 XI10 YA60 (X INKREMENTAL, Y ABSOLUT)
G0 Z50
M30`,
    task: {
      q: 'Fahre von der aktuellen Position mit G1 im Kettenmaß 20 mm nach rechts und 10 mm nach hinten. Schalte danach wieder auf Absolutmaß.',
      ctx: T1 + 'G0 X30 Y20 Z2\nG1 Z-2', post: 'G1 X80 Y20\n' + END, sol: 'G91 G1 X20 Y10\nG90',
      need: [['\\bG91\\b', 'Benutze das Kettenmaß G91.'], ['\\bG90\\b', 'Schalte danach mit G90 auf Absolutmaß zurück.']],
      hint: 'Zwei Sätze: G91 G1 X… Y… und danach G90.'
    }
  });

  add('Wegbedingungen', {
    id: 'g7071', k: 'G70 G71', t: 'G70 / G71 – Maße in Zoll oder Millimeter',
    d: `<p><code>G71</code> ist die Grundeinstellung: Alle Maße und Vorschübe gelten in <b>Millimeter</b>. Mit <code>G70</code> werden sie in <b>Zoll</b> (inch) angegeben: 1 Zoll = 25,4 mm.</p>
<p>Beide Befehle sind modal. Nach <code>G70</code> gelten auch Vorschub (Zoll/min), Radien und Zyklusmaße in Zoll – bis <code>G71</code> zurückschaltet. Winkel, Drehzahl und Zeiten bleiben unverändert.</p>
<p>Der Simulator rechnet intern in mm. Die Positionsanzeige zeigt deshalb auch nach G70 Millimeter.</p>`,
    p: [['G70', 'Maße in Zoll (inch)'], ['G71', 'Maße in Millimeter (Grundeinstellung)']],
    m: 'Zoll mal 25,4 ergibt Millimeter. Nach einem Programmteil in Zoll mit G71 zurückschalten.',
    ex: T1 + `G70 (AB HIER ZOLL)
G0 X1 Y1 Z0.1 (X 25,4 MM, Y 25,4 MM)
G1 Z-0.04 F12 (12 ZOLL/MIN = 305 MM/MIN)
G1 X3
G1 Y2
G0 Z0.2
G71 (WIEDER MILLIMETER)
G0 Z50
M30`,
    task: {
      q: 'Schalte auf Maße in Zoll um und fahre im Eilgang auf X1 Y2 Z0.1 (Zoll).',
      ctx: T1, post: 'G71\n' + END, sol: 'G70\nG0 X1 Y2 Z0.1',
      need: [['\\bG70\\b', 'Zoll werden mit G70 eingeschaltet.']],
      hint: 'Erst G70, dann G0 mit den Zollwerten.'
    }
  });

  add('Wegbedingungen', {
    id: 'g1011', k: 'G10 G11', t: 'G10 / G11 – Polarkoordinaten',
    d: `<p>Bei Teilen mit Winkeln und Radien ist es oft einfacher, Punkte <b>polar</b> anzugeben: über einen <b>Pol</b>, den <b>Abstand RP</b> und den <b>Winkel AP</b>.</p>
<p><code>G10</code> fährt polar im Eilgang, <code>G11</code> polar mit Vorschub auf einer Geraden. Der Pol wird mit <code>IA JA</code> (absolut) oder <code>I J</code> (inkremental zur Werkzeugposition) gesetzt und bleibt gespeichert.</p>
<p>AP ist der Winkel zur X-Achse, gegen den Uhrzeigersinn positiv. Mit <code>AI</code> wird der Winkel inkremental zum letzten Punkt angegeben.</p>`,
    p: [['IA JA', 'Pol absolut'], ['I J', 'Pol inkremental zur Werkzeugposition'], ['RP', 'Polarradius (Abstand zum Pol)'], ['AP', 'Polarwinkel absolut'], ['AI', 'Polarwinkel inkremental'], ['Z', 'Höhe (bei G10)'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element (G11)']],
    m: 'Der Pol bleibt gespeichert – er muss nur einmal angegeben werden.',
    ex: T1 + `G10 IA50 JA40 RP30 AP0 Z2 (POL SETZEN, ERSTER ECKPUNKT)
G1 Z-2
G11 RP30 AP60 (SECHSECK UM DEN POL)
G11 RP30 AP120
G11 RP30 AP180
G11 RP30 AP240
G11 RP30 AP300
G11 RP30 AP360
G0 Z50
M30`,
    task: {
      q: 'Fräse mit Vorschub polar zum Punkt mit dem Abstand 25 mm und dem Winkel 90° um den Pol X50 Y40.',
      ctx: T1 + 'G0 X75 Y40 Z2\nG1 Z-2', post: END, sol: 'G11 IA50 JA40 RP25 AP90',
      need: [['\\bG11\\b', 'Mit Vorschub polar fahren: G11.']],
      hint: 'G11 mit Pol IA/JA, RP und AP.'
    }
  });

  add('Wegbedingungen', {
    id: 'g1213', k: 'G12 G13', t: 'G12 / G13 – Kreis um den Pol',
    d: `<p><code>G12</code> fährt einen Kreisbogen <b>um den Pol im Uhrzeigersinn</b>, <code>G13</code> <b>gegen den Uhrzeigersinn</b>. Der Pol ist dabei der Kreismittelpunkt, der Radius ergibt sich aus dem Abstand des Werkzeugs zum Pol.</p>
<p>Angegeben wird nur der <b>Endwinkel AP</b> (absolut) oder der <b>überstrichene Winkel AI</b> (inkremental). Der Pol wird wie bei G10/G11 mit IA JA gesetzt oder bleibt vom vorherigen Satz erhalten.</p>`,
    p: [['IA JA', 'Pol = Kreismittelpunkt'], ['AP', 'Endwinkel absolut'], ['AI', 'Winkel inkremental'], ['RP', 'Radius (optional)'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element']],
    ex: T1 + `G0 X80 Y40 Z2
G1 Z-2
G13 IA50 JA40 AP180 (HALBKREIS GEGEN DEN UHRZEIGERSINN)
G12 AP90 (ZURUECK IM UHRZEIGERSINN BIS 90 GRAD)
G0 Z50
M30`,
    task: {
      q: 'Fräse gegen den Uhrzeigersinn um den Pol X50 Y40 bis zum Winkel 180°.',
      ctx: T1 + 'G0 X80 Y40 Z2\nG1 Z-2', post: END, sol: 'G13 IA50 JA40 AP180',
      need: [['\\bG13\\b', 'Gegen den Uhrzeigersinn um den Pol: G13.']],
      hint: 'G13, Pol IA50 JA40, Endwinkel AP180.'
    }
  });

  add('Wegbedingungen', {
    id: 'g4', k: 'G4', t: 'G4 – Verweilzeit',
    d: `<p><code>G4</code> lässt die Achsen für eine bestimmte Zeit <b>stehen</b>, die Spindel dreht weiter. Die Zeit steht unter der Adresse <code>U</code> in Sekunden.</p>
<p>Typisch ist das Verweilen am <b>Bohrungsgrund</b> oder beim Senken, damit der Grund sauber freigeschnitten wird.</p>`,
    p: [['U', 'Verweilzeit in Sekunden']],
    ex: K + `T7 M6 (NC-ANBOHRER)
S2000 F150 M3
G0 X50 Y40 Z2
G1 Z-3
G4 U2 (2 SEKUNDEN VERWEILEN)
G0 Z50
M30`,
    task: {
      q: 'Lass das Werkzeug am Bohrungsgrund 1,5 Sekunden verweilen.',
      ctx: K + 'T7 M6\nS2000 F150 M3\nG0 X50 Y40 Z2\nG1 Z-3', post: END, sol: 'G4 U1.5', state: ['dwell'],
      hint: 'G4 mit der Adresse U.'
    }
  });

  add('Wegbedingungen', {
    id: 'g9', k: 'G9', t: 'G9 – Genauhalt',
    d: `<p>An Ecken bremst die Steuerung normalerweise nicht vollständig ab, die Ecke wird leicht „überschliffen“. <code>G9</code> erzwingt einen <b>Genauhalt</b>: Die Achsen fahren exakt auf den Endpunkt, bevor der nächste Satz beginnt.</p>
<p>G9 wirkt <b>nur in dem Satz</b>, in dem es steht (satzweise). Im Simulator hat es keine sichtbare Wirkung.</p>`,
    p: [['G9', 'Genauhalt am Ende dieses Satzes']],
    ex: T1 + `G0 X10 Y10 Z2
G1 Z-2
G9 G1 X80 (SCHARFE ECKE BEI X80)
G1 Y70
G0 Z50
M30`,
    task: {
      q: 'Die Ecke am Ende des Satzes nach X80 soll scharf werden. Schreibe den Satz G1 X80 mit Genauhalt.',
      ctx: T1 + 'G0 X10 Y10 Z2\nG1 Z-2', post: 'G1 Y70\n' + END, sol: 'G9 G1 X80',
      need: [['\\bG9\\b', 'Der Genauhalt heißt G9.']],
      hint: 'G9 zusätzlich in den Satz schreiben.'
    }
  });

  add('Wegbedingungen', {
    id: 'g14', k: 'G14', t: 'G14 – Werkzeugwechselpunkt anfahren',
    d: `<p><code>G14</code> fährt im Eilgang zum <b>Werkzeugwechselpunkt</b> der Maschine. Mit <code>H</code> wird die Reihenfolge der Achsen gewählt:</p>
<p><code>H1</code> (Standard, auch ohne H): erst Z hoch, dann X/Y. <code>H2</code>: erst X/Y, dann Z. <code>H0</code>: alle Achsen gleichzeitig.</p>
<p>H1 ist die sichere Wahl, weil das Werkzeug zuerst aus dem Werkstück herausfährt.</p>`,
    p: [['H1', 'erst Z, dann X/Y (Standard)'], ['H2', 'erst X/Y, dann Z'], ['H0', 'alle Achsen gleichzeitig']],
    ex: T1 + `G0 X50 Y40 Z2
G1 Z-2
G1 X80
G0 Z5
G14 (ERST Z, DANN X/Y)
M30`,
    task: {
      q: 'Das Werkzeug steht bereits frei über dem Werkstück. Fahre den Werkzeugwechselpunkt so an, dass zuerst X/Y und danach Z verfahren werden.',
      ctx: T1 + 'G0 X50 Y40 Z2\nG1 Z-2\nG1 X80\nG0 Z5', post: 'M30', sol: 'G14 H2',
      need: [['\\bG14\\b', 'Der Werkzeugwechselpunkt wird mit G14 angefahren.']],
      hint: 'G14 mit H2.'
    }
  });

  add('Wegbedingungen', {
    id: 'ebenen', k: 'G17 G18 G19', t: 'G17 / G18 / G19 – Bearbeitungsebene',
    d: `<p>Die Ebene legt fest, in welchen zwei Achsen Kreise, Radiuskorrektur und Polarkoordinaten wirken.</p>
<p><code>G17</code>: XY-Ebene (Standard, Draufsicht). <code>G18</code>: ZX-Ebene – Kreismittelpunkt mit <code>K</code> (Z) und <code>I</code> (X). <code>G19</code>: YZ-Ebene – Mittelpunkt mit <code>J</code> und <code>K</code>.</p>
<p>Radiuskorrektur, RN und Polarkoordinaten funktionieren nur in G17. Nach einer Bearbeitung in G18/G19 deshalb wieder <code>G17</code> wählen.</p>`,
    p: [['G17', 'Ebene XY'], ['G18', 'Ebene ZX, Mittelpunkt K I'], ['G19', 'Ebene YZ, Mittelpunkt J K']],
    ex: K + `T3 M6 (RADIUSFRAESER D6)
S4000 F300 M3
G0 X20 Y40 Z5
G1 Z0
G18 G2 X30 Z-10 I10 K0 (BOGEN IN DER ZX-EBENE)
G1 X70
G17 (ZURUECK IN DIE XY-EBENE)
G0 Z50
M30`,
    task: {
      q: 'Nach dem Bogen in der ZX-Ebene folgt eine Polarbewegung. Stelle vorher wieder die Standardebene ein.',
      ctx: K + 'T3 M6\nS4000 F300 M3\nG0 X20 Y40 Z5\nG1 Z0\nG18 G2 X30 Z-10 I10 K0\nG1 X40', post: 'G11 IA50 JA40 RP10 AP90\n' + END, sol: 'G17',
      need: [['\\bG17\\b', 'Die XY-Ebene heißt G17.']],
      hint: 'Die XY-Ebene.'
    }
  });

  /* ---------------- Radiuskorrektur ---------------- */
  const KONT = 'G1 X10 Y70\nG1 X90 Y70\nG1 X90 Y10\nG1 X10 Y10';
  add('Fräserradiuskorrektur', {
    id: 'g4142', k: 'G41 G42', t: 'G41 / G42 – Fräserradiuskorrektur',
    d: `<p>Programmiert wird die <b>Kontur des Werkstücks</b>. Damit sie maßhaltig wird, muss der Fräsermittelpunkt um den Fräserradius versetzt fahren. Das übernimmt die Radiuskorrektur.</p>
<p><code>G41</code>: Werkzeug fährt <b>links</b> der Kontur, <code>G42</code>: <b>rechts</b> der Kontur – jeweils <b>in Vorschubrichtung</b> gesehen. Mit M3 ergibt G41 Gleichlauffräsen: außen im Uhrzeigersinn umfahren, innen gegen den Uhrzeigersinn.</p>
<p>Im Satz mit G41/G42 steht der <b>erste Konturpunkt</b>. Die Korrektur bleibt aktiv, bis sie mit <code>G40</code> abgewählt wird. Mit <code>TR</code> kann ein Korrekturwert zum Radius addiert werden (z. B. für ein Aufmaß).</p>`,
    p: [['G41', 'Werkzeug links der Kontur'], ['G42', 'Werkzeug rechts der Kontur'], ['X Y', 'erster Konturpunkt'], ['TR', 'Korrekturwert zum Werkzeugradius'], ['Z', 'Frästiefe'], ['G45 G46 G47', 'tangential anfahren mit DL bzw. RR (eigene Lektionen)'], ['WV', 'Sicherheitsebene'], ['O1 / O2', 'erst zustellen / Zustellung beim Anfahren']],
    m: 'Links/rechts immer in Fahrtrichtung betrachten. Programmiert wird die Werkstückkontur (gelb), der Fräser fährt um seinen Radius versetzt daneben.',
    exs: [
      { t: 'G41 – Außenkontur im Uhrzeigersinn', note: 'Fräser links der Kontur, also außen. Gleichlauf – die übliche Wahl für Außenkonturen.', code: T1 + `G0 X10 Y10 Z2
G1 Z-2 F150
G41 G1 X20 Y20 F300 (KORREKTUR LINKS, 1. KONTURPUNKT)
G1 Y60 (IM UHRZEIGERSINN: NACH HINTEN ...)
G1 X80 (... NACH RECHTS ...)
G1 Y20 (... NACH VORN ...)
G1 X20 (... NACH LINKS)
G40 G1 X10 Y10 (KORREKTUR AUS)
G0 Z50
M30` },
      { t: 'G42 – Außenkontur gegen den Uhrzeigersinn', note: 'Dieselbe Kontur, andere Umlaufrichtung: Jetzt liegt die Außenseite rechts – also G42 (Gegenlauf).', code: T1 + `G0 X10 Y10 Z2
G1 Z-2 F150
G42 G1 X20 Y20 F300 (KORREKTUR RECHTS, 1. KONTURPUNKT)
G1 X80 (GEGEN DEN UHRZEIGERSINN: NACH RECHTS ...)
G1 Y60 (... NACH HINTEN ...)
G1 X20 (... NACH LINKS ...)
G1 Y20 (... NACH VORN)
G40 G1 X10 Y10 (KORREKTUR AUS)
G0 Z50
M30` },
      { t: 'G41 – Innenkontur gegen den Uhrzeigersinn', note: 'Bei einer Innenkontur (Durchbruch, Taschenrand) liegt das Innere links, wenn gegen den Uhrzeigersinn gefahren wird – G41, Gleichlauf.', code: T1 + `G0 X50 Y40 Z2 (UEBER DER MITTE)
G1 Z-2 F150
G41 G1 X50 Y20 F300 (KORREKTUR LINKS, MITTE UNTERE KANTE)
G1 X80
G1 Y60
G1 X20
G1 Y20
G1 X50
G40 G1 X50 Y40 (KORREKTUR AUS, ZURUECK IN DIE MITTE)
G0 Z50
M30` },
      { t: 'Falsche Seite: G42 im Uhrzeigersinn', note: 'Wie das erste Beispiel, aber mit G42: Der Fräser fährt innen – der Zapfen wird rundum 10 mm zu klein. So sieht ein typischer Fehler aus.', code: T1 + `G0 X10 Y10 Z2
G1 Z-2 F150
G42 G1 X20 Y20 F300 (FALSCH: KORREKTUR RECHTS)
G1 Y60
G1 X80
G1 Y20
G1 X20
G40 G1 X10 Y10
G0 Z50
M30` }
    ],
    task: {
      q: 'Die Außenkontur wird diesmal gegen den Uhrzeigersinn umfahren (zuerst nach X90 Y10). Schalte die passende Radiuskorrektur ein und fahre den ersten Konturpunkt X10 Y10 an.',
      ctx: T1 + 'G0 X-10 Y-10 Z2\nG1 Z-3 F200', post: 'G1 X90 Y10\nG1 X90 Y70\nG1 X10 Y70\nG1 X10 Y10\nG40 G1 X-10 Y-10\n' + END, sol: 'G42 G1 X10 Y10',
      need: [['\\bG42\\b', 'Gegen den Uhrzeigersinn außen liegt der Fräser rechts der Kontur.']],
      hint: 'Fahrtrichtung nach rechts (+X), das Material liegt links (oben) – der Fräser muss rechts davon fahren.'
    }
  });

  add('Fräserradiuskorrektur', {
    id: 'g40', k: 'G40', t: 'G40 – Radiuskorrektur aufheben',
    d: `<p><code>G40</code> schaltet die Fräserradiuskorrektur ab. Der Abwahlsatz fährt <b>vom letzten (korrigierten) Konturpunkt zum programmierten Punkt</b> – dieser Punkt sollte außerhalb des Werkstücks liegen.</p>
<p>Ohne G40 rechnet die Steuerung jede weitere Bewegung versetzt – auch Positionierungen. Viele Befehle (z. B. Werkzeugwechsel, Zyklen) sind bei aktiver Korrektur nicht erlaubt.</p>`,
    p: [['G40', 'Korrektur aus'], ['X Y', 'Punkt nach dem Abwählen'], ['G45 G46 G47', 'tangential abfahren (eigene Lektionen)'], ['WV', 'Rückzugsebene beim Abfahren']],
    ex: T1 + `G0 X-10 Y-10 Z2
G1 Z-3 F200
G41 G1 X10 Y10
${KONT}
G40 G1 X-10 Y-10 (KORREKTUR AUS, WEG VON DER KONTUR)
G0 Z50
M30`,
    task: {
      q: 'Die Kontur ist fertig. Schalte die Radiuskorrektur ab und fahre mit Vorschub zum Punkt X-10 Y-10.',
      ctx: T1 + 'G0 X-10 Y-10 Z2\nG1 Z-3 F200\nG41 G1 X10 Y10\n' + KONT, post: END, sol: 'G40 G1 X-10 Y-10',
      need: [['\\bG40\\b', 'Die Korrektur wird mit G40 abgewählt.']],
      hint: 'G40 zusammen mit G1 und dem Zielpunkt.'
    }
  });

  add('Fräserradiuskorrektur', {
    id: 'g45', k: 'G45', t: 'G45 – tangential auf einer Geraden an- und abfahren',
    d: `<p>Beim An- und Abfahren direkt auf die Kontur entsteht leicht eine Marke. Besser ist es, <b>tangential</b> in die Kontur einzufahren. <code>G45</code> erledigt das auf einer <b>Geraden der Länge DL</b>.</p>
<p>Anfahren: <code>G41 G45 DL10 X… Y… Z… WV2</code> – X/Y ist der erste Konturpunkt, Z die Frästiefe, WV die Sicherheitsebene, bis zu der im Eilgang gefahren wird. Abfahren: <code>G40 G45 DL10 WV5</code> mit WV als Rückzugsebene.</p>
<p>Mit <code>O1</code> (Standard) wird erst zugestellt und dann angefahren, mit <code>O2</code> geschieht die Zustellung während der Anfahrbewegung.</p>`,
    p: [['DL', 'Länge der An-/Abfahrgeraden'], ['X Y', 'erster Konturpunkt'], ['Z', 'Frästiefe'], ['WV', 'Sicherheits- bzw. Rückzugsebene'], ['O1 / O2', 'erst zustellen / Zustellung beim Anfahren']],
    ex: T1 + `G0 X-10 Y-10 Z5
G41 G45 DL10 X10 Y10 Z-3 WV2 (TANGENTIAL ANFAHREN)
${KONT}
G40 G45 DL10 WV5 (TANGENTIAL ABFAHREN)
G0 Z50
M30`,
    task: {
      q: 'Fahre die Kontur tangential auf einer 15 mm langen Geraden an: Korrektur links, erster Konturpunkt X10 Y10, Frästiefe Z-3, Sicherheitsebene 2 mm.',
      ctx: T1 + 'G0 X-10 Y-10 Z5', post: KONT + '\nG40 G45 DL10 WV5\n' + END, sol: 'G41 G45 DL15 X10 Y10 Z-3 WV2',
      need: [['\\bG45\\b', 'Tangential auf einer Geraden: G45.'], ['\\bDL', 'Die Länge der Anfahrgeraden steht unter DL.']],
      hint: 'G41 G45 DL… X… Y… Z… WV…'
    }
  });

  add('Fräserradiuskorrektur', {
    id: 'g46', k: 'G46', t: 'G46 – tangential im Viertelkreis an- und abfahren',
    d: `<p><code>G46</code> fährt die Kontur <b>tangential auf einem Viertelkreis</b> an bzw. verlässt sie so. <code>RR</code> ist der Radius der Bahn des <b>Fräsermittelpunkts</b>.</p>
<p>Der Aufbau ist wie bei G45: <code>G41 G46 RR8 X… Y… Z… WV2</code> zum Anfahren, <code>G40 G46 RR8 WV5</code> zum Abfahren.</p>`,
    p: [['RR', 'Radius der Fräsermittelpunktsbahn'], ['X Y', 'erster Konturpunkt'], ['Z', 'Frästiefe'], ['WV', 'Sicherheits- bzw. Rückzugsebene'], ['O1 / O2', 'erst zustellen / Zustellung beim Anfahren']],
    ex: T1 + `G0 X-10 Y-10 Z5
G41 G46 RR8 X10 Y10 Z-3 WV2
${KONT.replace(/X10 Y10$/, 'X20 Y10')}
G40 G46 RR8 WV5
G0 Z50
M30`,
    task: {
      q: 'Fahre die Kontur im Viertelkreis mit RR10 an: Korrektur links, erster Konturpunkt X10 Y10, Tiefe Z-3, Sicherheitsebene 2 mm.',
      ctx: T1 + 'G0 X-10 Y-10 Z5', post: KONT.replace(/X10 Y10$/, 'X20 Y10') + '\nG40 G46 RR8 WV5\n' + END, sol: 'G41 G46 RR10 X10 Y10 Z-3 WV2',
      need: [['\\bG46\\b', 'Im Viertelkreis: G46.']],
      hint: 'G41 G46 RR10 X… Y… Z… WV…'
    }
  });

  add('Fräserradiuskorrektur', {
    id: 'g47', k: 'G47', t: 'G47 – tangential im Halbkreis an- und abfahren',
    d: `<p><code>G47</code> fährt <b>tangential auf einem Halbkreis</b> an bzw. ab. Das eignet sich besonders für <b>Innenkonturen</b> wie Kreistaschen: Der Fräser startet in der Mitte und läuft weich in die Kontur hinein.</p>
<p>Programmiert wird wie bei G46 mit <code>RR</code>, <code>X Y Z</code> und <code>WV</code>.</p>`,
    p: [['RR', 'Radius der Fräsermittelpunktsbahn'], ['X Y', 'erster Konturpunkt'], ['Z', 'Frästiefe'], ['WV', 'Sicherheits- bzw. Rückzugsebene']],
    ex: T1 + `G0 X50 Y40 Z5
G41 G47 RR6 X70 Y40 Z-3 WV2 (IM HALBKREIS IN DIE BOHRUNG)
G3 X70 Y40 I-20 J0 (VOLLKREIS R20, GLEICHLAUF)
G40 G1 G47 RR6 WV5
G0 Z50
M30`,
    task: {
      q: 'Fahre die Kreiskontur (R20 um X50 Y40) im Halbkreis mit RR6 an: Korrektur links, erster Konturpunkt X70 Y40, Tiefe Z-4, Sicherheitsebene 2 mm.',
      ctx: T1 + 'G0 X50 Y40 Z5', post: 'G3 X70 Y40 I-20 J0\nG40 G1 G47 RR6 WV5\n' + END, sol: 'G41 G47 RR6 X70 Y40 Z-4 WV2',
      need: [['\\bG47\\b', 'Im Halbkreis: G47.']],
      hint: 'G41 G47 RR6 X70 Y40 Z-4 WV2'
    }
  });

  /* ---------------- Nullpunkte ---------------- */
  const FIG = 'G0 X0 Y0 Z2\nG1 Z-1\nG1 X20\nG1 Y10\nG1 X0 Y0\nG0 Z5';
  add('Nullpunkte und Transformationen', {
    id: 'g54', k: 'G54…G57', t: 'G54 – G57 – einstellbare Nullpunkte',
    d: `<p>Mit <code>G54</code> bis <code>G57</code> wird ein <b>Werkstücknullpunkt</b> aus der Nullpunkttabelle aktiviert. Die Werte (Lage im Maschinenkoordinatensystem) werden beim Einrichten ermittelt und eingetragen – im Simulator unter „Rohteil / Nullpunkt“.</p>
<p>So lassen sich mehrere Werkstücke oder Spannstellen mit demselben Programmteil bearbeiten. Die Nullpunkte sind modal.</p>
<p>In den Übungen liegt <b>G54</b> links vorne oben am Rohteil, <b>G55</b> 50 mm weiter rechts und 40 mm weiter hinten.</p>`,
    p: [['G54', '1. einstellbarer Nullpunkt'], ['G55 G56 G57', 'weitere Nullpunkte aus der Tabelle']],
    ex: T1 + `G54 (NULLPUNKT 1)
${FIG}
G55 (NULLPUNKT 2: X+50 Y+40 GEGENUEBER G54)
${FIG}
G54
G0 Z50
M30`,
    task: {
      q: 'Wechsle auf den Nullpunkt G55 und fahre dort im Eilgang auf X0 Y0 Z5.',
      ctx: T1 + FIG, post: 'G1 Z-1\nG1 X20\n' + END, sol: 'G55 G0 X0 Y0 Z5',
      need: [['\\bG55\\b', 'Der zweite Nullpunkt heißt G55.']],
      hint: 'G55 und G0 X0 Y0 Z5 – in einem oder zwei Sätzen.'
    }
  });

  add('Nullpunkte und Transformationen', {
    id: 'g59', k: 'G59', t: 'G59 – Nullpunkt verschieben und drehen',
    d: `<p><code>G59</code> verschiebt den aktiven Nullpunkt zusätzlich und kann ihn <b>drehen</b>.</p>
<p><code>XA YA ZA</code>: Verschiebung <b>absolut</b> zum eingestellten Nullpunkt (G54…). <code>XI YI ZI</code>: Verschiebung <b>inkremental</b> zur bisherigen Verschiebung. <code>WA</code> dreht das Koordinatensystem absolut, <code>WI</code> inkremental (Grad, gegen den Uhrzeigersinn positiv).</p>
<p>Damit lässt sich eine Geometrie an anderer Stelle und unter einem Winkel wiederholen, ohne die Koordinaten umzurechnen. Aufgehoben wird mit <code>G50</code> oder <code>G53</code>.</p>`,
    p: [['XA YA ZA', 'Verschiebung absolut zum Nullpunkt'], ['XI YI ZI', 'Verschiebung inkremental'], ['WA', 'Drehung absolut (Grad)'], ['WI', 'Drehung inkremental']],
    ex: T1 + `${FIG}
G59 XA40 YA30 WA30 (VERSCHIEBEN UND 30 GRAD DREHEN)
${FIG}
G59 XA60 YA60 WA90
${FIG}
G50
G0 Z50
M30`,
    task: {
      q: 'Verschiebe den Nullpunkt absolut um X40 Y30 und drehe ihn um 30°, damit die Figur dort erneut gefräst wird.',
      ctx: T1 + FIG, post: FIG + '\nG50\n' + END, sol: 'G59 XA40 YA30 WA30',
      need: [['\\bG59\\b', 'Verschieben und Drehen: G59.'], ['\\bWA', 'Die Drehung absolut steht unter WA.']],
      hint: 'G59 XA… YA… WA…'
    }
  });

  add('Nullpunkte und Transformationen', {
    id: 'g58', k: 'G58', t: 'G58 – Nullpunkt polar verschieben',
    d: `<p><code>G58</code> verschiebt den Nullpunkt <b>polar</b>: um die Strecke <code>RP</code> unter dem Winkel <code>AP</code>. Zusätzlich sind Verschiebung in Z (<code>ZI</code>/<code>ZA</code>) und eine Drehung (<code>WI</code>/<code>WA</code>) möglich.</p>
<p>Praktisch für Geometrien, die auf einem Kreis oder unter einem Winkel angeordnet sind. Aufgehoben wird mit <code>G50</code>.</p>`,
    p: [['RP', 'Verschiebestrecke'], ['AP', 'Winkel der Verschiebung'], ['ZI ZA', 'Verschiebung in Z'], ['WI WA', 'Drehung inkremental / absolut']],
    ex: T1 + `${FIG}
G58 RP40 AP45 (40 MM UNTER 45 GRAD)
${FIG}
G50
G0 Z50
M30`,
    task: {
      q: 'Verschiebe den Nullpunkt polar um 30 mm unter 45°.',
      ctx: T1 + FIG, post: FIG + '\nG50\n' + END, sol: 'G58 RP30 AP45',
      need: [['\\bG58\\b', 'Polar verschieben: G58.']],
      hint: 'G58 mit RP und AP.'
    }
  });

  add('Nullpunkte und Transformationen', {
    id: 'g50', k: 'G50', t: 'G50 – Verschiebungen aufheben',
    d: `<p><code>G50</code> hebt die mit <code>G58</code> und <code>G59</code> programmierten <b>Verschiebungen und Drehungen</b> auf. Danach gilt wieder der eingestellte Nullpunkt (z. B. G54).</p>`,
    p: [['G50', 'G58/G59 aufheben']],
    ex: T1 + `G59 XA50 YA40
${FIG}
G50 (WIEDER G54 OHNE VERSCHIEBUNG)
${FIG}
G0 Z50
M30`,
    task: {
      q: 'Die verschobene Figur ist fertig. Hebe die Verschiebung auf, damit die nächste Figur wieder am Nullpunkt G54 entsteht.',
      ctx: T1 + 'G59 XA50 YA40\n' + FIG, post: FIG + '\n' + END, sol: 'G50',
      need: [['\\bG50\\b', 'Verschiebungen aufheben: G50.']],
      hint: 'Ein Befehl ohne Adressen.'
    }
  });

  add('Nullpunkte und Transformationen', {
    id: 'g53', k: 'G53', t: 'G53 – alle Nullpunkte aufheben',
    d: `<p><code>G53</code> hebt <b>alle</b> Nullpunktverschiebungen und Drehungen auf – auch G54 bis G57. Danach beziehen sich die Koordinaten auf den <b>Maschinennullpunkt M</b>.</p>
<p>Das wird z. B. genutzt, um eine feste Maschinenposition anzufahren. Danach muss wieder ein Werkstücknullpunkt gewählt werden. Der Simulator weist mit einer Meldung darauf hin, dass dann im Maschinenkoordinatensystem gerechnet wird.</p>`,
    p: [['G53', 'alle Nullpunkte aus – Maschinenkoordinaten']],
    ex: T1 + `${FIG}
G53 G0 Z150 (MASCHINENKOORDINATE Z150)
G54 G0 X50 Y40
M30`,
    task: {
      q: 'Hebe alle Nullpunkte auf und fahre im Eilgang auf die Maschinenposition X150 Y75 Z150.',
      ctx: T1 + FIG, post: 'G54\nM30', sol: 'G53 G0 X150 Y75 Z150',
      need: [['\\bG53\\b', 'Alle Nullpunkte aufheben: G53.']],
      hint: 'G53 und danach G0 mit den Maschinenkoordinaten.'
    }
  });

  add('Nullpunkte und Transformationen', {
    id: 'g1516', k: 'G15 G16', t: 'G15 / G16 – Bearbeitungsebene schwenken',
    d: `<p>Mit <code>G15</code> wird die <b>Bearbeitungsebene geschwenkt</b>, z. B. um auf einer Schräge oder einer Fase zu fräsen und senkrecht dazu zu bohren. Die Werkzeugachse steht danach senkrecht auf der neuen Ebene. Programmiert wird dort wie gewohnt in der <b>XY-Ebene (G17)</b>.</p>
<p><code>AM</code>, <code>BM</code> und <code>CM</code> sind die Drehwinkel um die X-, Y- und Z-Achse des <b>Maschinenkoordinatensystems</b>. Gedreht wird um den aktuellen Nullpunkt – meist wird er vorher mit <code>G59</code> an die Kante der Schräge gelegt. Die positive Drehrichtung folgt der Rechte-Hand-Regel.</p>
<p><code>G16</code> dreht die <b>aktuelle Ebene</b> inkrementell weiter: <code>AR</code>, <code>BR</code>, <code>CR</code> um ihre X-, Y- und Z-Achse. Mehrere G16 setzen aneinander auf.</p>
<p><code>G15</code> ohne Winkel <b>setzt das Schwenken zurück</b>, danach hebt <code>G50</code> die Nullpunktverschiebung auf. Die 3D-Ansicht rechnet mit einem Volumenmodell – schräge Bohrungen und Taschen werden mit ihren überhängenden Wänden genau dargestellt.</p>`,
    p: [['AM BM CM', 'G15: Drehwinkel um X / Y / Z der Maschine'], ['AR BR CR', 'G16: Drehung um X / Y / Z der aktuellen Ebene'], ['G15', 'ohne Winkel: Schwenken zurücksetzen']],
    m: 'Erst Nullpunkt mit G59 an die Schräge, dann schwenken – am Ende G15 und G50.',
    exs: [
      { t: 'Fase mit BM', note: 'G15 BM45: Fase an der rechten Kante, zwei Bohrungen senkrecht zur Fase.', code: K + `T5 M6 (PLANFRAESER D40)
S1500 F600 M3
G59 XA90 (W3 AN DIE KANTE DER FASE)
G15 BM45 (EBENE UM 45 GRAD SCHWENKEN)
G0 X7 Y-25
G0 Z5
G1 Z3.5 F300
G1 Y105 F600
G0 Z5
G0 Y-25
G1 Z0 F300
G1 Y105 F600
G0 Z30
G15 (ZURUECKSCHWENKEN)
G0 Z50
T2 M6 (SPIRALBOHRER D8)
S2000 F150 M3
G15 BM45
G81 ZI-10 V2
G79 X7.07 Y20 Z0
G79 X7.07 Y60 Z0
G0 Z30
G15
G50
G0 Z50
M30` },
      { t: 'Schräge mit AM', note: 'G15 AM30: Schräge 30° an der vorderen Kante (fällt nach −Y ab), zwei Bohrungen senkrecht zur Schräge.', code: K + `T5 M6 (PLANFRAESER D40)
S1500 F600 M3
G59 YA17.321 (W2 AN DIE OBERKANTE DER SCHRAEGE)
G15 AM30 (EBENE UM 30 GRAD UM X SCHWENKEN)
G0 X-25 Y-10
G0 Z5
G1 Z4.5 F300
G1 X125 F600
G0 Z10
G0 X-25
G1 Z0 F300
G1 X125 F600
G0 Z30
G15 (ZURUECKSCHWENKEN)
G0 Z50
T2 M6 (SPIRALBOHRER D8)
S2000 F150 M3
G15 AM30
G81 ZI-10 V2
G79 X30 Y-10 Z0
G79 X70 Y-10 Z0
G0 Z30
G15
G50
G0 Z50
M30` }
    ],
    task: {
      q: 'Der Nullpunkt liegt schon an der Kante der Fase. Schwenke die Bearbeitungsebene um 45° um die Y-Achse der Maschine.',
      ctx: K + 'T5 M6\nS1500 F600 M3\nG59 XA90', post: 'G0 X7 Y-25\nG0 Z5\nG1 Z3.5 F300\nG1 Y105 F600\nG0 Z5\nG0 Y-25\nG1 Z0 F300\nG1 Y105 F600\nG0 Z30\nG15\nG50\n' + END, sol: 'G15 BM45',
      need: [['\\bG15\\b', 'Mit maschinenfesten Winkeln wird mit G15 geschwenkt.'], ['\\bBM', 'Um die Y-Achse der Maschine dreht BM.']],
      hint: 'G15 und der Winkel um die Y-Achse: BM…'
    }
  });

  add('Nullpunkte und Transformationen', {
    id: 'g66', k: 'G66', t: 'G66 – Spiegeln',
    d: `<p><code>G66</code> spiegelt die folgenden Bewegungen. <code>G66 X</code> kehrt das Vorzeichen der <b>X-Werte</b> um (Spiegelung an der Y-Achse), <code>G66 Y</code> das der <b>Y-Werte</b> (Spiegelung an der X-Achse), <code>G66 X Y</code> beides.</p>
<p>Gespiegelt wird am aktuellen Nullpunkt – meist verschiebt man ihn vorher mit G59 in die Symmetrieachse. Ein neuer G66-Satz ersetzt den vorherigen; <code>G66</code> ohne Adresse hebt das Spiegeln auf. Beim Spiegeln wird aus G2 ein G3 und umgekehrt.</p>`,
    p: [['X', 'an der Y-Achse spiegeln (X wird negativ)'], ['Y', 'Y-Werte spiegeln (an der X-Achse)'], ['G66', 'ohne Adresse: Spiegeln aus']],
    ex: T1 + `G59 XA50 YA40 (NULLPUNKT IN DIE MITTE)
G0 X10 Y10 Z2
G1 Z-1
G1 X30 Y10
G1 X10 Y25
G1 X10 Y10
G0 Z5
G66 X (AN DER Y-ACHSE)
G0 X10 Y10
G1 Z-1
G1 X30 Y10
G1 X10 Y25
G1 X10 Y10
G0 Z5
G66
G50
G0 Z50
M30`,
    task: {
      q: 'Das Dreieck soll ein zweites Mal entstehen – an der X-Achse gespiegelt (Y-Werte negativ).',
      ctx: T1 + 'G59 XA50 YA40\nG0 X10 Y10 Z2\nG1 Z-1\nG1 X30 Y10\nG1 X10 Y25\nG1 X10 Y10\nG0 Z5',
      post: 'G0 X10 Y10\nG1 Z-1\nG1 X30 Y10\nG1 X10 Y25\nG1 X10 Y10\nG0 Z5\nG66\nG50\n' + END, sol: 'G66 Y',
      need: [['\\bG66\\b', 'Spiegeln: G66.']],
      hint: 'Y-Werte negativ → G66 mit Adresse Y.'
    }
  });

  /* ---------------- Programmsteuerung ---------------- */
  add('Programmsteuerung', {
    id: 'g22', k: 'G22', t: 'G22 – Unterprogramm aufrufen',
    d: `<p>Wiederkehrende Abläufe schreibt man einmal als <b>Unterprogramm</b> und ruft es mit <code>G22 L… H…</code> auf: <code>L</code> ist die Nummer, <code>H</code> die Anzahl der Durchläufe.</p>
<p>Das Unterprogramm steht <b>unter dem Hauptprogramm</b> (nach M30), beginnt mit der Kopfzeile <code>%L10</code> und endet mit <code>M17</code>. Oft wird es inkremental (G91) geschrieben – dann setzt jeder Durchlauf dort an, wo der vorige aufgehört hat.</p>`,
    p: [['L', 'Nummer des Unterprogramms (%L…)'], ['H', 'Anzahl der Durchläufe'], ['%L…', 'Kopf des Unterprogramms'], ['M17', 'Ende des Unterprogramms']],
    m: 'Im Unterprogramm mit G91 gearbeitet? Am Ende wieder G90 – entweder im Unterprogramm oder nach dem Aufruf.',
    ex: T1 + `G0 X10 Y20 Z2
G22 L10 H4 (UNTERPROGRAMM 4-MAL)
G90 G0 Z50
M30

%L10 (NUT 10 MM, DANN 20 MM WEITER)
G91 G1 Z-4
G1 Y40
G0 Z4
G0 X20 Y-40
M17`,
    task: {
      q: 'Rufe das Unterprogramm L20 dreimal auf.',
      ctx: T1 + 'G0 X10 Y10 Z2', post: 'G90 G0 Z50\nM30\n\n%L20 (QUADRAT 10 MM)\nG91 G1 Z-3\nG1 X10\nG1 Y10\nG1 X-10\nG1 Y-10\nG0 Z3\nG0 X25 Y15\nM17', sol: 'G22 L20 H3',
      need: [['\\bG22\\b', 'Unterprogramm aufrufen: G22.']],
      hint: 'G22 mit L (Nummer) und H (Anzahl).'
    }
  });

  add('Programmsteuerung', {
    id: 'g23', k: 'G23', t: 'G23 – Programmteil wiederholen',
    d: `<p><code>G23</code> wiederholt einen Abschnitt des Programms. Angegeben werden die <b>Satznummer des ersten</b> und die <b>des letzten Satzes</b> sowie mit <code>H</code> die <b>Anzahl der Wiederholungen</b>.</p>
<p>Die Sätze werden dabei zusätzlich zum ersten Durchlauf ausgeführt: <code>H2</code> heißt, der Abschnitt läuft insgesamt dreimal. Die betroffenen Sätze brauchen Satznummern.</p>`,
    p: [['N…', 'Startsatznummer'], ['N…', 'Endsatznummer'], ['H', 'Anzahl der Wiederholungen']],
    ex: T1 + `N10 G0 X10 Y10 Z2
N20 G91 G1 Z-3 (TIEFER)
N30 G90 G1 X90
N40 G0 Z2
N50 G0 X10 Y20
N60 G23 N20 N50 H2 (ZWEIMAL WIEDERHOLEN)
N70 G0 Z50
N80 M30`,
    task: {
      q: 'Wiederhole die Sätze N60 bis N90 zweimal, damit insgesamt drei Bohrungsreihen entstehen.',
      ctx: T1 + 'N40 G0 X20 Y20 Z2\nN50 G1 Z-2\nN60 G91 G1 X20\nN70 G1 Z-2\nN80 G0 Z2\nN90 G90 G1 Z-2', post: 'G0 Z50\nM30', sol: 'G23 N60 N90 H2',
      need: [['\\bG23\\b', 'Programmteil wiederholen: G23.']],
      hint: 'G23 N(Start) N(Ende) H(Anzahl).'
    }
  });

  /* ---------------- Bearbeitungszyklen ---------------- */
  const ZK = '<p class="zk">Ein Zyklus wird erst <b>definiert</b> und dann an einer Position <b>aufgerufen</b> (G79, G76, G77, G78). Gemeinsame Adressen: <code>ZI</code> Tiefe ab Materialoberfläche (negativ) oder <code>ZA</code> Tiefe absolut, <code>V</code> Sicherheitsabstand über der Oberfläche, <code>W</code> Rückzugsebene absolut, <code>E</code> Eintauchvorschub.</p>';
  add('Bearbeitungszyklen', {
    id: 'g72', k: 'G72', t: 'G72 – Rechtecktasche',
    d: `<p><code>G72</code> fräst eine <b>Rechtecktasche</b> mit Länge <code>LP</code> (X), Breite <code>BP</code> (Y) und Eckenradius <code>RN</code>. Die Tiefe wird in Schritten <code>D</code> zugestellt.</p>
<p>Mit <code>H1</code> wird geschruppt, mit <code>H4</code> geschlichtet, mit <code>H14</code> beides. <code>AK</code>/<code>AL</code> sind Aufmaße für Rand und Boden. Der Setzpunkt <code>EP</code> legt fest, welcher Punkt der Tasche beim Aufruf angefahren wird: EP0 Mitte (Standard), EP1 rechts oben, EP2 links oben, EP3 links unten, EP4 rechts unten.</p>${ZK}`,
    p: [['LP BP', 'Länge / Breite'], ['RN', 'Eckenradius'], ['ZI ZA', 'Tiefe ab Oberfläche / absolut'], ['D', 'Zustellung je Schnitt'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['AK AL', 'Aufmaß Rand / Boden'], ['H', '1 Schruppen, 4 Schlichten, 14 beides'], ['EP', 'Setzpunkt: 0 Mitte (Standard), 1 rechts oben, 2 links oben, 3 links unten, 4 rechts unten'], ['E', 'Eintauchvorschub'], ['LZ BZ', 'Länge / Breite des zentrischen Zapfens'], ['RZ', 'Verrundungsradius des Zapfens'], ['HA HI', 'Zapfenhöhe absolut / ab Taschenboden (≤ Materialoberfläche)'], ['QM', 'Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen'], ['BA WA', 'Stufenbreite / Stufentiefe (mit QM2)'], ['CB', 'Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)'], ['CM', 'Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50) – bei flachen Taschen klein wählen, sonst fräst die Spitze in den Boden'], ['RM', 'Mindestradius der Schruppbahnen in % des Fräserdurchmessers']],
    ex: T1 + `G72 ZI-6 LP60 BP40 RN8 D3 V2 W10 H1 (TASCHE DEFINIEREN)
G79 X50 Y40 Z0 (AUFRUF IN DER MITTE)
G0 Z50
M30`,
    task: {
      q: 'Definiere eine Rechtecktasche 50 × 30 mm mit Eckenradius 6 mm, Tiefe 6 mm ab Oberfläche, Zustellung 3 mm, Sicherheitsabstand 2 mm, nur Schruppen. Der Aufruf folgt danach.',
      ctx: T1, post: 'G79 X50 Y40 Z0\n' + END, sol: 'G72 ZI-6 LP50 BP30 RN6 D3 V2 H1',
      need: [['\\bG72\\b', 'Rechtecktasche: G72.']],
      hint: 'G72 ZI… LP… BP… RN… D… V… H1'
    }
  });

  add('Bearbeitungszyklen', {
    id: 'g73', k: 'G73', t: 'G73 – Kreistasche',
    d: `<p><code>G73</code> fräst eine <b>Kreistasche</b> mit dem Radius <code>R</code>. Aufgerufen wird sie am <b>Mittelpunkt</b>.</p>
<p>Mit <code>RZ</code> bleibt in der Mitte ein Zapfen stehen (Ringnut). Die übrigen Adressen sind wie bei G72.</p>${ZK}`,
    p: [['R', 'Taschenradius'], ['RZ', 'Zapfenradius (optional)'], ['ZI ZA', 'Tiefe ab Oberfläche / absolut'], ['D', 'Zustellung je Schnitt'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['AK AL', 'Aufmaß Rand / Boden'], ['H', '1 Schruppen, 4 Schlichten, 14 beides'], ['E', 'Eintauchvorschub'], ['HA HI', 'Zapfenhöhe absolut / ab Taschenboden (mit RZ)'], ['QM', 'Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen'], ['BA WA', 'Stufenbreite / Stufentiefe (mit QM2)'], ['CB', 'Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)'], ['CM', 'Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50) – bei flachen Taschen klein wählen, sonst fräst die Spitze in den Boden'], ['RM', 'Mindestradius der Schruppbahnen in % des Fräserdurchmessers']],
    ex: T1 + `G73 ZI-5 R20 D2.5 V2 W10 H1
G79 X50 Y40 Z0
G0 Z50
M30`,
    task: {
      q: 'Definiere eine Kreistasche mit Radius 15 mm, Tiefe 5 mm ab Oberfläche, Zustellung 2,5 mm, Sicherheitsabstand 2 mm, Schruppen.',
      ctx: T1, post: 'G79 X50 Y40 Z0\n' + END, sol: 'G73 ZI-5 R15 D2.5 V2 H1',
      need: [['\\bG73\\b', 'Kreistasche: G73.']],
      hint: 'G73 ZI… R… D… V… H1'
    }
  });

  add('Bearbeitungszyklen', {
    id: 'g74', k: 'G74', t: 'G74 – Nut',
    d: `<p><code>G74</code> fräst eine <b>gerade Nut mit runden Enden</b>: Länge <code>LP</code> (über alles, in X), Breite <code>BP</code>.</p>
<p>Setzpunkt <code>EP</code>: EP3 linker Bogenmittelpunkt (Standard), EP0 Mitte der Nut, EP1 rechter Bogenmittelpunkt. Mit <code>AR</code> beim Aufruf G79 lässt sich die Nut drehen.</p>${ZK}`,
    p: [['LP BP', 'Länge / Breite'], ['ZI ZA', 'Tiefe ab Oberfläche / absolut'], ['D', 'Zustellung je Schnitt'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['EP', 'Setzpunkt: 3 linker Bogenmittelpunkt (Standard), 0 Mitte, 1 rechter Bogenmittelpunkt'], ['H', '1 Schruppen, 4 Schlichten, 14 beides'], ['AK AL', 'Aufmaß Rand / Boden'], ['E', 'Eintauchvorschub'], ['QM', 'Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen'], ['BA WA', 'Stufenbreite / Stufentiefe (mit QM2)'], ['CB', 'Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)'], ['CM', 'Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50) – bei flachen Taschen klein wählen, sonst fräst die Spitze in den Boden'], ['RM', 'Mindestradius der Schruppbahnen in % des Fräserdurchmessers']],
    ex: T1 + `G74 ZI-4 LP60 BP12 D2 V2 W10 EP0 H1
G79 X50 Y40 Z0
G79 X50 Y15 Z0 AR10 (GEDREHT)
G0 Z50
M30`,
    task: {
      q: 'Definiere eine Nut 60 × 12 mm, Tiefe 4 mm, Zustellung 2 mm, Sicherheitsabstand 2 mm. Setzpunkt soll die Nutmitte sein.',
      ctx: T1, post: 'G79 X50 Y40 Z0\n' + END, sol: 'G74 ZI-4 LP60 BP12 D2 V2 EP0',
      need: [['\\bG74\\b', 'Nut: G74.'], ['\\bEP0', 'Setzpunkt Mitte: EP0.']],
      hint: 'G74 ZI… LP… BP… D… V… EP0'
    }
  });

  add('Bearbeitungszyklen', {
    id: 'g75', k: 'G75', t: 'G75 – Kreisbogennut',
    d: `<p><code>G75</code> fräst eine <b>Nut auf einem Kreisbogen</b>. Aufgerufen wird am <b>Kreismittelpunkt</b> (<code>EP0</code>, Standard). Mit <code>EP1</code> liegt der Aufrufpunkt in der Mitte des Nutanfangs, mit <code>EP3</code> in der Mitte des Nutendes.</p>
<p><code>RP</code> ist der Radius der Nutmitte, <code>BP</code> die Nutbreite, <code>AN</code> der Startwinkel, <code>AO</code> der Öffnungswinkel (oder <code>AP</code> der Endwinkel).</p>${ZK}`,
    p: [['BP', 'Nutbreite'], ['RP', 'Radius der Nutmitte'], ['AN', 'Startwinkel'], ['AO AP', 'Öffnungswinkel / Endwinkel'], ['ZI ZA', 'Tiefe ab Oberfläche / absolut'], ['D', 'Zustellung je Schnitt'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['EP', 'Setzpunkt: EP0 Kreismitte (Standard) · EP1 Nutanfang · EP3 Nutende'], ['W', 'Rückzugsebene absolut'], ['AK AL', 'Aufmaß Rand / Boden'], ['H', '1 Schruppen, 4 Schlichten, 14 beides'], ['E', 'Eintauchvorschub'], ['QM', 'Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen'], ['BA WA', 'Stufenbreite / Stufentiefe (mit QM2)'], ['CB', 'Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)'], ['CM', 'Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50) – bei flachen Taschen klein wählen, sonst fräst die Spitze in den Boden'], ['RM', 'Mindestradius der Schruppbahnen in % des Fräserdurchmessers']],
    ex: T1 + `G75 ZI-3 BP10 RP30 AN30 AO120 D3 V2 W10
G79 X50 Y20 Z0
G0 Z50
M30`,
    task: {
      q: 'Definiere eine Kreisbogennut: Breite 10 mm, Radius der Nutmitte 30 mm, Start bei 0°, Öffnungswinkel 90°, Tiefe 3 mm, Zustellung 3 mm, Sicherheitsabstand 2 mm.',
      ctx: T1, post: 'G79 X30 Y20 Z0\n' + END, sol: 'G75 ZI-3 BP10 RP30 AN0 AO90 D3 V2',
      need: [['\\bG75\\b', 'Kreisbogennut: G75.']],
      hint: 'G75 ZI… BP… RP… AN… AO… D… V…'
    }
  });

  const KT = K + 'G59 XA10 YA40 (NULLPUNKT W2 IN DIE TASCHENMITTE LINKS)\nG34 ZA-10 AK0.5 AL0.1 (TIEFE, AUFMASSE)\nG35 T1 D6 S2380 F760 E100 M13 (SCHRUPPEN)\nG37 T1 D6 S2380 F470 E100 H4 M13 (SCHLICHTEN)\n';
  const KC = 'G38 H1 (TASCHE)\nG0 X38 Y25 (P1 STARTPUNKT)\nG3 X16.333 Y12.472 R25 (P2)\nG3 X16.333 Y-12.472 I3.667 J-12.472 (P3)\nG3 X59.667 Y-12.472 R25 (P4)\nG3 X59.667 Y12.472 I-3.667 J12.472 (P5)\nG3 X38 Y25 R25 (P1)\nG80\n';
  add('Bearbeitungszyklen', {
    id: 'g34', k: 'G34 G35 G37', t: 'G34 / G35 / G37 – Konturtasche eröffnen und Technologie',
    d: `<p>Mit dem <b>Konturtaschenzyklus</b> werden Taschen mit beliebiger Kontur ausgeräumt – auch mit Inseln, die stehen bleiben. Er besteht aus mehreren Sätzen in fester Reihenfolge:</p>
<p><code>G34</code> eröffnet den Zyklus mit der <b>Tiefe</b> (<code>ZA</code> absolut oder <code>ZI</code> ab Oberfläche) und den Aufmaßen <code>AK</code> (Rand) und <code>AL</code> (Boden). Mit <code>T</code> und <code>D</code> im G34-Satz wird an den Eintauchpunkten <b>vorgebohrt</b>. Dazu gehören optional <code>DM</code> (kleinste Zustellung), <code>DR</code> (Reduzierwert), <code>VB</code> (Sicherheitsabstand zum Bohrgrund) und die Verweilzeit <code>U</code> mit der Einheit <code>O</code>.</p>
<p><code>G35</code> legt das <b>Schruppen</b> fest: Werkzeug <code>T</code>, größte Zustelltiefe <code>D</code> ab Materialoberfläche, Drehzahl <code>S</code>, Vorschub <code>F</code> und Eintauchvorschub <code>E</code> (ohne E gilt E&nbsp;=&nbsp;F). <code>RM</code> ist der kleinste Radius der Schruppbahnen in Prozent des Fräserdurchmessers.</p>
<p><code>G37</code> legt das <b>Schlichten</b> fest: <code>H4</code> fräst das Aufmaß ab, erst den Rand, dann den Boden. Mit <code>QM</code> wird die Bearbeitungsart gewählt: <code>QM1</code> Schlichten, <code>QM-1</code> Fasen der Oberkanten mit einem Fasenfräser (Breite <code>CB</code>), <code>QM2</code> eine <b>Stufe</b> am Rand (Breite <code>BA</code>, Tiefe <code>WA</code>) – die Maße wie bei G72. <code>EC</code> ist die Anzahl der Leerschnitte.</p>
<p>Danach kommen die Konturen (G38 … G80) und der Aufruf G39. Die Werkzeuge wechselt der Zyklus selbst ein. Trochoidales HSC-Fräsen und Restschruppen (G36) sind im Simulator nicht umgesetzt.</p>`,
    p: [['ZI ZA', 'Tiefe der Tasche (G34)'], ['AK AL', 'Aufmaß Rand / Boden (G34)'], ['T D', 'Werkzeug / größte Zustelltiefe (G35, G37) – in G34: Vorbohren'], ['DM DR VB', 'Vorbohren: kleinste Zustellung, Reduzierwert, Abstand zum Bohrgrund'], ['U O', 'Vorbohren: Verweilzeit und ihre Einheit'], ['S F', 'Drehzahl, Vorschub'], ['E', 'Eintauchvorschub (Standard E = F)'], ['RM', 'kleinster Radius der Fräsbahnen in % von Ø'], ['H', 'G37: H4 erst Rand, dann Boden'], ['QM', 'G37: QM1 Schlichten · QM-1 Fasen · QM2 Stufe'], ['CB', 'QM-1: Fasenbreite'], ['BA WA', 'QM2: Stufenbreite / Stufentiefe'], ['EC', 'G37: Anzahl der Leerschnitte']],
    m: 'Reihenfolge: G34 → G35 (→ G36) → G37 → G38 … G80 → G39.',
    exs: [
      { t: 'Tabellenbuch', note: 'Bearbeitungsbeispiel aus dem Tabellenbuch, ohne die gedrehte Ebene (G15).', code: KT + KC + `G39 ZA0 V2 (AUFRUF)
G0 Z50
M30` },
      { t: 'Vorbohren und Stufe', note: 'Vorbohren mit T2 an der Eintauchstelle, dann eine Stufe am Rand mit QM2.', code: K + `G59 XA10 YA40
G34 ZA-10 AK0.5 AL0.1 T2 D4 VB1 (VORBOHREN MIT T2)
G35 T1 D5 S2380 F760 E100 M13
G37 T1 D10 S2380 F470 E100 H4 M13 QM2 BA2 WA2
` + KC + `G39 ZA0 V2
G0 Z50
M30` }
    ],
    task: {
      q: 'Eröffne den Konturtaschenzyklus: Tiefe absolut −10 mm, Aufmaß am Rand 0,5 mm und am Boden 0,1 mm.',
      ctx: K + 'G59 XA10 YA40\n', post: 'G35 T1 D6 S2380 F760 E100 M13\n' + KC + 'G39 ZA0 V2\n' + END, sol: 'G34 ZA-10 AK0.5 AL0.1',
      need: [['\\bG34\\b', 'Der Konturtaschenzyklus wird mit G34 eröffnet.']],
      hint: 'G34 ZA… AK… AL…'
    }
  });

  add('Bearbeitungszyklen', {
    id: 'g38', k: 'G38 G80', t: 'G38 / G80 – Kontur der Tasche beschreiben',
    d: `<p><code>G38</code> beschreibt eine Kontur des Konturtaschenzyklus. <code>H1</code> ist eine <b>Tasche</b>, <code>H2</code> eine <b>Insel</b> (bleibt stehen), <code>H3</code> eine Tasche in einer Insel.</p>
<p>Nach G38 folgt der <b>Startpunkt</b> mit <code>G0</code>, dann die Konturelemente mit <code>G1</code>, <code>G2</code>, <code>G3</code> zurück zum Startpunkt, abgeschlossen mit <code>G80</code>. Zwischen zwei Elementen sind Rundungen und Fasen mit <code>RN</code> möglich. Die Sätze werden dabei nicht abgefahren, sondern nur gespeichert.</p>
<p>Es dürfen mehrere Taschen und Inseln programmiert werden – jede mit eigenem G38 … G80. Ein Kreis wird aus zwei Halbkreisen zusammengesetzt.</p>`,
    p: [['H', 'H1 Tasche · H2 Insel · H3 Tasche in einer Insel'], ['G0', 'Startpunkt der Kontur'], ['G1 G2 G3', 'Konturelemente bis zurück zum Start'], ['RN', 'Rundung / Fase zwischen zwei Elementen'], ['G80', 'Ende der Konturbeschreibung']],
    m: 'Startpunkt mit G0, Kontur geschlossen bis zum Startpunkt, dann G80.',
    ex: KT + KC + `G38 H2 (RUNDE INSEL R8 IN DER MITTE)
G0 X46 Y0
G3 X30 Y0 R8
G3 X46 Y0 R8
G80
G39 ZA0 V2
G0 Z50
M30`,
    task: {
      q: 'Ergänze in der Mitte der Tasche (X38 Y0) eine runde Insel mit Radius 8 mm. Beginne rechts bei X46 Y0 und beschreibe den Kreis mit zwei Halbkreisen.',
      ctx: KT + KC, post: 'G39 ZA0 V2\n' + END, sol: 'G38 H2\nG0 X46 Y0\nG3 X30 Y0 R8\nG3 X46 Y0 R8\nG80',
      need: [['\\bG38\\b', 'Konturen werden mit G38 beschrieben.'], ['\\bH2\\b', 'Eine Insel ist H2.'], ['\\bG80\\b', 'Die Konturbeschreibung endet mit G80.']],
      hint: 'G38 H2 · G0 X46 Y0 · G3 X30 Y0 R8 · G3 X46 Y0 R8 · G80'
    }
  });

  add('Bearbeitungszyklen', {
    id: 'g39', k: 'G39', t: 'G39 – Konturtasche aufrufen',
    d: `<p><code>G39</code> führt den Konturtaschenzyklus aus. Mit <code>ZA</code> (absolut) bzw. <code>ZI</code> wird die <b>Materialoberfläche</b> angegeben, <code>V</code> ist der Abstand der Sicherheitsebene von der Materialoberfläche.</p>
<p>Bearbeitet wird, was vorher festgelegt wurde: mit G35 wird geschruppt, mit G37 geschlichtet. Die Tasche wird <b>konturparallel</b> ausgeräumt.</p>`,
    p: [['ZA ZI', 'Materialoberfläche'], ['V', 'Sicherheitsabstand über der Materialoberfläche']],
    ex: KT + KC + `G39 ZA0 V2 (AUFRUF WIE IM TABELLENBUCH)
G0 Z50
M30`,
    task: {
      q: 'Rufe die Konturtasche auf: Materialoberfläche ZA0, Sicherheitsabstand 3 mm.',
      ctx: KT + KC, post: END, sol: 'G39 ZA0 V3',
      need: [['\\bG39\\b', 'Aufruf der Konturtasche: G39.']],
      hint: 'G39 ZA… V…'
    }
  });

  const T2 = K + 'T2 M6 (SPIRALBOHRER D8)\nS2000 F150 M3\n';
  add('Bearbeitungszyklen', {
    id: 'g81', k: 'G81', t: 'G81 – Bohren',
    d: `<p><code>G81</code> ist der einfache <b>Bohrzyklus</b>: Eilgang auf Sicherheitsabstand, mit Vorschub auf Tiefe, im Eilgang zurück.</p>${ZK}<p>Die Bohrtiefe <code>ZI</code> gilt bis zur <b>Bohrerspitze</b>.</p>`,
    p: [['ZI ZA', 'Bohrtiefe ab Oberfläche / absolut'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['F', 'Vorschub']],
    ex: T2 + `G81 ZI-15 V2 W10
G79 X20 Y20 Z0
G79 X80 Y20 Z0
G79 X50 Y60 Z0
G0 Z50
M30`,
    task: {
      q: 'Definiere den Bohrzyklus: Tiefe 25 mm ab Oberfläche (durch), Sicherheitsabstand 2 mm, Rückzugsebene Z10.',
      ctx: T2, post: 'G79 X30 Y40 Z0\nG79 X70 Y40 Z0\n' + END, sol: 'G81 ZI-25 V2 W10',
      need: [['\\bG81\\b', 'Bohren: G81.']],
      hint: 'G81 ZI… V… W…'
    }
  });

  add('Bearbeitungszyklen', {
    id: 'g82', k: 'G82', t: 'G82 – Tiefbohren mit Spanbruch',
    d: `<p><code>G82</code> bohrt in <b>Zustellungen D</b>. Nach jeder Zustellung fährt der Bohrer nur ein kleines Stück zurück, damit der <b>Span bricht</b>. Voreinstellung: Rückzug um 1 mm (<code>VB</code>) mit einer Verweildauer von 1 Umdrehung.</p>
<p>Optional: <code>DA</code> ist die erste Anbohrtiefe, gebohrt mit dem Anbohrvorschub <code>E</code>.</p>${ZK}`,
    p: [['ZA ZI', 'Bohrtiefe absolut / ab Oberfläche (negativ)'], ['D', 'Zustelltiefe'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['E', 'Anbohrvorschub'], ['W', 'Rückzugsebene absolut'], ['VB', 'Rückzug nach jeder Zustellung (Voreinstellung 1 mm)'], ['DA', 'Anbohrtiefe inkremental'], ['DR DM', 'Reduzierwert / Mindestzustellung'], ['U', 'Verweilzeit am Bohrgrund']],
    ex: T2 + `G82 ZI-18 D5 V2 W10
G79 X30 Y40 Z0
G79 X70 Y40 Z0
G0 Z50
M30`,
    task: {
      q: 'Definiere Tiefbohren mit Spanbruch: Tiefe 18 mm, Zustellung 4 mm, Sicherheitsabstand 2 mm, Rückzugsebene Z10.',
      ctx: T2, post: 'G79 X50 Y40 Z0\n' + END, sol: 'G82 ZI-18 D4 V2 W10',
      need: [['\\bG82\\b', 'Spanbruch: G82.']],
      hint: 'G82 ZI… D… V… W…'
    }
  });

  add('Bearbeitungszyklen', {
    id: 'g83', k: 'G83', t: 'G83 – Tiefbohren mit Entspanen',
    d: `<p><code>G83</code> bohrt ebenfalls in Zustellungen <code>D</code>, fährt aber nach jeder Zustellung <b>ganz heraus</b> auf den Sicherheitsabstand V (Voreinstellung). So werden die Späne aus tiefen Bohrungen entfernt. Danach fährt der Bohrer im Eilgang wieder bis <code>VB</code> über den Bohrgrund und bohrt weiter.</p>${ZK}`,
    p: [['ZA ZI', 'Bohrtiefe absolut / ab Oberfläche (negativ)'], ['D', 'Zustelltiefe'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['E', 'Anbohrvorschub'], ['W', 'Rückzugsebene absolut'], ['VB', 'Sicherheitsabstand zum Bohrgrund'], ['DA', 'Anbohrtiefe inkremental'], ['DR DM', 'Reduzierwert / Mindestzustellung']],
    ex: T2 + `G83 ZI-18 D6 V2 W10
G79 X50 Y40 Z0
G0 Z50
M30`,
    task: {
      q: 'Definiere Tiefbohren mit Entspanen: Tiefe 18 mm, Zustellung 6 mm, Sicherheitsabstand 2 mm, Rückzugsebene Z10.',
      ctx: T2, post: 'G79 X50 Y40 Z0\n' + END, sol: 'G83 ZI-18 D6 V2 W10',
      need: [['\\bG83\\b', 'Entspanen: G83.']],
      hint: 'Wie G82, nur mit G83.'
    }
  });

  const T8 = K + 'T8 M6 (GEWINDEBOHRER M8)\nS400 M3\n';
  add('Bearbeitungszyklen', {
    id: 'g84', k: 'G84', t: 'G84 – Gewindebohren',
    d: `<p><code>G84</code> schneidet ein Gewinde mit dem Gewindebohrer. Unter <code>F</code> steht hier die <b>Gewindesteigung in mm/U</b> (M8: 1,25), im Zyklussatz die Drehrichtung: <code>M3</code> Rechtsgewinde, <code>M4</code> Linksgewinde.</p>
<p>Am Grund kehrt die Spindel um und der Gewindebohrer fährt heraus. Das Kernloch (bei M8: Ø 6,8) muss vorher gebohrt sein.</p>${ZK}`,
    p: [['ZI ZA', 'Gewindetiefe'], ['F', 'Steigung in mm/U'], ['M3 M4', 'Rechts- / Linksgewinde'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut']],
    ex: T8 + `G84 ZI-15 F1.25 M3 V5 W10
G79 X50 Y40 Z0
G0 Z50
M30`,
    task: {
      q: 'Definiere das Gewindebohren M8 (Steigung 1,25 mm) als Rechtsgewinde: Tiefe 15 mm, Sicherheitsabstand 5 mm, Rückzugsebene Z10.',
      ctx: T8, post: 'G79 X50 Y40 Z0\n' + END, sol: 'G84 ZI-15 F1.25 M3 V5 W10',
      need: [['\\bG84\\b', 'Gewindebohren: G84.'], ['\\bM3\\b', 'Rechtsgewinde: M3 im Zyklussatz.']],
      hint: 'G84 ZI… F… M3 V… W…'
    }
  });

  add('Bearbeitungszyklen', {
    id: 'g8586', k: 'G85 G86', t: 'G85 / G86 – Reiben und Ausdrehen',
    d: `<p><code>G85</code> <b>Reiben</b>: Die Reibahle fährt mit Vorschub auf Tiefe und mit dem <b>Rückzugsvorschub E</b> wieder heraus – nicht im Eilgang, damit die Bohrungswand nicht beschädigt wird.</p>
<p><code>G86</code> <b>Ausdrehen</b>: mit einem Ausdrehwerkzeug auf Tiefe; die Spindel hält am Grund an, bevor herausgefahren wird.</p>${ZK}`,
    p: [['ZI ZA', 'Tiefe'], ['E', 'Rückzugsvorschub (G85)'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut']],
    ex: T2 + `G85 ZI-15 E300 V2 W10 (REIBEN)
G79 X30 Y40 Z0
G86 ZI-15 V2 W10 (AUSDREHEN)
G79 X70 Y40 Z0
G0 Z50
M30`,
    task: {
      q: 'Definiere das Reiben: Tiefe 15 mm, Rückzugsvorschub 300 mm/min, Sicherheitsabstand 2 mm, Rückzugsebene Z10.',
      ctx: T2, post: 'G79 X50 Y40 Z0\n' + END, sol: 'G85 ZI-15 E300 V2 W10',
      need: [['\\bG85\\b', 'Reiben: G85.']],
      hint: 'G85 ZI… E… V… W…'
    }
  });

  add('Bearbeitungszyklen', {
    id: 'g87', k: 'G87', t: 'G87 – Bohrfräsen',
    d: `<p><code>G87</code> erzeugt eine Bohrung mit einem <b>Fräser</b>: Er fährt auf einer <b>Schraubenlinie</b> in die Tiefe und am Grund einen Vollkreis. So lassen sich beliebige Durchmesser mit einem Werkzeug herstellen.</p>
<p><code>R</code> ist der Bohrungsradius, <code>D</code> die Zustellung je Umlauf, <code>BG2</code>/<code>BG3</code> die Richtung (im / gegen den Uhrzeigersinn).</p>${ZK}`,
    p: [['R', 'Radius der Bohrung'], ['ZI ZA', 'Bohrungstiefe ab Oberfläche / absolut'], ['D', 'Zustellung pro Schraubenlinie (Helix-Steigung)'], ['BG', 'BG2 im Uhrzeigersinn, BG3 gegen den Uhrzeigersinn (ohne: BG3)'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut']],
    ex: T1 + `G87 ZI-10 R10 D2 V2 W10 BG3
G79 X50 Y40 Z0
G0 Z50
M30`,
    task: {
      q: 'Definiere Bohrfräsen für eine Bohrung Ø 16 mm, Tiefe 10 mm, Zustellung 2 mm je Umlauf, Sicherheitsabstand 2 mm, gegen den Uhrzeigersinn.',
      ctx: T1, post: 'G79 X50 Y40 Z0\n' + END, sol: 'G87 ZI-10 R8 D2 V2 BG3',
      need: [['\\bG87\\b', 'Bohrfräsen: G87.']],
      hint: 'R ist der Radius: 16 / 2.'
    }
  });

  const T10 = K + 'T10 M6 (GEWINDEFRAESER P1,5)\nS3000 F300 M3\n';
  add('Bearbeitungszyklen', {
    id: 'g88', k: 'G88', t: 'G88 – Innengewindefräsen',
    d: `<p><code>G88</code> fräst ein <b>Innengewinde</b> mit dem Gewindefräser auf einer Schraubenlinie. <code>DN</code> ist der Nenndurchmesser, <code>D</code> die Steigung: <code>D+</code> von oben nach unten, <code>D−</code> von unten nach oben. <code>Q</code> ist die Anzahl der Gewinderillen am Fräser.</p>
<p>Rechtsgewinde: <code>BG2</code> mit D+ oder <code>BG3</code> mit D−. Das Kernloch muss vorher gebohrt sein.</p>${ZK}`,
    p: [['DN', 'Nenndurchmesser des Gewindes'], ['D', 'Steigung: D+ von oben nach unten, D− von unten nach oben'], ['Q', 'Anzahl der Gewinderillen am Fräser'], ['BG', 'BG2 im Uhrzeigersinn, BG3 gegen den Uhrzeigersinn'], ['ZI ZA', 'Gewindetiefe'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut']],
    ex: T10 + `G88 ZI-12 DN16 D1.5 Q1 V2 W10 BG2 (M16, RECHTSGEWINDE VON OBEN)
G79 X50 Y40 Z0
G0 Z50
M30`,
    task: {
      q: 'Definiere ein Innengewinde M20 × 1,5 als Rechtsgewinde, von unten nach oben gefräst (BG3): Tiefe 12 mm, Fräser mit einer Rille, Sicherheitsabstand 2 mm.',
      ctx: T10, post: 'G79 X50 Y40 Z0\n' + END, sol: 'G88 ZI-12 DN20 D-1.5 Q1 V2 BG3',
      need: [['\\bG88\\b', 'Innengewindefräsen: G88.'], ['\\bBG3\\b', 'Die Richtung ist BG3.']],
      hint: 'Von unten nach oben → D negativ.'
    }
  });

  add('Bearbeitungszyklen', {
    id: 'g80', k: 'G80', t: 'G80 – Zyklusdefinition löschen',
    d: `<p>Eine Zyklusdefinition bleibt gespeichert, bis sie durch eine neue ersetzt oder mit <code>G80</code> gelöscht wird. Nach G80 führt ein Aufruf wie G79 zu einer Fehlermeldung – so wird verhindert, dass versehentlich ein alter Zyklus ausgeführt wird.</p>`,
    p: [['G80', 'Zyklusdefinition löschen']],
    ex: T2 + `G81 ZI-10 V2 W10
G79 X30 Y40 Z0
G79 X70 Y40 Z0
G80 (ZYKLUS LOESCHEN)
G0 Z50
M30`,
    task: {
      q: 'Alle Bohrungen sind gebohrt. Lösche die Zyklusdefinition.',
      ctx: T2 + 'G81 ZI-10 V2 W10\nG79 X30 Y40 Z0\nG79 X70 Y40 Z0', post: END, sol: 'G80',
      need: [['\\bG80\\b', 'Zyklus löschen: G80.']],
      hint: 'Ein Befehl ohne Adressen.'
    }
  });

  /* ---------------- Zyklusaufrufe ---------------- */
  const DEF = T2 + 'G81 ZI-10 V2 W10\n';
  add('Zyklusaufrufe', {
    id: 'g79', k: 'G79', t: 'G79 – Zyklusaufruf an einem Punkt',
    d: `<p><code>G79</code> ruft den zuletzt definierten Zyklus an <b>einem Punkt</b> auf. <code>X Y</code> ist der Bezugspunkt der Geometrie (z. B. Bohrungs- oder Taschenmitte), <code>Z</code> die <b>Materialoberfläche</b> an dieser Stelle.</p>
<p>Mit <code>AR</code> wird die Geometrie (z. B. eine Tasche) um diesen Winkel gedreht.</p>`,
    p: [['X Y', 'Bezugspunkt der Geometrie'], ['Z', 'Materialoberfläche (ohne: aktuelle Position)'], ['AR', 'Drehung der Zyklusgeometrie']],
    ex: DEF + `G79 X20 Y20 Z0
G79 X80 Y60 Z0
G0 Z50
M30`,
    task: {
      q: 'Rufe den definierten Bohrzyklus am Punkt X30 Y40 auf. Die Materialoberfläche liegt bei Z0.',
      ctx: DEF, post: END, sol: 'G79 X30 Y40 Z0',
      need: [['\\bG79\\b', 'Aufruf an einem Punkt: G79.']],
      hint: 'G79 X… Y… Z…'
    }
  });

  add('Zyklusaufrufe', {
    id: 'g78', k: 'G78', t: 'G78 – Zyklusaufruf an einem Polarpunkt',
    d: `<p><code>G78</code> ruft den Zyklus an einem <b>polar bemaßten Punkt</b> auf: Pol <code>IA JA</code> (oder inkremental <code>I J</code>), Abstand <code>RP</code>, Winkel <code>AP</code>, dazu <code>Z</code> für die Oberfläche.</p>`,
    p: [['IA JA', 'Pol (I J inkremental)'], ['RP', 'Abstand zum Pol'], ['AP', 'Winkel'], ['Z', 'Materialoberfläche (ohne: aktuelle Position)'], ['AR', 'Drehung der Geometrie']],
    ex: DEF + `G78 IA50 JA40 RP25 AP30 Z0
G78 IA50 JA40 RP25 AP150 Z0
G78 IA50 JA40 RP25 AP270 Z0
G0 Z50
M30`,
    task: {
      q: 'Rufe den Bohrzyklus polar auf: Pol X50 Y40, Abstand 25 mm, Winkel 45°, Oberfläche Z0.',
      ctx: DEF, post: END, sol: 'G78 IA50 JA40 RP25 AP45 Z0',
      need: [['\\bG78\\b', 'Aufruf an einem Polarpunkt: G78.']],
      hint: 'G78 IA… JA… RP… AP… Z…'
    }
  });

  add('Zyklusaufrufe', {
    id: 'g76', k: 'G76', t: 'G76 – Zyklusaufruf auf einer Geraden',
    d: `<p><code>G76</code> ruft den Zyklus mehrfach auf einer <b>Geraden</b> auf: <code>X Y</code> ist der erste Punkt, <code>AS</code> die Richtung, <code>D</code> der Abstand der Punkte und <code>O</code> ihre Anzahl, <code>Z</code> die Oberfläche.</p>
<p>Mit <code>Q1</code> entsteht ein Rahmen, mit <code>Q2</code> ein Gitter; die zweite Richtung wird dann mit <code>AI DI OI</code> angegeben.</p>`,
    p: [['X Y', 'erster Punkt'], ['Z', 'Materialoberfläche'], ['AS', 'Winkel der Geraden zur X-Achse'], ['D', 'Abstand der Aufrufpunkte'], ['O', 'Anzahl der Aufrufpunkte'], ['Q1 Q2', 'Rahmen / Gitter mit AI DI OI'], ['AR', 'Drehwinkel des Objekts']],
    ex: DEF + `G76 X20 Y20 Z0 AS0 D20 O4 (VIER BOHRUNGEN IN X)
G76 X20 Y50 Z0 AS0 D20 O4 Q2 AI90 DI15 OI2 (GITTER 4 X 2)
G0 Z50
M30`,
    task: {
      q: 'Bohre 5 Bohrungen auf einer Linie in X-Richtung: erste Bohrung bei X10 Y40, Abstand 20 mm, Oberfläche Z0.',
      ctx: DEF, post: END, sol: 'G76 X10 Y40 Z0 AS0 D20 O5',
      need: [['\\bG76\\b', 'Aufruf auf einer Geraden: G76.']],
      hint: 'G76 X… Y… Z… AS0 D… O…'
    }
  });

  add('Zyklusaufrufe', {
    id: 'g77', k: 'G77', t: 'G77 – Zyklusaufruf auf einem Lochkreis',
    d: `<p><code>G77</code> ruft den Zyklus auf einem <b>Lochkreis</b> auf: Mittelpunkt <code>IA JA</code>, Radius <code>R</code>, Startwinkel <code>AN</code>, Teilungswinkel <code>AI</code> (oder Endwinkel <code>AP</code>), Anzahl <code>O</code>, Oberfläche <code>Z</code>.</p>
<p>Mit <code>Q1</code> wird die Zyklusgeometrie mitgedreht, <code>RI OI</code> erzeugen konzentrische Kreise.</p>
<p><code>H</code> legt die Rückfahrt fest: <code>H1</code> (Standard) zwischen den Positionen auf die Sicherheitsebene, <code>H2</code> auf die Rückzugsebene, <code>H3</code> wie H1, aber auf dem <b>Teilkreis</b> zur nächsten Position – z. B. um einen Zapfen herum. Der Vorschub dafür ist <code>FP</code>, sonst F.</p>`,
    p: [['IA JA', 'Lochkreismittelpunkt'], ['R', 'Lochkreisradius'], ['AN', 'Startwinkel'], ['AI AP', 'Segmentwinkel / Endwinkel'], ['O', 'Anzahl der Aufrufpunkte'], ['Z', 'Materialoberfläche'], ['H', 'H1 Sicherheitsebene · H2 Rückzugsebene · H3 auf dem Teilkreis'], ['FP', 'Positioniervorschub bei H3'], ['RI', 'Radiusinkrement konzentrischer Kreise'], ['OI', 'Anzahl konzentrischer Kreise'], ['Q1', 'Zyklusgeometrie an jedem Punkt mitdrehen']],
    ex: DEF + `G77 IA50 JA40 R25 AN0 AI60 O6 Z0
G0 Z50
M30`,
    task: {
      q: 'Bohre 8 Bohrungen auf einem Lochkreis mit Radius 30 mm um X50 Y40, beginnend bei 0°, gleichmäßig verteilt. Oberfläche Z0.',
      ctx: DEF, post: END, sol: 'G77 IA50 JA40 R30 AN0 AI45 O8 Z0',
      need: [['\\bG77\\b', 'Lochkreis: G77.']],
      hint: '360° / 8 = 45° Teilungswinkel.'
    }
  });

  /* ---------------- Technologie ---------------- */
  add('Technologie', {
    id: 'tm6', k: 'T M6', t: 'T und M6 – Werkzeugwechsel',
    d: `<p>Mit <code>T</code> wird das Werkzeug aus der <b>Werkzeugtabelle</b> gewählt, mit <code>M6</code> wird es <b>eingewechselt</b>. Die Spindel fährt dazu im Eilgang senkrecht nach oben auf die Höhe des Werkzeugwechselpunkts, X und Y bleiben stehen. Den ganzen Werkzeugwechselpunkt fährt nur <code>G14</code> an. Nach PAL 2020 steht der Werkzeugwechsel in einem eigenen Satz <code>T… M6</code>, die Schnittdaten folgen im nächsten Satz (z. B. <code>S2000 F150 M3</code>). <code>T</code> ohne M6 wählt das Werkzeug nur vor.</p>
<p><code>T0 M6</code> legt das Werkzeug ab. Mit <code>TC</code> wird gewählt, aus welchem <b>Korrekturspeicher</b> Länge und Radius des Werkzeugs genommen werden (Standard TC1). Mit <code>TR</code> und <code>TL</code> werden Radius und Länge des Werkzeugs <b>inkrementell verändert</b>: <code>T9 TR0.5 TL0.1 M6</code> lässt beim Schruppen 0,5 mm am Rand und 0,1 mm am Boden stehen. Die Werte gelten bis zum nächsten Werkzeugwechsel oder <code>TC</code>.</p>
<p>Werkzeuge in den Übungen: T1 Schaftfräser Ø10, T2 Bohrer Ø8, T3 Radiusfräser Ø6, T4 Fasenfräser, T5 Planfräser Ø40, T7 NC-Anbohrer, T8 Gewindebohrer M8, T10 Gewindefräser.</p>`,
    p: [['T', 'Werkzeugnummer aus der Werkzeugtabelle'], ['M6', 'Werkzeug einwechseln'], ['T0 M6', 'Werkzeug ablegen'], ['TC', 'Nummer des Korrekturspeichers'], ['TR TL', 'Radius / Länge inkrementell verändern (Aufmaß)']],
    ex: K + `T7 M6 (NC-ANBOHRER)
S2000 F150 M3
G0 X50 Y40 Z2
G1 Z-3
G0 Z50
T2 M6 (BOHRER D8)
S2000 F150 M3
G0 X50 Y40 Z2
G1 Z-15
G0 Z50
M30`,
    task: {
      q: 'Wechsle den Radiusfräser T3 ein.',
      ctx: K + 'T1 M6\nS3000 F300 M3\nG0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50', post: 'S4000 M3\nG0 X50 Y40 Z2\n' + END, sol: 'T3 M6', state: ['tool'],
      hint: 'T mit der Nummer und M6.'
    }
  });

  add('Technologie', {
    id: 'g9495', k: 'F G94 G95', t: 'F mit G94 / G95 – Vorschub',
    d: `<p><code>F</code> steht für den Vorschub. Bei <code>G94</code> (Standard) ist F der <b>Vorschub in mm/min</b>.</p>
<p>Bei <code>G95</code> ist F der <b>Vorschub in mm je Umdrehung</b>. Die Steuerung berechnet den Vorschub aus der Drehzahl: vf = f · n, z. B. F0.1 bei 2000 1/min = 200 mm/min. G95 ist beim Bohren üblich.</p>`,
    p: [['G94 F', 'Vorschub in mm/min (Standard)'], ['G95 F', 'Vorschub in mm je Umdrehung']],
    ex: K + `T2 M6
S2000 M3
G95 F0.1 (0,1 MM/U = 200 MM/MIN)
G0 X50 Y40 Z2
G1 Z-15
G0 Z50
G94
M30`,
    task: {
      q: 'Stelle für das Bohren einen Vorschub von 0,12 mm pro Umdrehung ein.',
      ctx: K + 'T2 M6\nS2000 M3', post: 'G0 X50 Y40 Z2\nG1 Z-15\n' + END, sol: 'G95 F0.12', state: ['feedMode', 'F'],
      hint: 'G95 und F.'
    }
  });

  add('Technologie', {
    id: 'g9697', k: 'S G97 G96 G92', t: 'S mit G97 / G96 / G92 – Drehzahl',
    d: `<p><code>S</code> steht für die Drehzahl. Bei <code>G97</code> (Standard) ist S die <b>Drehzahl in 1/min</b>.</p>
<p>Bei <code>G96</code> ist S die <b>Schnittgeschwindigkeit vc in m/min</b>. Die Steuerung berechnet die Drehzahl aus dem Werkzeugdurchmesser: n = vc · 1000 / (π · d). Mit <code>G92 S…</code> wird dafür eine <b>Höchstdrehzahl</b> festgelegt.</p>`,
    p: [['G97 S', 'Drehzahl in 1/min (Standard)'], ['G96 S', 'Schnittgeschwindigkeit vc in m/min'], ['G92 S', 'Höchstdrehzahl für G96']],
    ex: K + `T1 M6 (D10)
G92 S5000 (HOECHSTENS 5000 1/MIN)
G96 S120 M3 (VC 120 M/MIN = 3820 1/MIN)
F300
G0 X20 Y20 Z2
G1 Z-2
G1 X80
G0 Z50
M30`,
    task: {
      q: 'Begrenze die Drehzahl auf 4000 1/min und stelle dann eine konstante Schnittgeschwindigkeit von 200 m/min ein.',
      ctx: K + 'T1 M6', post: 'F300 M3\nG0 X20 Y20 Z2\nG1 Z-2\nG1 X80\n' + END, sol: 'G92 S4000\nG96 S200', state: ['spMode', 'n'],
      hint: 'Erst G92 S…, dann G96 S….'
    }
  });

  /* ---------------- Zusatzfunktionen ---------------- */
  add('Zusatzfunktionen', {
    id: 'm345', k: 'M3 M4 M5', t: 'M3 / M4 / M5 – Spindel',
    d: `<p><code>M3</code> schaltet die Spindel im <b>Uhrzeigersinn</b> (rechts) ein, <code>M4</code> <b>gegen den Uhrzeigersinn</b> (links), <code>M5</code> hält sie an. Die Drehzahl S steht meist im selben Satz.</p>
<p>Die üblichen rechtsschneidenden Fräser und Bohrer brauchen M3. Fräsen mit stehender Spindel meldet der Simulator als Kollision.</p>`,
    p: [['M3', 'Spindel rechts'], ['M4', 'Spindel links'], ['M5', 'Spindel aus'], ['S', 'Drehzahl']],
    ex: K + `T1 M6
S3000 F300 M3 (SPINDEL RECHTS)
G0 X20 Y20 Z2
G1 Z-2
G1 X80
G0 Z50
M5 (SPINDEL AUS)
M30`,
    task: {
      q: 'Schalte die Spindel rechtsdrehend mit 2500 1/min ein.',
      ctx: K + 'T1 M6\nF300', post: 'G0 X20 Y20 Z2\nG1 Z-2\nG1 X80\n' + END, sol: 'S2500 M3', state: ['spindle', 'n'],
      hint: 'S… und M3 in einem Satz.'
    }
  });

  add('Zusatzfunktionen', {
    id: 'm89', k: 'M8 M9 M13…', t: 'M8 / M9 / M13 / M14 / M15 – Kühlmittel',
    d: `<p><code>M8</code> schaltet das <b>Kühlmittel</b> ein, <code>M9</code> aus.</p>
<p>Kombiniert: <code>M13</code> = Spindel rechts <b>und</b> Kühlmittel an, <code>M14</code> = Spindel links und Kühlmittel an, <code>M15</code> = Spindel und Kühlmittel aus. Im Simulator ist der Kühlmittelstrahl in der 3D-Ansicht zu sehen.</p>`,
    p: [['M8', 'Kühlmittel an'], ['M9', 'Kühlmittel aus'], ['M13', 'Spindel rechts + Kühlmittel'], ['M14', 'Spindel links + Kühlmittel'], ['M15', 'Spindel und Kühlmittel aus']],
    ex: K + `T1 M6
S3000 F300 M13 (SPINDEL RECHTS UND KUEHLMITTEL)
G0 X20 Y20 Z2
G1 Z-2
G1 X80
G0 Z50
M15 (BEIDES AUS)
M30`,
    task: {
      q: 'Schalte mit einem einzigen Befehl die Spindel rechtsdrehend und das Kühlmittel ein (Drehzahl 3000 1/min).',
      ctx: K + 'T1 M6\nF300', post: 'G0 X20 Y20 Z2\nG1 Z-2\nG1 X80\n' + END, sol: 'S3000 M13', state: ['spindle', 'coolant', 'n'],
      need: [['\\bM13\\b', 'Spindel rechts und Kühlmittel zusammen: M13.']],
      hint: 'S3000 und eine kombinierte M-Funktion.'
    }
  });

  add('Zusatzfunktionen', {
    id: 'm01', k: 'M0 M1', t: 'M0 / M1 – Programmierter Halt',
    d: `<p><code>M0</code> hält das Programm an, z. B. zum Umspannen, Messen oder Späne entfernen. Weiter geht es mit <b>Zyklus-Start</b>.</p>
<p><code>M1</code> ist ein <b>wahlweiser Halt</b>: Er wirkt nur, wenn an der Maschine „wahlweiser Halt“ eingeschaltet ist. Im Simulator wird M1 übergangen.</p>`,
    p: [['M0', 'programmierter Halt'], ['M1', 'wahlweiser Halt']],
    ex: T1 + `G0 X20 Y20 Z2
G1 Z-2
G1 X80
G0 Z50
M0 (HALT: MASS PRUEFEN)
G0 X20 Y60 Z2
G1 Z-2
G1 X80
G0 Z50
M30`,
    task: {
      q: 'Nach der ersten Nut soll das Programm anhalten, damit gemessen werden kann.',
      ctx: T1 + 'G0 X20 Y20 Z2\nG1 Z-2\nG1 X80\nG0 Z50', post: 'G0 X20 Y60 Z2\nG1 Z-2\nG1 X80\n' + END, sol: 'M0', state: ['stops'],
      hint: 'Programmierter Halt.'
    }
  });

  add('Zusatzfunktionen', {
    id: 'm1730', k: 'M17 M30', t: 'M17 / M30 – Unterprogramm- und Programmende',
    d: `<p><code>M30</code> beendet das <b>Hauptprogramm</b> und setzt es auf den Anfang zurück.</p>
<p><code>M17</code> beendet ein <b>Unterprogramm</b>: Das Programm springt zurück in den Satz nach dem Aufruf G22.</p>`,
    p: [['M17', 'Unterprogrammende'], ['M30', 'Programmende']],
    ex: T1 + `G0 X20 Y20 Z2
G22 L5 H2
G90 G0 Z50
M30 (ENDE HAUPTPROGRAMM)

%L5
G91 G1 Z-2
G1 X60
G0 Z2
G0 X-60 Y20
M17 (ENDE UNTERPROGRAMM)`,
    task: {
      q: 'Das Unterprogramm L5 hat kein Ende. Ergänze den letzten Satz.',
      ctx: T1 + 'G0 X20 Y20 Z2\nG22 L5 H2\nG90 G0 Z50\nM30\n\n%L5\nG91 G1 Z-2\nG1 X60\nG0 Z2\nG0 X-60 Y20', post: '', sol: 'M17',
      need: [['\\bM17\\b', 'Ein Unterprogramm endet mit M17.']],
      hint: 'Nicht M30 – das beendet das Hauptprogramm.'
    }
  });

  add('Zusatzfunktionen', {
    id: 'm60', k: 'M60', t: 'M60 – konstanter Vorschub',
    d: `<p><code>M60</code> schaltet den <b>konstanten Vorschub</b> ein: Der programmierte Vorschub F gilt an jeder Stelle der Bahn, auch in Ecken und auf Kreisbögen.</p>
<p>M60 ist die Grundeinstellung beim Programmstart. Manche Steuerungen passen den Vorschub sonst an Innenecken und kleinen Radien automatisch an, damit die Schneide nicht überlastet wird.</p>`,
    p: [['M60', 'konstanter Vorschub (Grundeinstellung)']],
    ex: T1 + `M60 (KONSTANTER VORSCHUB)
G0 X20 Y20 Z2
G1 Z-2
G1 X80 Y20
G3 X80 Y60 R20
G1 X20
G0 Z50
M30`,
    task: {
      q: 'Schalte den konstanten Vorschub ein.',
      ctx: T1, post: 'G0 X20 Y20 Z2\nG1 Z-2\nG1 X80\n' + END, sol: 'M60',
      need: [['\\bM60\\b', 'Konstanter Vorschub: M60.']],
      hint: 'Eine Zusatzfunktion mit der Nummer 60.'
    }
  });

  /* Kurzbeschreibung für die Befehlsübersicht */
  const KURZ = {"aufbau": "So ist ein PAL-Programm aufgebaut: Programmkopf, Sätze aus einzelnen Wörtern und Programmende.", "g0": "Verfährt im Eilgang ohne Bearbeitung zum Zielpunkt – nur außerhalb des Materials.", "g1": "Verfährt auf einer Geraden mit Vorschub F – die Grundbewegung beim Fräsen.", "g1das": "Gerade über ihre Länge D und den Winkel AS statt über den Endpunkt.", "g2": "Fräst einen Kreisbogen im Uhrzeigersinn; der Mittelpunkt steht mit I und J vom Startpunkt aus.", "g3": "Fräst einen Kreisbogen gegen den Uhrzeigersinn; der Mittelpunkt steht mit I und J vom Startpunkt aus.", "kreisr": "Kreisbogen mit G2/G3 über den Radius R statt über den Mittelpunkt.", "kreisvar": "Kreisbogen mit absolutem Mittelpunkt IA JA und Öffnungswinkel AO statt Endpunkt.", "helix": "Kreisbogen mit gleichzeitiger Bewegung in Z – zum Eintauchen auf einer Schraubenlinie.", "rnp": "Fügt zwischen zwei Elementen eine Rundung mit dem Radius RN ein.", "rnm": "Fügt zwischen zwei Elementen eine Fase mit der Länge RN ein.", "g9091": "Legt fest, ob Koordinaten vom Nullpunkt (G90) oder vom letzten Punkt (G91) gemessen werden.", "g1011": "Verfährt über Polarkoordinaten: Abstand RP und Winkel AP um einen Pol.", "g1213": "Fräst einen Kreisbogen um den Pol, angegeben über Endwinkel und Radius.", "g4": "Wartet U Sekunden an der aktuellen Position, z. B. am Bohrungsgrund.", "g9": "Fährt die Ecke am Satzende exakt an, statt sie zu verschleifen.", "g14": "Fährt den Werkzeugwechselpunkt an – mit der Reihenfolge der Achsen nach H.", "ebenen": "Wählt die Ebene, in der Kreise, Radiuskorrektur und Zyklen wirken.", "g4142": "Versetzt die Fräsermitte um den Radius neben die Kontur – links (G41) oder rechts (G42).", "g40": "Schaltet die Fräserradiuskorrektur wieder aus.", "g45": "Fährt die Kontur tangential auf einer Geraden an bzw. von ihr weg.", "g46": "Fährt die Kontur tangential im Viertelkreis an bzw. von ihr weg.", "g47": "Fährt die Kontur tangential im Halbkreis an bzw. von ihr weg.", "g54": "Wählt den Werkstücknullpunkt W aus der Nullpunkttabelle.", "g59": "Verschiebt und dreht den Nullpunkt für die folgenden Sätze.", "g58": "Verschiebt den Nullpunkt polar über Strecke und Winkel.", "g50": "Hebt Verschiebungen und Drehungen aus G58 und G59 wieder auf.", "g53": "Schaltet alle Nullpunkte aus – es gelten die Maschinenkoordinaten.", "g1516": "Schwenkt die Bearbeitungsebene, um auf Schrägen zu fräsen und senkrecht dazu zu bohren.", "g66": "Spiegelt die folgenden Koordinaten an einer Achse.", "g22": "Ruft ein Unterprogramm auf, auch mehrfach hintereinander.", "g23": "Wiederholt einen Programmteil zwischen zwei Satznummern.", "g72": "Zyklus für eine Rechtecktasche: Größe, Tiefe und Zustellung festlegen, dann mit G79 & Co. aufrufen.", "g73": "Zyklus für eine Kreistasche, wahlweise mit Zapfen in der Mitte.", "g74": "Zyklus für eine gerade Nut mit runden Enden.", "g75": "Zyklus für eine Nut auf einem Kreisbogen.", "g81": "Bohrzyklus: in einem Zug auf Tiefe bohren.", "g82": "Tiefbohren in Stufen; nach jeder Zustellung kurzer Rückzug zum Spanbrechen.", "g83": "Tiefbohren in Stufen; nach jeder Zustellung ganz heraus zum Entspanen.", "g84": "Gewindebohren mit dem Gewindebohrer; der Vorschub F ist die Steigung.", "g8586": "Reiben (G85) und Ausdrehen (G86) einer vorgebohrten Bohrung.", "g87": "Fräst eine Bohrung auf einer Schraubenlinie.", "g88": "Fräst ein Innengewinde auf einer Schraubenlinie.", "g80": "Löscht die gespeicherte Zyklusdefinition.", "g79": "Führt den definierten Zyklus an einem Punkt aus.", "g78": "Führt den Zyklus an einem Punkt in Polarkoordinaten aus.", "g76": "Führt den Zyklus an mehreren Punkten auf einer Geraden aus.", "g77": "Führt den Zyklus an mehreren Punkten auf einem Lochkreis aus.", "tm6": "Wählt ein Werkzeug und wechselt es in die Spindel ein.", "g9495": "Legt fest, ob der Vorschub F in mm/min oder in mm/U gilt.", "g9697": "Legt die Drehzahl fest – direkt oder über die Schnittgeschwindigkeit.", "m345": "Schaltet die Spindel rechts, links oder aus.", "m89": "Schaltet das Kühlmittel ein oder aus, auch zusammen mit der Spindel.", "m01": "Hält das Programm an – immer (M0) oder wahlweise (M1).", "m1730": "Beendet ein Unterprogramm (M17) bzw. das Hauptprogramm (M30).", "g7071": "Legt fest, ob Maße in Zoll (G70) oder Millimeter (G71) gelten.", "g34": "Eröffnet den Konturtaschenzyklus und legt Werkzeuge und Technologie für Schruppen und Schlichten fest.", "g38": "Beschreibt die Kontur einer Tasche oder Insel für den Konturtaschenzyklus.", "g39": "Führt den Konturtaschenzyklus aus: Tasche schruppen und schlichten, Inseln bleiben stehen.", "m60": "Hält den programmierten Vorschub überall konstant – auch in Ecken und Bögen."};
  for (const l of L) l.s = KURZ[l.id] || '';
  /* Pflicht- und Wahlangaben je Adresse (3. Spalte der Adresstabelle) */
  const REQ = {"aufbau": ["Pflicht", "optional", "optional", "", "", "", "Pflicht"], "g0": ["mind. eine Achse", "mind. eine Achse"], "g1": ["mind. eine Achse", "statt Endpunkt", "optional", "optional"], "g1das": ["eine davon", "Pflicht", "oder D"], "g2": ["Pflicht", "eine davon", "eine davon", "eine davon", "optional", "optional", "optional"], "g3": ["Pflicht", "eine davon", "eine davon", "eine davon", "optional", "optional", "optional"], "kreisr": ["eine davon", "Pflicht", "Pflicht"], "kreisvar": ["Pflicht", "oder X Y", "oder AO"], "helix": ["Pflicht", "Pflicht", "Pflicht"], "rnp": ["Pflicht", "Pflicht"], "rnm": ["Pflicht", "Pflicht"], "g9091": ["", "", "optional", "optional"], "g1011": ["optional", "optional", "Pflicht", "eine davon", "eine davon", "optional", "optional"], "g1213": ["Pflicht", "eine davon", "eine davon", "optional", "optional"], "g4": ["Pflicht"], "g9": [""], "g14": ["optional", "optional", "optional"], "ebenen": ["", "", ""], "g4142": ["", "", "Pflicht", "optional", "optional", "optional", "optional", "optional"], "g40": ["", "optional", "optional", "optional"], "g45": ["Pflicht", "Pflicht", "optional", "optional", "optional"], "g46": ["Pflicht", "Pflicht", "optional", "optional", "optional"], "g47": ["Pflicht", "Pflicht", "optional", "optional"], "g54": ["", ""], "g59": ["optional", "optional", "optional", "optional"], "g58": ["optional", "optional", "optional", "optional"], "g50": [""], "g53": [""], "g1516": ["eine davon", "eine davon", ""], "g66": ["optional", "optional", ""], "g22": ["Pflicht", "optional", "Pflicht", "Pflicht"], "g23": ["Pflicht", "Pflicht", "optional"], "g72": ["Pflicht", "optional", "eine davon", "Pflicht", "Pflicht", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional"], "g73": ["Pflicht", "optional", "eine davon", "Pflicht", "Pflicht", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional"], "g74": ["Pflicht", "eine davon", "Pflicht", "Pflicht", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional"], "g75": ["Pflicht", "Pflicht", "Pflicht", "eine davon", "eine davon", "Pflicht", "Pflicht", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional"], "g81": ["eine davon", "Pflicht", "optional", "optional"], "g82": ["eine davon", "Pflicht", "Pflicht", "optional", "optional", "optional", "optional", "optional", "optional"], "g83": ["eine davon", "Pflicht", "Pflicht", "optional", "optional", "optional", "optional", "optional"], "g84": ["eine davon", "Pflicht", "eine davon", "Pflicht", "optional"], "g8586": ["eine davon", "optional", "Pflicht", "optional"], "g87": ["Pflicht", "eine davon", "Pflicht", "optional", "Pflicht", "optional"], "g88": ["Pflicht", "Pflicht", "Pflicht", "optional", "eine davon", "Pflicht", "optional"], "g80": [""], "g79": ["optional", "optional", "optional"], "g78": ["Pflicht", "Pflicht", "Pflicht", "optional", "optional"], "g76": ["optional", "optional", "Pflicht", "Pflicht", "Pflicht", "optional", "optional"], "g77": ["Pflicht", "Pflicht", "Pflicht", "eine davon", "Pflicht", "Pflicht", "optional", "optional", "optional", "optional", "optional"], "tm6": ["Pflicht", "Pflicht", "", "optional", "optional"], "g9495": ["", ""], "g9697": ["", "", "optional"], "m345": ["", "", "", ""], "m89": ["", "", "", "", ""], "m01": ["", ""], "m1730": ["", ""], "g7071": ["", ""], "g34": ["eine davon", "optional", "Pflicht", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional", "optional"], "g38": ["Pflicht", "Pflicht", "Pflicht", "optional", "Pflicht"], "g39": ["eine davon", "Pflicht"], "m60": [""]};
  for (const l of L) { const r = REQ[l.id]; if (r) l.p = l.p.map((a, i) => [a[0], a[1], r[i] || '']); }

  return L;
})();
if (typeof module !== 'undefined') module.exports = LESSONS;
