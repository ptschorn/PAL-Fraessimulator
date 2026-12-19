/* ===== Befehlsübungen: automatisch erzeugte Aufgaben, geprüft mit dem PAL-Interpreter =====
   Vier Bereiche (G1, G2/G3, G41/G42, Zyklen) in drei Stufen. Jede Aufgabe hat eine Nummer –
   dieselbe Nummer ergibt überall dieselbe Aufgabe (z. B. für die ganze Klasse). */
const UEB = (() => {
  const $ = id => document.getElementById(id);
  const { esc } = LERN;
  const KEY = 'pal-gen-uebungen';
  const S = Object.assign({ cat: 'g1', level: 1, seed: 0, ans: '', seen: false, solved: {}, done: {} }, LERN.store.get(KEY, {}));
  let task = null, started = false;
  const save = () => LERN.store.set(KEY, S);
  const preview = LERN.makePreview($('uPrev'), code => SIMAPP.open(code, `Übung ${task.code}`, 'uebungen'));
  const catOf = id => GEN.CATS.find(c => c.id === id);
  const lvName = l => GEN.LEVELS[l - 1].t;
  const solvedIn = (c, l) => S.solved[`${c}-${l}`] || 0;
  const total = () => Object.values(S.solved).reduce((a, b) => a + b, 0);

  /* ---------- Navigation ---------- */
  function renderList() {
    let h = '';
    for (const c of GEN.CATS) {
      h += `<div class="lgrp">${esc(c.k)} · ${esc(c.t)}</div>`;
      for (const l of GEN.LEVELS) {
        const n = solvedIn(c.id, l.id), cur = c.id === S.cat && l.id === S.level;
        h += `<button class="ls gls" type="button" data-c="${c.id}" data-l="${l.id}" aria-current="${cur}" title="${esc(c.d)}"><span class="lk"><i class="lvl lvl${l.id}"></i>${l.t}</span><span class="lt">${n ? `${n} gelöst` : ''}</span><span class="ld">${n ? '✓' : ''}</span></button>`;
      }
    }
    $('uList').innerHTML = h;
    $('uCount').textContent = total() ? `${total()} gelöst` : '';
  }
  $('uList').addEventListener('click', e => {
    const b = e.target.closest('.ls'); if (!b) return;
    const c = b.dataset.c, l = +b.dataset.l;
    if (c === S.cat && l === S.level && task) return;
    S.cat = c; S.level = l; S.seed = GEN.newSeed(); S.ans = ''; S.seen = false; save(); open();
  });

  /* ---------- Aufgabe anzeigen ---------- */
  const ctxOf = t => LCHECK.trimNl(t.ctx);
  const ctxLines = t => (ctxOf(t) ? ctxOf(t).split('\n').length : 0);
  function renderPost() {
    const n = Math.max(1, $('uAns').value.split('\n').length);
    $('uCtxB').innerHTML = task.post ? LERN.linesHtml(LCHECK.trimNl(task.post), ctxLines(task) + n) : '';
  }
  function open() {
    started = true;
    if (!S.seed) S.seed = GEN.newSeed();
    try { task = GEN.make(S.cat, S.level, S.seed); } catch (e) { S.seed = GEN.newSeed(); task = GEN.make(S.cat, S.level, S.seed); }
    const c = catOf(S.cat);
    $('uHead').textContent = `Befehlsübung · ${c.k} · ${lvName(S.level)}`;
    $('uNum').textContent = S.done[task.code] ? `Nr. ${task.code} · gelöst ✓` : `Nr. ${task.code}`;
    $('uGrp').textContent = `${c.k} – ${c.t} · ${lvName(S.level)}`;
    $('uTitle').textContent = task.title;
    $('uQ').textContent = task.q;
    $('uNotes').innerHTML = task.notes.map(t => `<li>${esc(t)}</li>`).join('');
    const tab = ZEICH.table(task);
    $('uDraw').innerHTML = `<div class="gwrap${tab ? ' wtab' : ''}">${ZEICH.svg(task)}${tab}</div>`;
    $('uProgH').textContent = task.check === 'cut' ? 'Programm – schreibe die Bearbeitung' : 'Programm – ergänze die markierte Stelle';
    $('uCtxA').innerHTML = ctxOf(task) ? LERN.linesHtml(ctxOf(task)) : '';
    $('uAns').value = S.ans || '';
    $('uAns').rows = Math.max(3, task.sol.split('\n').length + 1);
    renderPost();
    $('uFb').hidden = true;
    $('uCode').value = '';
    $('uScroll').scrollTop = 0;
    renderList();
    const act = $('uList').querySelector('[aria-current="true"]'); if (act) act.scrollIntoView({ block: 'nearest' });
    showGoal();
  }
  function showGoal() {
    preview.set({ ghost: LERN.run(LCHECK.assemble(task, task.sol)), title: 'Ziel der Aufgabe (gestrichelt)', emptyText: 'Gib deine Sätze ein und prüfe sie – das Ziel ist gestrichelt eingezeichnet.' });
  }
  const fb = (cls, html) => { const f = $('uFb'); f.className = 'lfb ' + cls; f.innerHTML = html; f.hidden = false; };
  $('uAns').addEventListener('input', () => { S.ans = $('uAns').value; save(); renderPost(); });
  $('uAns').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); check(); } });

  /* ---------- Prüfen ---------- */
  function check() {
    const ans = $('uAns').value.toUpperCase();
    const r = GEN.check(task, ans, LERN.run, LERN.cutOpt, LERN.fmtP);
    if (r.ok) {
      let msg;
      if (S.seen) msg = 'Die Lösung war angezeigt – deshalb zählt diese Aufgabe nicht. Probier eine neue Aufgabe!';
      else if (S.done[task.code]) msg = 'Diese Aufgabe hattest du schon gelöst.';
      else { S.done[task.code] = true; const k = `${S.cat}-${S.level}`; S.solved[k] = (S.solved[k] || 0) + 1; save(); msg = 'Die Aufgabe ist als gelöst gezählt.'; }
      renderList();
      $('uNum').textContent = `Nr. ${task.code}${S.done[task.code] ? ' · gelöst ✓' : ''}`;
      fb('ok', `<b>Richtig!</b> ${msg} <button class="btn go fbnext" type="button">Neue Aufgabe →</button>`);
      $('uFb').querySelector('.fbnext').addEventListener('click', newTask);
    } else {
      fb('err', `<b>Noch nicht richtig.</b><ul>${r.errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul>`);
    }
    if (r.res) preview.set({ code: LCHECK.assemble(task, ans), res: r.res, ghost: r.solRes || LERN.run(LCHECK.assemble(task, task.sol)), title: 'Dein Programm (Ziel gestrichelt)', play: true });
  }
  function newTask() { S.seed = GEN.newSeed(); S.ans = ''; S.seen = false; save(); open(); $('uScroll').scrollTop = 0; window.scrollTo(0, 0); }   // oben auf der Seite bleiben (Aufgabe lesen), nicht ins Eingabefeld springen
  $('uCheck').addEventListener('click', e => (e.shiftKey ? showSol() : check()));
  $('uNew').addEventListener('click', newTask);
  $('uHint').addEventListener('click', () => fb('info', `<b>Tipp:</b> ${esc(task.hint)}`));
  function showSol() {
    const code = LCHECK.assemble(task, task.sol);
    S.seen = true; save();
    fb('info', `<b>Eine mögliche Lösung:</b><br><code>${task.sol.split('\n').map(esc).join('<br>')}</code><br>Andere Lösungswege sind auch richtig. Diese Aufgabe zählt jetzt nicht mehr – übe mit einer neuen Aufgabe weiter.`);
    preview.set({ code, res: LERN.run(code), title: 'Lösung', play: true });
  }
  $('uRef').addEventListener('click', () => {
    const ref = task.ref, i = LESSONS.findIndex(l => l.k === ref || l.k.split(' ').includes(ref));
    if (i < 0) return;
    SIMAPP.show('befehle');
    BEF.lookup(i, { label: `← Zurück zur Befehlsübung ${task.code}`, note: 'Deine Eingabe bleibt erhalten.', go: () => { SIMAPP.show('uebungen'); $('uAns').focus(); } });
  });
  function loadCode() {
    const p = GEN.parseCode($('uCode').value);
    if (!p) { fb('err', '<b>Unbekannte Aufgabennummer.</b> Sie sieht so aus: G1-2-4821, G2G3-1-1234, G41G42-3-5555 oder ZYKLEN-2-1000.'); return; }
    Object.assign(S, p, { ans: '', seen: false }); save(); open();
  }
  $('uLoad').addEventListener('click', loadCode);
  $('uCode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); loadCode(); } });

  function enter() { BEF.clearBack(); if (!started) open(); preview.redraw(); }
  if (!$('scr-uebungen').hidden) enter();
  return { enter, open, get solved() { return total(); }, get area() { return `${catOf(S.cat).k} · ${lvName(S.level)}`; }, get used() { return !!S.seed; } };
})();
