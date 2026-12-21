/* ===== CNC-Lab Drehen: Befehlsübersicht =====
   Gleicher Aufbau wie die Befehlsübersicht beim Fräsen (js/lernen/befehle.js):
   Liste links, Erklärung mit Adressen, Grafik, Merksatz und Beispiel in der Mitte,
   rechts eine kleine 2D-Simulation des Beispiels im Halbschnitt. */
const DBEFUI = (() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ohne Speicher */ } }
  };
  const L = DBEF;
  let cur = store.get('cnclab-drehen-befehl', -1), started = false;
  if (typeof cur !== 'number' || cur < -1 || cur >= L.length) cur = -1;
  const short = l => (l.t.includes(' – ') ? l.t.split(' – ').slice(1).join(' – ') : l.t);
  const nS = v => (Math.round(v * 100) / 100).toString().replace('.', ',');
  const n3 = v => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3).replace('.', ',');

  /* Syntaxfarben wie beim Fräsen */
  function hl(line) {
    if (line.trim().startsWith('%')) return `<span class="syn-pct">${esc(line)}</span>`;
    const m = /^([^(;]*)(.*)$/.exec(line);
    const code = esc(m[1]).replace(/([A-Z]{1,2})(\s*=?\s*[+-]?[\d.,]*)/gi, (w, a) => {
      const A = a.toUpperCase();
      const c = A === 'G' ? 'syn-g' : A === 'M' ? 'syn-m' : A === 'N' ? 'syn-n' : (A === 'T' || A === 'TC') ? 'syn-t' : (A === 'F' || A === 'S' || A === 'E') ? 'syn-fs' : 'syn-ax';
      return `<span class="${c}">${w}</span>`;
    });
    return code + (m[2] ? `<span class="syn-c">${esc(m[2])}</span>` : '');
  }
  const linesHtml = code => code.split('\n').map((l, i) => `<div class="cl" data-l="${i}"><span class="cn">${i + 1}</span>${hl(l) || ' '}</div>`).join('');
  const rqCls = t => (t === 'Pflicht' ? 'p' : t === 'optional' || /^statt/.test(t) ? 'o' : 'e');
  const parHtml = p => {
    const any = p.some(r => r[2]);
    return `<table class="lpar">${p.map(([a, b, r]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td>${any ? `<td class="rqc">${r ? `<span class="rq rq-${rqCls(r)}">${esc(r)}</span>` : ''}</td>` : ''}</tr>`).join('')}</table>`;
  };
  const lessonHtml = l => {
    const graf = typeof DGRAF !== 'undefined' ? DGRAF.get(l.id) : '';
    return `<div class="lgr">${esc(l.g)}</div><h2>${esc(l.t)}</h2><p class="lkurz">${esc(l.s || '')}</p>
      ${l.p.length ? `<h3>Adressen</h3>${parHtml(l.p)}` : ''}
      ${graf ? `<h3>Grafik</h3><div class="lgraf">${graf}</div>` : ''}
      ${l.m ? `<div class="lmerk"><b>Merke:</b> ${esc(l.m)}</div>` : ''}
      <h3>Beispiel</h3>
      <div class="lcode lexcode">${linesHtml(l.ex)}</div>`;
  };
  // Adresse in der Tabelle ↔ Beschriftung in der Grafik hervorheben
  function wire(B) {
    const toks = t => String(t).toUpperCase().replace(/[…+\-−()]/g, ' ').split(/[\s/,]+/).filter(Boolean);
    const labels = [...B.querySelectorAll('.lgraf .gp')];
    for (const tr of B.querySelectorAll('.lpar tr')) {
      const mine = toks(tr.cells[0].textContent);
      const hit = labels.filter(g => toks(g.dataset.p).some(t => mine.includes(t)));
      if (!hit.length) continue;
      tr.classList.add('has-g');
      tr.addEventListener('mouseenter', () => hit.forEach(g => g.classList.add('hl')));
      tr.addEventListener('mouseleave', () => hit.forEach(g => g.classList.remove('hl')));
    }
  }

  /* ---------- Vorschau: Halbschnitt mit Werkstoffabtrag, Bahn und Werkzeug ---------- */
  function makePreview(root, onSim) {
    root.innerHTML = `<div class="wh"><span class="grow" data-r="title">Vorschau</span>
        <span class="lleg"><span><i style="border-top:2px dashed #e6474d"></i>G0</span><span><i style="border-color:#12b887"></i>G1</span><span><i style="border-color:#4dabf7"></i>G2</span><span><i style="border-color:#8c80fa"></i>G3</span><span data-r="legK"><i style="border-color:#f5b700;border-top-width:3px"></i>Kontur</span></span></div>
      <div class="lcanvas" data-r="box"><canvas data-r="cv" aria-label="Vorschau: Halbschnitt mit Werkzeugbahn"></canvas>
        <span class="lcap" data-r="cap" style="left:8px;top:6px">Halbschnitt</span></div>
      <div class="lstat" aria-live="polite"><span data-r="x">X –</span><span data-r="z">Z –</span><span></span><span data-r="k"></span>
        <span class="sat" data-r="sat"></span><span class="tec" data-r="tec"></span><span class="msg" data-r="msg" hidden></span></div>
      <div class="ltr">
        <button class="btn go" type="button" data-r="play"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg><span data-r="playT">Abspielen</span></button>
        <button class="btn" type="button" data-r="rew" title="An den Anfang"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.5-3.6M3 2v3h3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>
        <select data-r="speed" aria-label="Tempo"><option value="0.5">langsam</option><option value="1" selected>normal</option><option value="2.5">schnell</option></select>
        <span class="grow"></span>
        <button class="btn" type="button" data-r="sim" title="Dieses Programm im Simulator (Freies Drehen) öffnen – in 3D ansehen und verändern">Im Simulator öffnen</button>
      </div>`;
    const R = {}; for (const e of root.querySelectorAll('[data-r]')) R[e.dataset.r] = e;
    const cv = R.cv, ctx = cv.getContext('2d');
    const STOCK = (window.DAPP && DAPP.DEFAULT_STOCK) || { D: 50, L: 100, di: 0, E: 30, planz: 1 };
    const TOOLS = DREH.DEFAULT_TOOLS;
    const P = { code: '', res: null, T: 0, playing: false, lines: [], box: null, hlCur: -2, grid: null, mi: 0, f: 0, img: null, imgCtx: null, imgData: null, rewound: false };
    const KC = { G0: '#e6474d', G1: '#12b887', G2: '#4dabf7', G3: '#8c80fa', G33: '#8c80fa', G4: '#12b887' };
    function newGrid() {
      const g = DMAT.create(STOCK);
      // gröber als in der Simulation – reicht für die kleine Vorschau und rechnet schnell
      const k = 4, nz = Math.ceil(g.nz / k), nr = Math.ceil(g.nr / k), c = new Uint8Array(nz * nr).fill(1);
      Object.assign(g, { h: g.h * k, nz, nr, cells: c, dirty: null });
      P.grid = g; P.mi = 0; P.f = 0;
      P.img = document.createElement('canvas'); P.img.width = nz; P.img.height = nr;
      P.imgCtx = P.img.getContext('2d'); P.imgData = P.imgCtx.createImageData(nz, nr); P.imgDirty = true;
    }
    const shapes = {};
    const shapeOf = n => { const t = TOOLS[n]; if (!t) return null; return shapes[n] || (shapes[n] = DREH.toolShape(t)); };
    const posOf = (m, f) => ({ z: m.a.z + (m.b.z - m.a.z) * f, r: m.a.r + (m.b.r - m.a.r) * f });
    function advance(T) {
      const M = P.res.moves;
      while (P.mi < M.length) {
        const m = M[P.mi]; if (T < m.t0) break;
        const f = m.dt > 0 ? Math.min(1, (T - m.t0) / m.dt) : 1;
        if (f > P.f && m.tool) {
          const sh = shapeOf(m.tool);
          if (sh) { const a = posOf(m, P.f), b = posOf(m, f); if (m.pitch ? DMAT.sweepThread(P.grid, sh, a, b, m.pitch, 0) : DMAT.sweep(P.grid, sh, a, b)) P.imgDirty = true; }
        }
        P.f = f;
        if (f >= 1 - 1e-12) { P.mi++; P.f = 0; } else break;
      }
    }
    function seek(T) {
      if (!P.res) return;
      if (T < P.T - 1e-9 || !P.grid) newGrid();
      P.T = T; advance(T);
    }
    function set(o) {
      P.code = o.code || ''; P.lines = P.code.split('\n'); P.box = o.box || null; P.hlCur = -2;
      R.title.textContent = o.title || 'Vorschau';
      P.res = P.code ? DREH.run(P.code, { stock: STOCK }) : null;
      if (P.res) { let t = 0; for (const m of P.res.moves) { m.t0 = t; t += m.dt; m.t1 = t; } P.res.total = t; }
      R.legK.hidden = !(P.res && P.res.contours.length);
      R.sim.disabled = !P.code;
      newGrid(); P.T = 0; P.rewound = false; P.view = null;
      if (o.play && P.res && P.res.moves.length) start(); else { P.playing = false; updPlay(); }
      updStat(); draw();
    }
    function start() { if (!P.res || !P.res.moves.length) return; if (P.T >= P.res.total - 1e-9 || P.rewound) seek(0); P.rewound = false; P.playing = true; updPlay(); }
    function stop() { P.playing = false; updPlay(); }
    function updPlay() {
      R.playT.textContent = P.playing ? 'Pause' : (P.res && P.T > 0 && P.T < P.res.total - 1e-9 ? 'Weiter' : P.rewound ? 'Erneut abspielen' : 'Abspielen');
      R.play.disabled = !(P.res && P.res.moves.length);
    }
    R.play.addEventListener('click', () => { if (P.playing) stop(); else start(); });
    R.rew.addEventListener('click', () => { P.playing = false; seek(0); P.rewound = false; updPlay(); updStat(); draw(); });
    R.sim.addEventListener('click', () => { if (P.code) { stop(); onSim(P.code); } });
    function cur() {
      if (!P.res || !P.res.moves.length) return null;
      const M = P.res.moves, i = Math.min(P.mi, M.length - 1), m = M[i];
      return { m, pos: P.mi >= M.length ? m.b : posOf(m, P.f) };
    }
    function hlLine(l) {
      if (l === P.hlCur || !P.box) return; P.hlCur = l;
      for (const d of P.box.querySelectorAll('.cl.act')) d.classList.remove('act');
      const d = P.box.querySelector(`.cl[data-l="${l}"]`); if (d) d.classList.add('act');
    }
    function updStat() {
      const c = cur();
      if (!c) { R.x.textContent = 'X –'; R.z.textContent = 'Z –'; R.k.textContent = ''; R.sat.textContent = ''; R.tec.textContent = ''; R.msg.hidden = true; hlLine(-1); return; }
      const wz = P.res.wz;
      R.x.textContent = 'X ' + n3(2 * c.pos.r); R.z.textContent = 'Z ' + n3(c.pos.z - wz); R.k.textContent = c.m.kind;
      let line = c.m.line, msg = '';
      if (!P.playing && P.T >= P.res.total - 1e-9) {
        const e = P.res.msgs.find(x => x.lvl === 'err');
        if (e) msg = `Abbruch in Satz ${e.line + 1}: ${e.text}`;
        else { msg = 'Programmende'; const el = P.lines.findIndex(t => /\bM0?30\b/i.test(t)); if (el >= 0) line = el; }
      }
      R.sat.textContent = `Satz ${line + 1}: ${(P.lines[line] || '').trim()}`;
      const t = TOOLS[c.m.tool];
      R.tec.textContent = [t ? `T${c.m.tool} ${t.name}` : 'kein Werkzeug', c.m.spin ? `S ${c.m.n} 1/min` : 'Spindel aus', c.m.kind !== 'G0' ? `F ${nS(c.m.F)}${c.m.g95 ? ' mm/U' : ''}` : null,
        c.m.srk === 41 ? 'G41' : c.m.srk === 42 ? 'G42' : null, c.m.cycle || null].filter(Boolean).join(' · ');
      R.msg.textContent = msg; R.msg.hidden = !msg;
      hlLine(line);
    }

    /* Zeichnen */
    let TH = null;
    const readTH = () => {
      const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
      const light = document.documentElement.dataset.theme === 'light';
      TH = { stock: light ? [150, 160, 171] : [176, 185, 195], chuck: light ? '#7d8791' : '#4a525b', jaw: light ? '#5d6670' : '#5f6871', faint: light ? 'rgba(20,30,40,.18)' : 'rgba(255,255,255,.16)', label: g('--ink-2') || '#c7ced6', axis: light ? 'rgba(20,30,40,.45)' : 'rgba(255,255,255,.4)', hi: g('--acc-hi') || '#3cc0bf' };
      P.imgDirty = true; draw();
    };
    new MutationObserver(readTH).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });
    function updImg() {
      if (!P.imgDirty) return;
      const g = P.grid, u32 = new Uint32Array(P.imgData.data.buffer), b = TH.stock;
      for (let j = 0; j < g.nr; j++) {
        const y = g.nr - 1 - j, f = 0.86 + 0.14 * (j / g.nr), c = (255 << 24) | (Math.round(b[2] * f) << 16) | (Math.round(b[1] * f) << 8) | Math.round(b[0] * f);
        for (let i = 0; i < g.nz; i++) u32[y * g.nz + i] = g.cells[j * g.nz + i] ? c : 0;
      }
      P.imgCtx.putImageData(P.imgData, 0, 0); P.imgDirty = false;
    }
    function view(w, h) {
      // Rohteil (aus dem Futter) plus Bahn im Arbeitsraum, Achse in der Mitte (gespiegelt)
      const g = P.grid; let z0 = g.chuck.jaw.z0 - 6, z1 = g.z0 + g.L + 8, rm = g.R + 6;
      if (P.res) for (const m of P.res.moves) for (const p of [m.a, m.b]) { if (p.z < z1 + 25 && p.r < g.R + 25) { z1 = Math.max(z1, p.z + 3); rm = Math.max(rm, p.r + 3); } }
      const s = Math.min((w - 16) / (z1 - z0), (h - 16) / (2 * rm));
      return { s, ox: (w - (z1 - z0) * s) / 2 - z0 * s, oy: h / 2 };
    }
    function draw() {
      const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h || !P.grid) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); P.view = null; }
      if (!TH) readTH();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      if (!P.view) P.view = view(w, h);
      const V = P.view, X = z => V.ox + z * V.s, Y = r => V.oy - r * V.s, Ym = r => V.oy + r * V.s, g = P.grid, ch = g.chuck;
      // Futter
      ctx.fillStyle = TH.chuck; ctx.fillRect(X(ch.body.z0), Y(ch.body.r1), (ch.body.z1 - ch.body.z0) * V.s, 2 * ch.body.r1 * V.s);
      ctx.fillStyle = TH.jaw;
      for (const yy of [Y(ch.jaw.r1), Ym(ch.jaw.r0)]) ctx.fillRect(X(ch.jaw.z0), yy, (ch.jaw.z1 - ch.jaw.z0) * V.s, (ch.jaw.r1 - ch.jaw.r0) * V.s);
      // Werkstoff (oben und gespiegelt unten)
      updImg();
      ctx.imageSmoothingEnabled = false;
      const zx = X(g.z0), zw = g.nz * g.h * V.s, hh = g.nr * g.h * V.s;
      ctx.drawImage(P.img, zx, Y(g.nr * g.h), zw, hh);
      ctx.save(); ctx.translate(0, 2 * V.oy); ctx.scale(1, -1); ctx.drawImage(P.img, zx, Y(g.nr * g.h), zw, hh); ctx.restore();
      // Achse
      ctx.strokeStyle = TH.axis; ctx.lineWidth = 1; ctx.setLineDash([12, 3, 2, 3]); ctx.beginPath(); ctx.moveTo(0, V.oy); ctx.lineTo(w, V.oy); ctx.stroke(); ctx.setLineDash([]);
      if (!P.res) return;
      // Kontur der Zyklen
      ctx.lineWidth = 2; ctx.strokeStyle = '#f5b700';
      for (const k of P.res.contours) { ctx.beginPath(); k.pts.forEach((p, i) => { if (i) ctx.lineTo(X(p.z), Y(p.r)); else ctx.moveTo(X(p.z), Y(p.r)); }); ctx.stroke(); }
      // Bahn: ganz blass, gefahrener Teil farbig
      ctx.lineWidth = 1; ctx.strokeStyle = TH.faint; ctx.beginPath();
      for (const m of P.res.moves) { ctx.moveTo(X(m.a.z), Y(m.a.r)); ctx.lineTo(X(m.b.z), Y(m.b.r)); }
      ctx.stroke();
      ctx.lineWidth = 1.6;
      const M = P.res.moves;
      for (let i = 0; i < M.length && i <= P.mi; i++) {
        const m = M[i], b = i < P.mi ? m.b : posOf(m, P.f);
        ctx.strokeStyle = KC[m.kind] || '#12b887'; ctx.setLineDash(m.kind === 'G0' ? [5, 4] : []);
        ctx.beginPath(); ctx.moveTo(X(m.a.z), Y(m.a.r)); ctx.lineTo(X(b.z), Y(b.r)); ctx.stroke();
      }
      ctx.setLineDash([]);
      // Werkstücknullpunkt
      const wx = X(P.res.wz);
      ctx.fillStyle = TH.hi; ctx.beginPath(); ctx.arc(wx, V.oy, 4, 0, 7); ctx.fill();
      ctx.fillStyle = TH.label; ctx.font = '600 11px IBM Plex Mono, monospace'; ctx.fillText('W', wx + 6, V.oy + 14);
      // Werkzeug mit Halter
      const c = cur(); if (!c || !c.m.tool) return;
      const t = TOOLS[c.m.tool], p = c.pos;
      const poly = pts => { ctx.beginPath(); pts.forEach((q, i) => { const x = X(q.z + p.z), y = Y(q.r + p.r); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); };
      ctx.fillStyle = 'rgba(70,78,88,.92)';
      for (const hp of DREH.holderParts(t)) { poly(hp.poly); ctx.fill(); }
      ctx.fillStyle = DVIEW.toolColor(t); poly(DREH.toolShape(t)); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#e6474d'; ctx.beginPath(); ctx.arc(X(p.z), Y(p.r), 2.5, 0, 7); ctx.fill();
    }
    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const vis = root.offsetParent !== null;
      if (vis && P.playing && P.res) {
        let Tn = P.T + dt * Math.max(1, P.res.total / 9) * +R.speed.value;
        if (Tn >= P.res.total) { Tn = P.res.total; P.playing = false; updPlay(); }
        seek(Tn); updStat(); draw();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    new ResizeObserver(() => { P.view = null; draw(); }).observe(R.box);
    return { set, redraw: () => { P.view = null; draw(); } };
  }

  /* ---------- Übersicht und Liste ---------- */
  const preview = makePreview($('bPrev'), code => DAPP.openCode(code));
  function openOverview() {
    started = true; cur = -1; store.set('cnclab-drehen-befehl', -1);
    $('bHead').textContent = 'Übersicht'; $('bNum').textContent = `${L.length} Befehle`;
    const groups = [];
    L.forEach((l, i) => { let g = groups.find(x => x[0] === l.g); if (!g) groups.push(g = [l.g, []]); g[1].push([l, i]); });
    $('bBody').innerHTML = `<h2>PAL-Befehle für das Drehen</h2><p class="lkurz">Alle Befehle auf einen Blick. Ein Klick auf eine Zeile öffnet die Erklärung mit Grafik und Beispiel.</p>
      <div class="ovgrid">${groups.map(([h, rows]) => `<section class="ovcard"><h3>${esc(h)}</h3>${rows.map(([l, i]) => `<button class="ovrow" type="button" data-go-l="${i}"><span class="ovk">${esc(l.k)}</span><span>${esc(short(l))}</span></button>`).join('')}</section>`).join('')}</div>`;
    $('bScroll').scrollTop = 0;
    for (const b of $('bBody').querySelectorAll('[data-go-l]')) b.addEventListener('click', () => open(+b.dataset.goL));
    $('scr-befehle').classList.add('ov');
    renderList();
    preview.set({ code: '', title: 'Vorschau' });
  }
  const hay = l => [l.k, l.t, l.g, l.s, ...l.p.flat()].join(' ').toUpperCase();
  function renderList() {
    const q = $('bSearch').value.trim().toUpperCase();
    const items = L.map((l, i) => i).filter(i => !q || q.split(/\s+/).every(w => hay(L[i]).includes(w)));
    let g = '', h = q ? '' : `<button class="ls ovls" type="button" data-i="-1" aria-current="${cur === -1}"><span class="lk">☰</span><span class="lt">Übersicht aller Befehle</span><span class="ld"></span></button>`;
    for (const i of items) {
      const l = L[i];
      if (l.g !== g) { g = l.g; h += `<div class="lgrp">${esc(g)}</div>`; }
      h += `<button class="ls" type="button" title="${esc(l.t)}" data-i="${i}" aria-current="${i === cur}"><span class="lk">${esc(l.k)}</span><span class="lt">${esc(short(l))}</span><span class="ld"></span></button>`;
    }
    $('bList').innerHTML = items.length || !q ? h : '<div class="lempty">Kein Befehl gefunden.</div>';
    $('bCount').textContent = q ? `${items.length} von ${L.length}` : `${L.length}`;
  }
  $('bSearch').addEventListener('input', renderList);
  $('bSearch').addEventListener('keydown', e => {
    if (e.key === 'Enter') { const b = $('bList').querySelector('.ls:not(.ovls)') || $('bList').querySelector('.ls'); if (b) open(+b.dataset.i); }
    if (e.key === 'Escape') { $('bSearch').value = ''; renderList(); }
  });
  $('bList').addEventListener('click', e => { const b = e.target.closest('.ls'); if (b) open(+b.dataset.i); });

  function open(i) {
    if (i === -1) return openOverview();
    $('scr-befehle').classList.remove('ov');
    started = true;
    cur = Math.max(0, Math.min(L.length - 1, i));
    store.set('cnclab-drehen-befehl', cur);
    const l = L[cur], prev = L[cur - 1], next = L[cur + 1];
    const toOv = '<button class="btn" type="button" data-go-l="-1">☰ Übersicht</button>';
    $('bHead').textContent = l.k;
    $('bNum').textContent = `${cur + 1} / ${L.length}`;
    $('bBody').innerHTML = lessonHtml(l) + `
      <div class="lfoot">${prev ? `<button class="btn" type="button" data-go-l="${cur - 1}">← ${esc(prev.k)}</button>` : toOv}${next ? `<button class="btn go" type="button" data-go-l="${cur + 1}">${esc(next.k)} →</button>` : '<span></span>'}</div>`;
    $('bScroll').scrollTop = 0;
    const B = $('bBody');
    wire(B);
    for (const b of B.querySelectorAll('[data-go-l]')) b.addEventListener('click', () => open(+b.dataset.goL));
    renderList();
    const act = $('bList').querySelector('[aria-current="true"]'); if (act) act.scrollIntoView({ block: 'nearest' });
    preview.set({ code: l.ex, title: `Beispiel ${l.k}`, box: B.querySelector('.lexcode'), play: true });
  }
  /* Rücksprung, wenn aus der Befehlshilfe im Programm nachgeschlagen wurde (wie beim Fräsen) */
  let back = null;
  function setBack(b) {
    back = b;
    $('bBack').hidden = !b;
    if (b) { $('bBackBtn').textContent = b.label; $('bBackTxt').textContent = b.note || ''; }
  }
  $('bBackBtn').addEventListener('click', () => { const b = back; setBack(null); if (b) b.go(); });
  function lookup(i, b) { setBack(b); open(i); }
  function enter() { if (!started) open(cur); else preview.redraw(); }
  if (!$('scr-befehle').hidden) enter();   // direkt über drehen.html#befehle geöffnet
  return { enter, open, lookup, clearBack: () => setBack(null) };
})();
