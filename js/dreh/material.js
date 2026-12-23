/* ===== CNC-Lab Drehen: Werkstoffmodell =====
   Halbschnitt des Werkstücks als Raster in der (z, r)-Ebene (Maschinenkoordinaten, z = 0 an der Spannfläche der Backen).
   Werkzeugbewegungen entfernen Werkstoff: der überstrichene Bereich eines konvexen Werkzeugs ist die konvexe Hülle
   aus Anfangs- und Endlage. Für 3D wird der Rand des Werkstoffs gesucht und um die Drehachse rotiert. */
if (typeof DFR === 'undefined' && typeof module !== 'undefined') globalThis.DFR = require('./fraesmodell.js');
const DMAT = (() => {
  'use strict';
  const hull = pts => DREH.convex(pts);

  // Spannfutter (Maße für Darstellung und Kollision)
  function chuckOf(stock) {
    const Rs = stock.D / 2, jawL = Math.max(28, Math.min(45, stock.E + 8)), jawH = Math.max(12, Math.min(22, Rs * 0.45));
    const bodyR = Math.max(Rs + jawH + 18, 70), bodyL = 55;
    return { Rs, jawL, jawH, bodyR, bodyL, jaw: { z0: -jawL, z1: 0, r0: Rs, r1: Rs + jawH }, body: { z0: -jawL - bodyL, z1: -jawL, r0: 0, r1: bodyR } };
  }

  // grob: Faktor für ein gröberes Raster (kleine Vorschau)
  function create(stock, grob = 1) {
    const R = stock.D / 2, L = stock.L, E = stock.E;
    const h = Math.max(0.04, L / 3600, R / 900) * grob;
    const z0 = -E;
    const nz = Math.ceil(L / h), nr = Math.ceil(R / h);
    const cells = new Uint8Array(nz * nr).fill(1);
    const ri = Math.max(0, (stock.di || 0) / 2);
    if (ri > 0) for (let j = 0; j < nr; j++) if ((j + 0.5) * h < ri) cells.fill(0, j * nz, (j + 1) * nz);
    const g = { h, z0, nz, nr, R, L, E, ri, cells, ver: 0, dirty: { j0: 0, j1: nr - 1, i0: 0, i1: nz - 1 }, chuck: chuckOf(stock) };
    // 3D in Abschnitten: Vergröberung f, je Abschnitt CW grobe Spalten; cd = Abschnitte, die neu zu rechnen sind
    g.f = nz * nr > 1.6e6 ? 3 : 2; g.CW = 48;
    g.nc = Math.ceil(spalten(g, g.f) / g.CW);
    g.cd = new Uint8Array(g.nc).fill(1);
    return g;
  }

  // konvexes Polygon (Maschinenkoordinaten) ausschneiden; gibt die Zahl entfernter Zellen zurück
  function removePoly(g, poly) {
    let rmin = Infinity, rmax = -Infinity, zmin = Infinity, zmax = -Infinity;
    for (const p of poly) { if (p.r < rmin) rmin = p.r; if (p.r > rmax) rmax = p.r; if (p.z < zmin) zmin = p.z; if (p.z > zmax) zmax = p.z; }
    if (rmax < 0 || rmin > g.R || zmax < g.z0 || zmin > g.z0 + g.L) return 0;
    const h = g.h;
    const j0 = Math.max(0, Math.floor(rmin / h - 0.5)), j1 = Math.min(g.nr - 1, Math.ceil(rmax / h - 0.5));
    let n = 0, di0 = Infinity, di1 = -Infinity;
    const m = poly.length;
    for (let j = j0; j <= j1; j++) {
      const rc = (j + 0.5) * h;
      let a = Infinity, b = -Infinity;
      for (let k = 0; k < m; k++) {
        const p = poly[k], q = poly[(k + 1) % m];
        if ((p.r - rc) * (q.r - rc) <= 0) {
          if (Math.abs(q.r - p.r) < 1e-12) { a = Math.min(a, p.z, q.z); b = Math.max(b, p.z, q.z); }
          else { const z = p.z + (rc - p.r) * (q.z - p.z) / (q.r - p.r); if (z < a) a = z; if (z > b) b = z; }
        }
      }
      if (a > b) continue;
      const i0 = Math.max(0, Math.ceil((a - g.z0) / h - 0.5)), i1 = Math.min(g.nz - 1, Math.floor((b - g.z0) / h - 0.5));
      if (i1 < i0) continue;
      const row = j * g.nz, c = g.cells;
      for (let i = i0; i <= i1; i++) if (c[row + i]) { c[row + i] = 0; n++; }
      if (i0 < di0) di0 = i0; if (i1 > di1) di1 = i1;
    }
    if (n) {
      g.ver++;
      markChunks(g, di0, di1);
      const d = g.dirty;
      if (!d) g.dirty = { j0, j1, i0: di0, i1: di1 };
      else { d.j0 = Math.min(d.j0, j0); d.j1 = Math.max(d.j1, j1); d.i0 = Math.min(d.i0, di0); d.i1 = Math.max(d.i1, di1); }
    }
    return n;
  }
  // feine Spalten i0..i1 geändert → betroffene 3D-Abschnitte markieren
  function markChunks(g, i0, i1) {
    const a = Math.floor(i0 / g.f), b = Math.floor(i1 / g.f) + 2;   // gepolsterte grobe Spalten (+1) und Nachbarzelle
    const c0 = Math.max(0, Math.floor((a - 1) / g.CW)), c1 = Math.min(g.nc - 1, Math.floor(b / g.CW));
    for (let c = c0; c <= c1; c++) g.cd[c] = 1;
  }
  const at = (shape, p) => shape.map(q => ({ z: q.z + p.z, r: q.r + p.r }));
  // Bewegung des Werkzeugs (Form relativ zu P) von a nach b
  function sweep(g, shape, a, b) { return removePoly(g, hull(at(shape, a).concat(at(shape, b)))); }
  // Gewinde: Werkzeug nur in den Lagen, in denen es die Schnittebene passiert (Abstand = Steigung)
  function sweepThread(g, shape, a, b, pitch, phase) {
    const L = Math.abs(b.z - a.z);
    if (L < 1e-9) return 0;
    const sg = b.z < a.z ? -1 : 1;
    let n = 0;
    const k0 = Math.ceil((sg * (a.z - phase)) / pitch - 1e-9);
    for (let k = k0; ; k++) {
      const z = phase + sg * k * pitch;
      const t = (z - a.z) / (b.z - a.z);
      if (t > 1 + 1e-9) break;
      if (t < -1e-9) continue;
      n += removePoly(g, at(shape, { z, r: a.r + (b.r - a.r) * t }));
    }
    return n;
  }
  // Prüft, ob sich zwei konvexe Polygone schneiden (Trennachsen)
  const rechteck = R => [{ z: R.z0, r: R.r0 }, { z: R.z1, r: R.r0 }, { z: R.z1, r: R.r1 }, { z: R.z0, r: R.r1 }];
  function schneiden(poly, rp) {
    const axes = [];
    for (const v of [poly, rp]) for (let k = 0; k < v.length; k++) { const p = v[k], q = v[(k + 1) % v.length]; if (Math.hypot(q.z - p.z, q.r - p.r) > 1e-9) axes.push({ z: -(q.r - p.r), r: q.z - p.z }); }
    for (const ax of axes) {
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const p of poly) { const v = p.z * ax.z + p.r * ax.r; if (v < a0) a0 = v; if (v > a1) a1 = v; }
      for (const p of rp) { const v = p.z * ax.z + p.r * ax.r; if (v < b0) b0 = v; if (v > b1) b1 = v; }
      if (a1 <= b0 + 1e-9 || b1 <= a0 + 1e-9) return false;
    }
    return true;
  }
  function chuckHit(g, shape, a, b) {
    const poly = hull(at(shape, a).concat(at(shape, b)));
    const c = g.chuck;
    return schneiden(poly, rechteck(c.jaw)) || schneiden(poly, rechteck(c.body));
  }

  /* ---------- Reitstockpinole (M11): Zentrierspitze 60° an der Stirnfläche ---------- */
  function pinole(g) {
    let i = g.nz - 1; const j = Math.min(g.nr - 1, Math.round(1.5 / g.h));
    while (i > 0 && !g.cells[j * g.nz + i]) i--;
    const z = g.z0 + (i + 1) * g.h, t = 3, R = Math.max(5, Math.min(11, g.R * 0.45)), l = R / Math.tan(Math.PI / 6);
    return { z, teile: [[{ z: z - t, r: 0 }, { z: z - t + l, r: R }, { z: z + 28, r: R }, { z: z + 28, r: 0 }], [{ z: z + 28, r: 0 }, { z: z + 28, r: R + 9 }, { z: z + 118, r: R + 9 }, { z: z + 118, r: 0 }]] };
  }

  /* ---------- Umspannen (G30): Werkstück wenden ----------
     z neu = k − z alt. Abgestochene Reste bleiben zurück: es wandert nur das Stück mit dem größten z in die neue Einspannung. */
  function umspannen(g, k) {
    const { nz, nr } = g, teil = new Uint8Array(nz * nr), q = [];
    for (let i = nz - 1; i >= 0 && !q.length; i--) for (let j = 0; j < nr; j++) if (g.cells[j * nz + i]) { q.push(j * nz + i); teil[j * nz + i] = 1; break; }
    while (q.length) {
      const o = q.pop(), i = o % nz, j = (o - i) / nz;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (a >= 0 && b >= 0 && a < nz && b < nr) { const p = b * nz + a; if (g.cells[p] && !teil[p]) { teil[p] = 1; q.push(p); } }
    }
    const cells = new Uint8Array(nz * nr); let links = nz, rmax = 0;
    for (let j = 0; j < nr; j++) for (let i = 0; i < nz; i++) if (teil[j * nz + i]) { cells[j * nz + nz - 1 - i] = 1; if (nz - 1 - i < links) links = nz - 1 - i; }
    const z0 = k - (g.z0 + nz * g.h), n = { ...g, z0, cells, E: -z0, ver: g.ver + 1, dirty: { j0: 0, j1: nr - 1, i0: 0, i1: nz - 1 }, cd: new Uint8Array(g.nc).fill(1), fr: null, raum: null, pin: null };
    // gespannt wird am größten Durchmesser unter den Backen
    const spann = Math.max(0, -(z0 + links * g.h)), i1 = Math.min(nz - 1, Math.floor(-z0 / g.h) - 1);
    for (let j = nr - 1; j >= 0 && !rmax; j--) for (let i = Math.max(0, links); i <= i1; i++) if (cells[j * nz + i]) { rmax = (j + 1) * g.h; break; }
    n.chuck = chuckOf({ D: 2 * (rmax || g.R), E: spann }); n.spann = spann;
    DFR.wenden(g, n);
    return n;
  }

  /* ---------- Eine Bewegung ausführen (Simulation, Vorschau und Tests) ----------
     tl Werkzeug, sh sein Umriss (DREH.toolShape), Anteil f0 … f1. Liefert { g, weg (mm² bzw. mm³), meldung, futter } */
  const punkt = (m, f) => ({ z: m.a.z + (m.b.z - m.a.z) * f, r: m.a.r + (m.b.r - m.a.r) * f });
  function bewegen(g, m, tl, sh, f0, f1) {
    if (!m.pin !== !g.pin) g.pin = m.pin ? pinole(g) : null;
    if (m.um) return { g: f1 >= 1 ? umspannen(g, m.um.k) : g, weg: 0 };
    if (!sh || m.kind === 'G4') return { g, weg: 0 };
    if (m.fr) {
      const an = DREH.antrieb(tl), t = m.fr, p = t.p.map((v, i) => Math.min(v + (t.q[i] - v) * f0, v + (t.q[i] - v) * f1)), r = Math.max(Math.hypot(t.p[0], t.p[1]), Math.hypot(t.q[0], t.q[1]));
      const c = g.chuck, futter = t.e === 17 ? p[2] < 0 && r + an.R > c.Rs : p[2] - an.R < 0 && p[0] < c.jaw.r1;
      const poly = hull(at(t.e === 17 ? sh : sh.map(q => ({ z: q.r, r: q.z })), punkt(m, f0)).concat(at(t.e === 17 ? sh : sh.map(q => ({ z: q.r, r: q.z })), punkt(m, f1))));
      return { g, weg: DFR.fraesen(g, an, t, f0, f1), futter, pinole: g.pin && Math.min(Math.abs(t.p[1]), Math.abs(t.q[1])) < 12 && !t.R && g.pin.teile.some(x => schneiden(poly, x)) };
    }
    const a = punkt(m, f0), b = punkt(m, f1), weg = (m.pitch ? sweepThread(g, sh, a, b, m.pitch, 0) : sweep(g, sh, a, b)) * g.h * g.h;
    return { g, weg, futter: chuckHit(g, sh, a, b), pinole: g.pin && g.pin.teile.some(x => schneiden(hull(at(sh, a).concat(at(sh, b))), x)) };
  }

  /* ---------- Rand des Werkstoffs (Marching Squares) ----------
     Randzüge im Bereich der gepolsterten groben Spalten I0 … I1 (f: Vergröberung), Werkstoff links der Laufrichtung.
     Züge, die den Bereich verlassen, sind offen (open = true). Benachbarte Bereiche rechnen an ihrer Grenze mit denselben
     Werten – die Züge schließen lückenlos an. */
  const spalten = (g, f) => Math.ceil(g.nz / f) + 1;               // letzte gepolsterte Spalte
  function randZuege(g, f, I0, I1) {
    if (I0 >= I1) return [];
    const nzc = Math.ceil(g.nz / f), nrc = Math.ceil(g.nr / f), H = g.h * f, cells = g.cells, T = 0.5;
    const cw = I1 - I0 + 1, Hh = nrc + 2, v = new Float32Array(cw * Hh);       // Mittelwerte, Zeile 0 = unterhalb der Achse
    for (let J = 1; J <= nrc; J++) for (let Ip = Math.max(1, I0); Ip <= Math.min(nzc, I1); Ip++) {
      let sum = 0, k = 0;
      for (let j = (J - 1) * f; j < Math.min(g.nr, J * f); j++) for (let i = (Ip - 1) * f; i < Math.min(g.nz, Ip * f); i++) { sum += cells[j * g.nz + i]; k++; }
      v[J * cw + Ip - I0] = k ? sum / k : 0;
    }
    const val = (I, J) => v[J * cw + I - I0], zOf = I => g.z0 + (I - 0.5) * H, rOf = J => (J - 0.5) * H;
    // Kanten einer Zelle: B unten, R rechts, T oben, L links – Kennung und Schnittpunkt der Randlinie
    const KANTE = { B: [0, 0, 1, 0, 'h'], R: [1, 0, 1, 1, 'v'], T: [0, 1, 1, 1, 'h'], L: [0, 0, 0, 1, 'v'] };
    const kante = (n, I, J) => { const [a, b, , , t] = KANTE[n]; return t + (I + a) + ',' + (J + b); };
    const schnitt = (n, I, J) => {
      const [a, b, c, d] = KANTE[n], p = val(I + a, J + b), q = val(I + c, J + d), t = Math.abs(q - p) < 1e-9 ? 0.5 : (T - p) / (q - p);
      return { z: zOf(I + a) + (c - a) * H * t, r: Math.max(0, rOf(J + b) + (d - b) * H * t) };
    };
    // Verlauf je Zellmuster (Bit 1 unten links, 2 unten rechts, 4 oben rechts, 8 oben links); 5 und 10 nach dem Mittelwert
    const WEG = { 1: ['LB'], 2: ['BR'], 3: ['LR'], 4: ['RT'], 6: ['BT'], 7: ['LT'], 8: ['TL'], 9: ['TB'], 11: ['TR'], 12: ['RL'], 13: ['RB'], 14: ['BL'] };
    const segs = new Map(), ends = new Set();                      // Anfangskante → [Endkante, Punkt, Punkt]
    for (let J = 0; J < Hh - 1; J++) for (let I = I0; I < I1; I++) {
      const a = val(I, J), b = val(I + 1, J), c = val(I + 1, J + 1), d = val(I, J + 1);
      const m = (a >= T ? 1 : 0) | (b >= T ? 2 : 0) | (c >= T ? 4 : 0) | (d >= T ? 8 : 0);
      if (m === 0 || m === 15) continue;
      const mitte = (a + b + c + d) / 4 >= T, wege = m === 5 ? (mitte ? ['LT', 'RB'] : ['LB', 'RT']) : m === 10 ? (mitte ? ['BL', 'TR'] : ['BR', 'TL']) : WEG[m];
      for (const [von, nach] of wege) { const e = kante(nach, I, J); segs.set(kante(von, I, J), [e, schnitt(von, I, J), schnitt(nach, I, J)]); ends.add(e); }
    }
    const out = [], seen = new Set();
    const folge = k => {
      const pts = []; let last = null;
      for (let s = segs.get(k); s && !seen.has(k); s = segs.get(k)) { seen.add(k); pts.push(s[1]); last = s[2]; k = s[0]; }
      return { pts, last };
    };
    for (const k of segs.keys()) if (!ends.has(k) && !seen.has(k)) {          // offene Züge (über die Bereichsgrenze)
      const { pts, last } = folge(k); if (last) pts.push(last);
      if (pts.length > 1) out.push(Object.assign(vereinfachen(smoothPts(pts, false), H * 0.25, false), { open: true }));
    }
    for (const k of segs.keys()) if (!seen.has(k)) { const { pts } = folge(k); if (pts.length > 2) out.push(vereinfachen(smoothPts(pts, true), H * 0.25, true)); }
    return out;
  }
  const loops = (g, f = 2) => randZuege(g, f, 0, spalten(g, f));                                                         // ganzes Werkstück
  const chunkLines = (g, c) => randZuege(g, g.f, c * g.CW, Math.min(spalten(g, g.f), (c + 1) * g.CW));                    // Abschnitt c der laufenden 3D-Anzeige
  // Treppen des Rasters glätten: zweimal mitteln, Ecken (Knick über 30°) bleiben scharf
  function smoothPts(pts, closed) {
    const n = pts.length; if (n < 3) return pts;
    let a = pts;
    for (let pass = 0; pass < 2; pass++) {
      const b = a.slice();
      for (let i = 0; i < n; i++) {
        if (!closed && (i === 0 || i === n - 1)) continue;
        const p = a[(i - 1 + n) % n], q = a[i], r = a[(i + 1) % n];
        const ux = q.z - p.z, ur = q.r - p.r, vx = r.z - q.z, vr = r.r - q.r, lu = Math.hypot(ux, ur), lv = Math.hypot(vx, vr);
        if (lu < 1e-12 || lv < 1e-12) continue;
        if ((ux * vx + ur * vr) / (lu * lv) < 0.866) continue;            // Ecke
        b[i] = { z: (p.z + 2 * q.z + r.z) / 4, r: Math.max(0, (p.r + 2 * q.r + r.r) / 4) };
      }
      a = b;
    }
    return a;
  }
  // Punktzug vereinfachen (Douglas-Peucker)
  function vereinfachen(pts, tol, closed) {
    const n = pts.length; if (n < (closed ? 8 : 3)) return pts;
    const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
    const rec = (a, b) => {
      const A = pts[a], B = pts[b], dz = B.z - A.z, dr = B.r - A.r, L = Math.hypot(dz, dr) || 1e-12;
      let md = -1, mi = -1;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i].z - A.z) * dr - (pts[i].r - A.r) * dz) / L; if (d > md) { md = d; mi = i; } }
      if (md > tol) { keep[mi] = 1; rec(a, mi); rec(mi, b); }
    };
    if (closed) { const h = n >> 1; keep[h] = 1; rec(0, h); rec(h, n - 1); } else rec(0, n - 1);
    return pts.filter((_, i) => keep[i]);
  }
  // Schnittfläche eines Abschnitts (Rechtecke z0, r0, z1, r1)
  function chunkSection(g, c) {
    const f = g.f, H = g.h * f, nzc = Math.ceil(g.nz / f), nrc = Math.ceil(g.nr / f), cells = g.cells, out = [];
    const a0 = Math.max(0, c * g.CW - 1), a1 = Math.min(nzc, (c + 1) * g.CW - 1);   // grobe Datenspalten dieses Abschnitts
    for (let J = 0; J < nrc; J++) {
      const row = Math.min(g.nr - 1, J * f + (f >> 1)) * g.nz;
      let I = a0;
      const on = I => cells[row + Math.min(g.nz - 1, I * f + (f >> 1))];
      while (I < a1) {
        while (I < a1 && !on(I)) I++;
        if (I >= a1) break;
        const s0 = I; while (I < a1 && on(I)) I++;
        out.push([g.z0 + (s0 + 0.5) * H, J * H, g.z0 + (I + 0.5) * H, (J + 1) * H]);
      }
    }
    return out;
  }

  /* ---------- Rotationskörper ---------- */
  // th0..th1: Winkelbereich (Bogenmaß)
  function revolve(lps, opt = {}) {
    const N = opt.seg || 72, th0 = opt.th0 ?? 0, th1 = opt.th1 ?? 2 * Math.PI;
    const full = Math.abs(th1 - th0 - 2 * Math.PI) < 1e-6;
    const steps = full ? N : Math.max(4, Math.round(N * (th1 - th0) / (2 * Math.PI)));
    const cs = [], sn = [];
    for (let k = 0; k <= steps; k++) { const t = th0 + (th1 - th0) * k / steps; cs.push(Math.cos(t)); sn.push(Math.sin(t)); }
    let nTri = 0;
    for (const L of lps) nTri += L.length * steps * 2;
    const pos = new Float32Array(nTri * 9), nor = new Float32Array(nTri * 9);
    let o = 0;
    const V = (z, r, k, nz, nr) => { pos[o] = z; pos[o + 1] = r * cs[k]; pos[o + 2] = r * sn[k]; nor[o] = nz; nor[o + 1] = nr * cs[k]; nor[o + 2] = nr * sn[k]; o += 3; };
    const COS = Math.cos(35 * Math.PI / 180);
    for (const L of lps) {
      const m = L.length, n = L.open ? m - 1 : m;
      // Flächennormalen der Abschnitte (nach außen = rechts der Laufrichtung)
      const N = [];
      for (let i = 0; i < n; i++) { const p = L[i], q = L[(i + 1) % m], dz = q.z - p.z, dr = q.r - p.r, l = Math.hypot(dz, dr) || 1; N.push([dr / l, -dz / l]); }
      // an flachen Knicken mitteln (glatte Rundungen), an Kanten scharf lassen
      const vn = (i, j) => {             // Normale am Eckpunkt zwischen Abschnitt i und j (j = Nachbar oder -1)
        if (j < 0) return N[i];
        const a = N[i], b = N[j];
        if (a[0] * b[0] + a[1] * b[1] < COS) return a;
        const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l];
      };
      for (let i = 0; i < n; i++) {
        const p = L[i], q = L[(i + 1) % m];
        if (p.r < 1e-4 && q.r < 1e-4) continue;
        const prev = i > 0 ? i - 1 : (L.open ? -1 : n - 1), next = i < n - 1 ? i + 1 : (L.open ? -1 : 0);
        const A = vn(i, prev), B = vn(i, next);
        for (let k = 0; k < steps; k++) {
          V(p.z, p.r, k, A[0], A[1]); V(q.z, q.r, k, B[0], B[1]); V(q.z, q.r, k + 1, B[0], B[1]);
          V(p.z, p.r, k, A[0], A[1]); V(q.z, q.r, k + 1, B[0], B[1]); V(p.z, p.r, k + 1, A[0], A[1]);
        }
      }
    }
    return { pos: pos.subarray(0, o), nor: nor.subarray(0, o) };
  }
  /* ---------- STL (binär) ---------- */
  function stl(mesh, name) {
    const n = mesh.pos.length / 9;
    const buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf);
    const head = ('CNC-Lab Drehteil ' + (name || '')).slice(0, 79);
    for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 127);
    dv.setUint32(80, n, true);
    let o = 84;
    const P = mesh.pos, Nn = mesh.nor;
    for (let t = 0; t < n; t++) {
      const b = t * 9;
      // Normale aus der ersten Ecke; Koordinaten: Drehachse = Z des Bauteils
      dv.setFloat32(o, Nn[b + 1], true); dv.setFloat32(o + 4, Nn[b + 2], true); dv.setFloat32(o + 8, Nn[b], true); o += 12;
      for (let k = 0; k < 3; k++) { dv.setFloat32(o, P[b + k * 3 + 1], true); dv.setFloat32(o + 4, P[b + k * 3 + 2], true); dv.setFloat32(o + 8, P[b + k * 3], true); o += 12; }
      dv.setUint16(o, 0, true); o += 2;
    }
    return buf;
  }

  // Werkstoff an einer Stelle? (für Messen)
  function solidAt(g, z, r) {
    const i = Math.floor((z - g.z0) / g.h), j = Math.floor(Math.abs(r) / g.h);
    if (i < 0 || j < 0 || i >= g.nz || j >= g.nr) return false;
    return g.cells[j * g.nz + i] === 1;
  }

  return { create, bewegen, umspannen, pinole, chunkLines, chunkSection, sweep, sweepThread, chuckHit, chuckOf, loops, revolve, stl, solidAt };
})();
if (typeof module !== 'undefined') module.exports = DMAT;
