/* ===== CNC-Lab Drehen: Werkstoffmodell =====
   Halbschnitt des Werkstücks als Raster in der (z, r)-Ebene (Maschinenkoordinaten, z = 0 an der Spannfläche der Backen).
   Werkzeugbewegungen entfernen Werkstoff: der überstrichene Bereich eines konvexen Werkzeugs ist die konvexe Hülle
   aus Anfangs- und Endlage. Für 3D wird der Rand des Werkstoffs gesucht und um die Drehachse rotiert. */
const DMAT = (() => {
  'use strict';
  const hull = pts => DREH.convex(pts);

  // Spannfutter (Maße für Darstellung und Kollision)
  function chuckOf(stock) {
    const Rs = stock.D / 2, jawL = Math.max(28, Math.min(45, stock.E + 8)), jawH = Math.max(12, Math.min(22, Rs * 0.45));
    const bodyR = Math.max(Rs + jawH + 18, 70), bodyL = 55;
    return { Rs, jawL, jawH, bodyR, bodyL, jaw: { z0: -jawL, z1: 0, r0: Rs, r1: Rs + jawH }, body: { z0: -jawL - bodyL, z1: -jawL, r0: 0, r1: bodyR } };
  }

  function create(stock) {
    const R = stock.D / 2, L = stock.L, E = stock.E;
    const h = Math.max(0.04, L / 3600, R / 900);
    const z0 = -E;
    const nz = Math.ceil(L / h), nr = Math.ceil(R / h);
    const cells = new Uint8Array(nz * nr).fill(1);
    const ri = Math.max(0, (stock.di || 0) / 2);
    if (ri > 0) for (let j = 0; j < nr; j++) if ((j + 0.5) * h < ri) cells.fill(0, j * nz, (j + 1) * nz);
    const g = { h, z0, nz, nr, R, L, E, ri, cells, ver: 0, dirty: { j0: 0, j1: nr - 1, i0: 0, i1: nz - 1 }, chuck: chuckOf(stock) };
    // 3D in Abschnitten: Vergröberung f, je Abschnitt CW grobe Spalten; cd = Abschnitte, die neu zu rechnen sind
    g.f = nz * nr > 1.6e6 ? 3 : 2; g.CW = 48;
    g.nc = Math.ceil((Math.ceil(nz / g.f) + 1) / g.CW);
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
  // Prüft, ob ein konvexes Polygon ein Rechteck schneidet (Trennachsen)
  function polyRect(poly, R) {
    const rp = [{ z: R.z0, r: R.r0 }, { z: R.z1, r: R.r0 }, { z: R.z1, r: R.r1 }, { z: R.z0, r: R.r1 }];
    const axes = [{ z: 1, r: 0 }, { z: 0, r: 1 }];
    for (let k = 0; k < poly.length; k++) { const p = poly[k], q = poly[(k + 1) % poly.length]; axes.push({ z: -(q.r - p.r), r: q.z - p.z }); }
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
    return polyRect(poly, c.jaw) || polyRect(poly, c.body);
  }

  /* ---------- Rand des Werkstoffs (Marching Squares) ---------- */
  // f: Vergröberung; liefert geschlossene Züge, Werkstoff jeweils links der Laufrichtung
  function loops(g, f = 2) {
    const nz = Math.ceil(g.nz / f), nr = Math.ceil(g.nr / f), H = g.h * f;
    // Mittelwerte mit Rand aus Nullen (W = nz+2, Hh = nr+2), Zeile 0 = unterhalb der Achse
    const W = nz + 2, Hh = nr + 2, v = new Float32Array(W * Hh);
    const c = g.cells;
    for (let J = 0; J < nr; J++) for (let I = 0; I < nz; I++) {
      let s = 0, k = 0;
      for (let dj = 0; dj < f; dj++) { const j = J * f + dj; if (j >= g.nr) break; const row = j * g.nz; for (let di = 0; di < f; di++) { const i = I * f + di; if (i >= g.nz) break; s += c[row + i]; k++; } }
      v[(J + 1) * W + I + 1] = k ? s / k : 0;
    }
    const zOf = I => g.z0 + (I - 0.5) * H, rOf = J => (J - 0.5) * H;
    const T = 0.5;
    const segs = new Map();     // Start-Kante → [Endkante, p, q]
    const pt = (I1, J1, I2, J2) => { const a = v[J1 * W + I1], b = v[J2 * W + I2], t = Math.abs(b - a) < 1e-9 ? 0.5 : (T - a) / (b - a); return { z: zOf(I1) + (zOf(I2) - zOf(I1)) * t, r: rOf(J1) + (rOf(J2) - rOf(J1)) * t }; };
    for (let J = 0; J < Hh - 1; J++) for (let I = 0; I < W - 1; I++) {
      const bl = v[J * W + I] >= T, br = v[J * W + I + 1] >= T, tr = v[(J + 1) * W + I + 1] >= T, tl = v[(J + 1) * W + I] >= T;
      const idx = (bl ? 1 : 0) | (br ? 2 : 0) | (tr ? 4 : 0) | (tl ? 8 : 0);
      if (idx === 0 || idx === 15) continue;
      // Kanten: B (unten), R (rechts), T (oben), L (links)
      const E = {
        B: ['h' + I + ',' + J, () => pt(I, J, I + 1, J)], R: ['v' + (I + 1) + ',' + J, () => pt(I + 1, J, I + 1, J + 1)],
        T: ['h' + I + ',' + (J + 1), () => pt(I, J + 1, I + 1, J + 1)], L: ['v' + I + ',' + J, () => pt(I, J, I, J + 1)]
      };
      // Segmente so, dass der Werkstoff links liegt
      const add = (a, b) => { const A = E[a], B = E[b]; segs.set(A[0], [B[0], A[1](), B[1]()]); };
      switch (idx) {
        case 1: add('L', 'B'); break; case 2: add('B', 'R'); break; case 3: add('L', 'R'); break;
        case 4: add('R', 'T'); break; case 6: add('B', 'T'); break; case 7: add('L', 'T'); break;
        case 8: add('T', 'L'); break; case 9: add('T', 'B'); break; case 11: add('T', 'R'); break;
        case 12: add('R', 'L'); break; case 13: add('R', 'B'); break; case 14: add('B', 'L'); break;
        case 5: { const m = (v[J * W + I] + v[J * W + I + 1] + v[(J + 1) * W + I + 1] + v[(J + 1) * W + I]) / 4; if (m >= T) { add('L', 'T'); add('R', 'B'); } else { add('L', 'B'); add('R', 'T'); } break; }
        case 10: { const m = (v[J * W + I] + v[J * W + I + 1] + v[(J + 1) * W + I + 1] + v[(J + 1) * W + I]) / 4; if (m >= T) { add('B', 'L'); add('T', 'R'); } else { add('B', 'R'); add('T', 'L'); } break; }
      }
    }
    const out = [];
    const seen = new Set();
    for (const [k] of segs) {
      if (seen.has(k)) continue;
      const loop = [];
      let cur = k;
      for (let guard = 0; guard < 2e6; guard++) {
        if (seen.has(cur)) break;
        const s = segs.get(cur);
        if (!s) break;
        seen.add(cur);
        loop.push(s[1]);
        cur = s[0];
      }
      if (loop.length > 2) out.push(simplify(smoothPts(loop, true), H * 0.25));
    }
    return out;
  }
  /* ---------- Rand eines Abschnitts (für die laufende 3D-Anzeige) ----------
     Liefert offene und geschlossene Züge der Randlinie im Abschnitt c (Werkstoff links der Laufrichtung).
     Benachbarte Abschnitte rechnen an ihrer Grenze mit denselben Werten – die Züge schließen lückenlos an. */
  function chunkLines(g, c) {
    const f = g.f, nzc = Math.ceil(g.nz / f), nrc = Math.ceil(g.nr / f), H = g.h * f, cells = g.cells;
    const W = nzc + 2, Hh = nrc + 2;
    const I0 = c * g.CW, I1 = Math.min(W - 1, (c + 1) * g.CW);       // Zellen I0 .. I1-1 (gepolsterte Spalten I0 .. I1)
    if (I0 >= I1) return [];
    const cw = I1 - I0 + 1, v = new Float32Array(cw * Hh);
    for (let J = 1; J <= nrc; J++) for (let Ip = Math.max(1, I0); Ip <= Math.min(nzc, I1); Ip++) {
      const I = Ip - 1; let sum = 0, k = 0;
      for (let dj = 0; dj < f; dj++) { const j = (J - 1) * f + dj; if (j >= g.nr) break; const row = j * g.nz; for (let di = 0; di < f; di++) { const i = I * f + di; if (i >= g.nz) break; sum += cells[row + i]; k++; } }
      v[J * cw + Ip - I0] = k ? sum / k : 0;
    }
    const val = (Ip, J) => v[J * cw + Ip - I0];
    const zOf = Ip => g.z0 + (Ip - 0.5) * H, rOf = J => (J - 0.5) * H, T = 0.5;
    const pt = (I1_, J1, I2, J2) => { const a = val(I1_, J1), b = val(I2, J2), t = Math.abs(b - a) < 1e-9 ? 0.5 : (T - a) / (b - a); return { z: zOf(I1_) + (zOf(I2) - zOf(I1_)) * t, r: Math.max(0, rOf(J1) + (rOf(J2) - rOf(J1)) * t) }; };
    const segs = new Map(), ends = new Set();
    for (let J = 0; J < Hh - 1; J++) for (let I = I0; I < I1; I++) {
      const bl = val(I, J) >= T, br = val(I + 1, J) >= T, tr = val(I + 1, J + 1) >= T, tl = val(I, J + 1) >= T;
      const idx = (bl ? 1 : 0) | (br ? 2 : 0) | (tr ? 4 : 0) | (tl ? 8 : 0);
      if (idx === 0 || idx === 15) continue;
      const E = {
        B: ['h' + I + ',' + J, () => pt(I, J, I + 1, J)], R: ['v' + (I + 1) + ',' + J, () => pt(I + 1, J, I + 1, J + 1)],
        T: ['h' + I + ',' + (J + 1), () => pt(I, J + 1, I + 1, J + 1)], L: ['v' + I + ',' + J, () => pt(I, J, I, J + 1)]
      };
      const add = (a, b) => { const A = E[a], B = E[b]; segs.set(A[0], [B[0], A[1](), B[1]()]); ends.add(B[0]); };
      const mid = () => (val(I, J) + val(I + 1, J) + val(I + 1, J + 1) + val(I, J + 1)) / 4 >= T;
      switch (idx) {
        case 1: add('L', 'B'); break; case 2: add('B', 'R'); break; case 3: add('L', 'R'); break;
        case 4: add('R', 'T'); break; case 6: add('B', 'T'); break; case 7: add('L', 'T'); break;
        case 8: add('T', 'L'); break; case 9: add('T', 'B'); break; case 11: add('T', 'R'); break;
        case 12: add('R', 'L'); break; case 13: add('R', 'B'); break; case 14: add('B', 'L'); break;
        case 5: if (mid()) { add('L', 'T'); add('R', 'B'); } else { add('L', 'B'); add('R', 'T'); } break;
        case 10: if (mid()) { add('B', 'L'); add('T', 'R'); } else { add('B', 'R'); add('T', 'L'); } break;
      }
    }
    const out = [], seen = new Set();
    const follow = k => {
      const pts = []; let cur = k, last = null;
      while (!seen.has(cur)) { const sg = segs.get(cur); if (!sg) break; seen.add(cur); pts.push(sg[1]); last = sg[2]; cur = sg[0]; }
      return { pts, last, closed: cur === k };
    };
    for (const [k] of segs) if (!ends.has(k) && !seen.has(k)) {          // offene Züge (über die Abschnittsgrenze)
      const { pts, last } = follow(k); if (last) pts.push(last);
      if (pts.length > 1) { const q = simplifyOpen(smoothPts(pts, false), H * 0.25); q.open = true; out.push(q); }
    }
    for (const [k] of segs) if (!seen.has(k)) { const { pts } = follow(k); if (pts.length > 2) out.push(simplify(smoothPts(pts, true), H * 0.25)); }
    return out;
  }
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
  function simplifyOpen(pts, tol) {
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const rec = (a, b) => {
      const A = pts[a], B = pts[b], dz = B.z - A.z, dr = B.r - A.r, L = Math.hypot(dz, dr) || 1e-12;
      let md = -1, mi = -1;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i].z - A.z) * dr - (pts[i].r - A.r) * dz) / L; if (d > md) { md = d; mi = i; } }
      if (md > tol) { keep[mi] = 1; rec(a, mi); rec(mi, b); }
    };
    rec(0, pts.length - 1);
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

  // Douglas-Peucker für geschlossene Züge
  function simplify(pts, tol) {
    if (pts.length < 8) return pts;
    const keep = new Uint8Array(pts.length);
    const rec = (a, b) => {
      const A = pts[a], B = pts[b];
      const dz = B.z - A.z, dr = B.r - A.r, L = Math.hypot(dz, dr) || 1e-12;
      let md = -1, mi = -1;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i].z - A.z) * dr - (pts[i].r - A.r) * dz) / L; if (d > md) { md = d; mi = i; } }
      if (md > tol) { keep[mi] = 1; rec(a, mi); rec(mi, b); }
    };
    const half = pts.length >> 1;
    keep[0] = keep[half] = 1;
    rec(0, half); rec(half, pts.length - 1);
    keep[pts.length - 1] = 1;
    return pts.filter((_, i) => keep[i]);
  }

  /* ---------- Rotationskörper ---------- */
  // th0..th1: Winkelbereich (Bogenmaß); cut: Schnittfläche bei th0 und th1 mitzeichnen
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
  // Schnittfläche (Halbschnitt) aus den Zeilen des Rasters
  function section(g, f = 2) {
    const tri = [];
    const H = g.h * f, nz = Math.ceil(g.nz / f), nr = Math.ceil(g.nr / f), c = g.cells;
    for (let J = 0; J < nr; J++) {
      const j = Math.min(g.nr - 1, J * f + (f >> 1)), row = j * g.nz;
      let I = 0;
      while (I < nz) {
        while (I < nz && !c[row + Math.min(g.nz - 1, I * f + (f >> 1))]) I++;
        if (I >= nz) break;
        const a = I;
        while (I < nz && c[row + Math.min(g.nz - 1, I * f + (f >> 1))]) I++;
        tri.push([g.z0 + a * H, J * H, g.z0 + I * H, (J + 1) * H]);
      }
    }
    return tri;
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

  return { create, chunkLines, chunkSection, markChunks, removePoly, sweep, sweepThread, chuckHit, chuckOf, loops, revolve, section, stl, solidAt };
})();
if (typeof module !== 'undefined') module.exports = DMAT;
