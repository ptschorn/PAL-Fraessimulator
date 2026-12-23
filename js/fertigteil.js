/* Fertigteil exakt berechnen (CSG mit der Bibliothek Manifold)
   Jede Werkzeugbewegung im Material wird als Körper beschrieben und vom Rohteil abgezogen:
   - waagerechte Bahnen: zylindrischer Teil des Werkzeugs als 2D-Fläche (Langlöcher) → hochgezogen
   - Kreisbögen: unterer Teil des Werkzeugs (Spitze, Kugel, Fase) als Drehkörper um den Bogenmittelpunkt
   - Geraden: unterer Teil als konvexe Hülle von Anfangs- und Endlage
   - senkrechte, schräge und geschwenkte Bewegungen: ganzes Werkzeug als Kette konvexer Hüllen
   - Schraubenlinien: Hüllkurve des Werkzeugs als Schraubenkörper
   Ergebnis: Dreiecksnetz mit Werkzeugnummer je Dreieck. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PAL_FT = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TOL = 0.004;                          // erlaubte Sehnenabweichung in mm
  const FUGE = 0.006;                         // dünnere Stege als das Doppelte gelten als weggefräst
  const segs = (r, lo = 24, hi = 256) => r <= TOL ? lo : Math.max(lo, Math.min(hi, Math.ceil(Math.PI / Math.acos(1 - TOL / r))));

  function build(wasm, { moves, tools, stock, outline, nurKoerper }) {
    const { Manifold, CrossSection } = wasm;
    const S = stock, H = S.H;
    const bb = { x0: S.x0, x1: S.x0 + S.L, y0: S.y0, y1: S.y0 + S.B };
    const garbage = [];
    const keep = o => { garbage.push(o); return o; };

    // Werkzeugprofil: Schneidteil, unterer (nicht zylindrischer) Teil und zylindrischer Teil
    const prof = tools.map(tl => {
      if (!tl) return null;
      const P = outline(tl).filter(p => p.part === 'cut');
      const R = Math.max(...P.map(p => p.r));
      let ic = P.findIndex(p => p.r >= R - 1e-9);          // ab hier zylindrisch
      if (P.slice(ic).some(p => p.r < R - 1e-6)) ic = P.length - 1;   // Hinterschnitt (z. B. Schwalbenschwanz): ganz als Hülle rechnen
      const lower = P.slice(0, ic + 1), hc = P[ic].z, lc = P[P.length - 1].z;
      // unterer Teil etwas in den zylindrischen Teil hinein verlängern: nur berührende Körper ließen sonst eine dünne Haut zwischen beiden stehen
      if (hc > 1e-9 && lc - hc > 1e-6) lower.push({ ...P[ic], z: Math.min(lc, hc + 0.5) });
      const n = segs(R, 32, 192);
      const ring = (pts) => { const out = []; for (const p of pts) { const m = p.r < 1e-9 ? 1 : n; for (let i = 0; i < m; i++) { const a = 2 * Math.PI * i / m; out.push([p.r * Math.cos(a), p.r * Math.sin(a), p.z]); } } return out; };
      // nicht konvex: Einschnürung (Radius nimmt nach oben ab) oder Profil, das nach außen „abknickt“
      // (Steigung dr/dz nimmt zu, z. B. Viertelkreisfräser, Stufe beim Flachsenker oder Stufenbohrer)
      const slope = i => { const dr = P[i + 1].r - P[i].r, dz = P[i + 1].z - P[i].z; return dz < 1e-9 ? (dr > 0 ? Infinity : dr < 0 ? -Infinity : 0) : dr / dz; };
      const kink = P.slice(2).some((q, i) => slope(i + 1) > slope(i) + 1e-6 && !(slope(i) === Infinity && slope(i + 1) === Infinity));
      const concave = kink || P.slice(1).some((q, i) => q.r < P[i].r - 1e-6);
      // bei Einschnürungen: je Profilabschnitt ein konvexer Kegelstumpf (Hülle je Abschnitt ist exakt)
      const segRings = concave ? P.slice(1).map((q, i) => ring([P[i], q])).filter(r => r.length > 2) : null;
      return { R, hc, lc, n, P, lower, all: ring(P), low: hc > 1e-9 ? ring(lower) : null, concave, segRings };
    });

    const groups = [];
    let cur = null;
    const flushFlat = () => {
      if (!cur) return;
      for (const [z, list] of cur.flat) {
        const pr = prof[cur.tool];
        const z0 = z + pr.hc, z1 = Math.min(z + pr.lc, H + 1);
        if (z1 - z0 < 1e-6 || !list.length) continue;
        // hauchdünne Stege schließen (hin und zurück versetzen): Bahnen, die sich genau berühren, ließen sonst wegen der Vieleck-Näherung 0,004 mm stehen
        const cs = keep(keep(keep(CrossSection.union(list)).offset(FUGE, 'Miter')).offset(-FUGE, 'Miter'));
        cur.parts.push(keep(keep(cs.extrude(z1 - z0)).translate([0, 0, z0])));
      }
      cur.flat = new Map();
    };
    const hull = pts => cur.parts.push(keep(Manifold.hull(pts)));
    // Werkzeug von a nach b verschieben (b fehlt: nur an a). Konvexe Werkzeuge: eine Hülle, sonst je Profilabschnitt
    const sweep = (pr, rings, a, b) => {
      const pl = (rg, q) => rg.map(([X, Y, Z]) => [q.x + X, q.y + Y, q.z + Z]);
      if (pr.concave) { for (const rg of pr.segRings) hull(b ? pl(rg, a).concat(pl(rg, b)) : pl(rg, a)); }
      else hull(b ? pl(rings, a).concat(pl(rings, b)) : pl(rings, a));
    };
    const addFlat = (z, cs) => { const k = Math.round(z * 1e5) / 1e5; let l = cur.flat.get(k); if (!l) cur.flat.set(k, l = []); l.push(cs); };
    const circ = (x, y, R, n) => keep(keep(CrossSection.circle(R, n)).translate([x, y]));

    // Kreis durch drei Punkte (nur xy)
    function arcOf(p) {
      if (p.length < 3) return null;
      const n3 = Math.floor(p.length / 3), a = p[0], b = p[n3], c = p[Math.min(p.length - 1, 2 * n3)];
      if (n3 < 1 || b === c) return null;
      const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
      if (Math.abs(d) < 1e-12) return null;
      const s = q => q.x * q.x + q.y * q.y;
      const cx = (s(a) * (b.y - c.y) + s(b) * (c.y - a.y) + s(c) * (a.y - b.y)) / d;
      const cy = (s(a) * (c.x - b.x) + s(b) * (a.x - c.x) + s(c) * (b.x - a.x)) / d;
      const r = Math.hypot(a.x - cx, a.y - cy);
      let sw = 0;
      for (let i = 0; i < p.length; i++) {
        if (Math.abs(Math.hypot(p[i].x - cx, p[i].y - cy) - r) > 2e-3) return null;
        if (i) { let d = Math.atan2(p[i].y - cy, p[i].x - cx) - Math.atan2(p[i - 1].y - cy, p[i - 1].x - cx); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; sw += d; }
      }
      return { cx, cy, r, a0: Math.atan2(a.y - cy, a.x - cx), sw };
    }

    // Punktfolge ausdünnen (Sehnenfehler ≤ tol) – für Bahnen, die als Hüllenkette gerechnet werden
    function thin(p, tol) {
      if (p.length <= 2) return p;
      const out = [p[0]];
      let i = 0;
      while (i < p.length - 1) {
        let j = i + 1;
        for (let k = i + 2; k < p.length; k++) {
          const a = p[i], b = p[k], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L2 = dx * dx + dy * dy + dz * dz;
          let ok = true;
          for (let q = i + 1; q < k && ok; q++) {
            const c = p[q], t = L2 > 0 ? Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy + (c.z - a.z) * dz) / L2)) : 0;
            ok = Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y, a.z + dz * t - c.z) <= tol;
          }
          if (!ok) break;
          j = k;
        }
        out.push(p[j]); i = j;
      }
      return out;
    }

    // Schraubenstück: Querschnitt (s, h) um den Bogenmittelpunkt geführt, Höhe linear mit dem Winkel
    function screw(sec, arc, z0, z1, deg) {
      const m = sec.length, n = Math.max(2, Math.ceil(segs(arc.r + sec.reduce((q, v) => Math.max(q, v[0] - arc.r), 0), 64, 1024) * deg / 360));
      const vp = new Float32Array((n + 1) * m * 3), tv = [];
      const sw = arc.sw * deg / (Math.abs(arc.sw) * 180 / Math.PI);
      for (let k = 0; k <= n; k++) {
        const f = k / n, ph = arc.a0 + sw * f, zz = z0 + (z1 - z0) * f, c = Math.cos(ph), sn = Math.sin(ph);
        for (let i = 0; i < m; i++) { const o = (k * m + i) * 3; vp[o] = arc.cx + sec[i][0] * c; vp[o + 1] = arc.cy + sec[i][0] * sn; vp[o + 2] = zz + sec[i][1]; }
      }
      for (let k = 0; k < n; k++) for (let i = 0; i < m; i++) {
        const a = k * m + i, b = k * m + (i + 1) % m, c = a + m, d = b + m;
        tv.push(a, b, d, a, d, c);
      }
      for (let i = 1; i + 1 < m; i++) { tv.push(0, i + 1, i); const o = n * m; tv.push(o, o + i, o + i + 1); }
      // Orientierung über das Volumen prüfen
      let vol = 0;
      for (let t = 0; t < tv.length; t += 3) {
        const A = tv[t] * 3, B = tv[t + 1] * 3, C = tv[t + 2] * 3;
        vol += vp[A] * (vp[B + 1] * vp[C + 2] - vp[B + 2] * vp[C + 1]) - vp[A + 1] * (vp[B] * vp[C + 2] - vp[B + 2] * vp[C]) + vp[A + 2] * (vp[B] * vp[C + 1] - vp[B + 1] * vp[C]);
      }
      if (vol < 0) for (let t = 0; t < tv.length; t += 3) { const x = tv[t + 1]; tv[t + 1] = tv[t + 2]; tv[t + 2] = x; }
      const mesh = new wasm.Mesh({ numProp: 3, vertProperties: vp, triVerts: new Uint32Array(tv) });
      const man = new Manifold(mesh);
      if (man.status && man.status() !== 'NoError' && man.status().value !== 0) return null;
      return keep(man);
    }
    // Drehkörper des Schneidteils (für Werkzeuge mit Einschnürungen)
    function toolBody(pr) {
      if (pr.body) return pr.body;
      const pts = [];
      for (const q of pr.P) if (!pts.length || Math.hypot(q.r - pts[pts.length - 1][0], q.z - pts[pts.length - 1][1]) > 1e-9) pts.push([Math.max(q.r, 0), q.z]);
      if (pts[pts.length - 1][0] > 1e-9) pts.push([0, pts[pts.length - 1][1]]);
      return (pr.body = keep(Manifold.revolve([pts], pr.n)));
    }
    // Querschnitt des Werkzeugs im Abstand rho vom Mittelpunkt (konvex, ohne doppelte/kollineare Punkte)
    function section(P, rho) {
      const sec = [];
      for (const q of P) sec.push([rho + q.r, q.z]);
      for (let i = P.length - 1; i >= 0; i--) sec.push([Math.max(1e-3, rho - P[i].r), P[i].z]);
      const out = [];
      for (const q of sec) if (!out.length || Math.hypot(q[0] - out[out.length - 1][0], q[1] - out[out.length - 1][1]) > 1e-9) out.push(q);
      if (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1e-9) out.pop();
      const res = [];
      for (let i = 0; i < out.length; i++) {
        const a = out[(i + out.length - 1) % out.length], b = out[i], c = out[(i + 1) % out.length];
        if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > 1e-12) res.push(b);
      }
      return res;
    }

    /* Untere Hüllkurve eines konvexen Werkzeugs auf einer Schraubenlinie (Radius r, Gefälle g in mm je Radiant):
       im Abstand rho von der Achse schneidet nicht nur der Querschnitt durch den Werkzeugmittelpunkt, sondern auch
       das um beta nachfolgende, schon tiefer stehende Werkzeug */
    function huelle(pr, r, g) {
      const P = pr.P, R = pr.R, N = 32;
      const unten = d => { for (let i = 1; i < P.length; i++) if (d <= P[i].r + 1e-9) { const dr = P[i].r - P[i - 1].r; return dr < 1e-12 ? P[i - 1].z : P[i - 1].z + (P[i].z - P[i - 1].z) * Math.max(0, d - P[i - 1].r) / dr; } return pr.hc; };
      const sec = [];
      for (let k = 0; k <= N; k++) {
        const rho = r - R * Math.cos(Math.PI * k / N);
        if (rho < 1e-3) { if (r - R * Math.cos(Math.PI * (k + 1) / N) > 1e-3) sec.push([1e-3, -g * Math.PI]); continue; }
        const bm = rho + r <= R ? Math.PI : Math.acos(Math.max(-1, Math.min(1, (r * r + rho * rho - R * R) / (2 * r * rho))));
        let z = Infinity;
        for (let i = 0; i <= 48; i++) { const b = bm * i / 48; z = Math.min(z, unten(Math.sqrt(Math.max(0, r * r + rho * rho - 2 * r * rho * Math.cos(b)))) - g * b); }
        sec.push([rho, z]);
      }
      sec.push([r + R, pr.lc], [Math.max(1e-3, r - R), pr.lc]);
      return sec;
    }
    /* Schraubenlinie als Schraubenkörper in Stücken ≤ 180° (glatte Wände), an den Enden das ganze Werkzeug */
    function schraube(pr, arc, von, bis) {
      const auf = bis.z > von.z;                                          // immer von oben nach unten rechnen
      const A = auf ? bis : von, E = auf ? von : bis, a0 = auf ? arc.a0 + arc.sw : arc.a0, sw = auf ? -arc.sw : arc.sw;
      const tot = Math.abs(sw), g = (A.z - E.z) / tot, sg = Math.sign(sw), grad = 180 / Math.PI;
      const sec = pr.concave ? section(pr.P, arc.r) : huelle(pr, arc.r, g);
      const stueck = (w0, w) => screw(sec, { ...arc, a0: a0 + sg * w0, sw: sg * w }, A.z - g * w0, A.z - g * (w0 + w), w * grad);
      const np = Math.max(1, Math.ceil(tot / Math.PI)), teile = [];
      for (let i = 0; i < np; i++) {
        const w0 = tot * i / np, s = stueck(w0, tot / np + (i < np - 1 ? 0.02 : 0));   // Stücke überlappen etwas
        if (!s) return false;
        teile.push(pr.concave ? s : keep(s.trimByPlane([0, 0, 1], E.z)));
      }
      if (pr.concave) for (const q of [A, E]) teile.push(keep(toolBody(pr).translate([q.x, q.y, q.z])));
      else {
        // hinter dem oberen Ende: dort schneidet das schon tiefer stehende Werkzeug noch unter der Anfangslage
        const w = arc.r <= pr.R ? Math.PI : Math.min(Math.PI, 2 * Math.asin(Math.min(1, pr.R / arc.r)));
        const s = stueck(-w, w + 0.02), zyl = keep(keep(Manifold.cylinder(pr.lc + A.z - E.z + 2 * g * w + 1, pr.R, pr.R, pr.n)).translate([A.x, A.y, E.z]));
        if (!s) return false;
        teile.push(keep(keep(s.intersect(zyl)).trimByPlane([0, 0, 1], E.z)));
        for (const q of [A, E]) teile.push(keep(Manifold.hull(pr.all.map(([X, Y, Z]) => [q.x + X, q.y + Y, q.z + Z]))));
      }
      cur.parts.push(...teile);
      return true;
    }

    for (const m of moves) {
      if (m.tool < 0 || !prof[m.tool]) continue;
      const pr = prof[m.tool], R = pr.R, p = m.pts;
      if (!cur || cur.tool !== m.tool) { flushFlat(); cur = { tool: m.tool, parts: [], flat: new Map() }; groups.push(cur); }
      // nicht im Rohteilbereich → überspringen
      let zmin = Infinity, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const q of p) { zmin = Math.min(zmin, q.z); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const ax = m.frame && m.frame.axis && m.frame.axis[2] < 1 - 1e-9 ? m.frame.axis : null;
      const reach = ax ? pr.lc + R : R;
      if (!ax && zmin >= H - 1e-9) continue;
      if (x1 + reach <= bb.x0 || x0 - reach >= bb.x1 || y1 + reach <= bb.y0 || y0 - reach >= bb.y1) continue;
      if (ax && zmin - pr.lc >= H) continue;

      if (ax) {
        // geschwenktes Werkzeug: Ringe in der Werkzeugebene
        const w = ax, t = Math.abs(w[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
        let u = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]];
        const ul = Math.hypot(...u); u = u.map(v => v / ul);
        const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
        const place = (q) => pr.all.map(([X, Y, Z]) => [q.x + X * u[0] + Y * v[0] + Z * w[0], q.y + X * u[1] + Y * v[1] + Z * w[1], q.z + X * u[2] + Y * v[2] + Z * w[2]]);
        const pt = thin(p, 0.02);
        for (let k = 0; k + 1 < pt.length; k++) hull(place(pt[k]).concat(place(pt[k + 1])));
        continue;
      }
      const planar = p.every(q => Math.abs(q.z - p[0].z) < 1e-6);
      if (!planar && p.length > 2) {
        const arc = arcOf(p);
        if (arc && arc.r > 1e-3 && schraube(pr, arc, p[0], p[p.length - 1])) continue;
      }
      if (!planar) {
        // senkrecht / schräg / Schraubenlinie: ganzes Werkzeug je Sehne
        const pt = thin(p, 0.02);
        for (let k = 0; k + 1 < pt.length; k++) sweep(pr, pr.all, pt[k], pt[k + 1]);
        continue;
      }
      const z = p[0].z;
      // zylindrischer Teil: Langlöcher in 2D
      if (pr.lc - pr.hc > 1e-6) {
        for (let k = 0; k + 1 < p.length; k++) {
          const a = p[k], b = p[k + 1];
          addFlat(z, Math.hypot(b.x - a.x, b.y - a.y) < 1e-9 ? circ(a.x, a.y, R, pr.n) : keep(CrossSection.hull([circ(a.x, a.y, R, pr.n), circ(b.x, b.y, R, pr.n)])));
        }
      }
      if (!pr.low) continue;
      // unterer Teil (Spitze, Kugel, Fase)
      const arc = arcOf(p);
      const full = arc && Math.abs(arc.sw) > 2 * Math.PI - 1e-6;
      if (arc && arc.r > 1e-3 && Math.abs(arc.sw) > 1e-6) {
        if (full) arc.sw = Math.sign(arc.sw) * 2 * Math.PI;
        const poly = section(pr.lower, arc.r);
        const deg = Math.abs(arc.sw) * 180 / Math.PI;
        const n = Math.max(3, Math.ceil(segs(arc.r + R, 64, 2048) * deg / 360));
        const rev = keep(Manifold.revolve([poly], Math.ceil(n * 360 / deg), deg));
        const start = (arc.sw > 0 ? arc.a0 : arc.a0 + arc.sw) * 180 / Math.PI;
        cur.parts.push(keep(keep(rev.rotate([0, 0, start])).translate([arc.cx, arc.cy, z])));
        sweep(pr, pr.low, p[0]); sweep(pr, pr.low, p[p.length - 1]);
      } else {
        const pt = thin(p, 0.01);
        for (let k = 0; k + 1 < pt.length; k++) sweep(pr, pr.low, pt[k], pt[k + 1]);
      }
    }
    flushFlat();

    // nur die Werkzeugkörper als ein Körper (Drehen, js/dreh/fertigteil.js); frei() gibt den Speicher zurück
    if (nurKoerper) {
      const teile = groups.flatMap(g => g.parts), leeren = () => { for (const o of garbage) { try { o.delete(); } catch (e) { /* bereits frei */ } } };
      if (!teile.length) { leeren(); return null; }
      return { koerper: keep(Manifold.union(teile)), frei: leeren };
    }

    // Rohteil minus Werkzeugkörper, gruppenweise (gleiches Werkzeug hintereinander)
    // Rohteilkörper: Quader, Zylinder (Rund) oder Prisma mit n Ecken (Vieleck, Flächen vorn und hinten parallel zu X)
    let part;
    const sh = S.shape;
    if (sh && sh.form === 'rund') part = keep(keep(Manifold.cylinder(S.H, sh.r, sh.r, segs(sh.r, 64, 360))).translate([S.x0 + sh.r, S.y0 + sh.r, 0]));
    else if (sh && sh.form === 'eck') {
      // Zylinder mit n Abschnitten: Ecke bei 0°; gedreht, damit eine Fläche vorn liegt (Ecke bei 90° + 180°/n)
      const rot = 90 + 180 / sh.n;
      part = keep(keep(keep(Manifold.cylinder(S.H, sh.R, sh.R, sh.n)).rotate([0, 0, rot])).translate([S.x0 + sh.L / 2, S.y0 + sh.B / 2, 0]));
    } else part = keep(keep(Manifold.cube([S.L, S.B, S.H])).translate([S.x0, S.y0, 0]));
    part = keep(part.asOriginal());
    const idTool = new Map([[part.originalID(), -1]]);
    for (const g of groups) {
      if (!g.parts.length) continue;
      const u = keep(keep(Manifold.union(g.parts)).asOriginal());
      idTool.set(u.originalID(), g.tool);
      part = keep(part.subtract(u));
    }
    // Normalen von Manifold (Flächennormalen aus den Ausgangskörpern → keine Ausreißer bei schmalen Dreiecken); Kanten > 30° bleiben scharf
    const shaded = keep(part.calculateNormals(0, 30));
    const mesh = shaded.getMesh();
    const nT = mesh.triVerts.length / 3, ttool = new Int16Array(nT);
    for (let r = 0; r + 1 < mesh.runIndex.length; r++) {
      const t = idTool.has(mesh.runOriginalID[r]) ? idTool.get(mesh.runOriginalID[r]) : -1;
      for (let i = mesh.runIndex[r] / 3; i < mesh.runIndex[r + 1] / 3; i++) ttool[i] = t;
    }
    const np = mesh.numProp, vp = mesh.vertProperties, nv = vp.length / np;
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) {
      pos[i * 3] = vp[i * np]; pos[i * 3 + 1] = vp[i * np + 1]; pos[i * 3 + 2] = vp[i * np + 2];
      const x = vp[i * np + 3], y = vp[i * np + 4], z = vp[i * np + 5], l = Math.hypot(x, y, z) || 1; nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l;
    }
    const res = { pos, nor, tri: new Uint32Array(mesh.triVerts), tool: ttool, volume: part.volume() };
    for (const o of garbage) { try { o.delete(); } catch (e) { /* bereits frei */ } }
    return res;
  }

  /* Netz zum Zeichnen: Eckpunkte nur dort trennen, wo verschiedene Werkzeuge aneinanderstoßen (Farbgrenzen scharf);
     die Normalen sind schon an Knickkanten getrennt */
  function shade({ pos, nor, tri, tool }) {
    const map = new Map(), oPos = [], oNor = [], oTool = [], idx = new Uint32Array(tri.length);
    for (let i = 0; i < tri.length; i++) {
      const v = tri[i], t = tool[(i / 3) | 0], key = v * 1024 + t + 1;
      let o = map.get(key);
      if (o === undefined) {
        o = oPos.length / 3; map.set(key, o);
        oPos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); oNor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); oTool.push(t);
      }
      idx[i] = o;
    }
    return { pos: new Float32Array(oPos), nor: new Float32Array(oNor), tool: new Int16Array(oTool), idx };
  }

  /* Binäre STL-Datei (Millimeter) */
  function stl(mesh, name = 'Fertigteil') {
    const { pos, tri } = mesh, nT = tri.length / 3;
    const buf = new ArrayBuffer(84 + nT * 50), dv = new DataView(buf);
    const head = ('CNC-Lab ' + name).slice(0, 79);
    for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 0x7f);
    dv.setUint32(80, nT, true);
    let o = 84;
    for (let t = 0; t < nT; t++) {
      const a = tri[t * 3] * 3, b = tri[t * 3 + 1] * 3, c = tri[t * 3 + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      for (const q of [x, y, z]) { dv.setFloat32(o, q, true); o += 4; }
      for (const i of [a, b, c]) for (let k = 0; k < 3; k++) { dv.setFloat32(o, pos[i + k], true); o += 4; }
      dv.setUint16(o, 0, true); o += 2;
    }
    return buf;
  }

  /* Bibliothek Manifold beim ersten Bedarf laden (Browser) */
  let lib = null;
  function laden() {
    if (!lib) {
      lib = new Promise((res, rej) => {
        if (self.ManifoldModule) return res();
        const sc = document.createElement('script');
        sc.src = 'js/lib/manifold.js'; sc.onload = () => res(); sc.onerror = () => rej(new Error('Die Datei js/lib/manifold.js wurde nicht gefunden.'));
        document.head.appendChild(sc);
      }).then(async () => {
        const b = atob(self.MANIFOLD_WASM_B64), u = new Uint8Array(b.length);
        for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
        const w = await self.ManifoldModule({ wasmBinary: u });
        w.setup();
        return w;
      });
      lib.catch(() => { lib = null; });
    }
    return lib;
  }

  return { build, shade, stl, laden };
});
