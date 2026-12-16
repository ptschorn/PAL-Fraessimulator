/* ===== Aufgaben-Baukasten: Projektaufgaben aus gewählten Bestandteilen =====
   Man wählt aus, was in der Aufgabe vorkommen soll (Kontur, Taschen, Bohrungen, Aufrufarten, Stufe).
   Daraus und aus einer Zufallszahl entsteht eine Aufgabe mit Zeichnung, Aufgabentext und Musterlösung.
   Die Aufgabennummer (z. B. „B1-3G7KX-2041“) enthält Auswahl und Zufallszahl:
   dieselbe Nummer ergibt immer dieselbe Aufgabe. Format B1 – an der Erzeugung nichts ändern, was
   bestehende Nummern verändert (tests/test-baukasten.js prüft feste Nummern).
   Rohteil 100 × 80 × 20, Werkstücknullpunkt G54 links vorne oben. Die Befehlsübungen bleiben unverändert. */
const BAUKASTEN = (() => {
  const G = (typeof GEN !== 'undefined' ? GEN : require('./generator.js'));
  const { rng, buildContour, segCode, reverse, rotate, arcR, polyOf, inside, distPoly } = G.intern;
  const n = G.n, nd = G.nd, ST = { L: 100, B: 80, H: 20 };

  /* ---------- Auswahl ---------- */
  const KONTUR = [['', 'keine'], ['nut', 'Nut entlang einer Kontur (ohne Radiuskorrektur)'], ['zapfen', 'Zapfen – Außenkontur mit G41/G42']];
  const BOHREN = [['', 'keine'], ['G81', 'G81 Bohren'], ['G82', 'G82 Tiefbohren mit Spanbruch'], ['G83', 'G83 Tiefbohren mit Entspanen']];
  const AUFRUFE = [['G79', 'G79 einzelne Position'], ['G76', 'G76 mehrfach auf einer Geraden'], ['G77', 'G77 mehrfach auf einem Teilkreis'], ['G78', 'G78 Position polar']];
  const STUFEN = [[1, 'leicht – alle Positionen in einer Tabelle'], [2, 'mittel – Lochbilder mit ihren Kenngrößen'], [3, 'schwer – krumme Maße, mehr Formelemente']];
  const DEF = { kontur: 'zapfen', boegen: true, aussp: false, g72: true, g73: false, bohren: 'G81', zentr: false, calls: ['G79', 'G77'], stufe: 2, kopf: true };

  /* ---------- Nummer: Format B1-FFFFC-SSSS (F Auswahl, C Prüfzeichen, S Zufallszahl) ---------- */
  const A32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';            // ohne I, L, O, U
  function bits(o) {
    let v = 0;
    v |= ['', 'nut', 'zapfen'].indexOf(o.kontur || '') & 3;
    if (o.boegen) v |= 1 << 2;
    if (o.aussp) v |= 1 << 3;
    if (o.g72) v |= 1 << 4;
    if (o.g73) v |= 1 << 5;
    v |= (['', 'G81', 'G82', 'G83'].indexOf(o.bohren || '') & 3) << 6;
    if (o.zentr) v |= 1 << 8;
    ['G79', 'G76', 'G77', 'G78'].forEach((c, i) => { if ((o.calls || []).includes(c)) v |= 1 << (9 + i); });
    v |= ((o.stufe || 1) & 3) << 13;
    if (o.kopf) v |= 1 << 15;
    return v;
  }
  function unbits(v) {
    return {
      kontur: ['', 'nut', 'zapfen', ''][v & 3], boegen: !!(v & 4), aussp: !!(v & 8), g72: !!(v & 16), g73: !!(v & 32),
      bohren: ['', 'G81', 'G82', 'G83'][(v >> 6) & 3], zentr: !!(v & 256),
      calls: ['G79', 'G76', 'G77', 'G78'].filter((c, i) => v & (1 << (9 + i))), stufe: Math.max(1, (v >> 13) & 3), kopf: !!(v & (1 << 15))
    };
  }
  // Prüfzeichen: jede Stelle mit eigenem ungeraden Gewicht – ein vertipptes Zeichen fällt immer auf
  const check32 = (v, seed) => {
    let f = ''; for (let i = 3; i >= 0; i--) f += A32[(v >> (5 * i)) & 31];
    const s = f + String(seed).padStart(4, '0');
    let sum = 7; for (let i = 0; i < s.length; i++) sum += A32.indexOf(s[i]) * (2 * i + 1);
    return A32[sum % 32];
  };
  function codeOf(o, seed) {
    const v = bits(o);
    let f = ''; for (let i = 3; i >= 0; i--) f += A32[(v >> (5 * i)) & 31];
    return `B1-${f}${check32(v, seed)}-${String(seed).padStart(4, '0')}`;
  }
  function parse(code) {
    const s = String(code || '').toUpperCase().replace(/\s+/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    const m = /^B1-?([0-9A-Z]{4})([0-9A-Z])-?(\d{1,4})$/.exec(s);
    if (!m) return null;
    let v = 0; for (const ch of m[1]) { const k = A32.indexOf(ch); if (k < 0) return null; v = v * 32 + k; }
    const seed = +m[3];
    if (check32(v, seed) !== m[2]) return null;
    return { o: unbits(v), seed };
  }
  function valid(o) {
    const errs = [];
    if (!o.kontur && !o.g72 && !o.g73 && !o.bohren) errs.push('Wähle mindestens eine Kontur, eine Tasche oder Bohrungen.');
    if ((o.g72 || o.g73 || o.bohren) && !(o.calls || []).length) errs.push('Wähle mindestens eine Aufrufart für Taschen und Bohrungen.');
    if (o.zentr && !o.bohren) errs.push('Zentrieren gibt es nur zusammen mit Bohrungen.');
    if (o.aussp && !o.kontur) errs.push('Aussparungen gibt es nur mit einer Kontur.');
    if (o.boegen && !o.kontur) errs.push('Kreisbögen gehören zur Kontur – wähle eine Kontur.');
    return errs;
  }

  const TOOLS = {
    T1: { h: 'T1 M6 (SCHAFTFRAESER D10)', s: 'S3000 F300 M3', t: 'T1 Schaftfräser Ø10 (S3000, F300)' },
    T2: { h: 'T2 M6 (SPIRALBOHRER D8)', s: 'S2000 F150 M3', t: 'T2 Spiralbohrer Ø8 (S2000, F150)' },
    T7: { h: 'T7 M6 (NC-ANBOHRER D10)', s: 'S2500 F120 M3', t: 'T7 NC-Anbohrer Ø10 (S2500, F120)' }
  };
  const CALLTXT = { G79: 'G79 (einzelne Position)', G76: 'G76 (Positionen auf einer Geraden)', G77: 'G77 (Teilkreis)', G78: 'G78 (Polarkoordinaten)' };

  /* ---------- Aufgabe erzeugen ---------- */
  function make(code) {
    const p = typeof code === 'string' ? parse(code) : code;
    if (!p) throw new Error('Ungültige Aufgabennummer');
    const { o, seed } = p;
    const errs = valid(o); if (errs.length) throw new Error(errs.join(' '));
    const R = rng(seed * 104729 + bits(o) * 7919 + 1);
    for (let tries = 0; tries < 30; tries++) {
      const t = attempt(R, o);
      if (t) { t.code = codeOf(o, seed); t.o = o; t.seed = seed; return t; }
    }
    throw new Error('Mit dieser Auswahl passt nicht alles auf das Rohteil – bitte neu würfeln oder weniger auswählen.');
  }
  /* zufällige, erzeugbare Nummer zur Auswahl (Neu würfeln) */
  function roll(o, start) {
    let seed = start ?? (1000 + Math.floor(Math.random() * 9000));
    for (let k = 0; k < 60; k++, seed = (seed % 9999) + 1) {
      try { return make({ o, seed }); } catch (e) { if (/Ungültig|Wähle|gibt es nur|gehören/.test(e.message)) throw e; }
    }
    throw new Error('Mit dieser Auswahl passt nicht alles auf das Rohteil – bitte weniger auswählen.');
  }

  function attempt(R, o) {
    const lv = o.stufe, grid = lv === 3 ? 1 : 5;
    const lines = [], notes = [], need = [], table = [], pts = [], dims = [], refs = [];
    let curTool = null, P = null, kind = '', cseg = null;
    const tool = T => { if (curTool === T) return; lines.push(TOOLS[T].h, TOOLS[T].s); curTool = T; };
    const occ = [];
    let allowed = (x, y, r) => x - r >= 6 && y - r >= 6 && x + r <= ST.L - 6 && y + r <= ST.B - 6;

    /* --- Kontur --- */
    if (o.kontur) {
      const zap = o.kontur === 'zapfen';
      const oc = zap ? {
        grid, gap: 8, box: [[10, 18], [82, 90], [8, 14], [66, 72]],
        corner: o.boegen ? ['sharp', 'chamfer', 'round', 'round'] : ['sharp', 'chamfer'], fillet: o.boegen ? 6 : 0,
        cham: lv === 3 ? [6, 8, 12] : [5, 10], rad: lv === 3 ? [6, 8, 12] : [5, 10, 15], hrad: [10],
        stepA: [15], stepB: [10], edgeN: o.aussp ? [1, lv === 3 ? 2 : 1] : [0, 0],
        edge: o.boegen ? ['cnotch', 'rnotch'] : ['rnotch'], crad: [8, 10, 12], ew: [16, 20], eh: [8, 10]
      } : {
        grid, gap: 6, box: !(o.g72 || o.g73 || o.bohren) ? [[12, 22], [78, 88], [10, 18], [62, 70]] : R() < 0.5 ? [[6, 10], [38, 46], [8, 12], [60, 72]] : [[54, 62], [90, 94], [8, 12], [60, 72]],
        corner: o.boegen ? (lv === 1 ? ['round', 'round', 'sharp', 'chamfer'] : ['round', 'hollow', 'chamfer', 'sharp', 'round']) : (lv === 1 ? ['sharp', 'sharp', 'chamfer'] : ['sharp', 'chamfer', 'step', 'chamfer']),
        cham: lv === 3 ? [4, 6, 7, 8, 12] : [5, 10], rad: lv === 3 ? [6, 8, 12, 14] : [5, 10, 15], hrad: lv === 3 ? [6, 8, 10] : [5, 10],
        stepA: lv === 3 ? [8, 12, 14] : [10, 15], stepB: lv === 3 ? [6, 8, 10] : [5, 10],
        edgeN: o.aussp ? [1, lv === 3 ? 2 : 1] : [0, 0],
        edge: o.boegen ? ['cnotch', 'rnotch'] : (lv === 3 ? ['vnotch', 'rnotch'] : ['rnotch']),
        crad: lv === 3 ? [6, 8, 9, 12] : [5, 10], ew: lv === 3 ? [12, 14, 16] : [10, 15, 20], eh: lv === 3 ? [6, 7, 9] : [5, 10]
      };
      if (!oc.fillet) delete oc.fillet;
      let segs;
      try { segs = buildContour(R, oc).segs; } catch (e) { return null; }
      if (o.boegen && !segs.some(s => s.arc)) return null;
      P = polyOf(segs, 1);
      if (zap) {
        // Gleichlauf bei M3: außen im Uhrzeigersinn mit G41 (Stufe 3 auch Gegenlauf mit G42)
        const gleich = lv < 3 || R() < 0.6, corr = gleich ? 'G41' : 'G42';
        if (gleich) segs = reverse(segs);
        let si = -1, best = 0;
        segs.forEach((s, i) => { const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); if (!s.arc && L >= 16 && L > best) { best = L; si = i; } });
        if (si < 0) return null;
        const s0 = segs[si];
        let M = [(s0.a[0] + s0.b[0]) / 2, (s0.a[1] + s0.b[1]) / 2]; M = [Math.round(M[0]), Math.round(M[1])];
        const tx = Math.sign(s0.b[0] - s0.a[0]), ty = Math.sign(s0.b[1] - s0.a[1]);
        const order = [{ a: M, b: s0.b, arc: null }].concat(rotate(segs, si).slice(1), [{ a: s0.a, b: M, arc: null }]);
        let nx = -ty, ny = tx; if (corr === 'G42') { nx = -nx; ny = -ny; }
        const dist = nx < 0 ? M[0] + 10 : nx > 0 ? ST.L - M[0] + 10 : ny < 0 ? M[1] + 10 : ST.B - M[1] + 10;
        const A = [M[0] + nx * dist, M[1] + ny * dist];
        const depth = lv === 1 ? 3 : lv === 2 ? 4 : 5;
        tool('T1');
        lines.push(`G0 X${n(A[0])} Y${n(A[1])} Z2`, `G1 Z-${depth} F150`, `${corr} G1 X${n(M[0])} Y${n(M[1])} F300`, ...segCode(order), `G40 G1 X${n(A[0])} Y${n(A[1])}`, 'G0 Z50');
        notes.push(`Zapfen: Außenkontur ${depth} mm tief im ${gleich ? 'Gleichlauf' : 'Gegenlauf'} (${corr}), einmal umfahren. Anfahren von A mit Radiuskorrektur, Abfahren mit G40 zurück zu A.`);
        need.push([`\\b${corr}\\b`, `Für den Zapfen im ${gleich ? 'Gleichlauf' : 'Gegenlauf'} brauchst du ${corr}.`], ['\\bG40\\b', 'Die Radiuskorrektur mit G40 abwählen.']);
        pts.push(['A', A[0], A[1]]); table.push(['A', A[0], A[1], 'Anfahrpunkt (außerhalb)']);
        // Taschen und Bohrungen nur auf dem Zapfen
        allowed = (x, y, r) => inside(P, x, y) && distPoly(P, x, y) >= r + 4;
        kind = 'zapfen'; refs.push('g4142'); cseg = rotate(segs, si);
      } else {
        const cw = R() < 0.5; if (cw) segs = reverse(segs);
        const starts = segs.map((s, i) => i).filter(i => !segs[i].arc);
        segs = rotate(segs, R.pick(starts));
        const S = segs[0].a;
        tool('T1');
        lines.push(`G0 X${n(S[0])} Y${n(S[1])} Z2`, 'G1 Z-2 F150', 'F300', ...segCode(segs), 'G0 Z50');
        notes.push(`Nut: Breite 10 mm (Fräsermitte auf der Konturlinie), 2 mm tief. Start bei P1, ${cw ? 'im Uhrzeigersinn' : 'gegen den Uhrzeigersinn'} bis zurück zu P1.`);
        allowed = (x, y, r) => x - r >= 6 && y - r >= 6 && x + r <= ST.L - 6 && y + r <= ST.B - 6 && distPoly(P, x, y) >= r + 8;
        kind = 'nut'; refs.push('g1'); cseg = segs;
      }
      // Konturpunkte (in Fahrtrichtung) und Mittelpunkte
      const cpts = [], ctr = [];
      const src = cseg;
      src.forEach((s, i) => { cpts.push(['P' + (i + 1), s.a[0], s.a[1]]); if (s.arc) ctr.push([s.arc.c[0], s.arc.c[1], arcR(s), s]); });
      cpts.forEach(q => { pts.push(q); table.push([q[0], q[1], q[2], '']); });
      ctr.forEach(([x, y, r], i) => { table.push(['M' + (i + 1), x, y, `Mittelpunkt R${nd(r)}`]); });
      for (const [cx, cy, r, s] of ctr) {
        const mx = (s.a[0] + s.b[0]) / 2, my = (s.a[1] + s.b[1]) / 2; let vx = mx - cx, vy = my - cy; const l = Math.hypot(vx, vy) || 1;
        dims.push([cx, cy, +n(cx + vx / l * r), +n(cy + vy / l * r), 0, 'R' + nd(r)]);
      }
      if (o.boegen) need.push(['\\bG[23]\\b', 'Für die Kreisbögen brauchst du G2 bzw. G3.']);
      if (o.boegen) refs.push('g2');
    }

    /* --- Taschen und Bohrungen --- */
    const free = (x, y, r) => allowed(x, y, r) && occ.every(([a, b, q]) => Math.hypot(a - x, b - y) >= q + r + 4);
    const feats = [];
    if (o.g72) { const L = R.pick(lv === 3 ? [14, 17, 18, 22] : [14, 16, 20]), B = R.pick([12, 14]), rn = 5, z = R.pick([3, 4, 5]);
      feats.push({ cyc: 'G72', tool: 'T1', r: Math.hypot(L, B) / 2, code: `G72 ZI-${z} LP${L} BP${B} RN${rn} D${n(z > 4 ? z / 2 : z)} V2`, txt: `Rechtecktasche (G72) ${L} × ${B}, Eckenradius ${rn}, ${z} mm tief` }); }
    if (o.g73) { const r = R.pick(lv === 3 ? [6, 7, 7.5, 9] : [6, 7, 8]), z = R.pick([3, 4, 5]);
      feats.push({ cyc: 'G73', tool: 'T1', r, code: `G73 ZI-${z} R${n(r)} D${n(z > 4 ? z / 2 : z)} V2`, txt: `Kreistasche (G73) Ø${nd(2 * r)}, ${z} mm tief` }); }
    let drill = null;
    if (o.bohren) {
      const z = R.pick([10, 12, 15]), za = lv === 3 && R() < 0.5, zs = za ? `ZA-${z}` : `ZI-${z}`;
      const code = o.bohren === 'G81' ? `G81 ${zs} V2 W5` : o.bohren === 'G82' ? `G82 ${zs} D4 V2 W5` : `G83 ${zs} D5 V2 W5`;
      const t = { G81: 'Bohrungen (G81)', G82: 'Bohrungen mit Spanbruch (G82, Zustellung 4 mm)', G83: 'Bohrungen mit Entspanen (G83, Zustellung 5 mm)' }[o.bohren];
      drill = { cyc: o.bohren, tool: 'T2', r: 4, code, txt: `${t} Ø8, ${z} mm tief`, drill: true };
      feats.push(drill);
    }
    // Aufrufe verteilen: Lochbilder (G76/G77) bevorzugt an die Bohrungen, Einzelpositionen an die Taschen
    const calls = (o.calls || []).slice();
    for (const f of feats) f.calls = [];
    if (feats.length) {
      const multi = calls.filter(c => c === 'G76' || c === 'G77'), single = calls.filter(c => c === 'G79' || c === 'G78');
      const pockets = feats.filter(f => !f.drill);
      for (const c of multi) (drill || pockets[R.int(0, pockets.length - 1)]).calls.push(c);
      single.forEach((c, i) => { const tg = pockets.length ? pockets[i % pockets.length] : drill; tg.calls.push(c); });
      for (const f of feats) if (!f.calls.length) f.calls.push(single.length ? R.pick(single) : R.pick(calls));
    }
    // Taschen mit vielen Aufrufen klein halten
    for (const f of feats) if (!f.drill && (f.calls.length >= 3 || f.calls.some(c => c === 'G76' || c === 'G77'))) {
      const z = /ZI-(\d+)/.exec(f.code)[1];
      if (f.cyc === 'G72') { f.r = Math.hypot(14, 12) / 2; f.code = `G72 ZI-${z} LP14 BP12 RN5 D${n(z > 4 ? z / 2 : z)} V2`; f.txt = `Rechtecktasche (G72) 14 × 12, Eckenradius 5, ${z} mm tief`; }
      else { f.r = 6; f.code = `G73 ZI-${z} R6 D${n(z > 4 ? z / 2 : z)} V2`; f.txt = `Kreistasche (G73) Ø12, ${z} mm tief`; }
    }
    // Platzieren: große zuerst
    const g = lv === 3 ? 1 : 5;
    const place = {
      G79: f => { const k = f.drill ? R.int(1, lv === 1 ? 2 : 3) : 1, out = [];
        for (let i = 0; i < k; i++) { let ok = false;
          for (let t = 0; t < 80 && !ok; t++) { const x = R.snap(6 + f.r, ST.L - 6 - f.r, g), y = R.snap(6 + f.r, ST.B - 6 - f.r, g); if (free(x, y, f.r)) { occ.push([x, y, f.r]); out.push([x, y]); ok = true; } }
          if (!ok) return null; }
        return { kind: 'G79', code: out.map(p => `G79 X${n(p[0])} Y${n(p[1])} Z0`), pts: out, desc: out.length === 1 ? `Position (${nd(out[0][0])} | ${nd(out[0][1])})` : `${out.length} einzelne Positionen` }; },
      G76: f => { const as = lv === 1 ? R.pick([0, 90]) : R.pick([0, 90, 30, 45, -30, 60]), o2 = f.drill ? R.int(3, 5) : 2, d = f.drill ? R.pick(lv === 3 ? [12, 13, 14, 16] : [10, 12, 15]) : g * Math.ceil((2 * f.r + 5) / g);
        const ux = Math.cos(as * Math.PI / 180), uy = Math.sin(as * Math.PI / 180);
        for (let t = 0; t < 120; t++) { const x = R.snap(8, ST.L - 8, g), y = R.snap(8, ST.B - 8, g), ps = [];
          for (let i = 0; i < o2; i++) ps.push([x + ux * d * i, y + uy * d * i]);
          if (ps.every(p => free(p[0], p[1], f.r))) { for (const p of ps) occ.push([p[0], p[1], f.r]);
            return { kind: 'G76', code: [`G76 X${n(x)} Y${n(y)} Z0 AS${n(as)} D${n(d)} O${o2}`], pts: ps, desc: `${o2} Positionen auf einer Geraden: Start (${nd(x)} | ${nd(y)}), Abstand ${nd(d)} mm, Winkel ${nd(as)}°` }; } }
        return null; },
      G77: f => { const o2 = f.drill ? R.pick([3, 4, 5, 6]) : 3, rr = f.drill ? R.pick(lv === 3 ? [14, 16, 18, 22] : [12, 15, 20]) : Math.max(12, Math.ceil((2 * f.r + 5) / (2 * Math.sin(Math.PI / 3)))), an = lv === 1 ? 0 : R.pick([0, 15, 30, 45, 90]), ai = 360 / o2;
        if (2 * rr * Math.sin(Math.PI / o2) < 2 * f.r + 4) return null;
        for (let t = 0; t < 120; t++) { const cx = R.snap(rr + 8, ST.L - rr - 8, g), cy = R.snap(rr + 8, ST.B - rr - 8, g), ps = [];
          for (let i = 0; i < o2; i++) { const a = (an + ai * i) * Math.PI / 180; ps.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
          if (ps.every(p => free(p[0], p[1], f.r))) { for (const p of ps) occ.push([p[0], p[1], f.r]);
            return { kind: 'G77', code: [`G77 IA${n(cx)} JA${n(cy)} R${n(rr)} AN${n(an)} AI${n(ai)} O${o2} Z0`], pts: ps, desc: `${o2} Positionen auf einem Teilkreis: Mitte (${nd(cx)} | ${nd(cy)}), Radius ${nd(rr)} mm, Startwinkel ${nd(an)}°, Teilung ${nd(ai)}°` }; } }
        return null; },
      G78: f => { for (let t = 0; t < 120; t++) { const cx = R.snap(15, ST.L - 15, g), cy = R.snap(15, ST.B - 15, g), rp = R.pick([15, 20, 25, 30]), ap = R.pick([30, 45, 60, 120, 135, 150, 210, 225, 315]);
          const x = cx + rp * Math.cos(ap * Math.PI / 180), y = cy + rp * Math.sin(ap * Math.PI / 180);
          if (free(x, y, f.r)) { occ.push([x, y, f.r]); return { kind: 'G78', code: [`G78 IA${n(cx)} JA${n(cy)} RP${n(rp)} AP${n(ap)} Z0`], pts: [[x, y]], pol: [cx, cy], desc: `Position polar: Pol (${nd(cx)} | ${nd(cy)}), Abstand ${nd(rp)} mm, Winkel ${nd(ap)}°` }; } }
        return null; }
    };
    const byR = feats.slice().sort((a, b) => b.r - a.r);
    for (const f of byR) { f.res = []; for (const c of f.calls) { const r = place[c](f); if (!r) return null; f.res.push(r); } }

    // Programm: Taschen mit T1, dann Zentrieren, dann Bohren
    let fi = 0;
    const tag = f => (f.drill ? 'B' : 'T');
    for (const f of feats.filter(x => !x.drill)) {
      tool('T1'); lines.push(f.code); for (const r of f.res) lines.push(...r.code); lines.push('G0 Z50');
      fi++; notes.push(`${f.txt}: ${f.res.map(r => r.desc).join('; ')}.`);
      refs.push(f.cyc.toLowerCase());
    }
    if (drill) {
      if (o.zentr) { tool('T7'); lines.push('G81 ZI-2 V2 W5'); for (const r of drill.res) lines.push(...r.code); lines.push('G0 Z50'); }
      tool('T2'); lines.push(drill.code); for (const r of drill.res) lines.push(...r.code); lines.push('G0 Z50');
      notes.push(`${o.zentr ? 'Alle Bohrungen zuerst mit dem NC-Anbohrer 2 mm tief zentrieren (G81). ' : ''}${drill.txt}: ${drill.res.map(r => r.desc).join('; ')}.`);
      refs.push(drill.cyc.toLowerCase());
    }
    lines.push('M30');
    for (const f of feats) {
      need.push([`\\b${f.cyc}\\b`, `Es fehlt der Zyklus ${f.cyc}.`]);
      let k = 0;
      for (const r of f.res) for (const p of r.pts) { k++; const nm = tag(f) + (f.drill ? '' : feats.indexOf(f) + 1) + (f.drill || r.pts.length > 1 || f.res.length > 1 ? (f.drill ? k : '.' + k) : '');
        pts.push([nm, p[0], p[1]]);
        if (lv === 1 || r.kind === 'G79') table.push([nm, p[0], p[1], `${f.cyc} – ${r.kind}`]); }
    }
    for (const c of calls) if (feats.some(f => f.res.some(r => r.kind === c))) need.push([`\\b${c}\\b`, `Verwende den Aufruf ${CALLTXT[c]}.`]);
    else return null;                                       // jede gewählte Aufrufart muss vorkommen
    refs.push(...[...new Set(feats.flatMap(f => f.res.map(r => r.kind)))].map(c => ({ G79: 'g79', G76: 'g76', G77: 'g77', G78: 'g78' }[c])));

    // Text
    const used = [...new Set([...(o.kontur ? ['T1'] : []), ...feats.map(f => f.tool), ...(o.zentr ? ['T7'] : [])])];
    const parts = [o.kontur === 'zapfen' ? 'Zapfen' : o.kontur === 'nut' ? 'Nut' : '', o.g72 ? 'Rechtecktasche' : '', o.g73 ? 'Kreistasche' : '', o.bohren ? 'Bohrungen' : ''].filter(Boolean);
    const title = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' und ' + parts[parts.length - 1] : parts[0];
    notes.push(`Werkzeuge: ${used.map(t => TOOLS[t].t).join('; ')}. Nach jedem Werkzeug auf Z50 abheben, am Ende M30.`);
    if (lv === 1) notes.push('Alle Punkte stehen in der Tabelle (Maße ab W).');
    const ctx = o.kopf ? '%1 (BAUKASTEN)\nG17 G54 G90 G94' : '';
    const sol = (o.kopf ? lines : ['%1 (BAUKASTEN)', 'G17 G54 G90 G94', ...lines]).join('\n');
    const allNotes = [...notes];
    return {
      title: `Projekt: ${title}`,
      q: `Fertige das Werkstück nach Zeichnung. Schreibe das ${o.kopf ? 'Bearbeitungsprogramm ab dem ersten Werkzeugwechsel' : 'komplette Programm mit Programmkopf'} bis M30.`,
      ctx, sol,
      hint: 'Arbeite die Bearbeitungen nacheinander ab: je Werkzeug „T… M6“ und „S… F… M3“, dann Kontur bzw. Zyklusdefinition mit ihren Aufrufen und „G0 Z50“. Die Reihenfolge der Bearbeitungen ist frei – entscheidend ist das fertige Werkstück.',
      need, notes: allNotes, table, pts, dims,
      ref: [...new Set(refs.filter(Boolean))]
    };
  }
  /* Als Projekt-Schritt für ein Tutorial */
  function toStep(t) {
    return {
      type: 'projekt', t: t.title, gen: t.code,
      blocks: [],
      task: { mode: 'cut', q: t.q, ctx: t.ctx, sol: t.sol, hint: t.hint, need: t.need },
      zeichnung: { dims: t.dims, notes: [`Aufgabennummer ${t.code}`].concat(t.notes), pts: t.pts, table: t.table },
      ref: t.ref
    };
  }

  return { KONTUR, BOHREN, AUFRUFE, STUFEN, DEF, make, roll, parse, codeOf, valid, toStep };
})();
if (typeof module !== 'undefined') module.exports = BAUKASTEN;
