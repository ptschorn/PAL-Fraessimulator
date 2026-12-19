/* ===== 2D-Simulation: Draufsicht und Ansicht von vorn =====
   Teil der Simulator-Oberfläche (oberflaeche.js). Gemeinsame Werte und Funktionen kommen über UI;
   „UI.name“ wird erst beim Zugriff gelesen (Werte, die sich ändern oder später entstehen). */
(globalThis.PALUI = globalThis.PALUI || {}).ansicht2d = UI => {
  const { $, GFX, MO, S, SIM, ST, hex, toolColor, zeroCanvas } = UI;
  /* ---------- 2D-Simulation: Draufsicht und Ansicht von vorn (auch Ausweichlösung ohne WebGL2) ---------- */
  function make2D(c2) {
    const ctx = c2.getContext('2d');
    const view = { cx: 0, cy: 0, s: 2 };
    let off = null, offCtx = null, img = null, levX = null, levY = null, wallX = null, wallY = null, full = true;
    let cols = {};
    const readCols = () => {
      const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
      cols = { bg: g('--view-bg'), stock: g('--stock'), ink: g('--ink'), muted: g('--muted'), faint: g('--faint'), accent: g('--accent'), accent2: g('--accent-2'),
        line: g('--cv-stock-line'), edge: g('--cv-edge'), hidden: g('--cv-hidden'), fill: g('--cv-fill'), sep: g('--cv-sep'), top: g('--cv-top') };
      full = true; GFX.dirty = true;
    };
    readCols();
    new MutationObserver(readCols).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent', 'style'] });   // style: Werkstofffarbe (--stock)
    const buildStock = () => {
      off = document.createElement('canvas'); off.width = UI.stock.nx; off.height = UI.stock.ny;
      offCtx = off.getContext('2d'); img = offCtx.createImageData(UI.stock.nx, UI.stock.ny);
      levX = new Array(UI.stock.nx); levY = new Array(UI.stock.ny); wallX = new Array(UI.stock.nx + 1); wallY = new Array(UI.stock.ny + 1);
      full = true;
    };
    const sides = () => GFX.sideViews === true;
    const ZOFF = 110;   // Platz links neben der Ansicht von rechts für das Werkzeug
    // Aufteilung: Draufsicht allein oder mit Ansicht von vorn (darunter) und von rechts (daneben)
    const lay = () => {
      const W = c2.clientWidth || 600, H = c2.clientHeight || 400;
      if (!sides()) return { W, H, sides: false, leftW: W, topH: H };
      const st = ST();
      const sideW = Math.round(Math.max(160, Math.min(W * 0.4, ZOFF + st.H * view.s + 50)));
      const topH = Math.round(H * 0.6);
      return { W, H, sides: true, leftW: W - sideW, sideW, topH, frontY: topH + 1, frontH: H - topH - 1 };
    };
    const fit = () => {
      const st = ST(), W = c2.clientWidth || 600, H = c2.clientHeight || 400;
      view.cx = st.x0 + st.L / 2; view.cy = st.y0 + st.B / 2;
      view.s = sides()
        ? Math.min((W - ZOFF - 90) / (st.L * 1.25 + st.H), (H * 0.6 - 60) / (st.B * 1.25), (H * 0.4 - 60) / (st.H + 34))
        : Math.min(W / (st.L * 1.3), (H - 70) / (st.B * 1.3));
      view.s = Math.max(0.2, view.s);
      GFX.dirty = true;
    };
    function paint() {
      if (!img) return;
      const nx = UI.stock.nx, ny = UI.stock.ny;
      const d = full ? { i0: 0, j0: 0, i1: nx - 1, j1: ny - 1 } : UI.stock.dirty;
      if (!d) return;
      const h = UI.stock.h, Hs = UI.stock.H, data = img.data, raw = hex(cols.stock || '#b8c0c9');
      const i0 = Math.max(0, d.i0 - 1), i1 = Math.min(nx - 1, d.i1 + 1), j0 = Math.max(0, d.j0 - 1), j1 = Math.min(ny - 1, d.j1 + 1);
      const L = [-0.45, 0.5, 0.74];
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = (j * nx + i) * 2, z = h[k], t = Math.round(h[k + 1]);
        const p = ((ny - 1 - j) * nx + i) * 4;
        if (z <= 0.015) { data[p + 3] = 0; continue; }
        const tc = t > 0 && S.tools[t - 1] && GFX.showColors !== false ? hex(toolColor(S.tools[t - 1])) : null;
        const base = tc ? raw.map((v, q) => v * 0.55 + tc[q] * 0.45) : raw;
        const zl = h[(j * nx + Math.max(0, i - 1)) * 2], zr = h[(j * nx + Math.min(nx - 1, i + 1)) * 2];
        const zd = h[(Math.max(0, j - 1) * nx + i) * 2], zu = h[(Math.min(ny - 1, j + 1) * nx + i) * 2];
        const gx = (zr - zl) / (2 * UI.stock.cx), gy = (zu - zd) / (2 * UI.stock.cy), nl = Math.hypot(gx, gy, 1);
        const shade = Math.max(0.25, (-gx * L[0] - gy * L[1] + L[2]) / nl);
        const depth = 0.35 + 0.65 * Math.max(0, z) / Hs;
        const f = Math.min(1.15, shade * 1.2) * depth;
        data[p] = base[0] * 255 * f; data[p + 1] = base[1] * 255 * f; data[p + 2] = base[2] * 255 * f; data[p + 3] = 255;
      }
      offCtx.putImageData(img, 0, 0, i0, ny - 1 - j1, i1 - i0 + 1, j1 - j0 + 1);
      // Seitenansichten je Spalte (Blick von vorn) bzw. je Zeile (Blick von rechts), Tiefe q = 0 ist dem Betrachter am nächsten:
      // Kanten liegen an den Grenzen von Umriss (höchste Stelle), Vorderfläche und verdeckten Ausschnitten
      // (Höhen, an denen hinter höherem Material Werkstoff fehlt). Werden die Grenzen benachbarter Spalten
      // verbunden, entstehen auch schräge und runde Kanten (Senkungen, Fasen, Radien).
      const levels = (n, at, gat) => {
        // jede verdeckte Vertiefung (zusammenhängende Zellen hinter höherem Material) einzeln: [tiefste Stelle, Höhe davor]
        let rm = -1, top = 0, cav = null; const iv = [];
        const f0 = at(0);
        for (let q = 0; q < n; q++) {
          const z = at(q);
          if (rm > z + 0.05) { if (cav) cav[0] = Math.min(cav[0], z); else cav = [z, rm]; }
          else if (cav) { iv.push(cav); cav = null; }
          if (z > rm) rm = z; if (z > top) top = z;
        }
        if (cav) iv.push(cav);
        iv.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const m = []; for (const v of iv) { const l = m[m.length - 1]; if (l && Math.abs(v[0] - l[0]) < 0.05 && Math.abs(v[1] - l[1]) < 0.05) continue; m.push(v); }
        const T = [];   // { z, k: Art (a Umriss, f Vorderfläche, c verdeckt), t: 0 unten / 1 oben }
        T.push({ z: top, k: 'a', t: 1 });
        if (f0 < top - 0.05) T.push({ z: f0, k: 'f', t: 1 });
        for (const v of m) if (v[1] - v[0] >= 0.1) { if (v[0] > 0.05) T.push({ z: v[0], k: 'c', t: 0 }); if (v[1] < top - 0.05) T.push({ z: v[1], k: 'c', t: 1 }); }
        // seitliche Nuten (Hohlraum unter der Oberfläche, z. B. T-Nut- oder Scheibenfräser): sichtbar, wenn davor nichts
        // höher als die Nut-Unterkante steht (Nut ist zur Ansicht hin offen), sonst verdeckt
        T.gaps = [];
        if (gat) {
          let block = -1;
          for (let q = 0; q < n; q++) {
            const g = gat(q), z = at(q);
            if (g) {
              const vis = block <= g[0] + 0.05;
              if (!T.gaps.some(v => Math.abs(v[0] - g[0]) < 0.3 && Math.abs(v[1] - g[1]) < 0.3)) {
                T.gaps.push([g[0], g[1], vis]);
                T.push({ z: g[0], k: vis ? 'g' : 'c', t: 0 }, { z: g[1], k: vis ? 'g' : 'c', t: 1 });
              }
              if (g[0] > block) block = g[0];
            } else if (z > block) block = z;
          }
        }
        T.top = top; return T;
      };
      const G = UI.stock.gap, gapAt = c => (G && G[c * 2 + 1] > G[c * 2] + 0.05 && G[c * 2] < h[c * 2] - 0.05 ? [G[c * 2], Math.min(G[c * 2 + 1], h[c * 2])] : null);
      for (let i = i0; i <= i1; i++) levX[i] = levels(ny, q => h[(q * nx + i) * 2], G && (q => gapAt(q * nx + i)));
      for (let j = j0; j <= j1; j++) levY[j] = levels(nx, q => h[(j * nx + (nx - 1 - q)) * 2], G && (q => gapAt(j * nx + (nx - 1 - q))));
      // senkrechte Kanten zwischen zwei Spalten: Höhensprünge, sichtbar oder verdeckt (davor höheres Material)
      const merge = iv => { iv.sort((a, b) => a[0] - b[0]); const o = []; for (const v of iv) { const l = o[o.length - 1]; if (l && v[0] <= l[1] + 0.05) { l[1] = Math.max(l[1], v[1]); l[2] += v[2] || 1; } else o.push([v[0], v[1], v[2] || 1]); } return o; };
      // Nur zusammenhängende Sprünge über mehrere Zellen zählen als Kante (Treppen runder Konturen fallen weg)
      const walls = (n, hA, hB) => {
        const vis = [], hid = []; let front = -1, run = [];
        const flush = () => { if (run.length >= 4) for (const r of run) (r[2] ? vis : hid).push([r[0], r[1], 1]); run = []; };
        for (let q = 0; q < n; q++) {
          const a = hA(q), b = hB(q), lo = Math.min(a, b), hi = Math.max(a, b);
          if (hi - lo >= 0.6) {
            if (front <= lo + 0.05) run.push([lo, hi, true]);
            else if (front >= hi - 0.05) run.push([lo, hi, false]);
            else { run.push([lo, front, false]); run.push([front, hi, true]); }
          } else flush();
          if (a > front) front = a; if (b > front) front = b;
        }
        flush();
        return { vis: merge(vis), hid: merge(hid) };
      };
      const hX = (i, q) => (i < 0 || i >= nx ? 0 : h[(q * nx + i) * 2]);
      for (let b = i0; b <= i1 + 1; b++) wallX[b] = walls(ny, q => hX(b - 1, q), q => hX(b, q));
      const hY = (j, q) => (j < 0 || j >= ny ? 0 : h[(j * nx + (nx - 1 - q)) * 2]);
      for (let b = j0; b <= j1 + 1; b++) wallY[b] = walls(nx, q => hY(b - 1, q), q => hY(b, q));
      UI.stock.dirty = null; full = false;
    }
    /* Herausgenommenes Bauteil: Draufsicht aus dem exakt berechneten Netz zeichnen (klare Kanten statt Raster) */
    let partPrep = null, partCache = null;
    function prepPart(ps) {
      const { pos, idx, tool } = ps, nT = idx.length / 3, tris = [], fn = new Float32Array(nT * 3), ar = new Float32Array(nT);
      for (let t = 0; t < nT; t++) {
        const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
        const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
        const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
        let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1e-30;
        ar[t] = l / 2; x /= l; y /= l; z /= l; fn[t * 3] = x; fn[t * 3 + 1] = y; fn[t * 3 + 2] = z;
        if (z > 0.02) tris.push({ a, b, c, z: Math.max(pos[a + 2], pos[b + 2], pos[c + 2]), zm: (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3, n: [x, y, z], tl: tool[idx[t * 3]] });
      }
      tris.sort((p, q) => p.z - q.z || p.zm - q.zm);
      // Kanten: Knick ≥ 30° oder Rand, an einer von oben sichtbaren Fläche
      const key = i => Math.round(pos[i] * 1000) + ',' + Math.round(pos[i + 1] * 1000) + ',' + Math.round(pos[i + 2] * 1000);
      const E = new Map();
      for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) {
        const i = idx[t * 3 + k] * 3, j = idx[t * 3 + (k + 1) % 3] * 3, ki = key(i), kj = key(j);
        if (ki === kj) continue;
        const kk = ki < kj ? ki + '|' + kj : kj + '|' + ki;
        let e = E.get(kk); if (!e) E.set(kk, e = { i, j, t: [] }); e.t.push(t);
      }
      // Höhenbild von oben (feines Raster nur für die Sichtbarkeit der Kanten): verdeckte Kanten – z. B. die
      // Gewindegänge unter dem darüberliegenden Gang – werden nicht gezeichnet
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < pos.length; i += 3) { x0 = Math.min(x0, pos[i]); x1 = Math.max(x1, pos[i]); y0 = Math.min(y0, pos[i + 1]); y1 = Math.max(y1, pos[i + 1]); }
      const cell = Math.max(0.04, Math.sqrt((x1 - x0) * (y1 - y0) / 3e6)), gx = Math.ceil((x1 - x0) / cell) + 1, gy = Math.ceil((y1 - y0) / cell) + 1;
      const zb = new Float32Array(gx * gy).fill(-1e9);
      for (const t of tris) {
        const ax = pos[t.a], ay = pos[t.a + 1], az = pos[t.a + 2], bx = pos[t.b], by = pos[t.b + 1], bz = pos[t.b + 2], cx = pos[t.c], cy = pos[t.c + 1], cz = pos[t.c + 2];
        const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(det) < 1e-12) continue;
        const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / cell)), i1 = Math.min(gx - 1, Math.ceil((Math.max(ax, bx, cx) - x0) / cell));
        const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - y0) / cell)), j1 = Math.min(gy - 1, Math.ceil((Math.max(ay, by, cy) - y0) / cell));
        for (let j = j0; j <= j1; j++) {
          const y = y0 + j * cell;
          for (let i = i0; i <= i1; i++) {
            const x = x0 + i * cell;
            const l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det, l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det, l3 = 1 - l1 - l2;
            if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
            const z = l1 * az + l2 * bz + l3 * cz, k = j * gx + i; if (z > zb[k]) zb[k] = z;
          }
        }
      }
      // sichtbar, wenn die Kante nicht unter der Oberfläche ringsum liegt (tiefste Stelle der Nachbarschaft)
      const vis = (x, y, z) => {
        const i = Math.round((x - x0) / cell), j = Math.round((y - y0) / cell);
        let m = Infinity;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= gx || jj >= gy) return true;
          m = Math.min(m, zb[jj * gx + ii]);
        }
        return z >= m - 0.03;
      };
      const edges = [];
      for (const e0 of E.values()) {
        // sehr schmale Dreiecke (Splitter des Netzes) haben keine verlässliche Richtung: nicht mitzählen
        const e = { ...e0, t: e0.t.filter(t => ar[t] > 1e-3) };
        if (!e.t.length) continue;
        const up = e.t.some(t => fn[t * 3 + 2] > 0.02);
        if (!up) continue;
        // geschlossenes Netz: nur Kanten mit genau zwei Flächen zählen (einseitige entstehen nur an Splittern)
        if (e.t.length !== 2) continue;
        const [p, q] = e.t, sharp = fn[p * 3] * fn[q * 3] + fn[p * 3 + 1] * fn[q * 3 + 1] + fn[p * 3 + 2] * fn[q * 3 + 2] < 0.866;
        if (!sharp) continue;
        // in kurze Stücke teilen und nur die sichtbaren zeichnen
        const ax = pos[e.i], ay = pos[e.i + 1], az = pos[e.i + 2], bx = pos[e.j], by = pos[e.j + 1], bz = pos[e.j + 2];
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (cell * 1.5)));
        let run = null;
        for (let k = 0; k <= n; k++) {
          const f = k / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f, z = az + (bz - az) * f;
          if (vis(x, y, z)) { if (!run) run = [x, y]; run[2] = x; run[3] = y; }
          else if (run) { if (run[2] !== undefined) edges.push(run); run = null; }
        }
        if (run && run[2] !== undefined) edges.push(run);
      }
      return { ps, pos, tris, edges };
    }
    function drawPart(pv, X, Y, Lo, dpr) {
      if (!partPrep || partPrep.ps !== pv.shaded) { partPrep = prepPart(pv.shaded); partCache = null; }
      const key = [view.s, view.cx, view.cy, Lo.leftW, Lo.topH, dpr, cols.stock, GFX.showColors !== false, S.tools.map(toolColor).join()].join('|');
      if (!partCache || partCache.key !== key) {
        const cv = partCache ? partCache.cv : document.createElement('canvas');
        cv.width = Math.round(Lo.leftW * dpr); cv.height = Math.round(Lo.topH * dpr);
        const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, Lo.leftW, Lo.topH);
        const { pos, tris, edges } = partPrep, Hs = ST().H, raw = hex(cols.stock || '#b8c0c9'), L = [-0.45, 0.5, 0.74];
        const cache = new Map();
        g.lineJoin = 'round'; g.lineWidth = 1;
        for (const t of tris) {
          const tc = t.tl >= 0 && S.tools[t.tl] && GFX.showColors !== false ? hex(toolColor(S.tools[t.tl])) : null;
          const base = tc ? raw.map((v, q) => v * 0.55 + tc[q] * 0.45) : raw;
          const sh = Math.max(0.25, t.n[0] * L[0] + t.n[1] * L[1] + t.n[2] * L[2]);
          const f = Math.min(1.15, sh * 1.2) * (0.35 + 0.65 * Math.max(0, t.zm) / Hs);
          const ck = Math.round(base[0] * 255 * f) + ',' + Math.round(base[1] * 255 * f) + ',' + Math.round(base[2] * 255 * f);
          let col = cache.get(ck); if (!col) cache.set(ck, col = 'rgb(' + ck + ')');
          g.fillStyle = col; g.strokeStyle = col;
          g.beginPath(); g.moveTo(X(pos[t.a]), Y(pos[t.a + 1])); g.lineTo(X(pos[t.b]), Y(pos[t.b + 1])); g.lineTo(X(pos[t.c]), Y(pos[t.c + 1])); g.closePath();
          g.fill(); g.stroke();   // schmaler Rand in Flächenfarbe: keine hellen Fugen zwischen den Dreiecken
        }
        g.strokeStyle = '#11161b'; g.lineWidth = 1.2; g.lineCap = 'round';
        g.beginPath();
        for (const e of edges) { g.moveTo(X(e[0]), Y(e[1])); g.lineTo(X(e[2]), Y(e[3])); }
        g.stroke();
        partCache = { key, cv };
      }
      ctx.drawImage(partCache.cv, 0, 0, Lo.leftW, Lo.topH);
    }
    const lbl = (t, x, y) => { ctx.fillStyle = cols.faint || cols.muted; ctx.font = '600 10.5px "IBM Plex Sans", sans-serif'; ctx.fillText(t.toUpperCase().split('').join(' '), x, y); };
    const PC = { G0: '#e6474d', G1: '#12b887', G2: '#4dabf7', G3: '#8c80fa', WZW: '#9aa1a9' };
    const draw = cs => {
      const dpr = Math.min(2, window.devicePixelRatio || 1), Lo = lay(), W = Lo.W, H = Lo.H;
      if (c2.width !== Math.round(W * dpr) || c2.height !== Math.round(H * dpr)) { c2.width = Math.round(W * dpr); c2.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = cols.bg || '#1a1f24'; ctx.fillRect(0, 0, W, H);
      if (!UI.stock) return;
      paint();
      const s = ST();
      const X = x => (x - view.cx) * view.s + Lo.leftW / 2, Y = y => Lo.topH / 2 + 12 - (y - view.cy) * view.s;
      const tool = cs.tool >= 0 ? S.tools[cs.tool] : null, p = cs.pos;
      const tcol = tool ? toolColor(tool) : cols.muted;
      const inMat = p.z < s.H;
      const wOn = GFX.showWks !== false && cs.m && cs.m.frame && (cs.m.zp !== 'G53' || cs.m.frame.shifted);
      const poly = (pts, map) => { ctx.beginPath(); pts.forEach((q, i) => { const [a, b] = map(q); if (i) ctx.lineTo(a, b); else ctx.moveTo(a, b); }); ctx.stroke(); };
      const paths = map => {
        if (!GFX.showPath || !SIM.res) return;
        ctx.lineWidth = 1.4;
        for (const m of SIM.res.moves) {
          if (m.len < 1e-9) continue;
          ctx.globalAlpha = m.t1 <= SIM.T + 1e-6 ? 1 : 0.3;
          ctx.strokeStyle = PC[m.kind] || PC.G1;
          ctx.setLineDash(m.kind === 'G0' || m.kind === 'WZW' ? [5, 4] : []);
          poly(m.pts, map);
        }
        ctx.globalAlpha = 1; ctx.setLineDash([]);
      };

      /* --- Draufsicht --- */
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, Lo.leftW, Lo.topH); ctx.clip();
      // Umriss des Rohteils (Rechteck, Kreis oder Vieleck)
      const outl = () => {
        ctx.beginPath();
        if (s.shape) s.shape.outline(s.shape.form === 'rund' ? 180 : 0).forEach((q, k) => { const a = X(s.x0 + q[0]), b = Y(s.y0 + q[1]); if (k) ctx.lineTo(a, b); else ctx.moveTo(a, b); });
        else ctx.rect(X(s.x0) + .5, Y(s.y0 + s.B) + .5, s.L * view.s - 1, s.B * view.s - 1);
        ctx.closePath();
      };
      ctx.fillStyle = cols.top; outl(); ctx.fill();
      const pv = GFX.part && SIM.res === GFX.part.res && Math.abs(SIM.T - GFX.part.T) < 1e-9 ? GFX.part : null;
      if (pv) drawPart(pv, X, Y, Lo, dpr);
      else {
        ctx.imageSmoothingEnabled = false;
        if (off) ctx.drawImage(off, X(s.x0), Y(s.y0 + s.B), s.L * view.s, s.B * view.s);
      }
      ctx.lineWidth = 1; ctx.strokeStyle = cols.line; outl(); ctx.stroke();
      paths(q => [X(q.x), Y(q.y)]);
      if (GFX.showContour && SIM.res && SIM.res.contours) {
        for (const [c, w] of [['#1c232b', 4.5], ['#f5b700', 2.5]]) {
          ctx.lineWidth = w; ctx.strokeStyle = c;
          for (const k of SIM.res.contours) for (const e of k.els) poly(e.pts, q => [X(q.x), Y(q.y)]);
        }
      }
      const axes = (x, y, label, c, f) => {
        const L = 22;
        const ph = f ? f.phi * Math.PI / 180 : 0, mx = f ? f.mx : 1, my = f ? f.my : 1;
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ee6262'; ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x) + L * Math.cos(ph) * mx, Y(y) - L * Math.sin(ph) * mx); ctx.stroke();
        ctx.strokeStyle = '#46b862'; ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x) - L * Math.sin(ph) * my, Y(y) - L * Math.cos(ph) * my); ctx.stroke();
        zeroCanvas(ctx, X(x), Y(y), Math.max(4, Math.min(10, view.s * 3)), label);   // mit dem Zoom: etwa 3 mm Radius   // Symbol ohne Buchstaben
      };
      if (GFX.showWks !== false) axes(MO.x, MO.y, 'M', '#8f98a2');
      if (wOn) axes(cs.m.frame.ox, cs.m.frame.oy, 'W', cols.accent, cs.m.frame);
      { const r = tool ? Math.max(tool.D / 2 * view.s, 3) : 6;
        ctx.lineWidth = 2; ctx.setLineDash(inMat ? [] : [4, 3]);
        ctx.fillStyle = tool ? tcol + (inMat ? '80' : '33') : 'rgba(143,152,162,.25)'; ctx.strokeStyle = tcol;
        ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        { const ax = cs.m && cs.m.frame && cs.m.frame.axis;   // geschwenkt: Werkzeugachse in der Draufsicht
          if (ax && tool && Math.hypot(ax[0], ax[1]) > 1e-6) { const Lk = Math.max(tool.L || 50, (tool.lc || 20) + 5); ctx.lineWidth = Math.max(2, r * 1.2); ctx.strokeStyle = tcol + '55'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(X(p.x), Y(p.y)); ctx.lineTo(X(p.x + ax[0] * Lk), Y(p.y + ax[1] * Lk)); ctx.stroke(); ctx.lineCap = 'butt'; } }
        ctx.lineWidth = 1; ctx.strokeStyle = cols.ink;
        ctx.beginPath(); ctx.moveTo(X(p.x) - 4, Y(p.y)); ctx.lineTo(X(p.x) + 4, Y(p.y)); ctx.moveTo(X(p.x), Y(p.y) - 4); ctx.lineTo(X(p.x), Y(p.y) + 4); ctx.stroke(); }
      ctx.restore();
      lbl('Draufsicht', 12, 62);
      if (!Lo.sides) return;

      /* --- Seitenansichten: vorn (X-Z) unter der Draufsicht, rechts (Y-Z) neben der Draufsicht --- */
      ctx.fillStyle = cols.sep; ctx.fillRect(0, Lo.topH, Lo.leftW, 1); ctx.fillRect(Lo.leftW, 0, 1, Lo.topH + 1);
      const zTop = Lo.frontY + Math.max(40, Lo.frontH * 0.42);
      const Z = z => zTop - (z - s.H) * view.s;
      const Zx = z => Lo.leftW + ZOFF - (z - s.H) * view.s;   // rechts: Oberseite zur Draufsicht hin, Z+ nach links
      const elev = (o) => {
        // o.P(a, z) → Bildschirm; a = Koordinate entlang der Ansicht (X bzw. Y), z = Höhe über Rohteilunterseite
        const P = o.P, L2 = (a1, z1, a2, z2) => { const [x1, y1] = P(a1, z1), [x2, y2] = P(a2, z2); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); };
        const poly = pts => { ctx.beginPath(); pts.forEach(([a, z], i) => { const [x, y] = P(a, z); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); };
        ctx.save(); ctx.beginPath(); ctx.rect(...o.clip); ctx.clip();
        const cw = o.len / o.n, ex = i => o.a0 + i * cw, xc = i => o.a0 + (i + 0.5) * cw;
        const lev = o.lev;
        if (lev && lev[0]) {
          // Umriss (höchste Stelle je Spalte) als Fläche
          const pts = [[o.a0, 0]];
          for (let i = 0; i < o.n; i++) { const t = lev[i] ? lev[i].top : s.H; pts.push([ex(i), t], [ex(i + 1), t]); }
          pts.push([o.a0 + o.len, 0]); poly(pts);
          ctx.fillStyle = cols.fill; ctx.fill();
          // Kanten sammeln: Grenzen benachbarter Spalten verbinden (waagerecht, schräg oder rund)
          const segs = [];   // [a1, z1, a2, z2, sichtbar]
          const tol = 2.5 * cw;
          const usedL = lev.map(T => (T ? T.map(() => false) : null));
          for (let i = 0; i < o.n; i++) {
            const A = lev[i], B = lev[i + 1]; if (!A) continue;
            const usedR = B ? B.map(() => false) : null;
            A.forEach((pt, a) => {
              let best = -1, bd = tol;
              if (B) B.forEach((qt, b) => { if (!usedR[b] && qt.k === pt.k && qt.t === pt.t) { const d = Math.abs(qt.z - pt.z); if (d <= bd) { bd = d; best = b; } } });
              const vis = pt.k !== 'c';
              if (best >= 0) { usedR[best] = true; usedL[i + 1][best] = true; segs.push([xc(i), pt.z, xc(i + 1), B[best].z, vis]); }
              else segs.push([xc(i), pt.z, ex(i + 1), pt.z, vis]);
              if (!usedL[i][a]) segs.push([ex(i), pt.z, xc(i), pt.z, vis]);
            });
          }
          segs.push([o.a0, 0, o.a0 + o.len, 0, true]);
          // Bei runden Konturen liegen mehrere Sprünge nebeneinander: nur den stärksten (längsten) behalten
          const strongest = (i, v, key) => {
            for (let d = -3; d <= 3; d++) {
              const w = d && o.wall[i + d]; if (!w) continue;
              for (const u of w[key]) { const ov = Math.min(u[1], v[1]) - Math.max(u[0], v[0]); if (ov >= 0.7 * (v[1] - v[0]) && (u[2] > v[2] || (u[2] === v[2] && d < 0))) return false; }
            }
            return true;
          };
          // Enden seitlicher Nuten: Hohlraum in der einen Spalte, in der Nachbarspalte nicht
          for (let i = 0; i <= o.n; i++) {
            const A = (lev[i - 1] && lev[i - 1].gaps) || [], B = (lev[i] && lev[i].gaps) || [];
            const same = (u, v) => Math.abs(u[0] - v[0]) < 0.6 && Math.abs(u[1] - v[1]) < 0.6;
            for (const u of A) if (!B.some(v => same(u, v))) segs.push([ex(i), u[0], ex(i), u[1], u[2]]);
            for (const v of B) if (!A.some(u => same(u, v))) segs.push([ex(i), v[0], ex(i), v[1], v[2]]);
          }
          for (let i = 0; i <= o.n; i++) {
            const w = o.wall[i]; if (!w) continue;
            for (const v of w.hid) if (strongest(i, v, 'hid')) segs.push([ex(i), v[0], ex(i), v[1], false]);
            for (const v of w.vis) if (strongest(i, v, 'vis')) segs.push([ex(i), v[0], ex(i), v[1], true]);
          }
          ctx.lineCap = 'butt';
          for (const vis of [false, true]) {
            ctx.setLineDash(vis ? [] : [4, 3]); ctx.lineWidth = vis ? 1.4 : 1;
            ctx.strokeStyle = vis ? cols.edge : cols.hidden;
            if (vis) {
              ctx.beginPath();
              for (const g of segs) if (g[4]) L2(g[0], g[1], g[2], g[3]);
              ctx.stroke();
            } else {
              // verdeckte Kanten bestehen aus vielen kurzen Stücken: das Strichmuster am Bildschirmort ausrichten,
              // damit aneinanderstoßende Stücke eine durchgehende Strichlinie ergeben
              for (const g of segs) {
                if (g[4]) continue;
                const [x1, y1] = P(g[0], g[1]), [x2, y2] = P(g[2], g[3]), dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy);
                if (l < 1e-6) continue;
                ctx.lineDashOffset = -((x1 * dx + y1 * dy) / l);
                ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
              }
              ctx.lineDashOffset = 0;
            }
          }
          ctx.setLineDash([]);
        }
        paths(q => P(o.pick(q), q.z));
        if (tool) {
          const r = tool.D / 2, x = o.pa, z = Math.min(p.z, o.zMax), lc = tool.lc || 20, Lk = Math.max(tool.L || 50, lc + 5);
          // Umriss des Schneidteils aus der Werkzeugkontur (gilt für alle Werkzeugarten)
          const OL = PAL.toolOutline(tool), cutP = OL.filter(q => q.part === 'cut'), zc = cutP[cutP.length - 1].z;
          const pts = [...cutP.map(q => [x + q.r, z + q.z]), ...cutP.slice().reverse().map(q => [x - q.r, z + q.z])];
          // geschwenktes Werkzeug (G15/G16): Umriss entlang der projizierten Werkzeugachse kippen
          const ax = cs.m && cs.m.frame && cs.m.frame.axis;
          let tw = q => q;
          if (ax) {
            const nA = o.pick({ x: ax[0], y: ax[1], z: 0 }), nZ = ax[2], pl = Math.hypot(nA, nZ) || 1, pA = nZ / pl, pZ = -nA / pl;
            tw = ([a, zz]) => { const u = a - x, hh = zz - z; return [x + hh * nA + u * pA, z + hh * nZ + u * pZ]; };
          }
          // Schaft (und Hals) grau, darüber der Schneidteil in Werkzeugfarbe
          const body = OL.filter(q => q.part !== 'holder' && q.z >= zc - 1e-9 && q.z <= Lk + 1e-9), zT = Math.max(Lk, zc + 1);
          if (body.length) {
            const bz = [...body, { r: body[body.length - 1].r, z: zT }];
            poly([...bz.map(q => [x + q.r, z + q.z]), ...bz.slice().reverse().map(q => [x - q.r, z + q.z])].map(tw)); ctx.fillStyle = '#c7ccd3'; ctx.fill();
          }
          poly(pts.map(tw)); ctx.fillStyle = tcol + (inMat ? 'cc' : '99'); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = tcol; ctx.stroke();
        }
        if (wOn) {
          const wa = o.wa, wzz = cs.m.frame.oz !== undefined ? cs.m.frame.oz : s.H;
          const [wx, wy] = P(wa, wzz), [ax, ay] = P(wa + 1, wzz), [zx, zy] = P(wa, wzz + 1);
          const n = (dx, dy) => { const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
          const da = n(ax - wx, ay - wy), dz = n(zx - wx, zy - wy);
          ctx.lineWidth = 2;
          ctx.strokeStyle = o.hc; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + da[0] * 22, wy + da[1] * 22); ctx.stroke();
          ctx.strokeStyle = '#5b9cf0'; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + dz[0] * 22, wy + dz[1] * 22); ctx.stroke();
          ctx.fillStyle = cols.accent; ctx.beginPath(); ctx.arc(wx, wy, 4, 0, 7); ctx.fill();
          ctx.font = '600 11px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
          ctx.fillStyle = '#5b9cf0'; ctx.fillText('Z+', wx + dz[0] * 34, wy + dz[1] * 34 + 4);
          ctx.fillStyle = o.hc; ctx.fillText(o.hn, wx + da[0] * 34, wy + da[1] * 34 + 4);
          ctx.textAlign = 'start';
        }
        ctx.restore();
      };
      elev({ clip: [0, Lo.frontY, Lo.leftW, Lo.frontH], P: (a, z) => [X(a), Z(z)], a0: s.x0, len: s.L, lev: levX, wall: wallX, n: UI.stock.nx,
        pa: p.x, pick: q => q.x, wa: wOn ? cs.m.frame.ox : 0, hc: '#ee6262', hn: 'X+', zMax: s.H + (zTop - Lo.frontY - 26) / view.s });
      elev({ clip: [Lo.leftW + 1, 0, Lo.sideW, Lo.topH], P: (a, z) => [Zx(z), Y(a)], a0: s.y0, len: s.B, lev: levY, wall: wallY, n: UI.stock.ny,
        pa: p.y, pick: q => q.y, wa: wOn ? cs.m.frame.oy : 0, hc: '#46b862', hn: 'Y+', zMax: s.H + (ZOFF - 26) / view.s });
      lbl('Ansicht von vorn', 12, Lo.frontY + 18); lbl('Ansicht von rechts', Lo.leftW + 12, 62);
    };
    let drag = null;
    c2.addEventListener('contextmenu', e => e.preventDefault());
    c2.addEventListener('pointerdown', e => { c2.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY }; });
    c2.addEventListener('pointermove', e => {
      if (!drag) return;
      view.cx -= (e.clientX - drag.x) / view.s; view.cy += (e.clientY - drag.y) / view.s;
      drag = { x: e.clientX, y: e.clientY }; GFX.dirty = true;
    });
    const end = () => { drag = null; };
    c2.addEventListener('pointerup', end); c2.addEventListener('pointercancel', end);
    c2.addEventListener('wheel', e => {
      e.preventDefault();
      const r = c2.getBoundingClientRect(), Lo = lay(), mx = e.clientX - r.left - Lo.leftW / 2, my = e.clientY - r.top - (Lo.topH / 2 + 12);
      const wx = view.cx + mx / view.s, wy = view.cy - my / view.s;
      view.s = Math.max(0.2, Math.min(80, view.s * Math.exp(-e.deltaY * 0.0012)));
      view.cx = wx - mx / view.s; view.cy = wy + my / view.s; GFX.dirty = true;
    }, { passive: false });
    new ResizeObserver(() => { GFX.dirty = true; }).observe(c2);
    return { buildStock, fit, draw, readCols, invalidate() { full = true; } };
  }

  // Ausweichlösung: ohne WebGPU läuft nur die 2D-Simulation
  const GPUHINT = 'Die 3D-Ansicht braucht WebGPU – z. B. aktuelles Chrome oder Edge, Safari ab Version 26 oder Firefox ab Version 141 (Windows). Unter Linux und auf älteren Geräten fehlt es oft noch.';
  function init2D(reason) {
    const c2 = UI.canvas.cloneNode(false); UI.canvas.replaceWith(c2); UI.canvas = c2;
    $('noGLWhy').textContent = (reason ? `Grund: ${reason}. ` : '') + GPUHINT;
    $('noGL').hidden = false;
    $('noGLClose').addEventListener('click', () => { $('noGL').hidden = true; });
    document.querySelectorAll('[data-view="iso"],[data-view="front"],[data-view="right"],#btnOrtho').forEach(b => { b.hidden = true; });
    if ($('lblW')) { $('lblW').remove(); $('lblM').remove(); }
    ['lblWX', 'lblWY', 'lblWZ'].forEach(id => { $(id).hidden = true; });
    $('dimSw').hidden = true; $('btnSides').hidden = false;
    if ($('gl2d')) $('gl2d').hidden = true;
    const R = make2D(c2);
    GFX.buildStock = R.buildStock; GFX.fit = R.fit; GFX.draw = R.draw; GFX.readTheme = R.readCols;
    if (UI.stock) R.buildStock();
    document.querySelectorAll('[data-view="top"]').forEach(b => b.addEventListener('click', () => GFX.fit()));
  }

  return { GPUHINT, init2D, make2D };
};
