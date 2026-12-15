/* ===== Befehlshilfe: Parameter, Skizzen und Erkennung des Hauptbefehls eines Satzes ===== */
const CMDHELP = (() => {
  const ax = 'stroke="#9aa3ad" stroke-width="1.5" fill="none"';
  const T = (x, y, s, c = '#1c232b', f = 'IBM Plex Sans') => `<text x="${x}" y="${y}" font-family="${f}" font-size="13" fill="${c}">${s}</text>`;
  const dot = (x, y, c = '#1c232b', r = 4.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const arrow = (x, y, a, c = '#e8590c') => `<path d="M0 0l-9 -5v10z" fill="${c}" transform="translate(${x} ${y}) rotate(${a})"/>`;
  const svg = (label, body) => `<svg role="img" aria-label="${label}" width="140" height="140" viewBox="0 0 150 150">${body}</svg>`;
  const SK = {
    g0: svg('Skizze: Eilgang vom Startpunkt S zum Endpunkt E', `<path d="M14 136H140M14 136V10" ${ax}/><path d="M30 112L118 40" stroke="#e6474d" stroke-width="3" stroke-dasharray="8 6"/>${arrow(118, 40, -39.3, '#e6474d')}${dot(30, 112)}${dot(118, 40)}${T(16, 106, 'S')}${T(122, 38, 'E')}${T(70, 100, 'ohne Vorschub', '#5b6570')}`),
    g1: svg('Skizze: Gerade mit Vorschub vom Startpunkt S zum Endpunkt E, Länge D und Winkel AS', `<path d="M14 136H140M14 136V10" ${ax}/><path d="M30 112L118 40" stroke="#e8590c" stroke-width="3"/>${arrow(118, 40, -39.3)}<path d="M30 112H80" stroke="#1d4f86" stroke-width="1.4" stroke-dasharray="4 3"/><path d="M62 112A32 32 0 0 0 55 92" stroke="#1d4f86" stroke-width="1.4" fill="none"/>${dot(30, 112)}${dot(118, 40)}${T(16, 106, 'S')}${T(122, 38, 'E')}${T(66, 106, 'AS', '#1d4f86', 'IBM Plex Mono')}${T(62, 70, 'D', '#1d4f86', 'IBM Plex Mono')}`),
    g2: svg('Skizze: Kreisbogen im Uhrzeigersinn von S nach E um den Mittelpunkt M, I und J vom Startpunkt aus', `<path d="M14 136H140M14 136V10" ${ax}/><path d="M34 116A60 60 0 0 1 94 56" stroke="#e8590c" stroke-width="3" fill="none"/>${arrow(94, 56, 0)}<path d="M34 116H94" stroke="#1d4f86" stroke-width="1.6" stroke-dasharray="4 3"/><path d="M94 116V56" stroke="#1d4f86" stroke-width="1.6" stroke-dasharray="4 3"/>${dot(34, 116)}${dot(94, 56)}${dot(94, 116, '#1d4f86', 4)}${T(22, 110, 'S')}${T(100, 52, 'E')}${T(99, 130, 'M', '#1d4f86')}${T(58, 130, 'I', '#1d4f86', 'IBM Plex Mono')}${T(100, 90, 'J', '#1d4f86', 'IBM Plex Mono')}`),
    g3: svg('Skizze: Kreisbogen gegen den Uhrzeigersinn von S nach E um den Mittelpunkt M, I und J vom Startpunkt aus', `<path d="M14 136H140M14 136V10" ${ax}/><path d="M94 116A60 60 0 0 0 34 56" stroke="#e8590c" stroke-width="3" fill="none"/>${arrow(34, 56, 180)}<path d="M94 116H34" stroke="#1d4f86" stroke-width="1.6" stroke-dasharray="4 3"/><path d="M34 116V56" stroke="#1d4f86" stroke-width="1.6" stroke-dasharray="4 3"/>${dot(94, 116)}${dot(34, 56)}${dot(34, 116, '#1d4f86', 4)}${T(100, 120, 'S')}${T(22, 50, 'E')}${T(22, 130, 'M', '#1d4f86')}${T(62, 130, 'I', '#1d4f86', 'IBM Plex Mono')}${T(40, 90, 'J', '#1d4f86', 'IBM Plex Mono')}`),
    comp: svg('Skizze: Fräserradiuskorrektur, Werkzeug G41 links und G42 rechts der Kontur in Vorschubrichtung', `<path d="M10 76H136" stroke="#1c232b" stroke-width="3"/>${arrow(136, 76, 0, '#1c232b')}<circle cx="60" cy="56" r="18" fill="#d3e1f0" stroke="#1d4f86" stroke-width="2"/><circle cx="96" cy="96" r="18" fill="#fde2cf" stroke="#e8590c" stroke-width="2"/>${T(44, 30, 'G41 links', '#1d4f86', 'IBM Plex Mono')}${T(70, 132, 'G42 rechts', '#c4470a', 'IBM Plex Mono')}${T(12, 68, 'Kontur', '#5b6570')}`),
    lin: svg('Skizze: lineares tangentiales Anfahren mit G45 auf einer Geraden der Länge DL an den ersten Konturpunkt', `<path d="M10 110H140" stroke="#1c232b" stroke-width="3"/><path d="M30 38V108" stroke="#e8590c" stroke-width="2.5" stroke-dasharray="6 4"/><path d="M30 104H86" stroke="#e8590c" stroke-width="3"/>${arrow(86, 104, 0)}${dot(30, 104, '#e8590c', 4)}${dot(92, 110)}<path d="M30 124H92M30 118v12M92 118v12" stroke="#1d4f86" stroke-width="1.4"/>${T(52, 142, 'DL', '#1d4f86', 'IBM Plex Mono')}${T(56, 92, 'Konturpunkt', '#5b6570')}${T(14, 30, 'Start', '#5b6570')}`),
    appr: svg('Skizze: tangentiales Anfahren im Viertelkreis G46 und Halbkreis G47 mit Radius RR an den ersten Konturpunkt', `<path d="M10 110H140" stroke="#1c232b" stroke-width="3"/><path d="M40 60A50 50 0 0 0 90 110" stroke="#e8590c" stroke-width="2.5" fill="none" stroke-dasharray="6 4"/><path d="M40 60V30" stroke="#e8590c" stroke-width="2.5" stroke-dasharray="6 4"/>${dot(90, 110)}${dot(40, 60, '#e8590c', 4)}<path d="M90 110L90 60" stroke="#1d4f86" stroke-width="1.4"/>${T(94, 88, 'RR', '#1d4f86', 'IBM Plex Mono')}${T(84, 132, 'erster Konturpunkt', '#5b6570')}${T(14, 26, 'Start', '#5b6570')}`),
    polar: svg('Skizze: Polarkoordinaten mit Pol, Radius RP und Winkel AP zur X-Achse', `<path d="M14 136H140M14 136V10" ${ax}/><path d="M40 110H130" stroke="#9aa3ad" stroke-dasharray="4 3"/><path d="M40 110L112 46" stroke="#e8590c" stroke-width="3"/>${arrow(112, 46, -41.6)}<path d="M80 110A40 40 0 0 0 70 84" stroke="#1d4f86" stroke-width="1.5" fill="none"/>${dot(40, 110, '#1d4f86')}${dot(112, 46)}${T(22, 128, 'Pol', '#1d4f86')}${T(84, 102, 'AP', '#1d4f86', 'IBM Plex Mono')}${T(66, 70, 'RP', '#1d4f86', 'IBM Plex Mono')}`),
    rect: svg('Skizze: Rechtecktasche mit Länge LP, Breite BP und Eckenradius RN, Bezugspunkt Mitte', `<rect x="20" y="36" width="110" height="74" rx="14" fill="#fde2cf" stroke="#e8590c" stroke-width="2.5"/><path d="M20 126H130M20 120v12M130 120v12" stroke="#1d4f86" stroke-width="1.4"/><path d="M142 36V110M136 36h12M136 110h12" stroke="#1d4f86" stroke-width="1.4"/>${dot(75, 73, '#1d4f86', 4)}${T(66, 142, 'LP', '#1d4f86', 'IBM Plex Mono')}${T(124, 28, 'BP', '#1d4f86', 'IBM Plex Mono')}${T(24, 30, 'RN', '#1d4f86', 'IBM Plex Mono')}${T(80, 70, 'EP0', '#5b6570', 'IBM Plex Mono')}`),
    circ: svg('Skizze: Kreistasche mit Radius R, Bezugspunkt Mittelpunkt', `<circle cx="75" cy="72" r="52" fill="#fde2cf" stroke="#e8590c" stroke-width="2.5"/><path d="M75 72L120 46" stroke="#1d4f86" stroke-width="1.5"/>${dot(75, 72, '#1d4f86', 4)}${T(98, 52, 'R', '#1d4f86', 'IBM Plex Mono')}${T(50, 92, 'Mitte', '#5b6570')}`),
    slot: svg('Skizze: Nut mit runden Enden, Länge LP und Breite BP', `<rect x="18" y="52" width="114" height="40" rx="20" fill="#fde2cf" stroke="#e8590c" stroke-width="2.5"/><path d="M18 112H132M18 106v12M132 106v12" stroke="#1d4f86" stroke-width="1.4"/><path d="M144 52V92M138 52h12M138 92h12" stroke="#1d4f86" stroke-width="1.4"/>${dot(75, 72, '#1d4f86', 4)}${T(66, 130, 'LP', '#1d4f86', 'IBM Plex Mono')}${T(122, 44, 'BP', '#1d4f86', 'IBM Plex Mono')}`),
    drill: svg('Skizze: Bohrzyklus, Sicherheitsabstand V über der Oberfläche, Tiefe ZI ab Oberfläche bzw. ZA absolut, Rückzugsebene W', `<rect x="10" y="62" width="130" height="80" fill="#e6e9ed" stroke="#9aa3ad"/><rect x="62" y="62" width="26" height="56" fill="#fff"/><path d="M62 118L75 132L88 118" fill="#fff"/><path d="M75 14V128" stroke="#e8590c" stroke-width="2.5" stroke-dasharray="6 4"/><path d="M100 14H140" stroke="#1d4f86" stroke-width="1.4"/><path d="M100 46H140" stroke="#1d4f86" stroke-width="1.4" stroke-dasharray="3 3"/>${T(118, 12, 'W', '#1d4f86', 'IBM Plex Mono')}${T(122, 42, 'V', '#1d4f86', 'IBM Plex Mono')}<path d="M24 62V128M18 62h12M18 128h12" stroke="#1d4f86" stroke-width="1.4"/>${T(30, 100, 'ZI', '#1d4f86', 'IBM Plex Mono')}`),
    holes: svg('Skizze: Lochkreis mit Mittelpunkt IA JA, Radius R, Startwinkel AN und Teilungswinkel AI', `<circle cx="75" cy="75" r="50" fill="none" stroke="#9aa3ad" stroke-dasharray="4 3"/>${[0, 60, 120, 180, 240, 300].map(a => `<circle cx="${(75 + 50 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(75 - 50 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="8" fill="#fde2cf" stroke="#e8590c" stroke-width="2"/>`).join('')}<path d="M75 75L125 75" stroke="#1d4f86" stroke-width="1.4"/>${dot(75, 75, '#1d4f86', 4)}${T(92, 70, 'R', '#1d4f86', 'IBM Plex Mono')}${T(44, 92, 'IA JA', '#1d4f86', 'IBM Plex Mono')}<path d="M100 75A25 25 0 0 0 87.5 53.3" stroke="#1d4f86" fill="none"/>${T(96, 58, 'AI', '#1d4f86', 'IBM Plex Mono')}`),
    grid: svg('Skizze: Bohrbild auf einer Geraden, erster Punkt X Y, Richtung AS, Abstand D und Anzahl O', `<path d="M14 136H140M14 136V10" ${ax}/>${[0, 1, 2, 3].map(k => `<circle cx="${30 + k * 30}" cy="${110 - k * 18}" r="8" fill="#fde2cf" stroke="#e8590c" stroke-width="2"/>`).join('')}<path d="M30 110L120 56" stroke="#1d4f86" stroke-dasharray="4 3"/>${T(18, 130, 'X Y', '#1d4f86', 'IBM Plex Mono')}${T(56, 84, 'D', '#1d4f86', 'IBM Plex Mono')}${T(98, 42, 'O = 4', '#1d4f86', 'IBM Plex Mono')}`),
    shift: svg('Skizze: Nullpunktverschiebung G59 um XA YA und Drehung WA', `<path d="M14 136H140M14 136V10" ${ax}/>${T(20, 26, 'W', '#5b6570')}<g transform="translate(70 96) rotate(-25)"><path d="M0 0H52M0 0V-52" stroke="#e8590c" stroke-width="2.5"/></g>${dot(70, 96, '#e8590c')}<path d="M14 136L70 96" stroke="#1d4f86" stroke-dasharray="4 3"/>${T(34, 128, 'XA YA', '#1d4f86', 'IBM Plex Mono')}<path d="M110 96A40 40 0 0 0 106 79" stroke="#1d4f86" fill="none"/>${T(114, 90, 'WA', '#1d4f86', 'IBM Plex Mono')}`),
    helix: svg('Skizze: Schraubenlinie des Fräsers in der Bohrung, Zustellung D je Umlauf, Bohrungsradius R bzw. Nenndurchmesser DN', `<rect x="10" y="30" width="130" height="112" fill="#e6e9ed" stroke="#9aa3ad"/><rect x="40" y="30" width="70" height="96" fill="#fff"/><path d="M40 30V126H110V30" stroke="#1c232b" stroke-width="1.5" fill="none"/>${[0, 1, 2, 3].map(k => `<path d="M48 ${40 + k * 20}Q75 ${52 + k * 20} 102 ${46 + k * 20}" stroke="#e8590c" stroke-width="2.5" fill="none"/><path d="M102 ${46 + k * 20}Q75 ${40 + k * 20} 48 ${60 + k * 20}" stroke="#e8590c" stroke-width="1.5" stroke-dasharray="3 3" fill="none"/>`).join('')}<path d="M120 46v20M114 46h12M114 66h12" stroke="#1d4f86" stroke-width="1.4"/>${T(124, 62, 'D', '#1d4f86', 'IBM Plex Mono')}<path d="M40 18H110M40 12v12M110 12v12" stroke="#1d4f86" stroke-width="1.4"/>${T(62, 12, 'R · DN', '#1d4f86', 'IBM Plex Mono')}`)
  };
  const H = {
    G0: { t: 'G0 · Eilgang', sk: 'g0', p: [['X Y Z', 'Zielpunkt (G90 absolut, G91 inkremental)'], ['XA XI …', 'einzelne Achse absolut bzw. inkremental']], n: 'Nur außerhalb des Materials verfahren.' },
    G1: { t: 'G1 · Gerade mit Vorschub', sk: 'g1', p: [['X Y Z', 'Endpunkt'], ['D', 'Länge der Geraden'], ['AS', 'Anstiegswinkel zur X-Achse'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element'], ['F', 'Vorschub in mm/min']], n: 'Nach PAL sind alle Adressen optional.' },
    G2: { t: 'G2 · Kreis im Uhrzeigersinn', sk: 'g2', p: [['X Y', 'Endpunkt'], ['I J', 'Mittelpunkt, inkremental vom Startpunkt'], ['IA JA', 'Mittelpunkt absolut'], ['R', 'Radius statt I/J (R− für Bogen > 180°)'], ['AO', 'Öffnungswinkel'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element'], ['AS', 'Anstiegswinkel der Verfahrstrecke']], n: 'Mittelpunkt über I/J, IA/JA, R oder AO – eine Angabe ist nötig. Mit Z zusätzlich: Schraubenlinie.' },
    G3: { t: 'G3 · Kreis gegen den Uhrzeigersinn', sk: 'g3', p: [['X Y', 'Endpunkt'], ['I J', 'Mittelpunkt, inkremental vom Startpunkt'], ['IA JA', 'Mittelpunkt absolut'], ['R', 'Radius statt I/J (R− für Bogen > 180°)'], ['AO', 'Öffnungswinkel'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element'], ['AS', 'Anstiegswinkel der Verfahrstrecke']], n: 'Mittelpunkt über I/J, IA/JA, R oder AO – eine Angabe ist nötig. Mit Z zusätzlich: Schraubenlinie.' },
    G4: { t: 'G4 · Verweilzeit', p: [['U', 'Verweilzeit in Sekunden']] },
    G9: { t: 'G9 · Genauhalt', p: [], n: 'Satzweise wirksam; im Simulator ohne sichtbare Wirkung.' },
    G10: { t: 'G10 · Eilgang polar', sk: 'polar', p: [['RP', 'Polradius'], ['AP', 'Polarwinkel absolut'], ['AI', 'Polarwinkel inkrementell'], ['IA JA', 'Pol absolut'], ['I J', 'Pol inkremental zur Position'], ['Z ZA', 'Z-Koordinate der Anfahrt']] },
    G11: { t: 'G11 · Gerade polar', sk: 'polar', p: [['RP', 'Polradius'], ['AP', 'Polarwinkel absolut'], ['AI', 'Polarwinkel inkrementell'], ['IA JA', 'Pol absolut'], ['I J', 'Pol inkremental zur Position'], ['RN', 'Rundung / Fase']] },
    G12: { t: 'G12 · Kreis polar im Uhrzeigersinn', sk: 'polar', p: [['AP', 'Endwinkel absolut'], ['AI', 'Winkel inkrementell'], ['RP', 'Polarradius'], ['IA JA', 'Pol = Kreismittelpunkt'], ['RN', 'Rundung / Fase']] },
    G13: { t: 'G13 · Kreis polar gegen Uhrzeigersinn', sk: 'polar', p: [['AP', 'Endwinkel absolut'], ['AI', 'Winkel inkrementell'], ['RP', 'Polarradius'], ['IA JA', 'Pol = Kreismittelpunkt'], ['RN', 'Rundung / Fase']] },
    G14: { t: 'G14 · Werkzeugwechselpunkt anfahren', p: [['H0', 'alle Achsen gleichzeitig'], ['H1', 'erst Z, dann X/Y (Standard)'], ['H2', 'erst X/Y, dann Z']] },
    G17: { t: 'G17 · Ebene XY', p: [], n: 'Radiuskorrektur, RN und Polarkoordinaten wirken nur in G17.' },
    G18: { t: 'G18 · Ebene ZX', p: [['K I', 'Kreismittelpunkt in Z/X']] },
    G19: { t: 'G19 · Ebene YZ', p: [['J K', 'Kreismittelpunkt in Y/Z']] },
    G22: { t: 'G22 · Unterprogramm aufrufen', p: [['L', 'Nummer des Unterprogramms (%L…)'], ['H', 'Anzahl der Durchläufe']], n: 'Das Unterprogramm beginnt mit %L… und endet mit M17.' },
    G23: { t: 'G23 · Programmteil wiederholen', p: [['N', 'Startsatznummer'], ['N', 'Endsatznummer'], ['H', 'Anzahl der Wiederholungen']] },
    G40: { t: 'G40 · Radiuskorrektur aus', p: [['X Y', 'Punkt nach Abwahl'], ['G45 G46 G47', 'tangential abfahren'], ['WV', 'Rückzugsebene beim Abfahren']] },
    G41: { t: 'G41 · Werkzeug links der Kontur', sk: 'comp', p: [['X Y', 'erster Konturpunkt'], ['Z', 'Frästiefe'], ['G45 DL', 'Anfahren auf Gerade der Länge DL'], ['G46 RR', 'Anfahren im Viertelkreis'], ['G47 RR', 'Anfahren im Halbkreis'], ['WV', 'Sicherheitsebene'], ['O1 / O2', 'erst zustellen / Zustellung beim Anfahren']], n: 'Gleichlauf: außen im Uhrzeigersinn, innen gegen den Uhrzeigersinn.' },
    G42: { t: 'G42 · Werkzeug rechts der Kontur', sk: 'comp', p: [['X Y', 'erster Konturpunkt'], ['Z', 'Frästiefe'], ['G45 DL', 'Anfahren auf Gerade der Länge DL'], ['G46 RR', 'Anfahren im Viertelkreis'], ['G47 RR', 'Anfahren im Halbkreis'], ['WV', 'Sicherheitsebene'], ['O1 / O2', 'erst zustellen / Zustellung beim Anfahren']], n: 'Gegenlauf: außen gegen den Uhrzeigersinn.' },
    G45: { t: 'G45 · tangential auf Gerade', sk: 'lin', p: [['DL', 'Länge der An-/Abfahrgeraden'], ['X Y Z', 'Konturpunkt'], ['O', 'Zustellbewegung'], ['WV', 'Sicherheits- bzw. Rückzugsebene']] },
    G46: { t: 'G46 · tangential im Viertelkreis', sk: 'appr', p: [['RR', 'Radius der Fräsermittelpunktsbahn'], ['WV', 'Sicherheits- bzw. Rückzugsebene']] },
    G47: { t: 'G47 · tangential im Halbkreis', sk: 'appr', p: [['RR', 'Radius der Fräsermittelpunktsbahn'], ['WV', 'Sicherheits- bzw. Rückzugsebene']] },
    G50: { t: 'G50 · Verschiebungen aufheben', p: [], n: 'Hebt G58/G59 (Verschiebung und Drehung) auf.' },
    G53: { t: 'G53 · alle Nullpunkte aufheben', p: [], n: 'Danach gilt das Maschinenkoordinatensystem.' },
    G54: { t: 'G54 · einstellbarer Nullpunkt', p: [], n: 'Werte stehen in der Nullpunkttabelle (Rohteil / Nullpunkt).' },
    G58: { t: 'G58 · Verschiebung polar', sk: 'shift', p: [['RP AP', 'Verschiebung polar'], ['ZI ZA', 'Verschiebung in Z'], ['WI WA', 'Drehung inkremental / absolut']] },
    G59: { t: 'G59 · Verschiebung und Drehung', sk: 'shift', p: [['XA YA ZA', 'Verschiebung absolut zum Nullpunkt'], ['XI YI ZI', 'Verschiebung inkremental'], ['WA', 'Drehung absolut (Grad)'], ['WI', 'Drehung inkremental']] },
    G66: { t: 'G66 · Spiegeln', p: [['X', 'an der Y-Achse spiegeln (X wird negativ)'], ['Y', 'an der X-Achse spiegeln']], n: 'G66 ohne Adresse hebt das Spiegeln auf.' },
    G72: { t: 'G72 · Rechtecktasche', sk: 'rect', p: [['LP BP', 'Länge / Breite'], ['RN', 'Eckenradius'], ['ZI ZA', 'Tiefe ab Oberfläche / absolut'], ['D', 'Zustellung je Schnitt'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['AK AL', 'Aufmaß Rand / Boden'], ['EP', 'Setzpunkt: 0 Mitte (Standard), 1 rechts oben, 2 links oben, 3 links unten, 4 rechts unten'], ['H', '1 Schruppen, 4 Schlichten, 14 beides'], ['E', 'Eintauchvorschub'], ['LZ BZ', 'Länge / Breite des zentrischen Zapfens'], ['RZ', 'Verrundungsradius des Zapfens'], ['HA HI', 'Zapfenhöhe absolut / ab Taschenboden (≤ Materialoberfläche)'], ['QM', 'Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen'], ['BA WA', 'Stufenbreite / Stufentiefe (mit QM2)'], ['CB', 'Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)'], ['CM', 'Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50)'], ['RM', 'Mindestradius der Schruppbahnen in % des Fräserdurchmessers']], n: 'Aufruf mit G79 X Y Z (Z = Oberfläche).' },
    G73: { t: 'G73 · Kreistasche', sk: 'circ', p: [['R', 'Taschenradius'], ['RZ', 'Zapfenradius (Ringnut)'], ['ZI ZA', 'Tiefe'], ['D', 'Zustellung'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['AK AL', 'Aufmaß'], ['H', '1 / 4 / 14'], ['HA HI', 'Zapfenhöhe absolut / ab Taschenboden'], ['QM', 'Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen'], ['BA WA', 'Stufenbreite / Stufentiefe (mit QM2)'], ['CB', 'Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)'], ['CM', 'Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50)'], ['RM', 'Mindestradius der Schruppbahnen in % des Fräserdurchmessers']], n: 'Aufruf mit G79 X Y Z am Mittelpunkt.' },
    G74: { t: 'G74 · Nut', sk: 'slot', p: [['LP BP', 'Länge / Breite'], ['ZI ZA', 'Tiefe'], ['D', 'Zustellung'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['EP', 'Setzpunkt: 3 linker Bogenmittelpunkt (Standard), 0 Mitte, 1 rechter Bogenmittelpunkt'], ['H', '1 / 4 / 14'], ['QM', 'Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen'], ['BA WA', 'Stufenbreite / Stufentiefe (mit QM2)'], ['CB', 'Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)'], ['CM', 'Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50)'], ['RM', 'Mindestradius der Schruppbahnen in % des Fräserdurchmessers']] },
    G75: { t: 'G75 · Kreisbogennut', p: [['BP', 'Nutbreite'], ['RP', 'Radius der Nutmitte'], ['AN', 'Startwinkel'], ['AO AP', 'Öffnungswinkel / Endwinkel'], ['ZI ZA', 'Tiefe'], ['D', 'Zustellung'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['QM', 'Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen'], ['BA WA', 'Stufenbreite / Stufentiefe (mit QM2)'], ['CB', 'Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)'], ['CM', 'Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50)'], ['RM', 'Mindestradius der Schruppbahnen in % des Fräserdurchmessers']] },
    G87: { t: 'G87 · Bohrfräsen', sk: 'helix', p: [['ZI ZA', 'Bohrungstiefe ab Oberfläche / absolut'], ['R', 'Radius der Bohrung'], ['D', 'Zustellung pro Schraubenlinie (Helix-Steigung)'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['BG', 'BG2 im Uhrzeigersinn, BG3 gegen den Uhrzeigersinn (ohne: BG3)'], ['W', 'Rückzugsebene absolut']], n: 'Der Fräser fährt auf einer Schraubenlinie in die Tiefe und am Grund einen Vollkreis. Aufruf mit G79 am Bohrungsmittelpunkt.' },
    G88: { t: 'G88 · Innengewindefräsen', sk: 'helix', p: [['ZI ZA', 'Gewindetiefe'], ['DN', 'Nenndurchmesser des Gewindes'], ['D', 'Steigung: D+ von oben nach unten, D− von unten nach oben'], ['Q', 'Anzahl der Gewinderillen am Fräser'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['BG', 'BG2 im Uhrzeigersinn, BG3 gegen den Uhrzeigersinn'], ['W', 'Rückzugsebene absolut']], n: 'Rechtsgewinde: BG2 mit D+ oder BG3 mit D−. Linksgewinde: BG2 mit D− oder BG3 mit D+. Kernloch vorher bohren.' },
    G15: { t: 'G15 · Schwenken', p: [], n: 'Schwenken der Bearbeitungsebene ist in dieser Simulationssoftware nicht möglich. Die Simulation bricht an diesem Satz ab.' },
    G16: { t: 'G16 · Ebene drehen', p: [], n: 'Schwenken der Bearbeitungsebene ist in dieser Simulationssoftware nicht möglich. Die Simulation bricht an diesem Satz ab.' },
    G76: { t: 'G76 · Zyklus auf Gerade / Gitter', sk: 'grid', p: [['AS', 'Winkel der Geraden zur X-Achse'], ['D', 'Abstand der Aufrufpunkte'], ['O', 'Anzahl der Aufrufpunkte'], ['X Y Z', 'erster Punkt, Z = Oberfläche (ohne: aktuelle Position)'], ['AR', 'Drehwinkel des Objekts'], ['Q1 Q2', 'Rahmen / Gitter mit DI AI OI']] },
    G77: { t: 'G77 · Zyklus auf Lochkreis', sk: 'holes', p: [['IA JA', 'Mittelpunkt (ohne: aktuelle Position)'], ['R', 'Lochkreisradius'], ['AN', 'Startwinkel (ohne: 0°)'], ['O', 'Anzahl der Aufrufpunkte'], ['AI AP', 'Segmentwinkel / Endwinkel'], ['Z', 'Materialoberfläche'], ['RI', 'Radiusinkrement konzentrischer Kreise'], ['OI', 'Anzahl konzentrischer Kreise'], ['H1 H2 H3', 'Rückfahrposition zwischen den Punkten']] },
    G78: { t: 'G78 · Zyklus an Polarpunkt', sk: 'polar', p: [['IA JA', 'Pol (I J inkremental)'], ['RP AP', 'Polarradius / Polarwinkel'], ['Z', 'Oberfläche (ohne: aktuelle Position)'], ['AR', 'Drehwinkel']] },
    G79: { t: 'G79 · Zyklus an einem Punkt', p: [['X Y', 'Bezugspunkt der Geometrie'], ['Z', 'Materialoberfläche (ohne: aktuelle Position)'], ['AR', 'Drehung der Zyklusgeometrie']], n: 'Nach PAL sind alle Adressen optional.' },
    G80: { t: 'G80 · Zyklus löschen', p: [] },
    G81: { t: 'G81 · Bohren', sk: 'drill', p: [['ZI ZA', 'Bohrtiefe ab Oberfläche / absolut'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['F', 'Vorschub']], n: 'Aufruf mit G79, G76 oder G77.' },
    G82: { t: 'G82 · Tiefbohren mit Spanbruch', sk: 'drill', p: [['ZI ZA', 'Bohrtiefe'], ['D', 'Zustellung'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['DR DM', 'Reduzierwert / Mindestzustellung'], ['DA', 'Anbohrtiefe'], ['VB', 'Rückzugsbetrag'], ['U', 'Verweilzeit']] },
    G83: { t: 'G83 · Tiefbohren mit Entspanen', sk: 'drill', p: [['ZI ZA', 'Bohrtiefe'], ['D', 'Zustellung'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['DR DM DA', 'wie G82']] },
    G84: { t: 'G84 · Gewindebohren', sk: 'drill', p: [['ZI ZA', 'Gewindetiefe'], ['F', 'Steigung in mm/U'], ['M', 'M3 Rechtsgewinde / M4 Linksgewinde (im Zyklussatz)'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut']] },
    G85: { t: 'G85 · Reiben', sk: 'drill', p: [['ZI ZA', 'Tiefe'], ['E', 'Rückzugsvorschub'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut']] },
    G86: { t: 'G86 · Ausdrehen', sk: 'drill', p: [['ZI ZA', 'Tiefe'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut']] },
    G90: { t: 'G90 · Absolutmaß', p: [], n: 'Alle Koordinaten beziehen sich auf den Werkstücknullpunkt.' },
    G91: { t: 'G91 · Kettenmaß', p: [], n: 'Koordinaten sind Abstände vom aktuellen Punkt.' },
    G92: { t: 'G92 · Drehzahlbegrenzung', p: [['S', 'höchste Drehzahl für G96']] },
    G94: { t: 'G94 · Vorschub in mm/min', p: [['F', 'Vorschubgeschwindigkeit']] },
    G95: { t: 'G95 · Vorschub in mm/U', p: [['F', 'Vorschub je Umdrehung']] },
    G96: { t: 'G96 · konstante Schnittgeschwindigkeit', p: [['S', 'vc in m/min']], n: 'Mit G92 S… die Drehzahl begrenzen.' },
    G97: { t: 'G97 · konstante Drehzahl', p: [['S', 'Drehzahl in 1/min']] },
    T: { t: 'T · Werkzeug', p: [['T', 'Werkzeugnummer aus der Werkzeugtabelle'], ['M6', 'Werkzeug einwechseln'], ['TR', 'Korrekturwert Radius']], n: 'T0 M6 legt das Werkzeug ab.' },
    M3: { t: 'M3 · Spindel rechts', p: [['S', 'Drehzahl']] }, M4: { t: 'M4 · Spindel links', p: [['S', 'Drehzahl']] },
    M5: { t: 'M5 · Spindel aus', p: [] }, M6: { t: 'M6 · Werkzeugwechsel', p: [['T', 'Werkzeugnummer']] },
    M8: { t: 'M8 · Kühlmittel an', p: [] }, M9: { t: 'M9 · Kühlmittel aus', p: [] },
    M13: { t: 'M13 · Spindel rechts + Kühlmittel', p: [['S', 'Drehzahl']] }, M14: { t: 'M14 · Spindel links + Kühlmittel', p: [['S', 'Drehzahl']] },
    M15: { t: 'M15 · Spindel und Kühlmittel aus', p: [] },
    M0: { t: 'M0 · programmierter Halt', p: [], n: 'Weiter mit Zyklus-Start.' }, M1: { t: 'M1 · wahlweiser Halt', p: [] },
    M17: { t: 'M17 · Unterprogrammende', p: [] }, M30: { t: 'M30 · Programmende', p: [] },
    SF: { t: 'S / F · Technologiedaten', p: [['S', 'Drehzahl 1/min (G97) bzw. vc m/min (G96)'], ['F', 'Vorschub mm/min (G94) bzw. mm/U (G95)']] }
  };
  for (const g of ['G55', 'G56', 'G57']) H[g] = { ...H.G54, t: g + ' · einstellbarer Nullpunkt' };

  /* mindestens nötige Adressen: Zeilenbeschriftung → Adressen, von denen eine vorhanden sein muss */
  const AX = ['X', 'Y', 'Z', 'XA', 'YA', 'ZA', 'XI', 'YI', 'ZI'];
  const DEPTH = ['ZI', 'ZA'];
  const REQ = {
    // G0/G1: nach PAL nur optionale Adressen
    G2: { 'X Y': [...AX, 'AO'] }, G3: { 'X Y': [...AX, 'AO'] },
    G4: { U: ['U'] }, G10: { RP: ['RP'], AP: ['AP', 'AI'] }, G11: { RP: ['RP'], AP: ['AP', 'AI'] },
    G12: { AP: ['AP', 'AI'] }, G13: { AP: ['AP', 'AI'] },
    G22: { L: ['L'] }, G23: { N: ['N'] },
    G41: { 'X Y': ['X', 'Y', 'XA', 'YA', 'XI', 'YI'] }, G42: { 'X Y': ['X', 'Y', 'XA', 'YA', 'XI', 'YI'] },
    G45: { DL: ['DL'] }, G46: { RR: ['RR'] }, G47: { RR: ['RR'] },
    G58: { 'RP AP': ['RP', 'AP', 'ZI', 'ZA', 'WI', 'WA'] },
    // Pflichtadressen nach PAL (Tabellenbuch); fehlende V/D meldet die Simulation als Fehler, rechnet aber weiter
    G72: { 'LP BP': ['LP', 'BP'], 'ZI ZA': DEPTH, D: ['D'], V: ['V'] },
    G73: { R: ['R'], 'ZI ZA': DEPTH, D: ['D'], V: ['V'] },
    G74: { 'LP BP': ['LP', 'BP'], 'ZI ZA': DEPTH, D: ['D'], V: ['V'] },
    G75: { BP: ['BP'], RP: ['RP'], AN: ['AN', 'AP'], 'AO AP': ['AO', 'AP'], 'ZI ZA': DEPTH, D: ['D'], V: ['V'] },
    G76: { AS: ['AS'], D: ['D'], O: ['O'] },
    G77: { 'IA JA': ['IA', 'JA', 'I', 'J'], R: ['R'], AN: ['AN'], 'AI AP': ['AI', 'AP'], O: ['O'], Z: ['Z', 'ZA', 'ZI'] },
    G78: { 'IA JA': ['IA', 'JA', 'I', 'J'], 'RP AP': ['RP', 'AP'] },
    G87: { 'ZI ZA': DEPTH, R: ['R'], D: ['D'], V: ['V'] },
    G88: { 'ZI ZA': DEPTH, DN: ['DN'], D: ['D'], Q: ['Q'], V: ['V'] },
    G81: { 'ZI ZA': DEPTH, V: ['V'] }, G82: { 'ZI ZA': DEPTH, D: ['D'], V: ['V'] }, G83: { 'ZI ZA': DEPTH, D: ['D'], V: ['V'] },
    G84: { 'ZI ZA': DEPTH, F: ['F'], M: ['M'], V: ['V'] }, G85: { 'ZI ZA': DEPTH, V: ['V'] }, G86: { 'ZI ZA': DEPTH, V: ['V'] },
    G92: { S: ['S'] }, G96: { S: ['S'] }, T: { T: ['T'], M6: ['M'] }, M6: { T: ['T'] }
  };

  /* Kurzbeschreibung einzelner Adressen und Zeichen (Tastenhilfe bei langem Drücken) */
  const ADDR = {
    G: 'Wegbedingung – danach die Nummer, z. B. G1. Legt fest, wie verfahren oder was eingestellt wird.',
    M: 'Zusatzfunktion – Spindel, Kühlmittel, Werkzeugwechsel, Programmende.',
    N: 'Satznummer. Freiwillig, aber nötig als Sprungziel für G23.',
    X: 'Koordinate in X (G90 absolut, G91 inkremental).', Y: 'Koordinate in Y (G90 absolut, G91 inkremental).', Z: 'Koordinate in Z (G90 absolut, G91 inkremental). Bei Zyklusaufrufen: Materialoberfläche.',
    XA: 'X immer absolut, unabhängig von G90/G91. Bei G59: Verschiebung absolut.', YA: 'Y immer absolut, unabhängig von G90/G91.', ZA: 'Z immer absolut. In Zyklen: Tiefe absolut.',
    XI: 'X immer inkremental, unabhängig von G90/G91.', YI: 'Y immer inkremental.', ZI: 'Z immer inkremental. In Zyklen: Tiefe ab Materialoberfläche.',
    I: 'Kreismittelpunkt in X, inkremental vom Startpunkt. Bei Polarbefehlen: Pol inkremental.', J: 'Kreismittelpunkt in Y, inkremental vom Startpunkt.', K: 'Kreismittelpunkt in Z (Ebenen G18/G19).',
    IA: 'Kreismittelpunkt bzw. Pol in X, absolut.', JA: 'Kreismittelpunkt bzw. Pol in Y, absolut.', KA: 'Kreismittelpunkt in Z, absolut.',
    R: 'Radius: Kreisbogen (G2/G3), Kreistasche (G73) oder Lochkreis (G77).', RN: 'Rundung (+) bzw. Fase (−) zum nächsten Konturelement.',
    RP: 'Polarradius bzw. Radius der Nutmitte (G75).', AP: 'Polarwinkel absolut bzw. Endwinkel.', AI: 'Winkel inkremental bzw. Teilungswinkel (G77).',
    AS: 'Anstiegswinkel der Geraden bzw. Richtung des Bohrbilds (G76).', AO: 'Öffnungswinkel eines Kreisbogens.', AR: 'Drehung der Zyklusgeometrie beim Aufruf (G79).', AN: 'Startwinkel (G75, G77).',
    D: 'Länge der Geraden (G1), Zustellung in Zyklen oder Punktabstand (G76).', DL: 'Länge der An-/Abfahrgeraden (G45).', RR: 'Radius der An-/Abfahrbewegung (G46, G47).', WV: 'Sicherheits- bzw. Rückzugsebene beim An-/Abfahren.',
    F: 'Vorschub in mm/min (G94) bzw. mm/U (G95). Bei G84: Gewindesteigung.', S: 'Drehzahl in 1/min (G97) bzw. Schnittgeschwindigkeit in m/min (G96).',
    T: 'Werkzeugnummer aus der Werkzeugtabelle, eingewechselt mit M6.', TC: 'Korrekturspeicher des Werkzeugs.', TR: 'Korrekturwert für den Werkzeugradius.', TL: 'Korrekturwert für die Werkzeuglänge.',
    H: 'Anzahl (G22, G23), Bearbeitungsart in Zyklen (1, 4, 14) oder Reihenfolge bei G14.', L: 'Nummer des Unterprogramms (G22).', O: 'Anzahl der Punkte (G76, G77) bzw. Anfahrart O1/O2 bei der Radiuskorrektur.',
    U: 'Verweilzeit in Sekunden.', V: 'Sicherheitsabstand über der Materialoberfläche (Zyklen).', W: 'Rückzugsebene absolut (Zyklen).', E: 'Eintauch- bzw. Rückzugsvorschub in Zyklen.',
    WA: 'Drehwinkel absolut (G58, G59) bzw. Stufentiefe (G72–G75, QM2).', WI: 'Drehwinkel inkremental (G58, G59).',
    LP: 'Länge der Tasche bzw. Nut.', BP: 'Breite der Tasche bzw. Nut.', AK: 'Aufmaß am Rand.', AL: 'Aufmaß am Boden.', EP: 'Bezugspunkt der Zyklusgeometrie (0 Mitte, 1 Ecke bzw. Bogenmittelpunkt).',
    RZ: 'Zapfenradius (G73) bzw. Verrundungsradius des Zapfens (G72).', LZ: 'Länge des zentrischen Zapfens (G72).', BZ: 'Breite des zentrischen Zapfens (G72).',
    HA: 'Zapfenhöhe absolut (Z der Zapfenoberkante).', HI: 'Zapfenhöhe inkremental ab Taschenboden.', QM: 'Bearbeitungsauswahl: QM1 ohne Stufen, QM2 mit Stufen, QM−1 Fasen.',
    BA: 'Stufenbreite am Taschenrand (mit QM2).', CB: 'Fasenbreite an den Oberkanten (mit QM−1).', CM: 'Arbeitsbereichsmitte des Faswerkzeugs in Prozent der Schneide.', RM: 'Mindestradius der Schruppbewegungen in % des Fräserdurchmessers.',
    DN: 'Nenndurchmesser des Innengewindes (G88).', BG: 'Bewegungsrichtung des Fräsers: BG2 im Uhrzeigersinn, BG3 gegen den Uhrzeigersinn (G87, G88).',
 Q: 'Art des Bohrbilds bei G76 (Q1 Rahmen, Q2 Gitter), G77 (Q1 mitdrehen) bzw. Gewinderillen des Fräsers (G88).', DI: 'Abstand in der zweiten Richtung (G76 Gitter).', OI: 'Anzahl in der zweiten Richtung bzw. Anzahl Kreise.',
    RI: 'Radiusabstand der konzentrischen Kreise (G77).', DA: 'Anbohrtiefe (G82, G83).', DR: 'Reduzierwert der Zustellung (G82, G83).', DM: 'Mindestzustellung (G82, G83).', VB: 'Rückzugsbetrag beim Spanbrechen (G82).',
    '(': 'Kommentar beginnen – alles bis „)“ wird nicht ausgeführt.', ')': 'Kommentar beenden.', ';': 'Kommentar bis zum Zeilenende.', '%': 'Programmkopf, z. B. %100 oder %L10 für ein Unterprogramm.'
  };
  const PRIO = [72, 73, 74, 75, 81, 82, 83, 84, 85, 86, 87, 88, 15, 16, 76, 77, 78, 79, 41, 42, 40, 45, 46, 47, 0, 1, 2, 3, 10, 11, 12, 13, 4, 14, 22, 23, 58, 59, 66, 54, 55, 56, 57, 53, 50, 92, 96, 97, 95, 94, 18, 19, 17, 90, 91, 9, 80];
  function pick(words) {
    const gs = words.filter(w => w.a === 'G').map(w => w.v);
    for (const g of PRIO) if (gs.includes(g)) {
      // G41/G42 mit G45–G47: Anfahrart wichtiger als die Seite
      if ((g === 41 || g === 42 || g === 40) && gs.some(x => x >= 45 && x <= 47) && !words.some(w => w.a === 'X' || w.a === 'Y')) return 'G' + gs.find(x => x >= 45 && x <= 47);
      return 'G' + g;
    }
    if (words.some(w => w.a === 'T')) return 'T';
    const ms = words.filter(w => w.a === 'M').map(w => w.v);
    for (const m of ms) if (H['M' + m]) return 'M' + m;
    if (words.some(w => w.a === 'S' || w.a === 'F')) return 'SF';
    return null;
  }
  return { H, SK, REQ, ADDR, pick };
})();

