/* ===== Tutorial: geführter Kurs – Erklärungen, Aufgaben, Projekte nach Zeichnung ===== */
const TUT = (() => {
  const $ = id => document.getElementById(id);
  const { esc } = LERN;
  const STEPS = [];
  KURS.forEach((ch, ci) => ch.steps.forEach(s => STEPS.push({ ...s, ch, ci })));
  const TYPE = { info: 'Info', aufgabe: 'Aufgabe', projekt: 'Projekt' };
  const done = LERN.store.get('pal-kurs-fortschritt', {});
  const answers = LERN.store.get('pal-kurs-eingaben', {});
  let free = !!LERN.store.get('pal-kurs-frei', false);
  const save = () => { LERN.store.set('pal-kurs-fortschritt', done); LERN.store.set('pal-kurs-eingaben', answers); };
  const lessonIdx = id => LESSONS.findIndex(l => l.id === id);
  const firstOpen = () => { const i = STEPS.findIndex(s => !done[s.id]); return i < 0 ? STEPS.length - 1 : i; };
  const open_ = i => free || i <= firstOpen();
  let cur = LERN.store.get('pal-kurs-letzter', 0) || 0, started = false;
  const preview = LERN.makePreview($('kPrev'), code => SIMAPP.open(code, `Tutorial – ${STEPS[cur].t}`, 'tutorial'));
  $('kFree').checked = free;
  $('kFree').addEventListener('change', () => { free = $('kFree').checked; LERN.store.set('pal-kurs-frei', free); renderList(); if (started) updKeys(); });

  /* ---------- Liste ---------- */
  function renderList() {
    let h = '';
    KURS.forEach((ch, ci) => {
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
    $('kBar').style.width = (100 * n / STEPS.length) + '%';
  }
  $('kList').addEventListener('click', e => { const b = e.target.closest('.ls'); if (b && !b.disabled) open(+b.dataset.i); });

  /* ---------- Befehlserklärungen aus der Befehlsübersicht ---------- */
  function sketchOf(l) {
    if (typeof CMDHELP === 'undefined') return '';
    const h = CMDHELP.H[l.k.split(/\s+/)[0]];
    return h && h.sk && CMDHELP.SK[h.sk] ? `<div class="kcmd-sk">${CMDHELP.SK[h.sk]}</div>` : '';
  }
  function cmdsHtml(s) {
    const ls = (s.cmds || []).map(lessonIdx).filter(j => j >= 0);
    if (!ls.length) return '';
    return `<h3 class="kcmds-h">${ls.length > 1 ? 'Die Befehle im Einzelnen' : 'Der Befehl im Einzelnen'}</h3>` + ls.map(j => {
      const l = LESSONS[j];
      return `<section class="kcmd"><div class="kcmd-h"><span class="lk">${esc(l.k)}</span><b>${esc(l.t.includes(' – ') ? l.t.split(' – ').slice(1).join(' – ') : l.t)}</b>
        ${l.exs ? '' : `<button class="btn" type="button" data-ex="${j}">Beispiel abspielen</button>`}</div>
        <div class="kcmd-b">${sketchOf(l)}${l.d}
          ${LERN.parHtml(l.p)}
          ${l.m ? `<div class="lmerk"><b>Merke:</b> ${esc(l.m)}</div>` : ''}
          ${l.exs ? `<div class="kexs"><span>Beispiele abspielen:</span>${l.exs.map((e, k) => `<button class="btn" type="button" data-ex="${j}" data-exk="${k}" title="${esc(e.note || '')}">${esc(e.t)}</button>`).join('')}</div>` : ''}</div></section>`;
    }).join('');
  }
  $('kText').addEventListener('click', e => {
    const b = e.target.closest('[data-ex]'); if (!b) return;
    const l = LESSONS[+b.dataset.ex], ex = l.exs ? l.exs[+b.dataset.exk || 0] : null, code = ex ? ex.code : l.ex;
    preview.set({ code, res: LERN.run(code), title: ex ? ex.t : `Beispiel ${l.k}`, play: true });
  });

  /* ---------- Schritt öffnen ---------- */
  const ctxOf = t => LCHECK.trimNl(t.ctx);
  const ctxLines = t => (ctxOf(t) ? ctxOf(t).split('\n').length : 0);
  function renderPost() {
    const t = STEPS[cur].task; if (!t) return;
    const n = Math.max(1, $('kAns').value.split('\n').length);
    $('kCtxB').innerHTML = t.post ? LERN.linesHtml(LCHECK.trimNl(t.post), ctxLines(t) + n) : '';
  }
  function open(i) {
    started = true;
    cur = Math.max(0, Math.min(STEPS.length - 1, i));
    if (!open_(cur)) cur = firstOpen();
    LERN.store.set('pal-kurs-letzter', cur);
    const s = STEPS[cur], t = s.task;
    $('kHead').textContent = `${s.ci + 1}. ${s.ch.t}`;
    $('kNum').textContent = done[s.id] ? (s.type === 'info' ? 'gelesen ✓' : 'gelöst ✓') : `Schritt ${cur + 1} von ${STEPS.length}`;
    $('kChap').innerHTML = `${TYPE[s.type]} · Kapitel ${s.ci + 1}`;
    $('kTitle').textContent = s.t;
    $('kText').innerHTML = (s.d || '') + cmdsHtml(s);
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
    if (s.demo) preview.set({ code: s.demo, res: LERN.run(s.demo), title: 'Vorführung', play: true });
    else if (s.type === 'projekt') preview.set({ ghost: solRun(s), ghostCut: true, title: 'Ziel: fertiges Werkstück', emptyText: 'Orange: so soll das Werkstück nach deinem Programm aussehen.' });
    else if (s.task) preview.set({ ghost: solRun(s), title: 'Ziel (gestrichelt)', emptyText: 'Gib deine Sätze ein und prüfe sie – das Ziel ist gestrichelt eingezeichnet.' });
    else preview.set({ title: 'Vorschau' });
  }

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
  $('kCheck').addEventListener('click', check);
  $('kHint').addEventListener('click', () => fb('info', `<b>Tipp:</b> ${esc(STEPS[cur].task.hint || 'Schlag die Befehle unten nach.')}`));
  $('kSol').addEventListener('click', () => {
    const t = STEPS[cur].task, code = LCHECK.assemble(t, t.sol);
    fb('info', `<b>Lösungsvorschlag:</b><br><code>${t.sol.split('\n').map(esc).join('<br>')}</code><br>${t.mode === 'cut' ? 'Andere Wege sind erlaubt – entscheidend ist das fertige Werkstück. ' : ''}Tippe die Lösung selbst ein und prüfe sie – dann zählt der Schritt als gelöst.`);
    preview.set({ code, res: LERN.run(code), ghost: t.mode === 'cut' ? LERN.run(code) : null, ghostCut: t.mode === 'cut', title: 'Lösungsvorschlag', play: true });
  });
  $('k3d').addEventListener('click', () => {
    const s = STEPS[cur];
    SIMAPP.open(LCHECK.assemble(s.task, $('kAns').value.toUpperCase()), `Tutorial – ${s.t}`, 'tutorial');
  });

  /* ---------- Zeichnung (Draufsicht des fertigen Werkstücks mit Maßen) ---------- */
  const mapCache = {};
  function drawZeichnung() {
    const s = STEPS[cur], Z = s.zeichnung; if (!Z) return;
    const cv = $('kDraw'), box = $('kDrawBox');
    const W = Math.min(box.clientWidth, 640), H = Math.round(W * 0.72), dpr = window.devicePixelRatio || 1;
    cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = W * dpr; cv.height = H * dpr;
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const ST = LERN.ST, m = 46, sc = Math.min((W - 2 * m) / ST.L, (H - 2 * m) / ST.B);
    const ox = (W - sc * ST.L) / 2, oy = (H + sc * ST.B) / 2;
    const T = (x, y) => [ox + x * sc, oy - y * sc];
    const dm = mapCache[s.id] || (mapCache[s.id] = LCHECK.depthMap(solRun(s), LERN.cutOpt));
    // Rohteil und bearbeitete Flächen (dunkler = tiefer)
    c.fillStyle = '#e9ecef'; const [px, py] = T(0, ST.B); c.fillRect(px, py, ST.L * sc, ST.B * sc);
    const cs = dm.cell * sc;
    for (let j = 0; j < dm.ny; j++) for (let i = 0; i < dm.nx; i++) {
      const z = dm.z[j * dm.nx + i]; if (z > -0.01) continue;
      const f = Math.min(1, -z / ST.H), g = Math.round(200 - 110 * f);
      c.fillStyle = `rgb(${g - 8},${g},${g + 8})`;
      const [x, y] = T(i * dm.cell, (j + 1) * dm.cell); c.fillRect(x, y, cs + 0.6, cs + 0.6);
    }
    c.strokeStyle = '#1c232b'; c.lineWidth = 1.5; c.strokeRect(px, py, ST.L * sc, ST.B * sc);
    // Nullpunkt
    const [wx, wy] = T(0, 0);
    c.fillStyle = '#058b8c'; c.beginPath(); c.arc(wx, wy, 5, 0, 7); c.fill();
    c.font = '600 12px IBM Plex Sans, sans-serif'; c.fillStyle = '#1c232b'; c.fillText('W', wx - 16, wy + 16);
    // Maße
    c.strokeStyle = '#1d4f86'; c.fillStyle = '#1d4f86'; c.lineWidth = 1; c.font = '600 12px IBM Plex Mono, monospace';
    const arrow = (x, y, ang) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x - 8 * Math.cos(ang - 0.35), y - 8 * Math.sin(ang - 0.35)); c.lineTo(x - 8 * Math.cos(ang + 0.35), y - 8 * Math.sin(ang + 0.35)); c.closePath(); c.fill(); };
    const nfmt = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
    for (const d of Z.dims) {
      const [x1, y1, x2, y2, off = 0, txt] = d;
      if (txt && txt[0] === 'R') {            // Radius: Pfeil vom Mittelpunkt zum Kreis
        const [a1, b1] = T(x1, y1), [a2, b2] = T(x2, y2), ang = Math.atan2(b2 - b1, a2 - a1);
        c.beginPath(); c.moveTo(a1, b1); c.lineTo(a2, b2); c.stroke(); arrow(a2, b2, ang);
        c.fillText(txt, (a1 + a2) / 2 + 3, (b1 + b2) / 2 - 5); continue;
      }
      const L = Math.hypot(x2 - x1, y2 - y1); if (L < 1e-6) continue;
      const nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
      const p1 = T(x1 + nx * off, y1 + ny * off), p2 = T(x2 + nx * off, y2 + ny * off);
      if (off) { c.setLineDash([2, 3]); c.beginPath(); c.moveTo(...T(x1, y1)); c.lineTo(...p1); c.moveTo(...T(x2, y2)); c.lineTo(...p2); c.stroke(); c.setLineDash([]); }
      c.beginPath(); c.moveTo(...p1); c.lineTo(...p2); c.stroke();
      const ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]); arrow(p2[0], p2[1], ang); arrow(p1[0], p1[1], ang + Math.PI);
      const label = txt || nfmt(L), mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2;
      c.save(); c.translate(mx, my); let a = ang; if (a > Math.PI / 2 || a < -Math.PI / 2) a += Math.PI; c.rotate(a);
      const tw = c.measureText(label).width; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(-tw / 2 - 3, -16, tw + 6, 14);
      c.fillStyle = '#1d4f86'; c.fillText(label, -tw / 2, -5); c.restore();
    }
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
    save(); LERN.store.set('pal-kurs-letzter', 0);
    rb.hidden = true; open(0);
  });

  function enter() { BEF.clearBack(); if (!started) open(cur); preview.redraw(); updKeys(); }
  if (!$('scr-tutorial').hidden) enter();
  return {
    enter, open,
    get progress() { return { n: STEPS.filter(s => done[s.id]).length, total: STEPS.length }; },
    /* für „Weitermachen“ auf der Startseite: der zuletzt geöffnete Schritt */
    get resume() {
      const n = STEPS.filter(s => done[s.id]).length, i = open_(cur) ? cur : firstOpen(), s = STEPS[i];
      const inCh = STEPS.filter(q => q.ci === s.ci);
      return { n, total: STEPS.length, done: n === STEPS.length, started: n > 0, ci: s.ci, nCh: KURS.length, chap: s.ch.t,
        step: inCh.indexOf(s) + 1, steps: inCh.length, title: s.t, type: TYPE[s.type],
        list: inCh.map(q => ({ t: q.t, type: q.type, done: !!done[q.id] })) };
    },
    get status() {
      const n = STEPS.filter(s => done[s.id]).length;
      return n === 0 ? `${KURS.length} Kapitel, ${STEPS.length} Schritte` : n === STEPS.length ? 'abgeschlossen ✓' : `${n} von ${STEPS.length} Schritten · weiter in Kapitel ${STEPS[firstOpen()].ci + 1}`;
    }
  };
})();
