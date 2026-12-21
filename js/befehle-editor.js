/* ===== Befehle bearbeiten (Editor, Ansicht „Befehle“) =====
   Quelle ist befehle/befehle.json; der Simulator nutzt die daraus erzeugte Kopie js/lernen/lektionen.js.
   Gespeichert wird beides: über Lokal-starten (lokaler Server schreibt und erzeugt lektionen.js),
   in den verbundenen Projektordner oder als zwei heruntergeladene Dateien.
   Die Vorschau rechts ist die echte Befehlsübersicht (index.html?vorschau#befehle). */
const BEDIT = (() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { esc, clone, run, check, STATES, dlg, msgDlg, confirmDlg, download, tbar, wys, cleanHtml, wysCmd } = window.EDAPI;
  const DRAFT = 'pal-befehle-entwurf', JFILE = 'befehle/befehle.json', JSFILE = 'js/lernen/lektionen.js';
  const KOPF_T1 = '%1 (UEBUNG)\nG17 G54 G90 G94\nT1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n';
  const ANG = ['', 'Pflicht', 'optional', 'eine davon'];
  const OK_WARN = [/Keine Nullpunktverschiebung aktiv/, /wird auf die Höchstdrehzahl .* begrenzt/];

  /* ---------- Zustand ---------- */
  const strip = l => { const o = clone(l); if (o.exs && o.exs.length) delete o.ex; return o; };
  let B = LESSONS.map(strip), sel = 0, dirty = false, results = {}, q = '', frameOn = false, tPrev = 0;
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) || 'null');
    if (d && d.dirty && Array.isArray(d.befehle) && d.befehle.length) { B = d.befehle; dirty = true; sel = Math.min(d.sel || 0, B.length - 1); }
  } catch (e) { /* ohne Speicher */ }
  const cur = () => B[sel];
  function saveDraft() { try { if (dirty) localStorage.setItem(DRAFT, JSON.stringify({ befehle: B, sel, dirty })); else localStorage.removeItem(DRAFT); } catch (e) { /* voll */ } }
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
  const usage = id => { const m = JSON.stringify(typeof KURS !== 'undefined' ? KURS : []).match(new RegExp(`"${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g')); return m ? m.length : 0; };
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
    const t = l.task || (l.task = { q: '', ctx: KOPF_T1, sol: '', post: 'G0 Z50\nM30', hint: '' });
    $('beFormH').textContent = l.k || 'Befehl';
    $('beFormInfo').textContent = `${sel + 1} von ${B.length}`;
    const n = usage(l.id);
    let h = '';
    const r = results[l.id];
    if (r && !r.ok) h += `<div class="ef-bad be-res"><b>Probleme:</b><ul>${r.errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>`;
    else if (r) h += '<div class="ef-ok be-res">✓ Beispiele laufen, die Musterlösung der Übung wird angenommen.</div>';

    h += '<h3 class="ef-sec be-sec1">Allgemein</h3>';
    h += `<div class="be-grid2">${field('Kurzzeichen', inp('k', l.k, 'ef-mono'), 'Steht in der Liste, z. B. <code>G72</code> oder <code>G41 G42</code>.')}
      ${field('Gruppe', `<input class="ef-i" data-f="g" value="${esc(l.g)}" list="beGroups"><datalist id="beGroups">${groups().map(g => `<option value="${esc(g)}">`).join('')}</datalist>`, 'Vorhandene wählen oder neuen Namen eintippen.')}</div>`;
    h += field('Titel', inp('t', l.t), 'Überschrift in der Befehlsübersicht, z. B. „G72 – Rechtecktasche“.');
    h += field('Kurzbeschreibung', area('data-f="s"', l.s, 2), 'Ein Satz unter der Überschrift.');
    h += field('Kennung', inp('id', l.id, 'ef-mono'), `Interner Name. Daran hängen die Skizze (Grafik) und Verweise aus Tutorials${n ? ` – im Grundkurs <b>${n}×</b> verwendet` : ''}. Nur ändern, wenn nötig.`);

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
    h += `<button type="button" class="btn ef-add" id="beExAdd">+ Weiteres Beispiel</button><div class="ef-h">Bei mehreren Beispielen erscheinen Reiter. Jedes Beispiel muss im Simulator ohne Fehler laufen.</div>`;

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
    else if (b.id === 'beExAdd') { const list = exList(l).map(x => ({ ...x })); if (list.length === 1 && !list[0].t) list[0].t = 'Beispiel 1'; list.push({ t: `Beispiel ${list.length + 1}`, note: '', code: KOPF_T1 + 'G0 X20 Y20 Z2\nG1 Z-2 F150\nG1 X80\nG0 Z50\nM30' }); setEx(l, list); }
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
    const l = { g, id: freeId('neu'), k: 'G?', t: 'G? – Neuer Befehl', d: '', p: [['', '', '']], ex: KOPF_T1 + 'G0 X20 Y20 Z2\nG1 Z-2 F150\nG1 X80\nG0 Z50\nM30',
      task: { q: '', ctx: KOPF_T1 + 'G0 X20 Y20 Z2', post: 'G0 Z50\nM30', sol: '', hint: '' }, s: '' };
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
      const r = run(e.code), bad = r.msgs.filter(m => m.lvl !== 'info' && !OK_WARN.some(re => re.test(m.text)));
      for (const m of bad.slice(0, 3)) errs.push(`${nm}, Zeile ${m.line + 1}: ${m.text}`);
      if (!r.moves.length) errs.push(`${nm}: Das Programm bewegt nichts.`);
    });
    const t = l.task || {};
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
    msgDlg('Alle Befehle prüfen', bad ? `<p>${bad} von ${B.length} Befehlen haben Probleme. Sie sind links mit <b class="et-r bad">!</b> markiert.</p>` : `<p>Alle ${B.length} Befehle sind in Ordnung: Beispiele laufen ohne Fehler, die Musterlösungen werden angenommen.</p>`);
  });

  /* ---------- Vorschau ---------- */
  const PREVURL = () => 'index.html?vorschau&t=' + Date.now() + '#befehle';
  function schedulePreview(now) { clearTimeout(tPrev); tPrev = setTimeout(() => sendPreview(true), now ? 0 : 400); }
  function sendPreview(keepScroll) {
    if (!frameOn) return;
    try { $('beFrame').contentWindow.postMessage({ type: 'pal-befehle-vorschau', befehle: B, i: sel, keepScroll: !!keepScroll }, '*'); } catch (e) { /* noch nicht bereit */ }
  }
  window.addEventListener('message', e => { if (e.data && e.data.type === 'pal-vorschau-bereit' && frameOn && e.source === $('beFrame').contentWindow) sendPreview(false); });
  $('beReload').addEventListener('click', () => { $('beFrame').src = PREVURL(); });

  /* ---------- Speichern ---------- */
  const HEAD = `/* ===== Befehle: Erklärung, Adressen, Beispiele und Übung je Befehl – AUTOMATISCH ERZEUGT, nicht von Hand bearbeiten =====
   Quelle: befehle/befehle.json (bearbeiten im Editor unter „Befehle“), erzeugt mit: python tools/befehle.py
   Aufbau eines Befehls:
     { id, g: Gruppe, k: Kurzzeichen, t: Titel, s: Kurzbeschreibung, d: ausführliche Erklärung (HTML),
       p: [[Adresse, Bedeutung, 'Pflicht' | 'optional' | 'eine davon' | ''], …], m?: Merke,
       ex: Beispielprogramm  oder  exs: [{ t, note, code }, …] (mehrere Beispiele),
       task: { q, ctx, sol, post, hint, need?: [[Muster, Meldung], …], state?: [...] } } */
`;
  const FOOT = "for (const l of LESSONS) if (l.exs && l.exs.length) l.ex = l.exs[0].code;\nif (typeof module !== 'undefined') module.exports = LESSONS;\n";
  const jsonText = () => JSON.stringify({ format: 'pal-befehle', version: 1, befehle: B }, null, 1) + '\n';
  const jsText = () => HEAD + 'const LESSONS = ' + JSON.stringify(B, null, 1) + ';\n' + FOOT;
  // Projektordner (Wurzel mit index.html) im Browser merken – gleiche Datenbank wie die gespeicherten Blöcke
  const idb = (mode, fn) => new Promise((res, rej) => {
    const o = indexedDB.open('pal-editor', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('kv');
    o.onsuccess = () => { const tx = o.result.transaction('kv', mode), r = fn(tx.objectStore('kv')); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); };
    o.onerror = () => rej(o.error);
  });
  let serverOk = null, root = null;
  async function hasServer() {
    if (serverOk !== null) return serverOk;
    serverOk = false;
    if (/^https?:$/.test(location.protocol)) try { const r = await fetch('__pal/ping', { cache: 'no-store' }); serverOk = r.ok && !!(await r.json()).pal; } catch (e) { /* kein lokaler Server */ }
    return serverOk;
  }
  async function writeFile(dir, path, text) {
    const parts = path.split('/'); let d = dir;
    for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p, { create: true });
    const w = await (await d.getFileHandle(parts[parts.length - 1], { create: true })).createWritable(); await w.write(text); await w.close();
  }
  async function pickRoot() {
    const d = await window.showDirectoryPicker({ id: 'pal-projekt', mode: 'readwrite' });
    try { await d.getFileHandle('index.html'); await d.getDirectoryHandle('js'); } catch (e) {
      msgDlg('Falscher Ordner', `<p>Im Ordner „${esc(d.name)}“ liegen kein <code>index.html</code> und kein Ordner <code>js</code>. Wähle den Projektordner <b>PAL-Fraessimulator</b> selbst.</p>`); return null;
    }
    try { await idb('readwrite', st => st.put(d, 'projektordner')); } catch (e) { /* ohne Speicher */ }
    return d;
  }
  async function getRoot(ask) {
    if (!root) try { root = await idb('readonly', st => st.get('projektordner')); } catch (e) { root = null; }
    if (root) {
      let p = await root.queryPermission({ mode: 'readwrite' });
      if (p !== 'granted' && ask) p = await root.requestPermission({ mode: 'readwrite' });
      if (p === 'granted') return root;
      if (!ask) return null;
    }
    return ask ? (root = await pickRoot()) : null;
  }
  async function save() {
    const bad = checkAll();
    if (bad && !await dlg('Probleme gefunden', `<p>${bad} Befehle haben Probleme (links mit <b class="et-r bad">!</b> markiert). Trotzdem speichern?</p>`, [{ t: 'Abbrechen', v: false }, { t: 'Trotzdem speichern', v: true, cls: 'stop' }])) return;
    try {
      if (await hasServer()) {
        const r = await fetch(JFILE, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: jsonText() });
        if (!r.ok) throw new Error(`Der lokale Server antwortet ${r.status} ${r.statusText}`);
        return done(`<p>Gespeichert in <code>${JFILE}</code>, <code>${JSFILE}</code> wurde neu erzeugt.</p>`);
      }
      if ('showDirectoryPicker' in window) {
        const v = root || await getRoot(false) ? 'ordner' : await dlg('Befehle speichern', `<p>Gespeichert werden zwei Dateien im Projektordner: <code>${JFILE}</code> (Quelle) und <code>${JSFILE}</code> (vom Simulator genutzt).</p>
          <p><b>Projektordner verbinden:</b> Den Ordner <b>PAL-Fraessimulator</b> einmal auswählen – danach speichert der Editor direkt dorthin.</p><p>Oder beide Dateien herunterladen und selbst in die Ordner legen.</p>`,
          [{ t: 'Abbrechen', v: null }, { t: 'Herunterladen', v: 'dl' }, { t: 'Ordner verbinden …', v: 'ordner', cls: 'go' }]);
        if (!v) return;
        if (v === 'ordner') {
          const d = await getRoot(true); if (!d) return;
          await writeFile(d, JFILE, jsonText()); await writeFile(d, JSFILE, jsText());
          return done(`<p>Gespeichert im Ordner „${esc(d.name)}“: <code>${JFILE}</code> und <code>${JSFILE}</code>.</p>`);
        }
      }
      download('befehle.json', jsonText()); setTimeout(() => download('lektionen.js', jsText()), 400);
      return done(`<p>Zwei Dateien wurden heruntergeladen. Lege sie in den Projektordner:</p><ul><li><code>befehle.json</code> → Ordner <code>befehle</code></li><li><code>lektionen.js</code> → Ordner <code>js/lernen</code> (vorhandene Datei ersetzen)</li></ul>`);
    } catch (e) {
      if (e.name === 'AbortError') return;
      msgDlg('Speichern nicht möglich', `<p>${esc(e.message || e)}</p>`);
    }
  }
  function done(html) {
    LESSONS.splice(0, LESSONS.length, ...clone(B).map(l => { if (l.exs && l.exs.length) l.ex = l.exs[0].code; return l; }));   // auch für den Tutorial-Editor
    dirty = false; saveDraft(); dirtyUI();
    msgDlg('Gespeichert', html + '<p>Der Simulator zeigt die Änderungen nach dem Neuladen der Seite.</p>');
  }
  $('beSave').addEventListener('click', save);
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && document.body.dataset.view === 'befehle') { e.preventDefault(); save(); } });

  /* ---------- Verwerfen, Export, Import ---------- */
  $('beRevert').addEventListener('click', async () => {
    if (dirty && !await confirmDlg('Änderungen verwerfen', 'Alle nicht gespeicherten Änderungen an den Befehlen gehen verloren. Es wird der gespeicherte Stand geladen.', 'Verwerfen')) return;
    B = LESSONS.map(strip); results = {}; dirty = false; sel = Math.min(sel, B.length - 1); saveDraft(); dirtyUI(); renderTree(); renderForm(); schedulePreview(true);
  });
  $('beExport').addEventListener('click', () => download('befehle.json', jsonText()));
  $('beImport').addEventListener('click', () => $('beFileIn').click());
  $('beFileIn').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (d.format !== 'pal-befehle' || !Array.isArray(d.befehle) || !d.befehle.length) throw new Error('keine Befehlsdatei');
      if (dirty && !await confirmDlg('Ungespeicherte Änderungen', 'Die aktuellen Änderungen werden durch die Datei ersetzt.', 'Ersetzen')) return;
      B = d.befehle; sel = 0; results = {}; changed({ now: true }); renderForm();
    } catch (er) { msgDlg('Importieren nicht möglich', `<p>„${esc(f.name)}“ ist keine gültige Befehlsdatei (${esc(er.message)}).</p>`); }
  });

  /* ---------- Hilfe (Info-Knopf in dieser Ansicht) ---------- */
  $('edInfo').addEventListener('click', () => {
    if (document.body.dataset.view === 'start') msgDlg('CNC-Lab-Editor', `<p>Auf der Startseite wählst du, was du bearbeiten willst:</p><ul><li><b>Tutorials</b> – Kurse mit Kapiteln, Info-Seiten, Aufgaben und Projekten.</li><li><b>Aufgaben-Baukasten</b> – Projektaufgaben mit Zeichnung und Musterlösung erzeugen; die Nummer trägst du im Tutorial bei einem Projekt ein.</li><li><b>Befehle</b> – alle Inhalte der Befehlsübersicht.</li></ul><p>„Start“ unten links führt jeweils zurück.</p>`);
    if (document.body.dataset.view !== 'befehle') return;
    msgDlg('Befehle bearbeiten – so funktioniert es', `
      <p><b>Links</b> stehen alle Befehle nach Gruppen. „+ Befehl“ legt einen neuen nach dem gewählten an, ↑ ↓ verschieben innerhalb der Gruppe. Die Gruppe änderst du im Formular.</p>
      <p><b>In der Mitte</b> bearbeitest du alles, was zu einem Befehl gehört: Kurzzeichen, Titel, Kurzbeschreibung, Adressen mit Angabe (Pflicht/optional), Merksatz, ein oder mehrere Beispiele, die ausführliche Erklärung für die Tutorials und eine kurze Übung.</p>
      <p><b>Rechts</b> läuft die echte Befehlsübersicht des Simulators mit deinem Stand – Beispiele lassen sich dort abspielen.</p>
      <p><b>Skizzen:</b> Die Grafik zu einem Befehl hängt an seiner Kennung und ist fest im Programm hinterlegt (<code>js/lernen/grafiken.js</code>).</p>
      <p><b>Speichern</b> schreibt <code>${JFILE}</code> und erzeugt daraus <code>${JSFILE}</code>, die der Simulator verwendet – direkt, wenn der Editor über <i>Lokal-starten</i> läuft oder der Projektordner verbunden ist, sonst als Download.</p>
      <p><b>Zwischenstand:</b> Ungespeicherte Änderungen merkt sich der Browser. „Verwerfen …“ lädt den gespeicherten Stand.</p>`);
  });

  /* ---------- Ansicht betreten ---------- */
  function enter() {
    if (!frameOn) { frameOn = true; $('beFrame').src = PREVURL(); }
    renderTree(); renderForm(); dirtyUI();
  }
  const summary = () => `${B.length} Befehle in ${groups().length} Gruppen${dirty ? ' · nicht gespeichert' : ''}`;
  return { enter, summary, dirty: () => dirty };
})();
