/* ===== Befehle bearbeiten (Editor, Ansicht „Befehle“) – Fräsen und Drehen =====
   Die Befehle stehen in befehle/fraesen.json und befehle/drehen.json. Simulator und Editor lesen sie direkt
   (js/sim/befehle-laden.js). Gespeichert wird nur über den lokalen Server (Lokal starten) – läuft er nicht,
   zeigt der Editor einen Hinweis und speichert nicht.
   Oben links wird zwischen Fräsen und Drehen umgeschaltet; beide nutzen dieselbe Bearbeitung.
   Die Vorschau rechts ist die echte Befehlsübersicht (index.html bzw. drehen.html ?vorschau#befehle). */
const BEDIT = (() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { esc, clone, run, check, STATES, dlg, msgDlg, confirmDlg, download, tbar, wys, cleanHtml, wysCmd } = window.EDAPI;
  const KOPF_T1 = '%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n';
  const KOPF_D = '%1\nN1 G54 G90 G18\nN2 G92 S3000\nN3 G96 S180 F0.25 T1 TC1 M4 M8\n';
  const DSTOCK = { D: 50, L: 100, di: 0, E: 30, planz: 1 };   // Standard-Rohteil der Befehlsübersicht Drehen
  /* Bereiche: was sich zwischen Fräsen und Drehen unterscheidet */
  const AREAS = {
    fraesen: { name: 'Fräsen', file: 'befehle/fraesen.json', list: () => LESSONS, draft: 'pal-befehle-entwurf', page: 'index.html', tasks: true,
      run: c => run(c), newEx: KOPF_T1 + 'G0 X20 Y20 Z2\nG1 Z-2 F150\nG1 X80\nG0 Z50\nM30' },
    drehen: { name: 'Drehen', file: 'befehle/drehen.json', list: () => DBEF, draft: 'pal-befehle-entwurf-drehen', page: 'drehen.html', tasks: false,
      run: c => DREH.run(c, { stock: DSTOCK }), newEx: KOPF_D + 'N4 G0 X52 Z0.5\nN5 G1 X-1.6\nN6 G0 X52 Z2\nG14 H0\nM30' }
  };
  let bereich = 'fraesen';
  const A = () => AREAS[bereich];
  const ANG = ['', 'Pflicht', 'optional', 'eine davon'];
  const OK_WARN = [/Keine Nullpunktverschiebung aktiv/, /wird auf die Höchstdrehzahl .* begrenzt/];

  /* ---------- Zustand ---------- */
  const strip = l => { const o = clone(l); if (o.exs && o.exs.length) delete o.ex; return o; };
  let B = [], sel = 0, dirty = false, results = {}, q = '', frameOn = false, tPrev = 0;
  const ST = {};   // Stand je Bereich beim Umschalten
  function initArea() {
    B = A().list().map(strip); sel = 0; dirty = false; results = {};
    try {
      const d = JSON.parse(localStorage.getItem(A().draft) || 'null');
      if (d && d.dirty && Array.isArray(d.befehle) && d.befehle.length) { B = d.befehle; dirty = true; sel = Math.min(d.sel || 0, B.length - 1); }
    } catch (e) { /* ohne Speicher */ }
  }
  initArea();
  function setArea(a) {
    if (a === bereich || !AREAS[a]) return;
    ST[bereich] = { B, sel, dirty, results };
    bereich = a;
    if (ST[a]) ({ B, sel, dirty, results } = ST[a]); else initArea();
    q = ''; $('beSearch').value = '';
    for (const b of $('beArea').querySelectorAll('[data-area]')) b.setAttribute('aria-pressed', String(b.dataset.area === a));
    renderTree(); renderForm(); dirtyUI();
    if (frameOn) $('beFrame').src = PREVURL();
  }
  $('beArea').addEventListener('click', e => { const b = e.target.closest('[data-area]'); if (b) setArea(b.dataset.area); });
  const cur = () => B[sel];
  function saveDraft() { try { if (dirty) localStorage.setItem(A().draft, JSON.stringify({ befehle: B, sel, dirty })); else localStorage.removeItem(A().draft); } catch (e) { /* voll */ } }
  function changed(o = {}) {
    dirty = true; delete results[cur().id]; saveDraft(); dirtyUI();
    if (!o.noTree) renderTree();
    schedulePreview(o.now);
  }
  function dirtyUI() {
    $('beSave').classList.toggle('dirty', dirty);
    $('beSave').title = dirty ? 'Ungespeicherte Änderungen – Befehle speichern (Strg+S)' : 'Befehle speichern (Strg+S)';
  }
  const groups = () => [...new Set(B.map(l => l.g))];
  const exList = l => (l.exs && l.exs.length ? l.exs : [{ t: '', note: '', code: l.ex || '' }]);
  function setEx(l, list) {
    if (list.length > 1) { l.exs = list; delete l.ex; }
    else { l.ex = list[0] ? list[0].code : ''; delete l.exs; }
  }
  const usage = id => { if (bereich !== 'fraesen') return 0; const m = JSON.stringify(typeof KURS !== 'undefined' ? KURS : []).match(new RegExp(`"${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g')); return m ? m.length : 0; };
  const shortT = l => (l.t.includes(' – ') ? l.t.split(' – ').slice(1).join(' – ') : l.t);

  /* ---------- Liste links ---------- */
  function renderTree() {
    const qq = q.trim().toUpperCase();
    const hit = l => !qq || qq.split(/\s+/).every(w => [l.k, l.t, l.g, l.id].join(' ').toUpperCase().includes(w));
    let h = '', n = 0;
    for (const g of groups()) {
      const items = B.map((l, i) => [l, i]).filter(([l]) => l.g === g && hit(l));
      if (!items.length) continue;
      h += `<div class="et et-ch be-grp">${esc(g)}</div>`;
      for (const [l, i] of items) {
        n++;
        const r = results[l.id];
        h += `<button class="et et-st be-it" type="button" data-i="${i}" aria-current="${i === sel}"><span class="be-k">${esc(l.k)}</span><span class="et-t">${esc(shortT(l))}</span>${r ? `<span class="et-r ${r.ok ? 'ok' : 'bad'}">${r.ok ? '✓' : '!'}</span>` : ''}</button>`;
      }
    }
    $('beTree').innerHTML = h || '<div class="be-none">Kein Befehl gefunden.</div>';
    $('beCount').textContent = qq ? `${n} von ${B.length}` : `${B.length}`;
    const a = $('beTree').querySelector('[aria-current="true"]'); if (a) a.scrollIntoView({ block: 'nearest' });
  }
  $('beTree').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) select(+b.dataset.i); });
  $('beSearch').addEventListener('input', e => { q = e.target.value; renderTree(); });
  function select(i) { sel = Math.max(0, Math.min(B.length - 1, i)); renderTree(); renderForm(); schedulePreview(true); $('beFormScroll').scrollTop = 0; }

  /* ---------- Formular ---------- */
  const field = (label, inner, hint = '') => `<div class="ef"><label class="ef-l">${label}</label>${inner}${hint ? `<div class="ef-h">${hint}</div>` : ''}</div>`;
  const inp = (f, v, cls = '', ph = '') => `<input class="ef-i ${cls}" data-f="${f}" value="${esc(v ?? '')}" placeholder="${esc(ph)}" spellcheck="false">`;
  const area = (attr, v, rows, cls = '', ph = '') => `<textarea class="ef-a ${cls}" ${attr} rows="${rows}" placeholder="${esc(ph)}" spellcheck="${cls.includes('code') ? 'false' : 'true'}">${esc(v ?? '')}</textarea>`;
  const rowsOf = (v, min, max) => Math.min(max, Math.max(min, String(v || '').split('\n').length + 1));

  function renderForm() {
    const l = cur(); if (!l) { $('beForm').innerHTML = ''; return; }
    const t = A().tasks ? (l.task || (l.task = { q: '', ctx: KOPF_T1, sol: '', post: 'G0 Z50\nM30', hint: '' })) : {};
    $('beFormH').textContent = l.k || 'Befehl';
    $('beFormInfo').textContent = `${sel + 1} von ${B.length}`;
    const n = usage(l.id);
    let h = '';
    const r = results[l.id];
    if (r && !r.ok) h += `<div class="ef-bad be-res"><b>Probleme:</b><ul>${r.errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>`;
    else if (r) h += `<div class="ef-ok be-res">✓ ${A().tasks ? 'Beispiele laufen, die Musterlösung der Übung wird angenommen.' : 'Beispiele laufen ohne Fehler.'}</div>`;

    h += '<h3 class="ef-sec be-sec1">Allgemein</h3>';
    h += `<div class="be-grid2">${field('Kurzzeichen', inp('k', l.k, 'ef-mono'), 'Steht in der Liste, z. B. <code>G72</code> oder <code>G41 G42</code>.')}
      ${field('Gruppe', `<input class="ef-i" data-f="g" value="${esc(l.g)}" list="beGroups"><datalist id="beGroups">${groups().map(g => `<option value="${esc(g)}">`).join('')}</datalist>`, 'Vorhandene wählen oder neuen Namen eintippen.')}</div>`;
    h += `<div class="ef"><button type="button" class="btn" id="beGraf" title="Die Zeichnung zu diesem Befehl im Grafik-Editor bearbeiten">Grafik bearbeiten →</button> <span class="ef-h">befehle/bilder/${bereich}/${esc(l.id)}.svg</span></div>`;
    h += field('Titel', inp('t', l.t), 'Überschrift in der Befehlsübersicht, z. B. „G72 – Rechtecktasche“.');
    h += field('Kurzbeschreibung', area('data-f="s"', l.s, 2), 'Ein Satz unter der Überschrift.');
    h += field('Kennung', inp('id', l.id, 'ef-mono'), `Interner Name. Daran hängen die Grafik (<code>befehle/bilder/${bereich}/${esc(l.id)}.svg</code> – beim Ändern die Datei umbenennen)${A().tasks ? ' und Verweise aus Tutorials' : ' und die Befehlshilfe'}${n ? ` – im Grundkurs <b>${n}×</b> verwendet` : ''}. Nur ändern, wenn nötig.`);

    h += '<h3 class="ef-sec">Adressen</h3>';
    h += `<table class="be-par"><thead><tr><th>Adresse</th><th>Bedeutung</th><th>Angabe</th><th></th></tr></thead><tbody>${(l.p || []).map((p, i) => `<tr>
      <td><input class="ef-i ef-mono" data-p="${i}" data-pk="0" value="${esc(p[0])}"></td>
      <td><input class="ef-i" data-p="${i}" data-pk="1" value="${esc(p[1])}"></td>
      <td><select class="ef-sel" data-p="${i}" data-pk="2">${(ANG.includes(p[2] || '') ? ANG : [...ANG, p[2]]).map(a => `<option value="${esc(a)}" ${(p[2] || '') === a ? 'selected' : ''}>${esc(a) || '–'}</option>`).join('')}</select></td>
      <td class="be-rb"><button type="button" class="btn" data-pmv="${i}" title="nach oben" ${i ? '' : 'disabled'}>↑</button><button type="button" class="btn" data-prm="${i}" title="entfernen">✕</button></td></tr>`).join('')}</tbody></table>
      <button type="button" class="btn ef-add" id="bePAdd">+ Adresse</button>`;

    h += '<h3 class="ef-sec">Merke</h3>';
    h += field('Merksatz (optional)', area('data-f="m"', l.m, 2, '', 'leer = kein Merke-Kasten'));

    const ex = exList(l);
    h += `<h3 class="ef-sec">${ex.length > 1 ? 'Beispiele' : 'Beispiel'}</h3>`;
    h += ex.map((e, i) => `<div class="be-ex">${ex.length > 1 ? `<div class="be-exh"><span class="be-exn">${i + 1}</span>${inp('', e.t, '', 'Titel des Reiters').replace('data-f=""', `data-ex="${i}" data-exk="t"`)}
        <button type="button" class="btn" data-exmv="${i}" title="nach vorn" ${i ? '' : 'disabled'}>↑</button><button type="button" class="btn" data-exrm="${i}" title="Beispiel entfernen">✕</button></div>
        ${inp('', e.note, '', 'Hinweis unter dem Reiter (optional)').replace('data-f=""', `data-ex="${i}" data-exk="note"`)}` : ''}
      ${area(`data-ex="${i}" data-exk="code"`, e.code, rowsOf(e.code, 6, 22), 'ef-code')}</div>`).join('');
    h += `<button type="button" class="btn ef-add" id="beExAdd">+ Weiteres Beispiel</button><div class="ef-h">Bei mehreren Beispielen erscheinen Reiter. Jedes Beispiel muss im Simulator ohne Fehler laufen${bereich === 'drehen' ? ' (Rohteil Ø50 × 100, Standardwerkzeuge)' : ''}.</div>`;
    if (!A().tasks) { $('beForm').innerHTML = h; return; }   // Drehen: keine ausführliche Erklärung und keine Übung

    h += '<h3 class="ef-sec">Ausführliche Erklärung</h3>';
    h += `<div class="ef-h ef-h2">Erscheint in Tutorials im Block „Ausführliche Erklärung“, wenn dieser Befehl gewählt wird. Kästen mit gemeinsamen Zyklus-Adressen (Klasse <code>zk</code>) werden dort weggelassen.</div>
      <div class="be-wysbox">${tbar()}${wys('d', l.d, 'lbody', 'Erklärung schreiben …')}${area('data-f="d" ', l.d, rowsOf(l.d, 6, 24), 'ef-html ef-srcarea')}</div>`;

    h += '<h3 class="ef-sec">Übung zum Befehl</h3>';
    h += `<div class="ef-h ef-h2">Kurze Lückenaufgabe zum Befehl. Sie wird mit „Befehl prüfen“ kontrolliert und dient als Vorlage; im Simulator wird sie derzeit nicht angezeigt.</div>`;
    h += field('Aufgabenstellung', area('data-tf="q"', t.q, 2));
    h += field('Programm vor der Lücke', area('data-tf="ctx"', t.ctx, rowsOf(t.ctx, 4, 14), 'ef-code'));
    h += field('Musterlösung', area('data-tf="sol"', t.sol, rowsOf(t.sol, 2, 10), 'ef-code'), 'Muss von der Prüfung angenommen werden.');
    h += field('Programm nach der Lücke', area('data-tf="post"', t.post, rowsOf(t.post, 2, 8), 'ef-code'));
    h += field('Tipp', area('data-tf="hint"', t.hint, 2));
    h += `<div class="ef"><label class="ef-l">Pflichtbefehle</label><div>${(t.need || []).map(([re, msg], i) => {
      const m = /^\\b([A-Z0-9.]+)\\b$/.exec(re), w = m ? m[1] : null;
      return `<div class="ef-nr"><input class="ef-i ef-mono" data-need="${i}" data-nf="w" value="${esc(w !== null ? w : re)}" title="${w !== null ? 'Befehl' : 'Muster (regulärer Ausdruck)'}"><input class="ef-i" data-need="${i}" data-nf="m" value="${esc(msg)}" placeholder="Meldung, wenn er fehlt"><button type="button" class="btn" data-need-rm="${i}" title="entfernen">✕</button></div>`;
    }).join('')}</div><button type="button" class="btn ef-add" id="beNeedAdd">+ Pflichtbefehl</button><div class="ef-h">Muss in der Antwort vorkommen, sonst erscheint die Meldung.</div></div>`;
    h += `<div class="ef"><label class="ef-l">Zusätzlich vergleichen</label><div class="ef-states">${Object.entries(STATES).map(([k, v]) => `<label><input type="checkbox" data-state="${k}" ${(t.state || []).includes(k) ? 'checked' : ''}> ${v}</label>`).join('')}</div><div class="ef-h">Für Übungen ohne Bewegung, z. B. Werkzeugwechsel oder Verweilzeit.</div></div>`;
    $('beForm').innerHTML = h;
  }

  /* Eingaben */
  const upper = el => { const u = el.value.toUpperCase().replace(/\r/g, ''); if (u !== el.value) { const p = el.selectionStart; el.value = u; el.setSelectionRange(p, p); } return u; };
  $('beForm').addEventListener('input', e => {
    const el = e.target, l = cur(), t = l.task;
    const wy = el.closest && el.closest('[data-wys-f]');
    if (wy) { l.d = cleanHtml(wy.innerHTML.replace(/\u200b/g, '')); const ta = $('beForm').querySelector('.ef-srcarea'); if (ta) ta.value = l.d; changed({ noTree: true }); return; }
    const f = el.dataset.f;
    if (f) {
      if (f === 'id') { const v = el.value.trim(); if (!/^[a-z0-9_-]+$/i.test(v) || B.some((x, i) => i !== sel && x.id === v)) { el.classList.add('bad'); return; } el.classList.remove('bad'); delete results[l.id]; l.id = v; }
      else if (f === 'd') { l.d = el.value; }
      else if (f === 'm') { if (el.value.trim()) l.m = el.value; else delete l.m; }
      else l[f] = el.value;
      if (f === 'k') $('beFormH').textContent = l.k || 'Befehl';
      changed({ noTree: !['k', 't'].includes(f) }); return;
    }
    if (el.dataset.p !== undefined) { const p = l.p[+el.dataset.p]; p[+el.dataset.pk] = el.dataset.pk === '0' ? el.value.toUpperCase() : el.value; if (el.dataset.pk === '0') upper(el); changed({ noTree: true }); return; }
    if (el.dataset.ex !== undefined) {
      const list = exList(l).map(x => ({ ...x })), e2 = list[+el.dataset.ex];
      e2[el.dataset.exk] = el.dataset.exk === 'code' ? upper(el) : el.value;
      setEx(l, list); changed({ noTree: true }); return;
    }
    if (el.dataset.tf) { t[el.dataset.tf] = /^(ctx|sol|post)$/.test(el.dataset.tf) ? upper(el) : el.value; changed({ noTree: true }); return; }
    if (el.dataset.need !== undefined) {
      const row = t.need[+el.dataset.need];
      if (el.dataset.nf === 'w') { const w = el.value.trim().toUpperCase(); row[0] = /^[A-Z0-9.]+$/.test(w) ? `\\b${w}\\b` : el.value; } else row[1] = el.value;
      changed({ noTree: true });
    }
  });
  $('beForm').addEventListener('change', e => {
    const el = e.target, l = cur();
    if (el.dataset.f === 'g') { if (!el.value.trim()) { el.value = l.g; return; } renderTree(); return; }
    if (el.dataset.f === 'id') { el.classList.remove('bad'); el.value = l.id; renderForm(); return; }
    if (el.dataset.state) { l.task.state = Object.keys(STATES).filter(k => $('beForm').querySelector(`[data-state="${k}"]`).checked); if (!l.task.state.length) delete l.task.state; changed({ noTree: true }); return; }
    if (el.dataset.pk === '2') changed({ noTree: true });
  });
  // Texteditor wie bei den Tutorials
  $('beForm').addEventListener('mousedown', e => { if (e.target.closest('.ef-tbb[data-wys]:not([data-wys="src"])')) e.preventDefault(); });
  $('beForm').addEventListener('paste', e => {
    const w = e.target.closest && e.target.closest('[data-wys-f]'); if (!w) return;
    e.preventDefault();
    const t = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
    document.execCommand('insertHTML', false, t.split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join(''));
  });
  $('beForm').addEventListener('keydown', e => {
    const w = e.target.closest && e.target.closest('[data-wys-f]'); if (!w) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'e') { e.preventDefault(); wysCmd('code', w); }
  });
  $('beForm').addEventListener('focusout', e => {
    const w = e.target.closest && e.target.closest('[data-wys-f]'); if (!w) return;
    if (w.innerHTML !== (cur().d || '')) w.innerHTML = cur().d || '';
  });
  $('beForm').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'beGraf') { window.EDAPI.showView('grafik'); if (typeof GKED !== 'undefined') GKED.open(bereich, cur().id); return; }
    const l = cur(), t = l.task;
    if (b.dataset.wys) {
      const box = $('beForm').querySelector('.be-wysbox'), w = box.querySelector('[data-wys-f]');
      if (b.dataset.wys === 'src') {
        const on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', String(on)); box.classList.toggle('src-on', on);
        if (!on) w.innerHTML = l.d || '';
        for (const x of box.querySelectorAll('[data-wys]:not([data-wys="src"])')) x.disabled = on;
        return;
      }
      wysCmd(b.dataset.wys, w); return;
    }
    if (b.id === 'bePAdd') { (l.p = l.p || []).push(['', '', '']); }
    else if (b.dataset.prm !== undefined) l.p.splice(+b.dataset.prm, 1);
    else if (b.dataset.pmv !== undefined) { const i = +b.dataset.pmv; [l.p[i - 1], l.p[i]] = [l.p[i], l.p[i - 1]]; }
    else if (b.id === 'beExAdd') { const list = exList(l).map(x => ({ ...x })); if (list.length === 1 && !list[0].t) list[0].t = 'Beispiel 1'; list.push({ t: `Beispiel ${list.length + 1}`, note: '', code: A().newEx }); setEx(l, list); }
    else if (b.dataset.exrm !== undefined) { const list = exList(l).map(x => ({ ...x })); list.splice(+b.dataset.exrm, 1); setEx(l, list); }
    else if (b.dataset.exmv !== undefined) { const list = exList(l).map(x => ({ ...x })), i = +b.dataset.exmv; [list[i - 1], list[i]] = [list[i], list[i - 1]]; setEx(l, list); }
    else if (b.id === 'beNeedAdd') (t.need = t.need || []).push([`\\b${(l.k.split(/\s+/)[0] || 'G1').toUpperCase()}\\b`, `Benutze ${l.k.split(/\s+/)[0] || 'G1'}.`]);
    else if (b.dataset.needRm !== undefined) { t.need.splice(+b.dataset.needRm, 1); if (!t.need.length) delete t.need; }
    else return;
    const y = $('beFormScroll').scrollTop;
    changed({ noTree: true, now: true }); renderForm(); $('beFormScroll').scrollTop = y;
  });

  /* ---------- Anlegen, Duplizieren, Löschen, Verschieben ---------- */
  const freeId = base => { let i = 1, id = base; while (B.some(l => l.id === id)) id = `${base}${++i}`; return id; };
  $('beAdd').addEventListener('click', () => {
    const g = cur() ? cur().g : 'Grundlagen';
    const l = A().tasks ? { g, id: freeId('neu'), k: 'G?', t: 'G? – Neuer Befehl', d: '', p: [['', '', '']], ex: A().newEx,
      task: { q: '', ctx: KOPF_T1 + 'G0 X20 Y20 Z2', post: 'G0 Z50\nM30', sol: '', hint: '' }, s: '' }
      : { id: freeId('neu'), g, k: 'G?', t: 'G? – Neuer Befehl', s: '', p: [['', '', '']], ex: A().newEx };
    B.splice(sel + 1, 0, l); sel++; q = ''; $('beSearch').value = '';
    changed({ now: true }); renderForm();
    const k = $('beForm').querySelector('[data-f="k"]'); if (k) { k.focus(); k.select(); }
  });
  $('beDup').addEventListener('click', () => {
    const l = clone(cur()); l.id = freeId(l.id + '-kopie'); l.t += ' (Kopie)';
    B.splice(sel + 1, 0, l); sel++; changed({ now: true }); renderForm();
  });
  $('beDel').addEventListener('click', async () => {
    const l = cur(), n = usage(l.id);
    if (!await confirmDlg('Befehl löschen', `„${esc(l.t)}“ wird aus der Befehlsübersicht entfernt.${n ? ` <b>Achtung:</b> Der Grundkurs verweist ${n}× auf diesen Befehl – dort fehlen dann Erklärung oder Nachschlagen.` : ''}`, 'Löschen')) return;
    delete results[l.id]; B.splice(sel, 1); sel = Math.min(sel, B.length - 1); changed({ now: true }); renderForm();
  });
  function move(d) {
    const g = cur().g; let j = sel + d;
    while (j >= 0 && j < B.length && B[j].g !== g) j += d;      // nur innerhalb der Gruppe
    if (j < 0 || j >= B.length) return;
    [B[sel], B[j]] = [B[j], B[sel]]; sel = j; changed({ now: true }); renderForm();
  }
  $('beUp').addEventListener('click', () => move(-1));
  $('beDown').addEventListener('click', () => move(1));

  /* ---------- Prüfen ---------- */
  function checkCmd(l) {
    const errs = [];
    if (!String(l.k || '').trim()) errs.push('Das Kurzzeichen fehlt.');
    if (!String(l.t || '').trim()) errs.push('Der Titel fehlt.');
    if (!String(l.g || '').trim()) errs.push('Die Gruppe fehlt.');
    if (B.filter(x => x.id === l.id).length > 1) errs.push(`Die Kennung „${l.id}“ gibt es mehrfach.`);
    (l.p || []).forEach((p, i) => { if (!String(p[0] || '').trim()) errs.push(`Adresse ${i + 1}: Die Adresse ist leer.`); });
    exList(l).forEach((e, i) => {
      const nm = exList(l).length > 1 ? `Beispiel „${e.t || i + 1}“` : 'Beispiel';
      if (!String(e.code || '').trim()) { errs.push(`${nm}: Das Programm ist leer.`); return; }
      const r = A().run(e.code), bad = r.msgs.filter(m => m.lvl !== 'info' && !OK_WARN.some(re => re.test(m.text)));
      for (const m of bad.slice(0, 3)) errs.push(`${nm}, Zeile ${m.line + 1}: ${m.text}`);
      if (!r.moves.length) errs.push(`${nm}: Das Programm bewegt nichts.`);
    });
    const t = l.task || {};
    if (!A().tasks) return { ok: !errs.length, errs };
    if (!String(t.sol || '').trim()) errs.push('Übung: Die Musterlösung fehlt.');
    else {
      for (const [re] of t.need || []) { try { new RegExp(re); } catch (e) { errs.push(`Übung: Pflichtbefehl ist kein gültiges Muster: ${re}`); } }
      try { const r = check(t, t.sol.toUpperCase()); if (!r.ok) for (const e of r.errs) errs.push('Übung: Musterlösung wird nicht angenommen: ' + e); } catch (e) { errs.push('Übung: Prüfung fehlgeschlagen: ' + e.message); }
      try { if (check(t, 'G4 U0.1').ok) errs.push('Übung: Eine falsche Antwort würde angenommen – die Übung prüft nichts.'); } catch (e) { /* egal */ }
    }
    return { ok: !errs.length, errs };
  }
  function checkAll() { let bad = 0; for (const l of B) { results[l.id] = checkCmd(l); if (!results[l.id].ok) bad++; } renderTree(); renderForm(); return bad; }
  $('beCheck').addEventListener('click', () => { results[cur().id] = checkCmd(cur()); renderTree(); renderForm(); $('beFormScroll').scrollTop = 0; });
  $('beCheckAll').addEventListener('click', () => {
    const bad = checkAll();
    msgDlg('Alle Befehle prüfen', bad ? `<p>${bad} von ${B.length} Befehlen (${A().name}) haben Probleme. Sie sind links mit <b class="et-r bad">!</b> markiert.</p>` : `<p>Alle ${B.length} Befehle (${A().name}) sind in Ordnung: Beispiele laufen ohne Fehler${A().tasks ? ', die Musterlösungen werden angenommen' : ''}.</p>`);
  });

  /* ---------- Vorschau ---------- */
  const PREVURL = () => A().page + '?vorschau&t=' + Date.now() + '#befehle';
  function schedulePreview(now) { clearTimeout(tPrev); tPrev = setTimeout(() => sendPreview(true), now ? 0 : 400); }
  function sendPreview(keepScroll) {
    if (!frameOn) return;
    try { $('beFrame').contentWindow.postMessage({ type: 'pal-befehle-vorschau', befehle: B, i: sel, keepScroll: !!keepScroll }, '*'); } catch (e) { /* noch nicht bereit */ }
  }
  window.addEventListener('message', e => { if (e.data && e.data.type === 'pal-vorschau-bereit' && frameOn && e.source === $('beFrame').contentWindow) sendPreview(false); });
  $('beReload').addEventListener('click', () => { $('beFrame').src = PREVURL(); });

  /* ---------- Speichern (nur über den lokalen Server) ---------- */
  const jsonText = () => JSON.stringify({ format: 'pal-befehle', version: 1, bereich, befehle: B }, null, 1) + '\n';
  let serverOk = null;
  async function hasServer(fresh) {
    if (serverOk && !fresh) return true;
    serverOk = false;
    if (/^https?:$/.test(location.protocol)) try { const r = await fetch('__pal/ping', { cache: 'no-store' }); serverOk = r.ok && !!(await r.json()).pal; } catch (e) { /* kein lokaler Server */ }
    serverWarn();
    return serverOk;
  }
  function serverWarn() { $('beWarn').hidden = serverOk !== false; }
  const NOSERVER = `<p>Der lokale Server läuft nicht. Die Befehle können nur gespeichert werden, wenn der Editor über <b>Lokal starten</b> geöffnet wurde (Lokal-starten.command bzw. Lokal-starten.bat).</p>
    <p>Deine Änderungen bleiben im Browser erhalten. Starte den Server, öffne den Editor über die angezeigte Adresse und speichere dann.</p>`;
  async function save() {
    if (!await hasServer(true)) return msgDlg('Speichern nicht möglich', NOSERVER);
    const bad = checkAll();
    if (bad && !await dlg('Probleme gefunden', `<p>${bad} Befehle haben Probleme (links mit <b class="et-r bad">!</b> markiert). Trotzdem speichern?</p>`, [{ t: 'Abbrechen', v: false }, { t: 'Trotzdem speichern', v: true, cls: 'stop' }])) return;
    try {
      const r = await fetch(A().file, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: jsonText() });
      if (!r.ok) throw new Error(`Der lokale Server antwortet ${r.status} ${r.statusText}`);
      done(`<p>Gespeichert in <code>${A().file}</code>.</p>`);
    } catch (e) {
      serverOk = null;
      msgDlg('Speichern nicht möglich', `<p>${esc(e.message || e)}</p>` + (/fetch|network|Load failed/i.test(String(e.message)) ? NOSERVER : ''));
    }
  }
  function done(html) {
    const L = A().list();
    L.splice(0, L.length, ...clone(B).map(l => { if (l.exs && l.exs.length) l.ex = l.exs[0].code; l.p = l.p || []; return l; }));   // auch für den Tutorial-Editor
    dirty = false; saveDraft(); dirtyUI();
    msgDlg('Gespeichert', html + `<p>Die Befehlsübersicht ${bereich === 'drehen' ? 'Drehen' : 'Fräsen'} zeigt die Änderungen nach dem Neuladen der Seite.</p>`);
  }
  $('beSave').addEventListener('click', save);
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && document.body.dataset.view === 'befehle') { e.preventDefault(); save(); } });

  /* ---------- Verwerfen, Export, Import ---------- */
  $('beRevert').addEventListener('click', async () => {
    if (dirty && !await confirmDlg('Änderungen verwerfen', 'Alle nicht gespeicherten Änderungen an den Befehlen gehen verloren. Es wird der gespeicherte Stand geladen.', 'Verwerfen')) return;
    B = A().list().map(strip); results = {}; dirty = false; sel = Math.min(sel, B.length - 1); saveDraft(); dirtyUI(); renderTree(); renderForm(); schedulePreview(true);
  });
  $('beExport').addEventListener('click', () => download(A().file.split('/').pop(), jsonText()));
  $('beImport').addEventListener('click', () => $('beFileIn').click());
  $('beFileIn').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (d.format !== 'pal-befehle' || !Array.isArray(d.befehle) || !d.befehle.length) throw new Error('keine Befehlsdatei');
      if (d.bereich && d.bereich !== bereich) throw new Error(`die Datei enthält Befehle für ${AREAS[d.bereich] ? AREAS[d.bereich].name : d.bereich} – oben links umschalten`);
      if (dirty && !await confirmDlg('Ungespeicherte Änderungen', 'Die aktuellen Änderungen werden durch die Datei ersetzt.', 'Ersetzen')) return;
      B = d.befehle; sel = 0; results = {}; changed({ now: true }); renderForm();
    } catch (er) { msgDlg('Importieren nicht möglich', `<p>„${esc(f.name)}“ ist keine gültige Befehlsdatei (${esc(er.message)}).</p>`); }
  });

  /* ---------- Hilfe (Info-Knopf in dieser Ansicht) ---------- */
  $('edInfo').addEventListener('click', () => {
    if (document.body.dataset.view === 'start') msgDlg('CNC-Lab-Editor', `<p>Auf der Startseite wählst du, was du bearbeiten willst:</p><ul><li><b>Tutorials</b> – Kurse mit Kapiteln, Info-Seiten, Aufgaben und Projekten.</li><li><b>Aufgaben-Baukasten</b> – Projektaufgaben mit Zeichnung und Musterlösung erzeugen; die Nummer trägst du im Tutorial bei einem Projekt ein.</li><li><b>Befehle</b> – alle Inhalte der Befehlsübersicht.</li></ul><p>„Start“ unten links führt jeweils zurück.</p>`);
    if (document.body.dataset.view !== 'befehle') return;
    msgDlg('Befehle bearbeiten – so funktioniert es', `
      <p><b>Oben links</b> schaltest du zwischen den Befehlen für Fräsen und für Drehen um.</p>
      <p><b>Links</b> stehen alle Befehle nach Gruppen. „+ Befehl“ legt einen neuen nach dem gewählten an, ↑ ↓ verschieben innerhalb der Gruppe. Die Gruppe änderst du im Formular.</p>
      <p><b>In der Mitte</b> bearbeitest du alles, was zu einem Befehl gehört: Kurzzeichen, Titel, Kurzbeschreibung, Adressen mit Angabe (Pflicht/optional), Merksatz, ein oder mehrere Beispiele, die ausführliche Erklärung für die Tutorials und eine kurze Übung (Erklärung und Übung nur beim Fräsen).</p>
      <p><b>Rechts</b> läuft die echte Befehlsübersicht des Simulators mit deinem Stand – Beispiele lassen sich dort abspielen.</p>
      <p><b>Grafiken:</b> Die Grafik zu einem Befehl ist eine SVG-Datei mit der Kennung als Namen: <code>befehle/bilder/fraesen/&lt;kennung&gt;.svg</code> bzw. <code>befehle/bilder/drehen/&lt;kennung&gt;.svg</code>. Beschriftungen mit <code>class="gp" data-p="ZI"</code> leuchten auf, wenn man in der Übersicht über die Adresse fährt. Wer die Kennung ändert, muss die Datei mit umbenennen.</p>
      <p><b>Speichern</b> schreibt <code>befehle/fraesen.json</code> bzw. <code>befehle/drehen.json</code>. Simulator und Befehlsübersicht lesen diese Dateien direkt – nach dem Neuladen ist alles übernommen. Speichern geht nur, wenn der Editor über <i>Lokal starten</i> läuft.</p>
      <p><b>Zwischenstand:</b> Ungespeicherte Änderungen merkt sich der Browser. „Verwerfen …“ lädt den gespeicherten Stand.</p>`);
  });

  /* ---------- Ansicht betreten ---------- */
  function enter() {
    if (!frameOn) { frameOn = true; $('beFrame').src = PREVURL(); }
    renderTree(); renderForm(); dirtyUI();
    hasServer(true);   // Hinweis oben, wenn der Server nicht läuft
  }
  const summary = () => `${LESSONS.length} Befehle Fräsen, ${DBEF.length} Befehle Drehen${dirty || Object.values(ST).some(x => x.dirty) ? ' · nicht gespeichert' : ''}`;
  /* vom Grafik-Editor: Befehl öffnen */
  function show(a, id) {
    window.EDAPI.showView('befehle');
    setArea(a);
    const i = B.findIndex(l => l.id === id); if (i >= 0) select(i);
  }
  return { enter, show, summary, dirty: () => dirty || Object.entries(ST).some(([k, x]) => k !== bereich && x.dirty) };
})();
