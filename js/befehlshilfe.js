/* ===== Befehlshilfe: Parameter, kleine Skizzen und Erkennung des Hauptbefehls eines Satzes =====
   Die Skizzen sind bewusst klein und eigenständig (nicht die großen Zeichnungen der Befehlsübersicht). */
const CMDHELP = (() => {
  const { C, ax, T, M, dot, arrow, ln, svg, rot } = SKZ.h;   // Zeichenhilfen: js/sim/skizze.js (gemeinsam mit Drehen)
  const mill = (x, y, d = 24, c = C.acc) => `<rect x="${x - d / 2}" y="${y - 46}" width="${d}" height="46" rx="3" fill="${C.bfill}" stroke="${C.blue}" stroke-width="1.6"/>${ln(`M${x - d / 2} ${y - 30}l${d} -8M${x - d / 2} ${y - 16}l${d} -8`, C.blue, 1.2)}<rect x="${x - d / 2 - 6}" y="${y - 62}" width="${d + 12}" height="16" rx="3" fill="${C.edge}"/>`;
  const block = (y = 100) => `<rect x="10" y="${y}" width="130" height="${140 - y}" fill="${C.mat}" stroke="${C.edge}"/>`;
  const pocket = (extra = '', island = true) => `<path d="M22 30H112Q128 30 128 46V104Q128 120 112 120H38L22 104Z" fill="${C.fill}" stroke="${C.ink}" stroke-width="2.4"/>${island ? `<circle cx="96" cy="78" r="15" fill="${C.mat}" stroke="${C.ink}" stroke-width="2"/>` : ''}${extra}`;
  const SK = {
    g4: SKZ.c.dwell, g9: SKZ.c.exact, inch: SKZ.c.inch,
    wwp: svg('Skizze: Werkzeugwechselpunkt anfahren – das Werkzeug fährt im Eilgang vom Werkstück weg', `${block(104)}${mill(48, 98)}${ln('M48 36L118 18', C.red, 2.4, '7 5')}${arrow(118, 18, -14, C.red)}<circle cx="124" cy="16" r="7" fill="#fff" stroke="${C.ink}" stroke-width="2"/>${ln('M117 16h14M124 9v14', C.ink, 1.4)}${M(124, 44, 'WWP', C.blue, 'middle', 12)}${M(96, 74, 'H0 H1 H2', C.grey, 'middle', 11)}`),
    plane: k => svg(`Skizze: Bearbeitungsebene ${k === 17 ? 'XY' : k === 18 ? 'ZX' : 'YZ'}`, `<path d="${k === 17 ? 'M70 96L126 72L84 54L28 78Z' : k === 18 ? 'M70 96L126 72V20L70 44Z' : 'M70 96L28 78V26L70 44Z'}" fill="${C.fill}" stroke="${C.acc}" stroke-width="2"/>${ln('M70 96L134 69', '#ee6262', 2.4)}${ln('M70 96L18 74', '#46b862', 2.4)}${ln('M70 96V16', '#5b9cf0', 2.4)}${T(136, 82, 'X', '#ee6262')}${T(8, 72, 'Y', '#46b862')}${T(76, 18, 'Z', '#5b9cf0')}${M(75, 132, 'G' + k + (k === 17 ? ' XY' : k === 18 ? ' ZX' : ' YZ'), C.acc, 'middle', 14)}`),
    g40: svg('Skizze: Radiuskorrektur aus – der Fräsermittelpunkt fährt auf der programmierten Bahn', `${ln('M10 76H136', C.ink, 3)}${arrow(136, 76, 0, C.ink)}<circle cx="70" cy="76" r="20" fill="${C.fill}" fill-opacity=".7" stroke="${C.acc}" stroke-width="2"/>${dot(70, 76, C.acc, 4)}${T(14, 66, 'Bahn', C.grey)}${M(75, 132, 'Mitte auf der Bahn', C.acc, 'middle', 11)}`),
    zero: svg('Skizze: einstellbarer Nullpunkt – Lage des Werkstücknullpunkts W vom Maschinennullpunkt M aus', `${ln('M10 140H140', C.edge, 1.5)}<rect x="44" y="46" width="88" height="62" fill="${C.mat}" stroke="${C.ink}" stroke-width="1.6"/>${ln('M20 128L44 108', C.blue, 1.6, '4 3')}${arrow(44, 108, -40, C.blue)}<circle cx="20" cy="128" r="7" fill="#fff" stroke="${C.ink}" stroke-width="2"/>${ln('M13 128h14M20 121v14', C.ink, 1.2)}<circle cx="44" cy="108" r="7" fill="#fff" stroke="${C.ink}" stroke-width="2"/>${ln('M37 108h14M44 101v14', C.ink, 1.2)}${T(8, 118, 'M', C.ink)}${T(52, 124, 'W', C.ink)}${ln('M44 108H70', '#ee6262', 2)}${ln('M44 108V84', '#46b862', 2)}${M(88, 30, 'G54…G57', C.acc, 'middle', 13)}`),
    g50: svg('Skizze: Verschiebungen aufheben – zurück zum eingestellten Nullpunkt', `${ln('M14 136H140M14 136V10', C.edge, 1.5)}${dot(14, 136, C.acc, 6)}${T(20, 130, 'W', C.acc)}<g transform="translate(74 82) rotate(-20)">${ln('M0 0H44M0 0V-44', C.edge, 2, '5 4')}</g>${ln('M64 72L84 92M84 72L64 92', C.red, 3)}${ln('M72 84Q40 112 22 128', C.blue, 1.8)}${arrow(22, 128, 140, C.blue)}${M(92, 40, 'G59/G58', C.grey, 'middle', 11)}`),
    g53: svg('Skizze: alle Nullpunkte aufheben – Maße gelten wieder vom Maschinennullpunkt M', `${ln('M10 140H140', C.edge, 1.5)}<rect x="44" y="46" width="88" height="62" fill="${C.mat}" stroke="${C.edge}" stroke-width="1.4"/>${ln('M38 102l12 12M50 102l-12 12', C.red, 2.6)}<circle cx="20" cy="128" r="8" fill="#fff" stroke="${C.ink}" stroke-width="2.2"/>${ln('M12 128h16M20 120v16', C.ink, 1.4)}${ln('M20 128H66', '#ee6262', 2.4)}${ln('M20 128V86', '#46b862', 2.4)}${T(28, 98, 'M', C.ink)}${M(92, 30, 'Maschine', C.acc, 'middle', 13)}`),
    mirror: svg('Skizze: Spiegeln – die Kontur wird an der Achse gespiegelt', `${ln('M75 10V140', C.blue, 1.6, '10 4 2 4')}<path d="M64 40H26V92L52 112H64Z" fill="${C.fill}" stroke="${C.acc}" stroke-width="2.2"/><path d="M86 40H124V92L98 112H86Z" fill="none" stroke="${C.acc}" stroke-width="2.2" stroke-dasharray="6 4"/>${ln('M44 128Q75 140 106 128', C.blue, 1.6)}${arrow(106, 128, -20, C.blue)}${M(82, 20, 'Achse', C.blue, '', 11)}`),
    arcslot: svg('Skizze: Kreisbogennut mit Mittelpunkt, Radius R und Breite BP', `<path d="M22 124A64 64 0 0 1 118 68.6" stroke="${C.ink}" stroke-width="22" stroke-linecap="round" fill="none"/><path d="M22 124A64 64 0 0 1 118 68.6" stroke="${C.fill}" stroke-width="17" stroke-linecap="round" fill="none"/><path d="M22 124A64 64 0 0 1 118 68.6" stroke="${C.acc}" stroke-width="1.4" stroke-dasharray="4 3" fill="none"/>${dot(86, 124, C.blue, 4)}${M(70, 112, 'R', C.blue)}${M(132, 52, 'BP', C.blue, 'middle')}`),
    swivel: svg('Skizze: Schwenken – die Bearbeitungsebene wird um einen Winkel gedreht', `<path d="M18 108L90 108L132 80L60 80Z" fill="${C.mat}" stroke="${C.edge}"/><path d="M28 98L84 62L124 42L68 78Z" fill="${C.fill}" stroke="${C.acc}" stroke-width="2"/>${M(54, 96, 'A/B/C', C.blue, '', 11)}${mill(100, 72, 16)}`),
    point: svg('Skizze: Zyklusaufruf an einem Punkt X Y Z', `${ln('M14 136H140M14 136V10', C.edge, 1.5)}<circle cx="86" cy="62" r="14" fill="${C.fill}" stroke="${C.acc}" stroke-width="2.2"/>${ln('M70 62h32M86 46v32', C.ink, 1.2)}${M(30, 56, 'Y', C.blue)}${M(92, 120, 'X', C.blue)}${M(112, 34, 'G79', C.acc, 'middle')}`),
    cycend: svg('Skizze: Zyklus löschen – nach G80 bohrt der Positioniersatz nicht mehr', `${block(80)}${[34, 74, 114].map((x, i) => `<rect x="${x - 7}" y="80" width="14" height="${i < 2 ? 36 : 0}" fill="#fff"/>`).join('')}${ln('M20 60H130', C.red, 2, '7 5')}${[34, 74].map(x => ln(`M${x} 64V78`, C.acc, 2)).join('')}${ln('M104 60l20 20M124 60l-20 20', C.red, 2.6)}${M(75, 34, 'G80', C.acc, 'middle', 16)}`),
    pocket: svg('Skizze: Konturtasche – Außenkontur mit Insel, Tiefe ZI/ZA', pocket(`${M(52, 76, 'Tasche', C.ink, 'middle', 11)}${M(96, 82, 'Insel', C.ink, 'middle', 9)}`)),
    rough: svg('Skizze: Konturtasche schruppen – parallele Bahnen um Inseln herum', pocket(`${[44, 58, 72, 86, 100].map(y => ln(`M30 ${y}H${y > 60 && y < 96 ? 78 : 120}`, C.acc, 2)).join('')}${[58, 72, 86].map(y => ln(`M114 ${y}H120`, C.acc, 2)).join('')}`)),
    finish: svg('Skizze: Konturtasche schlichten – eine Bahn entlang der Kontur mit Aufmaß weg', pocket(`<path d="M30 38H110Q120 38 120 48V102Q120 112 110 112H42L30 100Z" fill="none" stroke="${C.acc}" stroke-width="2.4" stroke-dasharray="7 4"/><circle cx="96" cy="78" r="23" fill="none" stroke="${C.acc}" stroke-width="2.4" stroke-dasharray="7 4"/>`)),
    contour: svg('Skizze: Kontur beschreiben – Startpunkt und Umlaufrichtung der Kontur', pocket(`${dot(22, 104, C.blue, 5)}${arrow(22, 70, -90, C.blue)}${ln('M22 104V72', C.blue, 2.4)}${M(10, 140, 'G38 … G80', C.blue, '', 11)}`, false)),
    absinc: SKZ.c.absinc('G90', 'G91'),
    rpm: SKZ.c.rpm,
    feed: svg('Skizze: Vorschub – G94 in mm/min, G95 in mm pro Umdrehung', `${block(104)}${mill(36, 98)}${ln('M58 84H130', C.acc, 3)}${arrow(134, 84, 0)}${M(96, 74, 'F', C.acc, 'middle', 15)}${M(140, 26, 'G94 mm/min', C.blue, 'end', 11)}${M(140, 42, 'G95 mm/U', C.blue, 'end', 11)}`),
    vc: svg('Skizze: Schnittgeschwindigkeit vc am Umfang des Fräsers, Drehzahl n', `<circle cx="64" cy="76" r="42" fill="${C.bfill}" stroke="${C.blue}" stroke-width="2"/>${[0, 90, 180, 270].map(a => `<path d="M64 76L${(64 + 42 * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(76 + 42 * Math.sin(a * Math.PI / 180)).toFixed(1)}" stroke="${C.blue}" stroke-width="1"/>`).join('')}${rot(64, 76, 22, true, C.ink)}${ln('M106 76V30', C.acc, 3)}${arrow(106, 26, -90)}${M(114, 46, 'vc', C.acc)}${M(56, 138, 'G96 vc · G97 n', C.blue, 'middle', 11)}`),
    tool: svg('Skizze: Werkzeug aufrufen und wechseln', `<rect x="56" y="14" width="38" height="22" rx="3" fill="${C.edge}"/>${mill(75, 102)}${ln('M110 40C132 56 132 92 104 104', C.acc, 2.4)}${arrow(104, 104, 150)}`),
    m3: SKZ.c.spin(true, 'M3 rechts', 'Spindel im Uhrzeigersinn'),
    m4: SKZ.c.spin(false, 'M4 links', 'Spindel gegen den Uhrzeigersinn'),
    m5: SKZ.c.spinStop,
    m8: SKZ.c.cool(true, 'M8'),
    m9: SKZ.c.cool(false, 'M9'),
    m13: svg('Skizze: Spindel und Kühlmittel gemeinsam schalten', `${SKZ.c.spin(true, 'M13 M14', '').replace(/^<svg[^>]*>|<\/svg>$/g, '')}${[[118, 30], [128, 44], [114, 52]].map(([x, y]) => `<path d="M${x} ${y - 9}q6 8 0 12q-6 -4 0 -12z" fill="#4dabf7"/>`).join('')}${M(12, 24, 'M15 aus', C.red, '', 11)}`),
    halt: SKZ.c.halt,
    sub: SKZ.c.sub,
    rep: SKZ.c.rep,
    end: SKZ.c.end,
    sf: svg('Skizze: Technologiedaten S (Drehzahl bzw. vc) und F (Vorschub)', `${block(104)}${mill(62, 98)}${rot(62, 30, 16, true)}${M(92, 34, 'S', C.acc, '', 16)}${ln('M84 84H130', C.acc, 3)}${arrow(134, 84, 0)}${M(110, 72, 'F', C.acc, 'middle', 16)}`),
    g0: svg('Skizze: Eilgang vom Startpunkt S zum Endpunkt E', `<path d="M14 136H140M14 136V10" ${ax}/><path d="M30 112L118 40" stroke="#e6474d" stroke-width="3" stroke-dasharray="8 6"/>${arrow(118, 40, -39.3, '#e6474d')}${dot(30, 112)}${dot(118, 40)}${T(16, 106, 'S')}${T(122, 38, 'E')}${T(70, 100, 'ohne Vorschub', '#5b6570')}`),
    g1: svg('Skizze: Gerade mit Vorschub vom Startpunkt S zum Endpunkt E, Länge D und Winkel AS', `<path d="M14 136H140M14 136V10" ${ax}/><path d="M30 112L118 40" stroke="#058b8c" stroke-width="3"/>${arrow(118, 40, -39.3)}${dot(30, 112)}${dot(118, 40)}${T(16, 106, 'S')}${T(122, 38, 'E')}${T(66, 106, 'AS', '#1d4f86', 'IBM Plex Mono')}${T(62, 70, 'D', '#1d4f86', 'IBM Plex Mono')}`),
    g2: svg('Skizze: Kreisbogen im Uhrzeigersinn von S nach E um den Mittelpunkt M, I und J vom Startpunkt aus', `<path d="M14 136H140M14 136V10" ${ax}/><path d="M34 116A60 60 0 0 1 94 56" stroke="#058b8c" stroke-width="3" fill="none"/>${arrow(94, 56, 0)}${dot(34, 116)}${dot(94, 56)}${dot(94, 116, '#1d4f86', 4)}${T(22, 110, 'S')}${T(100, 52, 'E')}${T(99, 130, 'M', '#1d4f86')}${T(58, 130, 'I', '#1d4f86', 'IBM Plex Mono')}${T(100, 90, 'J', '#1d4f86', 'IBM Plex Mono')}`),
    g3: svg('Skizze: Kreisbogen gegen den Uhrzeigersinn von S nach E um den Mittelpunkt M, I und J vom Startpunkt aus', `<path d="M14 136H140M14 136V10" ${ax}/><path d="M94 116A60 60 0 0 0 34 56" stroke="#058b8c" stroke-width="3" fill="none"/>${arrow(34, 56, 180)}${dot(94, 116)}${dot(34, 56)}${dot(34, 116, '#1d4f86', 4)}${T(100, 120, 'S')}${T(22, 50, 'E')}${T(22, 130, 'M', '#1d4f86')}${T(62, 130, 'I', '#1d4f86', 'IBM Plex Mono')}${T(40, 90, 'J', '#1d4f86', 'IBM Plex Mono')}`),
    comp: svg('Skizze: Fräserradiuskorrektur, Werkzeug G41 links und G42 rechts der Kontur in Vorschubrichtung', `<path d="M10 76H136" stroke="#1c232b" stroke-width="3"/>${arrow(136, 76, 0, '#1c232b')}<circle cx="60" cy="56" r="18" fill="#d3e1f0" stroke="#1d4f86" stroke-width="2"/><circle cx="96" cy="96" r="18" fill="#fde2cf" stroke="#058b8c" stroke-width="2"/>${T(44, 30, 'G41 links', '#1d4f86', 'IBM Plex Mono')}${T(70, 132, 'G42 rechts', '#046b6c', 'IBM Plex Mono')}${T(12, 68, 'Kontur', '#5b6570')}`),
    lin: svg('Skizze: lineares tangentiales Anfahren mit G45 auf einer Geraden der Länge DL an den ersten Konturpunkt', `<path d="M10 110H140" stroke="#1c232b" stroke-width="3"/><path d="M30 38V108" stroke="#058b8c" stroke-width="2.5" stroke-dasharray="6 4"/><path d="M30 104H86" stroke="#058b8c" stroke-width="3"/>${arrow(86, 104, 0)}${dot(30, 104, '#058b8c', 4)}${dot(92, 110)}${T(52, 142, 'DL', '#1d4f86', 'IBM Plex Mono')}${T(56, 92, 'Konturpunkt', '#5b6570')}${T(14, 30, 'Start', '#5b6570')}`),
    appr: svg('Skizze: tangentiales Anfahren im Viertelkreis G46 und Halbkreis G47 mit Radius RR an den ersten Konturpunkt', `<path d="M10 110H140" stroke="#1c232b" stroke-width="3"/><path d="M40 60A50 50 0 0 0 90 110" stroke="#058b8c" stroke-width="2.5" fill="none" stroke-dasharray="6 4"/><path d="M40 60V30" stroke="#058b8c" stroke-width="2.5" stroke-dasharray="6 4"/>${dot(90, 110)}${dot(40, 60, '#058b8c', 4)}${T(94, 88, 'RR', '#1d4f86', 'IBM Plex Mono')}${T(78, 132, 'Konturpunkt', '#5b6570')}${T(14, 26, 'Start', '#5b6570')}`),
    polar: svg('Skizze: Polarkoordinaten mit Pol, Radius RP und Winkel AP zur X-Achse', `<path d="M14 136H140M14 136V10" ${ax}/><path d="M40 110L112 46" stroke="#058b8c" stroke-width="3"/>${arrow(112, 46, -41.6)}${dot(40, 110, '#1d4f86')}${dot(112, 46)}${T(22, 128, 'Pol', '#1d4f86')}${T(84, 102, 'AP', '#1d4f86', 'IBM Plex Mono')}${T(66, 70, 'RP', '#1d4f86', 'IBM Plex Mono')}`),
    rect: svg('Skizze: Rechtecktasche mit Länge LP, Breite BP und Eckenradius RN, Bezugspunkt Mitte', `<rect x="20" y="36" width="110" height="74" rx="14" fill="#fde2cf" stroke="#058b8c" stroke-width="2.5"/>${dot(75, 73, '#1d4f86', 4)}${T(66, 142, 'LP', '#1d4f86', 'IBM Plex Mono')}${T(124, 28, 'BP', '#1d4f86', 'IBM Plex Mono')}${T(24, 30, 'RN', '#1d4f86', 'IBM Plex Mono')}${T(80, 70, 'EP0', '#5b6570', 'IBM Plex Mono')}`),
    circ: svg('Skizze: Kreistasche mit Radius R, Bezugspunkt Mittelpunkt', `<circle cx="75" cy="72" r="52" fill="#fde2cf" stroke="#058b8c" stroke-width="2.5"/>${dot(75, 72, '#1d4f86', 4)}${T(98, 52, 'R', '#1d4f86', 'IBM Plex Mono')}${T(50, 92, 'Mitte', '#5b6570')}`),
    slot: svg('Skizze: Nut mit runden Enden, Länge LP und Breite BP', `<rect x="18" y="52" width="114" height="40" rx="20" fill="#fde2cf" stroke="#058b8c" stroke-width="2.5"/>${dot(75, 72, '#1d4f86', 4)}${T(66, 130, 'LP', '#1d4f86', 'IBM Plex Mono')}${T(122, 44, 'BP', '#1d4f86', 'IBM Plex Mono')}`),
    drill: svg('Skizze: Bohrzyklus, Sicherheitsabstand V über der Oberfläche, Tiefe ZI ab Oberfläche bzw. ZA absolut, Rückzugsebene W', `<rect x="10" y="62" width="130" height="80" fill="#e6e9ed" stroke="#9aa3ad"/><rect x="62" y="62" width="26" height="56" fill="#fff"/><path d="M62 118L75 132L88 118" fill="#fff"/><path d="M75 14V128" stroke="#058b8c" stroke-width="2.5" stroke-dasharray="6 4"/><path d="M100 46H140" stroke="#1d4f86" stroke-width="1.4" stroke-dasharray="3 3"/>${T(118, 12, 'W', '#1d4f86', 'IBM Plex Mono')}${T(122, 42, 'V', '#1d4f86', 'IBM Plex Mono')}${T(30, 100, 'ZI', '#1d4f86', 'IBM Plex Mono')}`),
    holes: svg('Skizze: Lochkreis mit Mittelpunkt IA JA, Radius R, Startwinkel AN und Teilungswinkel AI', `<circle cx="75" cy="75" r="50" fill="none" stroke="#9aa3ad" stroke-dasharray="4 3"/>${[0, 60, 120, 180, 240, 300].map(a => `<circle cx="${(75 + 50 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(75 - 50 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="8" fill="#fde2cf" stroke="#058b8c" stroke-width="2"/>`).join('')}${dot(75, 75, '#1d4f86', 4)}${T(92, 70, 'R', '#1d4f86', 'IBM Plex Mono')}${T(44, 92, 'IA JA', '#1d4f86', 'IBM Plex Mono')}${T(96, 58, 'AI', '#1d4f86', 'IBM Plex Mono')}`),
    grid: svg('Skizze: Bohrbild auf einer Geraden, erster Punkt X Y, Richtung AS, Abstand D und Anzahl O', `<path d="M14 136H140M14 136V10" ${ax}/>${[0, 1, 2, 3].map(k => `<circle cx="${30 + k * 30}" cy="${110 - k * 18}" r="8" fill="#fde2cf" stroke="#058b8c" stroke-width="2"/>`).join('')}<path d="M30 110L120 56" stroke="#1d4f86" stroke-dasharray="4 3"/>${T(18, 130, 'X Y', '#1d4f86', 'IBM Plex Mono')}${T(56, 84, 'D', '#1d4f86', 'IBM Plex Mono')}${T(98, 42, 'O = 4', '#1d4f86', 'IBM Plex Mono')}`),
    shift: svg('Skizze: Nullpunktverschiebung G59 um XA YA und Drehung WA', `<path d="M14 136H140M14 136V10" ${ax}/>${T(20, 26, 'W', '#5b6570')}<g transform="translate(70 96) rotate(-25)"><path d="M0 0H52M0 0V-52" stroke="#058b8c" stroke-width="2.5"/></g>${dot(70, 96, '#058b8c')}${T(34, 128, 'XA YA', '#1d4f86', 'IBM Plex Mono')}${T(114, 90, 'WA', '#1d4f86', 'IBM Plex Mono')}`),
    helix: svg('Skizze: Schraubenlinie des Fräsers in der Bohrung, Zustellung D je Umlauf, Bohrungsradius R bzw. Nenndurchmesser DN', `<rect x="10" y="30" width="130" height="112" fill="#e6e9ed" stroke="#9aa3ad"/><rect x="40" y="30" width="70" height="96" fill="#fff"/><path d="M40 30V126H110V30" stroke="#1c232b" stroke-width="1.5" fill="none"/>${[0, 1, 2, 3].map(k => `<path d="M48 ${40 + k * 20}Q75 ${52 + k * 20} 102 ${46 + k * 20}" stroke="#058b8c" stroke-width="2.5" fill="none"/><path d="M102 ${46 + k * 20}Q75 ${40 + k * 20} 48 ${60 + k * 20}" stroke="#058b8c" stroke-width="1.5" stroke-dasharray="3 3" fill="none"/>`).join('')}${T(124, 62, 'D', '#1d4f86', 'IBM Plex Mono')}${T(62, 12, 'R · DN', '#1d4f86', 'IBM Plex Mono')}`)
  };
  const H = {
    G0: { t: 'G0 · Eilgang', sk: 'g0', p: [['X Y Z', 'Zielpunkt (G90 absolut, G91 inkremental)'], ['XA XI …', 'einzelne Achse absolut bzw. inkremental']], n: 'Nur außerhalb des Materials verfahren. Keine Positionierlogik (PAL 2020): erst X/Y, dann Z in eigenen Sätzen.' },
    G1: { t: 'G1 · Gerade mit Vorschub', sk: 'g1', p: [['X Y Z', 'Endpunkt'], ['D', 'Länge der Geraden'], ['AS', 'Anstiegswinkel zur X-Achse'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element'], ['F', 'Vorschub in mm/min']], n: 'Nach PAL sind alle Adressen optional. G1 ist der Einschaltzustand.' },
    G2: { t: 'G2 · Kreis im Uhrzeigersinn', sk: 'g2', p: [['X Y', 'Endpunkt'], ['I J', 'Mittelpunkt, inkremental vom Startpunkt'], ['IA JA', 'Mittelpunkt absolut'], ['R', 'Radius statt I/J (R− für Bogen > 180°)'], ['AO', 'Öffnungswinkel'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element'], ['AS', 'Anstiegswinkel der Verfahrstrecke']], n: 'Mittelpunkt über I/J, IA/JA, R oder AO – eine Angabe ist nötig. Mit Z zusätzlich: Schraubenlinie.' },
    G3: { t: 'G3 · Kreis gegen den Uhrzeigersinn', sk: 'g3', p: [['X Y', 'Endpunkt'], ['I J', 'Mittelpunkt, inkremental vom Startpunkt'], ['IA JA', 'Mittelpunkt absolut'], ['R', 'Radius statt I/J (R− für Bogen > 180°)'], ['AO', 'Öffnungswinkel'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element'], ['AS', 'Anstiegswinkel der Verfahrstrecke']], n: 'Mittelpunkt über I/J, IA/JA, R oder AO – eine Angabe ist nötig. Mit Z zusätzlich: Schraubenlinie.' },
    G4: { t: 'G4 · Verweilzeit', p: [['U', 'Verweilzeit in Sekunden (mit O2: in Umdrehungen)'], ['O1 / O2', 'U in Sekunden oder in Umdrehungen']] },
    G9: { t: 'G9 · Genauhalt', p: [], n: 'Satzweise wirksam; im Simulator ohne sichtbare Wirkung.' },
    G10: { t: 'G10 · Eilgang polar', sk: 'polar', p: [['RP', 'Polradius'], ['AP', 'Polarwinkel absolut'], ['AI', 'Polarwinkel inkremental'], ['IA JA', 'Pol absolut'], ['I J', 'Pol inkremental zur Position'], ['Z ZA', 'Z-Koordinate der Anfahrt']] },
    G11: { t: 'G11 · Gerade polar', sk: 'polar', p: [['RP', 'Polradius'], ['AP', 'Polarwinkel absolut'], ['AI', 'Polarwinkel inkremental'], ['IA JA', 'Pol absolut'], ['I J', 'Pol inkremental zur Position'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element']] },
    G12: { t: 'G12 · Kreis polar im Uhrzeigersinn', sk: 'polar', p: [['AP', 'Endwinkel absolut'], ['AI', 'Winkel inkremental'], ['RP', 'Polarradius'], ['IA JA', 'Pol = Kreismittelpunkt'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element']] },
    G13: { t: 'G13 · Kreis polar gegen Uhrzeigersinn', sk: 'polar', p: [['AP', 'Endwinkel absolut'], ['AI', 'Winkel inkremental'], ['RP', 'Polarradius'], ['IA JA', 'Pol = Kreismittelpunkt'], ['RN', 'Rundung (+) / Fase (−) zum nächsten Element']] },
    G14: { t: 'G14 · Werkzeugwechselpunkt anfahren', p: [['H0', 'alle Achsen gleichzeitig'], ['H1', 'erst Z, dann X/Y (Standard)'], ['H2', 'erst X/Y, dann Z']] },
    G17: { t: 'G17 · Ebene XY', p: [], n: 'Radiuskorrektur, RN und Polarkoordinaten wirken nur in G17.' },
    G18: { t: 'G18 · Ebene ZX', p: [['K I', 'Kreismittelpunkt in Z/X']] },
    G19: { t: 'G19 · Ebene YZ', p: [['J K', 'Kreismittelpunkt in Y/Z']] },
    G22: { t: 'G22 · Unterprogramm aufrufen', p: [['L', 'Nummer des Unterprogramms (%L…)'], ['H', 'Anzahl der Durchläufe']], n: 'Das Unterprogramm beginnt mit %L… und endet mit M17.' },
    G23: { t: 'G23 · Programmteil wiederholen', p: [['N', 'Startsatznummer'], ['N', 'Endsatznummer'], ['H', 'Anzahl der Wiederholungen']] },
    G40: { t: 'G40 · Radiuskorrektur aus', p: [['X Y', 'Punkt nach Abwahl'], ['G45 G46 G47', 'tangential abfahren'], ['WV', 'Rückzugsebene beim Abfahren']] },
    G41: { t: 'G41 · Werkzeug links der Kontur', sk: 'comp', p: [['X Y', 'erster Konturpunkt'], ['Z', 'Frästiefe'], ['G45 DL', 'Anfahren auf Gerade der Länge DL'], ['G46 RR', 'Anfahren im Viertelkreis'], ['G47 RR', 'Anfahren im Halbkreis'], ['WV', 'Sicherheitsebene'], ['O1 / O2', 'erst zustellen / Zustellung beim Anfahren'], ['TR', 'Korrekturwert zum Werkzeugradius']], n: 'Gleichlauf: außen im Uhrzeigersinn, innen gegen den Uhrzeigersinn.' },
    G42: { t: 'G42 · Werkzeug rechts der Kontur', sk: 'comp', p: [['X Y', 'erster Konturpunkt'], ['Z', 'Frästiefe'], ['G45 DL', 'Anfahren auf Gerade der Länge DL'], ['G46 RR', 'Anfahren im Viertelkreis'], ['G47 RR', 'Anfahren im Halbkreis'], ['WV', 'Sicherheitsebene'], ['O1 / O2', 'erst zustellen / Zustellung beim Anfahren'], ['TR', 'Korrekturwert zum Werkzeugradius']], n: 'Gegenlauf: außen gegen den Uhrzeigersinn.' },
    G45: { t: 'G45 · tangential auf Gerade', sk: 'lin', p: [['DL', 'Länge der An-/Abfahrgeraden'], ['X Y Z', 'Konturpunkt'], ['O', 'Zustellbewegung'], ['WV', 'Sicherheits- bzw. Rückzugsebene']] },
    G46: { t: 'G46 · tangential im Viertelkreis', sk: 'appr', p: [['RR', 'Radius der Fräsermittelpunktsbahn'], ['X Y', 'erster Konturpunkt'], ['Z', 'Frästiefe'], ['WV', 'Sicherheits- bzw. Rückzugsebene'], ['O1 / O2', 'erst zustellen / Zustellung beim Anfahren']] },
    G47: { t: 'G47 · tangential im Halbkreis', sk: 'appr', p: [['RR', 'Radius der Fräsermittelpunktsbahn'], ['X Y', 'erster Konturpunkt'], ['Z', 'Frästiefe'], ['WV', 'Sicherheits- bzw. Rückzugsebene']] },
    G50: { t: 'G50 · Verschiebungen aufheben', p: [], n: 'Hebt G58/G59 (Verschiebung und Drehung) auf.' },
    G53: { t: 'G53 · alle Nullpunkte aufheben', p: [], n: 'Danach gilt das Maschinenkoordinatensystem.' },
    G54: { t: 'G54 · einstellbarer Nullpunkt', p: [], n: 'Werte stehen in der Nullpunkttabelle (Rohteil / Nullpunkt).' },
    G58: { t: 'G58 · Verschiebung polar', sk: 'shift', p: [['RP AP', 'Verschiebung polar'], ['ZI ZA', 'Verschiebung in Z'], ['WI WA', 'Drehung inkremental / absolut']] },
    G59: { t: 'G59 · Verschiebung und Drehung', sk: 'shift', p: [['XA YA ZA', 'Verschiebung absolut zum Nullpunkt'], ['XI YI ZI', 'Verschiebung inkremental'], ['WA', 'Drehung absolut (Grad)'], ['WI', 'Drehung inkremental']] },
    G66: { t: 'G66 · Spiegeln', p: [['X', 'an der Y-Achse spiegeln (X wird negativ)'], ['Y', 'an der X-Achse spiegeln']], n: 'G66 ohne Adresse hebt das Spiegeln auf.' },
    G72: { t: 'G72 · Rechtecktasche', sk: 'rect', p: [['LP BP', 'Länge / Breite'], ['RN', 'Eckenradius'], ['ZI ZA', 'Tiefe ab Oberfläche / absolut'], ['D', 'Zustellung je Schnitt'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['AK AL', 'Aufmaß Rand / Boden'], ['EP', 'Setzpunkt: 0 Mitte (Standard), 1 rechts oben, 2 links oben, 3 links unten, 4 rechts unten'], ['H', '1 Schruppen, 4 Schlichten, 14 beides'], ['E', 'Eintauchvorschub'], ['LZ BZ', 'Länge / Breite des zentrischen Zapfens'], ['RZ', 'Verrundungsradius des Zapfens'], ['HA HI', 'Zapfenhöhe absolut / ab Taschenboden (≤ Materialoberfläche)'], ['QM', 'Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen'], ['BA WA', 'Stufenbreite / Stufentiefe (mit QM2)'], ['CB', 'Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)'], ['CM', 'Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50) – bei flachen Taschen klein wählen, sonst fräst die Spitze in den Boden'], ['RM', 'Mindestradius der Schruppbahnen in % des Fräserdurchmessers']], n: 'Aufruf mit G79 X Y Z (Z = Oberfläche).' },
    G73: { t: 'G73 · Kreistasche', sk: 'circ', p: [['R', 'Taschenradius'], ['RZ', 'Zapfenradius (Ringnut)'], ['ZI ZA', 'Tiefe ab Oberfläche / absolut'], ['D', 'Zustellung je Schnitt'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['AK AL', 'Aufmaß Rand / Boden'], ['E', 'Eintauchvorschub'], ['H', '1 Schruppen, 4 Schlichten, 14 beides'], ['HA HI', 'Zapfenhöhe absolut / ab Taschenboden'], ['QM', 'Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen'], ['BA WA', 'Stufenbreite / Stufentiefe (mit QM2)'], ['CB', 'Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)'], ['CM', 'Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50) – bei flachen Taschen klein wählen, sonst fräst die Spitze in den Boden'], ['RM', 'Mindestradius der Schruppbahnen in % des Fräserdurchmessers']], n: 'Aufruf mit G79 X Y Z am Mittelpunkt.' },
    G74: { t: 'G74 · Nut', sk: 'slot', p: [['LP BP', 'Länge / Breite'], ['ZI ZA', 'Tiefe ab Oberfläche / absolut'], ['D', 'Zustellung je Schnitt'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['AK AL', 'Aufmaß Rand / Boden'], ['E', 'Eintauchvorschub'], ['EP', 'Setzpunkt: 3 linker Bogenmittelpunkt (Standard), 0 Mitte, 1 rechter Bogenmittelpunkt'], ['H', '1 Schruppen, 4 Schlichten, 14 beides'], ['QM', 'Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen'], ['BA WA', 'Stufenbreite / Stufentiefe (mit QM2)'], ['CB', 'Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)'], ['CM', 'Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50) – bei flachen Taschen klein wählen, sonst fräst die Spitze in den Boden'], ['RM', 'Mindestradius der Schruppbahnen in % des Fräserdurchmessers']] },
    G75: { t: 'G75 · Kreisbogennut', p: [['BP', 'Nutbreite'], ['RP', 'Radius der Nutmitte'], ['AN', 'Startwinkel'], ['AO AP', 'Öffnungswinkel / Endwinkel'], ['ZI ZA', 'Tiefe ab Oberfläche / absolut'], ['D', 'Zustellung je Schnitt'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['AK AL', 'Aufmaß Rand / Boden'], ['H', '1 Schruppen, 4 Schlichten, 14 beides'], ['E', 'Eintauchvorschub'], ['QM', 'Bearbeitungsauswahl: 1 ohne Stufen (Standard), 2 mit Stufen, −1 Fasen'], ['BA WA', 'Stufenbreite / Stufentiefe (mit QM2)'], ['CB', 'Fasenbreite (mit QM−1, Fas- oder Zentrierwerkzeug)'], ['CM', 'Arbeitspunkt auf der Schneide des Faswerkzeugs in % (Standard 50) – bei flachen Taschen klein wählen, sonst fräst die Spitze in den Boden'], ['RM', 'Mindestradius der Schruppbahnen in % des Fräserdurchmessers'], ['EP', 'Setzpunkt: EP0 Kreismitte (Standard) · EP1 Nutanfang · EP3 Nutende']] },
    G87: { t: 'G87 · Bohrfräsen', sk: 'helix', p: [['ZI ZA', 'Bohrungstiefe ab Oberfläche / absolut'], ['R', 'Radius der Bohrung'], ['D', 'Zustellung pro Schraubenlinie (Helix-Steigung)'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['BG', 'BG2 im Uhrzeigersinn, BG3 gegen den Uhrzeigersinn (ohne: BG3)'], ['W', 'Rückzugsebene absolut']], n: 'Der Fräser fährt auf einer Schraubenlinie in die Tiefe und am Grund einen Vollkreis. Aufruf mit G79 am Bohrungsmittelpunkt.' },
    G88: { t: 'G88 · Innengewindefräsen', sk: 'helix', p: [['ZI ZA', 'Gewindetiefe'], ['DN', 'Nenndurchmesser des Gewindes'], ['D', 'Steigung: D+ von oben nach unten, D− von unten nach oben'], ['Q', 'Anzahl der Gewinderillen am Fräser'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['BG', 'BG2 im Uhrzeigersinn, BG3 gegen den Uhrzeigersinn'], ['W', 'Rückzugsebene absolut']], n: 'Rechtsgewinde: BG2 mit D+ oder BG3 mit D−. Linksgewinde: BG2 mit D− oder BG3 mit D+. Kernloch vorher bohren.' },
    G15: { t: 'G15 · Schwenken mit maschinenfesten Raumwinkeln', p: [['AM', 'Drehwinkel um die X-Achse des Maschinenkoordinatensystems'], ['BM', 'Drehwinkel um die Y-Achse des Maschinenkoordinatensystems'], ['CM', 'Drehwinkel um die Z-Achse des Maschinenkoordinatensystems']], n: 'Gedreht wird um den aktuellen Nullpunkt (z. B. nach G59). G15 ohne Winkel setzt das Schwenken zurück.' },
    G16: { t: 'G16 · Inkrementale Drehung der aktuellen Ebene', p: [['AR', 'Drehung um die X-Achse des aktuellen Koordinatensystems'], ['BR', 'Drehung um die Y-Achse des aktuellen Koordinatensystems'], ['CR', 'Drehung um die Z-Achse des aktuellen Koordinatensystems']], n: 'Mehrere G16 setzen aneinander auf. Zurücksetzen mit G15.' },
    G76: { t: 'G76 · Zyklus auf Gerade / Gitter', sk: 'grid', p: [['AS', 'Winkel der Geraden zur X-Achse'], ['D', 'Abstand der Aufrufpunkte'], ['O', 'Anzahl der Aufrufpunkte'], ['X Y Z', 'erster Punkt, Z = Oberfläche (ohne: aktuelle Position)'], ['AR', 'Drehwinkel des Objekts'], ['Q1 Q2', 'Rahmen / Gitter mit DI AI OI']] },
    G77: { t: 'G77 · Zyklus auf Lochkreis', sk: 'holes', p: [['IA JA', 'Mittelpunkt (ohne: aktuelle Position)'], ['R', 'Lochkreisradius'], ['AN', 'Startwinkel (ohne: 0°)'], ['O', 'Anzahl der Aufrufpunkte'], ['AI AP', 'Segmentwinkel / Endwinkel'], ['Z', 'Materialoberfläche'], ['RI', 'Radiusinkrement konzentrischer Kreise'], ['OI', 'Anzahl konzentrischer Kreise'], ['H1 H2 H3', 'Rückfahrposition: Sicherheitsebene · Rückzugsebene · auf dem Teilkreis'], ['FP', 'Positioniervorschub bei H3'], ['Q1', 'Zyklusgeometrie mitdrehen']] },
    G78: { t: 'G78 · Zyklus an Polarpunkt', sk: 'polar', p: [['IA JA', 'Pol (I J inkremental)'], ['RP AP', 'Polarradius / Polarwinkel'], ['Z', 'Oberfläche (ohne: aktuelle Position)'], ['AR', 'Drehwinkel']] },
    G79: { t: 'G79 · Zyklus an einem Punkt', p: [['X Y', 'Bezugspunkt der Geometrie'], ['Z', 'Materialoberfläche (ohne: aktuelle Position)'], ['AR', 'Drehung der Zyklusgeometrie']], n: 'Nach PAL sind alle Adressen optional.' },
    G80: { t: 'G80 · Zyklus löschen / Konturbeschreibung abschließen', p: [], n: 'Löscht die Zyklusdefinition. Nach G38 schließt G80 die Konturbeschreibung ab.' },
    G34: { t: 'G34 · Konturtasche eröffnen', p: [['ZI ZA', 'Tiefe der Tasche ab Oberfläche / absolut'], ['AK', 'Aufmaß Rand'], ['AL', 'Aufmaß Boden'], ['T D', 'Vorbohren: Bohrer und Zustelltiefe (optional)'], ['DM DR VB', 'Vorbohren: kleinste Zustellung, Reduzierwert, Abstand zum Bohrgrund'], ['U O', 'Vorbohren: Verweilzeit und ihre Einheit']], n: 'Danach G35 (Schruppen), optional G37 (Schlichten), dann G38 … G80 und der Aufruf G39.' },
    G35: { t: 'G35 · Konturtasche schruppen', p: [['T', 'Schruppwerkzeug'], ['D', 'größte Zustelltiefe ab Materialoberfläche'], ['RM', 'kleinster Radius der Schruppbahnen in % von Ø'], ['S', 'Drehzahl / Schnittgeschwindigkeit'], ['F', 'Vorschub beim Fräsen'], ['E', 'Eintauchvorschub (Standard E = F)']] },
    G36: { t: 'G36 · Konturtasche Restschruppen', p: [['T', 'kleineres Werkzeug'], ['RM', 'kleinster Radius der Schruppbahnen in % von Ø'], ['D', 'Zustelltiefe'], ['S F E', 'Drehzahl, Vorschub, Eintauchvorschub']], n: 'Im Simulator nicht umgesetzt.' },
    G37: { t: 'G37 · Konturtasche schlichten', p: [['T', 'Schlichtwerkzeug'], ['D', 'größte Zustelltiefe am Rand (optional)'], ['H4', 'Aufmaß abfräsen – erst Rand, dann Boden'], ['QM', 'QM1 Schlichten · QM-1 Fasen (CB) · QM2 Stufe (BA, WA)'], ['RM', 'kleinster Radius der Boden-Schlichtbahnen in % von Ø'], ['EC', 'Anzahl der Leerschnitte'], ['S F E', 'Drehzahl, Vorschub, Eintauchvorschub']] },
    G38: { t: 'G38 · Kontur beschreiben', p: [['H', 'H1 Tasche · H2 Insel · H3 Tasche in einer Insel']], n: 'Danach der Startpunkt mit G0, die Kontur mit G1/G2/G3 (RN möglich) zurück zum Start, Abschluss mit G80.' },
    G39: { t: 'G39 · Konturtasche aufrufen', p: [['ZA ZI', 'Materialoberfläche'], ['V', 'Sicherheitsabstand über der Materialoberfläche']], n: 'Bearbeitet wird, was mit G35 (Schruppen) und G37 (Schlichten) festgelegt ist.' },
    G51: { t: 'G51 · Nullpunkt setzen', p: [['G54 … G57', 'welcher Nullpunkt'], ['X Y Z', 'Lage von W, gemessen vom Maschinennullpunkt M']], n: 'Gilt für das laufende Programm; die Nullpunkttabelle bleibt unverändert.' },
    G70: { t: 'G70 · Maße in Zoll', p: [], n: 'Alle Längen und Vorschübe gelten in Zoll (1 Zoll = 25,4 mm), bis G71 kommt.' },
    G71: { t: 'G71 · Maße in Millimeter', p: [], n: 'Grundeinstellung: alle Maße in mm.' },
    G81: { t: 'G81 · Bohren', sk: 'drill', p: [['ZI ZA', 'Bohrtiefe ab Oberfläche / absolut'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['F', 'Vorschub']], n: 'Aufruf mit G79, G76 oder G77.' },
    G82: { t: 'G82 · Tiefbohren mit Spanbruch', sk: 'drill', p: [['ZI ZA', 'Bohrtiefe ab Oberfläche / absolut'], ['D', 'Zustellung'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['DR DM', 'Reduzierwert / Mindestzustellung'], ['DA', 'Anbohrtiefe'], ['E', 'Anbohrvorschub'], ['VB', 'Rückzug nach jeder Zustellung (Voreinstellung 1 mm)'], ['U', 'Verweilzeit am Bohrgrund']] },
    G83: { t: 'G83 · Tiefbohren mit Entspanen', sk: 'drill', p: [['ZI ZA', 'Bohrtiefe ab Oberfläche / absolut'], ['D', 'Zustellung'], ['V', 'Sicherheitsabstand über der Oberfläche'], ['W', 'Rückzugsebene absolut'], ['DR DM', 'Reduzierwert / Mindestzustellung'], ['DA', 'Anbohrtiefe'], ['E', 'Anbohrvorschub'], ['VB', 'Sicherheitsabstand zum Bohrgrund']] },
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
    T: { t: 'T · Werkzeug', p: [['T', 'Werkzeugnummer aus der Werkzeugtabelle'], ['M6', 'Werkzeug einwechseln'], ['TC', 'Korrekturspeicher-Nummer'], ['TR', 'Werkzeugradius inkrementell verändern (TR0.5: 0,5 mm Aufmaß am Rand)'], ['TL', 'Werkzeuglänge inkrementell verändern (TL0.1: 0,1 mm Aufmaß am Boden)']], n: 'Nach PAL 2020: T… M6 in einem eigenen Satz, Schnittdaten im nächsten Satz. T ohne M6 wählt nur vor. T0 M6 legt das Werkzeug ab. TR und TL gelten bis zum nächsten Werkzeugwechsel oder TC, außer sie stehen dort wieder mit dabei.' },
    M3: { t: 'M3 · Spindel rechts', p: [['S', 'Drehzahl']] }, M4: { t: 'M4 · Spindel links', p: [['S', 'Drehzahl']] },
    M5: { t: 'M5 · Spindel aus', p: [] }, M6: { t: 'M6 · Werkzeugwechsel', p: [['T', 'Werkzeugnummer']] },
    M8: { t: 'M8 · Kühlmittel an', p: [] }, M9: { t: 'M9 · Kühlmittel aus', p: [] },
    M13: { t: 'M13 · Spindel rechts + Kühlmittel', p: [['S', 'Drehzahl']] }, M14: { t: 'M14 · Spindel links + Kühlmittel', p: [['S', 'Drehzahl']] },
    M15: { t: 'M15 · Spindel und Kühlmittel aus', p: [] },
    M0: { t: 'M0 · programmierter Halt', p: [], n: 'Weiter mit Zyklus-Start.' }, M1: { t: 'M1 · wahlweiser Halt', p: [] },
    M17: { t: 'M17 · Unterprogrammende', p: [] }, M30: { t: 'M30 · Programmende', p: [] },
    M60: { t: 'M60 · konstanter Vorschub', p: [], n: 'Grundeinstellung: der Vorschub wird an Ecken und Bögen nicht angepasst.' },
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
    G34: { 'ZI ZA': DEPTH }, G35: { T: ['T'], D: ['D'] }, G36: { T: ['T'], D: ['D'] }, G37: { T: ['T'] }, G38: { H: ['H'] }, G39: { Z: ['Z', 'ZA', 'ZI'], V: ['V'] },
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
    G92: { S: ['S'] }, G96: { S: ['S'] }, T: { T: ['T'] }, M6: { T: ['T'] }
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
    AS: 'Anstiegswinkel der Geraden bzw. Richtung des Bohrbilds (G76).', AO: 'Öffnungswinkel eines Kreisbogens.', AR: 'Drehung der Zyklusgeometrie beim Aufruf (G79) bzw. Drehwinkel um die aktuelle X-Achse (G16).', AN: 'Startwinkel (G75, G77).',
    D: 'Länge der Geraden (G1), Zustellung in Zyklen oder Punktabstand (G76).', DL: 'Länge der An-/Abfahrgeraden (G45).', RR: 'Radius der An-/Abfahrbewegung (G46, G47).', WV: 'Sicherheits- bzw. Rückzugsebene beim An-/Abfahren.',
    F: 'Vorschub in mm/min (G94) bzw. mm/U (G95). Bei G84: Gewindesteigung.', S: 'Drehzahl in 1/min (G97) bzw. Schnittgeschwindigkeit in m/min (G96).',
    T: 'Werkzeugnummer aus der Werkzeugtabelle, eingewechselt mit M6.', TC: 'Korrekturspeicher des Werkzeugs.', TR: 'Inkrementelle Veränderung des Werkzeugradius: die Steuerung rechnet mit Radius + TR. Wirkt bei G41/G42 und in den Fräszyklen – TR0.5 lässt 0,5 mm Aufmaß am Rand stehen, ein negativer Wert fräst tiefer ins Material (Passmaß).', TL: 'Inkrementelle Veränderung der Werkzeuglänge: die Steuerung rechnet mit Länge + TL, die Schneide fährt überall um TL höher. TL0.1 lässt 0,1 mm Aufmaß am Boden stehen.',
    H: 'Anzahl (G22, G23), Bearbeitungsart in Zyklen (1, 4, 14) oder Reihenfolge bei G14.', L: 'Nummer des Unterprogramms (G22).', O: 'Anzahl der Punkte (G76, G77) bzw. Anfahrart O1/O2 bei der Radiuskorrektur.',
    U: 'Verweilzeit in Sekunden.', V: 'Sicherheitsabstand über der Materialoberfläche (Zyklen).', W: 'Rückzugsebene absolut (Zyklen).', E: 'Eintauch- bzw. Rückzugsvorschub in Zyklen.',
    WA: 'Drehwinkel absolut (G58, G59) bzw. Stufentiefe (G72–G75, QM2).', WI: 'Drehwinkel inkremental (G58, G59).',
    LP: 'Länge der Tasche bzw. Nut.', BP: 'Breite der Tasche bzw. Nut.', AK: 'Aufmaß am Rand.', AL: 'Aufmaß am Boden.', EP: 'Setzpunkt der Zyklusgeometrie (G72 EP0–EP4, G74 EP0/1/3, G75 EP0 Kreismitte, EP1 Nutanfang, EP3 Nutende).',
    RZ: 'Zapfenradius (G73) bzw. Verrundungsradius des Zapfens (G72).', LZ: 'Länge des zentrischen Zapfens (G72).', BZ: 'Breite des zentrischen Zapfens (G72).',
    HA: 'Zapfenhöhe absolut (Z der Zapfenoberkante).', HI: 'Zapfenhöhe inkremental ab Taschenboden.', QM: 'Bearbeitungsauswahl: QM1 ohne Stufen, QM2 mit Stufen, QM−1 Fasen.',
    BA: 'Stufenbreite am Taschenrand (mit QM2).', CB: 'Fasenbreite an den Oberkanten (mit QM−1).', CM: 'Arbeitsbereichsmitte des Faswerkzeugs in Prozent der Schneide bzw. Drehwinkel um die Z-Achse der Maschine (G15).', RM: 'Mindestradius der Schruppbewegungen in % des Fräserdurchmessers.',
    DB: 'Bahnüberdeckung in % des Fräserdurchmessers (Konturtasche, älterer PAL-Stand).', RH: 'Radius der Helix beim Eintauchen mit O2 (älterer PAL-Stand).', DH: 'Zustellung je Helix-Umdrehung beim Eintauchen mit O2 (älterer PAL-Stand).', FP: 'Positioniervorschub auf dem Teilkreis (G77 H3).', EC: 'Anzahl der Leerschnitte beim Schlichten (G37).',
    DN: 'Nenndurchmesser des Innengewindes (G88).', BG: 'Bewegungsrichtung des Fräsers: BG2 im Uhrzeigersinn, BG3 gegen den Uhrzeigersinn (G87, G88).',
 Q: 'Art des Bohrbilds bei G76 (Q1 Rahmen, Q2 Gitter), G77 (Q1 mitdrehen) bzw. Gewinderillen des Fräsers (G88).', DI: 'Abstand in der zweiten Richtung (G76 Gitter).', OI: 'Anzahl in der zweiten Richtung bzw. Anzahl Kreise.',
    RI: 'Radiusabstand der konzentrischen Kreise (G77).', DA: 'Anbohrtiefe (G82, G83).', DR: 'Reduzierwert der Zustellung (G82, G83).', DM: 'Mindestzustellung (G82, G83).', VB: 'Sicherheitsabstand zum Bohrgrund (G82, G83, Vorbohren in G34).',
    AM: 'Drehwinkel um die X-Achse der Maschine (G15).', BM: 'Drehwinkel um die Y-Achse der Maschine (G15).', BR: 'Drehwinkel um die aktuelle Y-Achse (G16).', CR: 'Drehwinkel um die aktuelle Z-Achse (G16).',
    ...SKZ.ZEICHEN
  };
  const PRIO = [34, 35, 36, 37, 38, 39, 51, 70, 71, 72, 73, 74, 75, 81, 82, 83, 84, 85, 86, 87, 88, 15, 16, 76, 77, 78, 79, 41, 42, 40, 45, 46, 47, 0, 1, 2, 3, 10, 11, 12, 13, 4, 14, 22, 23, 58, 59, 66, 54, 55, 56, 57, 53, 50, 92, 96, 97, 95, 94, 18, 19, 17, 90, 91, 9, 80];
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
  /* Skizze je Befehl: alle Befehle bekommen eine kleine Skizze (Befehle ohne eigene Angabe hier) */
  const SKIZZE = {
    G4: 'g4', G9: 'g9', G14: 'wwp', G17: 'p17', G18: 'p18', G19: 'p19', G22: 'sub', G23: 'rep', G40: 'g40', G50: 'g50', G53: 'g53',
    G54: 'zero', G55: 'zero', G56: 'zero', G57: 'zero', G51: 'zero', G66: 'mirror', G75: 'arcslot', G15: 'swivel', G16: 'swivel',
    G79: 'point', G80: 'cycend', G34: 'pocket', G39: 'pocket', G35: 'rough', G36: 'rough', G37: 'finish', G38: 'contour',
    G70: 'inch', G71: 'inch', G90: 'absinc', G91: 'absinc', G92: 'rpm', G94: 'feed', G95: 'feed', M60: 'feed', G96: 'vc', G97: 'vc',
    T: 'tool', M6: 'tool', M3: 'm3', M4: 'm4', M5: 'm5', M8: 'm8', M9: 'm9', M13: 'm13', M14: 'm13', M15: 'm13',
    M0: 'halt', M1: 'halt', M17: 'sub', M30: 'end', SF: 'sf'
  };
  /* Verweis in die Befehlsübersicht: Hilfeschlüssel → Kennung des Befehls (befehle/fraesen.json) */
  const REF = {
    G0: 'g0', G1: 'g1', G2: 'g2', G3: 'g3', G4: 'g4', G9: 'g9', G10: 'g1011', G11: 'g1011', G12: 'g1213', G13: 'g1213', G14: 'g14',
    G15: 'g1516', G16: 'g1516', G17: 'ebenen', G18: 'ebenen', G19: 'ebenen', G22: 'g22', G23: 'g23',
    G34: 'g34', G35: 'g34', G36: 'g34', G37: 'g34', G38: 'g38', G39: 'g39',
    G40: 'g40', G41: 'g4142', G42: 'g4142', G45: 'g45', G46: 'g46', G47: 'g47', G50: 'g50', G51: 'g54', G53: 'g53',
    G54: 'g54', G55: 'g54', G56: 'g54', G57: 'g54', G58: 'g58', G59: 'g59', G66: 'g66', G70: 'g7071', G71: 'g7071',
    G72: 'g72', G73: 'g73', G74: 'g74', G75: 'g75', G76: 'g76', G77: 'g77', G78: 'g78', G79: 'g79', G80: 'g80',
    G81: 'g81', G82: 'g82', G83: 'g83', G84: 'g84', G85: 'g8586', G86: 'g8586', G87: 'g87', G88: 'g88',
    G90: 'g9091', G91: 'g9091', G92: 'g9697', G94: 'g9495', G95: 'g9495', G96: 'g9697', G97: 'g9697', SF: 'g9697',
    T: 'tm6', M6: 'tm6', M3: 'm345', M4: 'm345', M5: 'm345', M8: 'm89', M9: 'm89', M13: 'm89', M14: 'm89', M15: 'm89',
    M0: 'm01', M1: 'm01', M17: 'm1730', M30: 'm1730', M60: 'm60'
  };
  const ref = k => REF[k] || null;
  SK.p17 = SK.plane(17); SK.p18 = SK.plane(18); SK.p19 = SK.plane(19);
  for (const [k, id] of Object.entries(SKIZZE)) if (H[k] && !H[k].sk) H[k].sk = id;
  /* Tastenfeld: erste Seite (g, m, a), alle G-/M-Funktionen, Reihenfolge der übrigen Adressen; notSim: im Simulator ohne Wirkung */
  const KEYS = {
    g: ['G', 'G0', 'G1', 'G2', 'G3', 'G17', 'G40', 'G41', 'G42', 'G46', 'G47', 'G54', 'G90', 'G91', 'G72', 'G81', 'G79'],
    m: ['M3', 'M5', 'M6', 'M8', 'M9', 'M30'],
    a: ['X', 'Y', 'Z', 'I', 'J', 'K', 'XA', 'YA', 'ZA', 'IA', 'JA', 'R', 'RN', 'RP', 'AP', 'AI', 'AS', 'D', 'F', 'S', 'T', 'N', 'V'],
    allG: [0, 1, 2, 3, 4, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 22, 23, 34, 35, 36, 37, 38, 39, 40, 41, 42, 45, 46, 47, 50, 51, 53, 54, 55, 56, 57, 58, 59, 66, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 90, 91, 92, 94, 95, 96, 97],
    allM: [0, 1, 3, 4, 5, 6, 8, 9, 13, 14, 15, 17, 30, 60],
    aOrder: ['H', 'XI', 'YI', 'ZI', 'KA', 'L', 'O', 'U', 'E', 'W', 'Q', 'DL', 'RR', 'WV', 'AO', 'AR', 'WA', 'WI', 'TC', 'TR', 'TL', 'LP', 'BP', 'AK', 'AL', 'EP', 'RZ', 'AN', 'RI', 'DI', 'OI', 'DA', 'DR', 'DM', 'VB', 'LZ', 'BZ', 'HA', 'HI', 'QM', 'BA', 'CB', 'CM', 'RM', 'DN', 'BG', 'AM', 'BM', 'BR', 'CR'],
    notSim: []
  };
  return { H, SK, REQ, ADDR, KEYS, pick, ref };
})();

