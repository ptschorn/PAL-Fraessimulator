/* ===== Befehlsübersicht: gemeinsam für Fräsen (js/lernen/befehle.js) und Drehen (js/dreh/befehle-seite.js) =====
   LEHR.*               Texte und Bausteine (Syntaxfarben, Adresstabelle, Befehl als HTML) – auch für Übungen und Tutorial
   LEHR.vorschau(…)     Rahmen und Steuerung der kleinen Simulation (Abspielen, Tempo, markierter Satz)
   LEHR.befehlsseite(…) Übersicht, Liste mit Suche, Erklärung mit Adressen, Grafik, Merksatz und Beispiel, Rücksprung */
const LEHR = (() => {
  const $ = id => document.getElementById(id);
  const { esc, fmt, kurz } = PALUI.grund;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { if (window.__palNoSave) return; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ohne Speicher */ } }
  };
  const n3 = v => fmt(Math.abs(v) < 5e-4 ? 0 : v), nS = v => kurz(v, 2);
  const short = l => (l.t.includes(' – ') ? l.t.split(' – ').slice(1).join(' – ') : l.t);     // Titel ohne „G1 – “

  /* ---------- Syntaxfarben ---------- */
  const KLASSE = { G: 'syn-g', M: 'syn-m', N: 'syn-n', T: 'syn-t', TC: 'syn-t', TR: 'syn-t', TL: 'syn-t', F: 'syn-fs', S: 'syn-fs', E: 'syn-fs' };
  function hl(line) {
    if (line.trim().startsWith('%')) return `<span class="syn-pct">${esc(line)}</span>`;
    const m = /^([^(;]*)(.*)$/.exec(line);
    return m[1].replace(/([A-Z]{1,2})(\s*=?\s*[+-]?[\d.,]*)/gi, (w, a) => `<span class="${KLASSE[a.toUpperCase()] || 'syn-ax'}">${esc(w)}</span>`) + (m[2] ? `<span class="syn-c">${esc(m[2])}</span>` : '');
  }
  const linesHtml = (code, from = 0) => code.split('\n').map((l, i) => `<div class="cl" data-l="${i + from}"><span class="cn">${i + from + 1}</span>${hl(l) || ' '}</div>`).join('');

  /* ---------- Befehl als HTML ---------- */
  const rqCls = t => (t === 'Pflicht' ? 'p' : t === 'optional' || /^statt/.test(t) ? 'o' : 'e');
  const parHtml = p => {      // Adresstabelle mit Kennzeichnung Pflicht / eine davon / optional
    const any = p.some(r => r[2]);
    return `<table class="lpar">${p.map(([a, b, r]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td>${any ? `<td class="rqc">${r ? `<span class="rq rq-${rqCls(r)}">${esc(r)}</span>` : ''}</td>` : ''}</tr>`).join('')}</table>`;
  };
  function lessonHtml(l, { bereich = 'fraesen', play = false } = {}) {
    const graf = BILD.get(bereich, l.id);          // befehle/bilder/<bereich>/<id>.svg
    return `<div class="lgr">${esc(l.g)}</div><h2>${esc(l.t)}</h2><p class="lkurz">${esc(l.s || '')}</p>
      ${l.p.length ? `<h3>Adressen</h3>${parHtml(l.p)}` : ''}
      ${graf ? `<h3>Grafik</h3><div class="lgraf">${graf}</div>` : ''}
      ${l.m ? `<div class="lmerk"><b>Merke:</b> ${esc(l.m)}</div>` : ''}
      <h3>${l.exs ? 'Beispiele' : 'Beispiel'}</h3>
      ${l.exs ? `<div class="extabs" role="tablist">${l.exs.map((e, k) => `<button class="pill" type="button" role="tab" data-exk="${k}" aria-pressed="${k === 0}">${esc(e.t)}</button>`).join('')}</div><p class="exnote">${esc(l.exs[0].note || '')}</p>` : ''}
      <div class="lcode lexcode">${linesHtml(l.ex)}</div>
      ${play ? '<div class="lexplay"><button class="btn" type="button" data-explay>▶ Beispiel abspielen</button></div>' : ''}`;
  }
  /* Beispiel-Reiter und Hervorhebung Adresse ↔ Beschriftung in der Grafik verdrahten; onEx(k) bei Reiterwechsel */
  function lessonWire(B, l, onEx) {
    const st = { k: 0, code: () => (l.exs ? l.exs[st.k].code : l.ex), title: () => (l.exs ? l.exs[st.k].t : `Beispiel ${l.k}`), box: B.querySelector('.lexcode') };
    for (const b of B.querySelectorAll('[data-exk]')) b.addEventListener('click', () => {
      st.k = +b.dataset.exk;
      for (const o of B.querySelectorAll('[data-exk]')) o.setAttribute('aria-pressed', String(o === b));
      B.querySelector('.exnote').textContent = l.exs[st.k].note || '';
      st.box.innerHTML = linesHtml(st.code());
      if (onEx) onEx(st);
    });
    const toks = t => String(t).toUpperCase().replace(/[…+\-−()]/g, ' ').split(/[\s/,]+/).filter(Boolean);
    const labels = [...B.querySelectorAll('.lgraf .gp')];
    for (const tr of B.querySelectorAll('.lpar tr')) {
      const mine = toks(tr.cells[0].textContent), hit = labels.filter(g => toks(g.dataset.p).some(t => mine.includes(t)));
      if (!hit.length) continue;
      tr.classList.add('has-g');
      tr.addEventListener('mouseenter', () => hit.forEach(g => g.classList.add('hl')));
      tr.addEventListener('mouseleave', () => hit.forEach(g => g.classList.remove('hl')));
    }
    return st;
  }

  /* ---------- Rahmen und Steuerung der Vorschau ----------
     root: Element der Vorschau, o.felder: Positionsfelder, o.beschriftung: Text in der Zeichenfläche, o.anim: Bezeichnung für Vorleser
     Nach dem Anlegen einmal set() aufrufen. o.zeichnen(ctx, b, h, dpr), o.stand() → { werte: {x: 'X 1,000' …}, zeile, technik, meldung }, o.setze(P): neues Programm, o.zeit(T): Zeitpunkt
     P: { code, res, T, playing, lines, hlBox, rewound } */
  function vorschau(root, o) {
    root.innerHTML = `<div class="wh"><span class="grow" data-r="title">Vorschau</span>
        <span class="lleg"><span><i style="border-top:2px dashed #e6474d"></i>G0</span><span><i style="border-color:#12b887"></i>G1</span><span><i style="border-color:#4dabf7"></i>G2</span><span><i style="border-color:#8c80fa"></i>G3</span><span data-r="legK" hidden><i style="border-color:#f5b700;border-top-width:3px"></i>Kontur</span></span></div>
      <div class="lcanvas" data-r="box"><canvas data-r="cv" aria-label="${o.anim}"></canvas>${o.beschriftung}</div>
      <div class="lstat" aria-live="polite">${o.felder.map(f => `<span data-r="${f}"></span>`).join('')}<span data-r="k"></span>
        <span class="sat" data-r="sat"></span><span class="tec" data-r="tec"></span><span class="msg" data-r="msg" hidden></span></div>
      <div class="ltr">
        <button class="btn go" type="button" data-r="play"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg><span data-r="playT">Abspielen</span></button>
        <button class="btn" type="button" data-r="rew" title="An den Anfang"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.5-3.6M3 2v3h3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>Anfang</button>
        <select data-r="speed" aria-label="Tempo"><option value="0.5">langsam</option><option value="1" selected>normal</option><option value="2.5">schnell</option></select>
        <span class="grow"></span>
        <button class="btn" type="button" data-r="sim" title="Dieses Programm im Simulator öffnen – in 3D ansehen und verändern">Im Simulator öffnen</button>
      </div>`;
    const R = {}; for (const e of root.querySelectorAll('[data-r]')) R[e.dataset.r] = e;
    const cv = R.cv, ctx = cv.getContext('2d');
    const P = { code: '', res: null, T: 0, playing: false, rewound: false, endAt: 0, dirty: true, lines: [], msg: '', hlBox: null, emptyText: '' };
    let markiert = -2;
    const fertig = () => P.res && P.T >= P.res.total - 1e-9;
    const zeit = T => { P.T = T; if (o.zeit) o.zeit(T); P.dirty = true; };
    function set(neu = {}) {
      Object.assign(P, { code: '', res: null, ghost: null, ghostCut: false, hlBox: null, emptyText: '' }, neu, { T: 0, playing: false, msg: '', endAt: 0, rewound: false, dirty: true });
      P.lines = P.code.split('\n'); markiert = -2;
      R.title.textContent = neu.title || 'Vorschau';
      R.sim.disabled = !P.code;
      R.legK.hidden = !(P.res && P.res.contours && P.res.contours.length);
      o.setze(P);
      if (neu.play && P.res && P.res.moves.length) start(); else knopf();
      stand();
    }
    function start() {
      if (!P.res || !P.res.moves.length) return;
      if (fertig() || P.rewound) zeit(0);
      P.endAt = 0; P.rewound = false; P.playing = true; P.msg = ''; knopf();
    }
    function stop() { P.playing = false; knopf(); }
    const SYMBOL = { play: 'M4 2.5v11l9-5.5z', pause: 'M4 2.5h3v11H4zM9 2.5h3v11H9z' };
    function knopf() {
      R.play.querySelector('path').setAttribute('d', P.playing ? SYMBOL.pause : SYMBOL.play);
      R.playT.textContent = P.playing ? 'Pause' : P.res && P.T > 0 && !fertig() ? 'Weiter' : P.rewound ? 'Erneut abspielen' : 'Abspielen';
      R.play.disabled = !(P.res && P.res.moves.length);
    }
    R.play.addEventListener('click', () => { if (P.playing) stop(); else start(); });
    R.rew.addEventListener('click', () => { if (P.res) zeit(0); Object.assign(P, { endAt: 0, rewound: false, playing: false, msg: '', dirty: true }); knopf(); stand(); });
    R.sim.addEventListener('click', () => { if (P.code) { stop(); o.imSimulator(P.code); } });
    // Satz mit M30 bzw. M2 – nur wenn das Programm fehlerfrei bis dorthin lief
    function endLine() {
      if (!P.res || P.res.msgs.some(x => x.lvl === 'err')) return -1;
      for (let i = P.lines.length - 1; i >= 0; i--) if (/\bM0?(30|2)\b/i.test(NC.stripComment(P.lines[i]).code)) return i;
      return -1;
    }
    function markieren(l) {
      if (l === markiert || !P.hlBox) return; markiert = l;
      for (const d of P.hlBox.querySelectorAll('.cl.act')) d.classList.remove('act');
      const d = P.hlBox.querySelector(`.cl[data-l="${l}"]`); if (d) d.classList.add('act');
    }
    function stand() {
      const s = P.res && P.res.moves.length ? o.stand(P) : null;
      if (!s) {
        for (const f of o.felder) R[f].textContent = `${f.toUpperCase()} –`;
        R.k.textContent = R.tec.textContent = ''; R.sat.textContent = P.emptyText; R.msg.hidden = true; markieren(-1); return;
      }
      for (const f of o.felder) R[f].textContent = `${f.toUpperCase()} ${n3(s.werte[f])}`;
      R.k.textContent = s.art; R.tec.textContent = s.technik.filter(Boolean).join(' · ');
      let msg = P.msg || s.meldung || '', zeile = s.zeile;
      if (!msg && !P.playing && fertig()) {
        const e = P.res.msgs.find(x => x.lvl === 'err'), el = endLine();
        if (e) msg = `Abbruch${e.line === null ? '' : ` in Satz ${e.line + 1}`}: ${e.text}`;
        else if (el >= 0 && P.rewound) { zeile = Math.max(0, P.lines.findIndex(t => t.trim())); msg = 'Programmanfang'; }
        else { if (el >= 0) zeile = el; msg = 'Programmende'; }
      }
      R.sat.textContent = `Satz ${zeile + 1}: ${(P.lines[zeile] || '').trim()}`;
      R.msg.textContent = msg; R.msg.hidden = !msg;
      markieren(zeile);
    }
    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.1, (now - last) / 1000), sichtbar = root.offsetParent !== null; last = now;
      if (sichtbar && P.playing && P.res) {
        let Tn = P.T + dt * Math.max(1, P.res.total / 9) * +R.speed.value;
        for (const s of P.res.stops) if (s.t > P.T + 1e-9 && s.t <= Tn) { Tn = s.t; P.playing = false; P.msg = 'M0 – programmierter Halt. Weiter mit „Weiter“.'; break; }
        if (Tn >= P.res.total && !P.msg) { Tn = P.res.total; P.playing = false; if (endLine() >= 0) P.endAt = now; }
        zeit(Tn);
        if (!P.playing) knopf();
        stand();
      }
      // M30/M2: kurz auf dem Programmende stehen, dann zurück auf den Programmanfang
      if (P.endAt && !P.rewound && now - P.endAt > 700) { P.rewound = true; knopf(); stand(); }
      if (sichtbar && P.dirty) {
        const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
        if (w && h) {
          if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
          o.zeichnen(ctx, w, h, dpr);
        }
        P.dirty = false;
      }
      requestAnimationFrame(frame);
    }
    new ResizeObserver(() => { P.dirty = true; }).observe(R.box);
    new MutationObserver(() => { if (o.farben) o.farben(); P.dirty = true; }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });
    requestAnimationFrame(frame);
    return { set, stop, redraw() { P.dirty = true; }, P, R };
  }

  /* ---------- Seite Befehlsübersicht ----------
     o.liste (Befehle), o.bereich ('fraesen' | 'drehen'), o.merker (Schlüssel für den zuletzt gewählten Befehl),
     o.titel, o.gruppen() → [[Überschrift, [[Kürzel, Text, Index | −1], …]], …], o.vorschau { set, redraw }, o.lauf(code), o.zeigen() */
  function befehlsseite(o) {
    const L = o.liste;
    let cur = store.get(o.merker, -1), started = false, back = null;
    if (!Number.isInteger(cur) || cur < -1 || cur >= L.length) cur = -1;
    const merke = () => store.set(o.merker, cur);
    const verdrahten = B => { for (const b of B.querySelectorAll('[data-go-l]')) b.addEventListener('click', () => open(+b.dataset.goL)); };
    function openOverview() {
      started = true; cur = -1; merke();
      $('bHead').textContent = 'Übersicht'; $('bNum').textContent = `${L.length} Befehle`;
      $('bBody').innerHTML = `<h2>${o.titel}</h2><p class="lkurz">Alle Befehle auf einen Blick. Ein Klick auf eine Zeile öffnet die Erklärung mit Grafik und Beispiel.</p>
        <div class="ovgrid">${o.gruppen().map(([h, rows]) => `<section class="ovcard"><h3>${esc(h)}</h3>${rows.map(([k, t, i]) => (i < 0 ? `<div class="ovrow off" title="Ohne eigene Erklärung in der Befehlsübersicht"><span class="ovk">${esc(k)}</span><span>${esc(t)}</span></div>`
          : `<button class="ovrow" type="button" data-go-l="${i}"><span class="ovk">${esc(k)}</span><span>${esc(t)}</span></button>`)).join('')}</section>`).join('')}</div>`;
      $('bScroll').scrollTop = 0;
      verdrahten($('bBody'));
      $('scr-befehle').classList.add('ov');
      renderList();
      o.vorschau.set();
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
      if (e.key === 'Enter') { const b = $('bList').querySelector('.ls'); if (b) open(+b.dataset.i); }
      if (e.key === 'Escape') { $('bSearch').value = ''; renderList(); }
    });
    $('bList').addEventListener('click', e => { const b = e.target.closest('.ls'); if (b) open(+b.dataset.i); });
    function open(i, { keepScroll = false } = {}) {
      if (i === -1 || !L.length) { openOverview(); return; }
      const keep = keepScroll && i === cur ? $('bScroll').scrollTop : 0;
      $('scr-befehle').classList.remove('ov');
      started = true; cur = Math.max(0, Math.min(L.length - 1, i)); merke();
      const l = L[cur], prev = L[cur - 1], next = L[cur + 1], B = $('bBody');
      $('bHead').textContent = l.k; $('bNum').textContent = `${cur + 1} / ${L.length}`;
      B.innerHTML = lessonHtml(l, { bereich: o.bereich }) + `
        <div class="lfoot">${prev ? `<button class="btn" type="button" data-go-l="${cur - 1}">← ${esc(prev.k)}</button>` : '<button class="btn" type="button" data-go-l="-1">☰ Übersicht</button>'}${next ? `<button class="btn go" type="button" data-go-l="${cur + 1}">${esc(next.k)} →</button>` : '<span></span>'}</div>`;
      $('bScroll').scrollTop = keep;
      const zeige = st => { const code = st.code(); o.vorschau.set({ code, res: o.lauf(code), title: st.title(), play: true, hlBox: st.box }); };
      const st = lessonWire(B, l, zeige);
      verdrahten(B); renderList();
      const act = $('bList').querySelector('[aria-current="true"]'); if (act) act.scrollIntoView({ block: 'nearest' });
      zeige(st);
    }
    /* Rücksprung, wenn aus dem Programm, den Übungen oder dem Tutorial nachgeschlagen wurde: { label, note, go } */
    function setBack(b) {
      back = b;
      $('bBack').hidden = !b;
      if (b) { $('bBackBtn').textContent = b.label; $('bBackTxt').textContent = b.note || ''; }
    }
    $('bBackBtn').addEventListener('click', () => { const b = back; setBack(null); if (b) b.go(); });
    /* Vorschau im Editor (editor.html → …?vorschau#befehle): bearbeitete Befehle kommen per postMessage */
    if (/[?&]vorschau\b/.test(location.search)) window.addEventListener('message', e => {
      const d = e.data;
      if (!d || d.type !== 'pal-befehle-vorschau' || !Array.isArray(d.befehle)) return;
      const N = JSON.parse(JSON.stringify(d.befehle));
      for (const l of N) { if (l.exs && l.exs.length) l.ex = l.exs[0].code; l.p = l.p || []; }
      L.splice(0, L.length, ...N);
      document.documentElement.classList.add('vorschau-befehle');   // Liste ausblenden – die Auswahl ist im Editor
      if ($('scr-befehle').hidden) o.zeigen();
      open(Math.max(-1, Math.min(L.length - 1, d.i ?? 0)), { keepScroll: !!d.keepScroll });
    });
    function enter() { if (!started) open(cur); o.vorschau.redraw(); }
    if (!$('scr-befehle').hidden) enter();       // Seite direkt über …#befehle geöffnet
    return { enter, open, lookup(i, b) { setBack(b); open(i); }, clearBack: () => setBack(null) };
  }
  /* dem Editor melden, dass die Vorschau bereit ist */
  function bereit() { if (/[?&]vorschau\b/.test(location.search)) try { (window.parent !== window ? window.parent : window.opener).postMessage({ type: 'pal-vorschau-bereit' }, '*'); } catch (e) { /* ohne Editor */ } }
  return { esc, store, nS, short, hl, linesHtml, parHtml, lessonHtml, lessonWire, vorschau, befehlsseite, bereit };
})();
