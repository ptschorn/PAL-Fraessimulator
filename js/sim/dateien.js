/* ===== Dateien und Programmbibliothek =====
   Teil der Simulator-Oberfläche (oberflaeche.js). Gemeinsame Werte und Funktionen kommen über UI;
   „UI.name“ wird erst beim Zugriff gelesen (Werte, die sich ändern oder später entstehen). */
(globalThis.PALUI = globalThis.PALUI || {}).dateien = UI => {
  const { $, S, armed, clone, editorEl, esc, fmtTime, inp, interpret, lines, progName, saveState, show, ta } = UI;
  /* Maschinenabhängiges (Drehen) über UI.MACH.files: libKey, app, examples, setupInfo, setupData, applySetup,
     checkProject, isKnown, projInfo, fileBase, migrateLib. Ohne Angabe gilt das Fräsen. */
  const F = UI.MACH.files || {};
  const EX = () => F.examples || EXAMPLES;
  /* ---------------- Dateien und Programmbibliothek ---------------- */
  const LIB_KEY = F.libKey || 'pal-fraessim-lib';
  let LIB = [];
  try { LIB = JSON.parse(localStorage.getItem(LIB_KEY)) || []; } catch (e) { LIB = []; }
  if (!Array.isArray(LIB)) LIB = [];
  if (F.migrateLib) LIB = F.migrateLib(LIB);
  if (!S.cur) S.cur = { id: null, name: '' };
  function saveLib() { try { localStorage.setItem(LIB_KEY, JSON.stringify(LIB)); return true; } catch (e) { return false; } }
  function curName() { return (S.cur.name || '').trim() || (ta.value.trim() ? progName() : 'Kein Projekt geladen'); }
  // Fingerabdruck von Werkzeugen, Rohteil und Nullpunkten: erkennt Änderungen gegenüber dem gespeicherten Projekt
  const setupKey = () => { let h = 0; for (const c of JSON.stringify(setupData())) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };
  const setupChanged = () => !!S.cur.id && S.cur.sk !== undefined && S.cur.sk !== setupKey();
  function fileName() {
    let base = (S.cur.name || '').trim();
    if (!base) {
      const m = /%\s*(\d+)\s*\(?\s*([^)\n]*)/.exec(lines().find(l => l.trim().startsWith('%')) || '');
      base = m ? (m[1] + (m[2] ? '_' + m[2].trim().split(/\s+/)[0] : '')) : (F.fileBase || 'programm');
    }
    return (base.replace(/[^\w\-äöüÄÖÜß]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') || F.fileBase || 'programm') + '.nc';
  }
  const download = (name, text, type = 'text/plain') => PALUI.grund.herunterladen(name, text, type + ';charset=utf-8');
  function saveProgram() { download(fileName(), ta.value.replace(/\n/g, '\r\n')); fileMsg(`Gespeichert als ${fileName()}.`); }
  function fileMsg(t) { const n = $('fileMsg'); n.textContent = t; n.hidden = false; clearTimeout(n._t); n._t = setTimeout(() => { n.hidden = true; }, 6000); }
  const isKnown = () => !setupChanged() && (!ta.value.trim() || EX().some(e => e.code === ta.value) || LIB.some(p => p.code === ta.value) || !!(F.isKnown && F.isKnown(ta.value)));
  function setCode(code, id = null, name = '') {
    ta.value = code; S.code = code; S.cur = { id, name, ...(id ? { sk: setupKey() } : {}) }; saveState(); editorEl.scrollTop = 0; UI.curLine = 0; inp.value = lines()[0] || '';
    UI.undoReset();   // neues Programm: Rückgängig beginnt hier
    interpret(); UI.GFX.fit(true);
  }
  const fmtDate = t => new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const headOf = code => (code.split('\n').find(l => l.trim().startsWith('%')) || '').trim();
  function libEntry() { return S.cur.id ? LIB.find(p => p.id === S.cur.id) : null; }
  function renderFiles() {
    const lib = [...LIB].sort((a, b) => b.saved - a.saved);
    $('libList').innerHTML = lib.length ? lib.map(p => `<div class="excard${p.id === S.cur.id ? ' cur' : ''}"><div class="grow"><h3>${esc(p.name)}</h3><p>${esc(setupInfo(p))} · ${fmtDate(p.saved)}</p></div>
        <button class="btn" type="button" data-lib="${p.id}">Laden</button><button class="btn" type="button" data-libdel="${p.id}" aria-label="${esc(p.name)} löschen">Löschen</button></div>`).join('')
      : '<p class="note">Noch keine Projekte im Browser gespeichert. Rechts einen Namen vergeben und „Im Browser speichern“ wählen.</p>';
    $('exList').innerHTML = EX().map(ex => {
      const n = ex.code.split('\n').filter(l => l.trim() && !l.trim().startsWith('(')).length;
      return `<div class="excard"><div class="grow"><h3>${esc(ex.name)}</h3><p>${esc(headOf(ex.code) || '–')} · ${n} Zeilen<br>${esc(setupInfo(ex.setup))}</p></div><button class="btn" type="button" data-ex="${ex.id}">Laden</button></div>`;
    }).join('');
    if (document.activeElement !== $('nameIn')) $('nameIn').value = S.cur.name || '';
    $('nameIn').placeholder = progName();
    const e = libEntry(), same = e && e.code === ta.value && e.name === (S.cur.name || '').trim() && !setupChanged();
    $('libState').textContent = e ? (same ? 'im Browser gespeichert' : 'geändert – noch nicht gespeichert') : 'noch nicht im Browser gespeichert';
    $('libState').dataset.s = same ? 'ok' : 'warn';
    $('btnLibSave').textContent = e ? 'Im Browser speichern (überschreiben)' : 'Im Browser speichern';
    const pi = projInfo();
    $('curProj').innerHTML = `<dt>Rohteil</dt><dd>${esc(pi.stock)}</dd><dt>Werkzeuge</dt><dd>${pi.tools || '–'}</dd>`;
    $('curProg').innerHTML = `<dt>Programmkopf</dt><dd>${esc(progName())}</dd><dt>Dateiname</dt><dd>${esc(fileName())}</dd><dt>Sätze</dt><dd>${pi.blocks}</dd><dt>Bearbeitungszeit</dt><dd>${fmtTime(pi.total)} min</dd><dt>Benutzt</dt><dd>${pi.used.join(' ') || '–'}</dd>`;
  }
  // Kennzahlen des aktuellen Projekts für die Projektseite
  function projInfo() {
    if (F.projInfo) return F.projInfo();
    const r = UI.SIM.res, used = [...new Set(r.moves.filter(m => m.tool >= 0).map(m => S.tools[m.tool] && 'T' + S.tools[m.tool].nr))].filter(Boolean);
    return { stock: setupInfo({ stock: S.stock, tools: [] }).replace(/ · $/, ''), tools: S.tools.map(t => 'T' + t.nr).join(' '), blocks: r.blocks, total: r.total, used };
  }
  function setupInfo(p) {
    if (F.setupInfo) return F.setupInfo(p);
    const MATS = UI.MATS, num = UI.kurz;
    const s = p.stock || {}, tools = p.tools || [];
    const st = s.L ? `${MATS[s.mat || 'alu'][0]} ${num(s.L)}×${num(s.B)}×${num(s.H)}` : '';
    return [st, tools.length ? tools.map(t => 'T' + t.nr).join(' ') : ''].filter(Boolean).join(' · ');
  }
  $('nameIn').addEventListener('input', e => { S.cur.name = e.target.value; saveState(); $('pname').textContent = curName(); renderFiles(); });
  function libSave(asCopy) {
    const name = (S.cur.name || '').trim() || progName();
    let e = asCopy ? null : libEntry();
    const data = { name, code: ta.value, ...setupData(), saved: Date.now() };
    if (e) Object.assign(e, data);
    else { e = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ...data }; LIB.push(e); }
    if (!saveLib()) { fileMsg('Speichern im Browser fehlgeschlagen – vermutlich ist der Speicher voll.'); return; }
    S.cur = { id: e.id, name, sk: setupKey() }; saveState(); $('pname').textContent = name;
    fileMsg(`Projekt „${name}“ im Browser gespeichert.`);
    renderFiles();
  }
  $('btnLibSave').addEventListener('click', () => libSave(false));
  $('btnLibCopy').addEventListener('click', () => libSave(true));
  $('libList').addEventListener('click', e => {
    const lb = e.target.closest('[data-lib]'), db = e.target.closest('[data-libdel]');
    if (lb) {
      const p = LIB.find(x => x.id === lb.dataset.lib); if (!p) return;
      const go = () => {
        try { applySetup(clone(p)); } catch (er) { /* ältere Einträge ohne Einrichtdaten */ }
        setCode(p.code, p.id, p.name); show('prog');
      };
      if (isKnown()) go(); else armed(lb, 'Ersetzen?', go);
    }
    if (db) {
      const p = LIB.find(x => x.id === db.dataset.libdel); if (!p) return;
      armed(db, 'Wirklich?', () => {
        LIB = LIB.filter(x => x.id !== p.id); saveLib();
        if (S.cur.id === p.id) { S.cur.id = null; saveState(); }
        fileMsg(`Projekt „${p.name}“ aus dem Browser gelöscht.`); renderFiles();
      });
    }
  });
  $('exList').addEventListener('click', e => {
    const b = e.target.closest('[data-ex]'); if (!b) return;
    const ex = EX().find(x => x.id === b.dataset.ex);
    const go = () => { applySetup(JSON.parse(JSON.stringify(ex.setup))); setCode(ex.code, null, ex.id === 'vorlage' ? '' : ex.name); show('prog'); };
    if (isKnown()) go(); else armed(b, 'Ersetzen?', go);
  });
  $('btnNew').addEventListener('click', e => {
    const ex = EX().find(x => x.id === 'vorlage');
    const go = () => { applySetup(JSON.parse(JSON.stringify(ex.setup))); setCode(ex.code, null, ''); renderFiles(); $('nameIn').focus(); fileMsg('Neues Projekt mit Standard-Werkzeugtabelle angelegt – bitte einen Namen vergeben.'); };
    if (isKnown()) go(); else armed(e.currentTarget, 'Verwerfen?', go);
  });
  $('btnOpen').addEventListener('click', () => $('fileIn').click());
  // Einrichtdaten (Werkzeuge, Rohteil, Nullpunkte, Maschine) für Bibliothek und Projektdatei
  function setupData() {
    if (F.setupData) return F.setupData();
    return { tools: clone(S.tools), stock: clone(S.stock), zero: clone(S.zero), machine: clone(S.machine), v: 7 };
  }
  function applySetup(d) {
    if (F.applySetup) { F.applySetup(d); return; }
    const { STOCKED, TOOLED, migrateMks, unshiftVise, setMO, applyMat } = UI;
    if (!Array.isArray(d.tools)) throw new Error('keine Werkzeugtabelle enthalten');
    if (typeof d.v === 'number' && d.v < 4) migrateMks(d);
    else if (d.v === undefined && d.app === 'pal-fraessimulator') migrateMks(d);
    else if (d.v === 6) unshiftVise(d);
    const def = clone(DEFAULTS);
    S.tools = d.tools.map(t => (t && t.type === 'face' && !(t.angle > 0 && t.angle <= 90) ? { ...t, angle: 90 } : t)); S.stock = { ...def.stock, ...d.stock }; S.zero = { ...def.zero, ...d.zero };
    S.machine = { ...def.machine, ...d.machine, tcp: { ...def.machine.tcp, ...(d.machine || {}).tcp } };
    setMO();
    TOOLED.dirty = STOCKED.dirty = false; saveState(); applyMat();
  }
  function projectData() {
    return JSON.stringify({ app: F.app || 'pal-fraessimulator', ...(F.projectHead || {}), typ: 'projekt', name: curName(), code: ta.value, ...setupData() }, null, 2);
  }
  function saveProject() {
    const name = fileName().replace(/\.nc$/, '') + '_projekt.json';
    download(name, projectData(), 'application/json');
    fileMsg(`Projekt gespeichert als ${name}.`);
  }
  $('btnOpenProj').addEventListener('click', () => $('projIn').click());
  function loadFile(e) {
    const f = e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    const base = f.name.replace(/(_projekt)?\.[^.]+$/i, '');
    let ansi = false;
    rd.onload = () => {
      const txt = String(rd.result);
      if (txt.includes('\uFFFD') && !ansi) { ansi = true; rd.readAsText(f, 'windows-1252'); return; }   // ältere NC-Dateien mit Umlauten sind meist nicht UTF-8
      e.target.value = '';
      if (/\.json$/i.test(f.name) || /^\s*\{/.test(txt)) {
        try {
          const d = JSON.parse(txt);
          if (F.checkProject) F.checkProject(d); else if (d.app === 'cnclab-drehen') throw new Error('das ist ein Drehprojekt');
          applySetup(d);
          if (typeof d.code === 'string') { setCode(d.code.replace(/\r\n?/g, '\n'), null, d.name || base); show('prog'); }
          else { interpret(true); UI.GFX.fit(true); renderFiles(); }
          fileMsg(typeof d.code === 'string' ? `Projekt geladen: Programm und Einrichtdaten (${Object.keys(S.tools).length} Werkzeuge) aus ${f.name}.` : `Die Datei enthält nur Einrichtdaten – das Programm ist unverändert.`);
        } catch (err) { fileMsg('Datei konnte nicht gelesen werden: ' + err.message); }
        return;
      }
      setCode(txt.replace(/\r\n?/g, '\n'), null, base); show('prog');
    };
    rd.readAsText(f);
  }
  $('projIn').addEventListener('change', loadFile);
  $('fileIn').addEventListener('change', loadFile);
  $('btnSaveProj').addEventListener('click', saveProject);
  $('btnSave').addEventListener('click', saveProgram);

  return { applySetup, curName, fileName, renderFiles, saveProject, setCode };
};
