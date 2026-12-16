/* ===== Befehlsübungen: Aufgaben werden bei jedem Aufruf neu erzeugt =====
   Kategorien: G1-Konturen, Konturen mit G2/G3, Konturen mit G41/G42, Zyklen (Definition + Aufruf).
   Jede Aufgabe entsteht aus (Kategorie, Stufe, Nummer) – dieselbe Nummer ergibt dieselbe Aufgabe.
   Rohteil 100 × 80 × 20, Werkstücknullpunkt G54 links vorne oben (wie in allen Lektionen). */
const GEN = (() => {
  const ST = { L: 100, B: 80, H: 20 };
  const R_TOOL = 5;                                       // T1 Schaftfräser Ø10
  const CATS = [
    { id: 'g1', k: 'G1', t: 'Konturen mit Geraden', d: 'Nut entlang einer Kontur aus Geraden fräsen – ohne Radiuskorrektur' },
    { id: 'g2', k: 'G2/G3', t: 'Konturen mit Kreisbögen', d: 'Nut entlang einer Kontur mit Geraden und Kreisbögen fräsen' },
    { id: 'g41', k: 'G41/G42', t: 'Konturen mit Radiuskorrektur', d: 'Außen- oder Innenkontur mit Fräserradiuskorrektur fräsen' },
    { id: 'zyk', k: 'Zyklen', t: 'Zyklen definieren und aufrufen', d: 'Bohr- und Taschenzyklen mit G79, G76, G77 und G78 aufrufen' }
  ];
  const LEVELS = [{ id: 1, t: 'leicht' }, { id: 2, t: 'mittel' }, { id: 3, t: 'schwer' }];

  /* ---------- Zufall mit Startwert ---------- */
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
    f.pick = arr => arr[Math.floor(f() * arr.length)];
    f.snap = (lo, hi, g) => g * f.int(Math.ceil(lo / g), Math.floor(hi / g));
    return f;
  }
  /* Zahl im PAL-Programm: Punkt, ohne überflüssige Nullen */
  const n = v => { const r = Math.round(v * 1000) / 1000; return (Object.is(r, -0) ? 0 : r).toString(); };
  /* Zahl in Texten und Zeichnungen: Komma */
  const nd = v => n(v).replace('.', ',');
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  const add = (p, d, s = 1) => [p[0] + d[0] * s, p[1] + d[1] * s];

  /* ---------- Kontur aus einem Rechteck mit Eckformen und Kantenformen ----------
     Ecken (gegen den Uhrzeigersinn: links vorne, rechts vorne, rechts hinten, links hinten):
       sharp, chamfer (Fase), round (Außenradius), hollow (Innenradius um die Ecke), step (rechteckiger Absatz)
     Kanten: none, rnotch (rechteckige Aussparung), vnotch (Trapez-Aussparung), cnotch (halbrunde Aussparung)
     Ergebnis: Segmente { a, b, arc: { c, cw } | null } gegen den Uhrzeigersinn. */
  function buildContour(R, o) {
    for (let tries = 0; tries < 200; tries++) {
      const g = o.grid;
      const x0 = R.snap(o.box[0][0], o.box[0][1], g), x1 = R.snap(o.box[1][0], o.box[1][1], g);
      const y0 = R.snap(o.box[2][0], o.box[2][1], g), y1 = R.snap(o.box[3][0], o.box[3][1], g);
      const C = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      const dir = [[1, 0], [0, 1], [-1, 0], [0, -1]];            // Kante i: von Ecke i nach Ecke i+1
      const len = [x1 - x0, y1 - y0, x1 - x0, y1 - y0];
      const corners = C.map(() => {
        const t = R.pick(o.corner);
        if (t === 'sharp') return { t };
        if (t === 'chamfer') return { t, a: R.pick(o.cham) };
        if (t === 'round' || t === 'hollow') return { t, a: R.pick(t === 'round' ? o.rad : o.hrad) };
        return { t, a: R.pick(o.stepA), b: R.pick(o.stepB) };   // step: a entlang der abgehenden, b entlang der ankommenden Kante
      });
      const nEdge = R.int(o.edgeN[0], o.edgeN[1]);
      const edges = [0, 1, 2, 3].map(() => ({ t: 'none' }));
      const order = [0, 1, 2, 3].sort(() => R() - 0.5);
      for (let k = 0; k < nEdge; k++) {
        const t = R.pick(o.edge); if (t === 'none') continue;
        const e = edges[order[k]];
        e.t = t;
        if (t === 'cnotch') e.r = R.pick(o.crad);
        else { e.w = R.pick(o.ew); e.h = R.pick(o.eh); }
      }
      // Platz prüfen
      const extOut = c => (c.t === 'sharp' ? 0 : c.t === 'step' ? c.a : c.a);   // entlang der abgehenden Kante
      const extIn = c => (c.t === 'sharp' ? 0 : c.t === 'step' ? c.b : c.a);    // entlang der ankommenden Kante
      let ok = true;
      for (let i = 0; i < 4 && ok; i++) {
        const e = edges[i], w = e.t === 'none' ? 0 : e.t === 'cnotch' ? 2 * e.r : e.t === 'vnotch' ? 2 * e.w : e.w;
        const need = extOut(corners[i]) + extIn(corners[(i + 1) % 4]) + w + (e.t === 'none' ? 4 : 2 * o.gap);
        if (need > len[i]) ok = false;
        const depth = e.t === 'none' ? 0 : e.t === 'cnotch' ? e.r : e.h;
        if (depth > len[(i + 1) % 4] / 2 - 6) ok = false;
        const c = corners[i];
        if (c.t === 'step' && (c.b > len[(i + 3) % 4] / 2 - 4 || c.a > len[i] / 2 - 4)) ok = false;
      }
      if (!ok) continue;
      // Segmente erzeugen
      const nodes = [];                                          // { p, arc } – arc gilt für das Stück zum nächsten Knoten
      for (let i = 0; i < 4; i++) {
        const c = corners[i], P = C[i], din = dir[(i + 3) % 4], dout = dir[i];
        if (c.t === 'sharp') nodes.push({ p: P });
        else if (c.t === 'chamfer') { nodes.push({ p: add(P, din, -c.a) }); nodes.push({ p: add(P, dout, c.a) }); }
        else if (c.t === 'round') { const A = add(P, din, -c.a); nodes.push({ p: A, arc: { c: add(A, dout, c.a), cw: false } }); nodes.push({ p: add(P, dout, c.a) }); }
        else if (c.t === 'hollow') { nodes.push({ p: add(P, din, -c.a), arc: { c: P, cw: true } }); nodes.push({ p: add(P, dout, c.a) }); }
        else { const A = add(P, din, -c.b); nodes.push({ p: A }); nodes.push({ p: add(A, dout, c.a) }); nodes.push({ p: add(P, dout, c.a) }); }
        // Kantenform in der Mitte der freien Strecke
        const e = edges[i]; if (e.t === 'none') continue;
        const s0 = extOut(c), s1 = len[i] - extIn(corners[(i + 1) % 4]);
        const w = e.t === 'cnotch' ? 2 * e.r : e.t === 'vnotch' ? 2 * e.w : e.w;
        const mid = R.snap((s0 + s1) / 2 - (s1 - s0 - w) / 4 + w / 2 - w / 2, (s0 + s1) / 2 + (s1 - s0 - w) / 4, o.grid);
        let m = Math.max(s0 + o.gap + w / 2, Math.min(s1 - o.gap - w / 2, mid));
        if (e.t === 'cnotch' || e.t === 'rnotch') m = Math.round(m / o.grid) * o.grid;
        const nin = [-dout[1], dout[0]];                       // nach innen (links der Laufrichtung)
        const at = s => add(P, dout, s);
        if (e.t === 'cnotch') { nodes.push({ p: at(m - e.r), arc: { c: at(m), cw: true } }); nodes.push({ p: at(m + e.r) }); }
        else if (e.t === 'rnotch' && o.fillet) {
          // Innenecken der Aussparung gerundet, damit der Fräser sie erreicht
          const f = o.fillet, A = at(m - w / 2), B = at(m + w / 2);
          nodes.push({ p: A });
          nodes.push({ p: add(A, nin, e.h - f), arc: { c: add(add(A, nin, e.h - f), dout, f), cw: true } });
          nodes.push({ p: add(add(A, nin, e.h), dout, f) });
          nodes.push({ p: add(add(B, nin, e.h), dout, -f), arc: { c: add(add(B, nin, e.h - f), dout, -f), cw: true } });
          nodes.push({ p: add(B, nin, e.h - f) });
          nodes.push({ p: B });
        }
        else if (e.t === 'rnotch') { const A = at(m - w / 2), B = at(m + w / 2); nodes.push({ p: A }); nodes.push({ p: add(A, nin, e.h) }); nodes.push({ p: add(B, nin, e.h) }); nodes.push({ p: B }); }
        else { const A = at(m - e.w), B = at(m + e.w); nodes.push({ p: A }); nodes.push({ p: add(at(m - e.w / 2), nin, e.h) }); nodes.push({ p: add(at(m + e.w / 2), nin, e.h) }); nodes.push({ p: B }); }
      }
      // doppelte Punkte entfernen
      const nd2 = [];
      for (const q of nodes) { const l = nd2[nd2.length - 1]; if (l && near(l.p[0], q.p[0]) && near(l.p[1], q.p[1])) { l.arc = l.arc || q.arc; continue; } nd2.push(q); }
      const segs = nd2.map((q, i) => ({ a: q.p, b: nd2[(i + 1) % nd2.length].p, arc: q.arc || null }));
      // keine winzigen Maßsprünge (gut lesbare Kettenmaße)
      const gapOk = vals => { const v = [...new Set(vals.map(n))].map(Number).sort((a, b) => a - b); return v.every((x, i) => !i || x - v[i - 1] >= 4); };
      const allP = nd2.map(q => q.p).concat(nd2.filter(q => q.arc).map(q => q.arc.c));
      if (!gapOk(allP.map(p => p[0])) || !gapOk(allP.map(p => p[1]))) continue;
      const info = { corners, edges, box: [x0, y0, x1, y1] };
      return { segs, info };
    }
    throw new Error('Kontur nicht erzeugbar');
  }
  const reverse = segs => segs.slice().reverse().map(s => ({ a: s.b, b: s.a, arc: s.arc ? { c: s.arc.c, cw: !s.arc.cw } : null }));
  const rotate = (segs, k) => segs.slice(k).concat(segs.slice(0, k));
  const arcR = s => Math.hypot(s.a[0] - s.arc.c[0], s.a[1] - s.arc.c[1]);

  /* Sätze für eine Segmentfolge (absolut, I/J inkremental vom Startpunkt) */
  function segCode(segs, startCmd) {
    const out = [];
    let first = true;
    for (const s of segs) {
      const pre = first && startCmd ? startCmd + ' ' : '';
      if (s.arc) out.push(`${pre}${s.arc.cw ? 'G2' : 'G3'} X${n(s.b[0])} Y${n(s.b[1])} I${n(s.arc.c[0] - s.a[0])} J${n(s.arc.c[1] - s.a[1])}`);
      else out.push(`${pre}G1 X${n(s.b[0])} Y${n(s.b[1])}`);
      first = false;
    }
    return out;
  }
  /* dichte Punktfolge der Kontur (für Prüfung und Zeichnung) */
  function polyOf(segs, step = 0.5) {
    const pts = [];
    for (const s of segs) {
      if (!s.arc) {
        const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), k = Math.max(1, Math.ceil(L / step));
        for (let i = 0; i < k; i++) pts.push([s.a[0] + (s.b[0] - s.a[0]) * i / k, s.a[1] + (s.b[1] - s.a[1]) * i / k]);
      } else {
        const r = arcR(s), a0 = Math.atan2(s.a[1] - s.arc.c[1], s.a[0] - s.arc.c[0]);
        let a1 = Math.atan2(s.b[1] - s.arc.c[1], s.b[0] - s.arc.c[0]), da = a1 - a0;
        if (s.arc.cw) { while (da >= -1e-9) da -= 2 * Math.PI; } else { while (da <= 1e-9) da += 2 * Math.PI; }
        const k = Math.max(4, Math.ceil(Math.abs(da) * r / step));
        for (let i = 0; i < k; i++) { const a = a0 + da * i / k; pts.push([s.arc.c[0] + r * Math.cos(a), s.arc.c[1] + r * Math.sin(a)]); }
      }
    }
    return pts;
  }
  const area = P => { let A = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; } return A / 2; };
  function inside(P, x, y) {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function distPoly(P, x, y) {
    let d = 1e9;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
      const t = L2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)) : 0;
      d = Math.min(d, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t));
    }
    return d;
  }

  /* ---------- Zeichnungsangaben einer Kontur ---------- */
  function contourDraw(segs, level, kind) {
    const pts = segs.map(s => s.a);
    const xs = [...new Set(pts.map(p => n(p[0])))].map(Number).sort((a, b) => a - b);
    const ys = [...new Set(pts.map(p => n(p[1])))].map(Number).sort((a, b) => a - b);
    const labels = [];
    for (const s of segs) if (s.arc) {
      const r = arcR(s), mx = (s.a[0] + s.b[0]) / 2, my = (s.a[1] + s.b[1]) / 2;
      let vx = mx - s.arc.c[0], vy = my - s.arc.c[1]; const l = Math.hypot(vx, vy) || 1; vx /= l; vy /= l;
      // Bogenmitte: Halbkreis -> senkrecht zur Sehne
      const chord = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
      if (chord > 2 * r - 1e-6) { const tx = (s.b[0] - s.a[0]) / chord, ty = (s.b[1] - s.a[1]) / chord; vx = s.arc.cw ? -ty : ty; vy = s.arc.cw ? tx : -tx; vx = -vx; vy = -vy; }
      labels.push({ p: [s.arc.c[0] + vx * r, s.arc.c[1] + vy * r], c: s.arc.c, t: 'R' + nd(r), r: true });
    }
    // Fasen in „schwer“: als Fase angeben statt als Koordinaten
    return { xs, ys, labels };
  }

  /* ---------- Kategorie G1 / G2: Nut entlang der Kontur (Werkzeugmitte = Kontur) ---------- */
  function slotTask(R, level, arcs) {
    const grid = level === 3 ? 1 : 5;
    const o = {
      grid, gap: 6,
      box: [[15, 30], [70, 85], [15, 25], [55, 65]],
      corner: arcs ? (level === 1 ? ['round', 'round', 'sharp', 'chamfer'] : ['round', 'hollow', 'chamfer', 'sharp', 'round']) : (level === 1 ? ['sharp', 'sharp', 'chamfer'] : ['sharp', 'chamfer', 'step', 'chamfer']),
      cham: level === 3 ? [4, 6, 7, 8, 12] : [5, 10], rad: level === 3 ? [6, 8, 12, 14] : [5, 10, 15], hrad: level === 3 ? [6, 8, 10] : [5, 10],
      stepA: level === 3 ? [8, 12, 14] : [10, 15], stepB: level === 3 ? [6, 8, 10] : [5, 10],
      edgeN: level === 1 ? [0, arcs ? 1 : 0] : level === 2 ? [1, 1] : [1, 2],
      edge: arcs ? ['cnotch', 'cnotch', level > 1 ? 'rnotch' : 'cnotch'] : (level === 3 ? ['vnotch', 'rnotch'] : ['rnotch']),
      crad: level === 3 ? [6, 8, 9, 12] : [5, 10], ew: level === 3 ? [12, 14, 16] : [10, 15, 20], eh: level === 3 ? [6, 7, 9] : [5, 10]
    };
    let { segs, info } = buildContour(R, o);
    const cw = R() < 0.5;
    if (cw) segs = reverse(segs);
    // Start an einer Ecke, an der eine Gerade beginnt
    const starts = segs.map((s, i) => i).filter(i => !segs[i].arc);
    segs = rotate(segs, R.pick(starts));
    const depth = 2, S = segs[0].a;
    const sol = segCode(segs).join('\n');
    const pts = segs.map((s, i) => ({ n: 'P' + (i + 1), p: s.a }));
    const centers = []; segs.forEach(s => { if (s.arc) centers.push(s.arc.c); });
    const dr = contourDraw(segs, level);
    const hasArc = segs.some(s => s.arc);
    const task = {
      check: 'path',
      title: arcs ? 'Nut mit Kreisbögen' : 'Nut aus Geraden',
      q: `Fräse die Nut (Breite 10 mm, Tiefe ${depth} mm) entlang der Mittellinie. Das Werkzeug steht schon über P1 und ist eingetaucht. ` +
        `Fahre die Kontur ${cw ? 'im Uhrzeigersinn' : 'gegen den Uhrzeigersinn'} ab, bis du wieder bei P1 bist.`,
      notes: [
        level === 1 ? 'Alle Punkte stehen in der Tabelle (absolute Maße ab W).' : level === 2 ? 'Steigende Bemaßung: alle Maße ab dem Werkstücknullpunkt W.' : 'Kettenmaße: rechne die Koordinaten aus den Einzelmaßen. Absolut (G90) oder inkremental (G91) – beides ist erlaubt.',
        'Werkzeugmitte = Mittellinie der Nut, also ohne Radiuskorrektur.',
        hasArc ? 'Kreisbögen mit G2 (im Uhrzeigersinn) oder G3 (gegen den Uhrzeigersinn), Mittelpunkt mit I/J oder Radius mit R.' : null
      ].filter(Boolean),
      ctx: `%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X${n(S[0])} Y${n(S[1])} Z2\nG1 Z-${depth} F150\nF300`,
      sol, post: 'G0 Z50\nM30',
      need: hasArc ? [['\\bG[23]\\b', 'Für die Kreisbögen brauchst du G2 bzw. G3.']] : [],
      hint: hasArc
        ? 'Bei G2/G3 ist I der Abstand vom Startpunkt des Bogens zum Mittelpunkt in X, J in Y. Im Uhrzeigersinn ist G2, gegen den Uhrzeigersinn G3.'
        : 'Gehe die Punkte der Reihe nach ab: ein G1-Satz je Punkt. Der letzte Satz führt zurück zu P1.',
      ref: hasArc ? 'G2' : 'G1',
      draw: { kind: 'slot', segs, slotW: 10, depth, start: { p: S, b: segs[0].arc ? null : segs[0].b }, pts: level === 1 ? pts : pts.slice(0, 1),
        table: level === 1 ? pts.map(q => [q.n, q.p[0], q.p[1]]).concat(level === 1 ? segs.filter(s => s.arc).map((s, i) => ['M' + (i + 1), s.arc.c[0], s.arc.c[1]]) : []) : null,
        centers: level === 1 ? segs.filter(s => s.arc).map((s, i) => ({ n: 'M' + (i + 1), p: s.arc.c })) : [],
        dim: level === 1 ? 'none' : level === 2 ? 'ord' : 'chain', xs: dr.xs, ys: dr.ys, labels: dr.labels, info }
    };
    return task;
  }

  /* ---------- Kategorie G41/G42: Kontur mit Radiuskorrektur ---------- */
  function compTask(R, level) {
    const inner = level === 3 && R() < 0.5;
    const grid = level === 3 ? 1 : 5;
    const o = inner ? {
      grid, gap: 8, box: [[15, 25], [75, 85], [12, 20], [60, 68]],
      corner: ['round'], cham: [8, 10], rad: [8, 10, 12, 15], hrad: [8],
      stepA: [15], stepB: [10], edgeN: [0, 0], edge: ['cnotch'], crad: [8, 10], ew: [16], eh: [8]
    } : {
      grid, gap: 8, box: [[15, 25], [75, 85], [12, 20], [60, 68]],
      corner: ['sharp', 'chamfer', 'round', 'round'], fillet: 6,
      cham: level === 3 ? [6, 8, 12] : [5, 10], rad: level === 3 ? [6, 8, 12] : [5, 10, 15], hrad: [10, 12, 15],
      stepA: [15, 20], stepB: [10, 15], edgeN: level === 1 ? [0, 0] : [1, level === 3 ? 2 : 1],
      edge: ['cnotch', 'rnotch'], crad: [8, 10, 12], ew: [20, 24], eh: [10, 12]
    };
    let { segs, info } = buildContour(R, o);
    const gleich = level < 3 || R() < 0.6;                    // Gleichlauf (sonst Gegenlauf)
    // Gleichlauf bei M3: außen im Uhrzeigersinn mit G41, innen gegen den Uhrzeigersinn mit G41
    const cw = inner ? !gleich : gleich;
    const corr = gleich ? 'G41' : 'G42';
    if (cw) segs = reverse(segs);
    // Start in der Mitte einer geraden Strecke (mindestens 16 mm)
    let si = -1, best = 0;
    segs.forEach((s, i) => { const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); if (!s.arc && L >= 16 && L > best - (R() * 8)) { best = Math.max(best, L); si = i; } });
    if (si < 0) si = segs.findIndex(s => !s.arc);
    const s0 = segs[si];
    let M = [(s0.a[0] + s0.b[0]) / 2, (s0.a[1] + s0.b[1]) / 2];
    M = [Math.round(M[0] * 2) / 2, Math.round(M[1] * 2) / 2];
    const tx = Math.sign(s0.b[0] - s0.a[0]), ty = Math.sign(s0.b[1] - s0.a[1]);
    // zuerst das zweite Stück der Startstrecke, am Ende das erste Stück
    const order = [{ a: M, b: s0.b, arc: null }].concat(rotate(segs, si).slice(1), [{ a: s0.a, b: M, arc: null }]);
    // Anfahrpunkt: senkrecht zur Startstrecke auf der Werkzeugseite
    const P = polyOf(segs, 1), ccw = area(P) > 0;
    let nx = -ty, ny = tx;                                    // links der Laufrichtung
    if (corr === 'G42') { nx = -nx; ny = -ny; }
    const depth = level === 1 ? 3 : level === 2 ? 4 : 5;
    let A;
    if (!inner) {
      // bis außerhalb des Rohteils
      const dist = nx < 0 ? M[0] + 10 : nx > 0 ? ST.L - M[0] + 10 : ny < 0 ? M[1] + 10 : ST.B - M[1] + 10;
      A = [M[0] + nx * dist, M[1] + ny * dist];
    } else A = [M[0] + nx * 10, M[1] + ny * 10];
    const body = segCode(order);
    body[0] = body[0];                                      // erste Konturstrecke
    const sol = [`G1 Z-${depth} F150`, `${corr} G1 X${n(M[0])} Y${n(M[1])} F300`].concat(body, [`G40 G1 X${n(A[0])} Y${n(A[1])}`]).join('\n');
    const dr = contourDraw(segs, level);
    const pts = segs.map((s, i) => ({ n: 'P' + (i + 1), p: s.a }));
    void ccw;
    return {
      check: 'contour',
      title: inner ? 'Innenkontur mit Radiuskorrektur' : 'Außenkontur (Zapfen) mit Radiuskorrektur',
      q: `Fräse die ${inner ? 'Innenkontur' : 'Außenkontur des Zapfens'} ${depth} mm tief im ${gleich ? 'Gleichlauf' : 'Gegenlauf'}. Das Werkzeug steht über dem Anfahrpunkt A auf Z2. ` +
        `Programmiere das Eintauchen (F150), das Anfahren mit Radiuskorrektur (F300), die ganze Kontur und das Abfahren mit G40 – zurück zu A.`,
      notes: [
        level === 1 ? 'Alle Konturpunkte stehen in der Tabelle.' : level === 2 ? 'Steigende Bemaßung ab W.' : 'Kettenmaße: Koordinaten aus den Einzelmaßen berechnen.',
        `Spindel dreht rechts (M3). ${inner ? 'Innen' : 'Außen'} im ${gleich ? 'Gleichlauf' : 'Gegenlauf'} heißt: ${corr}, ${cw ? 'im Uhrzeigersinn' : 'gegen den Uhrzeigersinn'} um die Kontur.`,
        'Programmiert wird die Werkstückkontur, nicht die Fräsermittelpunktsbahn.',
        (inner ? 'Das Ausräumen der Tasche gehört nicht zur Aufgabe. ' : '') + 'Tangentiales Anfahren mit G45, G46 oder G47 ist auch erlaubt – dann mit Z-Tiefe im Anfahrsatz.'
      ],
      ctx: `%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\nG0 X${n(A[0])} Y${n(A[1])} Z2`,
      sol, post: 'G0 Z50\nM30',
      need: [[`\\b${corr}\\b`, `Im ${gleich ? 'Gleichlauf' : 'Gegenlauf'} brauchst du hier ${corr}${gleich ? '' : ''}.`], ['\\bG40\\b', 'Zum Abfahren die Radiuskorrektur mit G40 abwählen.']],
      hint: `Erst eintauchen (G1 Z-${depth} F150), dann ${corr} mit dem Anfahrsatz auf die Kontur (z. B. „${corr} G1 X${n(M[0])} Y${n(M[1])}“), dann die Konturpunkte der Reihe nach ${cw ? 'im Uhrzeigersinn' : 'gegen den Uhrzeigersinn'}, zum Schluss „G40 G1 X${n(A[0])} Y${n(A[1])}“.`,
      ref: 'G41',
      depth, inner, part: segs,
      draw: { kind: inner ? 'inner' : 'outer', segs, depth, approach: { A, M }, pts: level === 1 ? pts : [],
        table: level === 1 ? pts.map(q => [q.n, q.p[0], q.p[1]]).concat(segs.filter(s => s.arc).map((s, i) => ['M' + (i + 1), s.arc.c[0], s.arc.c[1]])) : null,
        centers: level === 1 ? segs.filter(s => s.arc).map((s, i) => ({ n: 'M' + (i + 1), p: s.arc.c })) : [],
        dim: level === 1 ? 'none' : level === 2 ? 'ord' : 'chain', xs: dr.xs, ys: dr.ys, labels: dr.labels, info }
    };
  }

  /* ---------- Kategorie Zyklen ---------- */
  const TOOLS = {
    T1: { h: 'T1 M6 (SCHAFTFRAESER D10)', s: 'S3000 F300 M3', t: 'T1 Schaftfräser Ø10' },
    T2: { h: 'T2 M6 (SPIRALBOHRER D8)', s: 'S2000 F150 M3', t: 'T2 Spiralbohrer Ø8' },
    T7: { h: 'T7 M6 (NC-ANBOHRER D10)', s: 'S2500 F120 M3', t: 'T7 NC-Anbohrer Ø10, 90°' }
  };
  function cycTask(R, level) {
    for (let tries = 0; tries < 300; tries++) {
      const feats = [];       // { def, tool, calls:[{code, pts:[[x,y]], kind}], items:[{x,y,r}] }
      const occ = [];         // belegte Kreise [x, y, r]
      const free = (x, y, r) => x - r >= 6 && y - r >= 6 && x + r <= ST.L - 6 && y + r <= ST.B - 6 && occ.every(([a, b, q]) => Math.hypot(a - x, b - y) >= q + r + 4);
      const g = level === 3 ? 1 : 5;
      // Bohrdefinition
      const drillDef = () => {
        const z = R.pick([10, 12, 15]);
        const t = level === 1 ? 'G81' : R.pick(['G81', 'G82', 'G83']);
        const za = level === 3 && R() < 0.5;
        const zs = za ? `ZA-${z}` : `ZI-${z}`;
        const code = t === 'G81' ? `G81 ${zs} V2 W5` : t === 'G82' ? `G82 ${zs} D4 V2 W5` : `G83 ${zs} D5 V2 W5`;
        const txt = { G81: 'Bohren (G81)', G82: 'Tiefbohren mit Spanbruch (G82), Zustellung 4 mm', G83: 'Tiefbohren mit Entspanen (G83), Zustellung 5 mm' }[t];
        return { code, tool: 'T2', r: 4, txt: `${txt}: Ø8, ${z} mm tief`, cyc: t, depth: z };
      };
      const pocketDef = () => {
        if (R() < 0.5) {
          const r = R.pick(level === 3 ? [8, 9, 11, 12, 14] : [8, 10, 12, 15]), z = R.pick([3, 4, 5, 6]);
          return { code: `G73 ZI-${z} R${n(r)} D${n(z > 4 ? z / 2 : z)} V2`, tool: 'T1', r, txt: `Kreistasche (G73): Ø${nd(2 * r)}, ${z} mm tief`, cyc: 'G73', depth: z, shape: { t: 'c', r } };
        }
        const L = R.pick([20, 24, 25, 30, 32]), B = R.pick([14, 16, 18, 20]), rn = R.pick([5, 6]), z = R.pick([3, 4, 5]);
        return { code: `G72 ZI-${z} LP${L} BP${B} RN${rn} D${n(z > 4 ? z / 2 : z)} V2`, tool: 'T1', r: Math.hypot(L, B) / 2, txt: `Rechtecktasche (G72): ${L} × ${B}, Eckenradius ${rn}, ${z} mm tief`, cyc: 'G72', depth: z, shape: { t: 'r', L, B, rn } };
      };
      // Aufrufvarianten
      const callG79 = (def, k) => {
        const pts = [];
        for (let i = 0; i < k; i++) {
          let ok = false;
          for (let t = 0; t < 60 && !ok; t++) {
            const x = R.snap(8 + def.r, ST.L - 8 - def.r, g), y = R.snap(8 + def.r, ST.B - 8 - def.r, g);
            if (free(x, y, def.r)) { occ.push([x, y, def.r]); pts.push([x, y]); ok = true; }
          }
          if (!ok) return null;
        }
        return { kind: 'G79', code: pts.map(p => `G79 X${n(p[0])} Y${n(p[1])} Z0`), pts, txt: k === 1 ? 'einzelne Position' : `${k} einzelne Positionen` };
      };
      const callG76 = def => {
        const as = level === 1 ? R.pick([0, 90]) : R.pick([0, 90, 30, 45, -30, 60]);
        const o = R.int(3, 5), d = R.pick(level === 3 ? [12, 13, 14, 16, 18] : [10, 12, 15, 20]);
        const L = d * (o - 1), ux = Math.cos(as * Math.PI / 180), uy = Math.sin(as * Math.PI / 180);
        for (let t = 0; t < 80; t++) {
          const x = R.snap(10, ST.L - 10, g), y = R.snap(10, ST.B - 10, g);
          const pts = []; for (let i = 0; i < o; i++) pts.push([x + ux * d * i, y + uy * d * i]);
          if (pts.every(p => free(p[0], p[1], def.r)) && L > 0) {
            for (const p of pts) occ.push([p[0], p[1], def.r]);
            return { kind: 'G76', code: [`G76 X${n(x)} Y${n(y)} Z0 AS${n(as)} D${n(d)} O${o}`], pts, txt: `${o} Positionen auf einer Geraden`, row: { p0: [x, y], as, d, o } };
          }
        }
        return null;
      };
      const callG77 = def => {
        const o = R.pick([3, 4, 5, 6, 8]), rr = R.pick(level === 3 ? [16, 18, 22, 24] : [15, 20, 25]), an = level === 1 ? 0 : R.pick([0, 15, 30, 45, 90]);
        for (let t = 0; t < 80; t++) {
          const cx = R.snap(rr + 10, ST.L - rr - 10, g), cy = R.snap(rr + 10, ST.B - rr - 10, g);
          const ai = 360 / o, pts = [];
          for (let i = 0; i < o; i++) { const a = (an + ai * i) * Math.PI / 180; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
          if (2 * rr * Math.sin(Math.PI / o) < 2 * def.r + 4) return null;
          if (pts.every(p => free(p[0], p[1], def.r))) {
            for (const p of pts) occ.push([p[0], p[1], def.r]);
            return { kind: 'G77', code: [`G77 IA${n(cx)} JA${n(cy)} R${n(rr)} AN${n(an)} AI${n(ai)} O${o} Z0`], pts, txt: `${o} Positionen auf einem Teilkreis`, circle: { c: [cx, cy], r: rr, an, ai, o } };
          }
        }
        return null;
      };
      const callG78 = def => {
        for (let t = 0; t < 80; t++) {
          const cx = R.snap(25, ST.L - 25, g), cy = R.snap(20, ST.B - 20, g), rp = R.pick([15, 20, 25, 30]), ap = R.pick([30, 45, 60, 120, 135, 150, 210, 225, 315]);
          const x = cx + rp * Math.cos(ap * Math.PI / 180), y = cy + rp * Math.sin(ap * Math.PI / 180);
          if (free(x, y, def.r)) { occ.push([x, y, def.r]); return { kind: 'G78', code: [`G78 IA${n(cx)} JA${n(cy)} RP${n(rp)} AP${n(ap)} Z0`], pts: [[x, y]], txt: 'Position in Polarkoordinaten', polar: { c: [cx, cy], rp, ap } }; }
        }
        return null;
      };
      const calls = { G79: d => callG79(d, R.int(level === 1 ? 2 : 1, 3)), G76: callG76, G77: callG77, G78: callG78 };
      // Zusammenstellung je Stufe
      let plan;
      if (level === 1) plan = [{ def: R() < 0.6 ? drillDef() : pocketDef(), calls: [R.pick(['G79', 'G76', 'G77'])] }];
      else if (level === 2) {
        const d = drillDef(); const two = R.pick([['G77', 'G79'], ['G76', 'G79'], ['G77', 'G78'], ['G76', 'G78'], ['G77', 'G76']]);
        plan = [{ def: d, calls: two }];
        if (R() < 0.3) plan = [{ def: pocketDef(), calls: [R.pick(['G79', 'G78'])] }, { def: drillDef(), calls: [R.pick(['G76', 'G77'])] }];
      } else {
        plan = [{ def: pocketDef(), calls: [R.pick(['G79', 'G78', 'G77'])] }, { def: drillDef(), calls: [R.pick(['G76', 'G77']), R.pick(['G79', 'G78'])] }];
        if (R() < 0.35) plan.unshift({ def: { code: 'G81 ZI-2 V2 W5', tool: 'T7', r: 4, txt: 'Zentrieren (G81) aller Bohrungen: 2 mm tief mit dem NC-Anbohrer', cyc: 'G81', depth: 2, center: true }, calls: [] });
      }
      // Taschen zuerst platzieren (größer)
      let fail = false;
      for (const f of plan) {
        if (f.def.center) continue;
        f.res = [];
        for (const c of f.calls) { const r = calls[c](f.def); if (!r) { fail = true; break; } f.res.push(r); }
        if (fail) break;
      }
      if (fail) continue;
      // Zentrieren: dieselben Aufrufe wie die Bohrungen
      const cen = plan.find(f => f.def.center);
      if (cen) cen.res = plan.find(f => f.def.tool === 'T2').res;
      // Programm
      const lines = [];
      for (const f of plan) {
        const T = TOOLS[f.def.tool];
        lines.push(T.h, T.s, f.def.code);
        for (const r of f.res) lines.push(...r.code);
        lines.push('G0 Z50');
      }
      const sol = lines.join('\n');
      const used = [...new Set(plan.flatMap(f => f.res.map(r => r.kind)))];
      const askCall = level > 1;
      const parts = plan.map(f => `${f.def.txt} – mit ${TOOLS[f.def.tool].t}${f.def.center ? '' : `; ${f.res.map(r => r.txt).join(' und ')}`}.`);
      const callTxt = { G79: 'G79 (einzelner Punkt)', G76: 'G76 (Punkte auf einer Geraden)', G77: 'G77 (Teilkreis)', G78: 'G78 (Polarpunkt)' };
      const items = [];
      for (const f of plan) if (!f.def.center) for (const r of f.res) for (const p of r.pts) items.push({ p, def: f.def, call: r });
      return {
        check: 'cut',
        title: plan.length > 1 ? 'Mehrere Zyklen kombinieren' : `${plan[0].def.cyc} aufrufen`,
        q: 'Schreibe das Bearbeitungsprogramm ab dem Werkzeugwechsel: Werkzeug aufrufen, Drehzahl, Vorschub, Spindel, Zyklus definieren und an allen Positionen der Zeichnung aufrufen.',
        notes: parts.concat([
          askCall ? `Verwende die Aufrufe ${used.map(k => callTxt[k]).join(', ')}.` : `Tipp für den Aufruf: ${used.map(k => callTxt[k]).join(', ')}.`,
          'Werkzeugdaten: T1 S3000 F300, T2 S2000 F150' + (cen ? ', T7 S2500 F120' : '') + '. Nach jedem Werkzeug auf Z50 abheben.'
        ]),
        ctx: '%1 (UEBUNG)\nG17 G54 G90 G94',
        sol, post: 'M30',
        need: (askCall ? used : []).map(k => [`\\b${k}\\b`, `Verwende für den Aufruf ${callTxt[k]}.`]).concat(plan.map(f => [`\\b${f.def.cyc}\\b`, `Es fehlt der Zyklus ${f.def.cyc}.`])),
        hint: 'Reihenfolge je Werkzeug: T… M6, S… F… M3, Zyklus definieren (z. B. G81 ZI-12 V2 W5), danach die Aufrufe (G79, G76, G77, G78) und G0 Z50.',
        ref: plan[plan.length - 1].def.cyc,
        draw: { kind: 'cyc', items, plan: plan.filter(f => !f.def.center).map(f => ({ def: f.def, res: f.res })), dim: level === 3 ? 'chain' : 'ord', level }
      };
    }
    throw new Error('Zyklenaufgabe nicht erzeugbar');
  }

  /* ---------- Aufgabe erzeugen ---------- */
  function make(cat, level, seed) {
    const R = rng(seed * 7919 + level * 104729 + (CATS.findIndex(c => c.id === cat) + 1) * 1299709);
    const t = cat === 'g1' ? slotTask(R, level, false) : cat === 'g2' ? slotTask(R, level, true) : cat === 'g41' ? compTask(R, level) : cycTask(R, level);
    t.cat = cat; t.level = level; t.seed = seed;
    t.code = `${CATS.find(c => c.id === cat).k.replace('/', '')}-${level}-${seed}`;
    return t;
  }
  const newSeed = () => 1000 + Math.floor(Math.random() * 9000);
  /* Aufgaben-Nummer „G41G42-2-4821“ -> { cat, level, seed } */
  function parseCode(s) {
    const m = /^\s*(G1|G2G3|G41G42|ZYKLEN)\s*-\s*([123])\s*-\s*(\d{1,6})\s*$/i.exec(s || '');
    if (!m) return null;
    const cat = { G1: 'g1', G2G3: 'g2', G41G42: 'g41', ZYKLEN: 'zyk' }[m[1].toUpperCase()];
    return { cat, level: +m[2], seed: +m[3] };
  }

  /* ---------- Prüfung einer Konturaufgabe mit Radiuskorrektur ----------
     Verglichen werden die Fräserpositionen in Bearbeitungstiefe:
     – das Werkstück (innerhalb bzw. außerhalb der Kontur) darf nirgends verletzt werden,
     – jede Konturstelle, die die Musterlösung erreicht, muss auch dein Programm erreichen. */
  function toolSamples(res, toW, step = 0.4) {
    const out = [];
    for (const m of res.moves) {
      if (m.kind === 'WZW') continue;
      for (let k = 1; k < m.pts.length; k++) {
        const a = toW(m.pts[k - 1]), b = toW(m.pts[k]);
        const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), s = Math.max(1, Math.ceil(L / step));
        for (let i = 0; i <= s; i++) { const f = i / s; out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, line: m.line, kind: m.kind }); }
      }
    }
    return out;
  }
  function checkContour(task, ans, run, o) {
    const out = { ok: false, errs: [] };
    if (!ans.trim()) { out.errs.push('Noch keine Eingabe.'); return out; }
    const code = LCHECK.assemble(task, ans), sol = LCHECK.assemble(task, task.sol);
    const rS = run(code), rL = run(sol);
    out.res = rS; out.solRes = rL;
    const [l0, l1] = LCHECK.ansRange(task, ans);
    const e = rS.msgs.find(m => m.lvl === 'err');
    if (e) { out.errs.push((e.line >= l0 && e.line <= l1 ? 'Fehler in deiner Eingabe: ' : `Fehler in Zeile ${e.line + 1}: `) + e.text); return out; }
    const txt = ans.toUpperCase().replace(/\(.*?\)/g, '');
    for (const [re, msg] of task.need || []) if (!new RegExp(re).test(txt)) out.errs.push(msg);
    const dm = LCHECK.depthMap(rS, o);
    if (dm.rapid.length) out.errs.push(`Eilgang im Material in Zeile ${dm.rapid.map(l => l + 1).join(', ')}.`);
    const P = polyOf(task.part, 0.3), d = task.depth, Rt = R_TOOL;
    const isPart = (x, y) => (task.inner ? !inside(P, x, y) : inside(P, x, y));
    const SS = toolSamples(rS, o.toW), SL = toolSamples(rL, o.toW);
    // Verletzung
    let viol = null;
    for (const q of SS) {
      if (q.z > -0.05) continue;
      const dd = distPoly(P, q.x, q.y), inPart = isPart(q.x, q.y);
      const pen = inPart ? Rt + dd : Rt - dd;              // wie weit der Fräser ins Werkstück ragt
      if (pen > 0.05 && (!viol || pen > viol.pen)) viol = { pen, q };
    }
    if (viol) out.errs.push(`Die Kontur wird verletzt (bis ${nd(Math.round(viol.pen * 10) / 10)} mm) bei X${nd(Math.round(viol.q.x * 10) / 10)} Y${nd(Math.round(viol.q.y * 10) / 10)} – Zeile ${viol.q.line + 1}. Stimmen ${task.need[0][0].includes('G41') ? 'G41' : 'G42'}, Richtung und Koordinaten?`);
    // Abdeckung: Konturpunkte etwas im Abfallbereich
    const B = polyOf(task.part, 1).map(p => {
      // Normale: Richtung zum Abfall
      const eps = 0.25, cand = [[eps, 0], [-eps, 0], [0, eps], [0, -eps], [eps, eps], [-eps, -eps], [eps, -eps], [-eps, eps]];
      for (const c of cand) { const x = p[0] + c[0], y = p[1] + c[1]; if (!isPart(x, y) && distPoly(P, x, y) > 0.12) return [x, y]; }
      return null;
    }).filter(Boolean);
    const covered = (S, x, y) => S.some(q => q.z <= -d + 0.05 && q.z >= -d - 0.05 && Math.hypot(q.x - x, q.y - y) <= Rt + 0.02);
    const SLd = SL.filter(q => q.z <= -d + 0.05), SSd = SS.filter(q => q.z <= -d + 0.05 && q.z >= -d - 0.05);
    let miss = null, nmiss = 0;
    for (const [x, y] of B) {
      if (!covered(SLd, x, y)) continue;
      if (!covered(SSd, x, y)) { nmiss++; if (!miss) miss = [x, y]; }
    }
    if (nmiss > 2) out.errs.push(`Die Kontur ist nicht vollständig gefräst – zum Beispiel bei X${nd(Math.round(miss[0]))} Y${nd(Math.round(miss[1]))}.`);
    const deep = SS.find(q => q.z < -d - 0.05 && q.kind !== 'G0');
    if (deep) out.errs.push(`Zu tief: Zeile ${deep.line + 1} fräst tiefer als ${d} mm.`);
    out.ok = !out.errs.length;
    return out;
  }

  function check(task, ans, run, o, fmtP) {
    const a = ans.toUpperCase();
    if (task.check === 'path') return LCHECK.compare(task, a, run, fmtP);
    if (task.check === 'contour') return checkContour(task, a, run, o);
    return LCHECK.compareCut(task, a, run, o);
  }

  // Bausteine für den Aufgaben-Baukasten (baukasten.js) – ändern nichts an den Befehlsübungen
  const intern = { rng, buildContour, segCode, reverse, rotate, arcR, polyOf, inside, distPoly, area };
  return { CATS, LEVELS, make, check, newSeed, parseCode, polyOf, n, nd, ST, intern };
})();
if (typeof module !== 'undefined') module.exports = GEN;
