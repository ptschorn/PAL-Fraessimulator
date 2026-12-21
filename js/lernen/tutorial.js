/* ===== Tutorial: geführter Kurs – Erklärungen, Aufgaben, Projekte nach Zeichnung ===== */
const TUT = (() => {
  const $ = id => document.getElementById(id);
  const { esc } = LERN;
  /* Der Kurs kann gewechselt werden (Tutorialdateien im Ordner „tutorials“, siehe tutorials.js).
     Fortschritt und Eingaben werden je Tutorial getrennt gespeichert; der eingebaute Grundkurs
     behält die bisherigen Schlüssel. Im Vorschaumodus des Editors wird nichts gespeichert. */
  let KAP = KURS, KID = 'grundkurs', META = { titel: 'Grundkurs' }, PREVIEW = false;
  const STEPS = [];
  const TYPE = { info: 'Info', aufgabe: 'Aufgabe', projekt: 'Projekt' };
  const key = k => (KID === 'grundkurs' ? k : `${k}:${KID}`);
  let done = {}, answers = {};
  let free = !!LERN.store.get('pal-kurs-frei', false);
  const save = () => { if (PREVIEW) return; LERN.store.set(key('pal-kurs-fortschritt'), done); LERN.store.set(key('pal-kurs-eingaben'), answers); };
  let cur = 0, started = false;
  function build(kap, id, meta) {
    KAP = kap; KID = id; META = meta || {};
    STEPS.length = 0;
    KAP.forEach((ch, ci) => (ch.steps || []).forEach(s => STEPS.push({ ...s, ch, ci })));
    done = PREVIEW ? {} : LERN.store.get(key('pal-kurs-fortschritt'), {});
    answers = PREVIEW ? {} : LERN.store.get(key('pal-kurs-eingaben'), {});
    // Info-Seiten, die nachträglich vor bereits erledigten Schritten eingefügt wurden, sperren nichts:
    // sie gelten als gelesen, sobald ein späterer Schritt erledigt ist.
    let later = false;
    for (let i = STEPS.length - 1; i >= 0; i--) { const s = STEPS[i]; if (done[s.id]) later = true; else if (later && s.type === 'info') done[s.id] = true; }
    cur = PREVIEW ? 0 : (LERN.store.get(key('pal-kurs-letzter'), 0) || 0);
    if (!(cur < STEPS.length)) cur = 0;
    for (const k of Object.keys(mapCache)) delete mapCache[k];
    for (const k of Object.keys(drawCache)) delete drawCache[k];
    started = false;
  }
  const lessonIdx = id => LESSONS.findIndex(l => l.id === id);
  const firstOpen = () => { const i = STEPS.findIndex(s => !done[s.id]); return i < 0 ? STEPS.length - 1 : i; };
  const open_ = i => free || i <= firstOpen();
  const mapCache = {}, drawCache = {};
  build(KURS, 'grundkurs', { titel: 'Grundkurs' });
  const preview = LERN.makePreview($('kPrev'), code => SIMAPP.open(code, `Tutorial – ${STEPS[cur].t}`, 'tutorial'));
  $('kFree').checked = free;
  $('kFree').addEventListener('change', () => { free = $('kFree').checked; LERN.store.set('pal-kurs-frei', free); renderList(); if (started) updKeys(); });

  /* ---------- Liste ---------- */
  function renderList() {
    let h = '';
    KAP.forEach((ch, ci) => {
      const steps = STEPS.map((s, i) => [s, i]).filter(([s]) => s.ci === ci);
      const nd = steps.filter(([s]) => done[s.id]).length;
      h += `<div class="lgrp kgrp"><span>${ci + 1}. ${esc(ch.t)}</span><span>${nd}/${steps.length}</span></div>`;
      for (const [s, i] of steps) {
        const ok = open_(i);
        h += `<button class="ls ks" type="button" data-i="${i}" aria-current="${i === cur}" ${ok ? '' : 'disabled title="Erst die vorherigen Schritte bearbeiten"'}>
          <span class="kt kt-${s.type}">${TYPE[s.type]}</span><span class="lt">${esc(s.t)}</span><span class="ld">${done[s.id] ? '✓' : ''}</span></button>`;
      }
    });
    $('kList').innerHTML = h;
    const n = STEPS.filter(s => done[s.id]).length;
    $('kCount').textContent = `${n} / ${STEPS.length}`;
    $('kBar').style.width = (STEPS.length ? 100 * n / STEPS.length : 0) + '%';
  }
  $('kList').addEventListener('click', e => { const b = e.target.closest('.ls'); if (b && !b.disabled) open(+b.dataset.i); });

  /* ---------- Befehlserklärungen aus der Befehlsübersicht ---------- */
  /* Seiteninhalt aus Blöcken (bloecke.js); Befehls-Blöcke erscheinen genau wie in der Befehlsübersicht */
  function wireCmds() {
    for (const sec of $('kText').querySelectorAll('.kprog[data-bi]')) {
      sec.querySelector('[data-progplay]').addEventListener('click', () => {
        const b = BLOCKS.of(STEPS[cur])[+sec.dataset.bi], code = String(b.code).trim();
        for (const c of $('kText').querySelectorAll('.lcode .cl.act')) c.classList.remove('act');
        preview.set({ code, res: LERN.run(code), title: b.titel || 'Programm', play: true, hlBox: sec.querySelector('.lcode') });
      });
    }
    for (const sec of $('kText').querySelectorAll('.kcmd[data-lj]')) {
      const st = LERN.lessonWire(sec, LESSONS[+sec.dataset.lj]);
      sec.querySelector('[data-explay]').addEventListener('click', () => {
        for (const c of $('kText').querySelectorAll('.lexcode .cl.act')) c.classList.remove('act');
        const code = st.code();
        preview.set({ code, res: LERN.run(code), title: st.title(), play: true, hlBox: st.box });
      });
    }
  }

  /* ---------- Schritt öffnen ---------- */
  const ctxOf = t => LCHECK.trimNl(t.ctx);
  const ctxLines = t => (ctxOf(t) ? ctxOf(t).split('\n').length : 0);
  function renderPost() {
    const t = STEPS[cur].task; if (!t) return;
    const n = Math.max(1, $('kAns').value.split('\n').length);
    $('kCtxB').innerHTML = t.post ? LERN.linesHtml(LCHECK.trimNl(t.post), ctxLines(t) + n) : '';
  }
  function open(i) {
    if (!STEPS.length) { renderEmpty(); return; }
    started = true;
    cur = Math.max(0, Math.min(STEPS.length - 1, i));
    if (!open_(cur)) cur = firstOpen();
    if (!PREVIEW) LERN.store.set(key('pal-kurs-letzter'), cur);
    const s = STEPS[cur], t = s.task;
    $('kHead').textContent = `${s.ci + 1}. ${s.ch.t}`;
    $('kNum').textContent = done[s.id] ? (s.type === 'info' ? 'gelesen ✓' : 'gelöst ✓') : `Schritt ${cur + 1} von ${STEPS.length}`;
    $('kChap').innerHTML = `${TYPE[s.type]} · Kapitel ${s.ci + 1}`;
    $('kTitle').textContent = s.t;
    $('kText').innerHTML = BLOCKS.html(BLOCKS.of(s));
    wireCmds();
    $('kTask').hidden = !t;
    $('kFb').hidden = true;
    // Zeichnung bei Projekten
    $('kDrawBox').hidden = !s.zeichnung;
    if (t) {
      $('kQ').textContent = t.q;
      $('kCtxA').innerHTML = ctxOf(t) ? LERN.linesHtml(ctxOf(t)) : '';
      $('kProgH').textContent = !ctxOf(t) ? 'Programm – schreibe das komplette Programm' : s.type === 'projekt' ? 'Programm – ergänze das Bearbeitungsprogramm' : 'Programm – ergänze die markierte Stelle';
      $('kSlotT').textContent = s.type === 'projekt' ? 'Dein Programm' : 'Deine Sätze';
      $('kAns').value = answers[s.id] || '';
      $('kAns').rows = s.type === 'projekt' ? Math.max(8, t.sol.split('\n').length + 1) : Math.max(2, t.sol.split('\n').length + 1);
      renderPost();
    }
    // Nachschlagen
    const refs = (s.ref || []).map(id => [id, lessonIdx(id)]).filter(([, j]) => j >= 0);
    $('kRefs').innerHTML = refs.length ? `<span>Nachschlagen:</span>${refs.map(([id, j]) => `<button class="btn" type="button" data-ref="${j}">${esc(LESSONS[j].k)}</button>`).join('')}` : '';
    // Navigation
    const prev = STEPS[cur - 1], next = STEPS[cur + 1];
    const nextLbl = next ? (s.type === 'info' && !done[s.id] ? 'Verstanden – weiter →' : `Weiter: ${esc(next.t)} →`) : '';
    $('kFoot').innerHTML = `${prev ? `<button class="btn" type="button" data-go-k="${cur - 1}">← Zurück</button>` : '<span></span>'}${next ? `<button class="btn ${s.type === 'info' || done[s.id] ? 'go' : ''}" type="button" data-go-k="next" ${s.type !== 'info' && !done[s.id] && !free ? 'disabled title="Erst die Aufgabe lösen"' : ''}>${nextLbl}</button>` : (done[s.id] ? '<span class="kfin">Tutorial abgeschlossen – weiter geht es in den Befehlsübungen oder im freien Fräsen.</span>' : '<span></span>')}`;
    $('kScroll').scrollTop = 0;
    renderList();
    const act = $('kList').querySelector('[aria-current="true"]'); if (act) act.scrollIntoView({ block: 'nearest' });
    showStart();
    updKeys();
    if (s.zeichnung) requestAnimationFrame(drawZeichnung);
  }
  $('kFoot').addEventListener('click', e => {
    const b = e.target.closest('[data-go-k]'); if (!b || b.disabled) return;
    if (b.dataset.goK === 'next') {
      const s = STEPS[cur];
      if (s.type === 'info' && !done[s.id]) { done[s.id] = true; save(); }
      open(cur + 1);
    } else open(+b.dataset.goK);
  });
  $('kRefs').addEventListener('click', e => {
    const b = e.target.closest('[data-ref]'); if (!b) return;
    const i = cur, s = STEPS[i];
    SIMAPP.show('befehle');
    BEF.lookup(+b.dataset.ref, { label: `← Zurück zum Tutorial: ${s.t}`, note: 'Deine Eingabe bleibt erhalten.', go: () => { SIMAPP.show('tutorial'); if (cur !== i) open(i); if (s.task) $('kAns').focus(); } });
  });

  /* ---------- Vorschau ---------- */
  const solRun = s => LERN.run(LCHECK.assemble(s.task, s.task.sol));
  function showStart() {
    const s = STEPS[cur];
    const ap = s.type === 'info' ? BLOCKS.autoProg(s) : null;
    if (ap) preview.set({ code: ap.code, res: LERN.run(ap.code), title: ap.titel || 'Programmbeispiel', play: true, hlBox: $('kText').querySelector(`.kprog[data-bi="${BLOCKS.of(s).indexOf(ap)}"] .lcode`) || undefined });
    else if (s.type === 'projekt') preview.set({ ghost: solRun(s), ghostCut: true, title: 'Ziel: fertiges Werkstück', emptyText: 'Orange: so soll das Werkstück nach deinem Programm aussehen.' });
    else if (s.task) preview.set({ ghost: solRun(s), title: 'Ziel (gestrichelt)', emptyText: 'Gib deine Sätze ein und prüfe sie – das Ziel ist gestrichelt eingezeichnet.' });
    else preview.set({ title: 'Vorschau' });
  }

  /* ---------- Bilder: antippen vergrößert, erneutes Antippen oder Escape schließt ---------- */
  const zoom = document.createElement('figure'); zoom.className = 'kbild-zoom'; zoom.hidden = true; zoom.setAttribute('role', 'dialog'); zoom.setAttribute('aria-label', 'Bild vergrößert');
  document.body.appendChild(zoom);
  document.addEventListener('click', e => {
    const im = e.target.closest && e.target.closest('.kbild img');
    if (im && !e.target.closest('.kbild-zoom')) {
      const cap = im.parentElement.querySelector('figcaption');
      zoom.innerHTML = `<img src="${im.getAttribute('src')}" alt="${esc(im.alt)}">${cap ? `<figcaption>${esc(cap.textContent)}</figcaption>` : ''}`;
      zoom.hidden = false; return;
    }
    if (!zoom.hidden && e.target.closest('.kbild-zoom')) zoom.hidden = true;
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !zoom.hidden) { zoom.hidden = true; e.stopPropagation(); } }, true);

  /* ---------- Prüfen ---------- */
  const fb = (cls, html) => { const f = $('kFb'); f.className = 'lfb ' + cls; f.innerHTML = html; f.hidden = false; };
  $('kAns').addEventListener('input', () => { answers[STEPS[cur].id] = $('kAns').value; save(); renderPost(); });
  $('kAns').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); check(); } });
  function check() {
    const s = STEPS[cur], t = s.task, ans = $('kAns').value.toUpperCase();
    const proj = t.mode === 'cut';
    const r = proj ? LCHECK.compareCut(t, ans, LERN.run, LERN.cutOpt) : LCHECK.compare(t, ans, LERN.run, LERN.fmtP);
    if (r.ok) {
      const first = !done[s.id];
      done[s.id] = true; save();
      open_keep();
      fb('ok', `<b>Richtig!</b> ${proj ? 'Dein Werkstück stimmt mit der Zeichnung überein.' : ''} ${first && STEPS[cur + 1] ? 'Der nächste Schritt ist freigeschaltet.' : ''}`);
    } else {
      fb('err', `<b>Noch nicht richtig.</b><ul>${r.errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul>`);
    }
    if (r.res) preview.set({ code: LCHECK.assemble(t, ans), res: r.res, ghost: r.solRes, ghostCut: proj, title: proj ? 'Dein Programm (Ziel türkis)' : 'Dein Programm (Ziel gestrichelt)', play: true });
  }
  // nach dem Lösen Liste und Weiter-Knopf aktualisieren, ohne die Eingabe neu zu laden
  function open_keep() {
    const s = STEPS[cur];
    $('kNum').textContent = 'gelöst ✓';
    renderList();
    updKeys();
    const nb = $('kFoot').querySelector('[data-go-k="next"]');
    if (nb) { nb.disabled = false; nb.removeAttribute('title'); nb.classList.add('go'); }
    else if (!STEPS[cur + 1]) $('kFoot').innerHTML = '<span></span><span class="kfin">Tutorial abgeschlossen – weiter geht es in den Befehlsübungen oder im freien Fräsen.</span>';
    void s;
  }
  // Shift + Prüfen zeigt die Lösung (für Lehrkräfte, kein eigener Knopf)
  $('kCheck').addEventListener('click', e => { if (e.shiftKey) showSol(); else check(); });
  $('kHint').addEventListener('click', () => fb('info', `<b>Tipp:</b> ${esc(STEPS[cur].task.hint || 'Schlag die Befehle unten nach.')}`));
  function showSol() {
    const t = STEPS[cur].task, code = LCHECK.assemble(t, t.sol);
    fb('info', `<b>Lösungsvorschlag:</b><br><code>${t.sol.split('\n').map(esc).join('<br>')}</code><br>${t.mode === 'cut' ? 'Andere Wege sind erlaubt – entscheidend ist das fertige Werkstück. ' : ''}Tippe die Lösung selbst ein und prüfe sie – dann zählt der Schritt als gelöst.`);
    preview.set({ code, res: LERN.run(code), ghost: t.mode === 'cut' ? LERN.run(code) : null, ghostCut: t.mode === 'cut', title: 'Lösungsvorschlag', play: true });
  }

  /* ---------- Zeichnung (Draufsicht des fertigen Werkstücks mit Maßen) ---------- */
  /* ---------- Zeichnung: Draufsicht des fertigen Werkstücks mit klaren Kanten ----------
     Die Flächen kommen aus der Tiefenkarte der Musterlösung (fein aufgelöst, geglättet), die Kanten als
     Höhenlinien (Marching Squares). Dazu Maße, Mittellinien, Teilkreise, Beschriftungen und – je nach Aufgabe –
     Koordinatenbemaßung (ord) oder benannte Punkte mit Tabelle. */
  /* Fräserbahnen nach Tiefe gruppiert (für die Zeichnung): [{z, byR: Map(Radius → [Polylinien in W])}] flach zuerst */
  function cutLevels(res) {
    const o = LERN.cutOpt, lv = new Map();
    const add = (z, r, pl) => {
      const k = Math.round(z * 20) / 20; if (!lv.has(k)) lv.set(k, new Map());
      const m = lv.get(k); if (!m.has(r)) m.set(r, []); m.get(r).push(pl);
    };
    for (const m of res.moves) {
      if (m.kind === 'WZW' || m.tool < 0 || m.kind === 'G0') continue;
      const tl = o.tools[m.tool]; if (!tl) continue;
      const r = tl.D / 2;
      let cur = null, cz = null;
      const flush = () => { if (cur) add(cz, r, cur); cur = null; cz = null; };
      for (let k = 1; k < m.pts.length; k++) {
        const a = o.toW(m.pts[k - 1]), b = o.toW(m.pts[k]);
        const z = Math.max(Math.min(a.z, b.z), -o.H);
        if (z >= -1e-3) { flush(); continue; }
        const flat = Math.abs(a.z - b.z) < 1e-3;
        if (flat && cur && Math.abs(cz - z) < 1e-3) { cur.push([b.x, b.y]); continue; }
        flush();
        if (flat) { cur = [[a.x, a.y], [b.x, b.y]]; cz = z; }
        else add(z, r, Math.hypot(b.x - a.x, b.y - a.y) < 1e-6 ? [[b.x, b.y]] : [[a.x, a.y], [b.x, b.y]]);
      }
      flush();
    }
    return [...lv.entries()].sort((p, q) => q[0] - p[0]).map(([z, byR]) => ({ z, byR: [...byR.entries()] }));
  }
  function drawZeichnung() {
    const s = STEPS[cur], Z = s.zeichnung; if (!Z) return;
    const cv = $('kDraw'), box = $('kDrawBox');
    const ST = LERN.ST, ord = Z.ord && Z.ord.length ? Z.ord : null;
    // Bereich: Rohteil, außerhalb liegende Punkte (z. B. Anfahrpunkt) und Platz für die Koordinatenmaße
    let x0 = 0, x1 = ST.L, y0 = 0, y1 = ST.B;
    for (const [, x, y] of Z.pts || []) { x0 = Math.min(x0, x - 4); x1 = Math.max(x1, x + 8); y0 = Math.min(y0, y - 4); y1 = Math.max(y1, y + 6); }
    const W = Math.min(box.clientWidth, 680), padL = ord ? 44 : 22, padB = ord ? 44 : 22, padT = 16, padR = 16;
    if (W - padL - padR < 40) return;   // unsichtbar (z. B. Vorschau im Editor ausgeblendet) – beim Einblenden zeichnet der ResizeObserver
    const sc = Math.min((W - padL - padR) / (x1 - x0), 7);
    const H = Math.round((y1 - y0) * sc + padT + padB), dpr = window.devicePixelRatio || 1;
    cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = W * dpr; cv.height = H * dpr;
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const ox = padL - x0 * sc, oy = padT + y1 * sc;
    const T = (x, y) => [ox + x * sc, oy - y * sc];
    // Flächen und Kanten als Vektorgrafik aus den Fräserbahnen der Musterlösung:
    // je Tiefe (flach → tief) erst die Bahnen etwas breiter dunkel, dann in Fräserbreite in der Flächenfarbe –
    // übrig bleibt eine scharfe Kante genau am Rand der gefrästen Fläche.
    const levels = drawCache[s.id] || (drawCache[s.id] = cutLevels(solRun(s)));
    const [px, py] = T(0, ST.B);
    c.save(); c.beginPath(); c.rect(px, py, ST.L * sc, ST.B * sc); c.clip();
    c.fillStyle = '#eceff2'; c.fillRect(px, py, ST.L * sc, ST.B * sc);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const pathOf = list => { c.beginPath(); for (const pl of list) { pl.forEach(([x, y], k) => { const [a, b] = T(x, y); if (k) c.lineTo(a, b); else c.moveTo(a, b); }); if (pl.length === 1) { const [a, b] = T(pl[0][0], pl[0][1]); c.lineTo(a + 0.01, b); } } };
    for (const L of levels) {
      const f = Math.min(1, -L.z / 10), col = `rgb(${Math.round(206 - 70 * f)},${Math.round(214 - 66 * f)},${Math.round(224 - 58 * f)})`;
      for (const [r, list] of L.byR) { pathOf(list); c.strokeStyle = '#1c232b'; c.lineWidth = 2 * r * sc + 2.6; c.stroke(); }
      for (const [r, list] of L.byR) { pathOf(list); c.strokeStyle = col; c.lineWidth = 2 * r * sc; c.stroke(); }
    }
    c.restore();
    c.strokeStyle = '#1c232b'; c.lineJoin = 'miter'; c.lineCap = 'butt';
    c.lineWidth = 1.6; c.strokeRect(px, py, ST.L * sc, ST.B * sc);
    // Mittellinien, Teilkreise, Hilfslinien
    c.strokeStyle = '#5b6b7c'; c.lineWidth = 0.8; c.setLineDash([10, 3, 2, 3]);
    for (const [x, y, r] of Z.marks || []) { const [a, b] = T(x, y), L = (r || 3) * sc; c.beginPath(); c.moveTo(a - L, b); c.lineTo(a + L, b); c.moveTo(a, b - L); c.lineTo(a, b + L); c.stroke(); }
    for (const [x, y, r] of Z.circles || []) { const [a, b] = T(x, y); c.beginPath(); c.arc(a, b, r * sc, 0, 2 * Math.PI); c.stroke(); }
    c.setLineDash([4, 3]);
    for (const [xa, ya, xb, yb] of Z.leaders || []) { const a = T(xa, ya), b = T(xb, yb); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    c.setLineDash([]);
    // Nullpunkt
    const [wx, wy] = T(0, 0);
    c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#058b8c'; c.beginPath(); c.arc(wx, wy, 5, 0, 7); c.fill();
    c.font = '600 12px IBM Plex Sans, sans-serif'; c.fillStyle = '#1c232b'; c.fillText('W', wx - 16, wy - 6);
    // Maße
    c.strokeStyle = '#1d4f86'; c.fillStyle = '#1d4f86'; c.lineWidth = 1; c.font = '600 12px IBM Plex Mono, monospace';
    const arrow = (x, y, ang) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x - 8 * Math.cos(ang - 0.35), y - 8 * Math.sin(ang - 0.35)); c.lineTo(x - 8 * Math.cos(ang + 0.35), y - 8 * Math.sin(ang + 0.35)); c.closePath(); c.fill(); };
    const nfmt = v => (Math.round(v * 100) / 100).toString().replace('.', ',');
    const tag = (txt, x, y, col = '#1d4f86', ang = 0) => {
      c.save(); c.translate(x, y); c.rotate(ang);
      const tw = c.measureText(txt).width; c.fillStyle = 'rgba(255,255,255,.88)'; c.fillRect(-tw / 2 - 3, -11, tw + 6, 14);
      c.fillStyle = col; c.fillText(txt, -tw / 2, 0); c.restore();
    };
    for (const d of Z.dims || []) {
      const [xa, ya, xb, yb, off = 0, txt] = d;
      if (txt && txt[0] === 'R') {            // Radius: Pfeil vom Mittelpunkt zum Kreis
        const [a1, b1] = T(xa, ya), [a2, b2] = T(xb, yb), ang = Math.atan2(b2 - b1, a2 - a1);
        c.beginPath(); c.moveTo(a1, b1); c.lineTo(a2, b2); c.stroke(); arrow(a2, b2, ang);
        tag(txt, (a1 + a2) / 2, (b1 + b2) / 2 - 4); continue;
      }
      const L = Math.hypot(xb - xa, yb - ya); if (L < 1e-6) continue;
      const nx = -(yb - ya) / L, ny = (xb - xa) / L;
      const p1 = T(xa + nx * off, ya + ny * off), p2 = T(xb + nx * off, yb + ny * off);
      if (off) { c.setLineDash([2, 3]); c.beginPath(); c.moveTo(...T(xa, ya)); c.lineTo(...p1); c.moveTo(...T(xb, yb)); c.lineTo(...p2); c.stroke(); c.setLineDash([]); }
      c.beginPath(); c.moveTo(...p1); c.lineTo(...p2); c.stroke();
      const ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]); arrow(p2[0], p2[1], ang); arrow(p1[0], p1[1], ang + Math.PI);
      let a = ang; if (a > Math.PI / 2 || a < -Math.PI / 2) a += Math.PI;
      tag(txt || nfmt(L), (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2 - 4, '#1d4f86', a);
    }
    // Koordinatenbemaßung ab W: X-Werte unten, Y-Werte links
    if (ord) {
      c.strokeStyle = 'rgba(29,79,134,.45)'; c.lineWidth = 0.7; c.font = '600 11px IBM Plex Mono, monospace';
      {
        const vals = [...new Set([0, ...ord.map(p => p[0])])].sort((a, b) => a - b);
        let last = -1e9;
        for (const v of vals) {
          const near = ord.filter(p => p[0] === v).map(p => p[1]);
          const from = near.length ? Math.min(...near) : 0;
          const [xa, ya] = T(v, from), yb = oy + 8;
          let xl = xa; if (xl - last < 13) xl = last + 13; last = xl;
          c.beginPath(); c.moveTo(xa, ya); c.lineTo(xa, yb); c.lineTo(xl, yb + 6); c.stroke();
          c.save(); c.translate(xl + 4, yb + 9); c.rotate(-Math.PI / 2); c.fillStyle = '#1d4f86'; c.textAlign = 'right'; c.fillText(nfmt(v), 0, 0); c.restore();
        }
      }
      // Y: von unten nach oben, Abstände im Bild nach oben prüfen
      {
        const vals = [...new Set([0, ...ord.map(p => p[1])])].sort((a, b) => a - b);
        let last = 1e9;
        for (const v of vals) {
          const near = ord.filter(p => p[1] === v).map(p => p[0]);
          const from = near.length ? Math.min(...near) : 0;
          const [xa, ya] = T(from, v), xb = ox - 8;
          let yl = ya; if (last - yl < 13) yl = last - 13; last = yl;
          c.beginPath(); c.moveTo(xa, ya); c.lineTo(xb, ya); c.lineTo(xb - 6, yl); c.stroke();
          c.fillStyle = '#1d4f86'; c.textAlign = 'right'; c.fillText(nfmt(v), xb - 9, yl + 4); c.textAlign = 'left';
        }
      }
    }
    // Beschriftungen der Formelemente
    c.font = '600 11.5px IBM Plex Sans, sans-serif';
    for (const [x, y, txt] of Z.labels || []) { const [a, b] = T(x, y); c.textAlign = 'left'; const tw = c.measureText(txt).width; c.fillStyle = 'rgba(255,255,255,.88)'; c.fillRect(a - 2, b - 12, tw + 4, 15); c.fillStyle = '#334155'; c.fillText(txt, a, b); }
    // benannte Punkte
    c.font = '600 11.5px IBM Plex Mono, monospace';
    for (const [nm, x, y] of Z.pts || []) {
      const [a, b] = T(x, y); c.fillStyle = '#c2410c'; c.beginPath(); c.arc(a, b, 3, 0, 7); c.fill();
      const tw = c.measureText(nm).width; c.fillStyle = 'rgba(255,255,255,.88)'; c.fillRect(a + 4, b - 15, tw + 4, 13);
      c.fillStyle = '#9a3412'; c.fillText(nm, a + 6, b - 5);
    }
    // Koordinatentabelle
    let tab = $('kDrawTab'); if (!tab) { tab = document.createElement('div'); tab.id = 'kDrawTab'; tab.className = 'kdtab'; cv.after(tab); }
    const fx = v => (Math.round(v * 1000) / 1000).toString().replace('.', ',');
    tab.innerHTML = Z.table && Z.table.length ? `<table class="lpar"><tr><th>Punkt</th><th>X</th><th>Y</th><th></th></tr>${Z.table.map(r => `<tr><td>${esc(r[0])}</td><td>${fx(r[1])}</td><td>${fx(r[2])}</td><td>${esc(r[3] || '')}</td></tr>`).join('')}</table>` : '';
    $('kNotes').innerHTML = (Z.notes || []).map(n => `<li>${esc(n)}</li>`).join('');
  }
  new ResizeObserver(() => { if (!$('kDrawBox').hidden) drawZeichnung(); }).observe($('kDrawBox'));

  /* ---------- Softkeys des Tutorials ---------- */
  function updKeys() {
    $('kkPrev').disabled = cur <= 0;
    $('kkNext').disabled = cur >= STEPS.length - 1 || (!free && !done[STEPS[cur].id] && STEPS[cur].type !== 'info');
    $('kkOpen').disabled = cur === firstOpen();
    $('kkClear').disabled = !STEPS[cur].task;
  }
  $('kkPrev').addEventListener('click', () => open(cur - 1));
  $('kkNext').addEventListener('click', () => {
    const s = STEPS[cur];
    if (s.type === 'info' && !done[s.id]) { done[s.id] = true; save(); }
    open(cur + 1);
  });
  $('kkOpen').addEventListener('click', () => open(firstOpen()));
  $('kkClear').addEventListener('click', () => {
    const s = STEPS[cur]; if (!s.task) return;
    $('kAns').value = ''; delete answers[s.id]; save(); renderPost(); $('kFb').hidden = true; showStart(); $('kAns').focus();
  });
  const rb = $('kResetBack');
  const resetDlg = v => { rb.hidden = !v; (v ? $('kResetNo') : $('kkReset')).focus(); };
  $('kkReset').addEventListener('click', () => resetDlg(true));
  $('kResetNo').addEventListener('click', () => resetDlg(false));
  rb.addEventListener('click', e => { if (e.target === rb) resetDlg(false); });
  rb.addEventListener('keydown', e => { if (e.key === 'Escape') resetDlg(false); });
  $('kResetYes').addEventListener('click', () => {
    for (const k of Object.keys(done)) delete done[k];
    for (const k of Object.keys(answers)) delete answers[k];
    save(); if (!PREVIEW) LERN.store.set(key('pal-kurs-letzter'), 0);
    rb.hidden = true; open(0);
  });

  function renderEmpty() {
    $('kList').innerHTML = ''; $('kCount').textContent = '0 / 0';
    $('kHead').textContent = META.titel || 'Tutorial'; $('kNum').textContent = '';
    $('kChap').textContent = ''; $('kTitle').textContent = 'Dieses Tutorial ist noch leer';
    $('kText').innerHTML = '<p>Lege im Tutorial-Editor ein Kapitel und einen Schritt an.</p>';
    $('kTask').hidden = true; $('kDrawBox').hidden = true; $('kRefs').innerHTML = ''; $('kFoot').innerHTML = ''; $('kFb').hidden = true;
  }
  function enter() {
    BEF.clearBack();
    if (typeof TUTLIB !== 'undefined' && !PREVIEW && TUTLIB.needChoice()) { TUTLIB.choose(); }
    if (!STEPS.length) { renderEmpty(); return; }
    if (!started) open(cur); preview.redraw(); updKeys();
  }
  /* anderes Tutorial verwenden (aus tutorials.js) */
  function setKurs(kurs) {
    build(kurs.kapitel, kurs.id, kurs);
    $('kSwitch').hidden = PREVIEW || !(typeof TUTLIB !== 'undefined' && TUTLIB.list.length > 1);
    $('kName').textContent = kurs.titel || 'Tutorial';
    if (!$('scr-tutorial').hidden) { if (STEPS.length) open(cur); else renderEmpty(); } else renderList();
  }
  /* Vorschau im Editor: alles frei, nichts speichern, Schritt i zeigen */
  function previewKurs(kurs, i) {
    PREVIEW = true; free = true; $('kFree').checked = true;
    const same = KID === '__vorschau';
    build(kurs.kapitel || [], '__vorschau', kurs);
    $('kName').textContent = kurs.titel || 'Tutorial';
    if (!STEPS.length) { renderEmpty(); return; }
    open(Math.max(0, Math.min(STEPS.length - 1, i || 0)));
    void same;
  }
  if (!$('scr-tutorial').hidden) enter();
  return {
    enter, open, setKurs, previewKurs,
    get id() { return KID; }, get title() { return META.titel || 'Tutorial'; },
    get progress() { return { n: STEPS.filter(s => done[s.id]).length, total: STEPS.length }; },
    /* Fortschritt eines (nicht aktiven) Tutorials für die Auswahl */
    progressOf(k) {
      const kk = n => (k.id === 'grundkurs' ? n : `${n}:${k.id}`), d = LERN.store.get(kk('pal-kurs-fortschritt'), {});
      const ids = []; (k.kapitel || []).forEach(c => (c.steps || []).forEach(s => ids.push(s.id)));
      return { n: ids.filter(id => d[id]).length, total: ids.length };
    },
    /* für „Weitermachen“ auf der Startseite: der zuletzt geöffnete Schritt */
    get resume() {
      if (!STEPS.length) return { n: 0, total: 0, done: false, started: false, ci: 0, nCh: KAP.length, chap: '', step: 0, steps: 0, title: '', type: '', list: [] };
      const n = STEPS.filter(s => done[s.id]).length, i = open_(cur) ? cur : firstOpen(), s = STEPS[i];
      const inCh = STEPS.filter(q => q.ci === s.ci);
      return { n, total: STEPS.length, done: n === STEPS.length, started: n > 0, ci: s.ci, nCh: KAP.length, chap: s.ch.t,
        step: inCh.indexOf(s) + 1, steps: inCh.length, title: s.t, type: TYPE[s.type],
        list: inCh.map(q => ({ t: q.t, type: q.type, done: !!done[q.id] })) };
    },
    get status() {
      const n = STEPS.filter(s => done[s.id]).length;
      return n === 0 ? `${KAP.length} Kapitel, ${STEPS.length} Schritte` : n === STEPS.length ? 'abgeschlossen ✓' : `${n} von ${STEPS.length} Schritten · weiter in Kapitel ${STEPS[firstOpen()].ci + 1}`;
    }
  };
})();
