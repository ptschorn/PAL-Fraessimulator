/* ===== Aufgaben-Baukasten (Editor, Ansicht „Aufgaben-Baukasten“) =====
   Links Bestandteile wählen, in der Mitte die erzeugte Aufgabe mit Nummer, rechts die Vorschau (echter Simulator).
   „In Tutorial übernehmen“ legt daraus ein Projekt im Tutorial an oder ersetzt das gewählte Projekt. */
const BKED = (() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { esc, dlg, msgDlg, takeGen, kursTitel } = window.EDAPI;
  const KEY = 'pal-baukasten-auswahl';
  let o = { ...BAUKASTEN.DEF }, task = null, err = '', showSol = false, frameOn = false, started = false;
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object' && Array.isArray(s.c72)) o = { ...o, ...s }; } catch (e) { /* ohne Speicher */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* ohne Speicher */ } };

  /* ---------- Auswahl ---------- */
  const radio = (k, list) => `<div class="bk-opts">${list.map(([v, t]) => `<label class="bk-opt"><input type="radio" name="bk-${k}" data-r="${k}" value="${esc(v)}" ${String(o[k]) === String(v) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>`;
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
    if (el.dataset.r) o[el.dataset.r] = el.dataset.r === 'stufe' ? +el.value : el.value;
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
    save(); render();
  }
  function load(code) {
    try { task = BAUKASTEN.make(String(code).trim()); o = { ...task.o }; err = ''; started = true; save(); renderOpts(); render(); return true; }
    catch (e) { return e.message; }
  }
  function render() {
    $('bkInfoTxt').textContent = task ? task.code : '';
    try { if (task) localStorage.setItem(KEY + '-nummer', task.code); } catch (e) { /* ohne Speicher */ }
    if (!task) { $('bkTask').innerHTML = `<div class="ef-box">${esc(err || 'Wähle links die Bestandteile.')}</div>`; preview(); return; }
    const t = task;
    $('bkTask').innerHTML = `
      <div class="bk-num"><span>Aufgabennummer</span><b id="bkCode">${esc(t.code)}</b><button type="button" class="btn" data-copy>Kopieren</button><button type="button" class="btn go" data-take title="Die Aufgabe als Projekt ins Tutorial übernehmen">In Tutorial übernehmen</button></div>
      <div class="ef-h">„In Tutorial übernehmen“ legt die Aufgabe als Projekt in „${esc(kursTitel())}“ an. Dieselbe Nummer ergibt immer dieselbe Aufgabe.</div>
      <h3 class="ef-sec">${esc(t.title)}</h3>
      <p class="bk-q">${esc(t.q)}</p>
      <ul class="bk-notes">${t.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      ${t.ctx ? `<div class="ef-l">Vorgegeben</div><pre class="bk-code-pre">${esc(t.ctx)}</pre>` : ''}
      <div class="ef-l">Musterlösung <button type="button" class="linkbtn" data-sol>${showSol ? 'ausblenden' : 'anzeigen'}</button></div>
      ${showSol ? `<pre class="bk-code-pre">${esc(t.sol)}</pre><div class="ef-h">Andere Wege sind erlaubt – geprüft wird das fertige Werkstück.</div>` : ''}`;
    preview();
  }
  $('bkTask').addEventListener('click', e => {
    if (e.target.closest('[data-copy]')) copy();
    if (e.target.closest('[data-take]') && task) takeGen(task.code);
    if (e.target.closest('[data-sol]')) { showSol = !showSol; render(); }
  });

  /* ---------- Vorschau: die Aufgabe als Projekt-Schritt im echten Simulator ---------- */
  const PREVURL = () => 'index.html?vorschau&t=' + Date.now() + '#tutorial';
  function preview() {
    if (!frameOn) return;
    const st = task ? { id: 'b1', ...BAUKASTEN.toStep(task) } : { id: 'b0', type: 'info', t: 'Aufgaben-Baukasten', blocks: [{ type: 'text', html: `<p>${esc(err || 'Wähle links die Bestandteile der Aufgabe.')}</p>` }] };
    const kurs = { format: 'pal-tutorial', version: 1, id: 'baukasten', titel: 'Aufgaben-Baukasten', kapitel: [{ id: 'k', t: 'Aufgaben-Baukasten', steps: [st] }] };
    try { $('bkFrame').contentWindow.postMessage({ type: 'pal-tutorial-vorschau', kurs, i: 0 }, '*'); } catch (e) { /* noch nicht bereit */ }
  }
  window.addEventListener('message', e => { if (e.data && e.data.type === 'pal-vorschau-bereit' && frameOn && e.source === $('bkFrame').contentWindow) preview(); });
  $('bkReload').addEventListener('click', () => { $('bkFrame').src = PREVURL(); });

  /* ---------- Leiste ---------- */
  async function copy() {
    if (!task) return;
    try { await navigator.clipboard.writeText(task.code); flash('Nummer kopiert'); }
    catch (e) { const r = document.createRange(); r.selectNodeContents($('bkCode')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); flash('Nummer markiert – mit Strg+C kopieren'); }
  }
  function flash(t) { for (const b of [$('bkCopy'), $('bkTask').querySelector('[data-copy]')]) { if (!b) continue; const old = b.textContent; b.textContent = t; setTimeout(() => { b.textContent = old; }, 1600); } }
  $('bkRoll').addEventListener('click', () => generate());
  $('bkCopy').addEventListener('click', copy);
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
  $('edInfo').addEventListener('click', () => {
    if (document.body.dataset.view !== 'baukasten') return;
    msgDlg('Aufgaben-Baukasten', `
    <p><b>Bestandteile wählen:</b> Links legst du fest, was in der Aufgabe vorkommen soll – Kontur (Nut oder Zapfen mit Radiuskorrektur), Taschen, Bohrungen, die Aufrufarten und die Stufe. Daraus entsteht sofort eine Projektaufgabe mit Zeichnung, Aufgabentext und Musterlösung. Rechts siehst du sie so, wie die Schüler sie bekommen.</p>
    <p><b>Neu würfeln</b> erzeugt eine andere Aufgabe mit denselben Bestandteilen.</p>
    <p><b>In Tutorial übernehmen</b> legt die Aufgabe als neues Projekt hinter dem gewählten Schritt an oder ersetzt das gewählte Projekt.</p>
    <p><b>Aufgabennummer:</b> Sie enthält die Auswahl und die Zufallszahl – dieselbe Nummer ergibt immer dieselbe Aufgabe. Mit „Nummer eingeben“ öffnest du eine vorhandene Aufgabe wieder. Im Tutorial kannst du sie auch bei einem Projekt unter „Aufgabe aus Nummer“ eintragen.</p>
    <p><b>Prüfung:</b> Geprüft wird wie bei allen Projekten das fertige Werkstück. Andere Wege und eine andere Reihenfolge der Bearbeitungen sind erlaubt.</p>`);
  });

  /* ---------- Ansicht betreten ---------- */
  function enter() {
    if (!frameOn) { frameOn = true; $('bkFrame').src = PREVURL(); }
    if (!started) { started = true; renderOpts(); generate(); } else { render(); }
  }
  function summary() { let n = ''; try { n = localStorage.getItem(KEY + '-nummer') || ''; } catch (e) { /* ohne Speicher */ } return n ? `Zuletzt: ${n}` : 'Aufgabe würfeln und übernehmen'; }
  renderOpts();
  return { enter, load: c => { const r = load(c); if (r !== true) msgDlg('Aufgabennummer', `<p>${esc(/Ungültig/.test(r) ? `Die Nummer „${c}“ gibt es nicht.` : r)}</p>`); return r === true; }, summary };
})();
