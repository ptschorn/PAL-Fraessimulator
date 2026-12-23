/* ===== CNC-Lab Drehen: Fertigteil exakt berechnen („Bauteil herausnehmen“) =====
   Gedrehtes: jede Bewegung als Fläche im Halbschnitt (Hülle der Schneidenform) vom Rohteil abziehen, Ergebnis um die Achse drehen.
   Gewinde: das Profil der Gewindeplatte läuft als Schraubenkörper um die Achse; alle Schnitte (Zustellungen) zusammen in einem Körper.
   Gefrästes: Körper der angetriebenen Werkzeuge aus js/fertigteil.js (wie beim Fräsen) davon abziehen.
   Ergebnis wie dort: { pos, nor, tri, volume } in Werkstückkoordinaten (x, y, z = Drehachse, Maschine), dazu halb = Halbschnitt y < 0. */
const DFT = (() => {
  'use strict';
  const FUGE = 0.006, RAD = Math.PI / 180;

  /* Mantelfläche: kurze Bogenstücke zu Sehnen zusammenfassen (Abweichung ≤ 0,004 mm, höchstens 3° Drehung) – viele fast
     deckungsgleiche Körper machen die Rechnung langsam und die Wände unruhig */
  function straffen(moves) {
    const out = []; let zug = null;
    for (const m of moves) {
      const f = m.fr, eben = f && f.R && (m.kind === 'G2' || m.kind === 'G3') && Math.abs(f.p[0] - f.q[0]) < 1e-9;
      if (eben && zug && zug.kind === m.kind && zug.line === m.line && Math.hypot(...f.p.map((v, i) => v - zug.fr.q[i])) < 1e-6) {
        const a = zug.fr.p, b = f.q, dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dy, dz);
        if (Math.abs(dy) / f.R < 3 * RAD && L > 1e-9 && [...zug.pkt, f.p].every(q => Math.abs((q[1] - a[1]) * dz - (q[2] - a[2]) * dy) / L <= 0.004)) { zug.pkt.push(f.p); zug.fr = { ...zug.fr, q: b }; continue; }
      }
      const n = eben ? { ...m, pkt: [] } : m; out.push(n); zug = eben ? n : null;
    }
    return out;
  }

  function build(wasm, { moves, tools, stock }) {
    const { Manifold, CrossSection } = wasm, muell = [], keep = o => { muell.push(o); return o; }, frei = [];
    const formen = {}, form = n => formen[n] || (formen[n] = DREH.toolShape(tools[n])), at = (f, p) => f.map(q => ({ z: q.z + p.z, r: q.r + p.r }));
    // Halbschnitt mit Achsen (r, z); convex() läuft in (z, r) links herum, hier also umgekehrt
    const flaeche = pts => { const h = DREH.convex(pts); return h.length < 3 ? null : keep(new CrossSection([h.map(q => [q.r, q.z]).reverse()], 'Positive')); };
    const R = stock.D / 2, ri = (stock.di || 0) / 2, z0 = -stock.E, z1 = stock.L - stock.E;
    let mat = keep(new CrossSection([[[ri, z0], [R, z0], [R, z1], [ri, z1]]], 'Positive')), weg = [], koerper = [], gruppe = null;

    /* Gewinde: Achsschnitt (r, z) aller Zustellungen um die Achse schrauben */
    let gaenge = [];
    const gewinde = () => {
      for (const g of gaenge) {
        const f = form(g.tool), innen = Math.max(...f.map(q => q.r)) < 1e-6, sg = innen ? -1 : 1, spitze = sg * Math.min(...g.lagen.map(l => sg * l.r));
        const voll = keep(CrossSection.union(g.lagen.map(l => flaeche(at(f, { z: l.z - g.a.z, r: l.r })))));
        // höher als knapp eine Steigung breit darf der Schnitt nicht werden, sonst überlappen die Gänge
        const bis = h => { const r = spitze + sg * h, k = 1e3; return keep(voll.intersect(keep(new CrossSection([innen ? [[r, -k], [k, -k], [k, k], [r, k]] : [[-k, -k], [r, -k], [r, k], [-k, k]]], 'Positive')))); };
        const breite = c => { const b = c.bounds(); return b.max[1] - b.min[1]; };
        let lo = 0, hi = 20; for (let i = 0; i < 24; i++) { const h = (lo + hi) / 2; if (breite(bis(h)) < 0.97 * g.pitch) lo = h; else hi = h; }
        // darüber nimmt die Platte alles weg: das gehört ins Drehprofil
        const kappe = spitze + sg * lo;
        for (const l of g.lagen) {
          const e = { z: l.z + g.L, r: l.r + g.b.r - g.a.r }, h = flaeche(at(f, l).concat(at(f, e))); if (!h) continue;
          const dr = g.b.r - g.a.r, k = 1e3, za = g.a.z - k * Math.sign(g.L), ra = kappe - dr * k / Math.abs(g.L), zb = g.a.z + k * Math.sign(g.L), rb = kappe + dr * k / Math.abs(g.L);
          let q = [[ra, za], [rb, zb], [sg * 2 * k + rb, zb], [sg * 2 * k + ra, za]]; const A = q.reduce((s, p, i) => { const n = q[(i + 1) % 4]; return s + p[0] * n[1] - n[0] * p[1]; }, 0); if (A < 0) q = q.reverse();
          weg.push(keep(h.intersect(keep(new CrossSection([q], 'Positive')))));
        }
        const schnitt = keep(bis(lo).simplify(0.002)).toPolygons(), N = 128, um = Math.abs(g.L) / g.pitch, n = Math.ceil(um * N), dreh = (g.rechts ? 1 : -1) * Math.sign(g.L) * 2 * Math.PI * um;
        for (const poly of schnitt) {
          const s = poly.map(p => [p[0], p[1]]), M = s.length, vp = new Float32Array((n + 1) * M * 3), tv = [];
          for (let k = 0; k <= n; k++) { const t = k / n, w = dreh * t, dr = (g.b.r - g.a.r) * t, z = g.a.z + g.L * t; for (let i = 0; i < M; i++) { const o = 3 * (k * M + i), r = Math.max(1e-3, s[i][0] + dr); vp[o] = r * Math.cos(w); vp[o + 1] = r * Math.sin(w); vp[o + 2] = z + s[i][1]; } }
          for (let k = 0; k < n; k++) for (let i = 0; i < M; i++) { const a = k * M + i, b = k * M + (i + 1) % M; tv.push(a, b, b + M, a, b + M, a + M); }
          // Deckel an Anfang und Ende; triangulate läuft wie das Vieleck (links herum), am Anfang also umgekehrt
          for (const [x, y, z] of wasm.triangulate([s])) { tv.push(x, z, y); const o = n * M; tv.push(o + x, o + y, o + z); }
          let vol = 0; for (let t = 0; t < tv.length; t += 3) { const [A, B, C] = [tv[t] * 3, tv[t + 1] * 3, tv[t + 2] * 3]; vol += vp[A] * (vp[B + 1] * vp[C + 2] - vp[B + 2] * vp[C + 1]) - vp[A + 1] * (vp[B] * vp[C + 2] - vp[B + 2] * vp[C]) + vp[A + 2] * (vp[B] * vp[C + 1] - vp[B + 1] * vp[C]); }
          if (vol < 0) for (let t = 0; t < tv.length; t += 3) { const x = tv[t + 1]; tv[t + 1] = tv[t + 2]; tv[t + 2] = x; }
          const s3 = keep(new Manifold(new wasm.Mesh({ numProp: 3, vertProperties: vp, triVerts: new Uint32Array(tv) })));
          if (s3.isEmpty()) throw new Error('Gewindekörper ist nicht geschlossen');
          koerper.push(s3);
        }
      }
      gaenge = [];
    };
    const drehen = () => {
      if (!weg.length) return;
      // hauchdünne Reste zwischen sich berührenden Schnitten schließen (hin und zurück versetzen)
      const u = keep(keep(keep(CrossSection.union(weg)).offset(FUGE, 'Miter')).offset(-FUGE, 'Miter'));
      mat = keep(mat.subtract(u)); weg = [];
    };
    /* angetriebene Werkzeuge: Bewegungen gleicher Ebene sammeln und im System der Ebene rechnen (Werkzeugachse = z) */
    const antrieb = {}, werkzeug = n => {
      if (!antrieb[n]) { const a = DREH.antrieb(tools[n]); antrieb[n] = { type: a.art, D: 2 * a.R, rc: a.art === 'ball' ? a.R : 0, angle: a.halb ? 2 * a.halb / RAD : 118, tipD: 0, lc: a.kegel + a.L, L: a.kegel + a.L + 10, z: 2 }; }
      return antrieb[n];
    };
    const fraesen = () => {
      if (!gruppe) return;
      const { e, c, zuege } = gruppe; gruppe = null;
      const nr = [...new Set(zuege.map(z => z.tool))], gross = 1e4;
      const b = PAL_FT.build(wasm, {
        moves: zuege.map(z => ({ ...z, tool: nr.indexOf(z.tool) })), tools: nr.map(werkzeug), outline: PAL.toolOutline, nurKoerper: true,
        stock: { x0: -gross, y0: -gross, L: 2 * gross, B: 2 * gross, H: gross }
      });
      if (!b) return;
      frei.push(b.frei);
      // G19: (y, z, x) → (x, y, z); danach um die Drehlage c drehen
      const k = e === 17 ? b.koerper : keep(b.koerper.transform([0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1]));
      koerper.push(keep(k.rotate([0, 0, c])));
    };
    // Mantelfläche: das Werkstück dreht unter dem Werkzeug – Hülle aus Anfangs- und Endlage je Stück (höchstens 3°)
    const ringe = {}, ring = n => {
      if (!ringe[n]) {
        const o = []; const P = PAL.toolOutline(werkzeug(n)).filter(p => p.part === 'cut');
        for (const p of P) { const N = p.r < 1e-9 ? 1 : 96; for (let i = 0; i < N; i++) o.push([p.r * Math.cos(2 * Math.PI * i / N), p.r * Math.sin(2 * Math.PI * i / N), p.z]); }
        ringe[n] = o;
      }
      return ringe[n];
    };
    let mantel = new Map();
    const lage = (n, fr, p) => { const w = DFR.winkel(fr, p) * RAD, co = Math.cos(w), si = Math.sin(w); return ring(n).map(([u, v, h]) => [(p[0] + h) * co - u * si, (p[0] + h) * si + u * co, p[2] + v]); };

    const mantelFertig = () => {
      const teile = [...mantel.values()].map(({ n, fr, p, q }) => keep(Manifold.hull(q ? lage(n, fr, p).concat(lage(n, fr, q)) : lage(n, fr, p))));
      if (teile.length) koerper.push(keep(Manifold.union(teile)));
      mantel = new Map();
    };

    for (const m of straffen(moves)) {
      if (m.um) {                                              // umspannen: abgestochene Reste fallen weg, dann wenden
        gewinde(); drehen(); fraesen(); mantelFertig();
        const teile = mat.decompose().map(keep); if (teile.length > 1) mat = teile.reduce((a, b) => (b.bounds().max[1] > a.bounds().max[1] ? b : a));
        mat = keep(keep(mat.mirror([0, 1])).translate([0, m.um.k]));
        koerper = koerper.map(k => keep(keep(k.rotate([0, 180, 0])).translate([0, 0, m.um.k])));
        continue;
      }
      if (!m.tool || m.kind === 'G4') continue;
      if (m.fr) {
        const f = m.fr;
        if (f.e === 19 && Math.min(f.p[0], f.q[0]) > R + 1) continue;
        if (f.R) {
          // Das Werkzeug reicht nach außen: von gleichen Wegen in verschiedenen Tiefen zählt nur der tiefste
          const [p, q] = [f.p, f.q].map(v => v.map(x => Math.round(x * 1e4) / 1e4)), tief = Math.min(p[0], q[0]), eben = Math.abs(p[0] - q[0]) < 1e-6, punkt = p[1] === q[1] && p[2] === q[2];
          const paar = [p.slice(1).join(), q.slice(1).join()].sort().join('|'), k = [m.tool, f.R, f.c, eben || punkt ? paar : 'schräg' + mantel.size].join(';'), alt = mantel.get(k);
          if (!alt || tief < alt.tief) mantel.set(k, { tief, n: m.tool, fr: f, p: eben || !punkt ? f.p : [tief, f.p[1], f.p[2]], q: eben || !punkt ? f.q : null });
          continue;
        }
        if (gruppe && (gruppe.e !== f.e || gruppe.c !== f.c)) fraesen();
        if (!gruppe) gruppe = { e: f.e, c: f.c, zuege: [] };
        const pt = p => (f.e === 17 ? { x: p[0], y: p[1], z: p[2] } : { x: p[1], y: p[2], z: p[0] }), a = pt(f.p), b = pt(f.q), l = gruppe.zuege[gruppe.zuege.length - 1], v = l && l.pts[l.pts.length - 1];
        const bogen = m.kind === 'G2' || m.kind === 'G3';
        // Stücke eines Bogens wieder zusammensetzen
        if (l && bogen && l.kind === m.kind && l.line === m.line && l.tool === m.tool && Math.hypot(v.x - a.x, v.y - a.y, v.z - a.z) < 1e-6) l.pts.push(b);
        else gruppe.zuege.push({ kind: m.kind, line: m.line, tool: m.tool, pts: [a, b] });
        continue;
      }
      const s = tools[m.tool] && form(m.tool); if (!s || s.length < 3) continue;
      if (m.pitch) {
        const L = m.b.z - m.a.z, rechts = (m.spin !== 4) === (L < 0); if (Math.abs(L) < 1e-9) continue;
        // Zustellungen desselben Gewindes gehören zusammen; der Start ist mit der Spindel gekoppelt (gleicher Drehwinkel bei a)
        const g = gaenge.find(g => g.tool === m.tool && g.pitch === m.pitch && g.rechts === rechts && Math.abs(g.a.z - m.a.z) < m.pitch / 2 && Math.abs(g.L - L) < m.pitch / 2 && Math.abs(g.b.r - g.a.r - m.b.r + m.a.r) < 1e-6);
        const lagen = { z: m.a.z, r: m.a.r }; if (g) g.lagen.push(lagen); else gaenge.push({ tool: m.tool, pitch: m.pitch, rechts, a: m.a, b: m.b, L, lagen: [lagen] });
      } else {
        if (Math.min(m.a.r, m.b.r) + Math.min(...s.map(q => q.r)) > R + 0.01) continue;
        const f = flaeche(at(s, m.a).concat(at(s, m.b))); if (f) weg.push(f);
      }
    }
    gewinde(); drehen(); fraesen(); mantelFertig();
    // nur r ≥ 0; danach drehen (Manifold dreht um die y-Achse der Fläche, das Ergebnis steht auf z)
    const halb = keep(mat.simplify(0.0015));
    let teil = keep(Manifold.revolve(halb, 256));
    if (koerper.length) teil = keep(teil.subtract(keep(Manifold.union(koerper))));
    const netz = k => {
      const g = keep(k.calculateNormals(0, 16)).getMesh(), np = g.numProp, vp = g.vertProperties, n = vp.length / np, pos = new Float32Array(3 * n), nor = new Float32Array(3 * n);
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { pos[3 * i + j] = vp[i * np + j]; nor[3 * i + j] = vp[i * np + 3 + j]; }
      return { pos, nor, tri: new Uint32Array(g.triVerts) };
    };
    const res = { ...netz(teil), volume: teil.volume(), halb: netz(keep(teil.trimByPlane([0, -1, 0], 0))) };
    for (const f of frei) f();
    for (const o of muell) { try { o.delete(); } catch (e) { /* bereits frei */ } }
    return res;
  }

  /* Dreiecke einzeln für die Anzeige: Achsen (z, x, y) wie in js/dreh/ansicht.js */
  function dreiecke({ pos, nor, tri }) {
    const n = tri.length, p = new Float32Array(3 * n), q = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) { const v = 3 * tri[i], o = 3 * i; p[o] = pos[v + 2]; p[o + 1] = pos[v]; p[o + 2] = pos[v + 1]; q[o] = nor[v + 2]; q[o + 1] = nor[v]; q[o + 2] = nor[v + 1]; }
    return { pos: p, nor: q };
  }
  /* erster Treffer eines Strahls (Ursprung o, Richtung d) mit den Dreiecken: Entfernung oder null */
  function treffer(p, o, d) {
    let best = Infinity;
    for (let i = 0; i < p.length; i += 9) {
      const e1x = p[i + 3] - p[i], e1y = p[i + 4] - p[i + 1], e1z = p[i + 5] - p[i + 2], e2x = p[i + 6] - p[i], e2y = p[i + 7] - p[i + 1], e2z = p[i + 8] - p[i + 2];
      const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-14) continue;
      const tx = o[0] - p[i], ty = o[1] - p[i + 1], tz = o[2] - p[i + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < -1e-9 || u > 1 + 1e-9) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < -1e-9 || u + v > 1 + 1e-9) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) / det; if (t > 1e-6 && t < best) best = t;
    }
    return best < Infinity ? best : null;
  }
  return { build, dreiecke, treffer };
})();
if (typeof module !== 'undefined') module.exports = DFT;
