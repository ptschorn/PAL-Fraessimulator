/* ===== CNC-Lab Drehen: Grafiken der Befehlsübersicht =====
   Technische Zeichnungen im Halbschnitt (Drehachse waagerecht, +X nach oben als Durchmesser, +Z nach rechts)
   mit den Adressen des Befehls als Beschriftung (data-p = Adresse, für die Hervorhebung in der Adresstabelle).
   Zeichenhilfen und Farben kommen aus js/lernen/grafiken.js (GRAF.h), damit alles wie beim Fräsen aussieht. */
const DGRAF = (() => {
  'use strict';
  const { C, svg, txt, par, line, dash, arrow, pathA, dot, dimH, dimV, angle, leader, origin, title, r1, rad } = GRAF.h;
  const F = {};
  const W = 640, H = 330;

  /* ---------- Bausteine ---------- */
  // Maßstab: Werkstücknullpunkt W bei (wx, ay), s px je mm; r = Radius (X/2)
  const view = (wx = 520, ay = 262, s = 4) => ({ X: z => wx + z * s, Y: r => ay - r * s, wx, ay, s });
  const axisLine = (x0, x1, y) => `<path d="M${r1(x0)} ${r1(y)}H${r1(x1)}" stroke="${C.dim}" stroke-width="1" stroke-dasharray="22 4 3 4"/>`;
  // Werkstück im Halbschnitt: prof = [[z, r], …] von der Stirnseite (rechts) zur Spannseite (links)
  function part(V, prof, o = {}) {
    const pts = [[prof[0][0], 0], ...prof, [prof[prof.length - 1][0], 0]];
    const d = pts.map(([z, r], i) => (i ? 'L' : 'M') + r1(V.X(z)) + ' ' + r1(V.Y(r))).join('') + 'Z';
    let s = `<path d="${d}" fill="url(#HATCH)" stroke="${C.edge}" stroke-width="1.4" stroke-linejoin="round"/>`;
    if (o.contour !== false) s += `<path d="${prof.map(([z, r], i) => (i ? 'L' : 'M') + r1(V.X(z)) + ' ' + r1(V.Y(r))).join('')}" fill="none" stroke="${C.cont}" stroke-width="2.4" stroke-linejoin="round"/>`;
    return s;
  }
  // Rohteilumriss (gestrichelt)
  const raw = (V, R, z0, z1) => `<path d="M${r1(V.X(z1))} ${r1(V.Y(0))}V${r1(V.Y(R))}H${r1(V.X(z0))}" fill="none" stroke="${C.faint}" stroke-width="1.4" stroke-dasharray="6 4"/>`;
  // Spannbacke links
  const jaw = (V, z, R) => `<rect x="${r1(V.X(z) - 34)}" y="${r1(V.Y(R) - 26)}" width="34" height="26" fill="#c9d0d7" stroke="${C.edge}" stroke-width="1.2"/>` +
    `<rect x="${r1(V.X(z) - 54)}" y="${r1(V.Y(R) - 46)}" width="20" height="${r1(46 + R * V.s)}" fill="#dfe3e8" stroke="${C.edge}" stroke-width="1.2"/>`;
  const wAt = (V, label = 'W') => origin(r1(V.X(0)), r1(V.Y(0))) + txt(V.X(0) + 9, V.Y(0) + 19, label, { c: C.ink, w: 700 });
  const mAt = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="${C.ink}" stroke-width="1.4"/><path d="M${x} ${y}H${x - 7}A7 7 0 0 1 ${x} ${y - 7}z M${x} ${y}H${x + 7}A7 7 0 0 1 ${x} ${y + 7}z" fill="${C.ink}"/>` + txt(x + 9, y + 19, 'M', { c: C.ink, w: 700 });
  // Achsenkreuz des Drehens: +Z nach rechts, +X nach oben
  const zx = (x, y, L = 34) => `<path d="M${x + 8} ${y}H${x + L}" stroke="${C.edge}" stroke-width="1.6" marker-end="url(#Mk)"/>` + txt(x + L + 4, y + 5, '+Z', { c: C.edge, w: 700 }) +
    `<path d="M${x} ${y - 8}V${y - L}" stroke="${C.edge}" stroke-width="1.6" marker-end="url(#Mk)"/>` + txt(x - 6, y - L - 4, '+X', { c: C.edge, w: 700, a: 'end' });
  /* Werkzeuge (Bildschirmkoordinaten, Spitze bei x, y) */
  const ins = (pts, c = '#e0b04c') => `<path d="M${pts.map(p => r1(p[0]) + ' ' + r1(p[1])).join('L')}Z" fill="${c}" stroke="#8a6414" stroke-width="1.2" stroke-linejoin="round"/>`;
  function turnTool(x, y, o = {}) {
    // Raute 80°, Einstellwinkel 95°, Halter nach oben; inner: gespiegelt (Bohrstange nach rechts)
    const L = o.L || 26, f = o.inner ? 1 : -1;
    const a1 = rad(85), a2 = rad(5);
    const v1 = [Math.cos(a1), f * Math.sin(a1)], v2 = [Math.cos(a2), f * Math.sin(a2)];
    const P = [[x, y], [x + L * v2[0], y + L * v2[1]], [x + L * (v1[0] + v2[0]), y + L * (v1[1] + v2[1])], [x + L * v1[0], y + L * v1[1]]];
    let s = '';
    if (o.inner) s += `<rect x="${r1(x + 12)}" y="${r1(y + 4)}" width="${o.bar || 150}" height="18" fill="#c9d0d7" stroke="${C.edge}" stroke-width="1.2"/>`;
    else s += `<path d="M${r1(x + 8)} ${r1(y - 22)}L${r1(x + 34)} ${r1(y - 12)}V${r1(y - 92)}H${r1(x + 8)}Z" fill="#c9d0d7" stroke="${C.edge}" stroke-width="1.2"/>`;
    s += ins(P);
    return s + (o.p !== false ? dot(x, y, C.rapid, 3.2) : '');
  }
  function grooveTool(x, y, b, o = {}) {
    // Schneide unten (radial) bzw. links (axial); x, y = Ecke P (links unten)
    if (o.axial) return `<rect x="${r1(x)}" y="${r1(y - b)}" width="40" height="${r1(b)}" fill="#e0b04c" stroke="#8a6414" stroke-width="1.2"/><rect x="${r1(x + 40)}" y="${r1(y - b - 14)}" width="60" height="${r1(b + 28)}" fill="#c9d0d7" stroke="${C.edge}" stroke-width="1.2"/>` + dot(x, y, C.rapid, 3.2);
    return `<rect x="${r1(x)}" y="${r1(y - 40)}" width="${r1(b)}" height="40" fill="#e0b04c" stroke="#8a6414" stroke-width="1.2"/><rect x="${r1(x - 14)}" y="${r1(y - 100)}" width="${r1(b + 28)}" height="60" fill="#c9d0d7" stroke="${C.edge}" stroke-width="1.2"/>` + dot(x, y, C.rapid, 3.2);
  }
  function threadTool(x, y, o = {}) {
    const h = 22, w = h * Math.tan(rad(30));
    return `<path d="M${r1(x - w - 10)} ${r1(y - h - 50)}H${r1(x + w + 10)}V${r1(y - h)}H${r1(x - w - 10)}Z" fill="#c9d0d7" stroke="${C.edge}" stroke-width="1.2"/>` + ins([[x, y], [x + w, y - h], [x - w, y - h]]) + (o.p !== false ? dot(x, y, C.rapid, 3.2) : '');
  }
  function drillTool(x, y, d) {
    const hw = d / 2, tip = hw / Math.tan(rad(59));
    let s = `<path d="M${r1(x)} ${r1(y)}L${r1(x + tip)} ${r1(y - hw)}H${r1(x + 150)}V${r1(y + hw)}H${r1(x + tip)}Z" fill="#c9d0d7" stroke="${C.edge}" stroke-width="1.2"/>`;
    for (let k = 0; k < 5; k++) s += line(x + tip + 10 + k * 24, y - hw, x + tip + 24 + k * 24, y + hw, C.edge, 1);
    return s + `<rect x="${r1(x + 150)}" y="${r1(y - hw - 6)}" width="40" height="${r1(d + 12)}" fill="#e9ecef" stroke="${C.edge}" stroke-width="1.2"/>`;
  }
  const lab = (x, y, s, o = {}) => txt(x, y, s, { c: C.ink, w: 700, ...o });
  const note = (x, y, s, o = {}) => txt(x, y, s, { c: C.note, ...o });
  // Durchmessermaß: senkrechte Maßlinie von der Achse bis r, Beschriftung „Ø“
  const dia = (V, z, r, label, o = {}) => dimV(V.Y(0), V.Y(r), V.X(z), label, { from: o.from, left: o.left, ly: o.ly, p: o.p });
  const zdim = (V, z0, z1, y, label, o = {}) => dimH(V.X(z0), V.X(z1), y, label, o);

  /* ---------- Programmaufbau ---------- */
  F.aufbau = () => {
    const rows = [['%1 (WELLE)', '%'], ['N1 G54 G90 G18', 'N'], ['N2 G92 S3000', ''], ['N3 G96 S180 F0.25 T1 TC1 M4 M8', ''], ['N4 G0 X52 Z2 (ANFAHREN)', '( )'], ['…', ''], ['N20 G14 H0', ''], ['N21 M30', '']];
    let s = '';
    rows.forEach(([c, p], i) => {
      const y = 70 + i * 30;
      s += `<rect x="40" y="${y - 19}" width="300" height="26" rx="4" fill="${i === 0 ? '#e9f3f3' : '#f4f6f8'}" stroke="${C.faint}"/>` + txt(52, y, c, { c: C.ink, mono: true, size: 13.5 });
      if (p) s += par(372, y, p, { a: 'start', size: 14, p: p === '( )' ? '( )' : p });
    });
    return svg(W, 310, 'Aufbau eines Drehprogramms: Programmnummer, Kopf mit Nullpunkt und Technologie, Bearbeitung, Programmende M30', s);
  };
  F.g18 = () => {
    const V = view(470, 230, 3.4);
    let s = jaw(V, -60, 20) + part(V, [[0, 20], [-60, 20]], { contour: false }) + axisLine(40, 610, V.ay) + wAt(V);
    s += zx(150, 290);
    s += `<path d="M${V.X(0) + 30} ${V.ay}H${V.X(0) + 110}" stroke="${C.par}" stroke-width="2.2" marker-end="url(#Mt)"/>` + par(V.X(0) + 120, V.ay + 5, 'Z', { a: 'start', p: 'G18' });
    s += `<path d="M${V.X(0)} ${V.ay - 24}V${V.ay - 150}" stroke="${C.par}" stroke-width="2.2" marker-end="url(#Mt)"/>` + par(V.X(0) + 10, V.ay - 152, 'X', { a: 'start', p: 'G18' });
    s += par(40, 54, 'G18', { a: 'start' });
    return svg(W, 310, 'G18: Drehebene mit Z als Drehachse und X senkrecht dazu', s);
  };
  F.g54 = () => {
    const V = view(500, 240, 3.2);
    let s = `<rect x="40" y="70" width="60" height="200" fill="#dfe3e8" stroke="${C.edge}" stroke-width="1.2"/>` + jaw(V, -100, 24) + part(V, [[0, 24], [-110, 24]], { contour: false }) + axisLine(30, 620, V.ay);
    s += mAt(100, V.ay) + wAt(V);
    s += dimH(100, V.X(0), 290, 'G54', { from: [V.ay, V.ay], p: 'G54' });
    s += par(40, 40, 'G53', { a: 'start', p: 'G53' });
    return svg(W, 330, 'G54: Verschiebung vom Maschinennullpunkt M zum Werkstücknullpunkt W, G53 hebt sie auf', s);
  };
  F.g59 = () => {
    const V = view(540, 230, 3.2);
    let s = jaw(V, -110, 22) + part(V, [[0, 22], [-30, 22], [-30, 16], [-110, 16]].map(([z, r], i) => (i < 2 ? [z, r] : [z, r])), { contour: false }) + axisLine(40, 620, V.ay) + wAt(V);
    const x2 = V.X(-30);
    s += origin(x2, V.ay) + txt(x2 + 9, V.ay + 19, "W'", { c: C.ink, w: 700 });
    s += dimH(x2, V.X(0), 290, 'ZA', { from: [V.ay, V.ay], p: 'ZA' });
    s += txt(40, 58, 'G59 ZA-30', { c: C.ink, mono: true, w: 700 }) + txt(374, 58, 'G59 ZI…', { c: C.ink, mono: true, w: 700 });
    return svg(W, 310, "G59: Nullpunkt in Z um ZA verschieben, W' ist der neue Nullpunkt, G50 hebt auf", s);
  };
  F.g90 = () => {
    const V = view(540, 262, 4);
    const prof = [[0, 9], [-24, 9], [-24, 15], [-70, 15]];
    let s = jaw(V, -80, 18) + part(V, prof) + axisLine(30, 620, V.ay) + wAt(V);
    const P1 = [V.X(0), V.Y(9)], P2 = [V.X(-24), V.Y(15)];
    s += dot(...P1) + dot(...P2) + lab(P1[0] + 6, P1[1] - 8, 'P1') + lab(P2[0] - 8, P2[1] - 10, 'P2', { a: 'end' });
    s += dimV(V.Y(0), V.Y(15), V.X(-24) - 30, 'X / XA', { from: [V.X(-24), V.X(-24)], left: true, p: 'XA / ZA' });
    s += dimH(V.X(-24), V.X(0), V.Y(15) - 46, 'Z / ZA', { from: [V.Y(15), V.Y(9)], p: 'XA / ZA' });
    s += dimV(V.Y(9), V.Y(15), V.X(0) + 30, 'XI', { from: [V.X(0), V.X(-24)], p: 'XI / ZI' }) + dimH(V.X(-24), V.X(0), 300, 'ZI', { below: false, from: [V.ay, V.ay], p: 'XI / ZI' });
    return svg(W, 320, 'G90 Absolutmaß von W aus (X als Durchmesser), G91 bzw. XI ZI Kettenmaß vom vorigen Punkt', s);
  };
  F.tc = () => {
    const cx = 170, cy = 165, R = 100;
    let s = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#dfe3e8" stroke="${C.edge}" stroke-width="1.6"/><circle cx="${cx}" cy="${cy}" r="22" fill="#c9d0d7" stroke="${C.edge}"/>`;
    for (let k = 0; k < 8; k++) {
      const a = rad(-90 + k * 45), x = cx + Math.cos(a) * (R - 22), y = cy + Math.sin(a) * (R - 22);
      s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="15" fill="${k === 0 ? '#e0b04c' : '#fff'}" stroke="${C.edge}" stroke-width="1.2"/>` + txt(x, y + 5, 'T' + (k + 1), { c: C.ink, a: 'middle', size: 12, w: 700 });
    }
    s += par(cx, cy - R - 12, 'T', { p: 'T' });
    s += txt(320, 90, 'T1 TC1', { c: C.ink, mono: true, w: 700, size: 16 }) + leader(330, 96, 300, 130, 'T', { a: 'end' }) + leader(372, 96, 400, 130, 'TC');
    return svg(W, 300, 'T: Werkzeugplatz im Revolver, TC: Korrekturspeicher', s);
  };
  F.g14 = () => {
    const V = view(470, 270, 3.2);
    let s = jaw(V, -80, 20) + part(V, [[0, 20], [-80, 20]], { contour: false }) + axisLine(40, 620, V.ay) + wAt(V);
    const A = [V.X(4), V.Y(24)], P = [590, 60];
    s += turnTool(A[0], A[1], { p: false }) + dot(...A) + lab(A[0] - 6, A[1] + 18, 'Start', { a: 'end' });
    s += `<circle cx="${P[0]}" cy="${P[1]}" r="6" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/>` + lab(P[0] - 10, P[1] - 10, 'WWP', { a: 'end' });
    s += arrow(A[0] + 3, A[1] - 3, P[0] - 6, P[1] + 5, 'r', { dash: true, w: 2 }) + par((A[0] + P[0]) / 2 + 14, (A[1] + P[1]) / 2 + 12, 'H0', { a: 'start' });
    s += pathA(`M${A[0] - 8} ${A[1]}V${P[1]}H${P[0] - 8}`, 'r', { dash: true, w: 1.8 }) + par(A[0] - 14, (A[1] + P[1]) / 2, 'H1', { a: 'end' });
    s += pathA(`M${A[0]} ${A[1] + 10}H${P[0]}V${P[1] + 8}`, 'r', { dash: true, w: 1.8 }) + par(P[0] + 8, (A[1] + P[1]) / 2 + 60, 'H2', { a: 'start' });
    return svg(W, 316, 'G14: Werkzeugwechselpunkt anfahren, H0 gleichzeitig, H1 erst X, H2 erst Z', s);
  };
  F.mfunk = () => {
    const cx = 150, cy = 160;
    let s = `<circle cx="${cx}" cy="${cy}" r="86" fill="#dfe3e8" stroke="${C.edge}" stroke-width="1.6"/><circle cx="${cx}" cy="${cy}" r="34" fill="url(#HATCH)" stroke="${C.edge}" stroke-width="1.4"/>`;
    for (let k = 0; k < 3; k++) { const a = rad(90 + k * 120); s += `<rect x="-11" y="-74" width="22" height="38" fill="#c9d0d7" stroke="${C.edge}" transform="translate(${cx} ${cy}) rotate(${-90 + k * 120 + 90})"/>`; void a; }
    s += `<path d="M${cx + 60} ${cy - 92}A110 110 0 0 1 ${cx + 106} ${cy - 20}" fill="none" stroke="${C.feed}" stroke-width="2.6" marker-end="url(#Mg)"/>` + par(cx + 112, cy - 70, 'M3', { a: 'start' });
    s += `<path d="M${cx - 60} ${cy - 92}A110 110 0 0 0 ${cx - 106} ${cy - 20}" fill="none" stroke="${C.cont}" stroke-width="2.6" marker-end="url(#Mb)"/>` + par(cx - 112, cy - 70, 'M4', { a: 'end' });
    return svg(W, 290, 'M3 Spindel rechts, M4 links, M5 aus, M8/M9 Kühlmittel, M30 Programmende', s);
  };

  /* ---------- Technologie ---------- */
  function nGraph(o) {
    const x0 = 80, y0 = 260, w = 300, h = 200, dmax = 80, nmax = 4000;
    const X = d => x0 + d / dmax * w, Y = n => y0 - n / nmax * h;
    let s = `<path d="M${x0} ${y0 - h - 10}V${y0}H${x0 + w + 16}" stroke="${C.ink}" stroke-width="1.4" fill="none" marker-start="url(#Mk)" marker-end="url(#Mk)"/>`;
    s += txt(x0 + w + 12, y0 + 34, 'Ø', { c: C.note, a: 'end', w: 700 }) + txt(x0 - 8, y0 - h - 14, 'n', { c: C.note, a: 'end', w: 700 });
    for (const d of [20, 40, 60, 80]) s += txt(X(d), y0 + 16, d, { c: C.note, a: 'middle', size: 11 });
    for (const n of [1000, 2000, 3000, 4000]) s += txt(x0 - 6, Y(n) + 4, n, { c: C.note, a: 'end', size: 11 });
    if (o.vc) {
      let d = '';
      for (let k = 0; k <= 60; k++) { const dd = 6 + k * (dmax - 6) / 60, n = Math.min(o.cap || 1e9, o.vc * 1000 / (Math.PI * dd)); d += (k ? 'L' : 'M') + r1(X(dd)) + ' ' + r1(Y(Math.min(n, nmax))); }
      s += `<path d="${d}" stroke="${C.cont}" stroke-width="2.6" fill="none"/>`;
    }
    if (o.cap) s += dash(x0, Y(o.cap), x0 + w, Y(o.cap), C.rapid, 1.6) + par(x0 + w + 6, Y(o.cap) + 5, o.capLabel || 'S', { a: 'start', p: o.capP || 'S' });
    if (o.n) s += line(x0, Y(o.n), x0 + w, Y(o.n), C.feed, 2.6);
    return s;
  }
  F.g92 = () => {
    let s = nGraph({ vc: 180, cap: 3000, capLabel: 'G92 S3000', capP: 'S' });
    return svg(W, 304, 'G92: Drehzahlbegrenzung S bei konstanter Schnittgeschwindigkeit', s);
  };
  F.g96 = () => {
    let s = nGraph({ vc: 180, n: 1200 });
    s += par(410, 100, 'G96 S', { a: 'start', p: 'G96 S' });
    s += par(410, 126, 'G97 S', { a: 'start', p: 'G97 S' });
    return svg(W, 304, 'G96 konstante Schnittgeschwindigkeit, G97 konstante Drehzahl', s);
  };
  F.g95 = () => {
    const V = view(520, 230, 3.6);
    let s = jaw(V, -90, 20) + part(V, [[0, 20], [-90, 20]], { contour: false }) + axisLine(40, 620, V.ay);
    for (let k = 0; k < 6; k++) s += `<path d="M${r1(V.X(-6 - k * 9))} ${r1(V.Y(20))}l12 ${r1(20 * 3.6 * 0.12)}" stroke="${C.edge}" stroke-width="1" opacity=".6"/>`;
    const tx = V.X(-12);
    s += turnTool(tx, V.Y(20)) + arrow(tx - 6, V.Y(20) - 40, tx - 70, V.Y(20) - 40, 'g');
    s += dimH(V.X(-24), V.X(-15), V.Y(20) - 6, 'F', { p: 'G95 F' });
    return svg(W, 316, 'G95: Vorschub F in mm je Umdrehung, G94 in mm/min', s);
  };

  /* ---------- Wegbedingungen ---------- */
  const shaft = [[0, 9], [-3, 12], [-30, 12], [-30, 18], [-70, 18]];
  F.g0 = () => {
    const V = view(500, 262, 3.6);
    let s = jaw(V, -75, 22) + part(V, [[0, 22], [-75, 22]], { contour: false }) + axisLine(30, 620, V.ay) + wAt(V);
    const S = [V.X(30), V.Y(46)], E = [V.X(16), V.Y(13)];
    s += dot(...S) + lab(S[0] + 8, S[1] - 6, 'S') + arrow(S[0] - 3, S[1] + 3, E[0] + 5, E[1] - 5, 'r', { dash: true }) + turnTool(E[0], E[1]);
    s += lab(E[0] - 8, E[1] - 8, 'E', { a: 'end' });
    s += dia(V, 23, 13, 'X', { from: [E[0], E[0]], p: 'X / XA / XI' }) + dimH(V.X(0), E[0], 300, 'Z', { from: [V.ay, E[1]], p: 'Z / ZA / ZI' });
    return svg(W, 316, 'G0: Eilgang von S nach E, X als Durchmesser und Z vom Werkstücknullpunkt', s);
  };
  F.g1 = () => {
    const V = view(520, 262, 4);
    let s = jaw(V, -70, 20) + part(V, shaft) + raw(V, 20, -70, 0) + axisLine(30, 620, V.ay) + wAt(V);
    const S = [V.X(0), V.Y(12)], E = [V.X(-30), V.Y(12)];
    s += arrow(S[0] - 2, S[1] - 7, E[0] + 6, E[1] - 7, 'g') + turnTool(E[0] + 70, E[1], { p: false });
    s += dot(...S) + dot(...E) + lab(S[0] + 8, S[1] - 10, 'S') + lab(E[0] - 6, E[1] + 20, 'E', { a: 'end' });
    s += dimV(V.Y(0), V.Y(12), V.X(-30) - 26, 'X', { from: [E[0], E[0]], left: true, p: 'X / XA / XI' }) + dimH(V.X(-30), V.X(0), 300, 'Z', { from: [V.ay, V.ay], p: 'Z / ZA / ZI' });
    return svg(W, 316, 'G1: Gerade mit Vorschub von S nach E, Endpunkt X (Durchmesser) und Z', s);
  };
  F.g2 = () => {
    const V = view(520, 270, 4);
    // Kontur: Stirn bis X24, dann G3/G2 Rundung R8 in die Schulter
    const R = 8, cz = -14 - R, cr = 12 + R;
    let s = '';
    const pts = [[0, 12], [-14, 12]];
    for (let k = 1; k <= 12; k++) { const a = rad(270 - 90 * k / 12); pts.push([cz + R * Math.cos(a) + R, cr + R * Math.sin(a)]); }
    pts.push([-60, 20], [-60, 20]);
    const prof = [[0, 12], [-14, 12]];
    for (let k = 1; k <= 12; k++) { const a = rad(-90 - 90 * k / 12); prof.push([-14 + R * Math.cos(a), 12 + R + R * Math.sin(a)]); }
    prof.push([-70, 20]);
    s += jaw(V, -70, 20) + part(V, prof) + axisLine(30, 620, V.ay) + wAt(V);
    const S = [V.X(-14), V.Y(12)], E = [V.X(-22), V.Y(20)], M = [V.X(-14), V.Y(20)];
    s += dot(...S) + dot(...E) + lab(S[0] + 6, S[1] + 18, 'S') + lab(E[0] - 8, E[1] - 8, 'E', { a: 'end' });
    s += `<circle cx="${M[0]}" cy="${M[1]}" r="3" fill="${C.ink}"/>` + lab(M[0] + 6, M[1] - 6, 'M');
    s += pathA(`M${S[0]} ${S[1] - 6}A${R * 4 - 6} ${R * 4 - 6} 0 0 0 ${E[0] + 6} ${E[1]}`, 'g', { w: 2.2 });
    s += dimV(S[1], M[1], S[0] + 22, 'I', { from: [S[0], M[0]], p: 'I / K' }) + leader(M[0] + 4, M[1] - 4, M[0] + 64, M[1] - 30, 'R');
    s += dimV(V.Y(0), V.Y(20), V.X(-22) - 60, 'X', { from: [E[0], E[0]], left: true, p: 'X / Z' }) + dimH(V.X(-22), V.X(0), 304, 'Z', { from: [V.ay, V.ay], p: 'X / Z' });
    return svg(W, 320, 'G2/G3: Kreisbogen von S nach E um M, I und K inkremental oder R', s);
  };
  F.rn = () => {
    const V = view(540, 266, 4.2);
    const prof = [[0, 10], [-2, 12], [-28, 12]];
    for (let k = 1; k <= 8; k++) { const a = rad(-90 + 90 * k / 8); void a; }
    prof.push([-28, 15]);
    for (let k = 0; k <= 8; k++) { const a = rad(180 - 90 * k / 8); prof.push([-31 + 3 * Math.cos(a) + 0, 15 + 3 * Math.sin(a) + 0]); }
    const p2 = [[0, 10], [-2, 12], [-28, 12], [-28, 15]];
    for (let k = 0; k <= 8; k++) { const a = rad(0 + 90 * k / 8); p2.push([-31 + 3 * Math.cos(a), 15 + 3 * Math.sin(a)]); }
    p2.push([-70, 18]);
    let s = jaw(V, -70, 18) + part(V, p2) + axisLine(30, 620, V.ay) + wAt(V);
    s += leader(V.X(-1), V.Y(11), V.X(-2), V.Y(30), 'RN−', { p: 'RN−' }) + note(V.X(-2) + 44, V.Y(30) + 5, 'Fase');
    s += leader(V.X(-29), V.Y(17), V.X(-40), V.Y(32), 'RN+', { p: 'RN+', a: 'end' }) + note(V.X(-40) - 52, V.Y(32) + 5, 'Rundung', { a: 'end' });
    s += txt(40, 300, 'N10 G1 X24 Z0 RN-1   N11 G1 Z-28 RN3 …', { c: C.ink, mono: true });
    return svg(W, 314, 'RN: Rundung RN+ oder Fase RN− an einer Konturecke', s);
  };
  F.srk = () => {
    const ox = 60, oy = 220;
    let s = `<path d="M${ox} ${oy}H${ox + 520}" stroke="${C.cont}" stroke-width="2.6"/>` + `<rect x="${ox}" y="${oy}" width="520" height="40" fill="url(#HATCH)" stroke="none"/>`;
    // Werkzeug mit Schneidenradius
    const cx = 450, r = 28, cy = oy - r;
    s += `<path d="M${cx - r} ${cy}L${cx - r - 30} ${cy - 120}H${cx + 80}L${cx + r * 0.95} ${cy + r * 0.3}A${r} ${r} 0 0 1 ${cx - r} ${cy}Z" fill="#e0b04c" stroke="#8a6414" stroke-width="1.2"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.dim}" stroke-dasharray="4 3"/>` + dot(cx, cy, C.ink, 3) + lab(cx + 6, cy - 6, 'S');
    s += dash(cx - r, cy, cx - r, oy + 8, C.dim) + dash(cx - r - 10, oy, cx + 40, oy, C.dim) + dot(cx - r, oy, C.rapid, 4) + lab(cx - r - 8, oy - 6, 'P', { a: 'end' });
    s += arrow(cx - 60, cy - 40, cx - 160, cy - 40, 'g') ;
    s += par(cx + 70, cy - 70, 'G42', { a: 'start' });
    return svg(W, 314, 'Schneidenradiuskorrektur: G41 links, G42 rechts der Kontur, P theoretische Spitze, S Schneidenmittelpunkt', s);
  };
  F.g4 = () => {
    const V = view(500, 262, 4);
    let s = jaw(V, -70, 20) + part(V, [[0, 20], [-20, 20], [-20, 14], [-24, 14], [-24, 20], [-70, 20]]) + axisLine(30, 620, V.ay) + wAt(V);
    s += grooveTool(V.X(-24), V.Y(14), 4 * 4);
    s += `<path d="M${V.X(-22) + 40} ${V.Y(14) - 70}a16 16 0 1 1 -0.1 0" fill="none" stroke="${C.par}" stroke-width="1.6"/><path d="M${V.X(-22) + 40} ${V.Y(14) - 62}v8l6 4" stroke="${C.par}" stroke-width="1.6" fill="none"/>`;
    s += par(V.X(-22) + 64, V.Y(14) - 60, 'U', { a: 'start' });
    s += txt(40, 300, 'G4 U0.5', { c: C.ink, mono: true, w: 700 });
    return svg(W, 316, 'G4: Verweilzeit U in Sekunden', s);
  };

  /* ---------- Zyklen ---------- */
  F.g81 = () => {
    const V = view(560, 280, 5);
    const prof = [[0, 9], [-3, 12], [-28, 12], [-28, 16], [-38, 20], [-62, 20], [-62, 24], [-74, 24]];
    let s = jaw(V, -74, 24) + raw(V, 24, -74, 0) + part(V, prof);
    s += axisLine(30, 620, V.ay) + wAt(V);
    // Aufmaß (übertrieben gezeichnet)
    s += `<path d="M${V.X(1)} ${V.Y(10.2)}L${V.X(-2.2)} ${V.Y(13)}H${V.X(-27.2)}V${V.Y(17)}L${V.X(-37.4)} ${V.Y(21)}H${V.X(-62)}" fill="none" stroke="${C.cont}" stroke-width="1.2" stroke-dasharray="5 3"/>`;
    // Schnitte: Lage r, Ende z
    for (const [r, z] of [[22.6, -62], [20.6, -62], [18.6, -33.5], [16.6, -29], [14.6, -27.2], [13, -27.2]]) s += arrow(V.X(3), V.Y(r), V.X(z + 0.3), V.Y(r), 'g', { w: 1.6 });
    s += dimV(V.Y(22.6), V.Y(20.6), V.X(9), 'D', { from: [V.X(3), V.X(3)] });
    s += leader(V.X(-14), V.Y(13), V.X(-10), V.Y(5), 'AX', { p: 'AX' }) + leader(V.X(-27.2), V.Y(15), V.X(-20), V.Y(8), 'AZ', { p: 'AZ' });
    s += dot(V.X(3), V.Y(25.5)) + lab(V.X(3) + 8, V.Y(25.5) - 6, 'Start');
    return svg(W, 326, 'G81 Längsschruppen: Zustellung D, Aufmaße AX und AZ, Arten H1 H2 H3 H24, Kontur bis G80', s);
  };

  F.g82 = () => {
    const V = view(500, 280, 5);
    let s = jaw(V, -50, 24) + raw(V, 24, -50, 6) + part(V, [[0, 12], [-8, 12], [-8, 24], [-50, 24]]);
    s += axisLine(30, 620, V.ay) + wAt(V);
    for (const [z, r] of [[4, 0], [2, 0], [0.3, 12.2], [-2, 12.2], [-4, 12.2], [-7.7, 12.2]]) s += arrow(V.X(z), V.Y(27), V.X(z), V.Y(r + 0.4), 'g', { w: 1.6 });
    s += dimH(V.X(2), V.X(4), V.Y(27) - 14, 'D', { from: [V.Y(27), V.Y(27)] });
    s += dot(V.X(6.5), V.Y(28)) + lab(V.X(6.5) + 8, V.Y(28) - 6, 'Start');
    return svg(W, 326, 'G82 Planschruppen: Zustellung D in Z, Aufmaße AX AZ, Kontur bis G80', s);
  };

  F.g84 = () => {
    const V = view(470, 196, 3.6);
    let s = jaw(V, -70, 22);
    s += `<rect x="${V.X(-70)}" y="${V.Y(22)}" width="${70 * V.s}" height="${44 * V.s}" fill="url(#HATCH)" stroke="${C.edge}" stroke-width="1.4"/>`;
    s += `<path d="M${V.X(0) + 1} ${V.Y(5)}H${V.X(-30)}L${V.X(-33)} ${V.Y(0)}L${V.X(-30)} ${V.Y(-5)}H${V.X(0) + 1}" fill="#fff" stroke="${C.cont}" stroke-width="2.2"/>`;
    s += axisLine(30, 620, V.ay) + wAt(V);
    s += drillTool(V.X(6), V.ay, 10 * 4);
    s += dimH(V.X(-33), V.X(0), V.Y(22) - 18, 'ZA / ZI', { from: [V.Y(0), V.Y(22)], p: 'ZA / ZI' });
    s += dimH(V.X(0), V.X(6), V.Y(-22) + 20, 'V', { below: true, from: [V.ay, V.ay] }) + dimH(V.X(-12), V.X(0), V.Y(-22) - 12, 'D', { below: true, from: [V.Y(-5), V.Y(-5)] });
    return svg(W, 328, 'G84 Bohrzyklus: Tiefe ZA oder ZI, Zustellung D, Sicherheitsabstand V, Verweilzeit U', s);
  };

  F.g85 = () => {
    // nicht maßstäblich: Freistich vergrößert
    const V = view(500, 270, 8);
    const p = [[4, 10], [-10, 10], [-12.5, 8.4], [-16.2, 8.4], [-17, 9.2], [-17, 15], [-34, 15]];
    let s = part(V, p) + axisLine(30, 620, V.ay);
    const C0 = [V.X(-17), V.Y(10)];
    s += dash(V.X(-17), V.Y(10), V.X(-8), V.Y(10), C.dim) + dot(...C0, C.rapid, 4) + leader(C0[0] - 4, C0[1] + 4, C0[0] - 70, C0[1] + 40, 'XA / ZA', { a: 'end', p: 'XA / ZA' });
    s += dimH(V.X(-17), V.X(-10), V.Y(15) - 26, 'K', { from: [V.Y(15), V.Y(10)] }) + dimV(V.Y(10), V.Y(8.4), V.X(-6), 'I', { from: [V.X(-10), V.X(-12.5)] });
    return svg(W, 316, 'G85 Freistich an der Ecke XA ZA, H1 DIN 76 mit Tiefe I und Länge K, H2 und H3 DIN 509', s);
  };

  F.g86 = () => {
    const V = view(520, 280, 5);
    let s = jaw(V, -60, 22) + part(V, [[0, 22], [-20, 22], [-20, 15], [-30, 15], [-30, 22], [-60, 22]]) + axisLine(30, 620, V.ay) + wAt(V);
    const P = [V.X(-30), V.Y(22)];
    s += dot(...P, C.rapid, 4) + leader(P[0] - 3, P[1] - 3, P[0] - 60, P[1] - 40, 'XA / ZA', { a: 'end', p: 'XA / ZA' });
    s += dimH(V.X(-30), V.X(-20), V.Y(15) + 14, 'EB', { below: true, from: [V.Y(15), V.Y(15)], p: 'EB' }) + dimV(V.Y(22), V.Y(15), V.X(-20) + 22, 'ET', { from: [V.X(-20), V.X(-20)] });
    s += dash(V.X(-30), V.Y(19), V.X(-20), V.Y(19), C.dim) + dimV(V.Y(22), V.Y(19), V.X(-30) - 16, 'D', { left: true, from: [V.X(-30), V.X(-30)] });
    s += grooveTool(V.X(-27), V.Y(15), 3 * 5);
    return svg(W, 328, 'G86 radialer Einstich: Bezugspunkt XA ZA, Tiefe ET, Breite EB, Zustellung D', s);
  };

  F.g88 = () => {
    const V = view(500, 270, 4.6);
    let s = jaw(V, -60, 26) + part(V, [[0, 26], [-60, 26]], { contour: false }) + axisLine(30, 620, V.ay);
    s += `<path d="M${V.X(0)} ${V.Y(10)}H${V.X(-6)}V${V.Y(16)}H${V.X(0)}" fill="#fff" stroke="${C.cont}" stroke-width="2.2"/>` + wAt(V);
    const P = [V.X(0), V.Y(10)];
    s += dot(...P, C.rapid, 4) + leader(P[0] + 3, P[1] + 3, P[0] + 50, P[1] + 22, 'XA / ZA', { p: 'XA / ZA' });
    s += dimH(V.X(-6), V.X(0), V.Y(26) - 16, 'ET', { from: [V.Y(16), V.Y(26)] }) + dimV(V.Y(10), V.Y(16), V.X(-6) - 18, 'EB', { left: true, from: [V.X(-6), V.X(-6)], p: 'EB / EO' });
    s += grooveTool(V.X(0) + 10, V.Y(10), 6 * 4.6, { axial: true }) + arrow(V.X(0) + 120, V.Y(13), V.X(0) + 70, V.Y(13), 'g', { w: 2 });
    return svg(W, 322, 'G88 axialer Einstich: Bezugspunkt XA ZA, Tiefe ET, Breite EB', s);
  };

  F.g31 = () => {
    const V = view(520, 280, 5);
    let s = jaw(V, -50, 15) + part(V, [[0, 10], [-1.5, 12], [-24, 12], [-27, 11], [-27, 15], [-50, 15]]) + axisLine(30, 620, V.ay) + wAt(V);
    for (let z = -3; z > -22; z -= 1.5) s += `<path d="M${r1(V.X(z))} ${r1(V.Y(12))}l${r1(0.75 * 5)} ${r1(0.92 * 5)}l${r1(0.75 * 5)} ${r1(-0.92 * 5)}" stroke="${C.cont}" stroke-width="1.2" fill="none"/>`;
    const S = [V.X(6), V.Y(12)], E = [V.X(-22), V.Y(12)];
    s += dot(...S) + par(S[0] + 6, S[1] + 18, 'XS / ZS', { a: 'start', p: 'XS / ZS' }) + dot(...E) + leader(E[0] - 3, E[1] - 3, E[0] - 40, E[1] - 60, 'XA / ZA', { a: 'end', p: 'XA / ZA' });
    s += threadTool(V.X(-10), V.Y(12), { p: false }) + arrow(V.X(-2), V.Y(12) - 100, V.X(-18), V.Y(12) - 100, 'g');
    s += dimH(V.X(-7.5), V.X(-6), V.Y(12) + 38, 'F', { below: true, from: [V.Y(12), V.Y(12)] }) + dimV(V.Y(12), V.Y(10.8), V.X(-24) - 4, 'D', { left: true });
    return svg(W, 328, 'G31 Gewindezyklus: Start XS ZS, Ende XA ZA, Steigung F, Tiefe D, Schnitte Q', s);
  };

  F.g33 = () => {
    const V = view(520, 280, 5);
    let s = jaw(V, -50, 15) + part(V, [[0, 12], [-24, 12], [-24, 15], [-50, 15]]) + axisLine(30, 620, V.ay) + wAt(V);
    for (let z = -2; z > -22; z -= 1.5) s += `<path d="M${r1(V.X(z))} ${r1(V.Y(12))}l${r1(0.75 * 5)} ${r1(0.4 * 5)}l${r1(0.75 * 5)} ${r1(-0.4 * 5)}" stroke="${C.cont}" stroke-width="1.2" fill="none"/>`;
    s += threadTool(V.X(4), V.Y(11.6), { p: false }) + arrow(V.X(0), V.Y(11.6) - 100, V.X(-20), V.Y(11.6) - 100, 'g');
    s += dot(V.X(-22), V.Y(11.6)) + leader(V.X(-22) - 3, V.Y(11.6) - 3, V.X(-22) - 40, V.Y(11.6) - 50, 'X / Z', { a: 'end', p: 'X / Z' });
    s += dimH(V.X(-9.5), V.X(-8), V.Y(12) + 30, 'F', { below: true, from: [V.Y(12), V.Y(12)] });
    return svg(W, 322, 'G33 Gewindestrehlgang bis X Z mit Steigung F', s);
  };


  /* ---------- Programmtechnik ---------- */
  F.g22 = () => {
    const box = (x, y, w, h, lines, hl) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#f4f6f8" stroke="${C.faint}"/>` + lines.map((l, i) => txt(x + 12, y + 24 + i * 22, l, { c: i === hl ? C.par : C.ink, mono: true, w: i === hl ? 700 : 400 })).join('');
    let s = box(40, 40, 230, 160, ['%1 (HAUPTPROGRAMM)', 'N5 G0 X42 Z2', 'N6 G22 L100 H2', 'N7 G14 H0', 'N8 M30'], 2);
    s += box(370, 70, 230, 120, ['%L100 (EINSTICH)', 'N1 G1 X30', 'N2 G0 X42', 'N3 M17'], 0);
    s += pathA('M262 112C310 112 320 92 364 92', 'b') + pathA('M368 172C320 196 300 140 262 140', 'b');
    return svg(W, 250, 'G22: Unterprogramm L aufrufen, H Durchläufe, M17 springt zurück', s);
  };
  F.g23 = () => {
    let s = '';
    const L = ['N10 G0 X40 Z-10', 'N11 G1 X34', 'N12 G0 X40', 'N13 G59 ZI-8', 'N14 G23 N10 N13 H3', 'N15 G50'];
    L.forEach((l, i) => { s += `<rect x="40" y="${36 + i * 30}" width="250" height="24" rx="4" fill="${i >= 0 && i <= 3 ? '#e9f3f3' : '#f4f6f8'}" stroke="${C.faint}"/>` + txt(52, 53 + i * 30, l, { c: C.ink, mono: true, w: i === 4 ? 700 : 400 }); });
    s += pathA('M296 172C350 172 350 48 296 48', 'b');
    return svg(W, 260, 'G23: Programmteil von N bis N H-mal wiederholen', s);
  };

  return { get: id => (F[id] ? F[id]() : ''), has: id => !!F[id], ids: () => Object.keys(F) };
})();
if (typeof module !== 'undefined') module.exports = DGRAF;
