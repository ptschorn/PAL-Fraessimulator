/* ===== Befehlsübersicht: Erklärung, Adressen und Beispiel je Befehl ===== */
const BEF = (() => {
  const $ = id => document.getElementById(id);
  const { esc } = LERN;
  let cur = LERN.store.get('pal-befehl-letzter', 0) || 0, started = false;
  const preview = LERN.makePreview($('bPrev'), code => SIMAPP.open(code, `Befehl ${LESSONS[cur].k} – Beispiel`, 'befehle'));

  const hay = l => [l.k, l.t, l.g, ...l.p.flat()].join(' ').toUpperCase();
  function renderList() {
    const q = $('bSearch').value.trim().toUpperCase();
    const items = LESSONS.map((l, i) => i).filter(i => !q || q.split(/\s+/).every(w => hay(LESSONS[i]).includes(w)));
    $('bList').innerHTML = items.length ? LERN.listHtml(items, cur, false) : '<div class="lempty">Kein Befehl gefunden.</div>';
    $('bCount').textContent = q ? `${items.length} von ${LESSONS.length}` : `${LESSONS.length}`;
  }
  $('bSearch').addEventListener('input', renderList);
  $('bSearch').addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('bList').querySelector('.ls'); if (b) open(+b.dataset.i); } });
  $('bList').addEventListener('click', e => { const b = e.target.closest('.ls'); if (b) open(+b.dataset.i); });

  function open(i) {
    started = true;
    cur = Math.max(0, Math.min(LESSONS.length - 1, i));
    LERN.store.set('pal-befehl-letzter', cur);
    const l = LESSONS[cur], prev = LESSONS[cur - 1], next = LESSONS[cur + 1];
    $('bHead').textContent = l.k;
    $('bNum').textContent = `${cur + 1} / ${LESSONS.length}`;
    $('bBody').innerHTML = `<div class="lgr">${esc(l.g)}</div><h2>${esc(l.t)}</h2>${l.d}
      <h3>Adressen</h3><table class="lpar">${l.p.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table>
      ${l.m ? `<div class="lmerk"><b>Merke:</b> ${esc(l.m)}</div>` : ''}
      <h3>${l.exs ? 'Beispiele' : 'Beispiel'}</h3>
      ${l.exs ? `<div class="extabs" role="tablist">${l.exs.map((e, k) => `<button class="pill" type="button" role="tab" data-exk="${k}" aria-pressed="${k === 0}">${esc(e.t)}</button>`).join('')}</div><p class="exnote" id="bExNote">${esc(l.exs[0].note || '')}</p>` : ''}
      <div class="lcode" id="bEx">${LERN.linesHtml(l.ex)}</div>
      <div class="lbtns">
        <button class="btn" type="button" data-a="play">Beispiel abspielen</button>
        <button class="btn" type="button" data-a="d3">Beispiel in 3D simulieren</button>
        <button class="btn" type="button" data-a="tut">Übung dazu in den Befehlsübungen →</button>
      </div>
      <div class="lfoot">${prev ? `<button class="btn" type="button" data-go-l="${cur - 1}">← ${esc(prev.k)}</button>` : '<span></span>'}${next ? `<button class="btn go" type="button" data-go-l="${cur + 1}">${esc(next.k)} →</button>` : '<span></span>'}</div>`;
    $('bScroll').scrollTop = 0;
    const B = $('bBody');
    exK = 0;
    B.querySelector('[data-a="play"]').addEventListener('click', showEx);
    B.querySelector('[data-a="d3"]').addEventListener('click', () => SIMAPP.open(exCode(), `Befehl ${l.k} – Beispiel`, 'befehle'));
    for (const b of B.querySelectorAll('[data-exk]')) b.addEventListener('click', () => {
      exK = +b.dataset.exk;
      for (const o of B.querySelectorAll('[data-exk]')) o.setAttribute('aria-pressed', String(o === b));
      $('bExNote').textContent = l.exs[exK].note || '';
      $('bEx').innerHTML = LERN.linesHtml(exCode());
      showEx();
    });
    B.querySelector('[data-a="tut"]').addEventListener('click', () => { SIMAPP.show('uebungen'); UEB.open(cur); });
    for (const b of B.querySelectorAll('[data-go-l]')) b.addEventListener('click', () => open(+b.dataset.goL));
    renderList();
    const act = $('bList').querySelector('[aria-current="true"]'); if (act) act.scrollIntoView({ block: 'nearest' });
    showEx();
  }
  let exK = 0;
  const exCode = () => { const l = LESSONS[cur]; return l.exs ? l.exs[exK].code : l.ex; };
  function showEx() {
    const l = LESSONS[cur], code = exCode();
    preview.set({ code, res: LERN.run(code), title: l.exs ? l.exs[exK].t : `Beispiel ${l.k}`, play: true, hlBox: $('bEx') });
  }
  /* Rücksprung, wenn aus Befehlsübungen oder Tutorial nachgeschlagen wurde */
  let back = null;
  function setBack(b) {
    back = b;
    $('bBack').hidden = !b;
    if (b) { $('bBackBtn').textContent = b.label; $('bBackTxt').textContent = b.note || ''; }
  }
  $('bBackBtn').addEventListener('click', () => { const b = back; setBack(null); if (b) b.go(); });
  function lookup(i, b) { setBack(b); open(i); }
  function enter() { if (!started) open(cur); preview.redraw(); }
  if (!$('scr-befehle').hidden) enter();
  return { enter, open, lookup, clearBack: () => setBack(null) };
})();
