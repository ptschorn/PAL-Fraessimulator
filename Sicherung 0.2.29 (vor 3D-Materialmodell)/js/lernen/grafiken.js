/* ===== Grafiken der Befehlsübersicht: technische Zeichnungen mit allen Adressen =====
   Jede Grafik ist ein SVG im Stil einer Zyklusbeschreibung: Schnitt bzw. Draufsicht,
   Maßlinien und die Adressen des Befehls als Beschriftung (data-p = Adresse, für die Hervorhebung). */
const GRAF = (() => {
  const C = {
    ink: '#1c232b', dim: '#33404d', par: '#04797a', mat: '#e4e8ec', hatch: '#b3bcc5', edge: '#69737e',
    cont: '#1d5fb4', feed: '#169c52', rapid: '#d64545', faint: '#a3acb6', note: '#5d6873', point: '#1c232b'
  };
  let uid = 0;
  const r1 = n => Math.round(n * 10) / 10;
  const rad = a => a * Math.PI / 180;

  /* Grundgerüst: Muster und Pfeilspitzen mit eindeutigen Kennungen */
  function svg(w, h, label, body) {
    const id = 'gf' + (++uid);
    const mk = (n, c, s = 1) => `<marker id="${id}${n}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="${7 * s}" markerHeight="${7 * s}" orient="auto-start-reverse"><path d="M0 1.2L10 5L0 8.8z" fill="${c}"/></marker>`;
    const defs = `<defs><pattern id="${id}h" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${C.mat}"/><path d="M0 0V8" stroke="${C.hatch}" stroke-width="1.2"/></pattern>`
      + mk('d', C.dim) + mk('g', C.feed, 1.3) + mk('r', C.rapid, 1.3) + mk('b', C.cont, 1.3) + mk('k', C.ink, 1.2) + mk('t', C.par, 1.2) + '</defs>';
    return `<svg class="graf" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" font-family="IBM Plex Sans, Segoe UI, sans-serif">${defs}${body.replace(/#HATCH/g, `#${id}h`).replace(/#M([dgrbkt])/g, `#${id}$1`)}</svg>`;
  }

  /* Beschriftungen */
  const txt = (x, y, s, o = {}) => `<text x="${r1(x)}" y="${r1(y)}" font-size="${o.size || 13}" fill="${o.c || C.note}" text-anchor="${o.a || 'start'}"${o.w ? ` font-weight="${o.w}"` : ''}${o.mono ? ' font-family="IBM Plex Mono, Consolas, monospace"' : ''}>${s}</text>`;
  const par = (x, y, s, o = {}) => `<text class="gp" data-p="${o.p || s}" x="${r1(x)}" y="${r1(y)}" font-size="${o.size || 15}" font-weight="700" fill="${o.c || C.par}" text-anchor="${o.a || 'middle'}" font-family="IBM Plex Mono, Consolas, monospace">${s}</text>`;
  const line = (x1, y1, x2, y2, c = C.ink, w = 1.5, extra = '') => `<path d="M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}" stroke="${c}" stroke-width="${w}" fill="none"${extra}/>`;
  const dash = (x1, y1, x2, y2, c = C.faint, w = 1.2) => line(x1, y1, x2, y2, c, w, ' stroke-dasharray="5 4"');
  const arrow = (x1, y1, x2, y2, kind = 'g', o = {}) => {
    const c = { g: C.feed, r: C.rapid, b: C.cont, k: C.ink, t: C.par }[kind];
    return `<path d="M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}" stroke="${c}" stroke-width="${o.w || 2.6}" fill="none" marker-end="url(#M${kind})"${o.dash ? ' stroke-dasharray="7 5"' : ''}/>`;
  };
  const pathA = (d, kind = 'g', o = {}) => {
    const c = { g: C.feed, r: C.rapid, b: C.cont, k: C.ink, t: C.par }[kind];
    return `<path d="${d}" stroke="${c}" stroke-width="${o.w || 2.6}" fill="none"${o.end === false ? '' : ` marker-end="url(#M${kind})"`}${o.dash ? ' stroke-dasharray="7 5"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
  };
  const dot = (x, y, c = C.point, r = 4) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${c}"/>`;
  const ring = (x, y, r = 5, c = C.ink) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="#fff" stroke="${c}" stroke-width="1.6"/>`;
  const cross = (x, y, s = 7, c = C.ink) => line(x - s, y, x + s, y, c, 1.3) + line(x, y - s, x, y + s, c, 1.3);

  /* Maßlinien: waagerecht / senkrecht / schräg, mit Hilfslinien vom Element */
  function dimH(x1, x2, y, label, o = {}) {
    let s = '';
    if (o.from) { const [a, b] = o.from, d = Math.sign(y - a) || 1, e = Math.sign(y - b) || 1; s += line(x1, a + d * 3, x1, y + d * 5, C.faint, 1) + line(x2, b + e * 3, x2, y + e * 5, C.faint, 1); }
    s += `<path d="M${r1(x1)} ${r1(y)}L${r1(x2)} ${r1(y)}" stroke="${C.dim}" stroke-width="1.1" marker-start="url(#Md)" marker-end="url(#Md)"/>`;
    return s + par(o.lx != null ? o.lx : (x1 + x2) / 2, y + (o.below ? 17 : -6), label, o);
  }
  function dimV(y1, y2, x, label, o = {}) {
    let s = '';
    if (o.from) { const [a, b] = o.from, d = Math.sign(x - a) || 1, e = Math.sign(x - b) || 1; s += line(a + d * 3, y1, x + d * 5, y1, C.faint, 1) + line(b + e * 3, y2, x + e * 5, y2, C.faint, 1); }
    s += `<path d="M${r1(x)} ${r1(y1)}L${r1(x)} ${r1(y2)}" stroke="${C.dim}" stroke-width="1.1" marker-start="url(#Md)" marker-end="url(#Md)"/>`;
    const ly = o.ly != null ? o.ly : (y1 + y2) / 2 + 5;
    return s + par(o.left ? x - 7 : x + 7, ly, label, { ...o, a: o.left ? 'end' : 'start' });
  }
  function dimA(x1, y1, x2, y2, label, o = {}) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, off = o.off || 16;
    const a = [x1 + nx * off, y1 + ny * off], b = [x2 + nx * off, y2 + ny * off];
    let s = line(x1 + nx * 3, y1 + ny * 3, a[0] + nx * 5, a[1] + ny * 5, C.faint, 1) + line(x2 + nx * 3, y2 + ny * 3, b[0] + nx * 5, b[1] + ny * 5, C.faint, 1);
    s += `<path d="M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}" stroke="${C.dim}" stroke-width="1.1" marker-start="url(#Md)" marker-end="url(#Md)"/>`;
    return s + par((a[0] + b[0]) / 2 + nx * 14, (a[1] + b[1]) / 2 + ny * 14 + 5, label, o);
  }
  /* Winkelbogen um (cx,cy) von a1 nach a2 (Grad, mathematisch, y nach oben) */
  function angle(cx, cy, r, a1, a2, label, o = {}) {
    const p = a => [cx + r * Math.cos(rad(a)), cy - r * Math.sin(rad(a))];
    const [x1, y1] = p(a1), [x2, y2] = p(a2), big = Math.abs(a2 - a1) > 180 ? 1 : 0, sw = a2 > a1 ? 0 : 1;
    const m = p((a1 + a2) / 2), lr = o.lr || r + 16;
    const lx = cx + lr * Math.cos(rad((a1 + a2) / 2)), ly = cy - lr * Math.sin(rad((a1 + a2) / 2)) + 5;
    return `<path d="M${r1(x1)} ${r1(y1)}A${r} ${r} 0 ${big} ${sw} ${r1(x2)} ${r1(y2)}" stroke="${C.dim}" stroke-width="1.1" fill="none" marker-end="url(#Md)"/>` + (label ? par(lx, ly, label, o) : '') + (m && '');
  }
  /* Hinweislinie mit Beschriftung */
  const leader = (x1, y1, x2, y2, label, o = {}) => line(x1, y1, x2, y2, C.dim, 1) + dot(x1, y1, C.dim, 2) + par(x2 + (o.a === 'end' ? -4 : 4), y2 + 5, label, { a: o.a || 'start', ...o });

  /* Koordinatensymbole */
  const origin = (x, y, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${C.ink}" stroke-width="1.4"/><path d="M${x} ${y}V${y - r}A${r} ${r} 0 0 1 ${x + r} ${y}z M${x} ${y}V${y + r}A${r} ${r} 0 0 1 ${x - r} ${y}z" fill="${C.ink}"/>`;
  function axes(x, y, a = {}) {
    // a: { h: '+X', v: '+Y', len }
    const L = a.len || 34;
    let s = '';
    if (a.h) s += `<path d="M${x + 8} ${y}H${x + L}" stroke="${C.edge}" stroke-width="1.6" marker-end="url(#Mk)"/>` + txt(x + L + 4, y + 5, a.h, { c: C.edge, w: 700 });
    if (a.v) s += `<path d="M${x} ${y - 8}V${y - L}" stroke="${C.edge}" stroke-width="1.6" marker-end="url(#Mk)"/>` + txt(x - 6, y - L - 4, a.v, { c: C.edge, w: 700, a: 'end' });
    return s + origin(x, y) + (a.name ? txt(x - 10, y + 20, a.name, { c: C.ink, w: 700, a: 'end' }) : '');
  }
  const wsym = (x, y, n = 'W') => origin(x, y) + txt(x + 10, y + 19, n, { c: C.ink, w: 700 });

  /* Werkzeuge (Seitenansicht): Spitze bei (x, ytip), Durchmesser d in px */
  function tool(x, ytip, d, o = {}) {
    const fl = o.flute || Math.max(36, d * 2.2), sh = o.shank || 46, hw = d / 2, sw = Math.min(hw, Math.max(hw * 0.78, 5));
    let s = '';
    const top = ytip - fl;
    if (o.kind === 'drill') {
      const tip = hw * 0.6;
      s += `<path d="M${x - hw} ${top}V${ytip - tip}L${x} ${ytip}L${x + hw} ${ytip - tip}V${top}z" fill="#c9d0d7" stroke="${C.edge}" stroke-width="1.2"/>`;
      for (let k = 0; k < 4; k++) s += line(x - hw, top + 6 + k * (fl - tip) / 4, x + hw, top + 6 + k * (fl - tip) / 4 + hw * 0.7, C.edge, 1);
    } else if (o.kind === 'tap') {
      s += `<path d="M${x - hw} ${top}V${ytip - 4}L${x - hw + 4} ${ytip}H${x + hw - 4}L${x + hw} ${ytip - 4}V${top}z" fill="#c9d0d7" stroke="${C.edge}" stroke-width="1.2"/>`;
      for (let k = 4; k < fl - 4; k += 5) s += line(x - hw, ytip - k, x + hw, ytip - k - 3, C.edge, 0.9);
    } else {
      s += `<path d="M${x - hw} ${top}V${ytip}H${x + hw}V${top}z" fill="#c9d0d7" stroke="${C.edge}" stroke-width="1.2"/>`;
      for (let k = 0; k < 3; k++) s += `<path d="M${x - hw} ${top + 4 + k * fl / 3}Q${x} ${top + 4 + k * fl / 3 + 6} ${x + hw} ${top + 4 + k * fl / 3 + fl / 4}" stroke="${C.edge}" stroke-width="1" fill="none"/>`;
    }
    s += `<rect x="${x - sw}" y="${top - sh}" width="${2 * sw}" height="${sh}" rx="2" fill="#e9ecef" stroke="${C.edge}" stroke-width="1.2"/>`;
    return s;
  }
  /* Werkzeug in der Draufsicht */
  const toolTop = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e9ecef" stroke="${C.edge}" stroke-width="1.4"/><circle cx="${x}" cy="${y}" r="${Math.max(2, r * 0.3)}" fill="none" stroke="${C.edge}" stroke-width="1.2"/>`;

  /* Materialblock im Schnitt (mit Aussparungen als Pfad) */
  const block = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#HATCH)" stroke="${C.edge}" stroke-width="1.4"/>`;
  const cut = (d, o = {}) => `<path d="${d}" fill="#fff" stroke="${o.c || C.cont}" stroke-width="${o.w || 2.2}"/>`;
  const plate = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.mat}" stroke="${C.edge}" stroke-width="1.4"/>`;
  const title = (x, y, s) => txt(x, y, s, { c: C.note, size: 11.5, w: 600 }).replace('>' + s, ` letter-spacing="1.2">${s.toUpperCase()}`);

  /* Höhenmaße eines Bohr-/Taschenzyklus: W, V, ZI rechts neben dem Schnitt */
  function heights(xr, yTop, o) {
    // o: { W: y, V: y, Z: y, D: [y1, y2], dl: x links für D, label: 'ZI' }
    let s = '', col = xr;
    if (o.W != null) { s += dimV(o.W, yTop, col, 'W', { from: [o.wx || col - 40, o.sx || col - 40] }); col += 32; }
    if (o.V != null) { s += dimV(o.V, yTop, col, 'V', { from: [o.vx || col - 40, o.sx || col - 40] }); col += 32; }
    if (o.Z != null) s += dimV(yTop, o.Z, col, o.zl || 'ZI', { from: [o.sx || col - 40, o.zx || col - 40], p: o.zp || 'ZI ZA' });
    if (o.D) s += dimV(o.D[0], o.D[1], o.dl, 'D', { from: [o.dx, o.dx], left: true });
    if (o.za != null) s += dimV(yTop, o.Z, o.za, 'ZA', { from: [o.bx, o.bx], left: true, p: 'ZI ZA' }) + origin(o.bx, yTop, 6) + txt(o.bx + 9, yTop - 7, 'W', { c: C.ink, w: 700 });
    return s;
  }

  /* ---------- Hilfen für XY-Darstellungen ---------- */
  function plane(ox, oy, s) { return { P: (x, y) => [ox + x * s, oy - y * s], s, ox, oy }; }
  const arcPath = (cx, cy, r, a1, a2, cw) => {
    // mathematische Winkel; cw = im Uhrzeigersinn
    const p = a => [cx + r * Math.cos(rad(a)), cy - r * Math.sin(rad(a))];
    const [x1, y1] = p(a1), [x2, y2] = p(a2);
    let sweep = cw ? (a1 - a2 + 360) % 360 : (a2 - a1 + 360) % 360;
    return `M${r1(x1)} ${r1(y1)}A${r} ${r} 0 ${sweep > 180 ? 1 : 0} ${cw ? 1 : 0} ${r1(x2)} ${r1(y2)}`;
  };

  /* ===================== Grafiken je Lektion ===================== */
  const F = {};

  F.aufbau = () => {
    const L = [['%1', ' (HALTER)', 'Programmkopf: % und Nummer', '%1', 44],
      ['N10', ' G17 G54 G90 G94', 'Wegbedingungen', 'G…', 92],
      ['N20', ' T1 M6 (FRAESER D10)', 'Kommentar in Klammern', '( … ) / ;', 190],
      ['N30', ' S3000 F300 M3', 'Zusatzfunktionen', 'M…', 200],
      ['N40', ' G0 X10 Y10 Z2', 'Koordinaten', 'X Y Z', 140],
      ['N50', ' G1 Z-2', '', '', 0],
      ['N60', ' G0 Z50', '', '', 0],
      ['N70', ' M30', 'Programmende', 'M30', 86]];
    let s = `<rect x="20" y="20" width="300" height="${L.length * 30 + 20}" rx="8" fill="#fff" stroke="${C.faint}"/>`;
    L.forEach((l, i) => {
      const y = 45 + i * 30;
      s += txt(36, y, `<tspan fill="${C.par}" font-weight="700">${l[0]}</tspan><tspan fill="${C.ink}">${l[1].replace(/\(([^)]*)\)/, `<tspan fill="${C.note}" font-style="italic">($1)</tspan>`)}</tspan>`, { mono: true, size: 14 });
      if (l[2]) s += line(l[4], y + 5, 350, y + 5, C.faint, 1) + dot(l[4], y + 5, C.dim, 2.2) + par(358, y + 5, l[3], { a: 'start', size: 13 }) + txt(440, y + 5, l[2], { c: C.ink });
    });
    s += par(20, L.length * 30 + 66, 'N…', { a: 'start', size: 13 }) + txt(52, L.length * 30 + 66, 'Satznummer (freiwillig) · ein Satz = eine Zeile', { c: C.ink });
    return svg(640, L.length * 30 + 82, 'Aufbau eines PAL-Programms mit Programmkopf, Sätzen und Programmende', s);
  };

  // Gerade / Eilgang in der XY-Ebene mit Maßen zum Nullpunkt
  function moveXY(kind, label) {
    const { P } = plane(70, 250, 3.6), S = P(20, 15), E = P(110, 55);
    let s = plate(...P(0, 60), 140 * 3.6, 60 * 3.6) + axes(70, 250, { h: '+X', v: '+Y', len: 40 }) + txt(54, 272, 'W', { c: C.ink, w: 700 });
    s += arrow(S[0], S[1], E[0], E[1], kind, { dash: kind === 'r' });
    s += dot(...S) + dot(...E) + txt(S[0] - 6, S[1] + 18, 'S', { c: C.ink, w: 700, a: 'end' }) + txt(E[0] + 8, E[1] - 8, 'E', { c: C.ink, w: 700 });
    s += dimH(70, E[0], 290, 'X', { from: [250, E[1]], below: true, p: 'X Y Z' }) + dimV(250, E[1], 600, 'Y', { from: [70, E[0]], p: 'X Y Z' });
    s += dimH(S[0], E[0], 46, 'XI', { from: [S[1], E[1]], p: 'XA XI …' });
    s += txt(80, 22, label, { c: kind === 'r' ? C.rapid : C.feed, w: 600 });
    return s;
  }
  // Seitenansicht XZ: Bewegung in Z, Maß Z vom Nullpunkt W
  function moveZ(kind) {
    const yS = 150, x0 = 70;
    let s = title(20, 24, 'Seitenansicht – Bewegung in Z') + block(x0, yS, 470, 90) + axes(x0, yS, { h: '+X', v: '+Z', len: 40 }) + txt(x0 - 12, yS + 22, 'W', { c: C.ink, w: 700, a: 'end' });
    const tx = 330, zTo = kind === 'r' ? yS - 18 : yS + 34;
    if (kind !== 'r') s += cut(`M${tx - 18} ${yS}V${zTo}H${tx + 18}V${yS}`, { c: C.cont });
    s += tool(tx, zTo, 36, { flute: 32, shank: 22 });
    s += arrow(tx, 34, tx, zTo - 58, kind, { dash: kind === 'r', w: 2.2 });
    s += dimV(yS, zTo, 420, 'Z', { from: [x0 + 10, tx + 20], p: 'X Y Z' });
    s += txt(446, kind === 'r' ? yS - 4 : yS + 22, kind === 'r' ? 'z. B. Z2 – über dem Material' : 'z. B. Z-4 – Frästiefe', { c: C.note });
    s += txt(20, 270, 'XA YA ZA: diese Achse absolut · XI YI ZI: diese Achse inkremental (vom aktuellen Punkt)', { c: C.note, size: 12.5 });
    return svg(640, 284, 'Seitenansicht: Zustellung in Z, Maß Z vom Werkstücknullpunkt', s);
  }
  F.g0 = () => svg(640, 320, 'G0: Eilgang vom Startpunkt S zum Zielpunkt E, Maße X und Y vom Werkstücknullpunkt', moveXY('r', 'Eilgang – ohne Vorschub, nicht im Material')) + moveZ('r');
  F.g1 = () => {
    let s = moveXY('g', 'Gerade mit Vorschub F');
    s += txt(70, 330, 'Statt X Y auch:', { c: C.note }) + par(180, 330, 'D AS', { a: 'start', size: 13 }) + txt(225, 330, 'Länge und Winkel ·', { c: C.note });
    s += par(352, 330, 'RN', { a: 'start', size: 13 }) + txt(376, 330, 'Rundung / Fase zum nächsten Element', { c: C.note });
    return svg(640, 345, 'G1: Gerade mit Vorschub von S nach E, Endpunkt X und Y', s) + moveZ('g');
  };
  F.g1das = () => {
    const S = [120, 250], A = 32, Lp = 330, E = [S[0] + Lp * Math.cos(rad(A)), S[1] - Lp * Math.sin(rad(A))];
    let s = plate(50, 56, 500, 234) + arrow(...S, ...E, 'g') + dot(...S) + dot(...E) + dash(S[0], S[1], S[0] + 380, S[1]);
    s += txt(S[0] - 10, S[1] + 18, 'S', { c: C.ink, w: 700, a: 'end' }) + txt(E[0] + 8, E[1] - 6, 'E', { c: C.ink, w: 700 });
    s += angle(S[0], S[1], 110, 0, A, 'AS', { lr: 128 });
    s += dimA(...S, ...E, 'D', { off: -22 });
    s += axes(50, 290, { h: '+X', v: '+Y', len: 30 }) + txt(36, 312, 'W', { c: C.ink, w: 700 });
    s += dimH(50, E[0], 36, 'X', { from: [290, E[1]], p: 'X oder Y' }) + dimV(290, E[1], 605, 'Y', { from: [50, E[0]], p: 'X oder Y' });
    s += txt(440, 150, 'statt D geht auch', { c: C.note }) + txt(440, 168, 'eine Koordinate von E:', { c: C.note }) + txt(440, 186, 'G1 X… AS…', { c: C.ink, mono: true, w: 700 });
    s += txt(320, 330, 'AS: Winkel zur +X-Achse, gegen den Uhrzeigersinn positiv', { c: C.note, a: 'middle' });
    return svg(640, 345, 'G1 mit Länge D und Winkel AS, alternativ Endpunkt X oder Y', s);
  };

  function circ(cw) {
    const { P, s: sc } = plane(60, 270, 3.0), M = [75, 35], R = 30, a1 = cw ? 160 : 20, a2 = cw ? 60 : 120;
    const S = [M[0] + R * Math.cos(rad(a1)), M[1] + R * Math.sin(rad(a1))], E = [M[0] + R * Math.cos(rad(a2)), M[1] + R * Math.sin(rad(a2))];
    const [mx, my] = P(...M), [sx, sy] = P(...S), [ex, ey] = P(...E);
    let s = plate(60, 56, 345, 214) + axes(60, 270, { h: '+X', v: '+Y', len: 38 }) + txt(44, 292, 'W', { c: C.ink, w: 700 });
    s += `<circle cx="${mx}" cy="${my}" r="${R * sc}" fill="none" stroke="${C.faint}" stroke-dasharray="4 4"/>`;
    s += pathA(arcPath(mx, my, R * sc, a1, a2, cw), 'g');
    s += cross(mx, my) + dot(sx, sy) + dot(ex, ey) + txt(mx + 8, my + 18, 'M', { c: C.ink, w: 700 });
    s += txt(sx + (cw ? -10 : 10), sy + 20, 'S', { c: C.ink, w: 700, a: cw ? 'end' : 'start' }) + txt(ex + 8, ey - 8, 'E', { c: C.ink, w: 700 });
    s += dimH(sx, mx, Math.max(sy, my) + 34 + (cw ? 0 : 50), 'I', { from: [sy, my], below: true });
    s += dimV(sy, my, cw ? sx - 26 : sx + 30, 'J', { from: [sx, mx], left: cw });
    s += dimH(60, ex, 34, 'X', { from: [270, ey] }) + dimV(270, ey, 430, 'Y', { from: [60, ex] });
    s += txt(470, 120, cw ? 'G2: im Uhrzeigersinn' : 'G3: gegen Uhrzeigersinn', { c: C.feed, w: 600 });
    s += txt(470, 142, 'I, J: Mittelpunkt M,', { c: C.note }) + txt(470, 160, 'vom Startpunkt S aus', { c: C.note });
    s += txt(470, 186, 'X, Y: Endpunkt E', { c: C.note });
    return svg(640, 330, `${cw ? 'G2' : 'G3'}: Kreisbogen von S nach E um M, I und J vom Startpunkt, Endpunkt X Y`, s);
  }
  F.g2 = () => circ(true);
  F.g3 = () => circ(false);

  F.kreisr = () => {
    const S = [170, 210], E = [330, 130], R = 110;
    const mx = (S[0] + E[0]) / 2, my = (S[1] + E[1]) / 2, dx = E[0] - S[0], dy = E[1] - S[1], q = Math.hypot(dx, dy), h = Math.sqrt(R * R - q * q / 4);
    const M1 = [mx + dy / q * h, my - dx / q * h], M2 = [mx - dy / q * h, my + dx / q * h];
    let s = plate(70, 4, 375, 330) + `<path d="M${S[0]} ${S[1]}A${R} ${R} 0 0 0 ${E[0]} ${E[1]}" stroke="${C.feed}" stroke-width="2.8" fill="none" marker-end="url(#Mg)"/>`;
    s += `<path d="M${S[0]} ${S[1]}A${R} ${R} 0 1 1 ${E[0]} ${E[1]}" stroke="#7a3fc0" stroke-width="2.4" fill="none" stroke-dasharray="7 5" marker-end="url(#Mk)"/>`;
    s += cross(...M1) + cross(...M2) + dot(...S) + dot(...E);
    s += line(...M1, ...S, C.dim, 1) + par((M1[0] + S[0]) / 2 - 12, (M1[1] + S[1]) / 2 + 4, 'R', {});
    s += txt(S[0] - 10, S[1] + 18, 'S', { c: C.ink, w: 700, a: 'end' }) + txt(E[0] + 10, E[1] + 4, 'E', { c: C.ink, w: 700 }) + par(E[0] + 26, E[1] + 4, 'X Y', { a: 'start', size: 13 });
    s += par(455, 275, 'G2', { a: 'start', size: 13, p: 'G2 G3' }) + txt(481, 275, 'im Uhrzeigersinn', { c: C.note }) + par(455, 295, 'G3', { a: 'start', size: 13, p: 'G2 G3' }) + txt(481, 295, 'gegen Uhrzeigersinn', { c: C.note });
    s += txt(455, 90, 'G3 X… Y… R20', { mono: true, c: C.ink, w: 700 }) + txt(455, 110, 'R+ : kurzer Bogen ≤ 180°', { c: C.feed, w: 600 });
    s += txt(455, 150, 'G3 X… Y… R-20', { mono: true, c: C.ink, w: 700 }) + txt(455, 170, 'R− : langer Bogen > 180°', { c: '#7a3fc0', w: 600 });
    s += txt(455, 215, 'Vollkreis mit R nicht möglich', { c: C.note }) + txt(455, 233, '→ dafür I/J verwenden', { c: C.note });
    return svg(640, 340, 'Kreisbogen mit Radius R: kurzer Bogen mit R+, langer Bogen mit R−', s);
  };

  F.kreisvar = () => {
    const { P, s: sc } = plane(70, 280, 3.1), M = [80, 45], R = 28, a1 = -20, a2 = 110;
    const [mx, my] = P(...M), S = [mx + R * sc * Math.cos(rad(a1)), my - R * sc * Math.sin(rad(a1))];
    let s = plate(70, 42, 355, 238) + axes(70, 280, { h: '+X', v: '+Y', len: 38 }) + txt(54, 302, 'W', { c: C.ink, w: 700 });
    s += pathA(arcPath(mx, my, R * sc, a1, a2, false), 'g') + cross(mx, my) + dot(...S);
    s += line(mx, my, ...S, C.faint, 1) + line(mx, my, mx + R * sc * Math.cos(rad(a2)), my - R * sc * Math.sin(rad(a2)), C.faint, 1);
    s += angle(mx, my, 40, a1, a2, 'AO', { lr: 58 });
    s += txt(S[0] + 8, S[1] + 16, 'S', { c: C.ink, w: 700 }) + txt(mx - 10, my + 22, 'M', { c: C.ink, w: 700, a: 'end' });
    s += dimH(70, mx, 312, 'IA', { from: [280, my], below: true }) + dimV(280, my, 44, 'JA', { from: [70, mx], left: true });
    const Ek = [mx + R * sc * Math.cos(rad(a2)), my - R * sc * Math.sin(rad(a2))];
    s += dot(...Ek) + txt(Ek[0] - 10, Ek[1] - 8, 'E', { c: C.ink, w: 700, a: 'end' });
    s += dimH(70, Ek[0], 30, 'X', { from: [280, Ek[1]], p: 'X Y' }) + dimV(280, Ek[1], 444, 'Y', { from: [70, Ek[0]], p: 'X Y' });
    s += txt(470, 110, 'IA, JA: Mittelpunkt', { c: C.note }) + txt(470, 130, 'absolut von W aus', { c: C.note });
    s += txt(470, 160, 'AO: Öffnungswinkel', { c: C.note }) + txt(470, 180, 'oder Endpunkt E', { c: C.note }) + txt(470, 198, 'mit X Y', { c: C.note });
    return svg(640, 340, 'Kreisbogen mit Mittelpunkt IA JA und Öffnungswinkel AO', s);
  };

  F.helix = () => {
    let s = title(20, 24, 'Draufsicht') + title(360, 24, 'Seitenansicht');
    s += plate(40, 44, 300, 236);
    const cx = 150, cy = 150, R = 80, Sx = cx + R * Math.cos(rad(35)), Sy = cy - R * Math.sin(rad(35));
    s += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${C.feed}" stroke-width="2.6"/>` + cross(cx, cy) + dot(Sx, Sy);
    s += txt(Sx + 8, Sy - 8, 'S = E', { c: C.ink, w: 700 }) + par(Sx + 8, Sy - 26, 'X Y', { a: 'start', size: 13 }) + txt(cx - 8, cy + 18, 'M', { c: C.ink, w: 700, a: 'end' });
    s += dimH(Sx, cx, cy + R + 22, 'I', { from: [Sy, cy], below: true, p: 'I J' }) + dimV(Sy, cy, Sx + 46, 'J', { from: [Sx, cx], p: 'I J' });
    // Seitenansicht: Schraubenlinie
    const x0 = 390, x1 = 560, top = 80, bot = 230;
    s += block(370, top, 210, 190) + cut(`M${x0} ${top}V${bot}H${x1}V${top}`, { c: C.cont });
    for (let k = 0; k < 4; k++) {
      const y = top + k * (bot - top) / 4;
      s += `<path d="M${x1} ${y}C${x1 - 40} ${y + 10} ${x0 + 40} ${y + 10} ${x0} ${y + 18.75}" stroke="${C.feed}" stroke-width="2.4" fill="none"/>`;
      s += `<path d="M${x0} ${y + 18.75}C${x0 + 40} ${y + 27} ${x1 - 40} ${y + 27} ${x1} ${y + 37.5}" stroke="${C.feed}" stroke-width="1.6" fill="none" stroke-dasharray="5 4"/>`;
    }
    s += dimV(top, bot, 610, 'Z', { from: [x1, x1] }) + txt(600, top - 10, 'Endtiefe', { c: C.note, a: 'end' });
    s += txt(20, 300, 'G2/G3 mit Z: Kreisbogen und gleichzeitige Zustellung · I J: Mittelpunkt vom Startpunkt aus', { c: C.note, size: 12.5 });
    return svg(640, 312, 'Schraubenlinie: Kreisbogen mit gleichzeitiger Bewegung in Z bis zur Endtiefe Z', s);
  };

  function corner(chamfer) {
    const A = [80, 250], K = [260, 90], B = [560, 90];
    let s = dash(...A, ...K) + dash(...K, ...B) + dot(...K, C.faint);
    const r = 70;
    const u1 = [(A[0] - K[0]), (A[1] - K[1])], l1 = Math.hypot(...u1), u2 = [B[0] - K[0], B[1] - K[1]], l2 = Math.hypot(...u2);
    const half = Math.acos((u1[0] * u2[0] + u1[1] * u2[1]) / l1 / l2) / 2, t = chamfer ? r : r / Math.tan(half);
    const T1 = [K[0] + u1[0] / l1 * t, K[1] + u1[1] / l1 * t], T2 = [K[0] + u2[0] / l2 * t, K[1] + u2[1] / l2 * t];
    const fillTo = chamfer ? `L${r1(T2[0])} ${r1(T2[1])}` : `A${r} ${r} 0 0 1 ${r1(T2[0])} ${r1(T2[1])}`;
    s = `<path d="M${A[0]} ${A[1]}L${r1(T1[0])} ${r1(T1[1])}${fillTo}L${B[0]} ${B[1]}V272H${A[0]}z" fill="${C.mat}" stroke="${C.edge}" stroke-width="1"/>` + s;
    s += line(...A, ...T1, C.cont, 3) + line(...T2, ...B, C.cont, 3);
    s += chamfer ? line(...T1, ...T2, C.feed, 3.2) : `<path d="M${r1(T1[0])} ${r1(T1[1])}A${r} ${r} 0 0 1 ${r1(T2[0])} ${r1(T2[1])}" stroke="${C.feed}" stroke-width="3.2" fill="none"/>`;
    s += par(K[0] - 70, K[1] - 14, 'X Y', { a: 'start', size: 14 }) + txt(K[0] - 28, K[1] - 14, 'theoretischer Eckpunkt', { c: C.note });
    if (chamfer) s += dimA(...T1, ...T2, 'RN−', { off: 18, p: 'RN-…' }) ;
    else {
      const bis = [(u1[0] / l1 + u2[0] / l2), (u1[1] / l1 + u2[1] / l2)], bl = Math.hypot(...bis), dC = r / Math.sin(half);
      const Mc = [K[0] + bis[0] / bl * dC, K[1] + bis[1] / bl * dC];
      s += cross(...Mc, 5) + line(...Mc, ...T2, C.dim, 1) + par((Mc[0] + T2[0]) / 2 + 22, (Mc[1] + T2[1]) / 2 + 8, 'RN', { p: 'RN+…' });
    }
    s += txt(110, 296, chamfer ? 'RN−: Fase mit der Länge RN zwischen zwei Elementen' : 'RN+: Rundung mit Radius RN zwischen zwei Elementen', { c: C.note });
    return svg(640, 305, chamfer ? 'RN minus: Fase zwischen zwei Elementen' : 'RN plus: Verrundung zwischen zwei Elementen', s);
  }
  F.rnp = () => corner(false);
  F.rnm = () => corner(true);

  F.g9091 = () => {
    let s = title(20, 24, 'G90 – Absolutmaß') + title(340, 24, 'G91 – Kettenmaß');
    const pts = [[20, 15], [55, 35], [95, 25]];
    const left = plane(40, 240, 2.4), right = plane(360, 240, 2.4);
    for (const [pl, abs] of [[left, true], [right, false]]) {
      const Q = pts.map(p => pl.P(...p));
      s += plate(pl.ox, 50, 262, 190) + axes(pl.ox, pl.oy, { h: '+X', v: '+Y', len: 30 });
      s += pathA(`M${Q.map(q => q.join(' ')).join('L')}`, 'g', { end: false });
      Q.forEach((q, i) => { s += dot(...q) + txt(q[0], q[1] - 10, 'P' + (i + 1), { c: C.ink, w: 700, a: 'middle' }); });
      Q.forEach((q, i) => {
        const x0 = abs ? pl.ox : (i ? Q[i - 1][0] : pl.ox), lvl = 262 + i * 18;
        s += dimH(x0, q[0], lvl, abs ? 'X' + (i + 1) : 'XI' + (i + 1), { size: 12, below: false, p: abs ? 'G90' : 'G91' });
      });
    }
    s += txt(20, 335, 'Jeder Wert vom Nullpunkt W', { c: C.note }) + txt(340, 335, 'Jeder Wert vom vorherigen Punkt', { c: C.note });
    let t = title(20, 24, 'Achsweise gemischt: XA YA ZA und XI YI ZI');
    const pl = plane(60, 250, 3.2), P1 = pl.P(30, 20), P2 = pl.P(100, 50);
    t += plate(60, 50, 390, 200) + axes(60, 250, { h: '+X', v: '+Y', len: 32 }) + txt(44, 272, 'W', { c: C.ink, w: 700 });
    t += arrow(...P1, P2[0] - 4, P2[1] + 2, 'g') + dot(...P1) + dot(...P2) + txt(P1[0] - 8, P1[1] + 18, 'P1', { c: C.ink, w: 700, a: 'end' }) + txt(P2[0] + 10, P2[1] - 6, 'P2', { c: C.ink, w: 700 });
    t += dimH(60, P2[0], 280, 'XA', { from: [250, P2[1]], below: true, p: 'XA YA ZA' });
    t += dimV(P1[1], P2[1], P2[0] + 40, 'YI', { from: [P1[0], P2[0]], p: 'XI YI ZI' });
    t += txt(470, 110, 'G1 XA100 YI30', { c: C.ink, mono: true, w: 700 }) + txt(470, 134, 'X absolut von W,', { c: C.note }) + txt(470, 152, 'Y vom vorherigen Punkt –', { c: C.note }) + txt(470, 170, 'egal ob G90 oder G91 gilt', { c: C.note });
    t += txt(470, 200, 'gilt nur für diesen Satz', { c: C.note });
    return svg(640, 345, 'G90 Absolutmaß und G91 Kettenmaß im Vergleich', s) + svg(640, 310, 'Achsweise absolut XA und inkremental YI im selben Satz', t);
  };

  F.g1011 = () => {
    const { P } = plane(60, 280, 3.2), pol = [55, 30], [px, py] = P(...pol), RP = 42, AP = 35;
    const E = [px + RP * 3.2 * Math.cos(rad(AP)), py - RP * 3.2 * Math.sin(rad(AP))];
    let s = plate(60, 40, 390, 240) + axes(60, 280, { h: '+X', v: '+Y', len: 38 }) + txt(44, 302, 'W', { c: C.ink, w: 700 });
    s += cross(px, py, 8) + txt(px - 10, py + 20, 'Pol', { c: C.ink, w: 700, a: 'end' }) + dash(px, py, px + 180, py);
    s += arrow(px, py, ...E, 'g') + dot(...E) + txt(E[0] + 8, E[1] - 6, 'E', { c: C.ink, w: 700 });
    s += angle(px, py, 70, 0, AP, 'AP', { lr: 88 }) + dimA(px, py, ...E, 'RP', { off: -30 });
    s += dimH(60, px, 312, 'IA', { from: [280, py], below: true }) + dimV(280, py, 34, 'JA', { from: [60, px], left: true });
    s += txt(470, 90, 'Pol: IA JA absolut', { c: C.note }) + txt(470, 110, 'oder I J vom Werkzeug', { c: C.note });
    s += txt(470, 140, 'AP: Winkel absolut', { c: C.note }) + txt(470, 160, 'AI: Winkel inkremental', { c: C.note });
    s += txt(470, 190, 'G10 Eilgang, G11 Vorschub', { c: C.note });
    let t = title(20, 24, 'Pol inkremental I J · Winkel inkremental AI');
    const T = [120, 250], Pl = [250, 190], R2 = 150, a1 = 15, a2 = 60;
    const E1 = [Pl[0] + R2 * Math.cos(rad(a1)), Pl[1] - R2 * Math.sin(rad(a1))], E2 = [Pl[0] + R2 * Math.cos(rad(a2)), Pl[1] - R2 * Math.sin(rad(a2))];
    t += plate(60, 40, 390, 232) + toolTop(...T, 14) + txt(T[0], T[1] - 24, 'Werkzeug', { c: C.ink, w: 700, a: 'middle' }) + cross(...Pl, 8) + txt(Pl[0] - 10, Pl[1] + 22, 'Pol', { c: C.ink, w: 700, a: 'end' });
    t += dimH(T[0], Pl[0], 285, 'I', { from: [T[1], Pl[1]], below: true, p: 'I J' }) + dimV(T[1], Pl[1], 40, 'J', { from: [T[0], Pl[0]], left: true, p: 'I J' });
    t += dash(...Pl, Pl[0] + 190, Pl[1]) + line(...Pl, ...E1, C.faint, 1) + line(...Pl, ...E2, C.dim, 1);
    t += dot(...E1) + txt(E1[0] + 8, E1[1] + 4, 'P1', { c: C.ink, w: 700 }) + dot(...E2) + txt(E2[0] + 8, E2[1] - 4, 'P2', { c: C.ink, w: 700 });
    t += `<path d="${arcPath(...Pl, R2, a1, a2, false)}" stroke="${C.feed}" stroke-width="2.4" fill="none" marker-end="url(#Mg)"/>`;
    t += angle(...Pl, 60, a1, a2, 'AI', { lr: 78 }) + par((Pl[0] + E2[0]) / 2 - 18, (Pl[1] + E2[1]) / 2 + 4, 'RP');
    t += txt(470, 90, 'AI: Winkel ab dem', { c: C.note }) + txt(470, 108, 'letzten Polarwinkel', { c: C.note });
    t += par(470, 150, 'Z', { a: 'start' }) + txt(488, 150, 'zusätzlich Höhe', { c: C.note }) + txt(470, 168, '(z. B. G10 … Z2)', { c: C.note });
    return svg(640, 340, 'Polarkoordinaten: Pol IA JA, Polarradius RP und Polarwinkel AP', s) + svg(640, 310, 'Pol inkremental I J vom Werkzeug, Polarwinkel inkremental AI', t);
  };

  F.g1213 = () => {
    const cx = 250, cy = 190, R = 120, a1 = 25, a2 = 125;
    let s = plate(60, 40, 365, 260) + axes(60, 300, { h: '+X', v: '+Y', len: 32 }) + txt(44, 322, 'W', { c: C.ink, w: 700 });
    s += cross(cx, cy, 8) + txt(cx + 10, cy + 22, 'Pol', { c: C.ink, w: 700 }) + dash(cx, cy, cx + 170, cy);
    const S = [cx + R * Math.cos(rad(a1)), cy - R * Math.sin(rad(a1))], E = [cx + R * Math.cos(rad(a2)), cy - R * Math.sin(rad(a2))];
    s += pathA(arcPath(cx, cy, R, a1, a2, false), 'g') + dot(...S) + txt(S[0] + 8, S[1] + 16, 'S', { c: C.ink, w: 700 });
    s += line(cx, cy, ...S, C.faint, 1) + line(cx, cy, ...E, C.faint, 1) + dot(...E) + txt(E[0] - 10, E[1] - 6, 'E', { c: C.ink, w: 700, a: 'end' });
    s += angle(cx, cy, 44, 0, a2, 'AP', { lr: 60 }) + angle(cx, cy, 82, a1, a2, 'AI', { lr: 98 });
    s += par(cx + R * 0.55 * Math.cos(rad(a1)) + 4, cy - R * 0.55 * Math.sin(rad(a1)) + 20, 'RP');
    s += dimH(60, cx, 334, 'IA', { from: [300, cy], below: true, p: 'IA JA' }) + dimV(300, cy, 30, 'JA', { from: [60, cx], left: true, p: 'IA JA' });
    s += txt(430, 230, 'G13: gegen den Uhrzeigersinn', { c: C.feed, w: 600 }) + txt(430, 250, 'G12: im Uhrzeigersinn', { c: C.note });
    s += txt(430, 276, 'AP: Endwinkel absolut', { c: C.note }) + txt(430, 294, 'AI: Winkel ab Startpunkt', { c: C.note });
    return svg(640, 360, 'G12/G13: Kreisbogen um den Pol mit Endwinkel AP und Radius RP', s);
  };

  F.g4 = () => {
    let s = block(120, 120, 300, 150) + cut('M250 120V230L270 245L290 230V120', { c: C.cont });
    s += tool(270, 245, 40, { kind: 'drill', flute: 90 });
    s += `<circle cx="500" cy="150" r="46" fill="#fff" stroke="${C.ink}" stroke-width="2"/>` + line(500, 150, 500, 118, C.ink, 2.4) + line(500, 150, 524, 162, C.ink, 2.4) + dot(500, 150, C.ink, 3);
    s += par(500, 225, 'U', {}) + txt(500, 245, 'Sekunden warten', { c: C.note, a: 'middle' });
    s += txt(120, 295, 'z. B. am Bohrungsgrund freischneiden: G4 U1.5', { c: C.note });
    return svg(640, 310, 'G4: Verweilzeit U in Sekunden', s);
  };

  F.g9 = () => {
    let s = title(20, 24, 'ohne G9') + title(340, 24, 'mit G9');
    s += plate(40, 60, 200, 180) + plate(360, 60, 200, 180);
    s += `<path d="M40 240H200Q240 240 240 200V60" stroke="${C.feed}" stroke-width="2.8" fill="none" marker-end="url(#Mg)"/>` + dash(200, 240, 240, 240) + dash(240, 240, 240, 200);
    s += txt(140, 280, 'Ecke wird leicht verschliffen', { c: C.note, a: 'middle' });
    s += `<path d="M360 240H560V60" stroke="${C.feed}" stroke-width="2.8" fill="none" marker-end="url(#Mg)"/>` + `<circle cx="560" cy="240" r="9" fill="${C.rapid}"/>` + txt(574, 245, 'Halt', { c: C.rapid, w: 700 });
    s += par(460, 280, 'G9', {}) + txt(482, 280, 'exakte Ecke', { c: C.note });
    return svg(640, 300, 'G9 Genauhalt: Ecke wird exakt angefahren', s);
  };

  F.g14 = () => {
    let s = `<rect x="40" y="240" width="360" height="30" fill="#d3d9df" stroke="${C.edge}"/>` + block(120, 190, 200, 50);
    s += tool(200, 182, 30, { flute: 50 })
    s += `<rect x="470" y="40" width="40" height="40" fill="none" stroke="${C.rapid}" stroke-width="2" stroke-dasharray="4 3"/>` + txt(490, 30, 'Werkzeugwechselpunkt', { c: C.rapid, a: 'middle' });
    s += arrow(200, 95, 200, 62, 'r') + arrow(200, 60, 466, 60, 'r') + par(186, 80, 'H1', { a: 'end' });
    s += pathA('M215 160L470 80', 'r', { dash: true, w: 1.8 }) + par(340, 140, 'H0', {});
    s += pathA('M215 176H490V84', 'r', { dash: true, w: 1.8 }) + par(450, 196, 'H2', {});
    s += txt(40, 300, 'H1 (Standard): erst Z hoch, dann X/Y · H2: erst X/Y, dann Z · H0: alle Achsen zugleich', { c: C.note, size: 12.5 });
    return svg(640, 312, 'G14: Werkzeugwechselpunkt anfahren mit H0, H1 oder H2', s);
  };

  F.ebenen = () => {
    const O = [320, 165], X = [130, 62], Y = [-150, 55], Z = [0, -125];
    const p = (a, b, c) => [O[0] + a * X[0] + b * Y[0] + c * Z[0], O[1] + a * X[1] + b * Y[1] + c * Z[1]];
    const quad = (pts, fill) => `<path d="M${pts.map(q => q.map(r1).join(' ')).join('L')}z" fill="${fill}" stroke="${C.edge}" stroke-width="1"/>`;
    let s = quad([p(0, 0, 0), p(1, 0, 0), p(1, 1, 0), p(0, 1, 0)], 'rgba(29,95,180,.16)');
    s += quad([p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)], 'rgba(22,156,82,.14)');
    s += quad([p(0, 0, 0), p(0, 1, 0), p(0, 1, 1), p(0, 0, 1)], 'rgba(214,69,69,.12)');
    for (const [v, n] of [[p(1.25, 0, 0), '+X'], [p(0, 1.25, 0), '+Y'], [p(0, 0, 1.25), '+Z']]) s += `<path d="M${O[0]} ${O[1]}L${r1(v[0])} ${r1(v[1])}" stroke="${C.ink}" stroke-width="1.8" marker-end="url(#Mk)"/>` + txt(v[0] + 6, v[1] + 4, n, { c: C.ink, w: 700 });
    const c1 = p(0.5, 0.5, 0), c2 = p(0.5, 0, 0.5), c3 = p(0, 0.5, 0.5);
    s += par(c1[0], c1[1] + 5, 'G17', { c: C.cont }) + txt(c1[0], c1[1] + 22, 'XY', { c: C.cont, a: 'middle' });
    s += par(c2[0], c2[1] + 5, 'G18', { c: C.feed }) + txt(c2[0], c2[1] + 22, 'ZX', { c: C.feed, a: 'middle' });
    s += par(c3[0], c3[1] + 5, 'G19', { c: C.rapid }) + txt(c3[0], c3[1] + 22, 'YZ', { c: C.rapid, a: 'middle' });
    s += txt(20, 290, 'Zustellung immer senkrecht zur gewählten Ebene', { c: C.note });
    return svg(640, 300, 'Bearbeitungsebenen G17 XY, G18 ZX und G19 YZ', s);
  };

  /* Fräserradiuskorrektur: je eine Zeichnung für G41 und G42, Blick in Vorschubrichtung */
  function compPanel(right) {
    const yc = 150, yt = right ? 190 : 110, col = right ? '#7a3fc0' : C.feed;
    let s = right ? plate(60, 64, 460, yc - 64) : plate(60, yc, 460, 86);
    s += line(60, yc, 520, yc, C.cont, 3.2) + `<path d="M510 ${yc}H548" stroke="${C.cont}" stroke-width="3.2" marker-end="url(#Mb)"/>` + txt(556, yc + 5, 'Vorschub', { c: C.cont, w: 600 });
    s += dash(60, yt, 520, yt, col, 1.6) + toolTop(330, yt, 40) + cross(330, yt, 5);
    s += pathA(right ? `M120 ${yt + 70}L148 ${yt + 6}` : `M120 ${yt - 70}L148 ${yt - 6}`, 'g', { w: 2 }) + dot(150, yc);
    s += par(160, right ? yc - 12 : yc + 22, 'X Y', { a: 'start', size: 13 }) + txt(196, right ? yc - 12 : yc + 22, 'erster Konturpunkt', { c: C.ink, size: 12.5 });
    s += dimV(yt, yc, 100, 'r', { from: [60, 60], left: true, c: C.note, p: 'TR' });
    s += par(400, right ? 258 : 40, right ? 'G42' : 'G41', { a: 'start', c: col }) + txt(444, right ? 258 : 40, right ? 'Werkzeug rechts der Kontur' : 'Werkzeug links der Kontur', { c: col, w: 600 });
    s += txt(right ? 20 : 400, right ? 290 : 60, right ? 'Blick in Vorschubrichtung · Fräsermittelpunkt um r versetzt · TR korrigiert r' : 'Material rechts vom Werkzeug', { c: C.note, size: 12.5 });
    return svg(640, right ? 305 : 250, right ? 'G42: Werkzeug rechts der Kontur' : 'G41: Werkzeug links der Kontur', s);
  }
  F.g4142 = () => compPanel(false) + compPanel(true);

  F.g40 = () => {
    let s = plate(40, 200, 290, 64) + line(40, 200, 330, 200, C.cont, 3.2) + dash(40, 160, 330, 160, C.feed, 1.6) + toolTop(330, 160, 40);
    s += arrow(340, 150, 470, 80, 'g') + toolTop(480, 74, 40) + cross(480, 74, 5);
    s += par(370, 230, 'G40', { a: 'start' }) + txt(414, 230, 'Korrektur aus – ab hier', { c: C.note }) + txt(414, 248, 'fährt der Mittelpunkt auf X Y', { c: C.note });
    s += par(528, 66, 'X Y', { a: 'start' }) + txt(528, 86, 'Punkt nach', { c: C.note }) + txt(528, 104, 'dem Abwählen', { c: C.note });
    s += txt(60, 120, 'Kontur mit G41', { c: C.feed, w: 600 });
    s += par(60, 300, 'G45 G46 G47', { a: 'start', size: 13 }) + txt(170, 300, 'statt geradem Wegfahren: tangential abfahren', { c: C.note });
    return svg(640, 315, 'G40: Radiuskorrektur aufheben, Werkzeugmittelpunkt auf X Y', s);
  };

  function approach(kind) {
    let s = title(20, 24, 'Draufsicht') + plate(330, 70, 72, 230) + line(330, 70, 330, 300, C.cont, 3.2) + txt(336, 318, 'Kontur', { c: C.cont, w: 600 });
    const K = [330, 190], r = 22;
    s += dot(...K) + par(K[0] + 10, K[1] + 5, 'X Y', { a: 'start' });
    if (kind === 45) {
      s += pathA(`M${K[0] - r} 300V${K[1]}`, 'g') + toolTop(K[0] - r, 300, r) + dimV(300, K[1], K[0] - r - 40, 'DL', { left: true, from: [K[0] - r, K[0] - r] });
    } else if (kind === 46) {
      const R = 70;
      s += pathA(`M${K[0] - r - R} ${K[1] + R}A${R} ${R} 0 0 1 ${K[0] - r} ${K[1]}`, 'g') + toolTop(K[0] - r - R, K[1] + R, r) + cross(K[0] - r, K[1] + R) + line(K[0] - r, K[1] + R, K[0] - r - R * 0.7, K[1] + R * 0.3, C.dim, 1) + par(K[0] - r - 40, K[1] + R - 2, 'RR');
    } else {
      const R = 55;
      s += pathA(`M${K[0] - r} ${K[1] + 2 * R}A${R} ${R} 0 0 1 ${K[0] - r} ${K[1]}`, 'g') + toolTop(K[0] - r, K[1] + 2 * R, r) + cross(K[0] - r, K[1] + R) + line(K[0] - r, K[1] + R, K[0] - r - R, K[1] + R, C.dim, 1) + par(K[0] - r - R / 2, K[1] + R - 6, 'RR');
    }
    s += dash(K[0] - r, K[1], K[0] - r, 70, C.feed, 1.6) + toolTop(K[0] - r, K[1], r);
    // Seitenansicht mit WV und Z
    s += title(420, 24, 'Seitenansicht') + block(420, 170, 190, 110) + line(420, 170, 610, 170, C.edge, 1.4);
    s += tool(470, 220, 30, { flute: 40, shank: 30 }) + `<path d="M420 220H610" stroke="${C.cont}" stroke-width="2" stroke-dasharray="6 4"/>`;
    s += dimV(110, 170, 600, 'WV', { from: [560, 420] }) + dimV(170, 220, 600, 'Z', { left: true, from: [610, 610], p: 'Z' });
    s += pathA('M540 110V200', 'r', { dash: true, w: 1.8 });
    s += txt(420, 302, 'WV: Sicherheitsebene · Z: Frästiefe', { c: C.note, size: 12.5 });
    if (kind !== 47) s += par(420, 322, 'O1 / O2', { a: 'start', size: 13 }) + txt(482, 322, 'Art der Zustellung', { c: C.note, size: 12.5 });
    return s;
  }
  F.g45 = () => svg(640, 330, 'G45: tangential auf einer Geraden der Länge DL an die Kontur anfahren', approach(45));
  F.g46 = () => svg(640, 330, 'G46: tangential im Viertelkreis mit Radius RR anfahren', approach(46));
  F.g47 = () => svg(640, 330, 'G47: tangential im Halbkreis mit Radius RR anfahren', approach(47));

  F.g54 = () => {
    let s = `<rect x="30" y="250" width="580" height="30" fill="#d3d9df" stroke="${C.edge}"/>` + txt(40, 300, 'Maschinentisch · M = Maschinennullpunkt · W = Werkstücknullpunkt', { c: C.note });
    s += `<rect x="260" y="160" width="250" height="90" fill="${C.mat}" stroke="${C.edge}" stroke-width="1.4"/>` + txt(385, 210, 'Werkstück', { c: C.note, a: 'middle' });
    s += axes(60, 230, { h: '+X', v: '+Z', len: 34, name: '' }) + txt(46, 252, 'M', { c: C.ink, w: 700 }) 
    s += axes(260, 160, { h: '+X', v: '+Z', len: 34 }) + txt(246, 182, 'W', { c: C.ink, w: 700 });
    s += dimH(60, 260, 96, 'X', { from: [230, 160], p: 'G54', size: 13 }) + dimV(230, 160, 160, 'Z', { from: [60, 260], p: 'G54', size: 13 });
    s += txt(300, 40, 'G54: Abstand M → W aus der Nullpunkttabelle', { c: C.ink, w: 600 }) + par(300, 62, 'G55 G56 G57', { a: 'start', size: 13 }) + txt(404, 62, 'weitere Nullpunkte', { c: C.note });
    return svg(640, 312, 'G54: einstellbarer Werkstücknullpunkt W, Abstand zum Maschinennullpunkt M aus der Tabelle', s);
  };

  F.g1516 = () => {
    // geneigtes Achsenkreuz: Winkel w (Grad, 0 = senkrecht), positiv im Uhrzeigersinn
    const tAxes = (x, y, w, hl, vl) => {
      const c = Math.cos(rad(w)), sn = Math.sin(rad(w)), L = 40;
      return `<path d="M${x} ${y}L${r1(x + L * c)} ${r1(y + L * sn)}" stroke="${C.cont}" stroke-width="1.8" marker-end="url(#Mb)"/>` + txt(x + (L + 8) * c, y + (L + 8) * sn + 5, hl, { c: C.cont, w: 700, size: 12 })
        + `<path d="M${x} ${y}L${r1(x + L * sn)} ${r1(y - L * c)}" stroke="${C.cont}" stroke-width="1.8" marker-end="url(#Mb)"/>` + txt(x + (L + 8) * sn, y - (L + 8) * c, vl, { c: C.cont, w: 700, size: 12, a: 'middle' });
    };
    // 1: Ansicht von vorn – Fase 45°, W3, G15 BM45
    const k = 3.2, x0 = 70, yT = 120, xL = x0 + 100 * k, yB = yT + 20 * k, xF = x0 + 90 * k;
    let s = title(20, 24, 'Ansicht von vorn – G15 BM45 an der Fase (W3)');
    s += `<path d="M${x0} ${yT}H${xF}L${xL} ${yT + 10 * k}V${yB}H${x0}Z" fill="url(#HATCH)" stroke="${C.edge}" stroke-width="1.4"/>`;
    s += `<path d="M${xF} ${yT}L${xL} ${yT + 10 * k}" stroke="${C.cont}" stroke-width="2.6"/>`;
    s += axes(x0, yT, { h: '+X', v: '+Z', len: 30 }) + txt(x0 - 10, yT + 22, 'W1', { c: C.ink, w: 700, a: 'end' });
    s += origin(xF, yT) + txt(xF - 10, yT + 24, 'W3', { c: C.ink, w: 700, a: 'end' }) + tAxes(xF, yT, 45, '+X', '+Z');
    const tx = xF + 7.07 * k * 0.707, ty = yT + 7.07 * k * 0.707;
    s += `<g transform="rotate(45 ${r1(tx)} ${r1(ty)})">${tool(tx, ty, 24, { flute: 34, shank: 26 })}</g>`;
    s += dash(xF, yT, xF, yT - 74, C.faint) + angle(xF, yT, 62, 90, 45, 'BM45', { lr: 82, p: 'AM BM CM' });
    s += dimH(x0, xF, yB + 26, '90', { below: true, from: [yT, yT], size: 12 });
    s += txt(450, 92, 'G59 XA90', { c: C.ink, mono: true, w: 700, size: 12 }) + txt(450, 110, 'Nullpunkt W3 an die Kante', { c: C.note, size: 12 });
    s += par(450, 140, 'G15 BM45', { a: 'start', size: 13, p: 'AM BM CM' }) + txt(450, 158, 'um die Y-Achse der Maschine', { c: C.note, size: 12 });
    s += txt(450, 188, 'Werkzeugachse = neue Z-Achse,', { c: C.note, size: 12 }) + txt(450, 204, 'senkrecht zur Fase', { c: C.note, size: 12 });
    s += par(450, 234, 'G15', { a: 'start', size: 13 }) + txt(486, 234, 'ohne Winkel: zurück', { c: C.note, size: 12 });
    // 2: Blick gegen die X-Achse – Schräge 30°, W2, G15 AM30
    const y0 = 90, zT = 110, kk = 3, yE = y0 + 80 * kk, zB = zT + 20 * kk, zW = zT + 12 * kk, yS = y0 + 12 / Math.tan(rad(30)) * kk;
    let t = title(20, 24, 'Blick gegen die X-Achse – G15 AM30 an der Schräge (W2)');
    t += `<path d="M${y0} ${zW}L${r1(yS)} ${zT}H${yE}V${zB}H${y0}Z" fill="url(#HATCH)" stroke="${C.edge}" stroke-width="1.4"/>` + `<path d="M${y0} ${zW}L${r1(yS)} ${zT}" stroke="${C.cont}" stroke-width="2.6"/>`;
    t += origin(y0, zW) + txt(y0 - 10, zW + 22, 'W2', { c: C.ink, w: 700, a: 'end' }) + tAxes(y0, zW, -30, '+Y', '+Z');
    t += dash(y0, zW, y0, zW - 80, C.faint) + angle(y0, zW, 64, 90, 120, 'AM30', { lr: 84, p: 'AM BM CM' });
    t += txt(yE - 4, zB + 22, '+Y →', { c: C.edge, w: 700, a: 'end', size: 12 });
    t += txt(420, 80, 'G59 XA30 ZA-12', { c: C.ink, mono: true, w: 700, size: 12 }) + txt(420, 98, 'Nullpunkt W2 an die Schräge', { c: C.note, size: 12 });
    t += par(420, 128, 'G15 AM30', { a: 'start', size: 13, p: 'AM BM CM' }) + txt(420, 146, 'um die X-Achse der Maschine', { c: C.note, size: 12 });
    t += txt(420, 176, 'danach programmieren wie', { c: C.note, size: 12 }) + txt(420, 192, 'in der XY-Ebene (G17)', { c: C.note, size: 12 });
    // 3: positive Drehrichtung und G16
    let u = title(20, 24, 'Positive Drehrichtung') + title(360, 24, 'G16: aktuelle Ebene drehen');
    const rot = (cx, cy, ax, from, to) => `<circle cx="${cx}" cy="${cy}" r="4" fill="${C.ink}"/>` + txt(cx, cy + 22, 'um ' + ax, { c: C.ink, w: 700, a: 'middle', size: 12 })
      + `<path d="${arcPath(cx, cy, 30, 200, 520, false)}" stroke="${C.par}" stroke-width="1.8" fill="none" marker-end="url(#Mt)"/>` + txt(cx + 34, cy - 26, from + ' → ' + to, { c: C.note, size: 12 });
    u += rot(70, 90, 'X', 'Y', 'Z') + rot(70, 170, 'Y', 'Z', 'X') + rot(70, 250, 'Z', 'X', 'Y');
    u += txt(170, 120, 'Daumen der rechten Hand', { c: C.note, size: 12 }) + txt(170, 136, 'in Achsrichtung: die Finger', { c: C.note, size: 12 }) + txt(170, 152, 'zeigen die positive Drehung', { c: C.note, size: 12 });
    u += par(360, 70, 'AR BR CR', { a: 'start', size: 13 }) + txt(360, 88, 'Drehung um X, Y, Z der aktuellen,', { c: C.note, size: 12 }) + txt(360, 104, 'schon geschwenkten Ebene', { c: C.note, size: 12 });
    u += txt(360, 136, 'G15 BM45', { c: C.ink, mono: true, w: 700, size: 12 }) + txt(440, 136, 'erst um die Y-Achse', { c: C.note, size: 12 });
    u += txt(360, 156, 'G16 AR20', { c: C.ink, mono: true, w: 700, size: 12 }) + txt(440, 156, 'dann um die neue X-Achse', { c: C.note, size: 12 });
    u += txt(360, 188, 'Mehrere G16 setzen aneinander auf.', { c: C.note, size: 12 }) + par(360, 220, 'AM BM CM', { a: 'start', size: 13 }) + txt(448, 220, 'bei G15: immer um', { c: C.note, size: 12 }) + txt(360, 238, 'die Achsen der Maschine (absolut)', { c: C.note, size: 12 });
    u += par(360, 268, 'G15', { a: 'start', size: 13 }) + txt(396, 268, 'ohne Winkel setzt das Schwenken zurück', { c: C.note, size: 12 });
    return svg(640, 300, 'G15 BM45: Ebene um die Y-Achse der Maschine geschwenkt, Nullpunkt W3 an der Fase, Werkzeug senkrecht zur Fase', s)
      + svg(640, 250, 'G15 AM30: Ebene um die X-Achse der Maschine geschwenkt, Nullpunkt W2 an der Schräge', t)
      + svg(640, 290, 'Positive Drehrichtung nach der Rechte-Hand-Regel; G16 mit AR, BR, CR dreht um die Achsen der aktuellen Ebene', u);
  };
  F.g59 = () => {
    const W = [70, 270], W2 = [300, 170], A = 25;
    let s = plate(70, 60, 520, 210) + axes(...W, { h: '+X', v: '+Y', len: 34 }) + txt(54, 292, 'W', { c: C.ink, w: 700 });
    s += `<g transform="translate(${W2[0]} ${W2[1]}) rotate(${-A})"><path d="M8 0H90" stroke="${C.par}" stroke-width="2" marker-end="url(#Mt)"/><path d="M0 -8V-90" stroke="${C.par}" stroke-width="2" marker-end="url(#Mt)"/><rect x="20" y="-70" width="110" height="50" rx="6" fill="none" stroke="${C.cont}" stroke-width="2.4"/></g>`;
    s += origin(...W2) + txt(W2[0] - 4, W2[1] + 22, 'W′', { c: C.par, w: 700, a: 'end' });
    s += dash(W2[0], W2[1], W2[0] + 120, W2[1]) + angle(W2[0], W2[1], 80, 0, A, 'WA', { lr: 98 });
    s += dimH(W[0], W2[0], 300, 'XA', { from: [W[1], W2[1]], below: true, p: 'XA YA ZA' }) + dimV(W[1], W2[1], 40, 'YA', { from: [W[0], W2[0]], left: true, p: 'XA YA ZA' });
    s += txt(430, 300, 'ZA: Verschiebung in Z', { c: C.note });
    let t = title(20, 24, 'Inkrementell: vom aktuellen Nullpunkt W′ aus');
    const V1 = [160, 240], V2 = [360, 150], B = 30;
    t += plate(70, 50, 520, 230) + `<g transform="translate(${V1[0]} ${V1[1]})"><path d="M8 0H70" stroke="${C.edge}" stroke-width="1.8" marker-end="url(#Mk)"/><path d="M0 -8V-70" stroke="${C.edge}" stroke-width="1.8" marker-end="url(#Mk)"/></g>`;
    t += origin(...V1) + txt(V1[0] - 10, V1[1] + 22, 'W′', { c: C.ink, w: 700, a: 'end' });
    t += `<g transform="translate(${V2[0]} ${V2[1]}) rotate(${-B})"><path d="M8 0H90" stroke="${C.par}" stroke-width="2" marker-end="url(#Mt)"/><path d="M0 -8V-80" stroke="${C.par}" stroke-width="2" marker-end="url(#Mt)"/></g>`;
    t += origin(...V2) + txt(V2[0] - 6, V2[1] + 22, 'W″', { c: C.par, w: 700, a: 'end' });
    t += dash(V2[0], V2[1], V2[0] + 120, V2[1]) + angle(...V2, 80, 0, B, 'WI', { lr: 98, p: 'WI' });
    t += dimH(V1[0], V2[0], 268, 'XI', { from: [V1[1], V2[1]], p: 'XI YI ZI' }) + dimV(V1[1], V2[1], 120, 'YI', { from: [V1[0], V2[0]], left: true, p: 'XI YI ZI' });
    t += txt(330, 304, 'WI: Drehung zusätzlich zur bisherigen · ZI: Verschiebung in Z', { c: C.note, a: 'middle', size: 12.5 });
    return svg(640, 325, 'G59: Nullpunkt um XA YA verschieben und um WA drehen', s) + svg(640, 318, 'G59 inkrementell: um XI YI verschieben und um WI weiterdrehen', t);
  };

  F.g58 = () => {
    const W = [70, 270], RP = 230, AP = 30, W2 = [W[0] + RP * Math.cos(rad(AP)), W[1] - RP * Math.sin(rad(AP))];
    let s = plate(70, 60, 520, 210) + axes(...W, { h: '+X', v: '+Y', len: 34 }) + txt(54, 292, 'W', { c: C.ink, w: 700 });
    s += dash(W[0], W[1], W[0] + 300, W[1]) + arrow(...W, W2[0] - 8, W2[1] + 4, 't', { w: 1.8 });
    const WR = 20;
    s += `<g transform="translate(${r1(W2[0])} ${r1(W2[1])}) rotate(${-(AP + WR)})"><path d="M8 0H80" stroke="${C.par}" stroke-width="2" marker-end="url(#Mt)"/><path d="M0 -8V-70" stroke="${C.par}" stroke-width="2" marker-end="url(#Mt)"/></g>`;
    s += origin(...W2) + txt(W2[0] - 6, W2[1] + 24, 'W′', { c: C.par, w: 700, a: 'end' });
    s += line(W2[0], W2[1], W2[0] + 100 * Math.cos(rad(AP)), W2[1] - 100 * Math.sin(rad(AP)), C.faint, 1, ' stroke-dasharray="5 4"') + angle(...W2, 70, AP, AP + WR, 'WA', { lr: 90, p: 'WI WA' });
    s += angle(...W, 110, 0, AP, 'AP', { lr: 130 }) + par((W[0] + W2[0]) / 2 - 10, (W[1] + W2[1]) / 2 - 12, 'RP');
    s += par(420, 236, 'ZI ZA', { a: 'start', size: 13 }) + txt(470, 236, 'Verschiebung in Z', { c: C.note }) + par(420, 256, 'WI WA', { a: 'start', size: 13 }) + txt(470, 256, 'zusätzlich drehen', { c: C.note });
    return svg(640, 300, 'G58: Nullpunkt polar um RP unter dem Winkel AP verschieben', s);
  };

  F.g50 = () => {
    let s = plate(70, 60, 520, 210) + axes(70, 270, { h: '+X', v: '+Y', len: 34 }) + txt(54, 292, 'W', { c: C.ink, w: 700 });
    s += `<g opacity=".55">${origin(330, 150)}</g>` + txt(345, 140, 'W′ (G58 / G59)', { c: C.faint, w: 700 });
    s += pathA('M320 160Q200 230 86 262', 't', { w: 2 }) + par(230, 196, 'G50', {});
    s += txt(370, 240, 'Verschiebung und Drehung aufheben,', { c: C.note }) + txt(370, 258, 'es gilt wieder G54 … G57', { c: C.note });
    return svg(640, 300, 'G50 hebt G58 und G59 auf', s);
  };

  F.g53 = () => {
    let s = `<rect x="30" y="250" width="580" height="30" fill="#d3d9df" stroke="${C.edge}"/>` + `<rect x="260" y="160" width="250" height="90" fill="${C.mat}" stroke="${C.edge}" stroke-width="1.4"/>`;
    s += axes(60, 230, { h: '+X', v: '+Z', len: 34 }) + txt(46, 252, 'M', { c: C.ink, w: 700 });
    s += `<g opacity=".5">${origin(260, 160)}</g>` + txt(246, 150, 'W', { c: C.faint, w: 700, a: 'end' }) + line(240, 140, 280, 180, C.rapid, 2) + line(280, 140, 240, 180, C.rapid, 2);
    s += par(300, 90, 'G53', { a: 'start' }) + txt(350, 90, 'Koordinaten beziehen sich', { c: C.note }) + txt(350, 108, 'auf den Maschinennullpunkt M', { c: C.note });
    return svg(640, 300, 'G53: alle Nullpunkte aus, Maschinenkoordinaten', s);
  };

  F.g66 = () => {
    const cx = 320;
    let s = plate(80, 50, 480, 220) + dash(cx, 40, cx, 280, C.ink, 1.4) + txt(cx + 6, 40, 'Y-Achse', { c: C.note });
    const shape = 'M30 0L110 0L110 50L70 80L30 80z';
    s += `<path d="${shape}" transform="translate(${cx + 40} 120)" fill="rgba(29,95,180,.08)" stroke="${C.cont}" stroke-width="2.6"/>`;
    s += `<path d="${shape}" transform="translate(${cx - 40} 120) scale(-1 1)" fill="none" stroke="#7a3fc0" stroke-width="2.4" stroke-dasharray="7 5"/>`;
    s += txt(cx + 110, 230, 'Original', { c: C.cont, w: 600, a: 'middle' }) + txt(cx - 110, 230, 'gespiegelt', { c: '#7a3fc0', w: 600, a: 'middle' });
    s += par(20, 300, 'X', { a: 'start' }) + txt(38, 300, 'G66 X spiegelt an der Y-Achse (X-Werte werden negativ)', { c: C.note, size: 12.5 });
    let t = title(20, 24, 'G66 Y – Spiegeln an der X-Achse');
    const cy = 170;
    t += plate(150, 44, 340, 236) + dash(120, cy, 520, cy, C.ink, 1.4) + txt(524, cy + 4, 'X-Achse', { c: C.note });
    t += `<path d="${shape}" transform="translate(260 ${cy - 20}) scale(1 -1)" fill="rgba(29,95,180,.08)" stroke="${C.cont}" stroke-width="2.6"/>`;
    t += `<path d="${shape}" transform="translate(260 ${cy + 20})" fill="none" stroke="#7a3fc0" stroke-width="2.4" stroke-dasharray="7 5"/>`;
    t += txt(404, 90, 'Original', { c: C.cont, w: 600 }) + txt(404, 260, 'gespiegelt', { c: '#7a3fc0', w: 600 });
    t += par(20, 300, 'Y', { a: 'start' }) + txt(38, 300, 'G66 Y: Y-Werte werden negativ', { c: C.note, size: 12.5 });
    t += par(20, 322, 'G66', { a: 'start' }) + txt(58, 322, 'ohne Adresse: Spiegeln wieder aus', { c: C.note, size: 12.5 });
    return svg(640, 312, 'G66: Spiegeln an der Y-Achse mit G66 X', s) + svg(640, 336, 'G66 Y: Spiegeln an der X-Achse, G66 ohne Adresse schaltet aus', t);
  };

  function box(x, y, w, h, lines, o = {}) {
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#fff" stroke="${o.c || C.faint}" stroke-width="${o.c ? 2 : 1}"/>`;
    lines.forEach((l, i) => { s += txt(x + 12, y + 22 + i * 20, l, { mono: true, size: 13, c: C.ink }); });
    return s;
  }
  F.g22 = () => {
    let s = title(30, 24, 'Hauptprogramm') + title(380, 24, 'Unterprogramm');
    s += box(30, 36, 260, 190, ['%1', 'N10 G17 G54 G90 G94', 'N20 T1 M6 …', 'N30 G0 X20 Y20 Z2', 'N40 G22 L10 H3', 'N50 G0 Z50', 'N60 M30']);
    s += box(380, 66, 220, 110, ['%L10', 'G91 G1 Z-1 F100', '… Kontur …', 'M17'], { c: C.par });
    s += pathA('M210 124C300 124 300 88 376 88', 'k', { w: 2 }) + pathA('M376 158C300 158 300 136 214 136', 'k', { w: 2, dash: true });
    s += par(150, 260, 'L', { a: 'start' }) + txt(168, 260, 'Nummer des Unterprogramms', { c: C.note });
    s += par(150, 282, 'H', { a: 'start' }) + txt(168, 282, 'Anzahl der Durchläufe', { c: C.note });
    s += par(380, 200, '%L…', { a: 'start' }) + txt(430, 200, 'Kopf', { c: C.note }) + par(380, 222, 'M17', { a: 'start' }) + txt(420, 222, 'zurück zum Aufruf', { c: C.note });
    return svg(640, 300, 'G22: Unterprogramm L aufrufen, H Durchläufe, Rücksprung mit M17', s);
  };
  F.g23 = () => {
    let s = box(40, 30, 270, 210, ['N10 G0 X10 Y10 Z2', 'N20 G1 Z-2 F150', 'N30 G91 X20', 'N40 G90 G0 Z2', 'N50 …', 'N60 G23 N20 N40 H2', 'N70 M30']);
    s += `<path d="M30 74H22V134H30" stroke="${C.par}" stroke-width="2" fill="none"/>`;
    s += pathA('M260 155C360 155 360 66 262 66', 't', { w: 2 }) + par(370, 112, 'H', { a: 'start' }) + txt(388, 112, 'Wiederholungen', { c: C.note });
    s += par(360, 60, 'N…', { a: 'start' }) + txt(390, 60, 'Startsatz', { c: C.note }) + par(360, 160, 'N…', { a: 'start' }) + txt(390, 160, 'Endsatz', { c: C.note });
    s += txt(40, 270, 'Die Sätze N20 bis N40 werden noch zweimal abgearbeitet.', { c: C.note });
    return svg(640, 290, 'G23: Programmteil von Startsatz bis Endsatz H-mal wiederholen', s);
  };

  /* Taschen- und Bohrzyklen: Schnitt oben, Draufsicht unten (wie in der PAL-Zyklusbeschreibung) */
  /* kleines Maß für Aufmaße: Pfeile von außen auf einen schmalen Spalt */
  function gapH(xa, xb, y, label, o = {}) {
    return `<path d="M${xa - 22} ${y}H${xa}" stroke="${C.dim}" stroke-width="1.1" marker-end="url(#Md)"/><path d="M${xb + 22} ${y}H${xb}" stroke="${C.dim}" stroke-width="1.1" marker-end="url(#Md)"/>` + par(o.lx != null ? o.lx : xb + 26, y + 5, label, { a: 'start', ...o });
  }
  function gapV(ya, yb, x, label, o = {}) {
    return `<path d="M${x} ${ya - 22}V${ya}" stroke="${C.dim}" stroke-width="1.1" marker-end="url(#Md)"/><path d="M${x} ${yb + 22}V${yb}" stroke="${C.dim}" stroke-width="1.1" marker-end="url(#Md)"/>` + par(x + 8, yb + 20, label, { a: 'start', ...o });
  }
  /* Schnitt einer Tasche wie im Tabellenbuch: Nullpunkt W über der Oberfläche,
     ZA und W absolut vom Nullpunkt, V und ZI ab der Oberfläche */
  function pocketSide(o) {
    const yS = 150, yW = 126, yR = 62, zB = o.zB || 210, g = 10;
    const xs = 172;
    let s = `<path d="M110 ${yW}H${xs}V${yS}H530V260H110z" fill="url(#HATCH)" stroke="${C.edge}" stroke-width="1.4"/>` + cut(`M${o.x1} ${yS}V${zB}H${o.x2}V${yS}`, { c: C.cont });
    if (o.island) s += `<rect x="${o.island[0]}" y="${yS}" width="${o.island[1] - o.island[0]}" height="${zB - yS}" fill="url(#HATCH)" stroke="${C.cont}" stroke-width="2"/>`;
    s += `<path d="M${o.x1 + g} ${yS + 3}V${zB - g}H${o.x2 - g}V${yS + 3}" stroke="${C.rapid}" stroke-width="1.3" stroke-dasharray="6 4" fill="none"/>`;
    const tx = o.tx || (o.x1 + o.x2) / 2;
    s += tool(tx, o.tipY || yS - 22, o.td || 26, { kind: o.kind, flute: o.fl || 56, shank: 40 });
    s += arrow(tx - 9, yS - 18, tx - 9, yS + 14, 'g', { w: 2 }) + arrow(tx + 9, yS + 26, tx + 9, yS - 62, 'r', { w: 2 });
    // Nullpunkt W über der Oberfläche
    s += origin(110, yW, 7) + `<path d="M118 ${yW}H150" stroke="${C.edge}" stroke-width="1.6" marker-end="url(#Mk)"/>` + txt(150, yW - 7, '+X', { c: C.edge, w: 700, size: 12 })
      + `<path d="M110 ${yW - 8}V${yW - 34}" stroke="${C.edge}" stroke-width="1.6" marker-end="url(#Mk)"/>` + txt(116, yW - 30, '+Z', { c: C.edge, w: 700, size: 12 });
    // links: W und ZA absolut vom Nullpunkt, Z der Oberfläche
    s += dimV(yR, yW, 40, 'W', { from: [tx - 16, 103], left: true });
    s += dimV(yW, zB, 40, 'ZA', { from: [103, o.x1], left: true, p: 'ZI ZA', ly: (yW + zB) / 2 + 22 });
    s += dimV(yW, yS, 76, 'Z', { from: [103, xs - 4], left: true, c: C.note, p: 'Oberfläche' });
    // rechts: V und ZI ab der Oberfläche
    s += dimV(yS - 34, yS, 560, 'V', { from: [tx + 16, o.x2] }) + dimV(yS, zB, 596, 'ZI', { from: [o.x2, o.x2], p: 'ZI ZA' });
    // D: Zustellung
    if (!o.noD) {
      const dX = o.dAt || o.x1 + 24;
      s += dimV(yS, yS + 24, dX, 'D', { left: o.dLeft });
    }
    if (o.E) s += par(tx - 22, yS + 10, 'E', { a: 'end' });
    if (o.ak) s += gapH(o.x1, o.x1 + g, zB - 26, 'AK', { lx: o.x1 + g + 26 }) + gapV(zB - g, zB, o.x2 - 40, 'AL');
    return s;
  }
  const hRow = (y) => par(20, y, 'H', { a: 'start' }) + txt(38, y, '1 Schruppen · 4 Schlichten · 14 Schruppen und Schlichten', { c: C.note, size: 12.5 });
  F.g72 = () => {
    let s = title(20, 24, 'Schnitt') + pocketSide({ x1: 220, x2: 420, E: true, ak: true }) + title(20, 300, 'Draufsicht');
    const x1 = 220, x2 = 420, y1 = 320, y2 = 440;
    let d = plate(80, 286, 480, 190) + `<rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" rx="16" fill="#fff" stroke="${C.cont}" stroke-width="2.4"/>`;
    d += `<path d="M300 380H346Q356 380 356 370V362H284V398H368V350H262V410H390" stroke="${C.feed}" stroke-width="2.4" fill="none" stroke-linejoin="round" marker-end="url(#Mg)"/>`;
    d += ring(320, 380) + dimH(x1, x2, 494, 'LP', { from: [y2, y2], below: true }) + dimV(y1, y2, 470, 'BP', { from: [x2, x2] });
    d += leader(x1 + 5, y1 + 5, 170, 352, 'RN', { a: 'end' });
    d += [[x2, y1, 'EP1', 6, -6, 'start'], [x1, y1, 'EP2', -6, -6, 'end'], [x1, y2, 'EP3', -6, 18, 'end'], [x2, y2, 'EP4', 6, 18, 'start']].map(([x, y, t, dx, dy, a]) => ring(x, y, 4.5) + par(x + dx, y + dy, t, { a, size: 13, p: 'EP' })).join('');
    d += par(330, 372, 'EP0', { a: 'start', size: 13, p: 'EP' });
    s += `<g transform="translate(0 26)">${d}</g>`;
    s += txt(620, 300, 'AK Aufmaß Rand · AL Aufmaß Boden · E Eintauchvorschub', { c: C.note, size: 12, a: 'end' });
    s += par(20, 562, 'EP', { a: 'start' }) + txt(46, 562, 'Setzpunkt: auf diesen Punkt bezieht sich der Aufruf (z. B. G79 X Y), Standard EP0 = Mitte', { c: C.note, size: 12.5 }) + hRow(584);
    return svg(640, 598, 'G72 Rechtecktasche: Länge LP, Breite BP, Eckenradius RN, Tiefe ZI, Zustellung D, Sicherheitsabstand V, Rückzugsebene W', s);
  };
  F.g73 = () => {
    let s = title(20, 24, 'Schnitt') + pocketSide({ x1: 210, x2: 430, island: [290, 350], tx: 250, dAt: 406 }) + title(20, 300, 'Draufsicht');
    const cx = 320, cy = 390, R = 72, RZ = 22;
    s += plate(90, 305, 520, 170) + `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#fff" stroke="${C.cont}" stroke-width="2.4"/><circle cx="${cx}" cy="${cy}" r="${RZ}" fill="url(#HATCH)" stroke="${C.cont}" stroke-width="2"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="${(R + RZ) / 2}" fill="none" stroke="${C.feed}" stroke-width="2.2" stroke-dasharray="1 0"/>` + ring(cx, cy, 4);
    s += line(cx, cy, cx + R * 0.71, cy - R * 0.71, C.dim, 1) + par(cx + R * 0.45 + 14, cy - R * 0.45, 'R');
    s += leader(cx - RZ * 0.7, cy + RZ * 0.7, 180, 445, 'RZ', { a: 'end' });
    s += txt(450, 360, 'RZ optional:', { c: C.note }) + txt(450, 378, 'Zapfen mittig', { c: C.note }) + txt(450, 396, '(Ringnut)', { c: C.note }) + hRow(500);
    return svg(640, 514, 'G73 Kreistasche: Radius R, Zapfenradius RZ, Tiefe ZI, Zustellung D, V und W', s);
  };
  F.g74 = () => {
    let s = title(20, 24, 'Schnitt') + pocketSide({ x1: 200, x2: 440, tx: 220, dAt: 416 }) + title(20, 300, 'Draufsicht');
    const x1 = 200, x2 = 440, y1 = 350, y2 = 410, r = 30;
    s += plate(90, 326, 460, 100) + `<rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" rx="${r}" fill="#fff" stroke="${C.cont}" stroke-width="2.4"/>`;
    s += arrow(x1 + r, 380, x2 - r - 4, 380, 'g', { w: 2.2 }) + ring(x1 + r, 380, 4) + cross(x2 - r, 380, 5);
    s += dimH(x1, x2, 440, 'LP', { from: [y2, y2], below: true }) + dimV(y1, y2, 470, 'BP', { from: [x2, x2] });
    s += line(x1 + r, 384, x1 + r, 484, C.faint, 1) + par(x1 + r + 6, 490, 'EP', { a: 'start' }) + txt(x1 + r + 34, 490, '3 = linker Bogenmittelpunkt (Standard)', { c: C.note });
    s += hRow(516);
    return svg(640, 528, 'G74 Nut: Länge LP, Breite BP, Setzpunkt EP, Tiefe ZI, Zustellung D, V und W', s);
  };
  F.g75 = () => {
    const cx = 190, cy = 250, RP = 140, BP = 36, AN = 20, AO = 75;
    let s = plate(30, 40, 580, 240) + cross(cx, cy, 8) + txt(cx - 10, cy + 22, 'Mitte', { c: C.ink, w: 700, a: 'end' });
    const ring2 = (r, a1, a2) => arcPath(cx, cy, r, a1, a2, false);
    s += `<path d="${ring2(RP + BP / 2, AN, AN + AO)}" stroke="${C.cont}" stroke-width="2.4" fill="none"/><path d="${ring2(RP - BP / 2, AN, AN + AO)}" stroke="${C.cont}" stroke-width="2.4" fill="none"/>`;
    s += `<path d="${ring2(RP, AN, AN + AO)}" stroke="${C.feed}" stroke-width="2.4" fill="none" stroke-dasharray="1 0" marker-end="url(#Mg)"/>`;
    for (const a of [AN, AN + AO]) { const x = cx + RP * Math.cos(rad(a)), y = cy - RP * Math.sin(rad(a)); s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${BP / 2}" fill="none" stroke="${C.cont}" stroke-width="2.4"/>`; }
    s += dash(cx, cy, cx + 360, cy) + line(cx, cy, cx + RP * Math.cos(rad(AN)), cy - RP * Math.sin(rad(AN)), C.faint, 1);
    s += angle(cx, cy, 60, 0, AN, 'AN', { lr: 80 }) + angle(cx, cy, 100, AN, AN + AO, 'AO', { lr: 116, p: 'AO AP' });
    const mx = cx + RP * Math.cos(rad(AN + AO + 6)), my = cy - RP * Math.sin(rad(AN + AO + 6));
    s += line(cx, cy, mx, my, C.dim, 1) + par((cx + mx) / 2 - 16, (cy + my) / 2, 'RP');
    const bx = cx + RP * Math.cos(rad(AN)), by = cy - RP * Math.sin(rad(AN));
    s += dimA(bx - BP / 2 * Math.cos(rad(AN)), by + BP / 2 * Math.sin(rad(AN)), bx + BP / 2 * Math.cos(rad(AN)), by - BP / 2 * Math.sin(rad(AN)), 'BP', { off: 30 });
    s += angle(cx, cy, 182, 0, AN + AO, 'AP', { lr: 198, p: 'AO AP' });
    s += txt(420, 70, 'AP statt AO:', { c: C.note }) + txt(420, 88, 'Endwinkel absolut', { c: C.note });
    { const e1 = [cx + RP * Math.cos(rad(AN)), cy - RP * Math.sin(rad(AN))], e3 = [cx + RP * Math.cos(rad(AN + AO)), cy - RP * Math.sin(rad(AN + AO))];
      s += dot(...e1, C.point, 4) + txt(e1[0] + 26, e1[1] + 4, 'EP1', { c: C.ink, w: 700, mono: true, size: 12 }) + dot(...e3, C.point, 4) + txt(e3[0] - 12, e3[1] - 26, 'EP3', { c: C.ink, w: 700, mono: true, size: 12, a: 'end' });
      s += par(cx - 10, cy + 40, 'EP0', { a: 'end', size: 12, p: 'EP' }); }
    const t = title(20, 24, 'Schnitt durch die Nut') + pocketSide({ x1: 290, x2: 350, td: 22, dAt: 270, dLeft: true });
    return svg(640, 300, 'G75 Kreisbogennut: Breite BP, Radius RP, Startwinkel AN, Öffnungswinkel AO', s) + svg(640, 280, 'G75 Schnitt: Tiefe ZI, Zustellung D, Sicherheitsabstand V', t);
  };

  function drillSide(o = {}) {
    const yS = 130, zB = o.zB || 270, x = 300, hw = 20;
    let s = block(120, yS, 330, 170) + cut(`M${x - hw} ${yS}V${zB - 10}L${x} ${zB + 2}L${x + hw} ${zB - 10}V${yS}`, { c: C.cont });
    if (o.thread) for (let y = yS + 6; y < zB - 14; y += 8) s += line(x - hw, y, x - hw - 5, y + 4, C.cont, 1) + line(x + hw, y, x + hw + 5, y + 4, C.cont, 1);
    s += tool(x, o.tip || yS - 20, hw * 2, { kind: o.kind || 'drill', flute: 80, shank: 30 });
    return s;
  }
  function drillHeights(o = {}) { return heights(480, 130, { W: 40, V: 92, Z: o.zB || 270, wx: 326, vx: 326, sx: 320, zx: 322, D: o.D, dx: 280, dl: 104, za: 66, bx: 120 }); }
  /* Zustellungen beim Tiefbohren: DA, D, D−DR …, nicht kleiner als DM */
  function ladder(chip) {
    const L = [70, 100, 146, 192, 238, 268], x = 210, hw = 18;
    let s = title(20, 24, 'Zustellungen im Einzelnen') + block(110, 70, 220, 236) + cut(`M${x - hw} 70V${L[5]}L${x} ${L[5] + 10}L${x + hw} ${L[5]}V70`, { c: C.cont });
    if (chip) {
      // Vorschub senkrecht nach unten, Rückzug VB als eigener kleiner Pfeil daneben (keine seitliche Bewegung)
      for (let i = 1; i < L.length; i++) {
        s += pathA(`M${x - 4} ${i === 1 ? 48 : L[i - 1] - 20}V${L[i]}`, 'g', { w: 2.2 });
        if (i < L.length - 1) s += pathA(`M${x + 8} ${L[i]}V${L[i] - 22}`, 'r', { w: 2 });
      }
    } else {
      s += pathA(`M${x} 48V${L[5]}`, 'g', { w: 2.2 });
      for (let i = 1; i < L.length - 1; i++) s += line(x - 8, L[i], x + 8, L[i], C.feed, 2);
      s += txt(470, 214, 'nach jeder Zustellung', { c: C.note }) + txt(470, 232, 'heraus auf V, dann', { c: C.note }) + txt(470, 250, 'im Eilgang bis', { c: C.note }) + par(570, 250, 'VB', { a: 'start', size: 13 }) + txt(470, 268, 'über den Bohrgrund', { c: C.note });
    }
    const lab = [['DA', 'DA'], ['D', 'D'], ['D', 'D'], ['D', 'D'], ['Rest', 'ZI ZA']];
    lab.forEach(([t, p], i) => { s += dimV(L[i], L[i + 1], 360, t, { from: [x + hw, x + hw], p, size: 13 }); });
    s += par(470, 90, 'DA', { a: 'start', size: 13 }) + txt(500, 90, 'erste Zustellung', { c: C.note }) + txt(470, 108, '(Anbohrtiefe) mit', { c: C.note }) + par(470, 126, 'E', { a: 'start', size: 13 }) + txt(486, 126, 'Anbohrvorschub', { c: C.note });
    s += par(470, 156, 'D', { a: 'start', size: 13 }) + txt(486, 156, 'jede weitere', { c: C.note }) + txt(470, 174, 'Zustellung', { c: C.note });
    if (chip) s += `<circle cx="${x + 70}" cy="${L[5] + 6}" r="11" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/>` + line(x + 70, L[5] + 6, x + 70, L[5] - 1, C.ink, 1.6) + line(x + 70, L[5] + 6, x + 75, L[5] + 9, C.ink, 1.6)
      + par(470, 214, 'VB', { a: 'start', size: 13 }) + txt(496, 214, 'Rückzug 1 mm', { c: C.note }) + txt(470, 232, 'mit Verweildauer', { c: C.note }) + txt(470, 250, '1 Umdrehung', { c: C.note }) + txt(470, 268, '(Voreinstellung)', { c: C.note });
    return svg(640, 320, 'Zustellungen beim Tiefbohren: Anbohrtiefe DA mit Anbohrvorschub E, Zustellung D, Rückzug VB', s);
  }
  F.g81 = () => {
    let s = drillSide() + drillHeights();
    s += arrow(260, 100, 260, 250, 'g', { w: 2.2 }) + arrow(240, 250, 240, 60, 'r', { w: 2.2, dash: true });
    s += txt(120, 325, 'Bohren in einem Zug bis ZI, im Eilgang zurück auf V bzw. W', { c: C.note });
    return svg(640, 340, 'G81 Bohren: Tiefe ZI, Sicherheitsabstand V, Rückzugsebene W', s);
  };
  F.g82 = () => {
    let s = drillSide() + drillHeights({ D: [130, 180] });
    s += pathA('M262 92V180', 'g', { w: 2 }) + pathA('M262 158V220', 'g', { w: 2 }) + pathA('M262 198V255', 'g', { w: 2 });
    s += pathA('M250 180V156', 'r', { w: 2 }) + pathA('M250 220V196', 'r', { w: 2 });
    s += par(220, 173, 'VB', { a: 'end' }) + line(224, 168, 246, 168, C.faint, 1);
    s += txt(120, 325, 'Zustellung D, nach jeder Zustellung um VB zurück (Spanbruch)', { c: C.note });
    return svg(640, 340, 'G82 Tiefbohren mit Spanbruch: Zustellung D, Rückzug VB, Tiefe ZI', s) + ladder(true);
  };
  F.g83 = () => {
    let s = drillSide() + drillHeights({ D: [130, 180] });
    s += pathA('M258 92V180', 'g', { w: 2 }) + pathA('M246 180V92', 'r', { w: 1.6, dash: true }) + pathA('M234 92V220', 'g', { w: 2 }) + pathA('M222 220V92', 'r', { w: 1.6, dash: true }) + pathA('M210 92V262', 'g', { w: 2 });
    s += txt(120, 325, 'nach jeder Zustellung D ganz heraus auf V (Entspanen)', { c: C.note });
    return svg(640, 340, 'G83 Tiefbohren mit Entspanen: Zustellung D, Tiefe ZI', s) + ladder(false);
  };
  F.g84 = () => {
    let s = drillSide({ thread: true, kind: 'tap' }) + drillHeights();
    s += dimV(150, 166, 220, 'F', { left: true, from: [278, 278] });
    s += txt(120, 325, 'F = Steigung in mm/U ·', { c: C.note }) + par(268, 325, 'M3', { a: 'start', size: 13, p: 'M3 M4' }) + txt(292, 325, 'Rechtsgewinde ·', { c: C.note }) + par(396, 325, 'M4', { a: 'start', size: 13, p: 'M3 M4' }) + txt(420, 325, 'Linksgewinde', { c: C.note });
    return svg(640, 340, 'G84 Gewindebohren: Steigung F, Drehrichtung M3/M4, Tiefe ZI', s);
  };
  F.g8586 = () => {
    let s = drillSide({ kind: 'tap' }) + drillHeights();
    s += arrow(258, 100, 258, 250, 'g', { w: 2.2 }) + arrow(240, 250, 240, 100, 'g', { w: 2, dash: true }) + par(232, 180, 'E', { a: 'end' });
    s += txt(120, 325, 'G85 Reiben: zurück mit Vorschub E · G86 Ausdrehen: Spindel steht beim Rückzug', { c: C.note, size: 12.5 });
    return svg(640, 340, 'G85/G86 Reiben und Ausdrehen: Rückzugsvorschub E, Tiefe ZI', s);
  };
  function helixSide(thread) {
    const yS = 130, zB = 270, x1 = 220, x2 = 380;
    let s = block(120, yS, 330, 170) + cut(`M${x1} ${yS}V${zB}H${x2}V${yS}`, { c: C.cont });
    if (thread) for (let y = yS + 8; y < zB - 4; y += 14) s += line(x1, y, x1 - 7, y + 7, C.cont, 1.2) + line(x1 - 7, y + 7, x1, y + 14, C.cont, 1.2) + line(x2, y, x2 + 7, y + 7, C.cont, 1.2) + line(x2 + 7, y + 7, x2, y + 14, C.cont, 1.2);
    for (let k = 0; k < 5; k++) {
      const y = yS + 6 + k * 26;
      s += `<path d="M${x2 - 18} ${y}C${x2 - 60} ${y + 8} ${x1 + 60} ${y + 8} ${x1 + 18} ${y + 13}" stroke="${C.feed}" stroke-width="2.2" fill="none"/><path d="M${x1 + 18} ${y + 13}C${x1 + 60} ${y + 18} ${x2 - 60} ${y + 18} ${x2 - 18} ${y + 26}" stroke="${C.feed}" stroke-width="1.4" fill="none" stroke-dasharray="4 3"/>`;
    }
    s += tool(x2 - 30, yS - 18, 28, { flute: 50, shank: 30 });
    s += dimV(yS + 6, yS + 32, x1 + 28, 'D', { from: [x1 + 18, x1 + 18] });
    s += dimH(x1, x2, 300, thread ? 'DN' : '2·R', { from: [zB, zB], below: true, p: thread ? 'DN' : 'R' });
    s += heights(480, yS, { W: 40, V: 92, Z: zB, wx: x2 - 4, vx: x2 - 4, sx: x2, zx: x2, za: 80, bx: 120 });
    return s;
  }
  function helixTop(thread) {
    const cx = 170, cy = 160, R = 100, r = 26;
    let s = title(20, 24, 'Draufsicht – Drehrichtung') + plate(40, 40, 260, 240) + `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#fff" stroke="${C.cont}" stroke-width="2.4"/>` + cross(cx, cy, 7);
    s += toolTop(cx + R - r, cy, r);
    s += `<path d="${arcPath(cx, cy, R - r, -10, -100, true)}" stroke="${C.feed}" stroke-width="2.6" fill="none" marker-end="url(#Mg)"/>` + par(cx + 26, cy + 52, 'BG2', { p: 'BG' });
    s += `<path d="${arcPath(cx, cy, R - r, 10, 100, false)}" stroke="#7a3fc0" stroke-width="2.6" fill="none" stroke-dasharray="7 5" marker-end="url(#Mk)"/>` + par(cx + 26, cy - 40, 'BG3', { p: 'BG', c: '#7a3fc0' });
    s += thread ? dimH(cx - R, cx + R, 270, 'DN', { from: [cy, cy], below: true, p: 'DN' }) : line(cx, cy, cx - R * 0.7, cy - R * 0.7, C.dim, 1) + par(cx - 46, cy - 46, 'R');
    s += txt(330, 70, 'BG2: im Uhrzeigersinn', { c: C.note }) + txt(330, 88, 'BG3: gegen den Uhrzeigersinn', { c: C.note });
    if (thread) {
      const x = 560, top = 130, n = 4, p = 24;
      s += `<rect x="${x - 10}" y="40" width="20" height="${top - 40}" fill="#e9ecef" stroke="${C.edge}" stroke-width="1.2"/>`;
      let d = `M${x - 14} ${top}`;
      for (let k = 0; k < n; k++) d += `L${x - 30} ${top + k * p + p / 2}L${x - 14} ${top + (k + 1) * p}`;
      d += `H${x + 14}`;
      for (let k = n - 1; k >= 0; k--) d += `L${x + 30} ${top + k * p + p / 2}L${x + 14} ${top + k * p}`;
      s += `<path d="${d}z" fill="#c9d0d7" stroke="${C.edge}" stroke-width="1.2"/>`;
      s += dimV(top + p / 2, top + p * 1.5, x + 52, 'D', { from: [x + 30, x + 30], p: 'D' });
      s += leader(x - 30, top + p * 2.5, 470, top + p * 4 + 14, 'Q = 4', { a: 'end', p: 'Q' }) + txt(330, 290, 'Q: Anzahl der Gewinderillen am Fräser', { c: C.note, size: 12.5 });
      s += txt(x, 32, 'Gewindefräser', { c: C.note, a: 'middle' });
    }
    return svg(640, 300, 'Drehrichtung BG2 und BG3' + (thread ? ', Gewindefräser mit Q Rillen' : ''), s);
  }
  F.g87 = () => svg(640, 360, 'G87 Bohrfräsen: Bohrungsradius R, Zustellung D je Umlauf, Tiefe ZI', helixSide(false) + txt(120, 345, 'Fräser fährt auf einer Schraubenlinie nach unten', { c: C.note, size: 12.5 })) + helixTop(false);
  F.g88 = () => svg(640, 360, 'G88 Innengewindefräsen: Nenndurchmesser DN, Steigung D, Tiefe ZI', helixSide(true) + txt(120, 345, 'D = Steigung (+ von oben, − von unten)', { c: C.note, size: 12.5 })) + helixTop(true);

  F.g80 = () => {
    let s = box(60, 50, 280, 130, ['G81 ZI-10 V2 W5', 'G79 X20 Y20 Z0', 'G79 X50 Y20 Z0', 'G80']);
    s += `<path d="M370 115H430" stroke="${C.ink}" stroke-width="2" marker-end="url(#Mk)"/>` + box(450, 80, 140, 70, ['Zyklus', 'gelöscht']);
    s += line(450, 80, 590, 150, C.rapid, 2) + par(72, 172, 'G80', { a: 'start' });
    s += txt(60, 230, 'Nach G80 löst G79 keinen Zyklus mehr aus.', { c: C.note });
    return svg(640, 250, 'G80 löscht die Zyklusdefinition', s);
  };

  // Zyklusaufrufe: Draufsicht mit Aufrufpunkten
  const hole = (x, y, r = 11) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="#fff" stroke="${C.cont}" stroke-width="2.2"/>` + cross(x, y, r + 5, C.faint);
  /* Seitenansicht für Zyklusaufrufe: Z = Materialoberfläche am Aufrufpunkt */
  function callZ() {
    const yW = 110, yL = 170, xs = 300, hx = 440;
    let t = title(20, 24, 'Seitenansicht – Z am Aufrufpunkt');
    t += `<path d="M60 ${yW}H${xs}V${yL}H580V280H60z" fill="url(#HATCH)" stroke="${C.edge}" stroke-width="1.4"/>`;
    t += cut(`M${hx - 16} ${yL}V${yL + 70}L${hx} ${yL + 82}L${hx + 16} ${yL + 70}V${yL}`, { c: C.cont });
    t += axes(60, yW, { h: '+X', v: '+Z', len: 34 }) + txt(48, yW + 22, 'W', { c: C.ink, w: 700, a: 'end' });
    t += dash(xs, yW, 610, yW) + dimV(yW, yL, 600, 'Z', { from: [xs + 4, hx + 30], p: 'Z' });
    t += dash(hx, 50, hx, yL + 90, C.ink, 1) + txt(hx - 8, 60, 'Aufrufpunkt', { c: C.note, a: 'end' });
    t += txt(60, 305, 'Z: Höhe der Materialoberfläche am Aufrufpunkt – V und ZI des Zyklus zählen ab hier', { c: C.note, size: 12.5 });
    return svg(640, 318, 'Seitenansicht: Z ist die Materialoberfläche am Aufrufpunkt', t);
  }
  F.g79 = () => {
    let s = plate(70, 50, 520, 230) + axes(70, 280, { h: '+X', v: '+Y', len: 34 }) + txt(54, 302, 'W', { c: C.ink, w: 700 });
    const P = [330, 150];
    s += `<g transform="translate(${P[0]} ${P[1]}) rotate(-20)"><rect x="-70" y="-35" width="140" height="70" rx="10" fill="#fff" stroke="${C.cont}" stroke-width="2.4"/></g>` + ring(...P, 4);
    s += dimH(70, P[0], 310, 'X', { from: [280, P[1]], below: true, p: 'X Y' }) + dimV(280, P[1], 40, 'Y', { from: [70, P[0]], left: true, p: 'X Y' });
    s += dash(P[0], P[1], P[0] + 120, P[1]) + angle(...P, 95, 0, 20, 'AR', { lr: 112 });
    return svg(640, 335, 'G79: Zyklus am Punkt X Y ausführen, Drehung AR', s) + callZ();
  };
  F.g78 = () => {
    let s = plate(70, 50, 520, 230) + axes(70, 280, { h: '+X', v: '+Y', len: 34 }) + txt(54, 302, 'W', { c: C.ink, w: 700 });
    const pol = [210, 220], RP = 200, AP = 30, P = [pol[0] + RP * Math.cos(rad(AP)), pol[1] - RP * Math.sin(rad(AP))];
    s += cross(...pol, 8) + txt(pol[0] - 10, pol[1] + 22, 'Pol', { c: C.ink, w: 700, a: 'end' }) + dash(...pol, pol[0] + 260, pol[1]) + line(...pol, ...P, C.dim, 1);
    s += `<g transform="translate(${r1(P[0])} ${r1(P[1])}) rotate(-25)"><rect x="-44" y="-22" width="88" height="44" rx="8" fill="#fff" stroke="${C.cont}" stroke-width="2.4"/></g>` + ring(...P, 4);
    s += dash(...P, P[0] + 90, P[1]) + angle(...P, 70, 0, 25, 'AR', { lr: 86 });
    s += angle(...pol, 90, 0, AP, 'AP', { lr: 108 }) + par((pol[0] + P[0]) / 2 - 8, (pol[1] + P[1]) / 2 - 12, 'RP');
    s += dimH(70, pol[0], 310, 'IA', { from: [280, pol[1]], below: true, p: 'IA JA' }) + dimV(280, pol[1], 40, 'JA', { from: [70, pol[0]], left: true, p: 'IA JA' });
    return svg(640, 335, 'G78: Zyklus an einem Polarpunkt mit Pol IA JA, Abstand RP und Winkel AP', s) + callZ();
  };
  F.g76 = () => {
    let s = plate(70, 50, 520, 230) + axes(70, 280, { h: '+X', v: '+Y', len: 34 }) + txt(54, 302, 'W', { c: C.ink, w: 700 });
    const S = [170, 220], A = 25, D = 100, pts = [0, 1, 2, 3].map(k => [S[0] + k * D * Math.cos(rad(A)), S[1] - k * D * Math.sin(rad(A))]);
    s += dash(...S, ...pts[3]) + pts.map(p => hole(...p)).join('') + dash(...S, S[0] + 140, S[1]) + angle(...S, 70, 0, A, 'AS', { lr: 86 });
    s += dimA(...pts[1], ...pts[2], 'D', { off: -26 }) + par(pts[3][0] + 30, pts[3][1] - 10, 'O = 4', { p: 'O' });
    s += dimH(70, S[0], 310, 'X', { from: [280, S[1]], below: true, p: 'X Y' }) + dimV(280, S[1], 40, 'Y', { from: [70, S[0]], left: true, p: 'X Y' });
    let t = '';
    [[40, 'Q1', 'Rahmen'], [360, 'Q2', 'Gitter']].forEach(([ox, q, n]) => {
      const S0 = [ox + 50, 230], dx = 60, dy = 55;
      t += par(ox, 26, q, { a: 'start', p: 'Q1 Q2' }) + txt(ox + 28, 26, n, { c: C.note, w: 600 });
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
        const frame = i === 0 || i === 3 || j === 0 || j === 2;
        if (q === 'Q2' || frame) t += hole(S0[0] + i * dx, S0[1] - j * dy, 9);
      }
      t += dimH(S0[0], S0[0] + dx, S0[1] + 28, 'D', { from: [S0[1], S0[1]], below: true, p: 'D' });
      t += dimV(S0[1], S0[1] - dy, S0[0] - 28, 'DI', { from: [S0[0], S0[0]], left: true, p: 'Q1 Q2' });
      t += dash(...S0, S0[0] + 3 * dx + 30, S0[1]) + angle(...S0, 34, 0, 90, 'AI', { lr: 48, p: 'Q1 Q2', size: 13 });
      t += par(S0[0] + 3 * dx + 18, S0[1] + 5, 'O', { a: 'start', size: 13, p: 'O' }) + par(S0[0] + 3 * dx + 18, S0[1] - 2 * dy - 20, 'OI', { a: 'start', size: 13, p: 'Q1 Q2' });
    });
    t += txt(20, 300, 'AI: Winkel der 2. Richtung · DI: Abstand in der 2. Richtung · OI: Anzahl in der 2. Richtung', { c: C.note, size: 12.5 });
    return svg(640, 335, 'G76: Zyklus auf einer Geraden ab X Y, Richtung AS, Abstand D, Anzahl O', s) + svg(640, 314, 'G76 mit Q1 Rahmen oder Q2 Gitter: zweite Richtung mit AI, DI und OI', t) + callZ();
  };
  F.g77 = () => {
    let s = plate(70, 40, 520, 250) + axes(70, 290, { h: '+X', v: '+Y', len: 34 }) + txt(54, 312, 'W', { c: C.ink, w: 700 });
    const M = [330, 160], R = 95, AN = 20, AI = 60;
    s += `<circle cx="${M[0]}" cy="${M[1]}" r="${R}" fill="none" stroke="${C.faint}" stroke-dasharray="5 4"/>` + cross(...M, 8) + dash(...M, M[0] + 150, M[1]);
    for (let k = 0; k < 6; k++) s += hole(M[0] + R * Math.cos(rad(AN + k * AI)), M[1] - R * Math.sin(rad(AN + k * AI)));
    const p1 = [M[0] + R * Math.cos(rad(AN)), M[1] - R * Math.sin(rad(AN))];
    s += line(...M, ...p1, C.dim, 1) + line(...M, M[0] + R * Math.cos(rad(AN + AI)), M[1] - R * Math.sin(rad(AN + AI)), C.dim, 1);
    s += angle(...M, 46, 0, AN, 'AN', { lr: 62 }) + angle(...M, 70, AN, AN + AI, 'AI', { lr: 84, p: 'AI AP' });
    s += line(...M, M[0] + R * Math.cos(rad(200)), M[1] - R * Math.sin(rad(200)), C.dim, 1) + par(M[0] + R * 0.5 * Math.cos(rad(200)), M[1] - R * 0.5 * Math.sin(rad(200)) - 8, 'R');
    s += dimH(70, M[0], 320, 'IA', { from: [290, M[1]], below: true, p: 'IA JA' }) + dimV(290, M[1], 40, 'JA', { from: [70, M[0]], left: true, p: 'IA JA' });
    s += par(500, 70, 'O = 6', { a: 'start', p: 'O' }) + txt(500, 90, 'Anzahl', { c: C.note });
    s += `<path d="${arcPath(...M, 128, 0, -40, true)}" stroke="${C.dim}" stroke-width="1.1" fill="none" marker-end="url(#Md)"/>` + par(M[0] + 150 * Math.cos(rad(-20)), M[1] - 150 * Math.sin(rad(-20)) + 5, 'AP', { p: 'AI AP' });
    s += txt(470, 250, 'AP statt AI:', { c: C.note }) + txt(470, 268, 'letzter Winkel', { c: C.note });
    s += `<path d="${arcPath(...M, R, AN + 4, AN + AI - 4, false)}" stroke="${C.feed}" stroke-width="2" fill="none" stroke-dasharray="6 4" marker-end="url(#Mg)"/>` + par(M[0] + (R + 18) * Math.cos(rad(AN + AI / 2)), M[1] - (R + 18) * Math.sin(rad(AN + AI / 2)), 'H3', { a: 'start', size: 12, p: 'H' });
    s += par(500, 120, 'H', { a: 'start', size: 13 }) + txt(518, 120, 'H1 V · H2 W', { c: C.note, size: 12 }) + txt(500, 138, 'H3 auf dem Kreis', { c: C.note, size: 12 }) + par(500, 160, 'FP', { a: 'start', size: 13 }) + txt(526, 160, 'Vorschub H3', { c: C.note, size: 12 });
    return svg(640, 345, 'G77: Zyklus auf einem Lochkreis um IA JA, Radius R, Startwinkel AN, Teilungswinkel AI, Anzahl O', s) + callZ();
  };

  F.tm6 = () => {
    let s = `<rect x="40" y="40" width="250" height="210" rx="10" fill="#fff" stroke="${C.faint}"/>` + txt(52, 62, 'Werkzeugmagazin', { c: C.note, w: 600 });
    [['T1', 'Schaftfräser'], ['T2', 'Bohrer'], ['T3', 'Gewindebohrer'], ['T4', 'Fasenfräser']].forEach(([t, n], i) => {
      s += `<rect x="56" y="${80 + i * 40}" width="218" height="32" rx="6" fill="${i === 1 ? 'rgba(5,139,140,.12)' : C.mat}" stroke="${i === 1 ? C.par : C.faint}"/>` + txt(68, 101 + i * 40, t, { mono: true, w: 700, c: C.ink }) + txt(104, 101 + i * 40, n, { c: C.ink });
    });
    s += pathA('M280 136C350 136 380 120 420 120', 't', { w: 2.4 }) + par(350, 112, 'M6', {});
    s += tool(470, 230, 26, { kind: 'drill', flute: 70, shank: 50 }) + `<rect x="440" y="60" width="60" height="40" rx="4" fill="#d3d9df" stroke="${C.edge}"/>` + txt(470, 50, 'Spindel', { c: C.note, a: 'middle' });
    s += par(60, 280, 'T', { a: 'start' }) + txt(76, 280, 'wählt das Werkzeug vor, M6 wechselt es ein – PAL 2020: T… M6 im eigenen Satz', { c: C.note });
    s += par(60, 300, 'TR TL', { a: 'start' }) + txt(112, 300, 'Korrektur Radius / Länge ·', { c: C.note }) + par(292, 300, 'T0 M6', { a: 'start', size: 13 }) + txt(344, 300, 'legt das Werkzeug ab', { c: C.note });
    s += par(60, 320, 'TC', { a: 'start' }) + txt(86, 320, 'Nummer des Korrekturspeichers (Standard TC1), z. B. T2 TC1 M6', { c: C.note });
    return svg(640, 335, 'T und M6: Werkzeug wählen und einwechseln', s);
  };

  F.g9495 = () => {
    let s = par(20, 28, 'G94', { a: 'start' }) + txt(58, 28, 'F in mm/min', { c: C.note, w: 600 }) + par(340, 28, 'G95', { a: 'start' }) + txt(378, 28, 'F in mm/U', { c: C.note, w: 600 });
    s += block(30, 200, 270, 60) + tool(110, 196, 34, { flute: 60 }) + arrow(140, 180, 260, 180, 'g') + par(200, 170, 'F', {}) + txt(200, 230, 'Weg je Minute', { c: C.ink, a: 'middle' });
    s += block(340, 200, 270, 60) + tool(420, 196, 34, { flute: 60 }) + `<path d="M405 112A16 6 0 1 0 437 112" stroke="${C.ink}" stroke-width="1.6" fill="none" marker-end="url(#Mk)"/>` + arrow(450, 180, 530, 180, 'g') + par(490, 170, 'F', {}) + txt(475, 230, 'Weg je Umdrehung', { c: C.ink, a: 'middle' });
    s += txt(20, 290, 'Fräsen meist G94 (z. B. F300), Gewindebohren mit G95-Logik (F = Steigung)', { c: C.note, size: 12.5 });
    return svg(640, 305, 'Vorschub F: G94 in mm pro Minute, G95 in mm pro Umdrehung', s);
  };
  F.g9697 = () => {
    const cx = 200, cy = 160, R = 80;
    let s = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#e9ecef" stroke="${C.edge}" stroke-width="1.6"/>` + `<circle cx="${cx}" cy="${cy}" r="18" fill="none" stroke="${C.edge}"/>`;
    s += `<path d="${arcPath(cx, cy, R + 18, 120, 30, true)}" stroke="${C.ink}" stroke-width="1.8" fill="none" marker-end="url(#Mk)"/>` + par(cx - 70, cy - R - 10, 'S', { p: 'G97 S' });
    s += arrow(cx + R * 0.7, cy - R * 0.7, cx + R * 0.7 + 60, cy - R * 0.7 + 60, 'g', { w: 2.4 }) + txt(cx + R * 0.7 + 64, cy - R * 0.7 + 74, 'vc', { c: C.feed, w: 700, mono: true });
    s += line(cx - R, cy + R + 16, cx + R, cy + R + 16, C.dim, 1) + txt(cx, cy + R + 34, 'Ø d', { c: C.ink, a: 'middle', w: 700 });
    s += par(360, 90, 'G97 S', { a: 'start', size: 14 }) + txt(420, 90, 'Drehzahl n in 1/min', { c: C.ink });
    s += par(360, 116, 'G96 S', { a: 'start', size: 14 }) + txt(420, 116, 'Schnittgeschw. vc in m/min', { c: C.ink });
    s += par(360, 142, 'G92 S', { a: 'start', size: 14 }) + txt(420, 142, 'Obergrenze für n bei G96', { c: C.ink }) + txt(360, 182, 'vc = π · d · n', { c: C.note, mono: true, w: 700 });
    return svg(640, 290, 'Drehzahl S mit G97 und Schnittgeschwindigkeit mit G96', s);
  };
  F.m345 = () => {
    let s = '';
    [['M3', 'rechts', true, 110], ['M4', 'links', false, 320], ['M5', 'aus', null, 530]].forEach(([m, t, cw, x]) => {
      s += `<circle cx="${x}" cy="140" r="52" fill="#e9ecef" stroke="${C.edge}" stroke-width="1.6"/><circle cx="${x}" cy="140" r="14" fill="none" stroke="${C.edge}"/>`;
      if (cw !== null) s += `<path d="${arcPath(x, 140, 70, cw ? 140 : 40, cw ? 30 : 150, cw)}" stroke="${C.feed}" stroke-width="2.6" fill="none" marker-end="url(#Mg)"/>`;
      else s += line(x - 18, 122, x + 18, 158, C.rapid, 3) + line(x + 18, 122, x - 18, 158, C.rapid, 3);
      s += par(x, 240, m, {}) + txt(x, 260, cw === null ? 'Spindel aus' : `Spindel ${t}`, { c: C.ink, a: 'middle' });
    });
    s += txt(20, 290, 'Blick von der Spindel auf das Werkstück ·', { c: C.note }) + par(272, 290, 'S', { a: 'start', size: 14 }) + txt(288, 290, 'Drehzahl, z. B. S3000 M3', { c: C.note });
    return svg(640, 305, 'M3 Spindel rechts, M4 links, M5 aus', s);
  };
  F.m89 = () => {
    let s = block(60, 220, 520, 50) + tool(320, 216, 36, { flute: 70, shank: 50 });
    s += `<path d="M180 60L250 150" stroke="${C.edge}" stroke-width="10" stroke-linecap="round"/>`;
    for (let k = 0; k < 9; k++) s += `<circle cx="${262 + k * 6 + (k % 3) * 4}" cy="${162 + k * 6}" r="2.6" fill="#4a9be0"/>`;
    s += par(40, 40, 'M8', { a: 'start' }) + txt(72, 40, 'Kühlmittel an', { c: C.ink }) + par(40, 62, 'M9', { a: 'start' }) + txt(72, 62, 'Kühlmittel aus', { c: C.ink });
    s += par(400, 90, 'M13', { a: 'start' }) + txt(440, 90, 'Spindel rechts + Kühlmittel', { c: C.ink }) + par(400, 112, 'M14', { a: 'start' }) + txt(440, 112, 'Spindel links + Kühlmittel', { c: C.ink }) + par(400, 134, 'M15', { a: 'start' }) + txt(440, 134, 'Spindel und Kühlmittel aus', { c: C.ink });
    return svg(640, 290, 'Kühlmittel mit M8 und M9, kombiniert mit der Spindel M13, M14, M15', s);
  };
  F.m01 = () => {
    let s = box(60, 40, 240, 150, ['N50 G1 X80', 'N60 M0', 'N70 G0 Z50']);
    s += `<path d="M380 60L410 40H450L480 60V100L450 120H410L380 100z" fill="${C.rapid}"/>` + txt(430, 86, 'HALT', { c: '#fff', w: 700, a: 'middle' });
    s += pathA('M300 92H372', 'k', { w: 2 }) + txt(360, 160, 'weiter mit Zyklus-Start', { c: C.note });
    s += par(80, 230, 'M0', { a: 'start' }) + txt(110, 230, 'hält immer an (z. B. Späne entfernen, messen)', { c: C.note });
    s += par(80, 252, 'M1', { a: 'start' }) + txt(110, 252, 'hält nur, wenn „wahlweiser Halt“ eingeschaltet ist', { c: C.note });
    return svg(640, 270, 'M0 programmierter Halt, M1 wahlweiser Halt', s);
  };
  F.m1730 = () => {
    let s = box(40, 40, 250, 130, ['%1', 'N10 …', 'N20 G22 L10', 'N90 M30']) + box(360, 50, 220, 110, ['%L10', '…', 'M17']);
    s += pathA('M200 104C280 104 300 76 356 76', 'k', { w: 2 }) + pathA('M356 140C300 140 280 112 204 112', 't', { w: 2 }) + par(330, 180, 'M17', {}) + txt(330, 198, 'zurück ins Hauptprogramm', { c: C.note, a: 'middle' });
    s += pathA('M120 156C40 200 20 80 36 52', 't', { w: 2 }) + par(110, 230, 'M30', {}) + txt(110, 248, 'Programmende, zurück auf Anfang', { c: C.note, a: 'middle' });
    return svg(640, 265, 'M17 Unterprogrammende und M30 Programmende', s);
  };


  /* ---------- neue Befehle: Maßeinheit, G51, Konturtasche, M60 ---------- */
  F.g7071 = () => {
    let s = title(20, 24, 'Gleiche Strecke, zwei Maßeinheiten');
    const x0 = 60, k = 5.2, y1 = 110, y2 = 210;   // 1 mm = 5,2 px → 1 Zoll = 132 px
    s += par(20, y1 - 30, 'G71', { a: 'start' }) + txt(62, y1 - 30, 'Millimeter (Grundeinstellung)', { c: C.ink });
    s += `<rect x="${x0}" y="${y1}" width="${100 * k}" height="26" fill="#fff" stroke="${C.edge}"/>`;
    for (let m = 0; m <= 100; m++) { const x = x0 + m * k, h = m % 10 === 0 ? 14 : m % 5 === 0 ? 9 : 5; s += line(x, y1, x, y1 + h, C.ink, m % 10 ? 0.7 : 1.1); if (m % 10 === 0) s += txt(x, y1 + 40, String(m), { c: C.note, a: 'middle', size: 11 }); }
    s += par(20, y2 - 30, 'G70', { a: 'start' }) + txt(62, y2 - 30, 'Zoll (inch)', { c: C.ink });
    s += `<rect x="${x0}" y="${y2}" width="${100 * k}" height="26" fill="#fff" stroke="${C.edge}"/>`;
    for (let q = 0; q <= 31; q++) { const x = x0 + q * 25.4 / 8 * k; if (x > x0 + 100 * k) break; const h = q % 8 === 0 ? 14 : q % 4 === 0 ? 10 : 6; s += line(x, y2, x, y2 + h, C.ink, q % 8 ? 0.7 : 1.1); if (q % 8 === 0) s += txt(x, y2 + 40, String(q / 8), { c: C.note, a: 'middle', size: 11 }); }
    s += dimH(x0, x0 + 25.4 * k, y2 + 62, '1 Zoll = 25,4 mm', { below: true, p: 'G70', size: 13 });
    s += txt(20, 312, 'G70 X1 → 25,4 mm · F12 → 12 Zoll/min = 305 mm/min · Winkel und Drehzahl bleiben gleich', { c: C.note, size: 12.5 });
    return svg(640, 325, 'G70 Zoll und G71 Millimeter: 1 Zoll = 25,4 mm', s);
  };
  F.g34 = () => {
    const yS = 150, zB = 220, g = 10, x1 = 150, x2 = 470, i1 = 280, i2 = 340;
    let s = title(20, 24, 'Schnitt durch Tasche und Insel');
    s += block(110, yS, 420, 120) + cut(`M${x1} ${yS}V${zB}H${x2}V${yS}`, { c: C.cont });
    s += `<rect x="${i1}" y="${yS}" width="${i2 - i1}" height="${zB - yS}" fill="url(#HATCH)" stroke="${C.cont}" stroke-width="2"/>` + txt((i1 + i2) / 2, yS - 8, 'Insel', { c: C.note, a: 'middle' });
    s += `<path d="M${x1 + g} ${yS + 3}V${zB - g}H${i1 - g}V${yS + 3}M${i2 + g} ${yS + 3}V${zB - g}H${x2 - g}V${yS + 3}" stroke="${C.rapid}" stroke-width="1.3" stroke-dasharray="6 4" fill="none"/>`;
    s += tool(215, yS - 22, 28, { flute: 50, shank: 36 }) + leader(205, yS - 60, 160, 60, 'T', { a: 'end' }) + txt(156, 46, 'G35 / G37', { c: C.note, a: 'end', size: 12 });
    s += arrow(206, yS - 18, 206, yS + 14, 'g', { w: 2 }) + par(198, yS + 10, 'E', { a: 'end' }) + arrow(224, yS + 26, 224, yS - 60, 'r', { w: 2 });
    s += dimV(yS - 34, yS, 560, 'V', { from: [232, x2] }) + dimV(yS, zB, 596, 'ZI', { from: [x2, x2], p: 'ZI ZA' });
    s += dimV(yS, yS + 26, 400, 'D', {});
    s += gapH(x1, x1 + g, zB - 28, 'AK', { lx: x1 + g + 26, p: 'AK AL' }) + gapV(zB - g, zB, 440, 'AL', { p: 'AK AL' });
    s += par(20, 300, 'S F', { a: 'start', size: 13 }) + txt(62, 300, 'Drehzahl und Vorschub stehen in G35 bzw. G37 · E Eintauchvorschub (ohne E: E = F)', { c: C.note, size: 12.5 });
    s += par(20, 322, 'H', { a: 'start', size: 13 }) + txt(40, 322, 'G37 H4: Aufmaß abfräsen – erst den Rand, dann den Boden', { c: C.note, size: 12.5 });
    // 2: Vorbohren (G34) und Minimalradius RM
    let t = title(20, 24, 'Vorbohren (G34)') + title(340, 24, 'Minimalradius RM (G35, G37)');
    t += block(40, 90, 260, 140) + cut('M158 90V196L170 208L182 196V90', { c: C.cont }) + tool(170, 84, 24, { kind: 'drill', flute: 32, shank: 16 });
    t += leader(182, 44, 222, 44, 'T', { p: 'T D' }) + dimV(90, 124, 232, 'D', { from: [182, 182], p: 'T D', size: 13 });
    t += dash(140, 196, 300, 196, C.faint) + dimV(196, 208, 272, 'VB', { from: [182, 182], p: 'DM DR VB', size: 12 });
    t += par(40, 250, 'DM DR', { a: 'start', size: 12, p: 'DM DR VB' }) + txt(88, 250, 'wie bei G82 ·', { c: C.note, size: 12 }) + par(172, 250, 'U O', { a: 'start', size: 12, p: 'U O' }) + txt(202, 250, 'Verweilzeit', { c: C.note, size: 12 });
    t += plate(350, 50, 270, 180) + `<path d="M370 70H600V210H370Z" fill="#fff" stroke="${C.cont}" stroke-width="2.4"/>`;
    t += `<path d="M392 92H530A48 48 0 0 1 578 140V188H392Z" fill="none" stroke="${C.feed}" stroke-width="2"/><path d="M414 114H520A36 36 0 0 1 556 150V166H414Z" fill="none" stroke="${C.feed}" stroke-width="1.6" stroke-dasharray="1 0"/>`;
    t += cross(530, 140, 5) + line(530, 140, 530 + 48 * Math.cos(rad(40)), 140 - 48 * Math.sin(rad(40)), C.dim, 1.1) + par(522, 134, 'RM', { a: 'end', size: 13 });
    t += txt(350, 250, 'Bahnen mindestens mit RM verrundet (in % von Ø)', { c: C.note, size: 12 });
    // 3: Schlichten mit Stufe oder Fase
    let u = title(20, 24, 'G37: Stufe (QM2) und Fase (QM-1)');
    const y2 = 90, z2 = 190;
    u += block(60, y2, 250, 140) + `<path d="M140 ${y2}H160V${y2 + 34}H180V${z2}H310V${y2}Z" fill="#fff"/><path d="M140 ${y2}H160V${y2 + 34}H180V${z2}H310" stroke="${C.cont}" stroke-width="2.4" fill="none"/>` + txt(240, 150, 'Tasche', { c: C.note, a: 'middle' });
    u += dimH(140, 160, y2 - 12, 'BA', { from: [y2, y2], p: 'QM BA WA', size: 13 }) + dimV(y2, y2 + 34, 120, 'WA', { from: [140, 160], left: true, p: 'QM BA WA', size: 13 });
    u += block(380, y2, 230, 140) + `<path d="M470 ${y2}L500 ${y2 + 30}V${z2}H610V${y2}Z" fill="#fff"/><path d="M380 ${y2}H470L500 ${y2 + 30}V${z2}H610" stroke="${C.cont}" stroke-width="2.4" fill="none"/>`;
    u += `<path d="M510 ${y2 + 40}L455 ${y2 - 15}H565Z" fill="#c9d0d7" stroke="${C.edge}"/><rect x="497" y="${y2 - 45}" width="26" height="30" fill="#e9ecef" stroke="${C.edge}"/>` + dimH(470, 500, y2 + 56, 'CB', { from: [y2, y2 + 30], below: true, p: 'QM CB', size: 13 }) + txt(570, y2 - 24, 'Fasenfräser', { c: C.note, size: 12 });
    u += par(20, 282, 'QM', { a: 'start', size: 13 }) + txt(48, 282, 'QM1 Schlichten (Standard) · QM2 Stufe · QM-1 Fase', { c: C.note, size: 12.5 });
    u += par(20, 258, 'EC', { a: 'start', size: 13 }) + txt(46, 258, 'Leerschnitte: die Endkontur wird noch einmal ohne Zustellung abgefahren', { c: C.note, size: 12.5 });
    return svg(640, 336, 'G34 Konturtasche: Tiefe ZI, Aufmaße AK und AL, Werkzeug T, Zustellung D, Sicherheitsabstand V', s)
      + svg(640, 262, 'Konturtasche: Vorbohren mit T, D, VB, DM, DR, U, O und Minimalradius RM der Fräsbahnen', t)
      + svg(640, 296, 'G37: Stufe mit BA und WA (QM2), Fase mit CB (QM-1), Leerschnitte EC', u);
  };
  F.g38 = () => {
    let s = title(20, 24, 'Freie Kontur wie im Tabellenbuch') + plate(40, 40, 420, 270);
    const sc = 4.4, W2 = [70, 175], P = (x, y) => [W2[0] + x * sc, W2[1] - y * sc];
    s += axes(...W2, { h: '+X', v: '+Y', len: 28 }) + txt(W2[0] - 8, W2[1] + 22, 'W2', { c: C.ink, w: 700, a: 'end' });
    const pts = { P1: [38, 25], P2: [16.333, 12.472], P3: [16.333, -12.472], P4: [59.667, -12.472], P5: [59.667, 12.472] };
    const Q = k => P(...pts[k]);
    const arcS = (k1, k2, r, big) => { const [x2, y2] = Q(k2); return `A${r * sc} ${r * sc} 0 ${big} 0 ${r1(x2)} ${r1(y2)}`; };
    const [x1, y1] = Q('P1');
    s += `<path d="M${r1(x1)} ${r1(y1)}${arcS('P1', 'P2', 25, 0)}${arcS('P2', 'P3', 13, 0)}${arcS('P3', 'P4', 25, 0)}${arcS('P4', 'P5', 13, 0)}${arcS('P5', 'P1', 25, 0)}Z" fill="#fff" stroke="${C.cont}" stroke-width="2.4"/>`;
    for (const k of Object.keys(pts)) { const [x, y] = Q(k); s += ring(x, y, 4) + txt(x + (pts[k][0] < 38 ? -8 : 8), y + (pts[k][1] > 0 ? -8 : 18), k, { c: C.ink, w: 700, size: 12, a: pts[k][0] < 38 ? 'end' : 'start' }); }
    const [mx, my] = P(38, 0), [cx2, cy2] = P(20, 0);
    s += cross(mx, my, 5) + line(mx, my, mx + 25 * sc * Math.cos(rad(50)), my - 25 * sc * Math.sin(rad(50)), C.dim, 1) + txt(mx + 40, my - 64, 'R25', { c: C.ink, mono: true, w: 700 });
    s += cross(cx2, cy2, 4) + txt(cx2 - 6, cy2 + 20, 'R13', { c: C.ink, mono: true, w: 700, a: 'end', size: 12 });
    s += par(x1 - 34, y1 + 4, 'G0', { a: 'end', size: 13 }) + txt(x1 - 34, y1 + 20, 'Start', { c: C.note, a: 'end', size: 12 }) + line(x1 - 30, y1, x1 - 5, y1, C.faint, 1);
    s += par(470, 70, 'G38 H1', { a: 'start', size: 13, p: 'H' }) + par(470, 92, 'G0', { a: 'start', size: 13 }) + txt(496, 92, 'X38 Y25 (P1)', { c: C.ink, mono: true, size: 12 });
    s += par(470, 112, 'G1 G2 G3', { a: 'start', size: 13 }) + txt(470, 130, 'P2 … P5 und zurück', { c: C.note }) + par(470, 152, 'G80', { a: 'start', size: 13 }) + txt(506, 152, 'Ende', { c: C.note });
    s += par(470, 192, 'RN', { a: 'start', size: 13 }) + txt(496, 192, 'Rundung / Fase', { c: C.note }) + txt(470, 210, 'zwischen Elementen', { c: C.note });
    let t = title(20, 24, 'Mehrere Konturen: Tasche, Insel, Tasche in der Insel') + plate(40, 40, 400, 250);
    t += `<rect x="70" y="70" width="340" height="190" rx="26" fill="#fff" stroke="${C.cont}" stroke-width="2.4"/>`;
    t += `<rect x="170" y="110" width="160" height="110" rx="10" fill="url(#HATCH)" stroke="${C.cont}" stroke-width="2"/><circle cx="270" cy="165" r="26" fill="#fff" stroke="${C.cont}" stroke-width="2"/>`;
    t += dot(70, 165) + txt(62, 160, 'G0', { c: C.ink, w: 700, mono: true, a: 'end', size: 12 }) + dot(170, 165) + txt(178, 160, 'G0', { c: C.ink, w: 700, mono: true, size: 12 }) + dot(296, 165) + txt(304, 160, 'G0', { c: C.ink, w: 700, mono: true, size: 12 });
    t += txt(110, 96, 'H1', { c: C.ink, w: 700, mono: true }) + txt(196, 136, 'H2', { c: C.ink, w: 700, mono: true }) + txt(258, 200, 'H3', { c: C.ink, w: 700, mono: true, size: 12 });
    t += par(460, 70, 'G38 H1', { a: 'start', size: 13, p: 'H' }) + txt(460, 88, 'Tasche (wird ausgeräumt)', { c: C.note });
    t += par(460, 116, 'G38 H2', { a: 'start', size: 13, p: 'H' }) + txt(460, 134, 'Insel (bleibt stehen)', { c: C.note });
    t += par(460, 162, 'G38 H3', { a: 'start', size: 13, p: 'H' }) + txt(460, 180, 'Tasche in der Insel', { c: C.note });
    t += txt(460, 214, 'jede Kontur:', { c: C.note }) + txt(460, 232, 'G0 Start … G80', { c: C.ink, mono: true, w: 700, size: 12 }) + txt(460, 250, 'Kreis = zwei Halbkreise', { c: C.note });
    return svg(640, 325, 'G38: freie Taschenkontur H1 mit Startpunkt G0, Bögen G3 bis G80 wie im Tabellenbuch', s) + svg(640, 310, 'G38: mehrere Konturen – Tasche H1, Insel H2, Tasche in der Insel H3, jede mit Startpunkt G0 bis G80', t);
  };
  F.g39 = () => {
    let s = title(20, 24, 'Seitenansicht – Höhen beim Aufruf');
    const yS = 150, zB = 220;
    s += block(110, yS, 420, 110) + cut(`M200 ${yS}V${zB}H440V${yS}`, { c: C.cont }) + tool(260, yS - 40, 28, { flute: 44, shank: 30 });
    s += dash(110, yS - 40, 560, yS - 40, C.faint) + dimV(yS - 40, yS, 580, 'V', { from: [290, 530] });
    s += leader(150, yS, 80, 104, 'ZA', { a: 'end', p: 'ZA ZI' }) + txt(76, 122, 'Oberfläche', { c: C.note, a: 'end', size: 12 }) + origin(110, yS, 6) + txt(100, yS + 20, 'W', { c: C.ink, w: 700, a: 'end' });
    s += txt(20, 292, 'G35 festgelegt → schruppen · G37 festgelegt → schlichten · ausgeräumt wird konturparallel', { c: C.note, size: 12.5 });
    return svg(640, 310, 'G39: Materialoberfläche ZA, Sicherheitsabstand V', s);
  };
  F.m60 = () => {
    let s = plate(40, 60, 380, 200);
    s += `<path d="M70 230H300A60 60 0 0 0 360 170V80" stroke="${C.feed}" stroke-width="2.8" fill="none" stroke-linejoin="round"/>`;
    for (const [x, y, a] of [[110, 230, 0], [200, 230, 0], [342, 212, -45], [360, 120, -90]]) { const L = 34; s += arrow(x, y, x + L * Math.cos(rad(a)), y + L * Math.sin(rad(a)), 'b', { w: 2 }); }
    s += txt(130, 218, 'F', { c: C.cont, w: 700, mono: true }) + txt(220, 218, 'F', { c: C.cont, w: 700, mono: true }) + txt(310, 196, 'F', { c: C.cont, w: 700, mono: true }) + txt(370, 116, 'F', { c: C.cont, w: 700, mono: true });
    s += par(450, 110, 'M60', { a: 'start' }) + txt(450, 132, 'Vorschub überall gleich –', { c: C.note }) + txt(450, 150, 'auf Geraden, in Bögen', { c: C.note }) + txt(450, 168, 'und an Ecken', { c: C.note });
    s += txt(40, 290, 'Grundeinstellung beim Programmstart', { c: C.note });
    return svg(640, 305, 'M60: konstanter Vorschub F auf der ganzen Bahn', s);
  };
  F.g54 = F.g54;
  return { get: id => (F[id] ? F[id]() : ''), has: id => !!F[id], ids: () => Object.keys(F) };
})();
if (typeof module !== 'undefined') module.exports = GRAF;
