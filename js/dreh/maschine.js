/* ===== CNC-Lab Drehen: die Maschine um das Werkstück (3D) =====
   Schrägbett-Drehmaschine: Bett 45° nach hinten geneigt, Revolver schräg hinten über dem Werkstück, Reitstock auf eigenen Führungen,
   Späneschräge, runde weiße Verkleidung mit Schiebetür auf schwarzem Unterbau, Späneförderer rechts, Bedienpult am Schwenkarm.
   Achsen der Anzeige: x = Drehachse (Maschinen-Z, Reitstock rechts), y nach oben, z zum Betrachter.
   Alles mit * steht in der Bettebene (y = Maschinen-X, z senkrecht zum Bett) und wird von js/dreh/ansicht.js um NEIGUNG gekippt.
   bauen(g, home) liefert Netze { p, n, c } (Punkte, Normalen, Farben):
     fest    Unterbau, Spindelkasten, Späneschräge, Förderer     bett*       Bett mit Abdeckblechen und Führungen
     schlitten* fährt mit z       quer* Revolvergehäuse (z, x)     scheibe*    Revolverscheibe, dreht um ihre Achse
     reit*   Reitstock (0 = Vorderkante)     kabine, pult          tuer, glas  Schiebetür mit Fenster (geschlossen; auf: um tuerweg nach links) */
