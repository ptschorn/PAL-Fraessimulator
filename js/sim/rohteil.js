/* ===== Rohteil und Nullpunkte =====
   Teil der Simulator-Oberfläche (oberflaeche.js). Gemeinsame Werte und Funktionen kommen über UI;
   „UI.name“ wird erst beim Zugriff gelesen (Werte, die sich ändern oder später entstehen). */
(globalThis.PALUI = globalThis.PALUI || {}).rohteil = UI => {
  const { $, $$, MATS, S, VISE_H, CHUCK_H, zBase, zeroSvg, clone, fmt, hex, interpret, num, saveState, setMO, shiftZero,
    updateSetupKeys } = UI;
  const clampOf = m => (m.chuck ? 'chuck' : m.vise ? 'vise' : 'tisch');
  const formOf = st => (st.form === 'rund' || st.form === 'eck' ? st.form : 'quader');
  // Maße des umschließenden Rechtecks (Rund/Vieleck) bzw. des Quaders
  const dims = st => { const sh = PAL.stockShape(st); return sh ? { L: sh.L, B: sh.B, sh } : { L: st.L, B: st.B, sh: null }; };
  const overOf = (st, m) => { const v = +m.over; return Number.isFinite(v) && v > 0 ? Math.min(v, st.H - 0.5) : st.H / 2; };
  /* ---------------- Rohteil & Nullpunkte ---------------- */
  const ZPS = ['G54', 'G55', 'G56', 'G57'];
  const PTS = (() => {
    const out = {};
    for (const [xk, xn] of [[0, 'links'], [1, 'rechts']]) for (const [yk, yn] of [[0, 'vorne'], [1, 'hinten']]) for (const [zk, zn] of [[1, 'oben'], [0, 'unten']])
      out[`c${xk}${yk}${zk}`] = { fx: xk, fy: yk, fz: zk, name: `Ecke ${xn} ${yn} ${zn}` };
    out.ctop = { fx: 0.5, fy: 0.5, fz: 1, name: 'Mitte oben' };
    out.cbot = { fx: 0.5, fy: 0.5, fz: 0, name: 'Mitte unten' };
    return out;
  })();
  const SNUM = [['stL', 'stock', 'L', 1], ['stB', 'stock', 'B', 1], ['stH', 'stock', 'H', 0.5], ['stX', 'stock', 'x0'], ['stY', 'stock', 'y0'],
    ['stD', 'stock', 'D', 1], ['stSW', 'stock', 'SW', 1], ['stOver', 'machine', 'over', 0.5],
    ['mRapid', 'machine', 'rapid', 100], ['mMaxRpm', 'machine', 'maxRpm', 100]];
  const STOCKED = {
    D: null, dirty: false, target: 'G54',
    enter() { if (!this.dirty) this.D = { stock: clone(S.stock), zero: clone(S.zero), machine: clone(S.machine) }; this.render(); },
    render() {
      const D = this.D;
      const st = D.stock, form = formOf(st);
      if (form === 'rund' && D.machine.vise) { setClamp('chuck'); this.change(); }   // Zylinder nicht im Schraubstock
      const cl = clampOf(D.machine);
      if (st.D === undefined) st.D = Math.min(st.L, st.B);
      if (st.SW === undefined) st.SW = Math.min(st.L, st.B);
      if (!st.n) st.n = 6;
      for (const [id, g, k] of SNUM) if (document.activeElement !== $(id)) $(id).value = k === 'over' ? +overOf(st, D.machine).toFixed(3) : D[g][k];
      if (document.activeElement !== $('stN')) $('stN').value = String(st.n);
      for (const el of $$('[data-only]')) el.hidden = el.dataset.only !== form;
      for (const a of ['x', 'y', 'z']) { const el = $('mTcp' + a.toUpperCase()); if (document.activeElement !== el) el.value = D.machine.tcp[a]; }
      $('stForm').value = form; $('stMat').value = st.mat || 'alu'; $('stClamp').value = cl;
      $('stClamp').querySelector('[value="chuck"]').disabled = form !== 'rund';
      $('stClamp').querySelector('[value="vise"]').disabled = form === 'rund';   // Zylinder: Futter statt Schraubstock
      $('overFld').hidden = cl === 'tisch';
      const zb = zBase(D.machine);
      const how = cl === 'chuck' ? `Das Rohteil ist im Dreibackenfutter gespannt und steht ${num(overOf(st, D.machine))} mm über den Backen`
        : cl === 'vise' ? `Das Rohteil ist im Schraubstock (${VISE_H} mm hoch) auf 12 mm Parallelunterlagen gespannt und steht ${num(overOf(st, D.machine))} mm über den Backen`
        : 'Das Rohteil liegt auf 12 mm hohen Parallelunterlagen auf dem Tisch';
      const lage = form === 'quader' ? 'Lage = linke vordere untere Ecke' : 'Lage = linke vordere untere Ecke des umschließenden Rechtecks';
      $('stockNote').textContent = how + `, seine Unterseite also bei Z ${num(zb)}. ${lage} in Maschinenkoordinaten. M liegt links vorne auf der Tischoberfläche.`;
      this.table(); this.svg(); updateSetupKeys();
    },
    table() {
      const D = this.D, tb = $('zpTable').tBodies[0];
      if (!tb.children.length) {
        tb.innerHTML = ZPS.map(g => `<tr data-g="${g}" title="${g} als Ziel für die Eckenauswahl wählen"><td class="l tn">${g}</td>${['x', 'y', 'z'].map(a => `<td><input type="number" step="any" data-g="${g}" data-a="${a}" aria-label="${g} ${a.toUpperCase()}"></td>`).join('')}</tr>`).join('');
      }
      for (const tr of tb.children) {
        tr.classList.toggle('sel', tr.dataset.g === this.target);
        for (const el of tr.querySelectorAll('input')) if (document.activeElement !== el) el.value = +(+D.zero[el.dataset.g][el.dataset.a]).toFixed(4);
      }
      const z = D.zero[this.target];
      const dir = (v, neg, pos) => (Math.abs(v) < 1e-9 ? null : `${num(Math.abs(v))} mm ${v < 0 ? neg : pos}`);
      const parts = [dir(z.x, 'links', 'rechts'), dir(z.y, 'vor', 'hinter'), dir(z.z, 'unter', 'über')].filter(Boolean);
      $('zpNote').textContent = `Werte in Maschinenkoordinaten. M liegt links vorne auf der Tischoberfläche. ` +
        (parts.length ? `W von ${this.target} liegt ${parts.join(', ').replace(/, ([^,]*)$/, ' und $1')} M.` : `${this.target} liegt genau auf M.`);
    },
    ptCoords(k) { const s = this.D.stock, d = dims(s), p = PTS[k]; return { x: s.x0 + p.fx * d.L, y: s.y0 + p.fy * d.B, z: p.fz * s.H + zBase(this.D.machine) }; },
    // wählbare Bezugspunkte: Quader alle Ecken und Mitten, Rund und Vieleck nur die Mitten
    ptKeys() { return formOf(this.D.stock) === 'quader' ? Object.keys(PTS) : ['ctop', 'cbot']; },
    selected() {
      const z = this.D.zero[this.target];
      for (const k of this.ptKeys()) { const c = this.ptCoords(k); if (Math.abs(c.x - z.x) < 1e-6 && Math.abs(c.y - z.y) < 1e-6 && Math.abs(c.z - z.z) < 1e-6) return k; }
      return null;
    },
    svg() {
      const s = this.D.stock, sel = this.selected(), dm = dims(s), L = dm.L, B = dm.B;
      const ez = Math.max(1, Math.min(4, 0.2 * Math.max(L, B) / s.H)), Hh = s.H * ez;
      const ux = [0.91, 0.414], uy = [0.894, -0.447];
      const raw = (x, y, z) => [x * ux[0] + y * uy[0], x * ux[1] + y * uy[1] - z];
      const c = [raw(0, 0, 0), raw(L, 0, 0), raw(0, B, 0), raw(L, B, 0), raw(0, 0, Hh), raw(L, 0, Hh), raw(0, B, Hh), raw(L, B, Hh)];
      const minX = Math.min(...c.map(p => p[0])), maxX = Math.max(...c.map(p => p[0])), minY = Math.min(...c.map(p => p[1])), maxY = Math.max(...c.map(p => p[1]));
      const VW = 620, VH = 440, sc = Math.min((VW - 180) / (maxX - minX), (VH - 150) / (maxY - minY));
      const ox = (VW - (maxX - minX) * sc) / 2 - minX * sc, oy = (VH - (maxY - minY) * sc) / 2 - minY * sc + 10;
      const P = (x, y, z) => { const r = raw(x, y, z * ez); return [ox + r[0] * sc, oy + r[1] * sc]; };
      const pp = a => a.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
      const mat = MATS[s.mat || 'alu'][1];
      const shade = (h, f) => { const v = hex(h).map(x => Math.round(x * 255 * f)); return `rgb(${v.join(',')})`; };
      const lighten = h => `rgb(${hex(h).map(x => Math.round((x * 0.7 + 0.3) * 255)).join(',')})`;
      const ang = (a, b) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI).toFixed(1);
      const lbl = (t, p, a, col) => `<text x="${p[0]}" y="${p[1] + 5}" text-anchor="middle" font-family="IBM Plex Mono" font-size="15" fill="${col}"${a !== null ? ` transform="rotate(${a} ${p[0]} ${p[1]})"` : ''}>${t}</text>`;
      const f1 = v => fmt(v, 1).replace(',0', '');
      let g = '';
      if (!dm.sh) {
        const top = [P(0, 0, s.H), P(L, 0, s.H), P(L, B, s.H), P(0, B, s.H)];
        const front = [P(0, 0, s.H), P(L, 0, s.H), P(L, 0, 0), P(0, 0, 0)];
        const right = [P(L, 0, s.H), P(L, B, s.H), P(L, B, 0), P(L, 0, 0)];
        const hid = P(0, B, 0);
        const midF = P(L / 2, 0, s.H * 0.5), midR = P(L, B / 2, s.H * 0.5), hR = P(L, B, s.H / 2);
        g = `<polygon points="${pp(front)}" fill="${shade(mat, 0.92)}" stroke="#6f7a86"/>
          <polygon points="${pp(right)}" fill="${shade(mat, 0.72)}" stroke="#6f7a86"/>
          <polygon points="${pp(top)}" fill="${lighten(mat)}" stroke="#6f7a86"/>
          <path d="M${hid}L${P(0, B, s.H)}M${hid}L${P(0, 0, 0)}M${hid}L${P(L, B, 0)}" stroke="#6f7a86" stroke-width="1.3" stroke-dasharray="6 5" fill="none"/>
          ${lbl('L = ' + f1(L), midF, ang(P(0, 0, 0), P(L, 0, 0)), '#1c232b')}${lbl('B = ' + f1(B), midR, ang(P(L, 0, 0), P(L, B, 0)), '#fff')}
          <text x="${hR[0] + 14}" y="${hR[1] + 5}" font-family="IBM Plex Mono" font-size="15" fill="#3c4651">H = ${f1(s.H)}</text>`;
      } else {
        // Rund / Vieleck: sichtbare Mantelflächen (nach vorn/rechts gewandt), dann Deckfläche
        const O = dm.sh.outline(dm.sh.form === 'rund' ? 72 : 0), n = O.length;
        for (let k = 0; k < n; k++) {
          const a = O[k], b = O[(k + 1) % n], nx = b[1] - a[1], ny = -(b[0] - a[0]), l = Math.hypot(nx, ny) || 1;
          const vis = (nx - 1.018 * ny) / (l * 1.427);   // Blickrichtung der Skizze (1, −1,02) in der Ebene
          if (vis <= 0) continue;
          const quad = [P(a[0], a[1], s.H), P(b[0], b[1], s.H), P(b[0], b[1], 0), P(a[0], a[1], 0)];
          g += `<polygon points="${pp(quad)}" fill="${shade(mat, 0.62 + 0.32 * vis)}" stroke="${dm.sh.form === 'rund' ? shade(mat, 0.62 + 0.32 * vis) : '#6f7a86'}" stroke-width="${dm.sh.form === 'rund' ? 0.8 : 1}"/>`;
        }
        g += `<polygon points="${pp(O.map(q => P(q[0], q[1], s.H)))}" fill="${lighten(mat)}" stroke="#6f7a86"/>`;
        // verdeckte Kanten gestrichelt (wie beim Quader): untere Kante der abgewandten Mantelflächen,
        // beim Vieleck zusätzlich die senkrechten Kanten zwischen zwei abgewandten Flächen
        const visOf = k => { const a = O[k], b = O[(k + 1) % n], nx = b[1] - a[1], ny = -(b[0] - a[0]); return nx - 1.018 * ny > 1e-9; };
        let hd = '';
        for (let k = 0; k < n; k++) {
          if (visOf(k)) continue;
          const a = O[k], b = O[(k + 1) % n];
          hd += `M${P(a[0], a[1], 0)}L${P(b[0], b[1], 0)}`;
          if (dm.sh.form === 'eck' && !visOf((k + n - 1) % n)) hd += `M${P(a[0], a[1], 0)}L${P(a[0], a[1], s.H)}`;
        }
        if (hd) g += `<path d="${hd}" stroke="#6f7a86" stroke-width="1.3" stroke-dasharray="6 5" fill="none"/>`;
        // Umriss unten (sichtbarer Teil reicht für die Form), Maße
        // Maß auf die zum Betrachter gewandte Mantelfläche
        const cx = L / 2, cy = B / 2, rr = Math.min(L, B) / 2 * 0.97, fp = P(cx + rr * 0.447, cy - rr * 0.894, s.H * 0.5);
        const t = dm.sh.form === 'rund' ? 'Ø ' + f1(s.D) : `SW ${f1(dm.sh.SW)} · ${dm.sh.n}-kant`;   // Zylinder bzw. Vieleck
        g += lbl(t, fp, null, '#fff');
        const hR = P(L, B / 2, s.H / 2);
        g += `<text x="${hR[0] + 14}" y="${hR[1] + 5}" font-family="IBM Plex Mono" font-size="15" fill="#3c4651">H = ${f1(s.H)}</text>`;
      }
      for (const k of this.ptKeys()) {
        const p = PTS[k];
        if (k === sel) continue;
        const q = P(p.fx * L, p.fy * B, p.fz * s.H), hidden = k === 'c010' || k === 'cbot';
        g += `<g class="pt" data-pt="${k}" tabindex="0" role="button" aria-label="${p.name} als ${this.target} übernehmen"><circle cx="${q[0]}" cy="${q[1]}" r="18" fill="transparent"/><circle cx="${q[0]}" cy="${q[1]}" r="${hidden ? 8 : 10}" fill="#fff" stroke="#1d4f86" stroke-width="3"${hidden ? ' stroke-dasharray="3 3"' : ''}/></g>`;
      }
      if (sel) {
        const p = PTS[sel], o = P(p.fx * L, p.fy * B, p.fz * s.H), AL = 80;
        const n = v => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
        const dx = n([ux[0], ux[1]]), dy = n([uy[0], uy[1]]);
        const ar = (d, col, lb) => { const e = [o[0] + d[0] * AL, o[1] + d[1] * AL]; const a = Math.atan2(d[1], d[0]) * 180 / Math.PI;
          return `<path d="M${o[0]} ${o[1]}L${e[0]} ${e[1]}" stroke="${col}" stroke-width="4"/><path d="M0 0l-13 -6v12z" fill="${col}" transform="translate(${e[0]} ${e[1]}) rotate(${a})"/><text x="${e[0] + d[0] * 14 - 8}" y="${e[1] + d[1] * 14 + 6}" font-family="IBM Plex Mono" font-size="17" font-weight="600" fill="${col}">${lb}</text>`; };
        g += ar(dx, '#d63a3a', 'X+') + ar(dy, '#2f8a3e', 'Y+') + ar([0, -1], '#2f6fd6', 'Z+');
        g += `<g class="pt" data-pt="${sel}" tabindex="0" role="button" aria-label="${p.name} ist ${this.target}"><circle cx="${o[0]}" cy="${o[1]}" r="18" fill="transparent"/><g transform="translate(${o[0]} ${o[1]})">${zeroSvg('W', 15)}</g></g>`;
      }
      const svgEl = $('cornerSvg');
      svgEl.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
      svgEl.innerHTML = g;
      $('selBadge').innerHTML = sel ? `<b>${PTS[sel].name}</b><span style="color:var(--muted)">→ ist ${this.target}</span>` : `<b>${this.target}</b><span style="color:var(--muted)">frei eingegeben – ${formOf(s) === 'quader' ? 'keine Ecke des Rohteils' : 'nicht die Mitte des Rohteils'}</span>`;
    },
    pick(k) { this.D.zero[this.target] = this.ptCoords(k); this.change(); this.table(); this.svg(); },
    change() { this.dirty = true; updateSetupKeys(); },
    apply() {
      if (!this.dirty) return;
      const viseCh = !!this.D.machine.vise !== !!S.machine.vise || !!this.D.machine.chuck !== !!S.machine.chuck || this.D.machine.over !== S.machine.over;
      const resCh = this.D.machine.res !== S.machine.res || viseCh;
      const stCh = JSON.stringify(this.D.stock) !== JSON.stringify(S.stock) || viseCh;
      S.stock = clone(this.D.stock); S.zero = clone(this.D.zero); S.machine = clone(this.D.machine);
      setMO();
      this.dirty = false; saveState(); applyMat(); interpret(resCh); if (stCh) UI.GFX.fit(true); this.render();
    },
    cancel() { this.dirty = false; this.enter(); }
  };
  for (const [id, g, k, min] of SNUM) $(id).addEventListener('input', e => {
    const v = parseFloat(e.target.value); if (!Number.isFinite(v)) return;
    const before = STOCKED.selected();   // gewählter Bezugspunkt (Ecke/Mitte) bleibt gewählt, wenn sich die Maße ändern
    STOCKED.D[g][k] = min !== undefined ? Math.max(min, v) : v;
    if (before && g === 'stock') STOCKED.D.zero[STOCKED.target] = STOCKED.ptCoords(before);
    STOCKED.change(); if (g === 'machine') STOCKED.render(); else { STOCKED.svg(); STOCKED.table(); }
  });
  for (const a of ['x', 'y', 'z']) $('mTcp' + a.toUpperCase()).addEventListener('input', e => {
    const v = parseFloat(e.target.value); if (!Number.isFinite(v)) return;
    STOCKED.D.machine.tcp[a] = v; STOCKED.change();
  });
  for (const b of $$('[data-rst]')) b.addEventListener('click', e => {
    e.preventDefault();
    const k = b.dataset.rst === 'stX' ? 'x0' : 'y0';
    STOCKED.D.stock[k] = DEFAULTS.stock[k]; $(b.dataset.rst).value = DEFAULTS.stock[k];
    STOCKED.change(); STOCKED.svg(); STOCKED.table();
  });
  $('stMat').addEventListener('change', e => { STOCKED.D.stock.mat = e.target.value; STOCKED.change(); STOCKED.render(); });
  $('zpTable').addEventListener('input', e => {
    const el = e.target; if (!el.dataset.g) return;
    const v = parseFloat(el.value); if (!Number.isFinite(v)) return;
    STOCKED.D.zero[el.dataset.g][el.dataset.a] = v; STOCKED.change(); STOCKED.svg();
  });
  $('zpTable').addEventListener('focusin', e => { if (e.target.dataset.g && e.target.dataset.g !== STOCKED.target) { STOCKED.target = e.target.dataset.g; STOCKED.table(); STOCKED.svg(); } });
  $('zpTable').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-g]'); if (!tr || tr.dataset.g === STOCKED.target) return;
    STOCKED.target = tr.dataset.g; STOCKED.table(); STOCKED.svg();
  });
  $('cornerSvg').addEventListener('click', e => { const g = e.target.closest('[data-pt]'); if (g) STOCKED.pick(g.dataset.pt); });
  $('cornerSvg').addEventListener('keydown', e => { const g = e.target.closest('[data-pt]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); STOCKED.pick(g.dataset.pt); } });
  // Spannmittel wechseln: die Rohteilunterseite ändert ihre Höhe, die Nullpunkte wandern mit (bleiben auf dem Rohteil)
  const setClamp = c => {
    const m = STOCKED.D.machine; if (c === clampOf(m)) return;
    const z0 = zBase(m);
    m.vise = c === 'vise'; m.chuck = c === 'chuck';
    shiftZero(STOCKED.D.zero, zBase(m) - z0);
  };
  $('stClamp').addEventListener('change', e => { setClamp(e.target.value); STOCKED.change(); STOCKED.render(); });
  $('stForm').addEventListener('change', e => {
    const st = STOCKED.D.stock, f = e.target.value; if (f === formOf(st)) return;
    // W in der Rohteilmitte bleibt in der Mitte, wenn sich das umschließende Rechteck ändert
    const wasCenter = ['ctop', 'cbot'].includes(STOCKED.selected()) ? STOCKED.selected() : null;
    if (f === 'quader') delete st.form; else st.form = f;
    if (f !== 'rund' && STOCKED.D.machine.chuck) setClamp('vise');
    if (f === 'rund' && STOCKED.D.machine.vise) setClamp('chuck');
    if (wasCenter) STOCKED.D.zero[STOCKED.target] = STOCKED.ptCoords(wasCenter);
    else if (f !== 'quader' && !STOCKED.selected()) STOCKED.D.zero[STOCKED.target] = STOCKED.ptCoords('ctop');   // Rund/Vieleck: W auf Mitte oben
    STOCKED.change(); STOCKED.render();
  });
  $('stN').addEventListener('change', e => { STOCKED.D.stock.n = +e.target.value; STOCKED.change(); STOCKED.render(); });
  function applyMat() {
    document.documentElement.style.setProperty('--stock', MATS[S.stock.mat || 'alu'][1]);
    if (UI.GFX.readTheme) UI.GFX.readTheme();
  }

  return { STOCKED, applyMat };
};
