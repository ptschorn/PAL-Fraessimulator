/* ===== CNC-Lab Drehen: Befehlshilfe und Tastenfeld für den gemeinsamen Editor (js/sim/eingabe.js) =====
   DHELP hat dasselbe Format wie CMDHELP beim Fräsen (H, SK, REQ, ADDR, KEYS, pick, ref). Texte und Adressen kommen aus der
   Befehlsübersicht DBEF (befehle/drehen.json), die kleinen Skizzen stehen hier (Zeichenhilfen: js/sim/skizze.js).
   KEYS: Belegung des Tastenfelds (G-/M-Funktionen und Adressen fürs Drehen). */
const DHELP = (() => {
  const H = {}, REQ = {};
  const toks = a => a.replace(/[()]/g, ' ').split(/[\s/,]+/).map(x => x.replace(/[+−-]$/, '')).filter(x => /^[A-Z]{1,2}$/.test(x));
  for (const b of DBEF) {
    const req = {}, one = [];
    const p = b.p.map(([a, d, rq]) => {
      if (rq === 'Pflicht' && toks(a).length) req[a] = toks(a);
      else if (rq === 'eine davon') one.push(a);
      return [a, rq && rq !== 'Pflicht' && rq !== 'eine davon' ? `${d} (${rq})` : d];
    });
    // „eine davon“: mindestens eine der markierten Adressen
    if (one.length) { const all = one.flatMap(toks); for (const a of one) req[a] = all; }
    const e = { t: b.t, sk: b.id, ref: b.id, p, n: b.m || b.s || '' };
    for (const k of b.k.split(/[\s,]+/)) {
      const kk = k.replace(/–.*/, '');
      if (!/^([GM]\d+|T|TC|RN)$/.test(kk)) continue;
      const kf = H[kk] && /^G(81|82|84|85)$/.test(kk) && b.g !== H[kk].g ? kk + 'f' : kk;       // in G17/G19 bedeuten diese Nummern Bohrzyklen
      if (!H[kf]) { H[kf] = { ...e, g: b.g }; if (Object.keys(req).length && kk !== 'G15') REQ[kf] = req; }
    }
  }
  // Befehle ohne eigenen Eintrag verweisen auf den Befehl, bei dem sie erklärt sind
  for (const [k, v] of Object.entries({ G53: 'G54', G55: 'G54', G56: 'G54', G57: 'G54', G58: 'G59', G80: 'G81', M13: 'M8', M14: 'M8', M15: 'M9', M63: 'G30' })) if (!H[k] && H[v]) { H[k] = H[v]; if (REQ[v] && k !== 'G80' && k !== 'M63') REQ[k] = REQ[v]; }
  /* Kleine Skizzen je Befehl (wie beim Fräsen, js/befehlshilfe.js) – bewusst kompakter als die Zeichnungen der
     Befehlsübersicht (befehle/bilder/drehen). Halbschnitt: Z nach rechts, X nach oben, Drehachse unten. */
  const { C, T, M, dot, arrow, ln, svg } = SKZ.h;
  const AXY = 118;
  const axis = () => ln(`M6 ${AXY}H146`, C.grey, 1, '10 3 2 3');
  const chuck = () => `<rect x="6" y="38" width="12" height="${AXY - 38}" fill="${C.edge}"/>`;
  const W = (x = 128, y = AXY) => `<circle cx="${x}" cy="${y}" r="5.5" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/><path d="M${x} ${y - 5.5}A5.5 5.5 0 0 1 ${x + 5.5} ${y}H${x}Z" fill="${C.ink}"/>`;
  const ins = (x, y, c = '#f0c060') => `<path d="M${x} ${y}l6 -16l18 -4l-6 16z" fill="${c}" stroke="#7a5112" stroke-width="1"/>`;
  // Rohteil (Halbschnitt) von z0 bis z1 mit Höhe hr über der Achse
  const stock = (z0 = 18, z1 = 128, top = 50, fill = C.mat) => `<rect x="${z0}" y="${top}" width="${z1 - z0}" height="${AXY - top}" fill="${fill}" stroke="${C.edge}"/>`;
  const part = d => `<path d="${d}V${AXY}H18Z" fill="${C.fill}" stroke="${C.ink}" stroke-width="1.8"/>`;
  const SK = {
    aufbau: svg('Skizze: Aufbau eines Drehprogramms – Kopf, Technologie, Werkzeug, Kontur, Ende', `<rect x="12" y="10" width="126" height="130" rx="5" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/>${[[56, C.acc], [96, C.edge], [80, C.edge], [104, C.edge], [70, C.edge], [88, C.edge], [40, C.edge], [62, C.edge], [40, C.acc]].map(([w, c], i) => ln(`M22 ${24 + i * 13.5}h${w}`, c, 3.5)).join('')}`),
    g18: svg('Skizze: Drehebene G18 – X nach oben (Durchmesser), Z entlang der Drehachse', `<path d="M30 116H128V30H30Z" fill="${C.fill}" fill-opacity=".6"/>${ln('M30 116H136', '#5b9cf0', 2.4)}${arrow(140, 116, 0, '#5b9cf0')}${ln('M30 116V24', '#ee6262', 2.4)}${arrow(30, 20, -90, '#ee6262')}${T(132, 134, 'Z', '#5b9cf0')}${T(38, 26, 'X', '#ee6262')}${M(80, 78, 'G18', C.acc, 'middle', 18)}${ln('M8 116H26', C.grey, 1, '6 3')}`),
    g54: svg('Skizze: Nullpunktverschiebung – W liegt auf der Drehachse an der Planfläche, M an der Futteranlage', `${axis()}${chuck()}${stock(18, 112, 60)}${M(65, 146, 'G54', C.blue, 'middle', 12)}<circle cx="18" cy="${AXY}" r="5.5" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/>${ln('M12.5 118h11M18 112.5v11', C.ink, 1.2)}${T(6, 108, 'M')}${W(112)}${T(118, 108, 'W')}${M(75, 34, 'G54…G57', C.acc, 'middle', 13)}`),
    g59: svg('Skizze: Nullpunkt verschieben – W wird um ZA in Z verschoben', `${axis()}${chuck()}${stock(18, 126, 60)}<circle cx="126" cy="${AXY}" r="5.5" fill="none" stroke="${C.edge}" stroke-width="1.6" stroke-dasharray="3 2"/>${W(82)}${T(88, 108, 'W', C.acc)}${ln('M120 128H90', C.blue, 2)}${arrow(88, 128, 180, C.blue)}${M(104, 132, 'ZA', C.blue, 'middle')}${M(75, 34, 'G59  ·  G50 aus', C.acc, 'middle', 12)}`),
    g90: SKZ.c.absinc('G90', 'G91', 'Z'),
    tc: svg('Skizze: Werkzeugaufruf – der Revolver schwenkt das Werkzeug T in Arbeitsstellung', `<circle cx="75" cy="72" r="46" fill="${C.edge}" stroke="${C.ink}" stroke-width="1.6"/><circle cx="75" cy="72" r="14" fill="#fff" stroke="${C.ink}"/>${[0, 60, 120, 180, 240, 300].map((a, i) => { const r = a * Math.PI / 180, x = 75 + 36 * Math.cos(r), y = 72 + 36 * Math.sin(r); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="${i ? '#fff' : C.fill}" stroke="${i ? C.grey : C.acc}" stroke-width="${i ? 1.2 : 2.4}"/>${M(x.toFixed(1), (y + 4).toFixed(1), String(i + 1), i ? C.grey : C.acc, 'middle', 10)}`; }).join('')}${M(75, 140, 'T1 TC1', C.acc, 'middle', 14)}`),
    g14: svg('Skizze: Werkzeugwechselpunkt anfahren – H0 beide Achsen, H1 zuerst X, H2 zuerst Z', `${axis()}${chuck()}${part('M18 70H80V84H128')}${ins(96, 82)}${ln('M100 76L130 30', C.red, 2.2, '6 4')}${arrow(132, 27, -56, C.red)}<circle cx="136" cy="22" r="6" fill="#fff" stroke="${C.ink}" stroke-width="1.8"/>${ln('M130 22h12M136 16v12', C.ink, 1.2)}${M(70, 32, 'H0 H1 H2', C.blue, 'middle', 12)}`),
    g92: SKZ.c.rpm,
    g96: svg('Skizze: G96 konstante Schnittgeschwindigkeit – je kleiner der Durchmesser, desto höher die Drehzahl', `${ln('M22 124H140M22 124V14', C.edge, 1.5)}${ln('M26 34H46', C.red, 1.8, '5 3')}<path d="M46 34C56 72 84 100 136 110" stroke="${C.acc}" stroke-width="2.6" fill="none"/>${ln('M26 90H136', C.blue, 1.8)}${T(126, 140, 'Ø', C.grey)}${T(8, 22, 'n', C.grey)}${M(52, 28, 'G92 S', C.red, '', 10)}${M(120, 100, 'G96', C.acc, 'end', 11)}${M(120, 86, 'G97', C.blue, 'end', 11)}`),
    g95: svg('Skizze: Vorschub – G95 in mm pro Umdrehung, G94 in mm/min', `${axis()}${chuck()}${part('M18 60H96V70H140')}${ins(96, 59)}${ln('M92 48H44', C.acc, 3)}${arrow(40, 48, 180)}${M(66, 40, 'F', C.acc, 'middle', 15)}${M(140, 26, 'G95 mm/U', C.blue, 'end', 11)}${M(140, 14, 'G94 mm/min', C.grey, 'end', 10)}`),
    g0: svg('Skizze: Eilgang – nur außerhalb des Werkstoffs vom Startpunkt S zum Zielpunkt E', `${axis()}${chuck()}${stock(18, 112, 70)}${ln('M138 26L120 64', C.red, 3, '8 6')}${arrow(120, 64, 116, C.red)}${dot(138, 26)}${dot(120, 66)}${T(128, 20, 'S')}${T(126, 82, 'E')}${M(66, 52, 'G0 X… Z…', C.red, 'middle', 12)}`),
    g1: svg('Skizze: Gerade im Arbeitsgang mit Vorschub, Länge D und Anstiegswinkel AS', `${axis()}${chuck()}${part('M18 52H62L96 80H128')}${ln('M128 80H96L62 52', C.acc, 3)}${arrow(64, 54, -140)}${M(70, 98, 'AS', C.blue, 'end', 11)}${M(86, 58, 'D', C.blue, '', 12)}${ins(128, 80)}`),
    g2: svg('Skizze: Kreisbogen – G3 außen gewölbt vorne am Teil, G2 als Hohlkehle in der Ecke', `${axis()}${chuck()}${part('M18 46H62V64Q62 78 76 78H112A16 16 0 0 1 128 94')}${ln('M62 64Q62 78 76 78', C.blue, 3)}${ln('M112 78A16 16 0 0 1 128 94', C.acc, 3)}${M(80, 70, 'G2', C.blue, '', 13)}${M(132, 74, 'G3', C.acc, 'end', 13)}${M(100, 136, 'R / I K', C.grey, 'middle', 11)}`),
    rn: svg('Skizze: RN+ Rundung und RN− Fase am Übergang zum nächsten Element', `${axis()}${chuck()}${part('M18 46H54Q70 46 70 62V74H114L128 88')}<circle cx="70" cy="46" r="5" fill="none" stroke="${C.edge}"/>${ln('M54 46Q70 46 70 62', C.acc, 3)}${ln('M114 74L128 88', C.blue, 3)}${M(76, 40, 'RN+', C.acc, '', 13)}${M(124, 66, 'RN−', C.blue, 'end', 13)}`),
    srk: svg('Skizze: Schneidenradiuskorrektur – G42 rechts, G41 links der Kontur in Fahrtrichtung', `${ln('M10 80H138', C.ink, 3)}${arrow(10, 80, 180, C.ink)}<circle cx="80" cy="64" r="15" fill="${C.fill}" stroke="${C.acc}" stroke-width="2"/><circle cx="80" cy="96" r="15" fill="${C.bfill}" stroke="${C.blue}" stroke-width="2"/>${M(102, 50, 'G42 rechts', C.acc, '', 11)}${M(102, 122, 'G41 links', C.blue, '', 11)}${T(108, 76, 'Kontur', C.grey, 'IBM Plex Sans', 11)}${M(75, 142, 'G40 aus', C.grey, 'middle', 11)}`),
    g45: svg('Skizze: tangential an die Kontur anfahren – auf einer Geraden, im Viertelkreis oder im Halbkreis', `${axis()}${part('M18 84H92V110')}${ln('M92 70H136', C.blue, 2, '6 4')}<path d="M92 70A44 44 0 0 0 136 26" stroke="${C.acc}" stroke-width="2.6" fill="none"/><path d="M92 70A22 22 0 0 0 92 26" stroke="${C.blue}" stroke-width="2" fill="none" stroke-dasharray="6 4"/>${ln('M92 70H40', C.acc, 2.6)}${arrow(36, 70, 180)}${dot(136, 26, C.acc)}${dot(92, 84)}`),
    g4: SKZ.c.dwell,
    g9: SKZ.c.exact,
    g7071: SKZ.c.inch,
    g81: svg('Skizze: Längsschruppzyklus – Schnitte parallel zur Drehachse mit Zustellung D', `${axis()}${chuck()}${stock(18, 128, 40)}${part('M18 60H66V80H110L128 98')}${[48, 56, 64, 72].map(y => ln(`M128 ${y}H${y < 60 ? 22 : y < 80 ? 70 : 112}`, C.acc, 1.8)).join('')}${arrow(26, 48, 180)}${M(40, 34, 'G81', C.acc, 'middle', 13)}`),
    g82: svg('Skizze: Planschruppzyklus – Schnitte quer zur Drehachse mit Zustellung D', `${axis()}${chuck()}${stock(18, 128, 40)}${part('M18 40H86V78H128')}${[124, 116, 108, 100, 92].map(x => ln(`M${x} 44V${x > 92 ? 76 : 76}`, C.acc, 1.8)).join('')}${arrow(124, 80, 90)}${M(110, 34, 'G82', C.acc, 'middle', 13)}${M(108, 100, 'D', C.blue, 'middle')}`),
    g84: svg('Skizze: Bohrzyklus – auf der Drehmitte bis zur Tiefe ZA bzw. ZI bohren', `${axis()}${chuck()}${stock(18, 120, 40)}<path d="M70 ${AXY}V104H112L120 112V${AXY}Z" fill="#fff" stroke="${C.ink}" stroke-width="1.4"/>${ln('M146 111H76', C.acc, 2.5, '6 4')}${arrow(72, 111, 180)}${M(95, 148, 'ZI', C.blue, 'middle')}${M(60, 34, 'G84', C.acc, 'middle', 13)}`),
    g85: svg('Skizze: Freistich in der Ecke zwischen Durchmesser XA und Planschulter ZA', `${axis()}${chuck()}<path d="M18 44H70V64Q64 64 64 70Q64 78 72 78H92L104 70H134V${AXY}H18Z" fill="${C.fill}" stroke="${C.ink}" stroke-width="1.8"/>${ln('M70 64Q64 64 64 70Q64 78 72 78H92L104 70', C.acc, 3)}${ln('M70 64V70H104', C.edge, 1, '3 3')}${M(64, 92, 'XA ZA', C.blue, 'end', 11)}${M(100, 52, 'G85', C.acc, 'middle', 13)}${M(92, 92, 'H1–H3', C.grey, 'middle', 10)}`),
    g86: svg('Skizze: Radialer Einstich – Tiefe ET und Breite EB am Durchmesser', `${axis()}${chuck()}<path d="M18 50H70V78H94V50H130V${AXY}H18Z" fill="${C.fill}" stroke="${C.ink}" stroke-width="1.8"/>${ln('M70 50V78H94V50', C.acc, 3)}${M(82, 30, 'EB', C.blue, 'middle')}${M(114, 68, 'ET', C.blue)}${M(40, 34, 'G86', C.acc, 'middle', 13)}`),
    g88: svg('Skizze: Axialer Einstich – Tiefe ET in Z und Breite EB in der Planfläche', `${axis()}${chuck()}<path d="M18 44H128V64H104V80H128V${AXY}H18Z" fill="${C.fill}" stroke="${C.ink}" stroke-width="1.8"/>${ln('M128 64H104V80H128', C.acc, 3)}${M(116, 134, 'ET', C.blue, 'middle')}${M(134, 56, 'EB', C.blue, 'middle')}${M(56, 34, 'G88', C.acc, 'middle', 13)}`),
    g31: svg('Skizze: Gewindezyklus – mehrere Schnitte mit Steigung F bis zur Gewindetiefe D', `${axis()}${chuck()}<path d="M18 58H44${Array.from({ length: 7 }, (_, i) => `L${50 + i * 12} 70L${56 + i * 12} 58`).join('')}H134V${AXY}H18Z" fill="${C.fill}" stroke="${C.ink}" stroke-width="1.6"/>${ln('M44 66H138', C.acc, 1.6, '4 3')}${ln('M44 62H138', C.acc, 1.6, '4 3')}${M(62, 32, 'F', C.blue, 'middle')}${M(110, 32, 'G31', C.acc, 'middle', 13)}`),
    g33: svg('Skizze: Gewindestrehlgang – ein Schnitt mit Steigung F, Spindel und Vorschub gekoppelt', `${axis()}${chuck()}<path d="M18 58${Array.from({ length: 9 }, (_, i) => `L${24 + i * 12} 66L${30 + i * 12} 58`).join('')}H134V${AXY}H18Z" fill="${C.fill}" stroke="${C.ink}" stroke-width="1.6"/>${ln('M134 50H30', C.acc, 2.4)}${arrow(26, 50, 180)}${M(60, 28, 'F', C.blue, 'middle')}${M(110, 34, 'G33', C.acc, 'middle', 13)}`),
    g17: svg('Skizze: Stirnfläche G17 – Ebene X/Y, der angetriebene Fräser arbeitet von vorn', `<circle cx="70" cy="78" r="54" fill="${C.mat}" stroke="${C.edge}"/><rect x="38" y="46" width="64" height="64" fill="${C.fill}" stroke="${C.ink}" stroke-width="1.8"/>${ln('M70 78H132', '#ee6262', 2.2)}${arrow(136, 78, 0, '#ee6262')}${ln('M70 78V20', '#5b9cf0', 2.2)}${arrow(70, 16, -90, '#5b9cf0')}${T(130, 94, 'X', '#ee6262')}${T(78, 22, 'Y', '#5b9cf0')}<circle cx="114" cy="46" r="11" fill="${C.edge}" stroke="${C.ink}"/>${M(30, 144, 'G17', C.acc, 'middle', 13)}`),
    g19: svg('Skizze: Mantelfläche G19 – der angetriebene Fräser arbeitet von der Seite, Y läuft um den Umfang', `${axis()}${chuck()}${stock(18, 128, 62)}<path d="M66 62V84H82V62" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/><rect x="67" y="22" width="14" height="56" fill="${C.edge}" stroke="${C.ink}"/>${ln('M100 24V52', C.acc, 2.4)}${arrow(100, 56, 90)}${M(110, 42, 'X', C.blue)}${M(44, 34, 'G19', C.acc, 'middle', 13)}`),
    g30: svg('Skizze: Umspannen – das Werkstück wird gewendet und bei DE gespannt', `${axis()}${chuck()}<path d="M22 76H58V54H128V${AXY}H22Z" fill="${C.fill}" stroke="${C.ink}" stroke-width="1.6"/><path d="M52 36A34 16 0 0 1 112 36" fill="none" stroke="${C.red}" stroke-width="2.6"/>${arrow(113, 40, 80, C.red)}${M(82, 16, 'G30', C.acc, 'middle', 13)}${ln('M22 132H50', C.blue, 2)}${M(66, 136, 'DE', C.blue)}`),
    m11: svg('Skizze: Reitstockpinole stützt das Werkstück an der Stirnseite', `${axis()}${chuck()}${stock(18, 96, 74)}<path d="M94 ${AXY}L112 100H146V${AXY}Z" fill="${C.edge}" stroke="${C.ink}" stroke-width="1.4"/>${ln('M140 84H112', C.acc, 2.4)}${arrow(108, 84, 180)}${M(120, 70, 'M11', C.acc, 'middle', 13)}`),
    m10: svg('Skizze: Reitstockpinole lösen', `${axis()}${chuck()}${stock(18, 80, 74)}<path d="M100 ${AXY}L118 100H146V${AXY}Z" fill="${C.edge}" stroke="${C.ink}" stroke-width="1.4"/>${ln('M104 84H134', C.red, 2.4)}${arrow(138, 84, 0, C.red)}${M(120, 70, 'M10', C.red, 'middle', 13)}`),
    f72: svg('Skizze: Rechteck- oder Kreistasche mit angetriebenem Fräser', `<circle cx="75" cy="78" r="58" fill="${C.mat}" stroke="${C.edge}"/><rect x="42" y="56" width="66" height="44" rx="9" fill="${C.fill}" stroke="${C.ink}" stroke-width="1.8"/><circle cx="58" cy="72" r="10" fill="${C.edge}" stroke="${C.ink}"/>${M(75, 118, 'LP', C.blue, 'middle')}${M(114, 82, 'BP', C.blue)}`),
    f74: svg('Skizze: Nut mit angetriebenem Fräser auf dem Mantel', `${chuck()}<rect x="18" y="46" width="114" height="66" fill="${C.mat}" stroke="${C.edge}"/><rect x="44" y="68" width="66" height="22" rx="11" fill="${C.fill}" stroke="${C.ink}" stroke-width="1.8"/><circle cx="55" cy="79" r="10" fill="${C.edge}" stroke="${C.ink}"/>${M(77, 132, 'LP', C.blue, 'middle')}${M(77, 34, 'G74', C.acc, 'middle', 13)}`),
    f76: svg('Skizze: Zyklusaufruf auf einem Lochkreis', `<circle cx="75" cy="78" r="58" fill="${C.mat}" stroke="${C.edge}"/><circle cx="75" cy="78" r="36" fill="none" stroke="${C.edge}" stroke-dasharray="6 3"/>${[0, 60, 120, 180, 240, 300].map(a => `<circle cx="${(75 + 36 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(78 - 36 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="7" fill="${C.fill}" stroke="${C.ink}" stroke-width="1.6"/>`).join('')}${ln('M75 78L93 47', C.blue, 1.8)}${M(90, 72, 'R', C.blue)}`),
    f81: svg('Skizze: Bohren mit angetriebenem Bohrer außerhalb der Drehmitte', `${axis()}${chuck()}${stock(18, 112, 46)}<path d="M112 66H70L62 73L70 80H112" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/>${ln('M146 73H78', C.acc, 2.6)}${arrow(74, 73, 180)}${M(66, 34, 'G81', C.acc, 'middle', 13)}${M(90, 100, 'ZA', C.blue, 'middle')}`),
    m60: svg('Skizze: konstanter Vorschub', `${axis()}${chuck()}${part('M18 60H96V70H140')}${ln('M92 48H44', C.acc, 3)}${arrow(40, 48, 180)}${M(68, 38, 'F konstant', C.acc, 'middle', 12)}`),
    g22: SKZ.c.sub,
    g23: SKZ.c.rep,
    m0: SKZ.c.halt,
    m3: SKZ.c.spin(true, 'M3', 'Spindel im Uhrzeigersinn'),
    m4: SKZ.c.spin(false, 'M4', 'Spindel gegen den Uhrzeigersinn'),
    m5: SKZ.c.spinStop,
    m8: SKZ.c.cool(true, 'M8'),
    m9: SKZ.c.cool(false, 'M9'),
    m30: SKZ.c.end
  };
  // je Befehl eine Skizze: Grundeintrag aus der Befehlsübersicht, bei mehreren Befehlen einer Seite eigene Skizzen
  const EIGEN = { M0: 'm0', M3: 'm3', M4: 'm4', M5: 'm5', M8: 'm8', M9: 'm9', M13: 'm3', M14: 'm4', M15: 'm5', M30: 'm30', M17: 'g22', M10: 'm10', M60: 'm60' };
  for (const k of Object.keys(H)) H[k] = { ...H[k], sk: EIGEN[k] || H[k].sk };
  const ADDR = {
    G: 'Wegbedingung – danach die Nummer, z. B. G1. Legt fest, wie verfahren oder was eingestellt wird.', M: 'Zusatzfunktion – Spindel, Kühlmittel, Halt, Programmende.',
    N: 'Satznummer. Freiwillig, aber nötig als Sprungziel für G23.', X: 'Durchmesser (bei G90). Bei G91 inkremental als Radiusmaß.', Z: 'Länge in Z-Richtung (G90 absolut, G91 inkremental).',
    XA: 'Durchmesser, immer absolut.', ZA: 'Z, immer absolut. Bei G84: Bohrtiefe.', XI: 'X, immer inkremental (Radiusmaß).', ZI: 'Z, immer inkremental.',
    I: 'Kreismittelpunkt in X, inkremental vom Startpunkt (Radiusmaß). Bei G85 H1: Freistichtiefe.', K: 'Kreismittelpunkt in Z, inkremental vom Startpunkt. Bei G85 H1: Freistichbreite.', IA: 'Kreismittelpunkt in X, absolut (Durchmesser).', KA: 'Kreismittelpunkt in Z, absolut.',
    R: 'Radius des Kreisbogens (R− für Bögen über 180°).', RN: 'Rundung (+) bzw. Fase (−) zum nächsten Konturelement.', AS: 'Anstiegswinkel der Geraden. Bei G86/G88: Flankenwinkel auf der Seite +Z bzw. +X.', AE: 'Flankenwinkel des Einstichs auf der Seite −Z bzw. −X (G86, G88).',
    AO: 'Öffnungswinkel eines Kreisbogens.', D: 'Länge der Geraden (G1), Zustellung in Zyklen, Gewindetiefe (G31).', DL: 'Länge der An-/Abfahrgeraden (G45).', RR: 'Radius der An-/Abfahrbewegung (G46, G47).',
    F: 'Vorschub in mm/U (G95) bzw. mm/min (G94). Bei G31 und G33: Gewindesteigung.', S: 'Schnittgeschwindigkeit in m/min (G96) bzw. Drehzahl in 1/min (G97). Bei G92: Drehzahlbegrenzung.',
    E: 'Feinvorschub auf Übergängen (RN). In Zyklen: Eintauchvorschub.', T: 'Werkzeugplatz im Revolver.', TC: 'Nummer der Werkzeugkorrektur.', H: 'Bearbeitungsart in Zyklen, Anzahl (G22, G23) oder Reihenfolge bei G14.',
    AX: 'Aufmaß in X (Durchmessermaß).', AZ: 'Aufmaß in Z.', AK: 'Aufmaß gleichmäßig entlang der Kontur.', U: 'Verweilzeit in Sekunden.', V: 'Sicherheitsabstand in Zyklen.', L: 'Nummer des Unterprogramms (G22).',
    ET: 'Einstichtiefe ab der Öffnung.', EB: 'Einstichbreite am Grund.', EO: 'Einstichbreite an der Öffnung.', EP: 'Bezugspunkt des Einstichs (1–6).', LE: 'Lage des Einstichs: LE1 außen, LE2 innen.',
    RO: 'Rundung (+) / Fase (−) an der Öffnung, Seite +Z bzw. +X.', LO: 'Rundung (+) / Fase (−) an der Öffnung, Seite −Z bzw. −X.', RG: 'Rundung (+) / Fase (−) am Grund, Seite +Z bzw. +X.', LG: 'Rundung (+) / Fase (−) am Grund, Seite −Z bzw. −X.',
    SX: 'Schleifaufmaß beim Freistich (G85).', XS: 'Startpunkt des Gewindes in X.', ZS: 'Startpunkt des Gewindes in Z (mit Anlaufweg).', Q: 'Anzahl der Schnitte (G31).', O: 'Leerschnitte (G31), Bogenauswahl (G2/G3) oder Einheit der Verweilzeit (G4).',
    DA: 'Anbohrtiefe (G84).', DR: 'Reduzierwert der Zustellung (G84).', DM: 'Mindestzustellung (G84).', VB: 'Sicherheitsabstand vor dem Bohrgrund (G84).',
    TR: 'Schneidenradius verändern: konturparalleles Aufmaß bei G41/G42.', TL: 'Werkzeuglänge verändern (Bohrer, angetriebene Werkzeuge).', TX: 'X-Korrektur des Werkzeugs verändern (Radiusmaß).', TZ: 'Z-Korrektur des Werkzeugs verändern.',
    RP: 'Polarradius (G58) bzw. Radius der Nutmitte (G75).', AP: 'Polarwinkel (G58) bzw. Endwinkel (G75, G77).', IP: 'Art der Ebene: IP3 Stirnfläche, IP0 Sehnenfläche, IP1 Mantelfläche, IP5 Mehrseitenbearbeitung.',
    CM: 'Drehlage der Spindel in Grad, fest (G17, G19).', CR: 'Drehlage der Spindel in Grad, inkremental (G17, G19).', DE: 'Lage der Spannmittelvorderkante beim Umspannen (G30).', C: 'Gegenspindelposition in Grad (G30).',
    Y: 'Y-Koordinate in den Fräsebenen (G17, G19); bei G19 IP1 auf dem Umfang.', YA: 'Y, immer absolut (G17, G19).', YI: 'Y, immer inkremental (G17, G19).', J: 'Kreismittelpunkt in Y, inkremental (G17, G19).', JA: 'Kreismittelpunkt in Y, absolut (G17, G19).',
    LP: 'Länge von Tasche oder Nut (G72, G74).', BP: 'Breite von Tasche oder Nut (G72, G74, G75).', AN: 'Startwinkel (G75, G77).', AI: 'Winkel zwischen den Punkten (G77).', AR: 'Drehung der Zyklusgeometrie (G76, G77, G79).',
    QM: 'Fräszyklen: 1 ohne Stufen, 2 mit Stufe, −1 Fase.', BA: 'Stufenbreite (QM2).', WA: 'Stufentiefe (QM2).', CB: 'Fasenbreite (QM−1).', LZ: 'Länge des Zapfens (G72).', BZ: 'Breite des Zapfens (G72).', RZ: 'Radius des Zapfens (G72, G73).',
    HA: 'Zapfenhöhe absolut.', HI: 'Zapfenhöhe ab Taschenboden.', AL: 'Aufmaß am Boden (Fräszyklen).', W: 'Rückzugsebene absolut (Fräszyklen).', OI: 'Anzahl weiterer Reihen bzw. Kreise (G76, G77).', RI: 'Radiusinkrement weiterer Kreise (G77).', DI: 'Abstand weiterer Reihen (G76).',
    WI: 'Nullpunkt inkremental drehen (G58, G59 in G17/G19).', FP: 'Positioniervorschub (G77 H3).',
    ...SKZ.ZEICHEN
  };
  const PRI = [30, 17, 19, 72, 73, 74, 75, 76, 77, 79, 81, 82, 84, 85, 86, 88, 31, 33, 22, 23, 14, 92, 96, 97, 58, 59, 50, 45, 46, 47, 41, 42, 40, 2, 3, 1, 0, 54, 55, 56, 57, 53, 90, 91, 94, 95, 4, 18, 15, 80];
  /* zeilen, nr: Programm und aktuelle Zeile – daraus ergibt sich, ob gerade eine Fräsebene (G17/G19) gilt */
  function pick(words, zeilen = [], nr = 0) {
    const gs = new Set(words.filter(w => w.a === 'G').map(w => 'G' + (+w.v)));
    for (const p of PRI) if (gs.has('G' + p) && H['G' + p]) {
      if (H[`G${p}f`]) for (let i = nr; i >= 0; i--) { const m = [...String(zeilen[i] || '').toUpperCase().replace(/\(.*?\)|;.*/g, '').matchAll(/G(17|18|19)(?!\d)/g)].pop(); if (m) { if (m[1] !== '18') return `G${p}f`; break; } }
      return 'G' + p;
    }
    if (words.some(w => w.a === 'RN')) return 'RN';
    if (words.some(w => w.a === 'T')) return 'T';
    const m = words.find(w => w.a === 'M');
    return m && H['M' + m.v] ? 'M' + m.v : null;
  }
  const KEYS = {
    g: ['G', 'G0', 'G1', 'G2', 'G3', 'G40', 'G41', 'G42', 'G54', 'G90', 'G91', 'G92', 'G96', 'G97', 'G95', 'G81', 'G14'],
    m: ['M3', 'M4', 'M5', 'M8', 'M9', 'M30'],
    a: ['X', 'Z', 'I', 'K', 'XA', 'ZA', 'XI', 'ZI', 'R', 'RN', 'AS', 'D', 'F', 'S', 'E', 'T', 'TC', 'H', 'AX', 'AZ', 'U', 'N', 'V'],
    allG: [0, 1, 2, 3, 4, 9, 14, 15, 17, 18, 19, 22, 23, 30, 31, 33, 40, 41, 42, 45, 46, 47, 50, 53, 54, 55, 56, 57, 58, 59, 70, 71, 72, 73, 74, 75, 76, 77, 79, 80, 81, 82, 84, 85, 86, 88, 90, 91, 92, 94, 95, 96, 97],
    allM: [0, 3, 4, 5, 8, 9, 10, 11, 13, 14, 15, 17, 30, 60, 63],
    aOrder: ['IA', 'KA', 'L', 'O', 'Q', 'AK', 'ET', 'EB', 'EO', 'EP', 'LE', 'RO', 'LO', 'RG', 'LG', 'AE', 'XS', 'ZS', 'DA', 'DR', 'DM', 'VB', 'DL', 'RR', 'AO', 'SX', 'TR', 'TL', 'TX', 'TZ', 'RP', 'AP', 'IP', 'CM', 'CR', 'DE', 'Y', 'J', 'LP', 'BP', 'AN', 'AI', 'AR'],
    notSim: ['AV']
  };
  return { H, SK, REQ, ADDR, KEYS, pick, ref: k => (H[k] && H[k].ref) || null };
})();