const DMASCH = (() => {
  'use strict';
  const DARK = [0.2, 0.22, 0.25], CAST = [0.55, 0.58, 0.62], GREY = [0.36, 0.39, 0.43], BED = [0.42, 0.44, 0.47], STEEL = [0.66, 0.69, 0.73], HELL = [0.84, 0.85, 0.86],
    WEISS = [0.94, 0.95, 0.96], ANTH = [0.24, 0.26, 0.29], SCHWARZ = [0.08, 0.085, 0.09], GLAS = [0.55, 0.68, 0.78], ORANGE = [0.86, 0.42, 0.16], RAIL = [0.74, 0.77, 0.8];

  /* ---------- Körper ---------- */
  const neu = () => ({ p: [], n: [], c: [] });
  function drei(g, a, b, c, N, col) { g.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { g.n.push(...N); g.c.push(...col); } }
  function vier(g, a, b, c, d, N, col) { drei(g, a, b, c, N, col); drei(g, a, c, d, N, col); }
  function quader(g, x0, y0, z0, x1, y1, z1, col) {
    vier(g, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col); vier(g, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col);
    vier(g, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], col); vier(g, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col);
    vier(g, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col); vier(g, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col);
  }
  /* konvexes Vieleck (links herum) entlang einer Achse; ach: 'x' Punkte (z, y), 'y' Punkte (x, z), 'z' Punkte (x, y). rund: glatte Mantelnormalen */
  function prisma(g, poly, a0, a1, ach, col, rund = false) {
    const P = (q, a) => (ach === 'x' ? [a, q[1], q[0]] : ach === 'y' ? [q[0], a, q[1]] : [q[0], q[1], a]), n = poly.length, m = poly.reduce((s, q) => [s[0] + q[0] / n, s[1] + q[1] / n], [0, 0]);
    for (const [a, s] of [[a0, -1], [a1, 1]]) for (let i = 1; i < n - 1; i++) drei(g, P(poly[0], a), P(poly[i], a), P(poly[i + 1], a), ach === 'x' ? [s, 0, 0] : ach === 'y' ? [0, s, 0] : [0, 0, s], col);
    for (let i = 0; i < n; i++) {
      const q = poly[i], r = poly[(i + 1) % n]; let N = [r[1] - q[1], q[0] - r[0]]; const l = Math.hypot(...N) || 1; N = N.map(v => v / l);
      if (N[0] * (q[0] - m[0]) + N[1] * (q[1] - m[1]) < 0) N = N.map(v => -v);
      const rn = v => { const d = [v[0] - m[0], v[1] - m[1]], k = Math.hypot(...d) || 1; return P([d[0] / k, d[1] / k], 0); }, Nq = rund ? rn(q) : P(N, 0), Nr = rund ? rn(r) : Nq;
      g.p.push(...P(q, a0), ...P(r, a0), ...P(r, a1), ...P(q, a0), ...P(r, a1), ...P(q, a1)); g.n.push(...Nq, ...Nr, ...Nr, ...Nq, ...Nr, ...Nq); for (let k = 0; k < 6; k++) g.c.push(...col);
    }
  }
  const kreis = (u, v, r, seg = 40, w0 = 0) => Array.from({ length: seg }, (_, i) => { const a = w0 + 2 * Math.PI * i / seg; return [u + r * Math.cos(a), v + r * Math.sin(a)]; });
  const zyl = (g, u, v, r, a0, a1, ach, col, seg = 40) => prisma(g, kreis(u, v, r, seg), a0, a1, ach, col, true);
  /* Quader mit runden Kanten entlang der Achse */
  function block(g, x0, y0, z0, x1, y1, z1, r, ach, col) {
    const [u0, u1, v0, v1, a0, a1] = ach === 'x' ? [z0, z1, y0, y1, x0, x1] : ach === 'y' ? [x0, x1, z0, z1, y0, y1] : [x0, x1, y0, y1, z0, z1], q = [];
    for (const [cu, cv, w] of [[u1 - r, v0 + r, -90], [u1 - r, v1 - r, 0], [u0 + r, v1 - r, 90], [u0 + r, v0 + r, 180]]) for (let i = 0; i <= 5; i++) { const a = (w + 18 * i) * Math.PI / 180; q.push([cu + r * Math.cos(a), cv + r * Math.sin(a)]); }
    prisma(g, q, a0, a1, ach, col);
  }

  /* ---------- Revolver ---------- */
  const REV = { R: 150, B: 74, y: 225 };               // Scheibe: Radius, Breite, Achse über der Werkzeugspitze
  const plaetze = tools => (Math.max(0, ...Object.keys(tools).map(Number)) > 12 ? 16 : 12);
  const winkel = (n, N) => (n - 1) * 2 * Math.PI / N;    // Drehung der Scheibe, damit Platz n unten steht
  /* Lage eines Werkzeugs an der Scheibe: dx = Abstand der Scheibenmitte von der Spitze in Achsrichtung, dazu der Halterblock
     (quer: angetriebenes Werkzeug steht senkrecht, G19) */
  function halter(t, quer = false) {
    const T = DREH.TOOLTYPES[t.typ] || {}, teile = DREH.holderParts(t), g = neu(), oben = REV.y - REV.R + 6;
    if (!teile.length) return { dx: 0, g };
    const alle = teile.flatMap(p => p.poly), z1 = Math.max(...alle.map(p => p.z));
    if (T.antr && quer) { const h = z1; if (h < oben) block(g, -27, h - 8, -27, 27, oben, 27, 8, 'y', DARK); return { dx: 0, g }; }
    if (teile.some(p => p.bar)) {                          // Bohrstange, Bohrer, axialer Antrieb: Block hinter dem Schaft
      const r = Math.max(...teile.filter(p => p.bar).map(p => p.bar.R)), rc = teile.find(p => p.bar).bar.rc, b = Math.max(24, r + 9);
      block(g, z1 - 44, rc - b, -b, z1 + 26, oben, b, 9, 'x', T.antr ? DARK : GREY); zyl(g, 0, rc, r + 5, z1 - 52, z1 - 44, 'x', STEEL, 32);
      return { dx: z1 - 9, g };
    }
    const sch = teile.filter(p => p.shank).flatMap(p => p.poly);
    if (T.stech === 'axial') { const s1 = Math.max(...sch.map(p => p.z)); block(g, s1 - 40, -22, -30, s1 + 24, oben, 12, 8, 'x', GREY); return { dx: s1 - 8, g }; }
    const a = Math.min(...sch.map(p => p.z)), b = Math.max(...sch.map(p => p.z));
    quader(g, a - 7, oben - 26, -32, b + 7, oben + 4, 14, GREY);                       // Klemmblock am Scheibenumfang
    zyl(g, (a + b) / 2, -9, 5, oben - 27, oben - 26, 'y', SCHWARZ, 16);
    return { dx: (a + b) / 2, g };
  }
  function scheibe(N) {
    const g = neu(), b = REV.B / 2, w0 = Math.PI / N;
    prisma(g, kreis(0, 0, REV.R / Math.cos(Math.PI / N), N, w0), -b, b, 'x', [0.47, 0.44, 0.43]);
    zyl(g, 0, 0, REV.R * 0.72, -b - 3, -b, 'x', [0.58, 0.55, 0.53], 64); zyl(g, 0, 0, 34, -b - 12, -b - 3, 'x', DARK, 40); zyl(g, 0, 0, 12, -b - 14, -b - 12, 'x', STEEL, 24);
    for (let i = 0; i < N; i++) {
      const a = 2 * Math.PI * i / N - Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
      zyl(g, REV.R * 0.86 * c, REV.R * 0.86 * s, 6, -b - 1.5, -b, 'x', i ? SCHWARZ : ORANGE, 18);                          // Schraube je Platz, Platz 1 farbig
      zyl(g, REV.R * 0.55 * c, REV.R * 0.55 * s, 3.5, -b - 4.5, -b - 3, 'x', DARK, 12);
    }
    return g;
  }

  /* ---------- Maschine ---------- */
  const NEIGUNG = Math.PI / 4;                                                // Bett gegen die Senkrechte nach hinten
  /* Blech entlang eines Linienzugs (z, y), von x0 bis x1, d dick nach innen */
  function schale(g, L, x0, x1, d, col, innen = col) {
    const n = L.length, no = L.map((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const I = L.map((q, i) => [q[0] - no[i][0] * d, q[1] - no[i][1] * d]), P = (x, q) => [x, q[1], q[0]], N = q => [0, q[1], q[0]];
    for (let i = 0; i < n - 1; i++) {
      for (const [K, c] of [[L, col], [I, innen]]) {
        g.p.push(...P(x0, K[i]), ...P(x1, K[i]), ...P(x1, K[i + 1]), ...P(x0, K[i]), ...P(x1, K[i + 1]), ...P(x0, K[i + 1]));
        g.n.push(...N(no[i]), ...N(no[i]), ...N(no[i + 1]), ...N(no[i]), ...N(no[i + 1]), ...N(no[i + 1])); for (let k = 0; k < 6; k++) g.c.push(...c);
      }
      for (const [x, s] of [[x0, -1], [x1, 1]]) vier(g, P(x, L[i]), P(x, L[i + 1]), P(x, I[i + 1]), P(x, I[i]), [s, 0, 0], col);
    }
    for (const i of [0, n - 1]) vier(g, P(x0, L[i]), P(x1, L[i]), P(x1, I[i]), P(x0, I[i]), [0, no[i][0], -no[i][1]], col);
  }
  /* Teil g um x (rx) und y (ry) gedreht nach t setzen */
  function setzen(ziel, g, rx, ry, t) {
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), d = (a, i) => { const y = a[i + 1] * cx - a[i + 2] * sx, z = a[i + 1] * sx + a[i + 2] * cx; return [a[i] * cy + z * sy, y, -a[i] * sy + z * cy]; };
    for (let i = 0; i < g.p.length; i += 3) { const q = d(g.p, i); ziel.p.push(q[0] + t[0], q[1] + t[1], q[2] + t[2]); ziel.n.push(...d(g.n, i)); }
    for (const v of g.c) ziel.c.push(v);
  }
  const CREME = [0.93, 0.925, 0.9], INNEN = [0.8, 0.8, 0.78], SILBER = [0.7, 0.71, 0.73], TIEF = [0.17, 0.18, 0.205], BLECH = [0.67, 0.67, 0.66], BLECH2 = [0.58, 0.585, 0.58], GEH = [0.56, 0.57, 0.58];

  function bauen(g, home) {
    const k7 = Math.SQRT1_2, RK = g.chuck.body.r1, xK = g.chuck.body.z0, xR = Math.max(home.z, g.z0 + g.L + 60) + 430, h = Math.max(185, RK + 45), S = home.r + REV.y, YS = S + 150;
    const hinten = -k7 * (YS + h + 95) - 20, oben = k7 * S + 275, vorn = Math.max(330, RK + 220), unten = -Math.max(300, k7 * (h + 215) + 12), boden = unten - 330;
    const M = { fest: neu(), bett: neu(), schlitten: neu(), quer: neu(), reit: neu(), kabine: neu(), tuer: neu(), glas: neu(), pult: neu(), park: xR - 235 };
    const s0 = xK - 26, wT = Math.max(360, 0.6 * (xR - xK)), s1 = s0 + wT, X0 = s0 - wT - 50, X1 = Math.max(xR + 40, s1 + 330), f = M.fest;

    // Unterbau, unten schmaler
    prisma(f, [[hinten + 40, boden], [vorn - 150, boden], [vorn - 95, unten - 62], [hinten, unten - 62]], X0 + 60, X1 - 50, 'x', TIEF);
    block(f, X0 + 26, unten - 62, hinten, X1 - 22, unten - 40, vorn - 78, 8, 'x', [0.1, 0.105, 0.12]);
    quader(f, X0 + 40, unten - 40, vorn - 104, X1 - 34, unten + 6, vorn - 92, TIEF); quader(f, X0 + 30, unten - 40, hinten, X0 + 44, unten + 6, vorn - 92, TIEF); quader(f, X1 - 44, unten - 40, hinten, X1 - 30, unten + 6, vorn - 92, TIEF);
    for (const x of [X0 + 130, X1 - 130]) for (const z of [hinten + 90, vorn - 200]) zyl(f, x, z, 26, boden - 22, boden, 'y', DARK, 24);
    // Spindelkasten, vorn und oben der Bettneigung folgend; Wand zum Arbeitsraum
    const kasten = [[hinten + 30, unten - 30], [RK + 34, unten - 30], [RK + 34, RK * 0.45], [RK * 0.35, RK + 34], [hinten + 30, Math.min(oben - 20, RK + 34 - hinten)]];
    prisma(f, kasten, X0 + 50, xK - 34, 'x', GREY); prisma(f, kasten.map(q => [q[0] - 4, q[1] - 4]), xK - 34, xK - 26, 'x', BLECH2);
    zyl(f, 0, 0, RK * 0.98, xK - 30, xK - 16, 'x', CAST, 72); zyl(f, 0, 0, RK * 0.8, xK - 16, xK - 1, 'x', STEEL, 64);
    // Wand rechts und hinten
    prisma(f, [[hinten + 20, unten], [150, unten], [150, -40], [hinten + 20, oben - 20]], xR - 8, xR, 'x', INNEN); quader(f, xK - 30, unten, hinten + 6, xR, oben - 20, hinten + 16, BLECH2);
    // Späneschräge vorn mit Rippen, Förderer in der Rinne
    const z0 = 34, z1 = vorn - 104, y0 = unten - 18, y1 = unten + 46;
    prisma(f, [[z0, y0 - 6], [z1, y0 - 6], [z1, y1], [z0, y0]], xK - 26, xR - 8, 'x', BLECH2);
    for (let x = xK + 20; x < xR - 40; x += 46) prisma(f, [[z0 + 6, y0 - 4], [z1 - 9, y0 - 4], [z1 - 9, y1 + 3], [z0 + 6, y0 + 6]], x, x + 20, 'x', BLECH);
    quader(f, xK - 26, y0 - 6, z1 - 8, xR - 8, y1 + 8, z1 + 12, TIEF);
    for (let x = xK - 20; x < xR - 30; x += 34) { quader(f, x, y0 - 14, -120, x + 30, y0 - 8, z0, DARK); quader(f, x, y0 - 8, -120, x + 4, y0 + 2, z0, GREY); }
    // Späneförderer: steigt rechts aus dem Unterbau
    const fx = X1 - 60; prisma(f, [[fx, boden + 24], [fx + 130, boden + 24], [fx + 470, 150], [fx + 470, 300], [fx + 400, 300], [fx, unten - 70]], hinten + 120, hinten + 340, 'z', TIEF);
    block(f, fx + 370, 130, hinten + 105, fx + 520, 310, hinten + 355, 16, 'z', DARK); quader(f, fx + 440, 70, hinten + 140, fx + 505, 130, hinten + 320, TIEF);
    block(f, fx + 420, boden - 22, hinten + 170, fx + 470, 150, hinten + 290, 8, 'y', DARK);

    // Bett: Gusskörper, links glatte Abdeckbleche (gestaffelt), rechts Lamellen, unten Führungen des Reitstocks
    const b = M.bett; quader(b, xK - 24, -212, -h - 92, xR - 10, YS, -h - 10, GREY);
    const xm = xK + (xR - xK) * 0.52;
    for (let i = 0, x = xK - 22, w = (xm - xK) / 3; i < 3; i++, x += w) { quader(b, x, 20, -h - 10, x + w + 2, YS - 6, -h - 1 - i * 3, i % 2 ? [0.63, 0.63, 0.62] : BLECH); for (let y = 50; y < YS - 30; y += 90) zyl(b, x + w - 9, y, 3.5, -h - 6, -h - i * 3, 'z', DARK, 12); }
    for (let x = xm, i = 0; x < xR - 14; x += 24, i++) quader(b, x, 20, -h - 10, x + 21, YS - 6, -h - 4 - (i % 2) * 4, i % 2 ? [0.34, 0.35, 0.36] : [0.44, 0.45, 0.46]);
    quader(b, xK - 22, -30, -h - 10, xR - 12, 20, -h + 2, BLECH2); quader(b, xK - 22, -206, -h - 10, xR - 12, -30, -h - 6, DARK);
    for (const y of [-190, -76]) quader(b, xK + 40, y, -h - 8, xR - 16, y + 24, -h + 8, RAIL);

    // Längsschlitten mit Führungen und Lamellen der X-Achse
    const s = M.schlitten; block(s, -44, 34, -h + 3, 240, YS - 10, -h + 22, 10, 'y', GEH);
    for (const x of [-20, 194]) { quader(s, x, 44, -h + 22, x + 24, YS - 24, -h + 34, RAIL); for (let y = 66; y < YS - 40; y += 58) zyl(s, x + 12, y, 4, -h + 34, -h + 34.8, 'z', [0.72, 0.42, 0.2], 14); }
    for (let y = 44, i = 0; y < YS - 40; y += 22, i++) quader(s, 8, y, -h + 22, 190, y + 19, -h + 25 + (i % 2) * 3, i % 2 ? [0.4, 0.41, 0.42] : [0.5, 0.51, 0.52]);
    // Querschlitten (0, 0 = Mitte der Revolverscheibe): Platte und kantiges Revolvergehäuse aus Blech
    const q = M.quer, t = REV.B / 2;
    block(q, -26, -106, -h + 36, 226, 124, -h + 56, 8, 'z', GEH);
    prisma(q, [[-h + 50, -92], [40, -92], [88, -44], [88, 70], [56, 104], [-h + 50, 104]], t + 8, t + 196, 'x', GEH);
    prisma(q, [[-h + 46, -86], [36, -86], [82, -42], [82, 66], [52, 98], [-h + 46, 98]], t + 196, t + 200, 'x', GREY);
    for (const x of [t + 20, t + 102, t + 184]) for (const y of [-34, 12, 58]) zyl(q, x, y, 3.6, 88, 89.4, 'z', DARK, 12);
    quader(q, t + 100, -44, 88, t + 101.5, 70, 88.6, GREY); for (const x of [t + 20, t + 102, t + 184]) for (const z of [-90, -40, 10, 46]) zyl(q, x, z, 3.6, 104, 105.4, 'y', DARK, 12);
    zyl(q, 0, 0, 92, t + 0.5, t + 9, 'x', DARK, 56); block(q, t + 40, 104, -96, t + 160, 150, 14, 12, 'y', DARK);                 // Antrieb der Werkzeuge

    // Reitstock (0 = Ende der Pinole): Kragarm von den Führungen zur Drehachse
    const r = M.reit; prisma(r, [[-h + 10, -196], [-h + 60, -196], [30, -48], [48, -18], [48, 22], [26, 46], [-26, 46], [-h + 10, -46]], 0, 150, 'x', TIEF);
    quader(r, -22, -204, -h + 8, 178, -40, -h + 30, DARK); zyl(r, 0, 0, 38, -16, 0, 'x', STEEL, 48); zyl(r, 0, 0, 30, -22, -16, 'x', CAST, 48); zyl(r, 0, 0, 40, 150, 210, 'x', GREY, 40);
    for (const [y, z] of [[-6, 46], [20, 28]]) zyl(r, 0, y - 6, 3, -1.2, 0, 'x', SCHWARZ, 12);

    /* Verkleidung: Umriss (z, y) vom Dach über die runde Vorderkante nach unten; a = Abstand nach außen */
    const zO = vorn - 46, yO = oben + 34, R1 = 120, R2 = 74, neig = Math.atan2(vorn - zO, yO - unten);
    const bogen = (cz, cy, r, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const w = a0 + (a1 - a0) * i / n; return [cz + r * Math.cos(w), cy + r * Math.sin(w)]; });
    const oBogen = a => bogen(zO - R1, yO - R1, R1 + a, Math.PI / 2, neig), uBogen = a => bogen(vorn - R2, unten + R2, R2 + a, neig, -Math.PI / 2);
    const umriss = (a, zh = hinten - 14) => [[zh, yO + a], ...oBogen(a), ...uBogen(a), [vorn - 150, unten - a]];
    const c = M.kabine, w = M.glas, d = M.tuer, zD = zO - R1 - 130;                                                                // zD: bis hier reicht die Tür ins Dach
    const seite = [...umriss(0).slice(0, -1), [hinten - 14, unten]];
    schale(c, umriss(0), X0, s0, 10, CREME, INNEN); schale(c, umriss(0), s1, X1, 10, CREME, INNEN); schale(c, [[hinten - 14, yO], [zD + 14, yO]], s0, s1, 10, CREME, INNEN);
    for (const [a, e] of [[X0, X0 + 8], [X1 - 8, X1]]) prisma(c, seite.map(v => [v[0] - 1, v[1] - (v[1] > 0 ? 1 : -1)]), a, e, 'x', CREME);
    quader(c, X0, unten, hinten - 14, X1, yO, hinten - 4, INNEN);
    schale(c, umriss(13, zD - 70), s0 - 168, s0 + 4, 12, SILBER); schale(c, umriss(15, zD - 70), s0 - 62, s0 - 55, 3, ORANGE);                         // silberner Streifen, unter ihn fährt die Tür
    schale(c, umriss(2), s1 - 2, s1 + 12, 14, SCHWARZ); quader(c, s0 + 30, oben - 12, zD - 70, s0 + 230, oben + 2, zD - 40, [1.25, 1.22, 1.1]);              // Türanschlag, Leuchte innen
    { const x = s1 + 150, z = hinten + 190; zyl(c, x, z, 34, yO - 2, yO + 74, 'y', CREME, 40); zyl(c, x, z, 46, yO + 74, yO + 118, 'y', CREME, 40);                 // Absaugung
      const lx = s1 + 46, lz = zO - 210; zyl(c, lx, lz, 14, yO - 2, yO + 16, 'y', ANTH, 28); zyl(c, lx, lz, 12, yO + 16, yO + 88, 'y', [0.82, 0.88, 0.86], 28); zyl(c, lx, lz, 12.6, yO + 60, yO + 86, 'y', [0.2, 0.75, 0.4], 28); zyl(c, lx, lz, 13.5, yO + 88, yO + 95, 'y', ANTH, 28); }
    // Schiebetür: schwarzer Rahmen mit Fenster, läuft innen an der Verkleidung
    const T = umriss(-13, zD), n1 = oBogen(0).length, U = oBogen(-13)[n1 - 1], V = uBogen(-13)[0], lin = y => [U[0] + (V[0] - U[0]) * (U[1] - y) / (U[1] - V[1]), y], yA = U[1] - 14, yB = V[1] + 60, t0 = s0 - 8, t1 = s1 - 4, ra = 58;
    schale(d, T, t0, t0 + ra, 9, SCHWARZ); schale(d, T, t1 - ra - 14, t1, 9, SCHWARZ);
    schale(d, [...T.slice(0, 1 + n1), lin(yA)], t0 + ra, t1 - ra - 14, 9, SCHWARZ); schale(d, [lin(yB), ...T.slice(1 + n1)], t0 + ra, t1 - ra - 14, 9, SCHWARZ);
    schale(w, [lin(yA), lin(yB)], t0 + ra, t1 - ra - 14, 5, [0.3, 0.38, 0.42]);
    { const y2 = yA - 6, y3 = yB + 70, x = t1 - 40, p = lin(y2), e = lin(y3), H = neu(); block(H, -9, 0, 0, 9, Math.hypot(y2 - y3, p[0] - e[0]), 18, 8, 'y', CREME); setzen(d, H, -neig, 0, [x, y3, e[0] + 34]);     // Griff
      for (const y of [y2 - 16, y3 + 16]) { const v = lin(y); quader(d, x - 8, y - 9, v[0] - 2, x + 8, y + 9, v[0] + 44, CREME); } }
    M.tuerweg = -(wT - 34);

    // Bedienpult: Arm aus der rechten Verkleidung, Tastatur schräg, Bildschirm darüber
    const u = M.pult, px = Math.max(s1 + 300, X1 - 70), pz = vorn + 150, py = 60, B = 150;
    for (const v of [[[s1 + 120, unten + 118, vorn - 30], [s1 + 120, unten + 118, vorn + 88]], [[s1 + 120, unten + 118, vorn + 88], [px - B - 26, unten + 210, pz - 10]], [[px - B - 26, unten + 210, pz - 10], [px - B - 26, py + 88, pz - 10]]]) rohr(u, ...v, 24, CREME);
    const F = neu(); block(F, -B - 26, -20, -125, B + 26, 20, 125, 12, 'y', SILBER); block(F, -B - 14, 18, -112, B + 14, 22, 112, 8, 'y', [0.2, 0.21, 0.23]);
    quader(F, -B + 10, 22, -98, B - 30, 25, -14, CREME); for (let i = 0; i < 13; i++) for (let j = 0; j < 4; j++) quader(F, -B + 15 + i * 19, 25, -94 + j * 20, -B + 31 + i * 19, 28, -78 + j * 20, [0.8, 0.79, 0.75]);
    zyl(F, -B + 24, 26, 15, 22, 26, 'y', [0.9, 0.75, 0.15], 28); zyl(F, -B + 24, 26, 12, 26, 40, 'y', [0.82, 0.1, 0.1], 28); zyl(F, -B + 30, 74, 18, 22, 38, 'y', SCHWARZ, 32); zyl(F, -B + 80, 40, 9, 22, 34, 'y', SCHWARZ, 24);
    quader(F, -30, 22, 14, 40, 24, 66, [0.35, 0.5, 0.62]); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) quader(F, 58 + i * 23, 22, 8 + j * 23, 76 + i * 23, 26, 25 + j * 23, j === 3 && i < 2 ? [0.25, 0.6, 0.35] : [0.78, 0.79, 0.8]);
    setzen(u, F, 0.5, -0.16, [px, py + 86, pz + 60]);
    const Bs = neu(); block(Bs, -B - 34, 0, -26, B + 34, 306, 16, 22, 'z', SILBER); block(Bs, -B - 18, 16, 16, B + 18, 290, 18, 14, 'z', SCHWARZ); quader(Bs, -B + 8, 46, 18, B - 8, 268, 18.8, [0.72, 0.76, 0.88]);
    quader(Bs, -B + 8, 252, 18.8, B - 8, 268, 19.2, [0.3, 0.38, 0.5]); quader(Bs, B - 42, 60, 18.8, B - 8, 252, 19.2, [0.83, 0.85, 0.9]); quader(Bs, -B + 18, 196, 18.8, -B + 118, 240, 19.2, [0.93, 0.95, 0.98]); quader(Bs, -B + 18, 72, 18.8, B - 56, 182, 19.2, [0.96, 0.97, 0.99]);
    for (let i = 0; i < 6; i++) quader(Bs, -B + 26, 168 - i * 16, 19.2, -B + 76 + (i * 53) % 90, 173 - i * 16, 19.5, i === 2 ? ORANGE : [0.35, 0.42, 0.55]);
    for (let i = 0; i < 9; i++) quader(Bs, -B - 2 + i * 34, 24, 18, -B + 24 + i * 34, 38, 20, [0.25, 0.26, 0.28]);
    setzen(u, Bs, -0.14, -0.16, [px + 4, py + 158, pz - 16]); rohr(u, [px - B - 20, py + 146, pz - 24], [px + B + 26, py + 146, pz + 26], 20, SILBER);

    const rechts = fx + 520, links = X0; return Object.assign(M, { mitte: [(links + rechts) / 2, (boden + yO) / 2 + 20, 0], breite: rechts - links, hoehe: yO + 130 - boden });
  }
  /* Rohr von A nach B mit runden Enden */
  function rohr(g, A, B, r, col, seg = 20) {
    const d = B.map((v, i) => v - A[i]), l = Math.hypot(...d) || 1, e = d.map(v => v / l), h = Math.abs(e[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let u = X(e, h); const lu = Math.hypot(...u); u = u.map(v => v / lu); const w = X(e, u), ri = [];
    for (let i = -4; i <= 0; i++) ri.push([A, i * Math.PI / 8]); for (let i = 0; i <= 4; i++) ri.push([B, i * Math.PI / 8]);
    const P = ([M, a], i) => { const f = 2 * Math.PI * i / seg, n = [0, 1, 2].map(k => (u[k] * Math.cos(f) + w[k] * Math.sin(f)) * Math.cos(a) + e[k] * Math.sin(a)); return [M.map((v, k) => v + n[k] * r), n]; };
    for (let j = 0; j < ri.length - 1; j++) for (let i = 0; i < seg; i++) for (const [a, b] of [[j, i], [j, i + 1], [j + 1, i + 1], [j, i], [j + 1, i + 1], [j + 1, i]]) { const [p, n] = P(ri[a], b); g.p.push(...p); g.n.push(...n); g.c.push(...col); }
  }
  return { bauen, scheibe, halter, plaetze, winkel, REV, NEIGUNG };
})();
if (typeof module !== 'undefined') module.exports = DMASCH;
