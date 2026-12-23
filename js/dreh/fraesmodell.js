/* ===== CNC-Lab Drehen: räumlicher Abtrag durch angetriebene Werkzeuge =====
   Das Drehprofil steht im Raster von js/dreh/material.js (Halbschnitt). Was angetriebene Werkzeuge abtragen, liegt hier als
   Abstandsfeld: d > 0 Werkstoff, d ≤ 0 weggefräst. Werkstoff ist, wo Profil und Feld beide fest sind.
   Koordinaten des Werkstücks: x (Drehlage 0°), y, z längs der Achse (Maschine). Knotenabstand H; das Feld wird je Schicht
   (Knoten mit gleichem z) erst angelegt, wenn dort gefräst wird. Angehängt an das Werkstoffmodell als g.fr. */
const DFR = (() => {
  'use strict';
  const RAD = Math.PI / 180;

  function feld(g) {
    if (g.fr) return g.fr;
    const lang = g.nz * g.h, soll = Math.max(0.16, g.h * 2, g.R / 95), nz = Math.max(4, Math.round(lang / soll)), H = lang / nz, m = Math.ceil(g.R / H) + 2;
    return (g.fr = { H, m, n: 2 * m + 1, nz, lagen: new Map(), prof: new Map(), max: 3 * H, ver: 0 });
  }
  const lage = (f, k) => { let a = f.lagen.get(k); if (!a) { a = new Float32Array(f.n * f.n).fill(f.max); f.lagen.set(k, a); } return a; };

  /* Abstand eines Punkts (d von der Werkzeugachse, h über der Spitze) zur Schneidenform, innen negativ */
  function schneide(a) {
    const { R, art } = a;
    if (art === 'ball') return (d, h) => (h < R ? Math.hypot(d, h - R) - R : d - R);
    if (a.halb) { const c = Math.cos(a.halb), s = Math.sin(a.halb); return (d, h) => Math.max(d * c - h * s, d - R); }
    return (d, h) => Math.max(d - R, -h);
  }
  /* Drehlage (Grad) der Werkzeugachse bei einem Punkt der Bearbeitungsebene */
  const winkel = (fr, p) => (fr.c || 0) + (fr.R ? p[1] / fr.R / RAD : 0);
  /* Punkt der Bearbeitungsebene → Werkstück */
  function welt(fr, p) {
    const w = winkel(fr, p) * RAD, y = fr.R ? 0 : p[1];
    return [p[0] * Math.cos(w) - y * Math.sin(w), p[0] * Math.sin(w) + y * Math.cos(w), p[2]];
  }

  /* angetriebenes Werkzeug a (DREH.antrieb) auf der Bewegung fr vom Anteil f0 bis f1; liefert das abgetragene Volumen in mm³ */
  function fraesen(g, a, fr, f0, f1) {
    const an = t => fr.p.map((v, i) => v + (fr.q[i] - v) * t), p = an(f0), q = an(f1);
    const f = feld(g), H = f.H, rand = 2.5 * H, prof = schneide(a), Rt = a.R;
    const mitte = winkel(fr, an((f0 + f1) / 2)), cw = Math.cos(mitte * RAD), sw = Math.sin(mitte * RAD);
    // in das um „mitte“ gedrehte System: (u, v) quer zum Werkzeug, w entlang der Werkzeugachse (Spitze → Schaft)
    const sys = s => { const [X, Y, Z] = welt(fr, s), x = X * cw + Y * sw, y = -X * sw + Y * cw; return fr.e === 17 ? [x, y, Z] : [y, Z, x]; };
    const A = sys(p), B = sys(q), du = B[0] - A[0], dv = B[1] - A[1], dw = B[2] - A[2], L2 = du * du + dv * dv, L = Math.sqrt(L2), wMin = Math.min(A[2], B[2]);
    const uMin = Math.min(A[0], B[0]) - Rt - rand, uMax = Math.max(A[0], B[0]) + Rt + rand, vMin = Math.min(A[1], B[1]) - Rt - rand, vMax = Math.max(A[1], B[1]) + Rt + rand;
    const abst = (u, v, w) => {
      const eu = u - A[0], ev = v - A[1];
      if (L2 < 1e-12) return prof(Math.hypot(eu, ev), w - wMin);
      const s = (eu * du + ev * dv) / L2, t = s < 0 ? 0 : s > 1 ? 1 : s, d = Math.hypot(eu - t * du, ev - t * dv);
      let r = prof(d, w - A[2] - t * dw);
      if (Math.abs(dw) > 1e-9 && d < Rt) {           // schräg eintauchend: tiefste Lage, die den Punkt noch überdeckt
        const k = Math.sqrt(Rt * Rt - d * d) / L, t2 = Math.max(0, Math.min(1, t + (dw < 0 ? k : -k)));
        r = Math.min(r, prof(Math.hypot(eu - t2 * du, ev - t2 * dv) - 1e-9, w - A[2] - t2 * dw));
      }
      return r;
    };
    const R2 = (g.R + 2 * H) ** 2, z0 = g.z0, m = f.m, n = f.n;
    const zMin = fr.e === 17 ? wMin - rand : vMin, zMax = fr.e === 17 ? Infinity : vMax;
    const k0 = Math.max(-1, Math.floor((zMin - z0) / H)), k1 = Math.min(f.nz + 1, Math.ceil((zMax - z0) / H));
    if (k0 > k1) return 0;
    let neu = 0, hit = false;
    for (let k = k0; k <= k1; k++) {
      const Z = z0 + k * H; let D = f.lagen.get(k), hier = false;
      for (let iy = 0; iy < n; iy++) {
        const Y = (iy - m) * H, xk = Math.sqrt(Math.max(0, R2 - Y * Y));
        // Bereich in X: Grenzen des gedrehten Systems auf diese Zeile umrechnen
        let x0 = -xk, x1 = xk;
        const halt = (c, s, lo, hi) => { if (Math.abs(c) < 1e-9) { if (s < lo || s > hi) x1 = x0 - 1; return; } const u = (lo - s) / c, v = (hi - s) / c; x0 = Math.max(x0, Math.min(u, v)); x1 = Math.min(x1, Math.max(u, v)); };
        if (fr.e === 17) { halt(cw, Y * sw, uMin, uMax); halt(-sw, Y * cw, vMin, vMax); } else { halt(cw, Y * sw, wMin - rand, 1e6); halt(-sw, Y * cw, uMin, uMax); }
        if (x1 < x0) continue;
        const i0 = Math.max(0, Math.ceil(x0 / H + m)), i1 = Math.min(n - 1, Math.floor(x1 / H + m));
        for (let ix = i0; ix <= i1; ix++) {
          const X = (ix - m) * H, x = X * cw + Y * sw, y = -X * sw + Y * cw, d = fr.e === 17 ? abst(x, y, Z) : abst(y, Z, x);
          if (d >= f.max) continue;
          if (!D) D = lage(f, k);
          const o = iy * n + ix, alt = D[o];
          if (d < alt) { D[o] = d < -f.max ? -f.max : d; hier = true; if (alt > 0 && d <= 0 && profilFest(g, Z, Math.hypot(X, Y))) neu++; }
        }
      }
      if (hier) { hit = true; markiere(g, Z); }
    }
    if (hit) { f.ver++; g.ver++; if (!g.dirty) g.dirty = { j0: 0, j1: g.nr - 1, i0: g.nz, i1: -1 }; const d = g.dirty, i0 = Math.max(0, Math.floor((k0 - 1) * H / g.h)), i1 = Math.min(g.nz - 1, Math.ceil((k1 + 1) * H / g.h)); d.j0 = 0; d.j1 = g.nr - 1; d.i0 = Math.min(d.i0, i0); d.i1 = Math.max(d.i1, i1); }
    return neu * H * H * H;
  }
  // 3D-Abschnitte rund um z neu rechnen; ab jetzt räumlich darstellen
  function markiere(g, z) {
    if (!g.raum) g.raum = new Uint8Array(g.nc);
    const br = g.CW * g.f * g.h, c = (z - g.z0) / br;
    for (const x of [Math.floor(c - 0.12), Math.floor(c + 0.12)]) if (x >= 0 && x < g.nc) { g.raum[x] = 1; g.cd[x] = 1; }
  }
  function profilFest(g, z, r) {
    const i = Math.floor((z - g.z0) / g.h), j = Math.floor(r / g.h);
    return i >= 0 && i < g.nz && j < g.nr && g.cells[j * g.nz + i] === 1;
  }

  /* Wert des Fräsfelds an einer Stelle (zwischen den Knoten linear) */
  function wert(g, x, y, z) {
    const f = g.fr; if (!f) return 1;
    const kz = (z - g.z0) / f.H, k = Math.floor(kz), a = f.lagen.get(k), b = f.lagen.get(k + 1); if (!a && !b) return f.max;
    const fx = x / f.H + f.m, fy = y / f.H + f.m, ix = Math.floor(fx), iy = Math.floor(fy); if (ix < 0 || iy < 0 || ix >= f.n - 1 || iy >= f.n - 1) return f.max;
    const u = fx - ix, v = fy - iy, o = iy * f.n + ix;
    const l = D => (D ? (D[o] * (1 - u) + D[o + 1] * u) * (1 - v) + (D[o + f.n] * (1 - u) + D[o + f.n + 1] * u) * v : f.max), t = kz - k;
    return l(a) * (1 - t) + l(b) * t;
  }
  const fest = (g, x, y, z) => profilFest(g, z, Math.hypot(x, y)) && (!g.fr || wert(g, x, y, z) > 0);

  /* Profil als Abstand zum nächsten Rand (längs und quer), je Schicht über dem Radius im Raster H/4 */
  function profil(g, k) {
    const f = g.fr, H = f.H, n = Math.ceil(f.m * 4 * 1.45) + 2, s = H / 4, out = new Float32Array(n), z = g.z0 + k * H, N = Math.ceil(f.max / g.h);
    const i = Math.min(g.nz - 1, Math.max(0, Math.floor((z - g.z0) / g.h))), drin = z > g.z0 - 1e-6 && z < g.z0 + g.nz * g.h + 1e-6;
    const on = (a, j) => { j = j < 0 ? -1 - j : j; return a >= 0 && a < g.nz && j < g.nr && g.cells[j * g.nz + a] === 1; };
    const ende = Math.min(z - g.z0, g.z0 + g.nz * g.h - z);
    // ein Punkt gilt als fest, wenn seine Zelle fest ist; der Rand liegt zwischen den Zellmitten
    const zz = (z - g.z0) / g.h - i;
    for (let q = 0; q < n; q++) {
      const r = q * s, j = Math.floor(r / g.h), rr = r / g.h - j;
      if (!drin) { out[q] = -f.max; continue; }
      const da = on(i, j); let w = f.max / g.h;
      for (let t = 1; t <= N; t++) if (on(i, j + t) !== da) { w = Math.min(w, t - rr); break; }
      for (let t = 1; t <= N; t++) if (on(i, j - t) !== da) { w = Math.min(w, t - 1 + rr); break; }
      for (let t = 1; t <= N; t++) if (on(i + t, j) !== da) { w = Math.min(w, t - zz); break; }
      for (let t = 1; t <= N; t++) if (on(i - t, j) !== da) { w = Math.min(w, t - 1 + zz); break; }
      w *= g.h; if (da) w = Math.min(w, ende); out[q] = da ? w : -w;
    }
    return out;
  }

  /* Oberfläche des Abschnitts c (alle: ganzes Werkstück) als Dreiecke – je Zelle ein Punkt auf der Oberfläche („surface nets“).
     schnitt: nur die hintere Hälfte (y < 0) */
  function netz(g, c, schnitt = false) {
    const f = feld(g), { H, m, n } = f, br = g.CW * g.f * g.h, alle = c === null;
    const kA = alle ? -1 : c === 0 ? -1 : Math.round((c * br - 0.5 * g.f * g.h) / H), kB = alle || c === g.nc - 1 ? f.nz + 1 : Math.round(((c + 1) * br - 0.5 * g.f * g.h) / H);     // eigene Zellschichten kA … kB−1
    const nl = kB - kA + 2, V = new Float32Array(nl * n * n).fill(-f.max), S = new Uint8Array(nl * n * n), fern = (g.R / H + 1.8) ** 2, RK = f.rk || (f.rk = Float32Array.from({ length: n * n }, (_, o) => Math.hypot(o % n - m, Math.floor(o / n) - m) * 4));        // Knotenschichten kA−1 … kB
    for (let l = 0; l < nl; l++) {
      const k = kA - 1 + l, P = profil(g, k), D = f.lagen.get(k), o0 = l * n * n;
      for (let iy = 0; iy < n; iy++) {
        const y = iy - m, br = Math.floor(Math.sqrt(Math.max(0, fern - y * y))), ys = -y * H;
        for (let ix = m - br; ix <= m + br; ix++) {
          const o = iy * n + ix, r = RK[o], a = r | 0; let v = P[a] + (P[a + 1] - P[a]) * (r - a);
          if (D && D[o] < v) v = D[o];
          if (schnitt && ys < v) v = ys;
          V[o0 + o] = v; if (v > 0) S[o0 + o] = 1;
        }
      }
    }
    const id = new Int32Array((nl - 1) * n * n).fill(-1), px = [], nx = [];
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], e8 = new Float32Array(8), nn = n * n;
    for (let l = 0; l < nl - 1; l++) for (let iy = 0; iy < n - 1; iy++) for (let ix = 0; ix < n - 1; ix++) {
      const o = l * nn + iy * n + ix, b = S[o] + S[o + 1] + S[o + n] + S[o + n + 1] + S[o + nn] + S[o + nn + 1] + S[o + nn + n] + S[o + nn + n + 1];
      if (b === 0 || b === 8) continue;
      e8[0] = V[o]; e8[1] = V[o + 1]; e8[2] = V[o + n]; e8[3] = V[o + n + 1]; e8[4] = V[o + nn]; e8[5] = V[o + nn + 1]; e8[6] = V[o + nn + n]; e8[7] = V[o + nn + n + 1];
      let sx = 0, sy = 0, sz = 0, q = 0;
      for (const [i, j] of E) {
        const u = e8[i], v = e8[j]; if ((u > 0) === (v > 0)) continue;
        const t = u / (u - v), a = [i & 1, (i >> 1) & 1, i >> 2], w = [j & 1, (j >> 1) & 1, j >> 2];
        sx += a[0] + (w[0] - a[0]) * t; sy += a[1] + (w[1] - a[1]) * t; sz += a[2] + (w[2] - a[2]) * t; q++;
      }
      sx /= q; sy /= q; sz /= q;
      id[o] = px.length / 3;
      px.push(g.z0 + (kA - 1 + l + sz) * H, (ix - m + sx) * H, (iy - m + sy) * H);        // Anzeige: Achse, x, y
      const gx = e8[1] + e8[3] + e8[5] + e8[7] - e8[0] - e8[2] - e8[4] - e8[6], gy = e8[2] + e8[3] + e8[6] + e8[7] - e8[0] - e8[1] - e8[4] - e8[5], gz = e8[4] + e8[5] + e8[6] + e8[7] - e8[0] - e8[1] - e8[2] - e8[3], w = Math.hypot(gx, gy, gz) || 1;
      nx.push(-gz / w, -gx / w, -gy / w);
    }
    const pos = [], nor = [];
    const viereck = (a, b, c2, d, innen) => {
      const i = [id[a], id[b], id[c2], id[d]]; if (i.some(v => v < 0)) return;
      if (innen) i.reverse();
      // Normalen: entlang der Fläche gemittelt, an Kanten die der Fläche selbst
      const P = i.map(v => [px[3 * v], px[3 * v + 1], px[3 * v + 2]]), u = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]], v = [P[3][0] - P[1][0], P[3][1] - P[1][1], P[3][2] - P[1][2]];
      let F = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const w = Math.hypot(...F) || 1; F = F.map(x => x / w);
      for (const t of [0, 1, 2, 0, 2, 3]) {
        const N = [nx[3 * i[t]], nx[3 * i[t] + 1], nx[3 * i[t] + 2]], glatt = N[0] * F[0] + N[1] * F[1] + N[2] * F[2] > 0.9;
        pos.push(...P[t]); nor.push(...(glatt ? N : F));
      }
    };
    for (let l = 1; l < nl - 1; l++) for (let iy = 1; iy < n - 1; iy++) for (let ix = 1; ix < n - 1; ix++) {
      const o = l * nn + iy * n + ix, s = S[o] === 1;
      if ((S[o + 1] === 1) !== s) viereck(o - n - nn, o - nn, o, o - n, !s);              // Kante in x
      if ((S[o + n] === 1) !== s) viereck(o - 1 - nn, o - 1, o, o - nn, !s);              // Kante in y
      if ((S[o + nn] === 1) !== s) viereck(o - 1 - n, o - n, o, o - 1, !s);               // Kante in z
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor) };
  }

  /* Werkstück wenden: Drehung um 180° um die Y-Achse (x → −x, z neu = k − z alt); neu = Werkstoffmodell nach dem Wenden */
  function wenden(alt, neu) {
    if (!alt.fr) return;
    const f = alt.fr, F = neu.fr = { ...f, lagen: new Map(), prof: new Map(), ver: f.ver + 1 }, n = f.n;
    for (const [k, D] of f.lagen) {
      const E = new Float32Array(D.length);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) E[y * n + x] = D[y * n + n - 1 - x];
      F.lagen.set(f.nz - k, E);
    }
    neu.raum = new Uint8Array(neu.nc);
    for (const k of F.lagen.keys()) markiere(neu, neu.z0 + k * F.H);
  }
  return { fraesen, welt, winkel, wert, fest, netz, wenden };
})();
if (typeof module !== 'undefined') module.exports = DFR;
