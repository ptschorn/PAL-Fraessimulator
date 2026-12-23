/* ===== CNC-Lab Drehen: Befehlsübersicht =====
   Seite, Texte und Steuerung: js/lernen/befehlsseite.js (gemeinsam mit dem Fräsen).
   Hier: Zeichnung der kleinen Vorschau als Halbschnitt mit Werkstoffabtrag, Bahn und Werkzeug. */
const DBEFUI = (() => {
  'use strict';
  const { nS, short } = LEHR, STOCK = DVORGABE.stock, TOOLS = DREH.DEFAULT_TOOLS, KEY = 'cnclab-drehen-befehl';
  const KC = { G0: '#e6474d', G1: '#12b887', G2: '#4dabf7', G3: '#8c80fa', G33: '#8c80fa', G4: '#12b887' };

  function makePreview(root, imSimulator) {
    let grid = null, bild = [], imgDirty = true, sc = {}, TH = null, cur = { mi: 0, f: 0 }, bisT = 0;
    const VS = LEHR.vorschau(root, {
      felder: ['x', 'z'], anim: 'Vorschau: Halbschnitt mit Werkzeugbahn', imSimulator, zeichnen, stand,
      beschriftung: '<span class="lcap" style="left:8px;top:6px">Halbschnitt</span>',
      setze: neuesTeil, zeit: seek, farben() { TH = null; imgDirty = true; }
    }), { P } = VS;

    function neuesTeil() {
      grid = DMAT.create(STOCK, 4);      // gröber als in der Simulation – reicht für die kleine Vorschau und rechnet schnell
      cur = { mi: 0, f: 0 }; bisT = 0; imgDirty = true; bild = []; sc = {};
    }
    const formen = {}, form = n => (TOOLS[n] ? formen[n] || (formen[n] = DREH.toolShape(TOOLS[n])) : null);
    const posOf = (m, f) => ({ z: m.a.z + (m.b.z - m.a.z) * f, r: m.a.r + (m.b.r - m.a.r) * f });
    function seek(T) {
      if (T < bisT - 1e-9) neuesTeil();
      const M = P.res.moves; bisT = T;
      while (cur.mi < M.length) {
        const m = M[cur.mi], ende = T >= m.t1 - 1e-9;
        if (!ende && T <= m.t0) break;
        const f = ende ? 1 : (T - m.t0) / m.dur, sh = form(m.tool);
        if (f > cur.f) { const e = DMAT.bewegen(grid, m, TOOLS[m.tool], sh, cur.f, f); if (e.g !== grid) { grid = e.g; bild = []; imgDirty = true; } else if (e.weg) imgDirty = true; }
        cur.f = f;
        if (!ende) break;
        cur.mi++; cur.f = 0;
      }
    }
    const spNr = () => { const M = P.res.moves, m = M[Math.min(cur.mi, M.length - 1)]; return m ? m.sp || 0 : 0; };
    function lage() {
      const M = P.res.moves, m = M[Math.min(cur.mi, M.length - 1)];
      return { m, pos: cur.mi >= M.length ? m.b : posOf(m, cur.f) };
    }
    function stand() {
      const { m, pos } = lage(), t = TOOLS[m.tool];
      return {
        werte: { x: m.fr ? pos.r : 2 * pos.r, z: pos.z - m.w0 }, art: m.kind, zeile: m.line,
        technik: [t ? `T${m.tool} ${t.name}` : 'kein Werkzeug', m.spin ? `S ${Math.round(m.fr ? m.n : DREH.drehzahl(m, pos.r))} 1/min` : 'Spindel aus', m.kind === 'G0' ? null : m.pitch ? `Steigung ${nS(m.pitch)} mm` : `F ${nS(m.F)}${m.g95 ? ' mm/U' : ''}`,
          m.cool ? 'Kühlmittel an' : null, m.srk === 41 ? 'G41: Schneide links der Kontur' : m.srk === 42 ? 'G42: Schneide rechts der Kontur' : null, m.cycle || null],
        meldung: m.kind === 'G4' && P.T > m.t0 && P.T < m.t1 ? `Verweilzeit ${nS(m.dur)} s` : ''
      };
    }

    /* Zeichnen */
    function readTH() {
      const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim(), light = document.documentElement.dataset.theme === 'light';
      TH = { stock: light ? [150, 160, 171] : [176, 185, 195], chuck: light ? '#7d8791' : '#4a525b', jaw: light ? '#5d6670' : '#5f6871', faint: light ? 'rgba(20,30,40,.18)' : 'rgba(255,255,255,.16)', label: g('--ink-2') || '#c7ced6', axis: light ? 'rgba(20,30,40,.45)' : 'rgba(255,255,255,.4)', hi: g('--acc-hi') || '#3cc0bf' };
    }
    function updImg() {
      if (!imgDirty) return;
      const b = TH.stock;
      for (let s = 0; s < (grid.fr ? 2 : 1); s++) {
        if (!bild[s]) { const c = document.createElement('canvas'); c.width = grid.nz; c.height = grid.nr; const x = c.getContext('2d'); bild[s] = { c, x, d: x.createImageData(grid.nz, grid.nr) }; }
        const u32 = new Uint32Array(bild[s].d.data.buffer);
        for (let j = 0; j < grid.nr; j++) {
          const y = grid.nr - 1 - j, f = 0.86 + 0.14 * (j / grid.nr), c = (255 << 24) | (Math.round(b[2] * f) << 16) | (Math.round(b[1] * f) << 8) | Math.round(b[0] * f), r = (s ? -1 : 1) * (j + 0.5) * grid.h;
          for (let i = 0; i < grid.nz; i++) u32[y * grid.nz + i] = grid.cells[j * grid.nz + i] && !(grid.fr && DFR.wert(grid, r, 0, grid.z0 + (i + 0.5) * grid.h) <= 0) ? c : 0;
        }
        bild[s].x.putImageData(bild[s].d, 0, 0);
      }
      imgDirty = false;
    }
    // Rohteil (aus dem Futter) plus Bahn im Arbeitsraum, Achse in der Mitte (gespiegelt)
    function ausschnitt(w, h) {
      const g = grid, z0 = g.chuck.jaw.z0 - 6; let z1 = g.z0 + g.L + 8, rm = g.R + 6;
      if (P.res) for (const m of P.res.moves) if ((m.sp || 0) === spNr()) for (const p of [m.a, m.b]) if (p.z < g.z0 + g.L + 33 && p.r < g.R + 25) { z1 = Math.max(z1, p.z + 3); rm = Math.max(rm, p.r + 3); }
      const s = Math.min((w - 16) / (z1 - z0), (h - 16) / (2 * rm));
      return { s, ox: (w - (z1 - z0) * s) / 2 - z0 * s, oy: h / 2 };
    }
    function zeichnen(ctx, w, h) {
      if (!TH) readTH();
      if (P.res && P.res.moves.length) {
        // angetriebenes Werkzeug: Draufsicht der Bearbeitungsebene statt des Halbschnitts
        const { m } = lage(), lc = root.querySelector('.lcap'); if (lc) lc.hidden = !!m.fr;
        if (m.fr) {
          Object.assign(sc, { grid, fr: m.fr, lage: m.fr.p.map((v, i) => v + (m.fr.q[i] - v) * (cur.mi >= P.res.moves.length ? 1 : cur.f)), sp: m.sp, wz: m.w0, moves: P.res.moves, contours: P.res.contours, upto: cur.mi, tools: TOOLS, tool: m.tool, opt: { path: true, contour: true } });
          DVIEW.drawEbene(ctx, sc, 6, 6, w - 12, h - 12, document.documentElement.dataset.theme === 'light');
          return;
        }
      }
      const V = ausschnitt(w, h), X = z => V.ox + z * V.s, Y = r => V.oy - r * V.s, Ym = r => V.oy + r * V.s, g = grid, ch = g.chuck;
      ctx.fillStyle = TH.chuck; ctx.fillRect(X(ch.body.z0), Y(ch.body.r1), (ch.body.z1 - ch.body.z0) * V.s, 2 * ch.body.r1 * V.s);
      ctx.fillStyle = TH.jaw;
      for (const yy of [Y(ch.jaw.r1), Ym(ch.jaw.r0)]) ctx.fillRect(X(ch.jaw.z0), yy, (ch.jaw.z1 - ch.jaw.z0) * V.s, (ch.jaw.r1 - ch.jaw.r0) * V.s);
      // Werkstoff (oben und gespiegelt unten)
      updImg();
      ctx.imageSmoothingEnabled = false;
      const zx = X(g.z0), zw = g.nz * g.h * V.s, hh = g.nr * g.h * V.s;
      ctx.drawImage(bild[0].c, zx, Y(g.nr * g.h), zw, hh);
      ctx.save(); ctx.translate(0, 2 * V.oy); ctx.scale(1, -1); ctx.drawImage((bild[1] || bild[0]).c, zx, Y(g.nr * g.h), zw, hh); ctx.restore();
      if (g.pin) { ctx.fillStyle = TH.jaw; for (const p of g.pin.teile) for (const S of [Y, Ym]) { ctx.beginPath(); p.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](X(q.z), S(q.r))); ctx.fill(); } }
      ctx.strokeStyle = TH.axis; ctx.lineWidth = 1; ctx.setLineDash([12, 3, 2, 3]); ctx.beginPath(); ctx.moveTo(0, V.oy); ctx.lineTo(w, V.oy); ctx.stroke(); ctx.setLineDash([]);
      if (!P.res) return;
      const zug = pts => { ctx.beginPath(); pts.forEach((p, i) => { if (i) ctx.lineTo(X(p.z), Y(p.r)); else ctx.moveTo(X(p.z), Y(p.r)); }); };
      ctx.lineWidth = 2; ctx.strokeStyle = '#f5b700';
      for (const k of P.res.contours) if (!k.fr && (k.sp || 0) === spNr()) for (const e of k.els) { zug(e.pts); ctx.stroke(); }
      // Bahn: ganz blass, gefahrener Teil farbig
      const M = P.res.moves;
      ctx.lineWidth = 1; ctx.strokeStyle = TH.faint; ctx.beginPath();
      for (const m of M) if (!m.fr && (m.sp || 0) === spNr()) { ctx.moveTo(X(m.a.z), Y(m.a.r)); ctx.lineTo(X(m.b.z), Y(m.b.r)); }
      ctx.stroke();
      ctx.lineWidth = 1.6;
      for (let i = 0; i < M.length && i <= cur.mi; i++) {
        const m = M[i]; if (m.fr || (m.sp || 0) !== spNr()) continue;
        ctx.strokeStyle = KC[m.kind] || KC.G1; ctx.setLineDash(m.kind === 'G0' ? [5, 4] : []);
        zug([m.a, i < cur.mi ? m.b : posOf(m, cur.f)]); ctx.stroke();
      }
      ctx.setLineDash([]);
      // Werkstücknullpunkt
      const wx = X(M.length ? lage().m.w0 : P.res.wz);
      ctx.fillStyle = TH.hi; ctx.beginPath(); ctx.arc(wx, V.oy, 4, 0, 7); ctx.fill();
      ctx.fillStyle = TH.label; ctx.font = '600 11px IBM Plex Mono, monospace'; ctx.fillText('W', wx + 6, V.oy + 14);
      // Werkzeug mit Halter
      if (!M.length) return;
      const { m, pos } = lage(), t = TOOLS[m.tool]; if (!t) return;
      const poly = pts => { zug(pts.map(q => ({ z: q.z + pos.z, r: q.r + pos.r }))); ctx.closePath(); };
      ctx.fillStyle = 'rgba(70,78,88,.92)';
      for (const hp of DREH.holderParts(t)) { poly(hp.poly); ctx.fill(); }
      ctx.fillStyle = DVIEW.toolColor(t); poly(form(m.tool)); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#e6474d'; ctx.beginPath(); ctx.arc(X(pos.z), Y(pos.r), 2.5, 0, 7); ctx.fill();
    }
    VS.set();
    return VS;
  }

  function gruppen() {
    const G = new Map();
    DBEF.forEach((l, i) => { if (!G.has(l.g)) G.set(l.g, []); G.get(l.g).push([l.k, short(l), i]); });
    return [...G];
  }
  const seite = LEHR.befehlsseite({
    liste: DBEF, bereich: 'drehen', merker: KEY, titel: 'PAL-Befehle für das Drehen', gruppen, lauf: code => DREH.run(code, { stock: STOCK }),
    vorschau: makePreview(document.getElementById('bPrev'), code => DAPP.open(code, `Befehl ${(DBEF[LEHR.store.get(KEY, 0)] || DBEF[0]).k} – Beispiel`, 'befehle')),
    zeigen: () => DAPP.show('befehle')
  });
  LEHR.bereit();
  return seite;
})();
