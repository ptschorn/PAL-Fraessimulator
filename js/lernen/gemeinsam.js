/* ===== Gemeinsame Teile von Befehlsübersicht und Tutorial: Interpreter-Aufruf, Syntaxfarben, Fortschritt, Vorschau ===== */
const LERN = (() => {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  /* Feste Einrichtung für alle Lektionen: Beispielprojekt „vorlage“ (Rohteil 100 × 80 × 20, G54 links vorne oben) */
  const MO = { x: -110, y: -45, z: -12 };
  const SETUP = JSON.parse(JSON.stringify(EXAMPLES.find(e => e.id === 'vorlage').setup));
  const ti = p => ({ x: p.x + MO.x, y: p.y + MO.y, z: p.z + MO.z });
  const zero = {}; for (const k of Object.keys(SETUP.zero)) zero[k] = ti(SETUP.zero[k]);
  const CFG = { tools: SETUP.tools, zero, rapid: SETUP.machine.rapid, tcp: ti(SETUP.machine.tcp), maxRpm: SETUP.machine.maxRpm, mo: MO };
  const W0 = zero.G54, ST = SETUP.stock;
  const run = code => PAL.run(code, CFG);
  const toW = p => ({ x: p.x - W0.x, y: p.y - W0.y, z: p.z - W0.z });
  const n3 = v => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3).replace('.', ',');
  const nS = v => (Math.round(v * 100) / 100).toString().replace('.', ',');
  const fmtP = (m, p) => { const w = PAL.toWks(m.frame, p); return `X${nS(w.x)} Y${nS(w.y)} Z${nS(w.z)}`; };
  const KC = { G0: '#e6474d', G1: '#12b887', G2: '#4dabf7', G3: '#8c80fa' };
  const short = l => (l.t.includes(' – ') ? l.t.split(' – ').slice(1).join(' – ') : l.t);

  /* ---------- Fortschritt (nur in diesem Browser) ---------- */
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ohne Speicher */ } }
  };
  const done = store.get('pal-lern-fortschritt', {});
  const answers = store.get('pal-lern-eingaben', {});
  const saveProgress = () => { store.set('pal-lern-fortschritt', done); store.set('pal-lern-eingaben', answers); };

  /* ---------- Syntaxfarben ---------- */
  function hl(line) {
    const m = /^([^(;]*)(.*)$/.exec(line);
    const code = m[1].replace(/([A-Z]{1,2})([+-]?[\d.,]*)/gi, (w, a) => {
      const A = a.toUpperCase();
      const c = A === 'G' ? 'syn-g' : A === 'M' ? 'syn-m' : A === 'N' ? 'syn-n' : (A === 'T' || A === 'TR' || A === 'TL') ? 'syn-t' : (A === 'F' || A === 'S') ? 'syn-fs' : 'syn-ax';
      return `<span class="${c}">${esc(w)}</span>`;
    });
    return code + (m[2] ? `<span class="syn-c">${esc(m[2])}</span>` : '');
  }
  // Adresstabelle mit Kennzeichnung Pflicht / eine davon / optional
  const rqCls = t => (t === 'Pflicht' ? 'p' : t === 'optional' || /^statt/.test(t) ? 'o' : 'e');
  const parHtml = p => {
    const any = p.some(r => r[2]);
    return `<table class="lpar">${p.map(([a, b, r]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td>${any ? `<td class="rqc">${r ? `<span class="rq rq-${rqCls(r)}">${esc(r)}</span>` : ''}</td>` : ''}</tr>`).join('')}</table>`;
  };
  /* Inhalt eines Befehls genau wie in der Befehlsübersicht – auch für die Befehlserklärungen im Tutorial */
  const lessonHtml = (l, opt = {}) => {
    const graf = typeof GRAF !== 'undefined' ? GRAF.get(l.id) : '';
    return `<div class="lgr">${esc(l.g)}</div><h2>${esc(l.t)}</h2><p class="lkurz">${esc(l.s || '')}</p>
      <h3>Adressen</h3>${parHtml(l.p)}
      ${graf ? `<h3>Grafik</h3><div class="lgraf">${graf}</div>` : ''}
      ${l.m ? `<div class="lmerk"><b>Merke:</b> ${esc(l.m)}</div>` : ''}
      <h3>${l.exs ? 'Beispiele' : 'Beispiel'}</h3>
      ${l.exs ? `<div class="extabs" role="tablist">${l.exs.map((e, k) => `<button class="pill" type="button" role="tab" data-exk="${k}" aria-pressed="${k === 0}">${esc(e.t)}</button>`).join('')}</div><p class="exnote">${esc(l.exs[0].note || '')}</p>` : ''}
      <div class="lcode lexcode">${linesHtml(l.ex)}</div>
      ${opt.play ? '<div class="lexplay"><button class="btn" type="button" data-explay>▶ Beispiel abspielen</button></div>' : ''}`;
  };
  /* Beispiel-Reiter und Hervorhebung Adresse ↔ Grafik verdrahten; onEx(k) bei Reiterwechsel */
  const lessonWire = (B, l, onEx) => {
    const st = { k: 0, code: () => (l.exs ? l.exs[st.k].code : l.ex), title: () => (l.exs ? l.exs[st.k].t : `Beispiel ${l.k}`), box: B.querySelector('.lexcode') };
    for (const b of B.querySelectorAll('[data-exk]')) b.addEventListener('click', () => {
      st.k = +b.dataset.exk;
      for (const o of B.querySelectorAll('[data-exk]')) o.setAttribute('aria-pressed', String(o === b));
      B.querySelector('.exnote').textContent = l.exs[st.k].note || '';
      st.box.innerHTML = linesHtml(st.code());
      if (onEx) onEx(st);
    });
    const toks = t => String(t).toUpperCase().replace(/[…+\-−]/g, ' ').split(/[\s/]+/).filter(Boolean);
    const labels = [...B.querySelectorAll('.lgraf .gp')];
    for (const tr of B.querySelectorAll('.lpar tr')) {
      const mine = toks(tr.cells[0].textContent);
      const hit = labels.filter(g => toks(g.dataset.p).some(t => mine.includes(t)));
      if (!hit.length) continue;
      tr.classList.add('has-g');
      tr.addEventListener('mouseenter', () => hit.forEach(g => g.classList.add('hl')));
      tr.addEventListener('mouseleave', () => hit.forEach(g => g.classList.remove('hl')));
    }
    return st;
  };
  const linesHtml = (code, from = 0) => code.split('\n').map((l, i) => `<div class="cl" data-l="${i + from}"><span class="cn">${i + from + 1}</span>${hl(l) || ' '}</div>`).join('');

  /* ---------- Lektionsliste ---------- */
  function listHtml(items, cur, mark) {
    let g = '', h = '';
    for (const i of items) {
      const l = LESSONS[i];
      if (l.g !== g) { g = l.g; h += `<div class="lgrp">${esc(g)}</div>`; }
      h += `<button class="ls" type="button" title="${esc(l.t)}" data-i="${i}" aria-current="${i === cur}"><span class="lk">${esc(l.k)}</span><span class="lt">${esc(short(l))}</span><span class="ld">${mark && done[l.id] ? '✓' : ''}</span></button>`;
    }
    return h;
  }

  /* ---------- Vorschau: Draufsicht + Ansicht von vorn, animiert ---------- */
  function makePreview(root, on3d) {
    root.innerHTML = `<div class="wh"><span class="grow" data-r="title">Vorschau</span>
        <span class="lleg"><span><i style="border-top:2px dashed #e6474d"></i>G0</span><span><i style="border-color:#12b887"></i>G1</span><span><i style="border-color:#4dabf7"></i>G2</span><span><i style="border-color:#8c80fa"></i>G3</span><span data-r="legK" hidden><i style="border-color:#f5b700;border-top-width:3px"></i>Kontur</span></span></div>
      <div class="lcanvas" data-r="box"><canvas data-r="cv" aria-label="Vorschau: Draufsicht und Schnitt A–A mit Werkzeugbahn"></canvas>
        <span class="lcap" data-r="capT">Draufsicht</span><span class="lcap" data-r="capS">Schnitt A–A</span></div>
      <div class="lstat" aria-live="polite"><span data-r="x">X –</span><span data-r="y">Y –</span><span data-r="z">Z –</span><span data-r="k"></span>
        <span class="sat" data-r="sat"></span><span class="tec" data-r="tec"></span><span class="msg" data-r="msg" hidden></span></div>
      <div class="ltr">
        <button class="btn go" type="button" data-r="play"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg><span data-r="playT">Abspielen</span></button>
        <button class="btn" type="button" data-r="rew" title="An den Anfang"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.5-3.6M3 2v3h3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>Anfang</button>
        <select data-r="speed" aria-label="Tempo"><option value="0.5">langsam</option><option value="1" selected>normal</option><option value="2.5">schnell</option></select>
        <span class="grow"></span>
        <button class="btn" type="button" data-r="d3" title="Dieses Programm im Simulator (Freies Fräsen) öffnen – in 3D ansehen und verändern">Im Simulator öffnen</button>
      </div>`;
    const R = {}; for (const e of root.querySelectorAll('[data-r]')) R[e.dataset.r] = e;
    const cv = R.cv, ctx = cv.getContext('2d');
    const P = { endAt: 0, rewound: false, code: '', res: null, ghost: null, ghostCut: false, T: 0, playing: false, dirty: true, lines: [], msg: '', hlBox: null, emptyText: '' };
    let V = null, hlCur = -2;

    function set(o) {
      Object.assign(P, { code: '', res: null, ghost: null, ghostCut: false, hlBox: null, emptyText: '' }, o, { T: 0, playing: false, msg: '', endAt: 0, rewound: false });
      P.lines = P.code.split('\n'); hlCur = -2;
      R.title.textContent = o.title || 'Vorschau';
      R.d3.disabled = !P.code;
      R.legK.hidden = !(P.res && P.res.contours && P.res.contours.length);
      computeView(); P.secY = chooseSecY(); P.dirty = true;
      if (o.play && P.res && P.res.moves.length) start(); else updPlay();
      updStat();
    }
    function start() {
      if (!P.res || !P.res.moves.length) return;
      if (P.T >= P.res.total - 1e-9 || P.rewound) P.T = 0;
      P.endAt = 0; P.rewound = false;
      P.playing = true; P.msg = ''; updPlay();
    }
    function stop() { P.playing = false; updPlay(); }
    function updPlay() {
      R.playT.textContent = P.playing ? 'Pause' : (P.res && P.T > 0 && P.T < P.res.total - 1e-9 ? 'Weiter' : P.rewound ? 'Erneut abspielen' : 'Abspielen');
      R.play.disabled = !(P.res && P.res.moves.length);
    }
    R.play.addEventListener('click', () => { if (P.playing) stop(); else start(); });
    R.rew.addEventListener('click', () => { P.T = 0; P.endAt = 0; P.rewound = false; P.playing = false; P.msg = ''; P.dirty = true; updPlay(); updStat(); });
    R.d3.addEventListener('click', () => { if (P.code) { stop(); on3d(P.code); } });

    function moveIdx(T) {
      const mv = P.res.moves; let lo = 0, hi = mv.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (mv[mid].t0 <= T) lo = mid; else hi = mid - 1; }
      return lo;
    }
    const frac = (m, T) => (m.dur > 0 ? Math.max(0, Math.min(1, (T - m.t0) / m.dur)) : 1);
    function posAt(m, T) {
      if (m.dur <= 0 || m.len <= 0) return m.pts[m.pts.length - 1];
      const u = frac(m, T) * m.len;
      let i = 1; while (i < m.cl.length - 1 && m.cl[i] < u) i++;
      const a = m.pts[i - 1], b = m.pts[i], d = m.cl[i] - m.cl[i - 1], f = d > 0 ? (u - m.cl[i - 1]) / d : 1;
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
    }
    function cs() {
      if (!P.res || !P.res.moves.length) return null;
      const mi = moveIdx(P.T), m = P.res.moves[mi];
      return { m, pos: P.T < m.t0 ? m.pts[0] : posAt(m, P.T) };
    }
    // Satz mit M30 (bzw. M2) – nur wenn das Programm fehlerfrei bis dorthin lief
    function endLine() {
      if (!P.res || P.res.msgs.some(x => x.lvl === 'err')) return -1;
      for (let i = P.lines.length - 1; i >= 0; i--) if (/\bM0?(30|2)\b/i.test(P.lines[i].replace(/\([^)]*\)|;.*$/g, ''))) return i;
      return -1;
    }
    function firstLine() { const i = P.lines.findIndex(t => t.trim()); return i < 0 ? 0 : i; }
    function hlLine(l) {
      if (l === hlCur || !P.hlBox) return; hlCur = l;
      for (const d of P.hlBox.querySelectorAll('.cl.act')) d.classList.remove('act');
      const d = P.hlBox.querySelector(`.cl[data-l="${l}"]`);
      if (d) { d.classList.add('act'); }
    }
    function updStat() {
      const c = cs();
      if (!c) {
        R.x.textContent = 'X –'; R.y.textContent = 'Y –'; R.z.textContent = 'Z –'; R.k.textContent = '';
        R.sat.textContent = P.emptyText; R.tec.textContent = ''; R.msg.hidden = true; hlLine(-1); return;
      }
      const w = PAL.toWks(c.m.frame, c.pos);
      R.x.textContent = 'X ' + n3(w.x); R.y.textContent = 'Y ' + n3(w.y); R.z.textContent = 'Z ' + n3(w.z);
      R.k.textContent = c.m.kind === 'WZW' ? 'WZW' : c.m.kind;
      R.sat.textContent = `Satz ${c.m.line + 1}: ${(P.lines[c.m.line] || '').trim()}`;
      const tl = SETUP.tools[c.m.tool];
      R.tec.textContent = [tl ? `T${tl.nr} ${tl.name} Ø${nS(tl.D)}` : 'kein Werkzeug', c.m.n ? `S ${Math.round(c.m.n)} 1/min` : null,
        c.m.F ? `F ${nS(c.m.F)}${c.m.feedMode === 95 ? ' mm/U' : ''}` : null, c.m.spindle, c.m.coolant ? 'Kühlmittel an' : null,
        c.m.zp && c.m.zp !== 'G54' ? c.m.zp : null, c.m.comp === 41 ? 'G41: Fräser links der Kontur' : c.m.comp === 42 ? 'G42: Fräser rechts der Kontur' : null].filter(Boolean).join(' · ');
      let msg = P.msg;
      if (!msg && c.m.label === 'Verweilzeit' && P.T > c.m.t0 && P.T < c.m.t1) msg = `Verweilzeit ${nS(c.m.dur)} s`;
      let hl = c.m.line;
      if (!msg && !P.playing && P.T >= P.res.total - 1e-9) {
        const e = P.res.msgs.find(x => x.lvl === 'err'), el = endLine();
        if (e) msg = `Abbruch in Satz ${e.line + 1}: ${e.text}`;
        else if (el >= 0 && P.rewound) { hl = firstLine(); msg = 'Programmanfang'; R.sat.textContent = `Satz ${hl + 1}: ${(P.lines[hl] || '').trim()}`; }
        else if (el >= 0) { hl = el; msg = 'Programmende'; R.sat.textContent = `Satz ${el + 1}: ${P.lines[el].trim()}`; }
        else msg = 'Programmende';
      }
      R.msg.textContent = msg; R.msg.hidden = !msg;
      hlLine(hl);
    }

    /* Zeichnen */
    function computeView() {
      let x0 = 0, x1 = ST.L, y0 = 0, y1 = ST.B;
      for (const r of [P.res, P.ghost]) if (r) for (const m of r.moves) {
        if (m.kind === 'WZW') continue;
        for (const q of m.pts) { const p = toW(q); if (p.z > 60) continue; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
      }
      x0 = Math.max(x0, -80); x1 = Math.min(x1, 200); y0 = Math.max(y0, -60); y1 = Math.min(y1, 160);
      V = { x0: x0 - 8, x1: x1 + 8, y0: y0 - 8, y1: y1 + 8 };
    }
    function layout() {
      const w = cv.clientWidth, h = cv.clientHeight;
      const sideH = Math.max(70, h * 0.27), topH = h - sideH - 10;
      const s = Math.min((w - 20) / (V.x1 - V.x0), (topH - 20) / (V.y1 - V.y0));
      const ox = (w - s * (V.x1 - V.x0)) / 2 - s * V.x0;
      const oy = 10 + (topH - 20 + s * (V.y1 - V.y0)) / 2 + s * V.y0;
      const zTop = 14, zBot = -ST.H - 6, sz = Math.min(s, (sideH - 18) / (zTop - zBot));
      const sy = topH + 10 + 8 + sz * zTop;
      return { w, h, s, topH, sideH, zTop, T: p => [ox + p.x * s, oy - p.y * s], S: p => [ox + p.x * s, sy - Math.min(p.z, zTop + 6) * sz] };
    }
    // Farben aus dem Design (hell/dunkel), bei Wechsel neu lesen
    let TH = null;
    const readTH = () => {
      const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
      const light = document.documentElement.dataset.theme === 'light';
      TH = { acc: g('--accent') || '#058b8c', hi: g('--acc-hi') || '#3cc0bf', rgb: g('--acc-rgb') || '5, 139, 140', hrgb: g('--acc-hi-rgb') || '79, 195, 194', stock: g('--cv-stock') || '#69737e', line: g('--cv-stock-line'), sep: g('--cv-sep'), faint: g('--cv-faint'), label: g('--cv-label'), bg: g('--view-bg'),
        a: light ? [150, 159, 169] : [70, 79, 90], b: light ? [96, 106, 117] : [34, 40, 48] };
      P.dirty = true;
    };
    new MutationObserver(readTH).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });
    function shade(z) {
      const f = Math.max(0, Math.min(1, -z / ST.H)), a = TH.a, b = TH.b;
      return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * f)).join(',')})`;
    }
    function eachDone(fn) {
      if (!P.res) return;
      for (const m of P.res.moves) {
        if (m.t0 > P.T) break;
        if (m.kind === 'WZW') continue;
        let pts = m.pts;
        if (P.T < m.t1) { const u = frac(m, P.T) * m.len, k = m.cl.findIndex(c => c >= u); pts = m.pts.slice(0, Math.max(1, k)).concat([posAt(m, P.T)]); }
        fn(m, pts);
      }
    }
    /* Schnitt A–A: Tiefe je X-Zelle (0,5 mm) an der Stelle Y = y, aus den Werkzeugbahnen */
    const SC = 0.5;
    function secProfile(y, each) {
      const n = Math.ceil(ST.L / SC), d = new Float32Array(n);
      each((m, pts) => {
        const tl = SETUP.tools[m.tool]; if (!tl || m.spindle === 'M5') return;
        const r = tl.D / 2;
        for (let i = 0; i < pts.length; i++) {
          const a = toW(pts[Math.max(0, i - 1)]), b = toW(pts[i]);
          if (Math.min(a.z, b.z) > -0.01 || (Math.abs(a.y - y) > r && Math.abs(b.y - y) > r && (a.y - y) * (b.y - y) > 0)) continue;
          const L = Math.hypot(b.x - a.x, b.y - a.y), k = Math.max(1, Math.ceil(L / (SC * 0.8)));
          for (let j = i ? 1 : 0; j <= k; j++) {
            const f = j / k, px = a.x + (b.x - a.x) * f, py = a.y + (b.y - a.y) * f, pz = a.z + (b.z - a.z) * f;
            const dy = Math.abs(py - y); if (dy >= r || pz > -0.01) continue;
            const hw = Math.sqrt(r * r - dy * dy), c0 = Math.max(0, Math.floor((px - hw) / SC)), c1 = Math.min(n - 1, Math.floor((px + hw) / SC));
            for (let c = c0; c <= c1; c++) if (pz < d[c]) d[c] = Math.max(pz, -ST.H);
          }
        }
      });
      return d;
    }
    // Lage des Schnitts: dort, wo er die meisten Kanten zeigt (Inseln, Bohrungen, Stufen)
    function chooseSecY() {
      if (!P.res) return ST.B / 2;
      const all = fn => { for (const m of P.res.moves) if (m.kind !== 'WZW') fn(m, m.pts); };
      let best = ST.B / 2, bs = -1;
      for (let y = 1; y < ST.B; y += 1) {
        const d = secProfile(y, all); let sc = 0, cut = 0;
        for (let c = 1; c < d.length; c++) { if (Math.abs(d[c] - d[c - 1]) > 0.3) sc++; if (d[c] < 0) cut++; }
        const v = sc + cut * 0.002 - Math.abs(y - ST.B / 2) * 0.001;
        if (cut && v > bs) { bs = v; best = y; }
      }
      return best;
    }
    function strokePts(pts, map) { ctx.beginPath(); pts.forEach((q, i) => { const [x, y] = map(toW(q)); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); }
    function draw() {
      const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h || !V) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const Lo = layout();
      R.capT.style.left = '8px'; R.capT.style.top = '6px';
      R.capS.style.left = '8px'; R.capS.style.top = (Lo.topH + 6) + 'px';
      ctx.lineJoin = ctx.lineCap = 'round'; ctx.setLineDash([]);
      if (!TH) readTH();
      ctx.fillStyle = TH.sep; ctx.fillRect(0, Lo.topH + 2, w, 1);
      const [ax, ay] = Lo.T({ x: 0, y: 0 }), [bx, by] = Lo.T({ x: ST.L, y: ST.B });
      ctx.fillStyle = TH.stock; ctx.fillRect(ax, by, bx - ax, ay - by);
      ctx.strokeStyle = TH.line; ctx.lineWidth = 1; ctx.strokeRect(ax + .5, by + .5, bx - ax - 1, ay - by - 1);
      const [cx0, cz0] = Lo.S({ x: 0, z: 0 }), [cx1, cz1] = Lo.S({ x: ST.L, z: -ST.H });
      ctx.fillStyle = TH.stock; ctx.fillRect(cx0, cz0, cx1 - cx0, cz1 - cz0);
      ctx.strokeRect(cx0 + .5, cz0 + .5, cx1 - cx0 - 1, cz1 - cz0 - 1);
      // zerspanter Bereich (auf das Rohteil begrenzt)
      ctx.save(); ctx.beginPath(); ctx.rect(ax, by, bx - ax, ay - by); ctx.clip();
      eachDone((m, pts) => {
        const tl = SETUP.tools[m.tool]; if (!tl || m.spindle === 'M5') return;
        const r = tl.D / 2;
        for (let i = 0; i < pts.length; i++) {
          const a = toW(pts[Math.max(0, i - 1)]), b = toW(pts[i]), z = Math.min(a.z, b.z);
          if (z > -0.01) continue;
          ctx.strokeStyle = ctx.fillStyle = shade(z);
          const [x1, y1] = Lo.T(a), [x2, y2] = Lo.T(b);
          if (Math.hypot(x2 - x1, y2 - y1) < 0.5) { ctx.beginPath(); ctx.arc(x2, y2, r * Lo.s, 0, 7); ctx.fill(); }
          else { ctx.lineWidth = 2 * r * Lo.s; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
        }
      });
      ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(cx0, cz0, cx1 - cx0, cz1 - cz0); ctx.clip();
      ctx.fillStyle = TH.bg;
      {
        const d = secProfile(P.secY, eachDone);
        for (let c = 0; c < d.length; c++) if (d[c] < 0) {
          const [x1, z1] = Lo.S({ x: c * SC, z: 0 }), [x2, z2] = Lo.S({ x: (c + 1) * SC, z: d[c] });
          ctx.fillRect(x1, z1, x2 - x1 + 0.6, z2 - z1);
        }
      }
      ctx.restore();
      // Schnittlinie A–A in der Draufsicht
      {
        const [la, ya] = Lo.T({ x: -4, y: P.secY }), [lb] = Lo.T({ x: ST.L + 4, y: P.secY });
        ctx.save(); ctx.setLineDash([10, 3, 2, 3]); ctx.lineWidth = 1.2; ctx.strokeStyle = TH.label;
        ctx.beginPath(); ctx.moveTo(la, ya); ctx.lineTo(lb, ya); ctx.stroke(); ctx.setLineDash([]);
        ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(la, ya); ctx.lineTo(la + 12, ya); ctx.moveTo(lb - 12, ya); ctx.lineTo(lb, ya); ctx.stroke();
        ctx.fillStyle = TH.label; ctx.font = '700 12px IBM Plex Sans, sans-serif'; ctx.fillText('A', la - 12, ya + 4); ctx.fillText('A', lb + 4, ya + 4);
        ctx.restore();
      }
      // Werkstücknullpunkt W mit Achsen
      const [wx, wy] = Lo.T({ x: 0, y: 0 });
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ee6262'; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 26, wy); ctx.stroke();
      ctx.strokeStyle = '#46b862'; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx, wy - 26); ctx.stroke();
      ctx.fillStyle = TH.acc; ctx.beginPath(); ctx.arc(wx, wy, 4.5, 0, 7); ctx.fill();
      ctx.font = '600 11px IBM Plex Mono, monospace';
      ctx.fillStyle = '#ee6262'; ctx.fillText('X+', wx + 28, wy + 4); ctx.fillStyle = '#46b862'; ctx.fillText('Y+', wx - 8, wy - 30);
      ctx.fillStyle = TH.label; ctx.fillText('W', wx - 14, wy + 14);
      ctx.strokeStyle = '#5b9cf0'; ctx.beginPath(); ctx.moveTo(cx0, cz0); ctx.lineTo(cx0, cz0 - 20); ctx.stroke();
      ctx.fillStyle = '#5b9cf0'; ctx.fillText('Z+', cx0 - 22, cz0 - 10);
      const clips = [[Lo.T, [0, 0, w, Lo.topH]], [Lo.S, [0, Lo.topH + 4, w, Lo.sideH]]];
      // Ziel als fertiges Werkstück (Projekte): zerspante Fläche der Lösung türkis
      if (P.ghost && P.ghostCut) {
        const off = document.createElement('canvas'); off.width = cv.width; off.height = cv.height;
        const oc = off.getContext('2d'); oc.setTransform(dpr, 0, 0, dpr, 0, 0); oc.lineCap = oc.lineJoin = 'round';
        oc.beginPath(); oc.rect(ax, by, bx - ax, ay - by); oc.clip();
        oc.strokeStyle = oc.fillStyle = TH.hi;
        for (const m of P.ghost.moves) {
          const tl = SETUP.tools[m.tool]; if (m.kind === 'WZW' || !tl) continue;
          for (let i = 1; i < m.pts.length; i++) {
            const a = toW(m.pts[i - 1]), b = toW(m.pts[i]); if (Math.min(a.z, b.z) > -0.01) continue;
            const [x1, y1] = Lo.T(a), [x2, y2] = Lo.T(b);
            if (Math.hypot(x2 - x1, y2 - y1) < 0.5) { oc.beginPath(); oc.arc(x2, y2, tl.D / 2 * Lo.s, 0, 7); oc.fill(); }
            else { oc.lineWidth = tl.D * Lo.s; oc.beginPath(); oc.moveTo(x1, y1); oc.lineTo(x2, y2); oc.stroke(); }
          }
        }
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.32; ctx.drawImage(off, 0, 0); ctx.restore();
      }
      // Ziel gestrichelt
      if (P.ghost && !P.ghostCut) for (const [map, clip] of clips) {
        ctx.save(); ctx.beginPath(); ctx.rect(...clip); ctx.clip();
        ctx.setLineDash([5, 5]); ctx.lineWidth = 3; ctx.strokeStyle = `rgba(${TH.hrgb},.85)`;
        for (const m of P.ghost.moves) if (m.kind !== 'WZW' && m.kind !== 'G0') strokePts(m.pts, map);
        ctx.restore();
      }
      if (!P.res) return;
      // ganze Bahn blass, gefahrene Bahn farbig
      for (const [map, clip] of clips) {
        ctx.save(); ctx.beginPath(); ctx.rect(...clip); ctx.clip();
        ctx.lineWidth = 1; ctx.strokeStyle = TH.faint; ctx.setLineDash([]);
        for (const m of P.res.moves) if (m.kind !== 'WZW') strokePts(m.pts, map);
        eachDone((m, pts) => { ctx.strokeStyle = KC[m.kind] || '#12b887'; ctx.lineWidth = 2; ctx.setLineDash(m.kind === 'G0' ? [6, 4] : []); strokePts(pts, map); });
        ctx.restore();
      }
      // programmierte Kontur (G41/G42) gelb mit dunklem Rand, dazu Fräserabdrücke entlang der korrigierten Bahn
      if (P.res.contours && P.res.contours.length) {
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, Lo.topH); ctx.clip();
        ctx.setLineDash([]); ctx.lineWidth = 1;
        let acc = 0;
        eachDone((m, pts) => {
          if (m.comp !== 41 && m.comp !== 42) return;
          const tl = SETUP.tools[m.tool]; if (!tl) return;
          for (let i = 1; i < pts.length; i++) {
            const a = toW(pts[i - 1]), b = toW(pts[i]); acc += Math.hypot(b.x - a.x, b.y - a.y);
            if (acc < 9) continue; acc = 0;
            const [x, y] = Lo.T(b); ctx.strokeStyle = `rgba(${TH.hrgb},.6)`;
            ctx.beginPath(); ctx.arc(x, y, tl.D / 2 * Lo.s, 0, 7); ctx.stroke();
          }
        });
        for (const [col, lw] of [['#1c232b', 5], ['#f5b700', 3]]) {
          ctx.strokeStyle = col; ctx.lineWidth = lw;
          for (const k of P.res.contours) for (const e of k.els) strokePts(e.pts, Lo.T);
        }
        ctx.restore();
      }
      const c = cs(); if (!c) return;
      const tl = SETUP.tools[c.m.tool], r = tl ? tl.D / 2 : 2, p = toW(c.pos);
      const [tx, ty] = Lo.T(p);
      ctx.setLineDash([]); ctx.lineWidth = 2; ctx.fillStyle = `rgba(${TH.rgb},.22)`; ctx.strokeStyle = TH.hi;
      ctx.beginPath(); ctx.arc(tx, ty, Math.max(3, r * Lo.s), 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = TH.hi; ctx.beginPath(); ctx.arc(tx, ty, 2, 0, 7); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.rect(0, Lo.topH + 4, w, Lo.sideH); ctx.clip();
      const [sx1, sz1] = Lo.S({ x: p.x - r, z: p.z }), [sx2] = Lo.S({ x: p.x + r, z: p.z });
      ctx.fillStyle = `rgba(${TH.rgb},.35)`; ctx.fillRect(sx1, sz1 - 40, sx2 - sx1, 40); ctx.strokeRect(sx1, sz1 - 40, sx2 - sx1, 40);
      ctx.restore();
      if (p.z > Lo.zTop + 6) {
        const [ux, uz] = Lo.S({ x: p.x, z: Lo.zTop + 6 });
        ctx.fillStyle = TH.hi; ctx.font = '600 11px IBM Plex Sans, sans-serif'; ctx.fillText(`↑ Z ${nS(p.z)}`, ux + Math.max(6, r * Lo.s + 4), uz + 12);
      }
    }

    /* Schleife: nur zeichnen, wenn sichtbar */
    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const vis = root.offsetParent !== null;
      if (vis && P.playing && P.res) {
        let Tn = P.T + dt * Math.max(1, P.res.total / 9) * +R.speed.value;
        for (const s of P.res.stops) if (s.t > P.T + 1e-9 && s.t <= Tn) { Tn = s.t; P.playing = false; P.msg = 'M0 – programmierter Halt. Weiter mit „Weiter“.'; break; }
        if (Tn >= P.res.total) { Tn = P.res.total; P.playing = false; if (endLine() >= 0) P.endAt = now; }
        P.T = Tn; P.dirty = true;
        if (!P.playing) updPlay();
        updStat();
      }
      // M30/M2: kurz auf dem Programmende stehen, dann zurück auf den Programmanfang
      if (P.endAt && !P.rewound && now - P.endAt > 700) { P.rewound = true; updPlay(); updStat(); }
      if (vis && P.dirty) { draw(); P.dirty = false; }
      requestAnimationFrame(frame);
    }
    new ResizeObserver(() => { P.dirty = true; }).observe(R.box);
    requestAnimationFrame(frame);
    return { set, stop, redraw() { P.dirty = true; } };
  }

  const cutOpt = { tools: SETUP.tools, toW, L: ST.L, B: ST.B, H: ST.H };
  return { esc, run, fmtP, cutOpt, ST, hl, linesHtml, parHtml, lessonHtml, lessonWire, listHtml, short, done, answers, saveProgress, makePreview, store };
})();
