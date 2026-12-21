/* ===== Tutorial-Editor =====
   Bearbeitet eine Tutorialdatei (Format „pal-tutorial“) und speichert sie als JSON.
   Die Vorschau rechts ist der echte Simulator (index.html?vorschau), der das Tutorial per postMessage bekommt.
   Geprüft wird mit denselben Funktionen wie im Simulator: Musterlösungen müssen angenommen werden. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DRAFT = 'pal-editor-entwurf';
  const TYPE = { info: 'Info', aufgabe: 'Aufgabe', projekt: 'Projekt' };
  const KOPF = '%1 (TUTORIAL)\nG17 G54 G90 G94\n', KOPF_T1 = KOPF + 'T1 M6 (SCHAFTFRAESER D10)\nS3000 F300 M3\n';
  const STATES = { tool: 'Werkzeug', spindle: 'Spindel', n: 'Drehzahl', F: 'Vorschub F', coolant: 'Kühlmittel', feedMode: 'Vorschubart G94/G95', spMode: 'Drehzahlart G96/G97', dwell: 'Verweilzeit', stops: 'Programmierter Halt' };
  const uid = p => p + Math.random().toString(36).slice(2, 8);
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- Prüfumgebung wie im Simulator (Vorlage: Rohteil 100 × 80 × 20, G54 links vorne oben) ---------- */
  const MO = { x: -110, y: -45, z: -12 };
  const ti = p => ({ x: p.x + MO.x, y: p.y + MO.y, z: p.z + MO.z });
  const setup = EXAMPLES.find(e => e.id === 'vorlage').setup;
  const zero = {}; for (const k in setup.zero) zero[k] = ti(setup.zero[k]);
  const cfg = { tools: setup.tools, zero, rapid: setup.machine.rapid, tcp: ti(setup.machine.tcp), maxRpm: setup.machine.maxRpm, mo: MO };
  const run = c => PAL.run(c, cfg);
  const W0 = zero.G54;
  const opt = { tools: setup.tools, toW: p => ({ x: p.x - W0.x, y: p.y - W0.y, z: p.z - W0.z }), L: setup.stock.L, B: setup.stock.B, H: setup.stock.H };
  const fmtP = (m, p) => { const w = PAL.toWks(m.frame, p); return `X${w.x.toFixed(2)} Y${w.y.toFixed(2)} Z${w.z.toFixed(2)}`; };
  const check = (t, a) => (t.mode === 'cut' ? LCHECK.compareCut(t, a, run, opt) : LCHECK.compare(t, a, run, fmtP));

  /* ---------- Zustand ---------- */
  const empty = () => ({ format: 'pal-tutorial', version: 1, id: 'neues-tutorial', titel: 'Neues Tutorial', beschreibung: '', autor: '', kapitel: [{ id: uid('k'), t: 'Kapitel 1', steps: [] }] });
  let K = null, sel = { kind: 'kurs' }, dirty = false, fileName = '', results = {};
  try { const d = JSON.parse(localStorage.getItem(DRAFT) || 'null'); if (d && d.kurs) { K = d.kurs; fileName = d.file || ''; dirty = !!d.dirty; } } catch (e) { /* ohne Speicher */ }
  if (!K) K = empty();
  /* Seiteninhalt immer als Blöcke bearbeiten (ältere Dateien: d + cmds) */
  function normalize(k) {
    for (const c of k.kapitel || []) for (const st of c.steps || []) {
      if (!Array.isArray(st.blocks)) st.blocks = BLOCKS.fromLegacy(st);
      delete st.d; delete st.cmds; delete st.demo;
    }
    return k;
  }
  normalize(K);

  const slug = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'tutorial';
  const fileOf = () => `${slug(K.id)}.json`;
  const curStep = () => (sel.kind === 'step' ? K.kapitel[sel.ci].steps[sel.si] : null);
  const curCh = () => (sel.kind === 'kurs' ? null : K.kapitel[sel.ci]);
  function flatIndex() {
    let n = 0;
    for (let ci = 0; ci < K.kapitel.length; ci++) {
      for (let si = 0; si < K.kapitel[ci].steps.length; si++) {
        if (sel.kind === 'step' && sel.ci === ci && sel.si === si) return n;
        if (sel.kind === 'kap' && sel.ci === ci) return n;
        n++;
      }
    }
    return 0;
  }

  /* ---------- Speichern im Browser (Entwurf) und Vorschau ---------- */
  let tDraft = 0, tPrev = 0;
  function changed(opts = {}) {
    dirty = true; setDirtyUI();
    clearTimeout(tDraft); tDraft = setTimeout(saveDraft, 400);
    if (!opts.noTree) renderTree();
    schedulePreview();
  }
  function saveDraft() { try { localStorage.setItem(DRAFT, JSON.stringify({ kurs: K, file: fileName, dirty })); } catch (e) { /* ohne Speicher */ } }
  function schedulePreview(now) { clearTimeout(tPrev); tPrev = setTimeout(sendPreview, now ? 0 : 500); }
  /* Vorschau: eingebettet (iframe) oder abgetrennt (eigenes Fenster, z. B. auf dem zweiten Bildschirm) */
  const PREVURL = () => 'index.html?vorschau&t=' + Date.now() + '#tutorial';
  const WINKEY = 'pal-editor-vorschaufenster';
  let POP = null, popTimer = 0;
  const detached = () => !!(POP && !POP.closed);
  function sendPreview() {
    const msg = { type: 'pal-tutorial-vorschau', kurs: K, i: flatIndex() };
    try { if (detached()) POP.postMessage(msg, '*'); else $('edFrame').contentWindow.postMessage(msg, '*'); } catch (e) { /* Vorschau nicht bereit */ }
  }
  window.addEventListener('message', e => { if (e.data && e.data.type === 'pal-vorschau-bereit') sendPreview(); });
  function setInline(on) { $('edMain').classList.toggle('noprev', !on); }
  function rememberPos() {
    try { localStorage.setItem(WINKEY, JSON.stringify({ x: POP.screenX, y: POP.screenY, w: POP.outerWidth, h: POP.outerHeight })); } catch (e) { /* fremder Ursprung (file://) */ }
  }
  function detach() {
    if (detached()) { POP.focus(); return; }
    let g = null; try { g = JSON.parse(localStorage.getItem(WINKEY)); } catch (e) { /* keine Position */ }
    const f = g && g.w ? `popup,left=${g.x},top=${g.y},width=${g.w},height=${g.h}` : `popup,width=${Math.min(1100, screen.availWidth)},height=${screen.availHeight}`;
    POP = window.open(PREVURL(), 'pal-tutorial-vorschau', f);
    if (!POP) { msgDlg('Vorschau abtrennen', '<p>Der Browser hat das Fenster blockiert. Erlaube Pop-ups für diese Seite und klicke noch einmal auf „Abtrennen“.</p>'); return; }
    $('edFrame').src = 'about:blank';
    setInline(false);
    clearInterval(popTimer);
    popTimer = setInterval(() => { if (!detached()) reattach(); else rememberPos(); }, 1000);
  }
  function reattach() {
    clearInterval(popTimer); POP = null;
    $('edFrame').src = PREVURL(); setInline(true);
  }
  $('edDetach').addEventListener('click', detach);
  $('edReload').addEventListener('click', () => { if (detached()) POP.location.href = PREVURL(); else $('edFrame').src = PREVURL(); });
  window.addEventListener('pagehide', () => { if (detached()) POP.close(); });

  /* ---------- Baum ---------- */
  function renderTree() {
    const r = id => results[id];
    let h = `<button class="et et-kurs" type="button" data-k="kurs" aria-current="${sel.kind === 'kurs'}"><span class="et-t">${esc(K.titel || 'Tutorial')}</span><span class="et-m">${esc(fileOf())}</span></button>`;
    K.kapitel.forEach((ch, ci) => {
      h += `<button class="et et-ch" type="button" data-k="kap" data-ci="${ci}" aria-current="${sel.kind === 'kap' && sel.ci === ci}"><span class="et-n">${ci + 1}.</span><span class="et-t">${esc(ch.t || 'Kapitel')}</span><span class="et-m">${ch.steps.length}</span></button>`;
      ch.steps.forEach((s, si) => {
        const st = r(s.id);
        h += `<button class="et et-st" type="button" data-k="step" data-ci="${ci}" data-si="${si}" aria-current="${sel.kind === 'step' && sel.ci === ci && sel.si === si}">
          <span class="kt kt-${s.type}">${TYPE[s.type]}</span><span class="et-t">${esc(s.t || '(ohne Titel)')}</span>${st ? `<span class="et-r ${st.ok ? 'ok' : 'bad'}" title="${esc(st.ok ? 'geprüft' : st.errs.join(' / '))}">${st.ok ? '✓' : '!'}</span>` : ''}</button>`;
      });
    });
    $('edTree').innerHTML = h;
    setDirtyUI();
  }
  $('edTree').addEventListener('click', e => {
    const b = e.target.closest('.et'); if (!b) return;
    sel = { kind: b.dataset.k, ci: +b.dataset.ci, si: +b.dataset.si };
    renderTree(); renderForm(); schedulePreview(true);
  });

  /* ---------- Aufgabe aus dem Baukasten in einen Schritt übernehmen ---------- */
  function applyGen(s, t) {
    const st = BAUKASTEN.toStep(t);
    s.type = 'projekt'; s.t = st.t; s.task = st.task; s.zeichnung = st.zeichnung; s.ref = st.ref; s.gen = st.gen;
    if (s.blocks && s.blocks.length === 1 && s.blocks[0].type === 'text' && /^<p>(Text)?<\/p>$/.test(String(s.blocks[0].html).trim())) s.blocks = [];   // Platzhalter des neuen Schritts
    delete results[s.id];
  }
  // aus der Ansicht „Aufgaben-Baukasten“: in den gewählten Projekt-Schritt oder als neues Projekt
  async function takeGen(code) {
    let t; try { t = BAUKASTEN.make(code); } catch (e) { msgDlg('Übernehmen nicht möglich', `<p>${esc(e.message)}</p>`); return false; }
    const s = curStep(), isProj = s && s.type === 'projekt';
    const where = sel.kind === 'step' ? `Kapitel ${sel.ci + 1}, nach „${esc(s.t)}“` : sel.kind === 'kap' ? `am Ende von Kapitel ${sel.ci + 1}` : 'am Ende des letzten Kapitels';
    const v = await dlg('In Tutorial übernehmen', `<p>Aufgabe <b>${esc(t.code)}</b> ins Tutorial „${esc(K.titel || 'Tutorial')}“ übernehmen:</p>
      <ul><li><b>Neues Projekt</b> – ${where}</li>${isProj ? `<li><b>Gewähltes Projekt ersetzen</b> – „${esc(s.t)}“ (Aufgabe, Musterlösung und Zeichnung)</li>` : ''}</ul>`,
      [{ t: 'Abbrechen', v: null }, ...(isProj ? [{ t: 'Projekt ersetzen', v: 'ersetzen' }] : []), { t: 'Neues Projekt', v: 'neu', cls: 'go' }]);
    if (!v) return false;
    if (v === 'ersetzen') applyGen(s, t);
    else {
      if (!K.kapitel.length) K.kapitel.push({ id: uid('k'), t: 'Kapitel 1', steps: [] });
      const ci = sel.kind === 'kurs' ? K.kapitel.length - 1 : sel.ci;
      const si = sel.kind === 'step' ? sel.si + 1 : K.kapitel[ci].steps.length;
      const ns = newStep('projekt'); applyGen(ns, t);
      K.kapitel[ci].steps.splice(si, 0, ns); sel = { kind: 'step', ci, si };
    }
    changed(); renderForm(); showView('tutorial');
    return true;
  }

  /* ---------- Hinzufügen, verschieben, löschen ---------- */
  function newStep(type) {
    const s = { id: uid('s'), type, t: type === 'info' ? 'Neue Erklärung' : type === 'aufgabe' ? 'Neue Aufgabe' : 'Projekt: Neues Werkstück', blocks: [BLOCKS.make('text')] };
    if (type === 'aufgabe') { s.ref = []; s.task = { q: 'Fräse mit G1 eine Nut nach rechts bis X80.', ctx: KOPF_T1 + 'G0 X20 Y40 Z2\nG1 Z-2 F150\nF300', sol: 'G1 X80', post: 'G0 Z50\nM30', hint: '', need: [] }; }
    if (type === 'projekt') { s.ref = []; s.zeichnung = { dims: [], notes: [] }; s.task = { mode: 'cut', q: 'Schreibe das Programm nach der Zeichnung.', ctx: KOPF_T1, sol: 'G0 X20 Y40 Z2\nG1 Z-2 F150\nG1 X80 F300\nG0 Z50\nM30', hint: '', need: [['\\bM30\\b', 'Das Programm muss mit M30 enden.']] }; }
    return s;
  }
  $('edAddCh').addEventListener('click', () => {
    const at = sel.kind === 'kurs' ? K.kapitel.length : sel.ci + 1;
    K.kapitel.splice(at, 0, { id: uid('k'), t: `Kapitel ${at + 1}`, steps: [] });
    sel = { kind: 'kap', ci: at }; changed(); renderForm();
  });
  for (const b of document.querySelectorAll('[data-add]')) b.addEventListener('click', () => {
    if (!K.kapitel.length) K.kapitel.push({ id: uid('k'), t: 'Kapitel 1', steps: [] });
    const ci = sel.kind === 'kurs' ? K.kapitel.length - 1 : sel.ci;
    const si = sel.kind === 'step' ? sel.si + 1 : K.kapitel[ci].steps.length;
    K.kapitel[ci].steps.splice(si, 0, newStep(b.dataset.add));
    sel = { kind: 'step', ci, si }; changed(); renderForm();
    const f = $('edForm').querySelector('[data-f="t"]'); if (f) { f.focus(); f.select(); }
  });
  function move(d) {
    if (sel.kind === 'kap') {
      const j = sel.ci + d; if (j < 0 || j >= K.kapitel.length) return;
      const [c] = K.kapitel.splice(sel.ci, 1); K.kapitel.splice(j, 0, c); sel.ci = j;
    } else if (sel.kind === 'step') {
      const ch = K.kapitel[sel.ci], j = sel.si + d;
      if (j >= 0 && j < ch.steps.length) { const [s] = ch.steps.splice(sel.si, 1); ch.steps.splice(j, 0, s); sel.si = j; }
      else if (j < 0 && sel.ci > 0) { const [s] = ch.steps.splice(sel.si, 1); K.kapitel[sel.ci - 1].steps.push(s); sel.ci--; sel.si = K.kapitel[sel.ci].steps.length - 1; }
      else if (j >= ch.steps.length && sel.ci < K.kapitel.length - 1) { const [s] = ch.steps.splice(sel.si, 1); K.kapitel[sel.ci + 1].steps.unshift(s); sel.ci++; sel.si = 0; }
      else return;
    } else return;
    changed(); renderForm();
  }
  $('edUp').addEventListener('click', () => move(-1));
  $('edDown').addEventListener('click', () => move(1));
  $('edDup').addEventListener('click', () => {
    if (sel.kind === 'step') { const s = clone(curStep()); s.id = uid('s'); s.t += ' (Kopie)'; K.kapitel[sel.ci].steps.splice(sel.si + 1, 0, s); sel.si++; }
    else if (sel.kind === 'kap') { const c = clone(curCh()); c.id = uid('k'); c.t += ' (Kopie)'; c.steps.forEach(s => { s.id = uid('s'); }); K.kapitel.splice(sel.ci + 1, 0, c); sel.ci++; }
    else return;
    changed(); renderForm();
  });
  $('edDel').addEventListener('click', async () => {
    if (sel.kind === 'step') {
      if (!await confirmDlg('Schritt löschen', `„${esc(curStep().t)}“ wird gelöscht.`, 'Löschen')) return;
      K.kapitel[sel.ci].steps.splice(sel.si, 1);
      sel = K.kapitel[sel.ci].steps.length ? { kind: 'step', ci: sel.ci, si: Math.max(0, sel.si - 1) } : { kind: 'kap', ci: sel.ci };
    } else if (sel.kind === 'kap') {
      const c = curCh();
      if (!await confirmDlg('Kapitel löschen', `Das Kapitel „${esc(c.t)}“ mit ${c.steps.length} Schritten wird gelöscht.`, 'Löschen')) return;
      K.kapitel.splice(sel.ci, 1);
      sel = K.kapitel.length ? { kind: 'kap', ci: Math.max(0, sel.ci - 1) } : { kind: 'kurs' };
    } else return;
    changed(); renderForm();
  });

  /* ---------- Formular ---------- */
  const field = (label, html, hint = '') => `<div class="ef"><label class="ef-l">${label}</label>${html}${hint ? `<div class="ef-h">${hint}</div>` : ''}</div>`;
  const inp = (f, v, ph = '') => `<input class="ef-i" type="text" data-f="${f}" value="${esc(v)}" placeholder="${esc(ph)}">`;
  const area = (f, v, rows, cls = '', ph = '') => `<textarea class="ef-a ${cls}" data-f="${f}" rows="${rows}" spellcheck="${cls ? 'false' : 'true'}" placeholder="${esc(ph)}">${esc(v)}</textarea>`;
  const lessonOpts = () => {
    const g = {}; LESSONS.forEach(l => { (g[l.g] = g[l.g] || []).push(l); });
    return '<option value="">+ Befehl hinzufügen…</option>' + Object.entries(g).map(([n, ls]) => `<optgroup label="${esc(n)}">${ls.map(l => `<option value="${l.id}">${esc(l.k)} – ${esc(l.t.includes(' – ') ? l.t.split(' – ').slice(1).join(' – ') : l.t)}</option>`).join('')}</optgroup>`).join('');
  };
  const chips = (f, ids) => `<div class="ef-chips" data-chips="${f}">${(ids || []).map(id => { const l = LESSONS.find(x => x.id === id); return `<span class="chipx">${esc(l ? l.k : id + ' (unbekannt)')}<button type="button" data-rm="${id}" aria-label="entfernen">×</button></span>`; }).join('')}<select class="ef-sel" data-add-chip="${f}">${lessonOpts()}</select></div>`;
  /* ---------- Texteditor (WYSIWYG): bearbeitet direkt das, was die Schüler sehen ---------- */
  const TB = [['b', '<b>F</b>', 'Fett (Strg+B)'], ['i', '<i>K</i>', 'Kursiv (Strg+I)'], ['code', '<code>G1</code>', 'Befehl / Code'], ['sub', 'x<sub>2</sub>', 'tiefgestellt (z. B. v<sub>c</sub>)'], ['ul', '• Liste', 'Aufzählung'], ['ol', '1. Liste', 'nummerierte Liste'], ['clear', '⌫ Format', 'Formatierung entfernen']];
  const tbar = (src = true) => `<div class="ef-tb">${TB.filter(([k]) => src || !['ul', 'ol'].includes(k)).map(([k, t, ti]) => `<button type="button" class="ef-tbb" data-wys="${k}" title="${ti}">${t}</button>`).join('')}${src ? '<button type="button" class="ef-tbb ef-src" data-wys="src" title="HTML-Quelltext anzeigen / bearbeiten" aria-pressed="false">&lt;/&gt;</button>' : ''}</div>`;
  const wys = (f, html, cls = '', ph = '') => `<div class="ef-wys ${cls}" contenteditable="true" data-wys-f="${f}" data-ph="${esc(ph)}" spellcheck="true">${html || ''}</div>`;
  // erlaubtes HTML: was die Tutorialseiten darstellen können; alles andere wird entfernt
  const KEEP = new Set(['P', 'B', 'I', 'CODE', 'SUB', 'SUP', 'UL', 'OL', 'LI', 'BR', 'TABLE', 'TBODY', 'THEAD', 'TR', 'TD', 'TH', 'H4', 'DIV']);
  const MAP = { STRONG: 'B', EM: 'I', H1: 'H4', H2: 'H4', H3: 'H4', H5: 'H4', H6: 'H4', TT: 'CODE' };
  function cleanHtml(html, inline) {
    const box = document.createElement('div'); box.innerHTML = html;
    const walk = el => {
      for (const n of [...el.childNodes]) {
        if (n.nodeType === 8) { n.remove(); continue; }
        if (n.nodeType !== 1) continue;
        let t = MAP[n.tagName] || n.tagName;
        if (inline && !['B', 'I', 'CODE', 'SUB', 'SUP', 'BR'].includes(t)) t = 'UNWRAP';
        if (t === 'DIV' && !n.classList.contains('lmerk')) t = inline ? 'UNWRAP' : 'P';
        if (!KEEP.has(t) || t === 'UNWRAP') { walk(n); n.replaceWith(...n.childNodes); continue; }
        let m = n;
        if (t !== n.tagName) { m = document.createElement(t); m.append(...n.childNodes); n.replaceWith(m); }
        const cls = m.getAttribute('class');
        for (const a of [...m.attributes]) m.removeAttribute(a.name);
        if (cls && /^(lmerk|kform|lpar|kdet-h|zk)$/.test(cls)) m.setAttribute('class', cls);
        walk(m);
      }
    };
    walk(box);
    return box.innerHTML.replace(/<p><\/p>|<p><br><\/p>/g, '').replace(/(<br>)+$/, '').replace(/&nbsp;/g, ' ').trim();
  }
  function wysCmd(k, box) {
    box.focus();
    const sel = getSelection();
    if (k === 'b') document.execCommand('bold');
    else if (k === 'i') document.execCommand('italic');
    else if (k === 'sub') document.execCommand('subscript');
    else if (k === 'ul') document.execCommand('insertUnorderedList');
    else if (k === 'ol') document.execCommand('insertOrderedList');
    else if (k === 'clear') { document.execCommand('removeFormat'); const c = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement).closest('code'); if (c && box.contains(c)) c.replaceWith(...c.childNodes); }
    else if (k === 'code') {
      const n = sel.anchorNode, c = n && (n.nodeType === 1 ? n : n.parentElement).closest('code');
      if (c && box.contains(c)) c.replaceWith(...c.childNodes);                     // Code wieder aufheben
      else { const t = sel.toString() || 'G1'; document.execCommand('insertHTML', false, `<code>${esc(t)}</code>&#8203;`); }
    }
    box.dispatchEvent(new Event('input', { bubbles: true }));
  }

  const lessonSel = (attr, cur, first) => `<select class="ef-sel" ${attr}>${first ? `<option value="">${first}</option>` : ''}${lessonOpts().replace(/^<option value="">[^<]*<\/option>/, '').replace(`value="${cur}"`, `value="${cur}" selected`)}</select>`;

  /* ---------- Seiteninhalt: Blöcke ---------- */
  const BICON = { ueberschrift: 'H', text: '¶', merke: '!', formel: 'ƒ', tabelle: '▦', bild: '🖼', erklaerung: '≡', befehl: '⌘', programm: '▶', gespeichert: '★' };
  function blockBody(b, i) {
    const bf = (f, v, rows, cls = '', ph = '') => `<textarea class="ef-a ${cls}" data-bf="${f}" rows="${rows}" spellcheck="${cls ? 'false' : 'true'}" placeholder="${esc(ph)}">${esc(v)}</textarea>`;
    switch (b.type) {
      case 'ueberschrift': return `<div class="bk-row"><input class="ef-i" data-bf="text" value="${esc(b.text)}"><div class="seg seg-s">${[['titel', 'Zwischentitel'], ['abschnitt', 'Abschnitt']].map(([k, t]) => `<button type="button" data-bstil="${k}" aria-pressed="${(b.stil || 'titel') === k}">${t}</button>`).join('')}</div></div>`;
      case 'text': return tbar() + wys('html', b.html, 'lbody', 'Text schreiben …') + bf('html', b.html, Math.min(14, Math.max(3, String(b.html || '').split('\n').length + 1)), 'ef-html ef-srcarea');
      case 'merke': return tbar(false) + `<div class="lmerk ef-merke"><b>Merke:</b> ${wys('text', b.text, 'ef-inline', 'Merksatz schreiben …')}</div>`;
      case 'formel': return tbar(false) + wys('text', b.text, 'kform ef-inline', 'z. B. n = vc · 1000 / (π · d)');
      case 'tabelle': return `<div class="bk-tab">${(b.rows || []).map((r, ri) => `<div class="bk-tr"><input class="ef-i ef-mono" data-brow="${ri}" data-bcol="0" value="${esc(r[0])}" placeholder="z. B. G1"><input class="ef-i" data-brow="${ri}" data-bcol="1" value="${esc(r[1])}" placeholder="Bedeutung"><button type="button" class="btn" data-brow-rm="${ri}" aria-label="Zeile entfernen">×</button></div>`).join('')}</div><button type="button" class="btn ef-add" data-brow-add>+ Zeile</button>`;
      case 'bild': return `<div class="bk-img">
          <button type="button" class="bk-bild-v${b.src ? '' : ' leer'}" data-bbild title="Bild wählen oder hierher ziehen">${b.src ? `<img src="${esc(b.src)}" alt="">` : '<span>Bild wählen …<br><small>oder hierher ziehen bzw. mit Strg+V einfügen</small></span>'}</button>
          <div class="bk-bild-f">
            <div class="bk-row"><button type="button" class="btn" data-bbild>${b.src ? 'Anderes Bild …' : 'Bild wählen …'}</button><div class="seg seg-s">${[['voll', 'ganze Breite'], ['halb', 'halbe'], ['drittel', 'ein Drittel']].map(([k, t]) => `<button type="button" data-bbreite="${k}" aria-pressed="${(b.breite || 'voll') === k}">${t}</button>`).join('')}</div></div>
            <input class="ef-i" data-bf="unter" value="${esc(b.unter)}" placeholder="Bildunterschrift (optional)">
            <input class="ef-i" data-bf="alt" value="${esc(b.alt)}" placeholder="Beschreibung für Screenreader, z. B. Schaftfräser beim Eintauchen">
            <div class="ef-h">Das Bild wird verkleinert (höchstens 1400 Pixel) und direkt im Tutorial gespeichert – es braucht keine eigene Datei.${b.src ? ` Größe: ${Math.round(b.src.length * 0.75 / 1024)} KB.` : ''}</div>
          </div></div>`;
      case 'erklaerung': return `<div class="bk-row">${lessonSel('data-bles', b.id, '– Befehl wählen –')}<input class="ef-i" data-bf="titel" value="${esc(b.titel)}" placeholder="Überschrift"></div>
        ${tbar()}${wys('html', b.html, 'lbody')}${bf('html', b.html, Math.min(14, Math.max(4, String(b.html || '').split('\n').length + 2)), 'ef-html ef-srcarea')}
        <div class="ef-h">Eigene Kopie – Änderungen gelten nur für dieses Tutorial, nicht für die Befehlsübersicht.${b.id ? ' <button type="button" class="linkbtn" data-borig>Originaltext wiederherstellen</button>' : ''}</div>`;
      case 'programm': return `<div class="bk-row"><input class="ef-i" data-bf="titel" value="${esc(b.titel)}" placeholder="Titel, z. B. Nut fräsen"></div>
        ${bf('code', b.code, Math.min(16, Math.max(6, String(b.code || '').split('\n').length + 1)), 'ef-code', 'Programm …')}
        <div class="ef-states"><label><input type="checkbox" data-bchk="zeigen" ${b.zeigen ? 'checked' : ''}> Code auf der Seite zeigen (mit „Abspielen“)</label><label><input type="checkbox" data-bchk="auto" ${b.auto ? 'checked' : ''}> beim Öffnen der Seite in der Vorschau abspielen</label></div>
        <div class="ef-h">Rohteil 100 × 80 × 20, G54 links vorne oben. Automatisch abgespielt wird nur auf Info-Seiten (bei Aufgaben zeigt die Vorschau das Ziel). <button type="button" class="linkbtn" data-bprogkopf>Programmkopf einfügen</button></div>`;
      case 'befehl': return `${lessonSel('data-bles', b.id, '– Befehl wählen –')}<div class="ef-h">Erscheint genau wie in der Befehlsübersicht: Kurzbeschreibung, Adressen, Grafik, Merke und Beispielcode zum Abspielen. Wird immer aktuell aus der Befehlsübersicht übernommen.</div>`;
    }
    return '';
  }
  function blocksHtml(s) {
    const B = s.blocks || (s.blocks = []);
    const sub = b => (b.type === 'befehl' || b.type === 'erklaerung') && b.id ? (LESSONS.find(l => l.id === b.id) || {}).k || b.id : '';
    return `<h3 class="ef-sec">Seiteninhalt</h3><div class="bk-sec">
      <div class="bk-pal" role="toolbar" aria-label="Block einfügen"><span class="bk-pal-l">Einfügen:</span>
        ${['ueberschrift', 'text', 'merke', 'formel', 'tabelle', 'bild', 'programm'].map(t => `<button type="button" class="bk-add" data-badd="${t}"><span>${BICON[t]}</span>${BLOCKS.TYPES[t]}</button>`).join('')}
        <select class="ef-sel bk-addsel" data-badd-sel="befehl">${lessonOpts().replace('+ Befehl hinzufügen…', '⌘ Befehl aus der Befehlsübersicht…')}</select>
        <select class="ef-sel bk-addsel" data-badd-sel="erklaerung" title="Fügt die ausführliche Erklärung eines Befehls als eigene, bearbeitbare Kopie ein">${lessonOpts().replace('+ Befehl hinzufügen…', '≡ Ausführliche Erklärung…')}</select>
        <select class="ef-sel bk-addsel bk-savedsel" data-bsaved>${savedOpts()}</select>
      </div>
      <div class="bk-list">${B.length ? B.map((b, i) => `<div class="bk bk-${b.type}" data-bi="${i}">
        <div class="bk-h"><span class="bk-ic">${BICON[b.type] || '?'}</span><span class="bk-t">${esc(BLOCKS.TYPES[b.type] || b.type)}</span><span class="bk-sub">${esc(sub(b))}</span>
          <button type="button" class="bk-b" data-bmv="-1" ${i ? '' : 'disabled'} title="nach oben" aria-label="nach oben">↑</button><button type="button" class="bk-b" data-bmv="1" ${i < B.length - 1 ? '' : 'disabled'} title="nach unten" aria-label="nach unten">↓</button><button type="button" class="bk-b" data-bsave title="Block speichern – danach oben unter „Gespeicherte Blöcke“ wählbar" aria-label="Block speichern">★</button><button type="button" class="bk-b" data-bdup title="duplizieren" aria-label="duplizieren">⧉</button><button type="button" class="bk-b bk-del" data-brm title="entfernen" aria-label="entfernen">✕</button></div>
        <div class="bk-body">${blockBody(b, i)}</div></div>`).join('') : '<div class="bk-empty">Noch kein Inhalt. Füge oben Blöcke ein – sie erscheinen auf der Seite in dieser Reihenfolge.</div>'}</div></div>`;
  }
  /* ---------- Gespeicherte Blöcke (Bausteine) als Datei bausteine/bausteine.json im Projektordner ----------
     Ablage, je nachdem wie der Editor geöffnet ist:
       server  – über Lokal-starten (lokal-server.py): Lesen und Schreiben automatisch
       ordner  – per Doppelklick in Chrome/Edge: Projektordner einmal verbinden, danach automatisch
       browser – sonst (oder bis der Ordner verbunden ist): im Browser */
  const SAVED = 'pal-editor-bausteine', BDIR = 'bausteine', BNAME = 'bausteine.json', BFILE = `${BDIR}/${BNAME}`;
  let SV = [], svMode = 'browser', dirH = null, svErr = '';
  const valid = a => (Array.isArray(a) ? a : []).filter(e => e && e.name && e.block && BLOCKS.TYPES[e.block.type]);
  const parseSV = t => { try { const d = JSON.parse(t); return valid(Array.isArray(d) ? d : d.bausteine); } catch (e) { return []; } };
  const fileText = () => JSON.stringify({ format: 'pal-bausteine', version: 1, bausteine: SV }, null, 1) + '\n';
  const localSV = () => { try { return parseSV(localStorage.getItem(SAVED) || '[]'); } catch (e) { return []; } };
  const canFS = 'showDirectoryPicker' in window;
  // Ordner-Zugriff im Browser merken (IndexedDB)
  const idb = (mode, fn) => new Promise((res, rej) => {
    const o = indexedDB.open('pal-editor', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('kv');
    o.onsuccess = () => { const tx = o.result.transaction('kv', mode), r = fn(tx.objectStore('kv')); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); };
    o.onerror = () => rej(o.error);
  });
  const idbGet = k => idb('readonly', st => st.get(k)).catch(() => null);
  const idbSet = (k, v) => idb('readwrite', st => st.put(v, k)).catch(() => null);
  async function bdir(create) {
    if (dirH.name === BDIR) return dirH;
    return dirH.getDirectoryHandle(BDIR, { create });
  }
  async function readFolder() {
    try { const f = await (await (await bdir(false)).getFileHandle(BNAME)).getFile(); return parseSV(await f.text()); } catch (e) { return []; }
  }
  async function writeSV() {
    svErr = '';
    try {
      if (svMode === 'server') {
        const r = await fetch(BFILE, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: fileText() });
        if (!r.ok) throw new Error(`Server antwortet ${r.status}`);
      } else if (svMode === 'ordner') {
        const w = await (await (await bdir(true)).getFileHandle(BNAME, { create: true })).createWritable();
        await w.write(fileText()); await w.close();
      } else localStorage.setItem(SAVED, JSON.stringify(SV));
      return true;
    } catch (e) { svErr = String(e.message || e); return false; }
  }
  // Blöcke, die früher nur im Browser lagen, in die Datei übernehmen
  async function mergeLocal() {
    const old = localSV(); if (!old.length) return;
    for (const x of old) if (!SV.some(y => y.name === x.name)) SV.push(x);
    if (await writeSV()) try { localStorage.removeItem(SAVED); } catch (e) { /* egal */ }
  }
  async function svInit() {
    if (/^https?:$/.test(location.protocol)) {
      try {
        const r = await fetch('__pal/ping', { cache: 'no-store' });
        if (r.ok && (await r.json()).pal) {
          svMode = 'server';
          const f = await fetch(BFILE, { cache: 'no-store' });
          SV = f.ok ? parseSV(await f.text()) : [];
          await mergeLocal(); return;
        }
      } catch (e) { /* kein lokaler Server */ }
    }
    if (canFS) {
      const h = await idbGet('ordner');
      if (h) {
        dirH = h;
        if (await h.queryPermission({ mode: 'readwrite' }) === 'granted') { svMode = 'ordner'; SV = await readFolder(); await mergeLocal(); return; }
        svMode = 'wartet';
      }
    }
    SV = localSV();
  }
  async function connectFolder() {
    try {
      if (!dirH || svMode !== 'wartet') {
        dirH = await window.showDirectoryPicker({ id: 'pal-projekt', mode: 'readwrite' });
        if (dirH.name !== BDIR) {
          let ok = false; try { await dirH.getFileHandle('editor.html'); ok = true; } catch (e) { /* anderer Ordner */ }
          if (!ok && !await confirmDlg('Ordner prüfen', `Im Ordner „${esc(dirH.name)}“ liegt kein <code>editor.html</code>. Gemeint ist der Projektordner <b>PAL-Fraessimulator</b>. Trotzdem diesen Ordner verwenden?`, 'Verwenden')) return;
        }
        await idbSet('ordner', dirH);
      } else if (await dirH.requestPermission({ mode: 'readwrite' }) !== 'granted') return;
      svMode = 'ordner';
      const fromFile = await readFolder();
      for (const x of SV) if (!fromFile.some(y => y.name === x.name)) fromFile.push(x);
      SV = fromFile;
      if (await writeSV()) try { localStorage.removeItem(SAVED); } catch (e) { /* egal */ }
    } catch (e) { if (e.name !== 'AbortError') msgDlg('Ordner verbinden', `<p>Das hat nicht geklappt: ${esc(e.message || e)}</p>`); }
    if (sel.kind === 'step') renderForm();
  }
  const whereTxt = () => svMode === 'server' ? `Datei <code>${BFILE}</code> im Projektordner (wird automatisch gespeichert)`
    : svMode === 'ordner' ? `Datei <code>${BFILE}</code> im Ordner „${esc(dirH.name)}“ (wird automatisch gespeichert)`
    : svMode === 'wartet' ? `Ordner „${esc(dirH.name)}“ – der Browser braucht noch einmal deine Erlaubnis`
    : 'nur in diesem Browser – starte den Editor über <code>Lokal-starten</code> oder verbinde den Projektordner, dann landen sie als Datei im Ordner';
  const loadSaved = () => SV;
  async function storeSaved(a) {
    SV = a;
    if (!await writeSV()) { msgDlg('Speichern nicht möglich', `<p>Die gespeicherten Blöcke konnten nicht geschrieben werden: ${esc(svErr)}</p>`); return false; }
    return true;
  }
  function savedOpts() {
    const a = loadSaved();
    const link = svMode === 'wartet' ? '<option value="__ordner">📁 Zugriff auf den Ordner erlauben …</option>'
      : svMode === 'browser' && canFS && location.protocol === 'file:' ? '<option value="__ordner">📁 Projektordner verbinden (als Datei speichern) …</option>' : '';
    if (!a.length) return `<option value="">★ Gespeicherte Blöcke (noch keine)</option>${link}`;
    const g = {}; a.forEach((e, i) => { (g[e.block.type] = g[e.block.type] || []).push([e, i]); });
    return '<option value="">★ Gespeicherte Blöcke…</option>' + Object.entries(g).map(([t, es]) => `<optgroup label="${esc(BLOCKS.TYPES[t])}">${es.map(([e, i]) => `<option value="${i}">${esc(e.name)}</option>`).join('')}</optgroup>`).join('') + '<option value="__verwalten">Verwalten …</option>' + link;
  }
  const blockLabel = b => {
    const l = b.id ? LESSONS.find(x => x.id === b.id) : null;
    const txt = b.titel || b.text || (l && l.k) || String(b.html || b.code || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return `${BLOCKS.TYPES[b.type]}${txt ? ': ' + txt.slice(0, 40) : ''}`;
  };
  async function saveBlock(bl) {
    const v = await dlg('Block speichern', `<p>Unter diesem Namen erscheint der Block oben bei „★ Gespeicherte Blöcke“ und kann in jede Seite eingefügt werden.</p><input class="ef-i" id="edSaveName" value="${esc(blockLabel(bl))}"><p class="ef-h">Ablage: ${whereTxt()}.</p>`, [{ t: 'Abbrechen', v: false }, { t: 'Speichern', v: true, cls: 'go' }]);
    const name = ($('edSaveName') || {}).value; if (!v || !name || !name.trim()) return;
    const a = loadSaved().slice(), i = a.findIndex(e => e.name === name.trim());
    if (i >= 0 && !await confirmDlg('Name schon vergeben', `Ein gespeicherter Block „${esc(name.trim())}“ existiert schon. Ersetzen?`, 'Ersetzen')) return;
    const e = { name: name.trim(), block: clone(bl), t: Date.now() };
    if (i >= 0) a[i] = e; else a.push(e);
    await storeSaved(a);
    renderForm();
  }
  function manageSaved() {
    const body = () => { const a = loadSaved(); return `<p>Ablage: ${whereTxt()}.</p>
      ${a.length ? `<div class="sv-list">${a.map((e, i) => `<div class="sv-row"><span class="bk-ic">${BICON[e.block.type] || '?'}</span><span class="sv-n">${esc(e.name)}</span><span class="sv-t">${esc(BLOCKS.TYPES[e.block.type])}</span><button type="button" class="bk-b bk-del" data-sdel="${i}" title="löschen" aria-label="löschen">✕</button></div>`).join('')}</div>` : '<p><i>Keine gespeicherten Blöcke.</i></p>'}`; };
    const B = $('edDlgB');
    const onClick = async e => {
      const b = e.target.closest('[data-sdel]'); if (!b) return;
      const a = loadSaved().slice(); a.splice(+b.dataset.sdel, 1); await storeSaved(a); B.innerHTML = body();
    };
    B.addEventListener('click', onClick);
    dlg('Gespeicherte Blöcke', body(), [{ t: 'Schließen', v: true, cls: 'go' }]).then(() => { B.removeEventListener('click', onClick); if (sel.kind === 'step') renderForm(); });
  }
  let focusBlock = -1;
  function addBlock(type, id) {
    const s = curStep(), b = BLOCKS.make(type, id); if (!b) return;
    s.blocks.push(b); focusBlock = s.blocks.length - 1;
    changed({ noTree: true }); renderForm();
  }
  const needOf = re => { const m = /^\\b([A-Z0-9.]+)\\b$/.exec(re); return m ? m[1] : null; };

  function renderForm() {
    let h = '', head = '', info = '';
    if (sel.kind === 'kurs') {
      head = 'Tutorial';
      h += field('Titel', inp('k.titel', K.titel), 'So erscheint das Tutorial in der Auswahl der Schüler.');
      h += field('Dateiname / Kennung', inp('k.id', K.id), `Gespeichert wird als <code>${esc(fileOf())}</code>. Der Fortschritt der Schüler hängt an dieser Kennung – später nicht mehr ändern.`);
      h += field('Beschreibung', area('k.beschreibung', K.beschreibung, 3, '', 'Kurz: Worum geht es, für wen?'));
      h += field('Autor', inp('k.autor', K.autor));
      const n = K.kapitel.reduce((a, c) => a + c.steps.length, 0);
      h += `<div class="ef-box">${K.kapitel.length} Kapitel · ${n} Schritte. Rohteil in allen Schritten: 100 × 80 × 20 mm, Werkstücknullpunkt G54 links vorne oben. Werkzeuge wie in der Vorlage (T1 Schaftfräser Ø10, T2 Spiralbohrer Ø8 …).</div>`;
    } else if (sel.kind === 'kap') {
      const c = curCh(); head = `Kapitel ${sel.ci + 1}`; info = `${c.steps.length} Schritte`;
      h += field('Titel des Kapitels', inp('c.t', c.t));
      h += `<div class="ef-box">Neue Schritte legst du links mit „+ Info“, „+ Aufgabe“ oder „+ Projekt“ an.</div>`;
    } else {
      const s = curStep(), t = s.task || {};
      head = `${TYPE[s.type]} · Kapitel ${sel.ci + 1}`; info = `Schritt ${sel.si + 1} von ${K.kapitel[sel.ci].steps.length}`;
      h += `<div class="ef"><label class="ef-l">Art</label><div class="seg" id="efType">${Object.entries(TYPE).map(([k, v]) => `<button type="button" data-type="${k}" aria-pressed="${s.type === k}">${v}</button>`).join('')}</div>
        <div class="ef-h">${s.type === 'info' ? 'Erklärung, optional mit Programmbeispiel. Wird mit „Verstanden – weiter“ abgehakt.' : s.type === 'aufgabe' ? 'Einen oder wenige Sätze ergänzen. Geprüft wird die Werkzeugbahn – sie muss zur Musterlösung passen.' : 'Ganzes Programm nach Zeichnung. Geprüft wird das fertige Werkstück – der Weg ist frei.'}</div></div>`;
      h += field('Titel', inp('s.t', s.t));
      h += blocksHtml(s);
      if (s.type !== 'info') {
        h += `<h3 class="ef-sec">Aufgabe</h3>`;
        h += `<div class="ef ef-gen"><label class="ef-l">Aufgabe aus Nummer (Aufgaben-Baukasten)</label>
          <div class="bk-row"><input class="ef-i ef-mono" id="efGen" value="${esc(s.gen || '')}" placeholder="B2-XXXXXX-1234" autocomplete="off"><button type="button" class="btn go" id="efGenGo">Übernehmen</button><button type="button" class="btn" id="efGenOpen" title="Im Aufgaben-Baukasten öffnen – dort „In Tutorial übernehmen“">Baukasten …</button></div>
          <div class="ef-h" id="efGenMsg">${s.gen ? `Diese Aufgabe stammt aus dem Baukasten (Nummer ${esc(s.gen)}). Du kannst sie unten noch anpassen.` : 'Im Aufgaben-Baukasten Bestandteile wählen, Nummer kopieren und hier einfügen – Aufgabe, Musterlösung und Zeichnung werden automatisch ausgefüllt (als Projekt).'}</div></div>`;
        h += field('Aufgabenstellung', area('t.q', t.q || '', 2));
        h += field(s.type === 'projekt' ? 'Vorgegebener Programmanfang' : 'Programm vor der Lücke', area('t.ctx', t.ctx || '', 6, 'ef-code'), s.type === 'projekt' ? 'Kopf und Werkzeug sind vorgegeben, den Rest schreiben die Schüler. Leer = ganzes Programm.' : 'Steht grau über dem Eingabefeld.');
        h += field('Musterlösung', area('t.sol', t.sol || '', s.type === 'projekt' ? 10 : 3, 'ef-code'), 'Muss mit der Prüfung angenommen werden (siehe unten). Andere richtige Wege zählen ebenfalls.');
        if (s.type === 'aufgabe') h += field('Programm nach der Lücke', area('t.post', t.post || '', 3, 'ef-code'), 'Steht grau unter dem Eingabefeld, z. B. <code>G0 Z50</code> und <code>M30</code>.');
        h += field('Tipp', area('t.hint', t.hint || '', 2));
        // Pflichtbefehle
        h += `<div class="ef"><label class="ef-l">Pflichtbefehle</label><div class="ef-need" id="efNeed">${(t.need || []).map(([re, msg], i) => {
          const w = needOf(re);
          return `<div class="ef-nr"><input class="ef-i ef-mono" data-need="${i}" data-nf="w" value="${esc(w !== null ? w : re)}" title="${w !== null ? 'Befehl' : 'Muster (regulärer Ausdruck)'}"><input class="ef-i" data-need="${i}" data-nf="m" value="${esc(msg)}" placeholder="Meldung, wenn er fehlt"><button type="button" class="btn" data-need-rm="${i}" aria-label="entfernen">×</button></div>`;
        }).join('')}</div><button type="button" class="btn ef-add" id="efNeedAdd">+ Pflichtbefehl</button><div class="ef-h">Muss in der Antwort vorkommen, z. B. <code>G91</code> oder <code>M30</code>. Sonst erscheint die Meldung.</div></div>`;
        if (s.type === 'aufgabe') {
          h += `<div class="ef"><label class="ef-l">Zusätzlich vergleichen</label><div class="ef-states">${Object.entries(STATES).map(([k, v]) => `<label><input type="checkbox" data-state="${k}" ${(t.state || []).includes(k) ? 'checked' : ''}> ${v}</label>`).join('')}</div><div class="ef-h">Für Aufgaben ohne Bewegung (z. B. Werkzeugwechsel, Spindel) wird zusätzlich der Zustand am Ende verglichen.</div></div>`;
        }
        if (s.type === 'projekt') {
          const Z = s.zeichnung || (s.zeichnung = { dims: [], notes: [] });
          if ((Z.pts && Z.pts.length) || (Z.table && Z.table.length)) h += `<div class="ef-box">Aus dem Baukasten: ${(Z.pts || []).length} benannte Punkte in der Zeichnung und eine Koordinatentabelle mit ${(Z.table || []).length} Zeilen.</div>`;
          h += `<h3 class="ef-sec">Zeichnung</h3><div class="ef-h ef-h2">Die Draufsicht zeigt automatisch das fertige Werkstück der Musterlösung. Dazu kommen Maßlinien (in mm ab W): von X1/Y1 nach X2/Y2, um „Abstand“ seitlich versetzt. „Text“ ersetzt die Zahl; beginnt er mit R, wird ein Radiuspfeil vom Mittelpunkt gezeichnet.</div>
            <table class="ef-dims"><thead><tr><th>X1</th><th>Y1</th><th>X2</th><th>Y2</th><th>Abstand</th><th>Text</th><th></th></tr></thead><tbody>${Z.dims.map((d, i) => `<tr>${[0, 1, 2, 3, 4].map(k => `<td><input class="ef-i ef-num" data-dim="${i}" data-dk="${k}" value="${esc(d[k] ?? '')}" inputmode="decimal"></td>`).join('')}<td><input class="ef-i" data-dim="${i}" data-dk="5" value="${esc(d[5] ?? '')}"></td><td><button type="button" class="btn" data-dim-rm="${i}" aria-label="entfernen">×</button></td></tr>`).join('')}</tbody></table>
            <button type="button" class="btn ef-add" id="efDimAdd">+ Maß</button>`;
          h += field('Hinweise unter der Zeichnung', area('z.notes', (Z.notes || []).join('\n'), 3, '', 'eine Zeile je Hinweis'));
        }
        h += field('Nachschlagen', chips('ref', s.ref), 'Knöpfe unter der Aufgabe, die den Befehl in der Befehlsübersicht öffnen.');
      }
      h += `<div class="ef-check"><button type="button" class="btn go" id="efCheck">Schritt prüfen</button><div id="efRes">${resHtml(results[s.id])}</div></div>`;
    }
    $('edFormH').textContent = head; $('edFormInfo').textContent = info;
    $('edForm').innerHTML = h;
    for (const ta of $('edForm').querySelectorAll('textarea.ef-code')) ta.addEventListener('keydown', codeKeys);
    if (focusBlock >= 0) {
      const el = $('edForm').querySelector(`.bk[data-bi="${focusBlock}"]`); focusBlock = -1;
      if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('bk-new'); const f = el.querySelector('input, textarea'); if (f) f.focus({ preventScroll: true }); }
    }
  }
  const resHtml = r => (!r ? '' : r.ok ? '<div class="ef-ok">✓ Alles in Ordnung.</div>' : `<div class="ef-bad"><b>Probleme:</b><ul>${r.errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>`);
  function codeKeys(e) { if (e.key === 'Tab') { e.preventDefault(); const t = e.target, a = t.selectionStart; t.setRangeText('  ', a, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); } }

  // Eingaben übernehmen
  $('edForm').addEventListener('input', e => {
    const el = e.target, f = el.dataset.f;
    if (f) {
      const [o, k] = f.split('.'), v = el.value;
      if (o === 'k') { K[k] = v; if (k === 'titel' && (K.id === 'neues-tutorial' || !K.id)) { /* Kennung erst beim Speichern festlegen */ } }
      else if (o === 'c') curCh()[k] = v;
      else if (o === 's') curStep()[k] = v;
      else if (o === 't') { const s = curStep(); (s.task = s.task || {})[k] = /^(ctx|sol|post)$/.test(k) ? v.toUpperCase().replace(/\r/g, '') : v; if (/^(ctx|sol|post)$/.test(k) && el.value !== s.task[k]) { const p = el.selectionStart; el.value = s.task[k]; el.setSelectionRange(p, p); } }
      else if (o === 'z') curStep().zeichnung.notes = v.split('\n').map(x => x.trim()).filter(Boolean);
      if (o === 's' || o === 't' || o === 'z') delete results[curStep().id];
      changed({ noTree: !/^(k\.titel|k\.id|c\.t|s\.t)$/.test(f) });
      if (f === 'k.id') setDirtyUI();
      return;
    }
    const bk = el.closest('.bk');
    const wy = el.closest && el.closest('[data-wys-f]');
    if (bk && wy) {
      const b = curStep().blocks[+bk.dataset.bi], inline = wy.classList.contains('ef-inline');
      b[wy.dataset.wysF] = cleanHtml(wy.innerHTML.replace(/\u200b/g, ''), inline);
      const src = bk.querySelector('.ef-srcarea'); if (src) src.value = b[wy.dataset.wysF];
      changed({ noTree: true }); return;
    }
    if (bk && (el.dataset.bf || el.dataset.brow !== undefined)) {
      const b = curStep().blocks[+bk.dataset.bi];
      if (el.dataset.bf === 'code') { const u = el.value.toUpperCase().replace(/\r/g, ''); if (u !== el.value) { const p = el.selectionStart; el.value = u; el.setSelectionRange(p, p); } b.code = u; delete results[curStep().id]; }
      else if (el.dataset.bf) b[el.dataset.bf] = el.value;
      else b.rows[+el.dataset.brow][+el.dataset.bcol] = el.value;
      changed({ noTree: true }); return;
    }
    if (el.dataset.need !== undefined) {
      const t = curStep().task, i = +el.dataset.need, row = t.need[i];
      if (el.dataset.nf === 'w') { const w = el.value.trim().toUpperCase(); row[0] = /^[A-Z0-9.]+$/.test(w) ? `\\b${w}\\b` : el.value; }
      else row[1] = el.value;
      delete results[curStep().id]; changed({ noTree: true }); return;
    }
    if (el.dataset.dim !== undefined) {
      const d = curStep().zeichnung.dims[+el.dataset.dim], k = +el.dataset.dk;
      if (k < 5) { const n = parseFloat(el.value.replace(',', '.')); d[k] = Number.isFinite(n) ? n : 0; } else { if (el.value) d[5] = el.value; else d.length = 5; }
      changed({ noTree: true });
    }
  });
  // Texteditor: Auswahl beim Klick auf die Werkzeugleiste behalten, nur reinen Text einfügen, Absätze als <p>
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { /* alter Browser */ }
  $('edForm').addEventListener('mousedown', e => { if (e.target.closest('.ef-tbb[data-wys]:not([data-wys="src"])')) e.preventDefault(); });
  $('edForm').addEventListener('paste', e => {
    const w = e.target.closest && e.target.closest('[data-wys-f]'); if (!w) return;
    e.preventDefault();
    const t = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
    if (w.classList.contains('ef-inline')) document.execCommand('insertText', false, t.replace(/\s*\n\s*/g, ' '));
    else document.execCommand('insertHTML', false, t.split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join(''));
  });
  $('edForm').addEventListener('keydown', e => {
    const w = e.target.closest && e.target.closest('[data-wys-f]'); if (!w) return;
    if (e.key === 'Enter' && w.classList.contains('ef-inline')) e.preventDefault();
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'e') { e.preventDefault(); wysCmd('code', w); }
  });
  $('edForm').addEventListener('focusout', e => {
    const w = e.target.closest && e.target.closest('[data-wys-f]'); if (!w) return;
    const b = curStep() && curStep().blocks[+w.closest('.bk').dataset.bi];
    if (b && w.innerHTML !== (b[w.dataset.wysF] || '')) w.innerHTML = b[w.dataset.wysF] || '';   // aufgeräumt anzeigen
  });
  $('edForm').addEventListener('change', async e => {
    const el = e.target;
    if (el.dataset.bchk) { curStep().blocks[+el.closest('.bk').dataset.bi][el.dataset.bchk] = el.checked; changed({ noTree: true }); return; }
    if (el.dataset.bsaved !== undefined && el.value) {
      const v = el.value; el.value = '';
      if (v === '__verwalten') { manageSaved(); return; }
      if (v === '__ordner') { await connectFolder(); return; }
      const e = loadSaved()[+v]; if (!e) return;
      curStep().blocks.push(clone(e.block)); focusBlock = curStep().blocks.length - 1;
      delete results[curStep().id]; changed({ noTree: true }); renderForm(); return;
    }
    if (el.dataset.baddSel && el.value) { const id = el.value; el.value = ''; addBlock(el.dataset.baddSel, id); return; }
    if (el.dataset.bles !== undefined) {
      const bi = +el.closest('.bk').dataset.bi, b = curStep().blocks[bi], l = LESSONS.find(x => x.id === el.value);
      if (b.type === 'erklaerung' && l) {
        const old = LESSONS.find(x => x.id === b.id);
        const edited = b.html && (!old || b.html.trim() !== BLOCKS.detailOf(old));
        if (edited && !await confirmDlg('Text ersetzen', 'Der bearbeitete Text dieses Blocks wird durch die Erklärung des gewählten Befehls ersetzt.', 'Ersetzen')) { renderForm(); return; }
        b.titel = BLOCKS.titleOf(l); b.html = BLOCKS.detailOf(l);
      }
      b.id = el.value; delete results[curStep().id]; changed({ noTree: true }); renderForm(); return;
    }
    if (el.dataset.addChip && el.value) {
      const s = curStep(), f = el.dataset.addChip; s[f] = s[f] || [];
      if (!s[f].includes(el.value)) s[f].push(el.value);
      changed({ noTree: true }); renderForm();
    }
    if (el.dataset.state) {
      const t = curStep().task; t.state = Object.keys(STATES).filter(k => $('edForm').querySelector(`[data-state="${k}"]`).checked);
      if (!t.state.length) delete t.state;
      delete results[curStep().id]; changed({ noTree: true });
    }
  });
  $('edForm').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const s = curStep();
    if (b.dataset.rm) { const f = b.closest('[data-chips]').dataset.chips; s[f] = s[f].filter(x => x !== b.dataset.rm); changed({ noTree: true }); renderForm(); }
    else if (b.dataset.type) {
      const nt = b.dataset.type; if (nt === s.type) return;
      const fresh = newStep(nt);
      s.type = nt;
      if (nt === 'info') { delete s.task; delete s.zeichnung; delete s.ref; }
      else {
        s.ref = s.ref || [];
        s.task = s.task || fresh.task;
        if (nt === 'projekt') { s.task.mode = 'cut'; delete s.task.post; delete s.task.state; s.zeichnung = s.zeichnung || { dims: [], notes: [] }; }
        else { delete s.task.mode; delete s.zeichnung; s.task.post = s.task.post ?? 'G0 Z50\nM30'; }
      }
      delete results[s.id]; changed(); renderForm();
    }
    else if (b.id === 'efGenGo') {
      const code = $('efGen').value.trim();
      let t; try { t = BAUKASTEN.make(code); } catch (er) { $('efGenMsg').innerHTML = `<span class="ef-bad">${esc(/Ungültig/.test(er.message) ? 'Diese Nummer gibt es nicht – bitte genau abtippen (Format B2-XXXXXX-1234).' : er.message)}</span>`; return; }
      if (s.task && s.task.sol && s.task.sol.trim() && s.gen !== t.code && !await confirmDlg('Aufgabe ersetzen', 'Aufgabenstellung, Musterlösung und Zeichnung dieses Schritts werden durch die Aufgabe aus dem Baukasten ersetzt.', 'Ersetzen')) return;
      applyGen(s, t); changed(); renderForm();
    }
    else if (b.id === 'efGenOpen') { const c = $('efGen').value.trim() || s.gen; if (c && typeof BKED !== 'undefined') BKED.load(c); showView('baukasten'); }
    else if (b.id === 'efNeedAdd') { (s.task.need = s.task.need || []).push(['\\bG1\\b', 'Benutze G1.']); changed({ noTree: true }); renderForm(); }
    else if (b.dataset.needRm !== undefined) { s.task.need.splice(+b.dataset.needRm, 1); if (!s.task.need.length) delete s.task.need; changed({ noTree: true }); renderForm(); }
    else if (b.id === 'efDimAdd') { s.zeichnung.dims.push([0, 0, 100, 0, -8]); changed({ noTree: true }); renderForm(); }
    else if (b.dataset.dimRm !== undefined) { s.zeichnung.dims.splice(+b.dataset.dimRm, 1); changed({ noTree: true }); renderForm(); }
    else if (b.dataset.wys) {
      const bk = b.closest('.bk'), box = bk.querySelector('[data-wys-f]'), ta = bk.querySelector('.ef-srcarea');
      if (b.dataset.wys === 'src') {
        const on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', String(on)); bk.classList.toggle('src-on', on);
        if (!on) box.innerHTML = s.blocks[+bk.dataset.bi].html || '';
        for (const x of bk.querySelectorAll('[data-wys]:not([data-wys="src"])')) x.disabled = on;
        return;
      }
      wysCmd(b.dataset.wys, box);
    }
    else if (b.dataset.badd) addBlock(b.dataset.badd);
    else if (b.closest('.bk')) {
      const bi = +b.closest('.bk').dataset.bi, B = s.blocks, bl = B[bi];
      if (b.dataset.bmv) { const j = bi + +b.dataset.bmv; if (j < 0 || j >= B.length) return; [B[bi], B[j]] = [B[j], B[bi]]; focusBlock = j; }
      else if (b.dataset.bdup !== undefined) { B.splice(bi + 1, 0, clone(bl)); focusBlock = bi + 1; }
      else if (b.dataset.brm !== undefined) {
        const has = bl.type === 'befehl' ? false : JSON.stringify(bl).replace(/"type":"[a-z]+"/, '').replace(/[^A-Za-z0-9äöüÄÖÜ]/g, '').length > 30;
        if (has && !await confirmDlg('Block entfernen', `Der Block „${esc(BLOCKS.TYPES[bl.type])}“ wird mit seinem Inhalt entfernt.`, 'Entfernen')) return;
        B.splice(bi, 1);
      }
      else if (b.dataset.bstil) bl.stil = b.dataset.bstil;
      else if (b.dataset.bbreite) bl.breite = b.dataset.bbreite;
      else if (b.dataset.bbild !== undefined) { pickImage(bi); return; }
      else if (b.dataset.bsave !== undefined) { await saveBlock(bl); return; }
      else if (b.dataset.bprogkopf !== undefined) { bl.code = KOPF_T1 + (String(bl.code || '').replace(/^%[^\n]*\n(G17[^\n]*\n)?(T\d[^\n]*\n)?(S\d[^\n]*\n)?/, '') || 'G0 X20 Y40 Z2\nG1 Z-2 F150\nG1 X80 F300\nG0 Z50\nM30'); focusBlock = bi; }
      else if (b.dataset.browAdd !== undefined) { bl.rows.push(['', '']); focusBlock = bi; }
      else if (b.dataset.browRm !== undefined) bl.rows.splice(+b.dataset.browRm, 1);
      else if (b.dataset.borig !== undefined) {
        const l = LESSONS.find(x => x.id === bl.id); if (!l) return;
        if (!await confirmDlg('Originaltext wiederherstellen', 'Deine Änderungen an diesem Text werden durch den Originaltext ersetzt.', 'Wiederherstellen')) return;
        bl.titel = BLOCKS.titleOf(l); bl.html = BLOCKS.detailOf(l);
      }
      else return;
      delete results[s.id]; changed({ noTree: true }); renderForm();
    }
    else if (b.id === 'efCheck') { results[s.id] = checkStep(s); renderTree(); $('efRes').innerHTML = resHtml(results[s.id]); }
  });
  /* ---------- Bild-Block: Datei laden, verkleinern, als data-URL einbetten ---------- */
  async function imageToData(file) {
    if (!file || !/^image\//.test(file.type)) throw new Error('Keine Bilddatei.');
    if (file.type === 'image/svg+xml' || file.type === 'image/gif') {   // Vektorgrafik/Animation unverändert übernehmen
      if (file.size > 1.5e6) throw new Error('Die Datei ist größer als 1,5 MB.');
      return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
    }
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Das Bild lässt sich nicht lesen.')); i.src = url; });
      const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      // Bildschirmfotos/Zeichnungen mit Transparenz bleiben PNG, Fotos werden JPEG (deutlich kleiner)
      const px = g.getImageData(0, 0, c.width, c.height).data; let alpha = false;
      for (let i = 3; i < px.length; i += 4 * 97) if (px[i] < 250) { alpha = true; break; }
      const png = c.toDataURL('image/png');
      if (alpha) return png;
      const jpg = c.toDataURL('image/jpeg', 0.86);
      return jpg.length < png.length * 0.8 ? jpg : png;
    } finally { URL.revokeObjectURL(url); }
  }
  async function setImage(bi, file) {
    const s = curStep(), bl = s.blocks[bi]; if (!bl || bl.type !== 'bild') return;
    try { bl.src = await imageToData(file); if (!bl.alt && file.name) bl.alt = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '); }
    catch (err) { await confirmDlg('Bild einfügen', esc(err.message || 'Das Bild konnte nicht geladen werden.'), 'OK'); return; }
    focusBlock = bi; delete results[s.id]; changed({ noTree: true }); renderForm();
  }
  function pickImage(bi) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml';
    inp.addEventListener('change', () => { if (inp.files && inp.files[0]) setImage(bi, inp.files[0]); });
    inp.click();
  }
  $('edForm').addEventListener('dragover', e => { if (e.target.closest('.bk-img')) { e.preventDefault(); e.target.closest('.bk-img').classList.add('drop'); } });
  $('edForm').addEventListener('dragleave', e => { const z = e.target.closest('.bk-img'); if (z) z.classList.remove('drop'); });
  $('edForm').addEventListener('drop', e => {
    const z = e.target.closest('.bk-img'); if (!z) return;
    e.preventDefault(); z.classList.remove('drop');
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) setImage(+z.closest('.bk').dataset.bi, f);
  });
  document.addEventListener('paste', e => {
    const z = document.activeElement && document.activeElement.closest && document.activeElement.closest('.bk-img');
    const bk = z ? z.closest('.bk') : (focusPasteBild !== null ? document.querySelector(`.bk[data-bi="${focusPasteBild}"]`) : null);
    if (!bk || !e.clipboardData) return;
    const it = [...e.clipboardData.items].find(x => x.kind === 'file' && /^image\//.test(x.type));
    if (!it) return;
    e.preventDefault(); setImage(+bk.dataset.bi, it.getAsFile());
  });
  // zuletzt angeklickter Bild-Block nimmt Strg+V entgegen
  let focusPasteBild = null;
  $('edForm').addEventListener('pointerdown', e => { const z = e.target.closest('.bk-img'); focusPasteBild = z ? +z.closest('.bk').dataset.bi : null; });
  function wrap(k, ta) {
    const a = ta.selectionStart, z = ta.selectionEnd, t = ta.value.slice(a, z) || 'Text';
    const W = {
      p: `<p>${t}</p>`, b: `<b>${t}</b>`, i: `<i>${t}</i>`, code: `<code>${t}</code>`,
      ul: `<ul>\n<li>${t}</li>\n<li>…</li>\n</ul>`,
      tab: `<table class="lpar"><tr><td>G1</td><td>${t}</td></tr>\n<tr><td>G2</td><td>…</td></tr></table>`,
      merke: `<div class="lmerk"><b>Merke:</b> ${t}</div>`,
      formel: `<p class="kform">${t}</p>`
    }[k];
    ta.focus(); ta.setRangeText(W, a, z, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /* ---------- Prüfen ---------- */
  function checkStep(s) {
    const errs = [];
    if (!s.t || !s.t.trim()) errs.push('Der Schritt hat keinen Titel.');
    for (const id of s.ref || []) if (!LESSONS.some(l => l.id === id)) errs.push(`Unbekannter Befehl in der Befehlsübersicht: ${id}`);
    (s.blocks || []).forEach((b, i) => {
      if (b.type === 'befehl' && !LESSONS.some(l => l.id === b.id)) errs.push(`Block ${i + 1}: Kein Befehl aus der Befehlsübersicht gewählt${b.id ? ` (unbekannt: ${b.id})` : ''}.`);
      if (b.type === 'erklaerung' && !String(b.html || '').trim()) errs.push(`Block ${i + 1}: Die ausführliche Erklärung ist leer.`);
      if (b.type === 'programm') {
        if (!String(b.code || '').trim()) { errs.push(`Block ${i + 1}: Das Programm ist leer.`); return; }
        const r = run(b.code), bad = r.msgs.filter(m => m.lvl === 'err' || m.lvl === 'warn');
        for (const m of bad.slice(0, 3)) errs.push(`Block ${i + 1} (${b.titel || 'Programm'}), Zeile ${m.line + 1}: ${m.text}`);
        if (!r.moves.length) errs.push(`Block ${i + 1}: Das Programm bewegt nichts.`);
      }
    });
    if (s.type === 'info' && !(s.blocks || []).length) errs.push('Die Seite hat noch keinen Inhalt (Blöcke).');
    if (s.type === 'info') {
      return { ok: !errs.length, errs };
    }
    const t = s.task;
    if (!t || !t.q || !t.q.trim()) errs.push('Die Aufgabenstellung fehlt.');
    if (!t || !t.sol || !t.sol.trim()) { errs.push('Die Musterlösung fehlt.'); return { ok: false, errs }; }
    for (const [re] of t.need || []) { try { new RegExp(re); } catch (e) { errs.push(`Pflichtbefehl ist kein gültiges Muster: ${re}`); } }
    let r;
    try { r = check(t, t.sol.toUpperCase()); } catch (e) { errs.push('Prüfung fehlgeschlagen: ' + e.message); return { ok: false, errs }; }
    if (!r.ok) for (const e of r.errs) errs.push('Musterlösung wird nicht angenommen: ' + e);
    try { const w = check(t, 'G4 U0.1'); if (w.ok) errs.push('Eine falsche Antwort würde angenommen – die Aufgabe prüft nichts. Fehlt die Bewegung in der Lösung?'); } catch (e) { /* egal */ }
    const full = run(LCHECK.assemble(t, t.sol));
    for (const m of full.msgs.filter(m => m.lvl === 'err' || m.lvl === 'warn').slice(0, 3)) errs.push(`Programm mit Musterlösung, Zeile ${m.line + 1}: ${m.text}`);
    return { ok: !errs.length, errs };
  }
  function checkAll() {
    results = {}; let bad = 0, n = 0;
    for (const c of K.kapitel) for (const s of c.steps) { n++; results[s.id] = checkStep(s); if (!results[s.id].ok) bad++; }
    renderTree(); if (sel.kind === 'step') $('efRes').innerHTML = resHtml(results[curStep().id]);
    return { bad, n };
  }
  $('edCheckAll').addEventListener('click', () => {
    const { bad, n } = checkAll();
    msgDlg('Alles prüfen', bad ? `<p>${bad} von ${n} Schritten haben Probleme. Sie sind links mit <b class="et-r bad">!</b> markiert – anklicken zeigt die Einzelheiten.</p>` : `<p>Alle ${n} Schritte sind in Ordnung: Programmbeispiele laufen, Musterlösungen werden angenommen.</p>`);
  });

  /* ---------- Dialoge ---------- */
  function dlg(title, body, buttons) {
    return new Promise(res => {
      $('edDlgT').textContent = title; $('edDlgB').innerHTML = body;
      $('edDlgF').innerHTML = buttons.map((b, i) => `<button class="btn ${b.cls || ''}" type="button" data-i="${i}">${b.t}</button>`).join('');
      const back = $('edDlgBack'); back.hidden = false;
      const done = v => { back.hidden = true; $('edDlgF').onclick = null; $('edDlgX').onclick = null; res(v); };
      $('edDlgF').onclick = e => { const b = e.target.closest('[data-i]'); if (b) done(buttons[+b.dataset.i].v); };
      $('edDlgX').onclick = () => done(null);
      const f = $('edDlgF').lastElementChild; if (f) f.focus();
    });
  }
  const confirmDlg = (t, b, ok) => dlg(t, `<p>${b}</p>`, [{ t: 'Abbrechen', v: false }, { t: ok, v: true, cls: 'stop' }]);
  const msgDlg = (t, b) => dlg(t, b, [{ t: 'OK', v: true, cls: 'go' }]);

  /* ---------- Neu, Öffnen, Vorlage ---------- */
  async function replace(k, name) {
    if (dirty && !await confirmDlg('Ungespeicherte Änderungen', 'Das aktuelle Tutorial wurde noch nicht gespeichert. Trotzdem fortfahren?', 'Fortfahren')) return;
    K = normalize(k); fileName = name || ''; sel = { kind: 'kurs' }; results = {}; dirty = false; setDirtyUI();
    saveDraft(); renderTree(); renderForm(); schedulePreview(true);
  }
  $('edNew').addEventListener('click', () => replace(empty(), ''));
  $('edBase').addEventListener('click', () => {
    const k = { format: 'pal-tutorial', version: 1, id: 'mein-kurs', titel: 'Mein Kurs', beschreibung: 'Auf Grundlage des Grundkurses.', autor: '', kapitel: clone(KURS) };
    replace(k, '');
  });
  $('edOpen').addEventListener('click', () => $('edFileIn').click());
  $('edFileIn').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const k = JSON.parse(await f.text());
      if (k.format !== 'pal-tutorial' || !Array.isArray(k.kapitel)) throw new Error('keine Tutorialdatei');
      for (const c of k.kapitel) { c.id = c.id || uid('k'); c.steps = c.steps || []; for (const s of c.steps) s.id = s.id || uid('s'); }
      replace(k, f.name);
    } catch (er) { msgDlg('Öffnen nicht möglich', `<p>„${esc(f.name)}“ ist keine gültige Tutorialdatei (${esc(er.message)}).</p>`); }
  });

  /* ---------- Speichern ---------- */
  const fsa = 'showSaveFilePicker' in window;
  async function saveFile() {
    K.id = slug(K.id || K.titel);
    const { bad } = checkAll();
    if (bad && !await dlg('Probleme gefunden', `<p>${bad} Schritte haben Probleme (links mit <b class="et-r bad">!</b> markiert). Schüler könnten dort hängen bleiben. Trotzdem speichern?</p>`, [{ t: 'Abbrechen', v: false }, { t: 'Trotzdem speichern', v: true, cls: 'go' }])) return;
    const json = JSON.stringify(K, null, 1), name = fileOf();
    if (fsa) {
      try {
        const h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Tutorial', accept: { 'application/json': ['.json'] } }] });
        const w = await h.createWritable(); await w.write(json); await w.close();
        fileName = h.name; savedOk(`<p>Gespeichert als <b>${esc(h.name)}</b>.</p>`);
        return;
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    download(name, json); fileName = name;
    savedOk(`<p>Die Datei <b>${esc(name)}</b> wurde heruntergeladen.</p>`);
  }
  function savedOk(html) {
    dirty = false; setDirtyUI(); saveDraft(); renderTree();
    msgDlg('Gespeichert', html + `<p>So kommt das Tutorial zu den Schülern: Datei in den Ordner <code>tutorials</code> neben <code>index.html</code> legen.</p>
      <ul><li><b>github.io:</b> Ablegen und hochladen genügt – der Simulator findet die Datei selbst (nach spätestens 10 Minuten).</li>
      <li><b>Andere Server und Moodle:</b> zusätzlich den Dateinamen in <code>tutorials/liste.json</code> eintragen.</li></ul>`);
  }
  function download(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  $('edSave').addEventListener('click', saveFile);
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && document.body.dataset.view === 'tutorial') { e.preventDefault(); saveFile(); } });

  /* ---------- Hilfe ---------- */
  $('edInfo').addEventListener('click', () => document.body.dataset.view === 'tutorial' && msgDlg('Tutorial-Editor – so funktioniert er', `
    <p><b>Aufbau:</b> Links stehen die Kapitel und Schritte. „+ Kapitel“, „+ Info“, „+ Aufgabe“ und „+ Projekt“ fügen nach der Auswahl ein, ↑ ↓ verschieben (auch in ein anderes Kapitel).</p>
    <p><b>Schrittarten:</b> <i>Info</i> erklärt, optional mit Programmbeispiel. <i>Aufgabe</i>: einen oder wenige Sätze ergänzen – geprüft wird die Werkzeugbahn gegen die Musterlösung. <i>Projekt</i>: ganzes Programm nach Zeichnung – geprüft wird das fertige Werkstück, der Weg ist frei.</p>
    <p><b>Seiteninhalt:</b> Jede Seite besteht aus Blöcken, die du oben unter „Einfügen“ nacheinander hinzufügst: Überschrift, Text, Merke, Formel, Tabelle, <i>Ausführliche Erklärung</i> (über „★ Gespeicherte Blöcke“: eigene, bearbeitbare Kopie aus der Befehlsübersicht – wird im Tutorial gespeichert) und <i>Befehl aus der Befehlsübersicht</i> (erscheint genau wie dort, mit Beispielcode, und bleibt immer aktuell). Ein <i>Programmbeispiel</i> wird wahlweise mit Code auf der Seite und/oder automatisch in der Vorschau. Mit ↑ ↓ ordnest du die Blöcke, ★ speichert einen Block (danach oben unter „Gespeicherte Blöcke“ wählbar; abgelegt als Datei <code>bausteine/bausteine.json</code> im Projektordner), ⧉ dupliziert, ✕ entfernt.</p>
    <p><b>Aufgaben-Baukasten:</b> Die Karte auf der Startseite (oder „Baukasten …“ bei einem Projekt) öffnet den Baukasten. Dort wählst du die Bestandteile einer Projektaufgabe (Kontur, Taschen, Bohrungen, Aufrufarten, Stufe) und bekommst Aufgabe, Zeichnung, Musterlösung und eine Nummer. „In Tutorial übernehmen“ legt daraus ein Projekt an oder ersetzt das gewählte; alternativ die Nummer bei einem Projekt unter „Aufgabe aus Nummer“ eintragen.</p>
    <p><b>Vorschau:</b> rechts läuft der echte Simulator mit deinem Tutorial. Dort kannst du Aufgaben direkt ausprobieren – es wird nichts gespeichert.</p>
    <p><b>Prüfen:</b> „Schritt prüfen“ bzw. „Alles prüfen“ kontrolliert, ob Programmbeispiele laufen und Musterlösungen angenommen werden.</p>
    <p><b>Speichern:</b> erzeugt <code>name.json</code>. Diese Datei in den Ordner <code>tutorials</code> legen. Auf github.io findet der Simulator sie selbst; sonst den Dateinamen in <code>tutorials/liste.json</code> eintragen. Liegt nur ein Tutorial im Ordner, startet es direkt, bei mehreren wählen die Schüler.</p>
    <p><b>Zwischenstand:</b> Der Editor merkt sich deine Arbeit im Browser, auch ohne Speichern. Zum Weitergeben und Sichern aber immer „Speichern“.</p>`));

  /* ---------- Untere Leiste: Speichern-Status, Vollbild, Einstellungen ---------- */
  function setDirtyUI() {
    const b = $('edSave'), name = fileName || fileOf();
    b.classList.toggle('dirty', dirty);
    b.title = dirty ? `Ungespeicherte Änderungen – als ${name} speichern (Strg+S)` : `Als ${name} speichern (Strg+S)`;
    if (document.body.dataset.view === 'tutorial') document.title = `${dirty ? '● ' : ''}${name} – CNC-Lab-Editor`;
  }
  {
    const d = document, el = d.documentElement, b = $('edFull');
    const cur = () => d.fullscreenElement || d.webkitFullscreenElement;
    const sync = () => {
      const on = !!cur();
      b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Vollbild beenden' : 'Vollbild'; b.setAttribute('aria-label', b.title);
      b.querySelector('.fs-on').style.display = on ? 'none' : '';
      b.querySelector('.fs-off').style.display = on ? '' : 'none';
    };
    if (d.fullscreenEnabled || d.webkitFullscreenEnabled) {
      b.hidden = false;
      b.addEventListener('click', () => {
        try {
          if (cur()) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
          else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (r && r.catch) r.catch(() => {}); }
        } catch (e) { /* vom Browser abgelehnt */ }
      });
      d.addEventListener('fullscreenchange', sync); d.addEventListener('webkitfullscreenchange', sync);
      sync();
    }
  }
  // Farbschema wie im Simulator (gemeinsame Einstellung „pal-theme“)
  const themePref = () => { try { const t = localStorage.getItem('pal-theme'); return t === 'light' || t === 'grey' || t === 'system' ? t : 'dark'; } catch (e) { return 'dark'; } };
  const mqLight = matchMedia('(prefers-color-scheme: light)');
  const applyTheme = () => { const t = themePref(), th = t === 'system' ? (mqLight.matches ? 'light' : '') : t === 'dark' ? '' : t; if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; };
  try { mqLight.addEventListener('change', () => { if (themePref() === 'system') applyTheme(); }); } catch (e) { /* alter Browser */ }
  $('edSet').addEventListener('click', () => {
    const seg = (key, opts, cur) => `<div class="seg" data-set="${key}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${v === cur}">${t}</button>`).join('')}</div>`;
    const body = () => `<div class="edset">
      <div class="edset-r"><div><b>Farbschema</b><span>gilt auch für den Simulator</span></div>${seg('theme', [['light', 'Hell'], ['grey', 'Grau'], ['dark', 'Dunkel'], ['system', 'System']], themePref())}</div>
      <div class="edset-r"><div><b>Akzentfarbe</b><span>gilt auch für den Simulator</span></div>${seg('accent', [['green', 'Grün'], ['orange', 'Orange']], document.documentElement.dataset.accent === 'orange' ? 'orange' : 'green')}</div>
      <div class="edset-r"><div><b>Vorschau</b><span>rechts neben dem Formular oder in eigenem Fenster</span></div>${seg('prev', [['an', 'Anzeigen'], ['aus', 'Ausblenden'], ['fenster', 'Eigenes Fenster']], detached() ? 'fenster' : $('edMain').classList.contains('noprev') ? 'aus' : 'an')}</div>
      <div class="edset-r"><div><b>Gespeicherte Blöcke</b><span>${whereTxt()}</span></div><button type="button" class="btn" data-sv>Verwalten …</button></div>
    </div>`;
    const B = $('edDlgB');
    const onClick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.sv !== undefined) { B.removeEventListener('click', onClick); manageSaved(); return; }
      const k = b.parentElement.dataset.set; if (!k) return;
      if (k === 'theme') { try { localStorage.setItem('pal-theme', b.dataset.v); } catch (er) { /* ohne Speicher */ } applyTheme(); if (!detached()) $('edFrame').src = PREVURL(); else POP.location.href = PREVURL(); }
      if (k === 'accent') { try { localStorage.setItem('pal-accent', b.dataset.v); } catch (er) { /* ohne Speicher */ } if (b.dataset.v === 'orange') document.documentElement.dataset.accent = 'orange'; else delete document.documentElement.dataset.accent; if (!detached()) $('edFrame').src = PREVURL(); else POP.location.href = PREVURL(); }
      if (k === 'prev') { if (b.dataset.v === 'fenster') detach(); else { if (detached()) { POP.close(); reattach(); } setInline(b.dataset.v === 'an'); } }
      B.innerHTML = body();
    };
    B.addEventListener('click', onClick);
    dlg('Einstellungen', body(), [{ t: 'Schließen', v: true, cls: 'go' }]).then(() => B.removeEventListener('click', onClick));
  });

  window.addEventListener('beforeunload', e => { if (dirty || (typeof BEDIT !== 'undefined' && BEDIT.dirty())) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- Ansichten: Start, Tutorials, Befehle (Baukasten ist eine eigene Seite) ---------- */
  const VIEWS = { start: ['edStartWrap', 'stKeys'], tutorial: ['edMain', 'edKeys'], baukasten: ['bkMain', 'bkKeys'], befehle: ['beMain', 'beKeys'] };
  function startInfo() {
    $('stEdTut').textContent = `Zuletzt: ${K.titel || 'Tutorial'}${dirty ? ' · nicht gespeichert' : ''}`;
    if (typeof BEDIT !== 'undefined') $('stEdCmd').textContent = BEDIT.summary();
    if (typeof BKED !== 'undefined') $('stEdBk').textContent = BKED.summary();
  }
  function showView(v, push = true) {
    if (!VIEWS[v]) v = 'start';
    for (const [k, ids] of Object.entries(VIEWS)) for (const id of ids) $(id).hidden = k !== v;
    $(VIEWS[v][1]).appendChild(document.querySelector('.rbtns'));     // Einstellungen, Hilfe, Vollbild in die sichtbare Leiste
    document.body.dataset.view = v;
    for (const b of document.querySelectorAll('.softkeys [data-view]')) { if (b.dataset.view === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    document.title = v === 'start' ? 'CNC-Lab-Editor' : { tutorial: 'Tutorials', baukasten: 'Aufgaben-Baukasten', befehle: 'Befehle' }[v] + ' – CNC-Lab-Editor';
    if (push && location.hash.slice(1) !== (v === 'start' ? '' : v)) history.pushState(null, '', v === 'start' ? location.pathname + location.search : '#' + v);
    if (v === 'start') startInfo();
    if (v === 'befehle' && typeof BEDIT !== 'undefined') BEDIT.enter();
    if (v === 'baukasten' && typeof BKED !== 'undefined') BKED.enter();
    if (v === 'tutorial') schedulePreview(true);
  }
  document.addEventListener('click', e => {
    // nur Knöpfe – body trägt selbst data-view (sonst baut jeder Klick, z. B. auf eine Auswahlliste, das Formular neu auf)
    const b = e.target.closest('button[data-view]'); if (!b) return;
    showView(b.dataset.view);
  });
  window.addEventListener('popstate', () => showView(location.hash.slice(1) || 'start', false));

  // Hilfsfunktionen für den Befehle-Editor (js/befehle-editor.js)
  window.EDAPI = { esc, clone, run, fmtP, check, STATES, dlg, msgDlg, confirmDlg, download, tbar, wys, cleanHtml, wysCmd, showView, startInfo, takeGen, kursTitel: () => K.titel || 'Tutorial' };

  renderTree(); renderForm();
  if (dirty) setDirtyUI();
  svInit().then(() => { if (sel.kind === 'step') renderForm(); });
  document.addEventListener('DOMContentLoaded', () => {
    const nr = new URLSearchParams(location.search).get('nummer');      // Aufruf mit editor.html?nummer=… öffnet die Aufgabe im Baukasten
    if (nr && typeof BKED !== 'undefined') BKED.load(nr);
    showView(location.hash.slice(1) || (nr ? 'baukasten' : 'start'), false);
  });
})();
