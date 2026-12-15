/* ===== Befehlsübersicht: Erklärung, Adressen und Beispiel je Befehl ===== */
const BEF = (() => {
  const $ = id => document.getElementById(id);
  const { esc } = LERN;
  let cur = LERN.store.get('pal-befehl-letzter', -1), started = false;
  if (typeof cur !== 'number' || cur < -1 || cur >= LESSONS.length) cur = -1;
  /* Übersicht aller Befehle (Aufbau wie im Tabellenbuch), jede Zeile führt zur Erklärung */
  const OV = [
    ['Interpolationsarten', [['G0', 'Eilgang', 'g0'], ['G1', 'Gerade mit Vorschub', 'g1'], ['G1 D AS', 'Gerade über Länge und Winkel', 'g1das'], ['G2', 'Kreis im Uhrzeigersinn', 'g2'], ['G3', 'Kreis gegen den Uhrzeigersinn', 'g3'],
      ['G2 G3 R', 'Kreisbogen mit Radius', 'kreisr'], ['IA JA AO', 'Kreisbogen mit Öffnungswinkel', 'kreisvar'], ['G2 G3 Z', 'Schraubenlinie (Helix)', 'helix'], ['RN+ RN−', 'Rundung / Fase zum nächsten Element', 'rnp'],
      ['G4', 'Verweilzeit', 'g4'], ['G9', 'Genauhalt', 'g9'], ['G10 G11', 'Eilgang / Gerade mit Polarkoordinaten', 'g1011'], ['G12 G13', 'Kreis mit Polarkoordinaten', 'g1213'], ['G14', 'Werkzeugwechselpunkt anfahren', 'g14']]],
    ['An- und Abfahren, Werkzeugkorrekturen', [['G40', 'Fräserradiuskorrektur aus', 'g40'], ['G41 G42', 'Fräserradiuskorrektur links / rechts', 'g4142'], ['G45', 'tangential auf einer Geraden', 'g45'], ['G46', 'tangential im Viertelkreis', 'g46'], ['G47', 'tangential im Halbkreis', 'g47']]],
    ['Nullpunkte und Transformationen', [['G50', 'Verschiebungen und Drehungen aufheben', 'g50'], ['G51', 'einstellbaren Nullpunkt setzen', 'g51'], ['G53', 'alle Nullpunkte aufheben', 'g53'], ['G54 … G57', 'einstellbare Nullpunkte', 'g54'],
      ['G58', 'Nullpunkt polar verschieben / drehen', 'g58'], ['G59', 'Nullpunkt verschieben / drehen', 'g59'], ['G15 G16', 'Bearbeitungsebene schwenken', 'g1516'], ['G66', 'Spiegeln an X und/oder Y', 'g66']]],
    ['Maßangaben und Ebenen', [['G70 G71', 'Maße in Zoll / Millimeter', 'g7071'], ['G90 G91', 'Absolutmaß / Kettenmaß', 'g9091'], ['G17 G18 G19', 'Bearbeitungsebene XY / ZX / YZ', 'ebenen']]],
    ['Schnittgrößen', [['G94 G95', 'Vorschub in mm/min / mm/U', 'g9495'], ['G96 G97', 'Schnittgeschwindigkeit / Drehzahl', 'g9697'], ['G92', 'Drehzahlbegrenzung', 'g9697']]],
    ['Programmtechniken', [['%  N  M30', 'Aufbau eines Programms', 'aufbau'], ['G22', 'Unterprogrammaufruf', 'g22'], ['G23', 'Programmteilwiederholung', 'g23']]],
    ['Konturtaschenzyklus', [['G34', 'Eröffnung des Konturtaschenzyklus', 'g34'], ['G35', 'Schrupptechnologie', 'g34'], ['G36', 'Restschruppen', 'g34'], ['G37', 'Schlichttechnologie', 'g34'],
      ['G38', 'Konturbeschreibung Tasche / Insel', 'g38'], ['G80', 'Abschluss der Konturbeschreibung', 'g38'], ['G39', 'Aufruf des Konturtaschenzyklus', 'g39']]],
    ['Bearbeitungszyklen', [['G72', 'Rechtecktasche', 'g72'], ['G73', 'Kreistasche', 'g73'], ['G74', 'Nut', 'g74'], ['G75', 'Kreisbogennut', 'g75'], ['G81', 'Bohren', 'g81'], ['G82', 'Tiefbohren mit Spanbruch', 'g82'],
      ['G83', 'Tiefbohren mit Entspanen', 'g83'], ['G84', 'Gewindebohren', 'g84'], ['G85 G86', 'Reiben / Ausdrehen', 'g8586'], ['G87', 'Bohrfräsen', 'g87'], ['G88', 'Innengewindefräsen', 'g88'], ['G80', 'Zyklusdefinition löschen', 'g80']]],
    ['Zyklusaufrufe', [['G76', 'mehrfach auf einer Geraden', 'g76'], ['G77', 'mehrfach auf einem Lochkreis', 'g77'], ['G78', 'an einem Punkt (polar)', 'g78'], ['G79', 'an einem Punkt (kartesisch)', 'g79']]],
    ['M-Funktionen', [['M0 M1', 'programmierter / wahlweiser Halt', 'm01'], ['M3 M4 M5', 'Spindel rechts / links / aus', 'm345'], ['M6', 'Werkzeugwechsel', 'tm6'], ['M8 M9', 'Kühlmittel ein / aus', 'm89'],
      ['M13 M14 M15', 'Spindel und Kühlmittel zusammen', 'm89'], ['M17', 'Unterprogrammende', 'm1730'], ['M30', 'Programmende mit Rücksprung', 'm1730'], ['M60', 'konstanter Vorschub', 'm60']]],
    ['T-Adresse', [['T', 'Werkzeugnummer im Magazin', 'tm6'], ['TC', 'Korrekturspeicher-Nummer', 'tm6'], ['TR TL', 'Korrektur Radius / Länge', 'tm6']]]
  ];
  function openOverview() {
    started = true; cur = -1; LERN.store.set('pal-befehl-letzter', -1);
    $('bHead').textContent = 'Übersicht'; $('bNum').textContent = `${LESSONS.length} Befehle`;
    const idx = id => LESSONS.findIndex(l => l.id === id);
    $('bBody').innerHTML = `<h2>PAL-Befehle für das Fräsen</h2><p class="lkurz">Alle Befehle auf einen Blick. Ein Klick auf eine Zeile öffnet die Erklärung mit Grafik und Beispiel.</p>
      <div class="ovgrid">${OV.map(([h, rows]) => `<section class="ovcard"><h3>${esc(h)}</h3>${rows.map(([k, t, id]) => { const i = idx(id); return i < 0 ? `<div class="ovrow off" title="Ohne eigene Erklärung in der Befehlsübersicht"><span class="ovk">${esc(k)}</span><span>${esc(t)}</span></div>` : `<button class="ovrow" type="button" data-go-l="${i}"><span class="ovk">${esc(k)}</span><span>${esc(t)}</span></button>`; }).join('')}</section>`).join('')}</div>`;
    $('bScroll').scrollTop = 0;
    for (const b of $('bBody').querySelectorAll('[data-go-l]')) b.addEventListener('click', () => open(+b.dataset.goL));
    $('scr-befehle').classList.add('ov');
    renderList();
  }
  const preview = LERN.makePreview($('bPrev'), code => SIMAPP.open(code, `Befehl ${LESSONS[cur].k} – Beispiel`, 'befehle'));

  const hay = l => [l.k, l.t, l.g, ...l.p.flat()].join(' ').toUpperCase();
  function renderList() {
    const q = $('bSearch').value.trim().toUpperCase();
    const items = LESSONS.map((l, i) => i).filter(i => !q || q.split(/\s+/).every(w => hay(LESSONS[i]).includes(w)));
    $('bList').innerHTML = (q ? '' : `<button class="ls ovls" type="button" data-i="-1" aria-current="${cur === -1}"><span class="lk">☰</span><span class="lt">Übersicht aller Befehle</span><span class="ld"></span></button>`) + (items.length ? LERN.listHtml(items, cur, false) : '<div class="lempty">Kein Befehl gefunden.</div>');
    $('bCount').textContent = q ? `${items.length} von ${LESSONS.length}` : `${LESSONS.length}`;
  }
  $('bSearch').addEventListener('input', renderList);
  $('bSearch').addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('bList').querySelector('.ls'); if (b) open(+b.dataset.i); } });
  $('bList').addEventListener('click', e => { const b = e.target.closest('.ls'); if (b) open(+b.dataset.i); });
  $('bSearch').addEventListener('keydown', e => { if (e.key === 'Escape') { $('bSearch').value = ''; renderList(); } });

  function open(i) {
    if (i === -1) return openOverview();
    $('scr-befehle').classList.remove('ov');
    started = true;
    cur = Math.max(0, Math.min(LESSONS.length - 1, i));
    LERN.store.set('pal-befehl-letzter', cur);
    const l = LESSONS[cur], prev = LESSONS[cur - 1], next = LESSONS[cur + 1];
    const toOv = `<button class="btn" type="button" data-go-l="-1">☰ Übersicht</button>`;
    $('bHead').textContent = l.k;
    $('bNum').textContent = `${cur + 1} / ${LESSONS.length}`;
    const graf = typeof GRAF !== 'undefined' ? GRAF.get(l.id) : '';
    $('bBody').innerHTML = `<div class="lgr">${esc(l.g)}</div><h2>${esc(l.t)}</h2><p class="lkurz">${esc(l.s || '')}</p>
      <h3>Adressen</h3>${LERN.parHtml(l.p)}
      ${graf ? `<h3>Grafik</h3><div class="lgraf">${graf}</div>` : ''}
      ${l.m ? `<div class="lmerk"><b>Merke:</b> ${esc(l.m)}</div>` : ''}
      <h3>${l.exs ? 'Beispiele' : 'Beispiel'}</h3>
      ${l.exs ? `<div class="extabs" role="tablist">${l.exs.map((e, k) => `<button class="pill" type="button" role="tab" data-exk="${k}" aria-pressed="${k === 0}">${esc(e.t)}</button>`).join('')}</div><p class="exnote" id="bExNote">${esc(l.exs[0].note || '')}</p>` : ''}
      <div class="lcode" id="bEx">${LERN.linesHtml(l.ex)}</div>
      <div class="lfoot">${prev ? `<button class="btn" type="button" data-go-l="${cur - 1}">← ${esc(prev.k)}</button>` : toOv}${next ? `<button class="btn go" type="button" data-go-l="${cur + 1}">${esc(next.k)} →</button>` : '<span></span>'}</div>`;
    $('bScroll').scrollTop = 0;
    const B = $('bBody');
    exK = 0;
    for (const b of B.querySelectorAll('[data-exk]')) b.addEventListener('click', () => {
      exK = +b.dataset.exk;
      for (const o of B.querySelectorAll('[data-exk]')) o.setAttribute('aria-pressed', String(o === b));
      $('bExNote').textContent = l.exs[exK].note || '';
      $('bEx').innerHTML = LERN.linesHtml(exCode());
      showEx();
    });
    for (const b of B.querySelectorAll('[data-go-l]')) b.addEventListener('click', () => open(+b.dataset.goL));
    // Adresse in der Tabelle zeigen → passende Beschriftung in der Grafik hervorheben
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
