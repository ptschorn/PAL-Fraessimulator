/* ===== CNC-Lab Drehen: Oberfläche =====
   Bildschirme: Befehle, Programm, Simulation, Werkzeuge, Rohteil / Nullpunkt, Projekte.
   Gemeinsam mit dem Fräsen (eine Änderung dort wirkt hier mit):
     js/sim/rahmen.js   – Syntaxfarben, Meldungen mit Filter, Programmliste, Reiter, Dialoge, Einstellungen
     js/sim/eingabe.js  – Editor, Eingabezeile, Tastenfeld, Befehlshilfe, Rückgängig
     js/sim/dateien.js  – Projekte: Bibliothek im Browser, Beispiele, Projekt- und NC-Dateien
   Eigenes fürs Drehen: Interpreter (kern.js), Werkstoffmodell (material.js), Ansicht (ansicht.js),
   Befehlshilfe und Tastenbelegung (hilfe.js), hier: Simulation, Positionsanzeige, Werkzeuge, Rohteil.
   Zustand im Browser: localStorage „cnclab-drehen“, gespeicherte Projekte: „cnclab-drehen-projekte“. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (v, d = 3) => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', globalThis.PAL_DEC || ',');
  const fmtS = (v, d = 2) => DREH.fmt(v, d).replace(',', globalThis.PAL_DEC || ',');
  const clone = o => JSON.parse(JSON.stringify(o));
  const KEY = 'cnclab-drehen', LIB = 'cnclab-drehen-projekte';
  const DEFAULT_STOCK = { D: 50, L: 100, di: 0, E: 30, planz: 1, mat: 'stahl' };
  const NEW_PROG = `%1 (NEUES PROGRAMM)
N1 G54 G90 G18
N2 G92 S3000
N3 G96 S180 F0.25 T1 TC1 M4 M8
N4 G0 X52 Z0.5
N5 G1 X-1.6 (PLANDREHEN)
N6 G0 X52 Z2
N7 G14 H0
N8 M30`;

  /* ---------- Zustand ---------- */
  let S;
  const UI_DEF = { help: true, keys: true, keysTools: true, font: 16, dec: '.', nStep: 10, keysStart: 'last', speed0: 5, stopWarn: true, msgMin: false };
  function defaults() {
    return { code: NEW_PROG, tools: clone(DREH.DEFAULT_TOOLS), stock: { ...DEFAULT_STOCK }, zero: { 55: 0, 56: 0, 57: 0 }, wwp: { x: 160, z: 150 },
      view: { dim: '2d', path: true, contour: true, mirror: true, chuck: true, holder: true, cut: false }, single: false, cur: { id: null, name: '' }, msgFilt: 'all', ui: { ...UI_DEF } };
  }
  try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (e) { S = defaults(); }
  S.view = Object.assign(defaults().view, S.view || {});
  S.ui = Object.assign({ ...UI_DEF }, S.speed ? { speed0: S.speed } : {}, S.ui || {});
  if (!S.cur) S.cur = { id: null, name: S.name && S.name !== 'Neues Programm' ? S.name : '' };
  delete S.name; delete S.speed; delete S.saved;
  const migrateTools = tools => { for (const t of Object.values(tools || {})) if (t && DREH.ALIAS[t.typ]) t.typ = DREH.ALIAS[t.typ]; return tools; };
  migrateTools(S.tools);
  // wie beim Fräsen: Dezimaltrenner, Tastenfeld beim Start, Schriftgröße
  globalThis.PAL_DEC = S.ui.dec === '.' ? '.' : ',';
  if (S.ui.keysStart === 'on') S.ui.keys = S.ui.keysTools = true;
  else if (S.ui.keysStart === 'off') S.ui.keys = S.ui.keysTools = false;
  let LH = 26;
  function applyFont() {
    const fs = [14, 16, 19, 22].includes(+S.ui.font) ? +S.ui.font : 16;
    LH = Math.round(fs * 1.625);
    document.documentElement.style.setProperty('--ed-fs', fs + 'px');
    document.documentElement.style.setProperty('--lh', LH + 'px');
  }
  applyFont();
  let saveTimer = null;
  const saveNow = () => { if (window.__palNoSave) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* voll */ } };
  function saveState() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }
  const cfg = () => ({ tools: S.tools, stock: S.stock, zero: S.zero, wwp: S.wwp });

  /* ---------- Dialoge ---------- */
  function ask(title, html, buttons) {
    return new Promise(res => {
      $('askT').textContent = title; $('askB').innerHTML = html;
      $('askF').innerHTML = buttons.map((b, i) => `<button class="btn ${b.cls || ''}" type="button" data-i="${i}">${esc(b.t)}</button>`).join('');
      $('askBack').hidden = false;
      const done = v => { $('askBack').hidden = true; $('askF').onclick = null; document.removeEventListener('keydown', key); res(v); };
      const key = e => { if (e.key === 'Escape') done(buttons[0].v); };
      document.addEventListener('keydown', key);
      $('askF').onclick = e => { const b = e.target.closest('[data-i]'); if (b) done(buttons[+b.dataset.i].v); };
      const last = $('askF').lastElementChild; if (last) last.focus();
    });
  }
  const info = (title, html) => ask(title, html, [{ t: 'OK', v: true, cls: 'go' }]);


  /* ---------- Bildschirme (Bereiche wie beim Fräsen: „drehen“ mit Leiste, „befehle“ nur mit Start) ---------- */
  let screen = 'prog';
  const isDirty = n => (n === 'tools' && TOOLED.dirty) || (n === 'stock' && STOCKED.dirty);
  function show(name, after) {
    if (name !== screen && isDirty(screen)) { askLeave(name, after); return; }
    screen = name;
    const area = name === 'befehle' ? 'befehle' : 'drehen';
    document.body.dataset.area = area;
    try { if (location.hash.slice(1) !== area) history.replaceState(null, '', '#' + area); } catch (e) { /* ohne Adresse */ }
    M_rahmen.showScreen(name);
    if (name === 'prog') { renderEditor(); updateHelp(); }
    if (name === 'sim') { renderPlist(); DVIEW.dirty = true; requestAnimationFrame(() => { DVIEW.fit(); }); }
    if (name === 'tools') TOOLED.enter();
    if (name === 'stock') STOCKED.enter();
    if (name === 'files') renderFiles();
    if (name === 'befehle' && typeof DBEFUI !== 'undefined') DBEFUI.enter();
    else if (typeof DBEFUI !== 'undefined') DBEFUI.clearBack();
    updateSetupKeys(); applyUiToggles();
    if (after) requestAnimationFrame(after);
  }

  /* ---------- Simulationszustand ---------- */
  let RES = null;
  const SIM = { res: null, T: 0, playing: false, single: !!S.single, speed: +S.ui.speed0 || 5, mi: 0, f: 0, grid: null, dyn: [], dynKeys: new Set(), stopAt: null, phase: 0 };

  /* ---------- Gemeinsame Teile mit dem Fräsen (js/sim/*.js) ---------- */
  const isKnownCode = c => c === NEW_PROG || DBEF.some(b => b.ex === c);
  const MATN = { stahl: 'Stahl', alu: 'Aluminium', messing: 'Messing', pom: 'Kunststoff' };
  function setupInfo(p) {
    const st = p.stock || {}, tl = p.tools || {};
    const s1 = st.D ? `${MATN[st.mat] || 'Stahl'} Ø${fmtS(st.D, 1)}×${fmtS(st.L, 1)}${st.di ? ` (Bohrung Ø${fmtS(st.di, 1)})` : ''}` : '';
    const t1 = Object.keys(tl).map(n => 'T' + n).join(' ');
    return [s1, t1].filter(Boolean).join(' · ');
  }
  // Einrichtung (Werkzeuge, Rohteil, Nullpunkte, Werkzeugwechselpunkt) übernehmen
  function applySetup(d) {
    if (d.tools && Object.keys(d.tools).length) S.tools = migrateTools(clone(d.tools));
    S.stock = Object.assign({ ...DEFAULT_STOCK }, d.stock || {});
    S.zero = Object.assign({ 55: 0, 56: 0, 57: 0 }, d.zero || {});
    S.wwp = Object.assign({ x: 160, z: 150 }, d.wwp || {});
    if (typeof TOOLED !== 'undefined') TOOLED.dirty = STOCKED.dirty = false;
    saveState();
  }
  const pickSetup = d => ({ code: String(d.code || ''), tools: d.tools, stock: d.stock, zero: d.zero, wwp: d.wwp });
  const FILES = {
    libKey: LIB, app: 'cnclab-drehen', projectHead: { format: 'cnclab-drehen', version: 2 }, fileBase: 'drehprogramm',
    get examples() { return EXAMPLES; },
    isKnown: isKnownCode, setupInfo, applySetup,
    setupData: () => ({ tools: clone(S.tools), stock: clone(S.stock), zero: clone(S.zero), wwp: clone(S.wwp) }),
    checkProject(d) { if (d.format !== 'cnclab-drehen' && d.app !== 'cnclab-drehen') throw new Error(d.app === 'pal-fraessimulator' ? 'das ist ein Fräsprojekt' : 'kein Drehprojekt'); },
    // ältere Einträge { name, date, data } umstellen
    migrateLib: list => list.map((p, k) => (p && p.data ? { id: 'p' + Date.parse(p.date || 0).toString(36) + k, name: p.name, saved: Date.parse(p.date) || Date.now(), ...pickSetup(p.data) } : p)).filter(Boolean),
    projInfo: () => ({ stock: setupInfo({ stock: S.stock }), tools: Object.keys(S.tools).map(n => 'T' + n).join(' '), blocks: RES ? RES.blocks : 0, total: RES ? RES.total : 0,
      used: RES ? [...new Set(RES.moves.map(m => m.tool).filter(Boolean))].map(n => 'T' + n) : [] })
  };
  const MACH = { kern: DREH, help: DHELP, keys: DKEYS, files: FILES, stockDirtyText: 'Rohteil, Nullpunkte oder Werkzeugwechselpunkt wurden geändert. Sollen die Änderungen übernommen werden?' };
  const UI = {
    MACH, TABS: ['prog', 'sim', 'tools', 'stock', 'files'], STORE_KEY: KEY,
    get $() { return $; }, get $$() { return $$; }, get S() { return S; }, get SIM() { return SIM; },
    get esc() { return esc; }, get fmt() { return fmt; }, get clone() { return clone; },
    get saveState() { return saveState; }, stopSave() { clearTimeout(saveTimer); },
    get interpret() { return interpret; }, get show() { return show; }, get screen() { return screen; }, get isDirty() { return isDirty; },
    get LH() { return LH; }, get applyFont() { return applyFont; },
    get TOOLED() { return TOOLED; }, get STOCKED() { return STOCKED; },
    get GFX() { return GFX; },
    get hlLine() { return M_rahmen.hlLine; }, get armed() { return M_rahmen.armed; }, get fmtTime() { return M_rahmen.fmtTime; },
    get lines() { return M_eingabe.lines; }, get lineFlags() { return M_eingabe.lineFlags; }, get gotoLine() { return M_eingabe.gotoLine; },
    get updateHelp() { return M_eingabe.updateHelp; }, get renderEditor() { return M_eingabe.renderEditor; },
    get ta() { return M_eingabe.ta; }, get inp() { return M_eingabe.inp; }, get editorEl() { return M_eingabe.editorEl; },
    get curLine() { return M_eingabe.curLine; }, set curLine(v) { M_eingabe.curLine = v; },
    get undoReset() { return M_eingabe.undoReset; },
    get progName() { return progName; },
    openRef(id) {
      const i = DBEF.findIndex(b => b.id === id);
      if (i < 0 || typeof DBEFUI === 'undefined') return;
      const line = M_eingabe.curLine;
      show('befehle');
      DBEFUI.lookup(i, { label: '← Zurück zum Programm', note: 'Dein Programm bleibt erhalten.', go: () => M_eingabe.gotoLine(line) });
    },
    seekLine(l) { const m = RES && RES.moves.find(x => x.line === l); if (!m) return false; pause(); seek(m.t0 + 1e-6); return true; }
  };
  // Ansicht für die gemeinsamen Teile: dirty und Einpassen
  const GFX = { set dirty(v) { DVIEW.dirty = v; }, get dirty() { return DVIEW.dirty; }, fit() { requestAnimationFrame(() => DVIEW.fit()); } };
  const progName = () => { const l = M_eingabe.lines().find(x => x.trim().startsWith('%')) || ''; return l.trim() || 'Programm'; };
  const M_rahmen = PALUI.rahmen(UI);
  const { fmtTime, renderPlist, setSimLine, askLeave, updateSetupKeys, armed } = M_rahmen;
  const renderMessages = () => { M_rahmen.renderMessages(); if (RES) M_rahmen.updateProgInfo(); };
  const M_eingabe = PALUI.eingabe(UI);
  const { applyUiToggles, gotoLine, lines, renderEditor, ta, updateHelp, touchScroll, tapClick, ICON_INFO, ICON_WARN } = M_eingabe;

  /* =================== Interpretieren =================== */
  function interpret() {
    RES = DREH.run(ta.value, cfg());
    SIM.res = RES;
    let t = 0;
    for (const m of RES.moves) { m.t0 = t; m.t1 = t + m.dt; t = m.t1; }
    RES.total = t;
    RES.blocks = lines().filter(l => DREH.stripComment(l).code.trim()).length;
    resetSim();
    renderMessages(); renderEditor(); renderPlist(); updateHelp(); updateDRO();
    DVIEW.scene.contours = RES.contours; DVIEW.scene.moves = RES.moves; DVIEW.scene.wz = RES.wz;
    DVIEW.dirty = true;
    $('pname').textContent = M_dateien.curName();
    if (screen === 'files') renderFiles();
  }

  /* =================== Simulation =================== */
  function addDyn(line, lvl, text, key) {
    if (SIM.dynKeys.has(key)) return;
    SIM.dynKeys.add(key); SIM.dyn.push({ lvl, line, text });
    renderMessages();
    if (lvl === 'crash' || lvl === 'err') { if (S.ui.stopWarn !== false) pause(); flash(); renderEditor(); renderPlist(); }
  }
  function flash() { const v = $('viewport'); v.style.setProperty('--flash', 1); setTimeout(() => v.style.setProperty('--flash', 0), 450); }

  /* =================== Simulation =================== */
  function resetSim() {
    leavePart();
    SIM.grid = DMAT.create(S.stock);
    SIM.T = 0; SIM.mi = 0; SIM.f = 0; SIM.dyn = []; SIM.dynKeys = new Set(); SIM.stopAt = null;
    DVIEW.scene.grid = SIM.grid; DVIEW.scene.stock = S.stock; DVIEW.scene.tools = S.tools;
    DVIEW.resetGrid();
    updateScene();
  }
  function posOf(m, f) { return { z: m.a.z + (m.b.z - m.a.z) * f, r: m.a.r + (m.b.r - m.a.r) * f }; }
  const shapes = {};
  function shapeOf(n) {
    const t = S.tools[n]; if (!t) return null;
    const k = JSON.stringify(t);
    if (!shapes[n] || shapes[n].k !== k) shapes[n] = { k, s: DREH.toolShape(t) };
    return shapes[n].s;
  }
  function stamp(m, f0, f1) {
    if (!m.tool || f1 <= f0) return;
    const sh = shapeOf(m.tool); if (!sh) return;
    const a = posOf(m, f0), b = posOf(m, f1), g = SIM.grid;
    const n = m.pitch ? DMAT.sweepThread(g, sh, a, b, m.pitch, SIM.phase) : DMAT.sweep(g, sh, a, b);
    if (n > 0) {
      const area = n * g.h * g.h;
      if (m.kind === 'G0' && area > 0.2) addDyn(m.line, 'crash', 'Eilgang im Werkstoff – das Werkzeug fährt mit G0 durch das Material. Vorher freifahren oder G1 verwenden.', 'g0' + m.line);
      if (!m.spin && area > 0.02) addDyn(m.line, 'crash', 'Das Werkzeug schneidet bei stehender Spindel – vorher M3 oder M4.', 'sp' + m.line);
    }
    if (DMAT.chuckHit(g, sh, a, b)) addDyn(m.line, 'crash', 'Kollision mit dem Spannfutter – das Werkzeug fährt in die Backen.', 'ch' + m.line);
  }
  function advance(T) {
    if (!RES) return;
    const M = RES.moves;
    while (SIM.mi < M.length) {
      const m = M[SIM.mi];
      if (T < m.t0) break;
      const f = m.dt > 0 ? Math.min(1, (T - m.t0) / m.dt) : 1;
      if (f > SIM.f) { stamp(m, SIM.f, f); SIM.f = f; }
      if (f >= 1 - 1e-12) { SIM.mi++; SIM.f = 0; } else break;
    }
    SIM.T = T;
  }
  function seek(T) {
    T = Math.max(0, Math.min(T, RES ? RES.total : 0));
    if (T < SIM.T - 1e-9) {
      SIM.grid = DMAT.create(S.stock); DVIEW.scene.grid = SIM.grid; DVIEW.resetGrid();
      SIM.mi = 0; SIM.f = 0; SIM.T = 0; SIM.dyn = []; SIM.dynKeys = new Set(); renderMessages();
    }
    advance(T); updateScene();
  }
  function curMove() {
    if (!RES || !RES.moves.length) return null;
    const M = RES.moves;
    if (SIM.mi < M.length) return { m: M[SIM.mi], f: SIM.f, i: SIM.mi };
    return { m: M[M.length - 1], f: 1, i: M.length - 1 };
  }
  function updateScene() {
    const c = curMove();
    const sc = DVIEW.scene;
    if (c) { sc.P = posOf(c.m, c.f); sc.tool = c.m.tool; sc.upto = c.f > 0 ? c.i : c.i - 1; sc.spin = SIM.playing && c.m.spin ? c.m.spin : 0; sc.spinN = c.m.n; }
    else if (RES) { sc.P = RES.home; sc.tool = 0; sc.upto = -1; sc.spin = 0; }
    sc.playing = SIM.playing;
    if (partOn() && (SIM.playing || !RES || SIM.T < RES.total - 1e-9)) leavePart();
    partUI();
    DVIEW.dirty = true;
    updateDRO();
    setSimLine(c && SIM.T > 0 ? c.m.line : -1);
    $('timeline').value = RES && RES.total > 0 ? Math.round(SIM.T / RES.total * 1000) : 0;
    $('timeTxt').textContent = `${fmtTime(SIM.T)} / ${fmtTime(RES ? RES.total : 0)}`;
  }
  function play() {
    if (!RES || !RES.moves.length) return;
    if (RES.msgs.some(m => m.lvl === 'err')) { const e = RES.msgs.find(m => m.lvl === 'err'); info('Programm hat Fehler', `<p>Die Simulation läuft bis zum Fehler in Zeile ${e.line + 1}:</p><p>${esc(e.text)}</p>`); }
    if (SIM.T >= RES.total - 1e-9) { resetSim(); }
    if (SIM.single) {
      // bis zum Ende des aktuellen Satzes
      const c = curMove(); const line = c ? c.m.line : -1;
      let end = SIM.T;
      for (let i = c ? c.i : 0; i < RES.moves.length; i++) { const m = RES.moves[i]; if (m.line !== line && m.t0 > SIM.T + 1e-9) break; end = m.t1; }
      // nächster Satz, wenn wir am Ende eines Satzes stehen
      if (end <= SIM.T + 1e-9 && c) { const nx = RES.moves.find(m => m.t0 >= SIM.T - 1e-9 && m.line !== line); if (nx) { const l2 = nx.line; end = nx.t1; for (const m of RES.moves) if (m.line === l2 && m.t0 >= nx.t0) end = m.t1; } }
      SIM.stopAt = end;
    } else SIM.stopAt = null;
    SIM.playing = true; setPlayBtn();
  }
  function pause() { SIM.playing = false; SIM.stopAt = null; setPlayBtn(); updateScene(); }
  function setPlayBtn() {
    $('btnPlay').classList.toggle('stop', SIM.playing);
    $('btnPlay').innerHTML = SIM.playing ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor"/></svg><span class="sr">Pause</span>'
      : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg><span class="sr">Zyklus-Start</span>';
    $('btnPlay').title = SIM.playing ? 'Pause' : 'Zyklus-Start';
  }
  $('btnPlay').addEventListener('click', () => { if (SIM.playing) pause(); else play(); });
  $('btnReset').addEventListener('click', () => { pause(); resetSim(); renderMessages(); renderEditor(); renderPlist(); });
  $('btnPlay').title = 'Zyklus-Start';
  $('btnEnd').addEventListener('click', () => { pause(); if (RES) seek(RES.total); });
  $('mAuto').addEventListener('click', () => { SIM.single = false; S.single = false; saveState(); syncMode(); });
  $('mSingle').addEventListener('click', () => { SIM.single = true; S.single = true; saveState(); syncMode(); });
  function syncMode() { $('mAuto').setAttribute('aria-pressed', String(!SIM.single)); $('mSingle').setAttribute('aria-pressed', String(SIM.single)); }
  $('speedSel').value = String(SIM.speed); if (!$('speedSel').value) { $('speedSel').value = '5'; SIM.speed = 5; }
  $('speedSel').addEventListener('change', e => { SIM.speed = +e.target.value; });
  $('timeline').addEventListener('input', e => { const v = +e.target.value; pause(); if (RES) seek(RES.total * v / 1000); });

  /* Positionsanzeige und Technologie */
  function updateDRO() {
    const c = curMove(), wz = RES ? RES.wz : 0;
    const P = DVIEW.scene.P || { z: 0, r: 0 };
    $('droX').textContent = fmt(2 * P.r); $('droZ').textContent = fmt(P.z - wz);
    if (c && SIM.T > 0) {
      let end = c.m;
      if (RES) for (let i = c.i; i < RES.moves.length && RES.moves[i].line === c.m.line; i++) end = RES.moves[i];
      $('rwX').textContent = fmt(2 * (end.b.r - P.r)); $('rwZ').textContent = fmt(end.b.z - P.z);
      const m = c.m, t = S.tools[m.tool];
      $('techT').textContent = t ? `T${m.tool} · ${t.name || DREH.TOOLTYPES[t.typ].short}` : '–';
      $('techS').textContent = m.spin ? `${m.n} 1/min` : 'Spindel aus';
      $('barS').style.width = Math.min(100, m.n / 45) + '%';
      $('techSd').textContent = m.spin ? (m.spin === 3 ? 'M3' : 'M4') : 'M5';
      $('techF').textContent = m.kind === 'G0' ? 'Eilgang' : m.pitch ? `P ${fmtS(m.pitch)} mm` : (m.g95 ? `${fmtS(m.F, 3)} mm/U` : `${fmtS(m.F, 0)} mm/min`);
      $('barF').style.width = Math.min(100, (m.kind === 'G0' ? 8000 : m.vf) / 80) + '%';
      $('techFd').textContent = m.kind === 'G0' ? '' : `${m.vf} mm/min`;
      const vc = Math.PI * 2 * Math.abs(P.r) * m.n / 1000;
      $('techVc').textContent = m.spin ? `vc = ${fmtS(vc, 0)} m/min${m.g96 ? ` (G96 S${fmtS(m.Svc, 0)})` : ' (G97)'}` : '';
      $('modal').textContent = [m.kind === 'G4' ? 'G4' : m.kind, m.g95 ? 'G95' : 'G94', m.g96 ? 'G96' : 'G97', 'G' + m.srk, m.cool ? 'M8' : 'M9', m.cycle || ''].filter(Boolean).join(' ');
      $('techN').textContent = lines()[m.line] || '';
    } else {
      for (const id of ['rwX', 'rwZ']) $(id).textContent = fmt(0);
      $('techT').textContent = '–'; $('techS').textContent = ''; $('techF').textContent = ''; $('techSd').textContent = ''; $('techFd').textContent = ''; $('techVc').textContent = ''; $('modal').textContent = ''; $('techN').textContent = '';
      $('barS').style.width = '0'; $('barF').style.width = '0';
    }
  }

  /* Ansicht */
  DVIEW.init($('c2d'), $('c3d'));
  if (!DVIEW.has3D) { $('noGL').hidden = false; S.view.dim = '2d'; }
  function syncView() {
    const v = S.view, o = DVIEW.scene.opt;
    Object.assign(o, { path: v.path, contour: v.contour, mirror: v.mirror, chuck: v.chuck, holder: v.holder, cut: v.cut });
    const m = DVIEW.setMode(v.dim);
    for (const b of $$('#dimSw [data-dim]')) b.setAttribute('aria-pressed', String(b.dataset.dim === m));
    const pairs = { btnPath: 'path', btnContour: 'contour', btnMirror: 'mirror', btnChuck: 'chuck', btnHolder: 'holder', btnCut: 'cut' };
    for (const [id, k] of Object.entries(pairs)) $(id).setAttribute('aria-pressed', String(!!v[k]));
    $('btnCut').hidden = m !== '3d'; $('btnFront').hidden = m !== '3d'; $('btnMirror').hidden = m !== '2d';
    $('pathLegend').hidden = !v.path || m !== '2d';
    DVIEW.dirty = true;
  }
  $('dimSw').addEventListener('click', e => { const b = e.target.closest('[data-dim]'); if (!b) return; S.view.dim = b.dataset.dim; saveState(); syncView(); requestAnimationFrame(() => DVIEW.fit()); });
  $('btnView').addEventListener('click', () => { const open = $('vmenu').hidden; $('vmenu').hidden = !open; $('btnView').setAttribute('aria-expanded', String(open)); });
  document.addEventListener('pointerdown', e => { if (!$('vmenu').hidden && !e.target.closest('#viewMenu')) { $('vmenu').hidden = true; $('btnView').setAttribute('aria-expanded', 'false'); } });
  $('btnFit').addEventListener('click', () => DVIEW.fit());
  $('btnFront').addEventListener('click', () => DVIEW.front());
  for (const [id, k] of Object.entries({ btnPath: 'path', btnContour: 'contour', btnMirror: 'mirror', btnChuck: 'chuck', btnHolder: 'holder', btnCut: 'cut' })) {
    $(id).addEventListener('click', () => { S.view[k] = !S.view[k]; saveState(); syncView(); if (k === 'mirror') DVIEW.fit(); });
  }
  /* Fertigteil: am Programmende „Bauteil herausnehmen“, dann STL speichern und Messen (wie beim Fräsen) */
  let partCam = null;
  function partOn() { return DVIEW.scene.opt.part; }
  function leavePart() {
    measSet(false);
    if (!partOn()) return;
    DVIEW.scene.opt.part = false;
    if (partCam) { DVIEW.camState(partCam); partCam = null; } else DVIEW.fit();
    partUI(); DVIEW.dirty = true;
  }
  function partUI() {
    const on = partOn();
    const atEnd = !!(RES && RES.total > 0 && SIM.T >= RES.total - 1e-9 && !SIM.playing && RES.moves.some(m => m.tool));
    $('partBar').hidden = !(atEnd || on);
    $('btnPart').hidden = on;
    $('btnPartBack').hidden = !on; $('btnStl').hidden = !on;
    $('btnMeasure').hidden = !on;
    $('pathLegend').style.visibility = on ? 'hidden' : '';
    if (!on) measSet(false);
  }
  $('btnPart').addEventListener('click', () => {
    if (SIM.playing) pause();
    partCam = DVIEW.camState();
    DVIEW.scene.opt.part = true;
    if (DVIEW.has3D && S.view.dim !== '3d') { S.view.dim = '3d'; syncView(); }
    DVIEW.fit(); partUI();
  });
  $('btnPartBack').addEventListener('click', () => leavePart());
  $('btnStl').addEventListener('click', () => {
    const b = DVIEW.stl(); if (!b) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([b], { type: 'model/stl' }));
    a.download = M_dateien.fileName().replace(/\.nc$/, '') + '.stl';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  });
  // Messen: zwei Punkte am herausgenommenen Bauteil antippen
  const MEAS = { on: false, pts: [] };
  const f3 = v => fmt(Math.abs(v) < 0.0005 ? 0 : v);
  function measSet(on) {
    MEAS.on = on; MEAS.pts = [];
    $('btnMeasure').setAttribute('aria-pressed', String(on));
    DVIEW.scene.opt.measure = on;
    $('viewport').classList.toggle('measuring', on);
    measRender(); DVIEW.dirty = true;
  }
  function measRender() {
    const box = $('measBox'), svg = $('measSvg');
    if (!MEAS.on) { svg.innerHTML = ''; box.hidden = true; return; }
    const sp = MEAS.pts.map(p => DVIEW.project(p));
    let h = '';
    if (sp.length === 2 && sp[0] && sp[1]) h += `<line x1="${sp[0][0]}" y1="${sp[0][1]}" x2="${sp[1][0]}" y2="${sp[1][1]}" class="ml"/>`;
    sp.forEach((q, i) => { if (q) h += `<circle cx="${q[0]}" cy="${q[1]}" r="5" class="mp"/><text x="${q[0] + 8}" y="${q[1] - 8}" class="mt">${i + 1}</text>`; });
    if (svg._h !== h) { svg.innerHTML = h; svg._h = h; }
    const wz = RES ? RES.wz : 0, P = MEAS.pts, row = (k, v) => `<span>${k}</span><b>${v}</b>`, X = '<button type="button" class="mx" data-m="off" aria-label="Messen beenden">✕</button>';
    const pc = p => `Ø${f3(2 * p.r)} Z${f3(p.z - wz)}`;
    let html;
    if (!P.length) html = `<div class="mh">Messen</div><div class="mi">Punkt 1 am Werkstück antippen</div>${X}`;
    else if (P.length === 1) html = `<div class="mh">Messen</div><div class="mg">${row('Ø', f3(2 * P[0].r))}${row('Z', f3(P[0].z - wz))}</div><div class="mi">Punkt 2 antippen</div>${X}`;
    else {
      const d = P[0].w && P[1].w ? Math.hypot(P[1].w[0] - P[0].w[0], P[1].w[1] - P[0].w[1], P[1].w[2] - P[0].w[2]) : Math.hypot(P[1].z - P[0].z, P[1].r - P[0].r);
      html = `<div class="mh">Messen</div><div class="mg">${row('Abstand', f3(d) + ' mm')}${row('ΔZ', f3(P[1].z - P[0].z))}${row('ΔØ', f3(2 * (P[1].r - P[0].r)))}${row('ΔR', f3(P[1].r - P[0].r))}</div>` +
        `<div class="mi">1: ${pc(P[0])}<br>2: ${pc(P[1])}</div><div class="mi dim">Werkstückkoordinaten · neuer Punkt beginnt neu</div>${X}`;
    }
    if (box._h !== html) { box.innerHTML = html; box._h = html; }
    box.hidden = false;
  }
  $('btnMeasure').addEventListener('click', () => measSet(!MEAS.on));
  $('measBox').addEventListener('click', e => { if (e.target.closest('[data-m="off"]')) measSet(false); });
  DVIEW.onPick(p => {
    if (!MEAS.on || !p || p.raw) return;
    if (MEAS.pts.length >= 2) MEAS.pts = [];
    MEAS.pts.push(p); measRender(); DVIEW.dirty = true;
  });

  /* Hauptschleife */
  let lastT = performance.now();
  function frame(now) {
    const dt = Math.min(100, now - lastT); lastT = now;
    if (SIM.playing && RES) {
      let T = SIM.T + dt / 1000 * SIM.speed;
      if (SIM.stopAt !== null && T >= SIM.stopAt) { T = SIM.stopAt; }
      if (T >= RES.total) T = RES.total;
      advance(T); updateScene();
      if ((SIM.stopAt !== null && T >= SIM.stopAt - 1e-9) || T >= RES.total - 1e-9) pause();
    }
    if (screen === 'sim' && (DVIEW.dirty || DVIEW.spinning)) { DVIEW.draw(dt); if (MEAS.on) measRender(); }
    requestAnimationFrame(frame);
  }

  /* =================== Werkzeuge (wie beim Fräsen: Änderungen erst mit „Übernehmen“) =================== */
  const SWATCHES = ['#e8a33d', '#3d8fe8', '#36b37e', '#d65db1', '#e8603d', '#8a6be8', '#2fb8c9', '#b5a92f', '#d64545', '#5c6bc0', '#7cb342', '#8d6e63'];
  const TT = t => DREH.TOOLTYPES[t.typ] || DREH.TOOLTYPES.cnmg;
  const ICONS = {
    ins: '<path d="M6 26L10 8l14-4-4 18z" fill="currentColor"/>',
    inner: '<path d="M2 14h16v6H2z" fill="currentColor" opacity=".6"/><path d="M18 22l2-12 6-2-2 12z" fill="currentColor"/>',
    groove: '<path d="M10 2h8v14h-8z" fill="currentColor" opacity=".6"/><path d="M11 16h6v12h-6z" fill="currentColor"/>',
    thread: '<path d="M6 4h16v12H6z" fill="currentColor" opacity=".6"/><path d="M8 16h12l-6 11z" fill="currentColor"/>',
    drill: '<path d="M2 11h18v8H2z" fill="currentColor"/><path d="M20 11l6 4-6 4z" fill="currentColor"/><path d="M5 11l4 8M10 11l4 8M15 11l4 8" stroke="#fff" stroke-width="1"/>'
  };
  const iconOf = T => T.bohr ? ICONS.drill : T.gew ? ICONS.thread : T.stech ? ICONS.groove : T.srk === 'innen' ? ICONS.inner : ICONS.ins;
  // Felder je Werkzeugart: [Schlüssel, Bezeichnung, Einheit, Vorgabe]
  function fieldsOf(t) {
    const T = TT(t);
    if (T.srk) return [['r', 'Eckenradius r', 'mm', T.r], ['k', 'Einstellwinkel κr', '°', T.k], ['ic', 'Plattengröße (Inkreis-Ø)', 'mm', T.ic]];
    if (T.stech) return [['b', 'Schneidenbreite b', 'mm', 3], ['r', 'Eckenradius r', 'mm', 0.2], ['H', 'max. Stechtiefe', 'mm', 14]];
    if (T.gew) return [['fl', 'Flankenwinkel', '°', 60]];
    return [['d', 'Ø D', 'mm', 10], ['angle', 'Spitzenwinkel', '°', 118], ['L', 'Auskraglänge', 'mm', 60]];
  }
  const val = (t, f) => (t[f[0]] !== undefined && t[f[0]] !== '' ? +t[f[0]] : f[3]);
  function rAngle(t) {
    const T = TT(t);
    if (T.srk) return 'κ' + fmtS(+t.k || T.k, 0) + '°';
    if (T.bohr) return fmtS(+t.angle || 118, 0) + '°';
    if (T.gew) return fmtS(+t.fl || 60, 0) + '°';
    return '–';
  }
  function toolSketch(t) {
    const T = TT(t), sh = DREH.toolShape(t), parts = DREH.holderParts(t), col = DVIEW.toolColor(t);
    const near = parts.flatMap(p => p.poly).filter(p => Math.hypot(p.z, p.r) < (T.bohr ? 80 : 40));
    const all = sh.concat(near, [{ z: 0, r: 0 }]);
    const z0 = Math.min(...all.map(p => p.z)) - 4, z1 = Math.max(...all.map(p => p.z)) + 4, r0 = Math.min(...all.map(p => p.r)) - 10, r1 = Math.max(...all.map(p => p.r)) + 4;
    const Wd = 214, Hd = 240, sc = Math.min(Wd / (z1 - z0), Hd / (r1 - r0)), ox = (Wd - (z1 - z0) * sc) / 2;
    const X = z => ox + (z - z0) * sc, Y = r => (r1 - r) * sc + (Hd - (r1 - r0) * sc) / 2;
    const pts = p => p.map(q => `${X(q.z).toFixed(1)},${Y(q.r).toFixed(1)}`).join(' ');
    const lab = (x, y, s2, a = 'start') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" font-family="IBM Plex Mono, Consolas, monospace" font-size="13" font-weight="600" fill="#1d4f86">${s2}</text>`;
    let o = `<svg role="img" aria-label="Skizze ${esc(t.name || T.name)}" width="${Wd}" height="${Hd}" viewBox="0 0 ${Wd} ${Hd}">
      <defs><clipPath id="tdClip"><rect width="${Wd}" height="${Hd}"/></clipPath></defs><g clip-path="url(#tdClip)">`;
    for (const p of parts) o += `<polygon points="${pts(p.poly)}" fill="${p.shank || p.bar ? '#4d5560' : '#6f7a86'}" stroke="#3d454f" stroke-width=".8"/>`;
    o += `<polygon points="${pts(sh)}" fill="${col}" stroke="#5b4a3a" stroke-width=".9"/></g>`;
    o += `<path d="M0 ${Y(0).toFixed(1)}H${Wd}M${X(0).toFixed(1)} 0V${Hd}" stroke="#1c232b" stroke-width=".7" stroke-dasharray="5 3"/>`;
    o += `<circle cx="${X(0).toFixed(1)}" cy="${Y(0).toFixed(1)}" r="3.5" fill="#e6474d"/>` + `<text x="${(X(0) - 6).toFixed(1)}" y="${(Y(0) + 15).toFixed(1)}" text-anchor="end" font-family="IBM Plex Sans, sans-serif" font-size="12" font-weight="700" fill="#e6474d">P</text>`;
    if (T.srk) o += lab(Wd - 6, Hd - 8, `κr ${fmtS(+t.k || T.k, 0)}° · ε ${T.w}° · r${fmtS(+t.r || 0, 1)}`, 'end');
    else if (T.stech) o += lab(Wd - 6, Hd - 8, `b ${fmtS(+t.b || 3, 1)} · r${fmtS(+t.r || 0, 1)}`, 'end');
    else if (T.gew) o += lab(Wd - 6, Hd - 8, `${fmtS(+t.fl || 60, 0)}°`, 'end');
    else o += lab(Wd - 6, Hd - 8, `Ø ${fmtS(+t.d || 10, 1)} · ${fmtS(+t.angle || 118, 0)}°`, 'end');
    return o + '</svg>';
  }
  const HINT = t => {
    const T = TT(t);
    if (T.srk) return `${T.name}. P ist die theoretische Schneidenspitze. Der Eckenradius r wird mit G41/G42 ausgeglichen; die letzten zwei Ziffern der Plattenbezeichnung nennen ihn in Zehntelmillimetern (…08 = r 0,8). Der Einstellwinkel κr ist durch den Halter festgelegt – über 90° kann das Werkzeug an Planschultern hochfahren.`;
    if (T.stech) return `${T.name}. P ist die Schneidenecke auf der Seite zum Futter${T.stech === 'axial' ? ' (unten)' : ''}. Die Schneidenbreite b muss zum Einstich passen; tiefer als die Stechtiefe kann die Klinge nicht eintauchen.`;
    if (T.gew) return `${T.name}. P ist die Spitze des Profils. Metrische Gewinde haben 60°, Whitworth-Rohrgewinde 55°. Drehzahl beim Gewinden mit G97 festhalten.`;
    return 'Bohren auf der Drehmitte mit G84 (vorher G0 X0). Spitzenwinkel meist 118°; die Bohrtiefe bezieht sich auf die Bohrerspitze.';
  };
  const TOOLED = {
    D: null, sel: 0, dirty: false,
    enter() { if (!this.dirty) this.D = Object.entries(clone(S.tools)).map(([nr, t]) => ({ nr: +nr, ...t })).sort((a, b) => a.nr - b.nr); this.sel = Math.min(this.sel, Math.max(0, this.D.length - 1)); this.render(); },
    render() { this.table(); this.detail(); updateSetupKeys(); },
    table() {
      $('toolTable').tBodies[0].innerHTML = this.D.map((t, i) => {
        const T = TT(t), col = DVIEW.toolColor(t);
        const w = T.stech ? fmtS(+t.b || 3, 1) : T.bohr ? 'Ø' + fmtS(+t.d || 10, 1) : '–';
        return `<tr class="${i === this.sel ? 'sel' : ''}" data-i="${i}" tabindex="0" aria-selected="${i === this.sel}">
          <td class="l tart"><svg width="16" height="19" viewBox="0 0 28 30" aria-hidden="true" style="color:${col}">${iconOf(T)}</svg>${esc(T.short)}</td>
          <td class="l tn"><span class="tsw" style="background:${col}"></span>T${t.nr}</td><td class="l ui">${esc(t.name || '')}</td>
          <td>${T.srk || T.stech ? fmtS(+t.r || 0, 1) : '–'}</td><td>${rAngle(t)}</td><td>${w}</td></tr>`;
      }).join('') || '<tr><td colspan="6" class="l ui" style="color:var(--muted)">Keine Werkzeuge – mit „Neues Werkzeug“ anlegen.</td></tr>';
      $('toolCount').textContent = `${this.D.length} Werkzeug${this.D.length === 1 ? '' : 'e'}`;
    },
    detail() {
      const t = this.D[this.sel];
      if (!t) { for (const id of ['tdSketch', 'tdColor', 'tdTypes', 'tdFields', 'tdHint']) $(id).innerHTML = ''; $('tdTitle').textContent = 'Kein Werkzeug'; return; }
      const T = TT(t);
      $('tdTitle').textContent = `T${t.nr} · ${t.name || T.def}`;
      $('tdState').textContent = this.dirty ? 'geändert – noch nicht übernommen' : 'wird bearbeitet';
      $('tdSketch').innerHTML = toolSketch(t);
      const grps = {};
      for (const [k, v] of Object.entries(DREH.TOOLTYPES)) (grps[v.grp] = grps[v.grp] || []).push(`<option value="${k}"${k === t.typ ? ' selected' : ''}>${esc(v.name)}</option>`);
      $('tdTypes').innerHTML = `<select id="tdTypeSel" aria-label="Werkzeugart">${Object.entries(grps).map(([g, o]) => `<optgroup label="${esc(g)}">${o.join('')}</optgroup>`).join('')}</select>`;
      const fld = (k, lbl, unit, v, type = 'number') => `<label class="fld"><span class="lbl">${lbl}</span><span class="field"><input data-k="${k}" type="${type}" ${type === 'number' ? `step="any" min="0" inputmode="${S.ui.keysTools === false ? 'decimal' : 'none'}"` : 'maxlength="40"'} value="${esc(v)}">${unit ? `<em>${unit}</em>` : ''}</span></label>`;
      $('tdFields').innerHTML = fld('nr', 'T-Nummer', '', t.nr) + fld('name', 'Name', '', t.name || '', 'text') + fieldsOf(t).map(f => fld(f[0], f[1], f[2], val(t, f))).join('');
      $('tdColor').innerHTML = `<div class="fld"><span class="lbl">Farbe in der Simulation</span><div class="colrow">` +
        SWATCHES.map(c => `<button type="button" class="csw" data-col="${c}" style="background:${c}" aria-label="Farbe ${c}" aria-pressed="${DVIEW.toolColor(t).toLowerCase() === c}"></button>`).join('') + `</div></div>`;
      this.hint();
    },
    hint(msg) {
      const t = this.D[this.sel], h = $('tdHint'); if (!t) return;
      const dup = this.D.filter(x => x.nr === t.nr).length > 1;
      const warn = !!msg || dup;
      h.className = 'hintbox tdhint' + (warn ? ' warn' : '');
      h.innerHTML = (warn ? ICON_WARN : ICON_INFO) + `<span>${msg || (dup ? `<b>T${t.nr}</b> ist doppelt vergeben – bitte eine andere Nummer eintragen.` : esc(HINT(t)))}</span>`;
    },
    change() { this.dirty = true; $('tdState').textContent = 'geändert – noch nicht übernommen'; updateSetupKeys(); },
    apply() {
      if (!this.dirty) return true;
      const dupI = this.D.findIndex((x, i) => this.D.some((y, j) => j < i && y.nr === x.nr));
      if (dupI >= 0) { this.sel = dupI; this.render(); this.hint(`T${this.D[dupI].nr} ist doppelt vergeben. Bitte eine andere Nummer eintragen, z. B. T${this.nextNr()} – erst dann kann übernommen werden.`); return false; }
      const o = {};
      for (const t of this.D) { const c = clone(t); delete c.nr; o[t.nr] = c; }
      S.tools = o; this.dirty = false; saveState(); interpret(); this.render();
      return true;
    },
    cancel() { this.dirty = false; this.enter(); },
    nextNr() { let n = 1; while (this.D.some(t => t.nr === n)) n++; return n; }
  };
  $('toolTable').addEventListener('click', e => { const tr = e.target.closest('tr[data-i]'); if (!tr) return; TOOLED.sel = +tr.dataset.i; TOOLED.table(); TOOLED.detail(); });
  $('toolTable').addEventListener('keydown', e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault(); TOOLED.sel = Math.max(0, Math.min(TOOLED.D.length - 1, TOOLED.sel + (e.key === 'ArrowDown' ? 1 : -1)));
    TOOLED.table(); TOOLED.detail(); const r = $('toolTable').querySelector(`tr[data-i="${TOOLED.sel}"]`); if (r) r.focus();
  });
  $('tdTypes').addEventListener('change', e => {
    if (e.target.id !== 'tdTypeSel') return;
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    const old = TT(t), keepName = t.name && t.name !== old.def && !t.name.startsWith(old.def);
    t.typ = e.target.value; const T = TT(t);
    for (const k of ['r', 'k', 'ic', 'b', 'H', 'fl', 'd', 'angle', 'L']) delete t[k];
    t.r = T.r; if (T.stech) t.b = 3; if (T.bohr) { t.d = 10; t.angle = 118; }
    if (!keepName) t.name = T.def + (T.stech ? ' 3 mm' : T.bohr ? ' Ø10' : '');
    TOOLED.change(); TOOLED.table(); TOOLED.detail();
  });
  $('tdColor').addEventListener('click', e => { const b = e.target.closest('[data-col]'); if (!b) return; const t = TOOLED.D[TOOLED.sel]; if (!t) return; t.color = b.dataset.col; TOOLED.change(); TOOLED.render(); });
  $('tdFields').addEventListener('input', e => {
    const k = e.target.dataset.k; if (!k) return;
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    if (k === 'name') t.name = e.target.value;
    else {
      const v = parseFloat(String(e.target.value).replace(',', '.'));
      if (!Number.isFinite(v)) return;
      if (k === 'nr') {
        const nr = Math.max(1, Math.round(v)), other = TOOLED.D.find((x, i) => i !== TOOLED.sel && x.nr === nr);
        e.target.closest('.field').classList.toggle('bad', !!other);
        if (other) { TOOLED.hint(`T${nr} ist schon vergeben (${esc(other.name || '')}). Nächste freie Nummer: T${TOOLED.nextNr()}.`); return; }
        t.nr = nr;
      } else t[k] = Math.max(0, v);
    }
    TOOLED.change(); TOOLED.table();
    $('tdTitle').textContent = `T${t.nr} · ${t.name || TT(t).def}`;
    $('tdSketch').innerHTML = toolSketch(t); TOOLED.hint();
  });
  $('tdFields').addEventListener('focusout', e => { if (e.target.dataset.k !== 'nr') return; const t = TOOLED.D[TOOLED.sel]; if (!t) return; e.target.value = t.nr; e.target.closest('.field').classList.remove('bad'); TOOLED.hint(); });
  $('btnToolNew').addEventListener('click', () => { TOOLED.D.push({ nr: TOOLED.nextNr(), typ: 'cnmg', r: 0.8, name: 'CNMG 120408' }); TOOLED.sel = TOOLED.D.length - 1; TOOLED.change(); TOOLED.render(); });
  $('btnToolCopy').addEventListener('click', () => { const t = TOOLED.D[TOOLED.sel]; if (!t) return; TOOLED.D.splice(TOOLED.sel + 1, 0, { ...clone(t), nr: TOOLED.nextNr() }); TOOLED.sel++; TOOLED.change(); TOOLED.render(); });
  $('btnToolDel').addEventListener('click', e => {
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    armed(e.currentTarget, `T${t.nr} löschen?`, () => { TOOLED.D.splice(TOOLED.sel, 1); TOOLED.sel = Math.max(0, Math.min(TOOLED.sel, TOOLED.D.length - 1)); TOOLED.change(); TOOLED.render(); });
  });
  $('btnFactory').addEventListener('click', e => armed(e.currentTarget, 'Alles zurücksetzen?', () => {
    S.tools = clone(DREH.DEFAULT_TOOLS); S.stock = { ...DEFAULT_STOCK }; S.zero = { 55: 0, 56: 0, 57: 0 }; S.wwp = { x: 160, z: 150 };
    TOOLED.dirty = false; STOCKED.dirty = false; saveState(); interpret(); TOOLED.enter();
  }));

  /* =================== Rohteil / Nullpunkt =================== */
  const stockIds = { stD: 'D', stL: 'L', stDi: 'di', stE: 'E', stPz: 'planz' };
  // Entwurf wie beim Fräsen: Eingaben wirken erst mit „Übernehmen“
  const STOCKED = {
    D: null, dirty: false,
    enter() { if (!this.dirty) this.D = { stock: clone(S.stock), zero: clone(S.zero), wwp: clone(S.wwp) }; renderStock(true); updateSetupKeys(); },
    change() { this.dirty = true; updateSetupKeys(); },
    apply() { if (!this.dirty) return true; S.stock = this.D.stock; S.zero = this.D.zero; S.wwp = this.D.wwp; this.dirty = false; saveState(); interpret(); this.enter(); return true; },
    cancel() { this.dirty = false; this.enter(); }
  };
  function renderStock(all) {
    const SD = STOCKED.D || { stock: S.stock, zero: S.zero, wwp: S.wwp };
    if (all) {
      for (const [id, k] of Object.entries(stockIds)) $(id).value = SD.stock[k];
      $('stMat').value = SD.stock.mat || 'stahl';
      $('wwX').value = SD.wwp.x; $('wwZ').value = SD.wwp.z;
    }
    const st = SD.stock, A = st.L - st.E, wz = A - st.planz;
    $('zpTable').querySelector('tbody').innerHTML = [54, 55, 56, 57].map(n => `<tr><td class="l"><b>G${n}</b></td><td>${n === 54 ? '0,000' : `<input class="zpin" type="number" step="any" data-z="${n}" value="${SD.zero[n] || 0}">`}</td><td>${fmt(wz + (n === 54 ? 0 : (SD.zero[n] || 0)))}</td></tr>`).join('');
    $('stockNote').textContent = `Das Rohteil steht ${fmtS(A, 1)} mm aus den Backen. Der Werkstücknullpunkt W (G54) liegt ${fmtS(st.planz, 1)} mm hinter der Stirnfläche, ${fmtS(wz, 1)} mm vor der Spannfläche.`;
    $('stockSk').innerHTML = stockSvg();
  }
  function stockSvg() {
    const st = (STOCKED.D || S).stock, ch = DMAT.chuckOf(st), A = st.L - st.E, wz = A - st.planz, R = st.D / 2, ri = (st.di || 0) / 2;
    const z0 = ch.body.z0 - 5, z1 = A + 30, r1 = Math.max(ch.body.r1, R) + 10;
    const W = 640, s = Math.min(W / (z1 - z0), 360 / (2 * r1)), H = 2 * r1 * s;
    const X = z => (z - z0) * s, Y = r => H / 2 - r * s;
    const rect = (za, zb, ra, rb, cls) => `<rect x="${X(za).toFixed(1)}" y="${Y(rb).toFixed(1)}" width="${((zb - za) * s).toFixed(1)}" height="${((rb - ra) * s).toFixed(1)}" class="${cls}"/>`;
    let h = `<svg viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="Rohteil im Spannfutter">`;
    h += rect(ch.body.z0, ch.body.z1, -ch.body.r1, ch.body.r1, 'sk-chuck');
    h += rect(ch.jaw.z0, ch.jaw.z1, ch.jaw.r0, ch.jaw.r1, 'sk-jaw') + rect(ch.jaw.z0, ch.jaw.z1, -ch.jaw.r1, -ch.jaw.r0, 'sk-jaw');
    h += rect(-st.E, A, ri, R, 'sk-stock') + rect(-st.E, A, -R, -ri, 'sk-stock');
    h += `<line x1="0" y1="${Y(0)}" x2="${W}" y2="${Y(0)}" class="sk-axis"/>`;
    h += `<line x1="${X(wz)}" y1="${Y(R + 4)}" x2="${X(wz)}" y2="${Y(-R - 4)}" class="sk-face"/>`;
    const dim = (x1, x2, y, t) => `<line x1="${X(x1)}" y1="${y}" x2="${X(x2)}" y2="${y}" class="sk-dim"/><text x="${(X(x1) + X(x2)) / 2}" y="${y - 5}" class="sk-t" text-anchor="middle">${t}</text>`;
    h += dim(-st.E, A, Y(R) - 16, `L = ${fmtS(st.L, 1)}`);
    h += dim(-st.E, 0, Y(-R) + 22, `Einspannung ${fmtS(st.E, 1)}`);
    h += `<text x="${X(A) + 8}" y="${Y(R / 2)}" class="sk-t">Ø ${fmtS(st.D, 1)}</text>`;
    h += `<circle cx="${X(wz)}" cy="${Y(0)}" r="6" class="sk-w"/><text x="${X(wz) + 8}" y="${Y(0) - 8}" class="sk-t sk-wt">W (G54)</text>`;
    h += `<circle cx="${X(0)}" cy="${Y(0)}" r="6" class="sk-m"/><text x="${X(0) + 8}" y="${Y(0) + 18}" class="sk-t sk-mt">M</text>`;
    return h + '</svg>';
  }
  for (const [id, k] of Object.entries(stockIds)) $(id).addEventListener('input', e => {
    const v = parseFloat(String(e.target.value).replace(',', '.')); if (!isFinite(v)) return;
    const st = { ...STOCKED.D.stock, [k]: v };
    st.D = Math.max(4, Math.min(200, st.D)); st.L = Math.max(10, Math.min(400, st.L)); st.di = Math.max(0, Math.min(st.D - 2, st.di || 0));
    st.E = Math.max(5, Math.min(st.L - 5, st.E)); st.planz = Math.max(0, Math.min(10, st.planz || 0));
    STOCKED.D.stock = st; STOCKED.change(); renderStock();
  });
  for (const id of Object.keys(stockIds)) $(id).addEventListener('change', () => renderStock(true));   // begrenzte Werte anzeigen
  $('stMat').addEventListener('change', e => { STOCKED.D.stock.mat = e.target.value; STOCKED.change(); });
  for (const id of ['wwX', 'wwZ']) $(id).addEventListener('input', e => { const v = parseFloat(String(e.target.value).replace(',', '.')); if (isFinite(v)) { STOCKED.D.wwp[id === 'wwX' ? 'x' : 'z'] = v; STOCKED.change(); } });
  $('zpTable').addEventListener('change', e => { const n = e.target.dataset.z; if (!n) return; const v = parseFloat(String(e.target.value).replace(',', '.')); STOCKED.D.zero[n] = isFinite(v) ? v : 0; STOCKED.change(); renderStock(); });

  /* =================== Beispiele =================== */
  const EXAMPLES_RAW = [
    { name: 'Welle mit Gewinde', stock: { D: 50, L: 100, di: 0, E: 30, planz: 1, mat: 'stahl' }, code: `%1 (WELLE MIT GEWINDE M24X1,5)
N1 G54 G90 G18
N2 G92 S3000
N3 G96 S180 F0.25 T1 TC1 M4 M8
N4 G0 X52 Z0.5
N5 G1 X-1.6 (PLANDREHEN)
N6 G0 X52 Z2
N7 G81 D2.5 AX0.4 AZ0.1 H2 (SCHRUPPEN)
N8 G0 X18 Z2
N9 G1 Z0
N10 G1 X24 Z-3
N11 G1 Z-22
N12 G1 X30
N13 G1 X36 Z-30
N14 G1 Z-42 RN2
N15 G1 X46
N16 G1 Z-55
N17 G1 X52
N18 G80
N19 G14 H0
N20 G96 S220 F0.12 T2 TC1 M4 (SCHLICHTEN)
N21 G0 X14 Z2
N22 G42
N23 G1 Z0
N24 G1 X24 Z-3
N25 G1 Z-22
N26 G1 X30
N27 G1 X36 Z-30
N28 G1 Z-42 RN2
N29 G1 X46 RN-1
N30 G1 Z-55
N31 G1 X52
N32 G40
N33 G0 X60 Z2
N34 G14 H0
N35 G97 S600 T4 TC1 M3 (GEWINDE)
N36 G0 X26 Z5
N37 G31 XA24 ZA-19 XS24 ZS4 D0.92 F1.5 Q7 O1
N38 G14 H0
N39 M30` },
    { name: 'Bolzen mit Einstich', stock: { D: 40, L: 80, di: 0, E: 25, planz: 1, mat: 'stahl' }, code: `%2 (BOLZEN MIT EINSTICH UND FREISTICH)
N1 G54 G90 G18
N2 G92 S3000
N3 G96 S180 F0.25 T1 TC1 M4 M8
N4 G0 X42 Z0.5
N5 G1 X-1.6
N6 G0 X42 Z2
N7 G81 D2 AX0.4 AZ0.1 H24
N8 G0 X16 Z2
N9 G1 Z0
N10 G1 X20 Z-2
N11 G1 Z-18
N12 G85 XA20 ZA-18 H2
N13 G1 X30 RN-0.5
N14 G1 Z-40
N15 G1 X42
N16 G80
N17 G14 H0
N18 G96 S120 F0.08 T3 TC1 M4 (EINSTICH)
N19 G0 X34 Z-26
N20 G86 XA30 ZA-26 ET2.5 EB6 EP1 D1.5 RO-0.5 LO-0.5 H14
N21 G0 X42
N22 G14 H0
N23 M30` },
    { name: 'Buchse mit Bohrung', stock: { D: 60, L: 70, di: 0, E: 25, planz: 1, mat: 'alu' }, code: `%3 (BUCHSE - AUSSEN, BOHREN, INNEN)
N1 G54 G90 G18
N2 G92 S3000
N3 G96 S250 F0.25 T1 TC1 M4 M8
N4 G0 X62 Z0.5
N5 G1 X-1.6
N6 G0 X62 Z2
N7 G81 D2.5 H24
N8 G0 X50 Z2
N9 G1 Z0
N10 G1 X56 Z-3
N11 G1 Z-30
N12 G1 X62
N13 G80
N14 G14 H0
N15 G97 S900 F0.15 T8 TC1 M3 (BOHREN D20)
N16 G0 X0 Z2
N17 G84 ZA-35 D10 U0.5
N18 G14 H2
N19 G96 S180 F0.12 T6 TC1 M4 (INNENDREHEN)
N20 G0 X19 Z2
N21 G81 D1.5 H24
N22 G0 X30 Z2
N23 G1 Z0
N24 G1 X26 Z-2
N25 G1 Z-20
N26 G1 X22
N27 G1 Z-35
N28 G1 X20
N29 G80
N30 G14 H2
N31 M30` }
  ];

  /* =================== Projekte (gemeinsam: js/sim/dateien.js) =================== */
  const VORLAGE = { id: 'vorlage', name: 'Neues Programm (Vorlage)', code: NEW_PROG, setup: { tools: DREH.DEFAULT_TOOLS, stock: DEFAULT_STOCK } };
  const EXAMPLES = [VORLAGE, ...EXAMPLES_RAW.map((e, i) => ({ id: 'd' + (i + 1), name: e.name, code: e.code, setup: { tools: DREH.DEFAULT_TOOLS, stock: e.stock } }))];
  const M_dateien = PALUI.dateien(UI);
  const { renderFiles, saveProject, setCode, isKnown } = M_dateien;

  /* Schnittstelle für die Befehlsübersicht (js/dreh/befehle-seite.js): Beispiel im Simulator öffnen */
  window.DAPP = {
    openCode(code) {
      const go = () => { applySetup({ tools: DREH.DEFAULT_TOOLS, stock: DEFAULT_STOCK, zero: S.zero, wwp: S.wwp }); setCode(code, null, ''); show('sim'); };
      if (isKnown()) go(); else ask('Programm ersetzen?', '<p>Das aktuelle Programm ist nicht im Browser gespeichert. Durch das Beispiel ersetzen?</p>', [{ t: 'Abbrechen', v: false }, { t: 'Ersetzen', v: true, cls: 'go' }]).then(v => { if (v) go(); });
    },
    hl: line => M_rahmen.hlLine(line),
    DEFAULT_STOCK
  };

  /* =================== Tastatur =================== */
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveProject(); return; }
    if (/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
    if (e.code === 'Space' && screen === 'sim') { e.preventDefault(); if (SIM.playing) pause(); else play(); }
  });
  window.addEventListener('beforeunload', () => { clearTimeout(saveTimer); saveNow(); });
  for (const el of document.querySelectorAll('.plist, .msglist, .helpdock, .exlist')) touchScroll(el, tapClick);

  /* =================== Start =================== */
  syncMode(); syncView();
  interpret();
  M_rahmen.updateProgInfo();
  const h = location.hash.slice(1);
  show(h === 'befehle' ? 'befehle' : h === 'sim' ? 'sim' : 'prog');
  M_eingabe.setCurLine(0);
  requestAnimationFrame(frame);
})();
