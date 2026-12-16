/* ===== Rohteil und Nullpunkte =====
   Teil der Simulator-Oberfläche (oberflaeche.js). Gemeinsame Werte und Funktionen kommen über UI;
   „UI.name“ wird erst beim Zugriff gelesen (Werte, die sich ändern oder später entstehen). */
(globalThis.PALUI = globalThis.PALUI || {}).rohteil = UI => {
  const { $, $$, MATS, S, VISE_H, clone, fmt, hex, interpret, num, saveState, setMO, shiftZero,
    updateSetupKeys } = UI;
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
    ['mRapid', 'machine', 'rapid', 100], ['mMaxRpm', 'machine', 'maxRpm', 100]];
  const STOCKED = {
    D: null, dirty: false, target: 'G54',
    enter() { if (!this.dirty) this.D = { stock: clone(S.stock), zero: clone(S.zero), machine: clone(S.machine) }; this.render(); },
    render() {
      const D = this.D;
      for (const [id, g, k] of SNUM) if (document.activeElement !== $(id)) $(id).value = D[g][k];
      for (const a of ['x', 'y', 'z']) { const el = $('mTcp' + a.toUpperCase()); if (document.activeElement !== el) el.value = D.machine.tcp[a]; }
      for (const b of $$('#matPills [data-mat]')) b.setAttribute('aria-pressed', String(b.dataset.mat === (D.stock.mat || 'alu')));
      for (const b of $$('#clampPills [data-vise]')) b.setAttribute('aria-pressed', String((b.dataset.vise === '1') === !!D.machine.vise));
      const zb = 12 + (D.machine.vise ? VISE_H : 0);
      $('stockNote').textContent = (D.machine.vise ? `Das Rohteil ist im Schraubstock (${VISE_H} mm hoch) auf 12 mm Parallelunterlagen gespannt` : 'Das Rohteil liegt auf 12 mm hohen Parallelunterlagen auf dem Tisch') +
        `, seine Unterseite also bei Z ${num(zb)}. Lage = linke vordere untere Ecke in Maschinenkoordinaten. M liegt links vorne auf der Tischoberfläche.`;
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
    ptCoords(k) { const s = this.D.stock, p = PTS[k]; return { x: s.x0 + p.fx * s.L, y: s.y0 + p.fy * s.B, z: p.fz * s.H + 12 + (this.D.machine.vise ? VISE_H : 0) }; },
    selected() {
      const z = this.D.zero[this.target];
      for (const k of Object.keys(PTS)) { const c = this.ptCoords(k); if (Math.abs(c.x - z.x) < 1e-6 && Math.abs(c.y - z.y) < 1e-6 && Math.abs(c.z - z.z) < 1e-6) return k; }
      return null;
    },
    svg() {
      const s = this.D.stock, sel = this.selected();
      const L = s.L, B = s.B, ez = Math.max(1, Math.min(4, 0.2 * Math.max(L, B) / s.H)), Hh = s.H * ez;
      const ux = [0.91, 0.414], uy = [0.894, -0.447];
      const raw = (x, y, z) => [x * ux[0] + y * uy[0], x * ux[1] + y * uy[1] - z];
      const c = [raw(0, 0, 0), raw(L, 0, 0), raw(0, B, 0), raw(L, B, 0), raw(0, 0, Hh), raw(L, 0, Hh), raw(0, B, Hh), raw(L, B, Hh)];
      const minX = Math.min(...c.map(p => p[0])), maxX = Math.max(...c.map(p => p[0])), minY = Math.min(...c.map(p => p[1])), maxY = Math.max(...c.map(p => p[1]));
      const VW = 620, VH = 440, sc = Math.min((VW - 180) / (maxX - minX), (VH - 150) / (maxY - minY));
      const ox = (VW - (maxX - minX) * sc) / 2 - minX * sc, oy = (VH - (maxY - minY) * sc) / 2 - minY * sc + 10;
      const P = (x, y, z) => { const r = raw(x, y, z * ez); return [ox + r[0] * sc, oy + r[1] * sc]; };
      const pp = a => a.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
      const top = [P(0, 0, s.H), P(L, 0, s.H), P(L, B, s.H), P(0, B, s.H)];
      const front = [P(0, 0, s.H), P(L, 0, s.H), P(L, 0, 0), P(0, 0, 0)];
      const right = [P(L, 0, s.H), P(L, B, s.H), P(L, B, 0), P(L, 0, 0)];
      const hid = P(0, B, 0);
      const mat = MATS[s.mat || 'alu'][1];
      const shade = (h, f) => { const v = hex(h).map(x => Math.round(x * 255 * f)); return `rgb(${v.join(',')})`; };
      const lighten = h => `rgb(${hex(h).map(x => Math.round((x * 0.7 + 0.3) * 255)).join(',')})`;
      const ang = (a, b) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI).toFixed(1);
      const midF = P(L / 2, 0, s.H * 0.5), midR = P(L, B / 2, s.H * 0.5), hR = P(L, B, s.H / 2);
      let g = `<polygon points="${pp(front)}" fill="${shade(mat, 0.92)}" stroke="#6f7a86"/>
        <polygon points="${pp(right)}" fill="${shade(mat, 0.72)}" stroke="#6f7a86"/>
        <polygon points="${pp(top)}" fill="${lighten(mat)}" stroke="#6f7a86"/>
        <path d="M${hid}L${P(0, B, s.H)}M${hid}L${P(0, 0, 0)}M${hid}L${P(L, B, 0)}" stroke="#6f7a86" stroke-width="1.3" stroke-dasharray="6 5" fill="none"/>
        <text x="${midF[0]}" y="${midF[1] + 5}" text-anchor="middle" font-family="IBM Plex Mono" font-size="15" fill="#1c232b" transform="rotate(${ang(P(0, 0, 0), P(L, 0, 0))} ${midF[0]} ${midF[1]})">L = ${fmt(L, 1).replace(',0', '')}</text>
        <text x="${midR[0]}" y="${midR[1] + 5}" text-anchor="middle" font-family="IBM Plex Mono" font-size="15" fill="#fff" transform="rotate(${ang(P(L, 0, 0), P(L, B, 0))} ${midR[0]} ${midR[1]})">B = ${fmt(B, 1).replace(',0', '')}</text>
        <text x="${hR[0] + 14}" y="${hR[1] + 5}" font-family="IBM Plex Mono" font-size="15" fill="#3c4651">H = ${fmt(s.H, 1).replace(',0', '')}</text>`;
      for (const [k, p] of Object.entries(PTS)) {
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
        g += `<g class="pt" data-pt="${sel}" tabindex="0" role="button" aria-label="${p.name} ist ${this.target}"><circle cx="${o[0]}" cy="${o[1]}" r="16" fill="#058b8c" stroke="#fff" stroke-width="4"/><text x="${o[0]}" y="${o[1] + 6}" text-anchor="middle" font-family="IBM Plex Sans" font-size="16" font-weight="700" fill="#fff">W</text></g>`;
      }
      const svgEl = $('cornerSvg');
      svgEl.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
      svgEl.innerHTML = g;
      $('selBadge').innerHTML = sel ? `<b>${PTS[sel].name}</b><span style="color:var(--muted)">→ ist ${this.target}</span>` : `<b>${this.target}</b><span style="color:var(--muted)">frei eingegeben – keine Ecke des Rohteils</span>`;
    },
    pick(k) { this.D.zero[this.target] = this.ptCoords(k); this.change(); this.table(); this.svg(); },
    change() { this.dirty = true; updateSetupKeys(); },
    apply() {
      if (!this.dirty) return;
      const viseCh = !!this.D.machine.vise !== !!S.machine.vise;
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
    STOCKED.D[g][k] = min !== undefined ? Math.max(min, v) : v; STOCKED.change(); STOCKED.svg(); STOCKED.table();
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
  $('matPills').addEventListener('click', e => {
    const b = e.target.closest('[data-mat]'); if (!b) return;
    STOCKED.D.stock.mat = b.dataset.mat; STOCKED.change(); STOCKED.render();
  });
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
  $('clampPills').addEventListener('click', e => {
    const b = e.target.closest('[data-vise]'); if (!b) return;
    const v = b.dataset.vise === '1'; if (v === !!STOCKED.D.machine.vise) return;
    STOCKED.D.machine.vise = v;
    shiftZero(STOCKED.D.zero, v ? VISE_H : -VISE_H);          // Nullpunkte bleiben auf dem Rohteil
    STOCKED.change(); STOCKED.render();
  });
  function applyMat() {
    document.documentElement.style.setProperty('--stock', MATS[S.stock.mat || 'alu'][1]);
    if (UI.GFX.readTheme) UI.GFX.readTheme();
  }

  return { STOCKED, applyMat };
};
