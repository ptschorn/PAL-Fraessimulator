/* ===== Befehlsübungen: zu jedem Befehl eine Übung, geprüft mit dem PAL-Interpreter ===== */
const UEB = (() => {
  const $ = id => document.getElementById(id);
  const { esc } = LERN;
  let cur = LERN.store.get('pal-tutorial-letzte', 0) || 0, started = false;
  const preview = LERN.makePreview($('uPrev'), code => SIMAPP.open(code, `Übung ${LESSONS[cur].k}`, 'uebungen'));

  function renderList() {
    $('uList').innerHTML = LERN.listHtml(LESSONS.map((l, i) => i), cur, true);
    const n = LESSONS.filter(l => LERN.done[l.id]).length;
    $('uCount').textContent = `${n} / ${LESSONS.length}`;
    $('uBar').style.width = (100 * n / LESSONS.length) + '%';
  }
  $('uList').addEventListener('click', e => { const b = e.target.closest('.ls'); if (b) open(+b.dataset.i); });

  const ctxOf = t => LCHECK.trimNl(t.ctx);
  const ctxLines = t => (ctxOf(t) ? ctxOf(t).split('\n').length : 0);
  function renderPost() {
    const t = LESSONS[cur].task, n = Math.max(1, $('uAns').value.split('\n').length);
    $('uCtxB').innerHTML = t.post ? LERN.linesHtml(LCHECK.trimNl(t.post), ctxLines(t) + n) : '';
  }
  function open(i) {
    started = true;
    cur = Math.max(0, Math.min(LESSONS.length - 1, i));
    LERN.store.set('pal-tutorial-letzte', cur);
    const l = LESSONS[cur], t = l.task, prev = LESSONS[cur - 1], next = LESSONS[cur + 1];
    $('uHead').textContent = `Übung ${cur + 1} · ${l.k}`;
    $('uNum').textContent = LERN.done[l.id] ? 'gelöst ✓' : `${cur + 1} / ${LESSONS.length}`;
    $('uGrp').textContent = l.g;
    $('uTitle').textContent = l.t;
    $('uQ').textContent = t.q;
    $('uCtxA').innerHTML = ctxOf(t) ? LERN.linesHtml(ctxOf(t)) : '';
    $('uAns').value = LERN.answers[l.id] || '';
    $('uAns').rows = Math.max(2, t.sol.split('\n').length + 1);
    renderPost();
    $('uFb').hidden = true;
    $('uFoot').innerHTML = `${prev ? `<button class="btn" type="button" data-go-l="${cur - 1}">← Übung ${cur}</button>` : '<span></span>'}${next ? `<button class="btn ${LERN.done[l.id] ? 'go' : ''}" type="button" data-go-l="${cur + 1}">Übung ${cur + 2}: ${esc(next.k)} →</button>` : '<span></span>'}`;
    for (const b of $('uFoot').querySelectorAll('[data-go-l]')) b.addEventListener('click', () => open(+b.dataset.goL));
    $('uScroll').scrollTop = 0;
    renderList();
    const act = $('uList').querySelector('[aria-current="true"]'); if (act) act.scrollIntoView({ block: 'nearest' });
    showGoal();
  }
  function showGoal() {
    const t = LESSONS[cur].task;
    preview.set({ ghost: LERN.run(LCHECK.assemble(t, t.sol)), title: 'Ziel der Übung (gestrichelt)', emptyText: 'Gib deine Sätze ein und prüfe sie – das Ziel ist gestrichelt eingezeichnet.' });
  }
  const fb = (cls, html) => { const f = $('uFb'); f.className = 'lfb ' + cls; f.innerHTML = html; f.hidden = false; };
  $('uAns').addEventListener('input', () => { LERN.answers[LESSONS[cur].id] = $('uAns').value; LERN.saveProgress(); renderPost(); });
  $('uAns').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); check(); } });
  function check() {
    const l = LESSONS[cur], t = l.task, ans = $('uAns').value.toUpperCase();
    const r = LCHECK.compare(t, ans, LERN.run, LERN.fmtP);
    if (r.ok) {
      const first = !LERN.done[l.id];
      LERN.done[l.id] = true; LERN.saveProgress(); renderList();
      $('uNum').textContent = 'gelöst ✓';
      const nb = $('uFoot').querySelector(`[data-go-l="${cur + 1}"]`); if (nb) nb.classList.add('go');
      fb('ok', `<b>Richtig!</b> ${first ? 'Die Übung ist als gelöst markiert.' : ''} Die Vorschau zeigt dein Programm.`);
    } else {
      fb('err', `<b>Noch nicht richtig.</b><ul>${r.errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul>`);
    }
    if (r.res) preview.set({ code: LCHECK.assemble(t, ans), res: r.res, ghost: r.solRes, title: 'Dein Programm (Ziel gestrichelt)', play: true });
  }
  $('uCheck').addEventListener('click', check);
  $('uHint').addEventListener('click', () => fb('info', `<b>Tipp:</b> ${esc(LESSONS[cur].task.hint || 'Schlag den Befehl in der Befehlsübersicht nach.')}`));
  $('uSol').addEventListener('click', () => {
    const t = LESSONS[cur].task, code = LCHECK.assemble(t, t.sol);
    fb('info', `<b>Lösung:</b><br><code>${t.sol.split('\n').map(esc).join('<br>')}</code><br>Tippe sie selbst ein und prüfe sie – dann zählt die Übung als gelöst.`);
    preview.set({ code, res: LERN.run(code), title: 'Lösung', play: true });
  });
  $('u3d').addEventListener('click', () => {
    const l = LESSONS[cur];
    SIMAPP.open(LCHECK.assemble(l.task, $('uAns').value.toUpperCase()), `Übung ${l.k}`, 'uebungen');
  });
  $('uRef').addEventListener('click', () => {
    const i = cur, l = LESSONS[i];
    SIMAPP.show('befehle');
    BEF.lookup(i, { label: `← Zurück zu Befehlsübung ${i + 1} · ${l.k}`, note: 'Deine Eingabe bleibt erhalten.', go: () => { SIMAPP.show('uebungen'); if (cur !== i) open(i); $('uAns').focus(); } });
  });

  function enter() { BEF.clearBack(); if (!started) open(cur); preview.redraw(); }
  if (!$('scr-uebungen').hidden) enter();
  return { enter, open, get solved() { return LESSONS.filter(l => LERN.done[l.id]).length; } };
})();
