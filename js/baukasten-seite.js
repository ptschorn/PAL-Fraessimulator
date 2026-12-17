/* ===== Seite „Aufgaben-Baukasten“ =====
   Links Bestandteile wählen, in der Mitte die erzeugte Aufgabe mit Nummer, rechts die Vorschau (echter Simulator).
   Die Nummer wird im Tutorial-Editor bei einem Projekt eingetragen („Aufgabe aus Nummer“). */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const KEY = 'pal-baukasten-auswahl';
  let o = { ...BAUKASTEN.DEF }, task = null, err = '', showSol = false;
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object' && Array.isArray(s.c72)) o = { ...o, ...s }; } catch (e) { /* ohne Speicher */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* ohne Speicher */ } };

  /* ---------- Auswahl ---------- */
  const radio = (k, list) => `<div class="bk-opts">${list.map(([v, t]) => `<label class="bk-opt"><input type="radio" name="${k}" value="${esc(v)}" ${String(o[k]) === String(v) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>`;
  const chk = (k, t, dis) => `<label class="bk-opt${dis ? ' off' : ''}"><input type="checkbox" data-k="${k}" ${o[k] ? 'checked' : ''} ${dis ? 'disabled' : ''}> ${esc(t)}</label>`;
  const calls = (k, on) => `<div class="bk-subopt bk-calls${on ? '' : ' off'}"><span>Aufrufe:</span>${BAUKASTEN.AUFRUFE.map(([c, t]) => `<label class="bk-opt${on ? '' : ' off'}"><input type="checkbox" data-list="${k}" data-call="${c}" ${(o[k] || []).includes(c) ? 'checked' : ''} ${on ? '' : 'disabled'}> ${esc(t)}</label>`).join('')}</div>`;
  function renderOpts() {
    $('bkOpts').innerHTML = `
      <h3 class="ef-sec">Kontur</h3>${radio('kontur', BAUKASTEN.KONTUR)}
      <div class="bk-subopt">${chk('boegen', 'mit Kreisbögen (G2/G3) und Fasen', !o.kontur)}${chk('aussp', 'mit Aussparungen an den Kanten', !o.kontur)}</div>
      <h3 class="ef-sec">Taschen</h3>
      <div class="bk-opts">${chk('g72', 'G72 Rechtecktasche')}</div>${o.g72 ? calls('c72', true) : ''}
      <div class="bk-opts">${chk('g73', 'G73 Kreistasche')}</div>${o.g73 ? calls('c73', true) : ''}
      <h3 class="ef-sec">Bohrungen</h3>${radio('bohren', BAUKASTEN.BOHREN)}
      ${o.bohren ? calls('cb', true) : ''}
      <div class="bk-subopt">${chk('zentr', 'vorher zentrieren (NC-Anbohrer)', !o.bohren)}</div>
      <div class="ef-h">Jeder gewählte Aufruf kommt beim jeweiligen Element vor.</div>
      <h3 class="ef-sec">Punkte in der Zeichnung</h3>${radio('bem', BAUKASTEN.BEM)}
      <h3 class="ef-sec">Stufe</h3>${radio('stufe', BAUKASTEN.STUFEN)}
      <h3 class="ef-sec">Programmanfang</h3><div class="bk-opts">${chk('kopf', 'Programmkopf (%1, G17 G54 G90 G94) vorgeben')}</div>`;
  }
  $('bkOpts').addEventListener('change', e => {
    const el = e.target;
    if (el.type === 'radio') o[el.name] = el.name === 'stufe' ? +el.value : el.value;
    else if (el.dataset.call) { const k = el.dataset.list; o[k] = BAUKASTEN.CALLS.filter(c => (c === el.dataset.call ? el.checked : (o[k] || []).includes(c))); }
    else if (el.dataset.k) o[el.dataset.k] = el.checked;
    if (!o.kontur) { o.boegen = false; o.aussp = false; }
    if (!o.bohren) o.zentr = false;
    for (const k of ['c72', 'c73', 'cb']) if (!(o[k] || []).length) o[k] = ['G79'];
    save(); renderOpts(); generate();
  });

  /* ---------- Aufgabe ---------- */
  function generate(seed) {
    err = ''; task = null;
    const v = BAUKASTEN.valid(o);
    if (v.length) err = v.join(' ');
    else try { task = BAUKASTEN.roll(o, seed); } catch (e) { err = e.message; }
    render();
  }
  function load(code) {
    try { task = BAUKASTEN.make(code); o = { ...task.o }; err = ''; save(); renderOpts(); render(); return true; }
    catch (e) { return e.message; }
  }
  function render() {
    $('bkCode').textContent = task ? task.code : '–';
    $('bkInfoTxt').textContent = task ? task.code : '';
    if (!task) { $('bkTask').innerHTML = `<div class="ef-box">${esc(err || 'Wähle links die Bestandteile.')}</div>`; preview(); return; }
    const t = task;
    $('bkTask').innerHTML = `
      <div class="bk-num"><span>Aufgabennummer</span><b>${esc(t.code)}</b><button type="button" class="btn" data-copy>Kopieren</button></div>
      <div class="ef-h">Im Tutorial-Editor bei einem Projekt unter „Aufgabe aus Nummer“ eintragen. Dieselbe Nummer ergibt immer dieselbe Aufgabe.</div>
      <h3 class="ef-sec">${esc(t.title)}</h3>
      <p class="bk-q">${esc(t.q)}</p>
      <ul class="bk-notes">${t.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      ${t.ctx ? `<div class="ef-l">Vorgegeben</div><pre class="bk-code-pre">${esc(t.ctx)}</pre>` : ''}
      <div class="ef-l">Musterlösung <button type="button" class="linkbtn" data-sol>${showSol ? 'ausblenden' : 'anzeigen'}</button></div>
      ${showSol ? `<pre class="bk-code-pre">${esc(t.sol)}</pre><div class="ef-h">Andere Wege sind erlaubt – geprüft wird das fertige Werkstück.</div>` : ''}`;
    $('bkSol').setAttribute('aria-pressed', String(showSol));
    preview();
  }
  $('bkTask').addEventListener('click', e => {
    if (e.target.closest('[data-copy]')) copy();
    if (e.target.closest('[data-sol]')) { showSol = !showSol; render(); }
  });

  /* ---------- Vorschau: die Aufgabe als Projekt-Schritt im echten Simulator ---------- */
  function preview() {
    const st = task ? { id: 'b1', ...BAUKASTEN.toStep(task) } : { id: 'b0', type: 'info', t: 'Aufgaben-Baukasten', blocks: [{ type: 'text', html: `<p>${esc(err || 'Wähle links die Bestandteile der Aufgabe.')}</p>` }] };
    const kurs = { format: 'pal-tutorial', version: 1, id: 'baukasten', titel: 'Aufgaben-Baukasten', kapitel: [{ id: 'k', t: 'Aufgaben-Baukasten', steps: [st] }] };
    try { $('edFrame').contentWindow.postMessage({ type: 'pal-tutorial-vorschau', kurs, i: 0 }, '*'); } catch (e) { /* noch nicht bereit */ }
  }
  window.addEventListener('message', e => { if (e.data && e.data.type === 'pal-vorschau-bereit') preview(); });

  /* ---------- Leiste ---------- */
  async function copy() {
    if (!task) return;
    try { await navigator.clipboard.writeText(task.code); flash('Nummer kopiert'); }
    catch (e) { const r = document.createRange(); r.selectNodeContents($('bkCode')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); flash('Nummer markiert – mit Strg+C kopieren'); }
  }
  function flash(t) { const b = $('bkCopy'), old = b.textContent; b.textContent = t; setTimeout(() => { b.textContent = old; }, 1600); }
  $('bkRoll').addEventListener('click', () => generate());
  $('bkCopy').addEventListener('click', copy);
  $('bkSol').addEventListener('click', () => { showSol = !showSol; render(); });
  function dlg(title, body, buttons) {
    return new Promise(res => {
      $('edDlgT').textContent = title; $('edDlgB').innerHTML = body;
      $('edDlgF').innerHTML = buttons.map((b, i) => `<button class="btn ${b.cls || ''}" type="button" data-i="${i}">${b.t}</button>`).join('');
      const back = $('edDlgBack'); back.hidden = false;
      const done = v => { back.hidden = true; $('edDlgF').onclick = null; $('edDlgX').onclick = null; res(v); };
      $('edDlgF').onclick = e => { const b = e.target.closest('[data-i]'); if (b) done(buttons[+b.dataset.i].v); };
      $('edDlgX').onclick = () => done(null);
    });
  }
  $('bkEnter').addEventListener('click', async () => {
    let msg = '';
    for (;;) {
      const p = dlg('Aufgabennummer eingeben', `<p>Nummer aus dem Baukasten, z. B. <code>B2-3G7KXQ-2041</code>.</p><input class="ef-i ef-mono" id="bkIn" placeholder="B2-…" autocomplete="off">${msg ? `<p class="ef-bad">${esc(msg)}</p>` : ''}`, [{ t: 'Abbrechen', v: false }, { t: 'Öffnen', v: true, cls: 'go' }]);
      const inp = $('bkIn'); inp.focus(); inp.addEventListener('keydown', e => { if (e.key === 'Enter') $('edDlgF').querySelector('[data-i="1"]').click(); });
      const v = await p; if (!v) return;
      const r = load($('bkIn').value);
      if (r === true) return;
      msg = /Ungültig/.test(r) ? 'Diese Nummer gibt es nicht – bitte genau abtippen (Format B2-XXXXXX-1234).' : r;
    }
  });
  $('bkInfo').addEventListener('click', () => dlg('Aufgaben-Baukasten', `
    <p><b>Bestandteile wählen:</b> Links legst du fest, was in der Aufgabe vorkommen soll – Kontur (Nut oder Zapfen mit Radiuskorrektur), Taschen, Bohrungen, die Aufrufarten und die Stufe. Daraus entsteht sofort eine Projektaufgabe mit Zeichnung, Aufgabentext und Musterlösung.</p>
    <p><b>Neu würfeln</b> erzeugt eine andere Aufgabe mit denselben Bestandteilen.</p>
    <p><b>Aufgabennummer:</b> Sie enthält die Auswahl und die Zufallszahl – dieselbe Nummer ergibt immer dieselbe Aufgabe. Trage sie im Tutorial-Editor bei einem Projekt unter „Aufgabe aus Nummer“ ein. Mit „Nummer eingeben …“ öffnest du eine vorhandene Nummer wieder.</p>
    <p><b>Prüfung:</b> Geprüft wird wie bei allen Projekten das fertige Werkstück. Andere Wege und eine andere Reihenfolge der Bearbeitungen sind erlaubt.</p>`, [{ t: 'OK', v: true, cls: 'go' }]));
  {
    const d = document, el = d.documentElement, b = $('bkFull');
    const cur = () => d.fullscreenElement || d.webkitFullscreenElement;
    const sync = () => { const on = !!cur(); b.setAttribute('aria-pressed', String(on)); b.querySelector('.fs-on').style.display = on ? 'none' : ''; b.querySelector('.fs-off').style.display = on ? '' : 'none'; };
    if (d.fullscreenEnabled || d.webkitFullscreenEnabled) {
      b.hidden = false;
      b.addEventListener('click', () => { try { if (cur()) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (r && r.catch) r.catch(() => {}); } } catch (e) { /* abgelehnt */ } });
      d.addEventListener('fullscreenchange', sync); sync();
    }
  }

  renderOpts();
  const q = new URLSearchParams(location.search).get('nummer');
  if (!(q && load(q) === true)) generate();
})();
