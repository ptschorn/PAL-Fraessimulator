/* ===== CNC-Lab Drehen: Oberfläche =====
   Zustand, Interpreter-Aufruf, Werkstoffabtrag, Positionsanzeige, Bildschirmwechsel.
   Gemeinsam mit dem Fräsen (eine Änderung dort wirkt hier mit):
     js/sim/grund.js, rahmen.js, eingabe.js, steuerung.js, werkzeugtabelle.js, bauteil.js, dateien.js
   Eigenes fürs Drehen: Interpreter (kern.js), Werkstoffmodell (material.js), Ansicht (ansicht.js), Werkzeuge
   (werkzeuge.js), Rohteil (rohteil.js), Voreinstellungen und Beispiele (beispiele.js), Befehlshilfe (hilfe.js).
   Zustand im Browser: localStorage „cnclab-drehen“, gespeicherte Projekte: „cnclab-drehen-projekte“. */
(() => {
  'use strict';
  const { $, $$, esc, clone, fmt, kurz, UI_DEF } = PALUI.grund;
  if (/[?&]vorschau\b/.test(location.search)) { window.__palNoSave = true; document.documentElement.classList.add('vorschau'); }   // Vorschau im Editor: nichts speichern

  /* ---------- Zustand ---------- */
  const KEY = 'cnclab-drehen';
  const VIEW_DEF = { dim: '2d', path: true, contour: true, mirror: true, chuck: true, holder: true, cut: false, machine: true, cabin: 'auto' };
  // ältere Werkzeugtabellen kennen noch keine angetriebenen Werkzeuge: freie Plätze ab T9 damit füllen
  const antriebe = tools => { if (tools && !Object.values(tools).some(t => (DREH.TOOLTYPES[t.typ] || {}).antr)) for (const [n, t] of Object.entries(DREH.DEFAULT_TOOLS)) if (DREH.TOOLTYPES[t.typ].antr && !tools[n]) tools[n] = clone(t); return tools; };
  const migrateTools = tools => { for (const t of Object.values(tools || {})) if (t && DREH.ALIAS[t.typ]) t.typ = DREH.ALIAS[t.typ]; return tools; };
  const S = (() => {
    let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* ohne Speicher */ }
    s = s && typeof s === 'object' ? s : {};
    const v = clone(DVORGABE);
    return {
      code: typeof s.code === 'string' ? s.code : v.code,
      tools: (s.antr ? x => x : antriebe)(migrateTools(s.tools && Object.keys(s.tools).length ? s.tools : clone(DREH.DEFAULT_TOOLS))), antr: true,
      stock: { ...v.stock, ...s.stock }, zero: { ...v.zero, ...s.zero }, wwp: { ...v.wwp, ...s.wwp },
      view: { ...VIEW_DEF, ...s.view }, single: s.single === true,
      cur: s.cur || { id: null, name: s.name && s.name !== 'Neues Programm' ? s.name : '' },
      msgFilt: s.msgFilt || 'all', ui: { ...UI_DEF, ...(s.speed ? { speed0: s.speed } : {}), ...s.ui }
    };
  })();
  PALUI.grund.starten(S);
  let LH = PALUI.grund.schrift(S);
  let LEKTION = null;                           // Beispiel aus der Befehlsübersicht im Simulator (js/sim/lektion.js)
  const speicher = PALUI.grund.speicher(KEY, () => S, () => !(LEKTION && LEKTION.aktiv)), saveState = speicher.bald;
  const cfg = () => ({ tools: S.tools, stock: S.stock, zero: S.zero, wwp: S.wwp });
  const SIM = { res: null, grid: null };        // Ablauf (T, playing …) ergänzt js/sim/steuerung.js

  /* ---------- Bildschirme (Bereiche wie beim Fräsen: „drehen“ mit Leiste, „befehle“ nur mit Start) ---------- */
  let screen = 'prog';
  const isDirty = n => (n === 'tools' && TOOLED.dirty) || (n === 'stock' && STOCKED.dirty);
  function show(name, after) {
    if (name !== screen && isDirty(screen)) { M_rahmen.askLeave(name, after); return; }
    screen = name;
    const area = name === 'befehle' ? 'befehle' : 'drehen';
    LEKTION.wechsel(area === 'drehen');
    document.body.dataset.area = area;
    try { if (location.hash.slice(1) !== area) history.replaceState(null, '', '#' + area); } catch (e) { /* ohne Adresse */ }
    M_rahmen.showScreen(name);
    if (name === 'prog') { renderEditor(); updateHelp(); }
    if (name === 'sim') { renderPlist(); GFX.fit(); }
    if (name === 'tools') TOOLED.enter();
    if (name === 'stock') STOCKED.enter();
    if (name === 'files') renderFiles();
    if (typeof DBEFUI !== 'undefined') { if (name === 'befehle') DBEFUI.enter(); else DBEFUI.clearBack(); }
    M_rahmen.updateSetupKeys(); applyUiToggles();
    if (after) requestAnimationFrame(after);
  }

  /* ---------- Projekte (gemeinsam: js/sim/dateien.js) ---------- */
  const MATN = { stahl: 'Stahl', alu: 'Aluminium', messing: 'Messing', pom: 'Kunststoff' };
  const setup = d => ({ tools: d.tools, stock: d.stock, zero: d.zero, wwp: d.wwp });
  const werk = stock => ({ tools: DREH.DEFAULT_TOOLS, stock: stock || DVORGABE.stock, zero: DVORGABE.zero, wwp: DVORGABE.wwp });
  const benutzt = () => [...new Set(SIM.res.moves.map(m => m.tool).filter(Boolean))].map(n => 'T' + n);
  const FILES = {
    libKey: 'cnclab-drehen-projekte', app: 'cnclab-drehen', projectHead: { format: 'cnclab-drehen', version: 2 }, fileBase: 'drehprogramm',
    examples: [{ id: 'vorlage', name: 'Neues Programm (Vorlage)', code: DVORGABE.code, setup: werk() }, ...DBEISPIELE.map((e, i) => ({ id: 'd' + (i + 1), name: e.name, code: e.code, setup: werk(e.stock) }))],
    isKnown: c => c === DVORGABE.code || DBEF.some(b => b.ex === c),
    setupInfo(p) {
      const st = p.stock || {};
      return [st.D ? `${MATN[st.mat] || 'Stahl'} Ø${kurz(st.D, 1)}×${kurz(st.L, 1)}${st.di ? ` (Bohrung Ø${kurz(st.di, 1)})` : ''}` : '', Object.keys(p.tools || {}).map(n => 'T' + n).join(' ')].filter(Boolean).join(' · ');
    },
    // Einrichtung (Werkzeuge, Rohteil, Nullpunkte, Werkzeugwechselpunkt) übernehmen
    applySetup(d) {
      d = clone(setup(d));
      if (d.tools && Object.keys(d.tools).length) S.tools = migrateTools(d.tools);
      for (const k of ['stock', 'zero', 'wwp']) S[k] = { ...DVORGABE[k], ...d[k] };
      TOOLED.dirty = STOCKED.dirty = false;
      saveState();
    },
    setupData: () => clone(setup(S)),
    checkProject(d) { if (d.format !== 'cnclab-drehen' && d.app !== 'cnclab-drehen') throw new Error(d.app === 'pal-fraessimulator' ? 'das ist ein Fräsprojekt' : 'kein Drehprojekt'); },
    // ältere Einträge { name, date, data } umstellen
    migrateLib: list => list.map((p, k) => (p && p.data ? { id: 'p' + Date.parse(p.date || 0).toString(36) + k, name: p.name, saved: Date.parse(p.date) || Date.now(), code: String(p.data.code || ''), ...setup(p.data) } : p)).filter(Boolean),
    projInfo: () => ({ stock: FILES.setupInfo({ stock: S.stock }), tools: Object.keys(S.tools).map(n => 'T' + n).join(' '), blocks: SIM.res.blocks, total: SIM.res.total, used: benutzt() })
  };

  /* ---------- Gemeinsame Teile mit dem Fräsen (js/sim/*.js) ---------- */
  const GFX = { set dirty(v) { DVIEW.dirty = v; }, get dirty() { return DVIEW.dirty; }, fit() { requestAnimationFrame(() => DVIEW.fit()); } };
  const UI = {
    MACH: { kern: DREH, help: DHELP, files: FILES, stockDirtyText: 'Rohteil, Nullpunkte oder Werkzeugwechselpunkt wurden geändert. Sollen die Änderungen übernommen werden?' },
    TABS: ['prog', 'sim', 'tools', 'stock', 'files'],
    $, $$, S, SIM, GFX, esc, fmt, kurz, clone, saveState, saveNow: speicher.jetzt, stopSave: speicher.stopp, show, isDirty, interpret,
    get screen() { return screen; }, get LH() { return LH; },
    applyFont() { LH = PALUI.grund.schrift(S); },
    get TOOLED() { return TOOLED; }, get STOCKED() { return STOCKED; },
    get hlLine() { return M_rahmen.hlLine; }, get armed() { return M_rahmen.armed; }, get fmtTime() { return M_rahmen.fmtTime; },
    get renderMessages() { return M_rahmen.renderMessages; }, get renderPlist() { return M_rahmen.renderPlist; }, get setSimLine() { return M_rahmen.setSimLine; },
    get lineLabel() { return M_rahmen.lineLabel; }, get updateSetupKeys() { return M_rahmen.updateSetupKeys; },
    get lines() { return M_eingabe.lines; }, get lineFlags() { return M_eingabe.lineFlags; }, get gotoLine() { return M_eingabe.gotoLine; },
    get updateHelp() { return M_eingabe.updateHelp; }, get renderEditor() { return M_eingabe.renderEditor; },
    get ta() { return M_eingabe.ta; }, get inp() { return M_eingabe.inp; }, get editorEl() { return M_eingabe.editorEl; },
    get curLine() { return M_eingabe.curLine; }, set curLine(v) { M_eingabe.curLine = v; },
    get undoReset() { return M_eingabe.undoReset; }, get ICON_INFO() { return M_eingabe.ICON_INFO; }, get ICON_WARN() { return M_eingabe.ICON_WARN; },
    get saveProject() { return M_dateien.saveProject; }, get play() { return M_steuerung.play; },
    progName: () => (M_eingabe.lines().find(x => x.trim().startsWith('%')) || '').trim() || 'ohne Programmkopf',
    openRef(id) {
      const i = DBEF.findIndex(b => b.id === id);
      if (i < 0 || typeof DBEFUI === 'undefined') return;
      const line = M_eingabe.curLine;
      show('befehle');
      DBEFUI.lookup(i, { label: '← Zurück zum Programm', note: 'Dein Programm bleibt erhalten.', go: () => M_eingabe.gotoLine(line) });
    },
    seekLine(l) { const m = SIM.res.moves.find(x => x.line === l); if (!m) return false; pause(); seek(m.t0 + 1e-6); return true; },
    ABLAUF: { neu: neuesWerkstueck, abtragen, start: () => bauteilZurueck() }
  };
  const M_rahmen = PALUI.rahmen(UI), { renderPlist } = M_rahmen;
  const M_eingabe = PALUI.eingabe(UI), { applyUiToggles, renderEditor, ta, updateHelp, touchScroll, tapClick } = M_eingabe;
  const M_steuerung = PALUI.steuerung(UI), { seek, pause, takt, reset, addDyn, moveAt, anteil } = M_steuerung;
  const { TOOLED } = PALUI.drehwerkzeuge(UI);
  const { STOCKED } = PALUI.drehrohteil(UI);
  const M_dateien = PALUI.dateien(UI), { renderFiles } = M_dateien;
  LEKTION = PALUI.lektion(UI, { dateien: M_dateien, vorlage: () => werk(), sichern: () => FILES.setupData(), namen: { befehle: 'Befehls\u00adübersicht' } });

  /* =================== Interpretieren und Zerspanen =================== */
  function interpret() {
    SIM.res = DREH.run(ta.value, cfg());
    const sc = DVIEW.scene;
    sc.contours = SIM.res.contours; sc.moves = SIM.res.moves; sc.wz = SIM.res.wz; sc.home = SIM.res.home; sc.stock = S.stock; sc.tools = S.tools;
    reset(); updateHelp(); M_rahmen.updateProgInfo(); syncView();
    $('pname').textContent = M_dateien.curName();
    if (screen === 'files') renderFiles();
  }
  function neuesWerkstueck() {
    bauteilZurueck();
    DVIEW.scene.grid = SIM.grid = DMAT.create(S.stock); DVIEW.resetGrid();
  }
  const formen = new Map();
  function formVon(n) {
    const t = S.tools[n]; if (!t) return null;
    const k = JSON.stringify(t); if (!formen.has(k)) formen.set(k, DREH.toolShape(t));
    return formen.get(k);
  }
  const punkt = (m, f) => ({ z: m.a.z + (m.b.z - m.a.z) * f, r: m.a.r + (m.b.r - m.a.r) * f });
  function abtragen(m, f0, f1) {
    const e = DMAT.bewegen(SIM.grid, m, S.tools[m.tool], formVon(m.tool), f0, f1), mm2 = m.fr ? e.weg / 3 : e.weg;
    if (e.g !== SIM.grid) {                         // umgespannt
      DVIEW.scene.grid = SIM.grid = e.g; DVIEW.resetGrid();
      if (e.g.spann < 5) addDyn(m.line, 'spann', `Das Werkstück ist nur ${kurz(Math.max(0, e.g.spann), 1)} mm tief gespannt – DE größer wählen.`);
      return;
    }
    if (m.kind === 'G0' && mm2 > 0.2) addDyn(m.line, 'rapid', 'Eilgang im Material! Mit G0 darf nicht zerspant werden – vorher freifahren oder G1 mit Vorschub verwenden.');
    if (!m.spin && mm2 > 0.02) addDyn(m.line, 'spindle', 'Werkzeug schneidet bei stehender Spindel – M3/M4 fehlt.');
    if (e.pinole) addDyn(m.line, 'pinole', 'Kollision mit der Reitstockpinole – vorher mit M10 lösen oder einen anderen Weg wählen.');
    if (e.futter) addDyn(m.line, 'chuck', 'Kollision mit dem Spannfutter – das Werkzeug fährt in die Backen.');
  }

  /* =================== Positions- und Technologieanzeige =================== */
  let modal = '';
  function updateDRO() {
    const r = SIM.res, k = moveAt(SIM.T), an = k >= 0 && (SIM.T > 0 || SIM.playing), m = k >= 0 ? r.moves[k] : null;
    const P = m ? punkt(m, anteil(m, SIM.T)) : r.home, sc = DVIEW.scene;
    // Umspannen: am Ende der Bewegung gilt schon die neue Einspannung
    const neu = m && m.um && SIM.T >= m.t1 - 1e-9 && r.moves[k + 1] ? r.moves[k + 1] : m, wz = neu ? neu.w0 : r.wz, fr = m && m.fr, f0 = fr ? anteil(m, SIM.T) : 0, Q = fr && fr.p.map((v, i) => v + (fr.q[i] - v) * f0);
    Object.assign(sc, { P, tool: m ? m.tool : 0, upto: an ? k : -1, spin: SIM.playing && m && !fr ? m.spin : 0, spinN: m ? m.n : 0, sp: neu ? neu.sp : 0, wz, fr: an ? fr : null, lage: Q, laeuft: SIM.playing });
    if ($('droY').hidden !== !fr) { for (const e of $$('.dro [data-fr]')) e.hidden = !fr; $('droXd').textContent = fr ? 'X als Radius' : 'X als Durchmesser'; }
    if (fr) { $('droY').textContent = fmt(Q[1]); $('rwY').textContent = fmt(0); }
    $('droX').textContent = fmt(fr ? Q[0] : 2 * P.r); $('droZ').textContent = fmt(P.z - wz);
    let rest = P;
    if (an) { let e = k; while (e + 1 < r.moves.length && r.moves[e + 1].line === m.line) e++; rest = r.moves[e].b; }   // Restweg bis zum Satzende
    if (fr && an) { let e = k; while (e + 1 < r.moves.length && r.moves[e + 1].line === m.line && r.moves[e + 1].fr) e++; $('rwY').textContent = fmt(r.moves[e].fr.q[1] - Q[1]); }
    $('rwX').textContent = fmt((fr ? 1 : 2) * (rest.r - P.r)); $('rwZ').textContent = fmt(rest.z - P.z);
    const t = an ? S.tools[m.tool] : null, eil = an && m.kind === 'G0', n = an ? (fr ? (m.spin ? m.n : 0) : DREH.drehzahl(m, P.r)) : 0, vf = !an ? 0 : eil ? m.vf : m.pitch ? m.pitch * n : m.g95 ? m.F * n : m.vf;
    $('techT').innerHTML = t ? `<b class="mono" style="color:${DVIEW.toolColor(t)}">T${m.tool}</b> ${esc(t.name || DREH.TOOLTYPES[t.typ].short)}` : 'kein Werkzeug eingewechselt';
    $('techS').textContent = `${fmt(n, 0)} 1/min`; $('barS').style.width = Math.min(100, n / 45) + '%';
    $('techSd').textContent = !an || !m.spin ? 'M5 steht' : m.spin === 3 ? 'M3 ↻' : 'M4 ↺';
    $('techF').textContent = !an ? '–' : eil ? 'Eilgang' : `${fmt(vf, 0)} mm/min`; $('barF').style.width = Math.min(100, vf / 80) + '%'; $('barF').style.background = eil ? '#e6474d' : '';
    $('techFd').textContent = !an ? '' : eil ? fmt(m.vf, 0) : m.pitch ? `P ${kurz(m.pitch)} mm` : m.g95 ? `F${kurz(m.F)} mm/U` : 'G94';
    $('techVc').textContent = an && m.spin ? `vc ${fmt(Math.PI * 2 * (fr && t ? DREH.antrieb(t).R : Math.abs(P.r)) * n / 1000, 0)} m/min${m.g96 ? ` (G96 S${kurz(m.Svc)})` : ''}` : 'vc –';
    const mk = (an ? [m.kind, fr ? 'G' + fr.e : 'G18', m.g95 ? 'G95' : 'G94', m.g96 ? 'G96' : 'G97', 'G' + m.srk, m.spin ? 'M' + m.spin : 'M5', m.cool ? 'M8' : 'M9', m.pin ? 'M11' : '', m.cycle] : ['G1', 'G18', 'G95', 'G97', 'G40', 'M5', 'M9']).filter((x, i, l) => x && l.indexOf(x) === i);
    if (mk.join() !== modal) { modal = mk.join(); $('modal').innerHTML = mk.map((x, i) => `<span class="${i === 0 ? 'on' : x.startsWith('M') ? 'm' : ''}">${x}</span>`).join(''); }
    M_steuerung.anzeige(); M_steuerung.satzAnzeige(m);
  }

  /* =================== Ansicht =================== */
  DVIEW.init($('c2d'), $('c3d'));
  if (!DVIEW.has3D) { $('noGL').hidden = false; S.view.dim = '2d'; }
  const SCHALTER = { btnPath: 'path', btnContour: 'contour', btnMirror: 'mirror', btnChuck: 'chuck', btnHolder: 'holder', btnCut: 'cut', btnMachine: 'machine' };
  const KABINE = { auto: 'Kabine: Tür offen', zu: 'Kabine: geschlossen', klar: 'Kabine: durchsichtig', aus: 'Kabine: aus' };
  if (KABINE[S.ui.cabinStart]) S.view.cabin = S.ui.cabinStart;
  if (!KABINE[S.view.cabin]) S.view.cabin = 'auto';
  function syncView() {
    const v = S.view, d3 = DVIEW.setMode(v.dim) === '3d';
    for (const b of $$('#dimSw [data-dim]')) b.setAttribute('aria-pressed', String((b.dataset.dim === '3d') === d3));
    for (const [id, k] of Object.entries(SCHALTER)) { DVIEW.scene.opt[k] = v[k]; $(id).setAttribute('aria-pressed', String(!!v[k])); }
    DVIEW.scene.opt.cabin = v.cabin; $('btnCabin').textContent = KABINE[v.cabin]; $('btnCabin').setAttribute('aria-pressed', String(v.cabin !== 'aus'));
    $('btnMachine').hidden = !d3; $('btnHolder').hidden = d3 && v.machine;      // im Revolver sind die Halter immer zu sehen
    $('btnCabin').hidden = $('btnWhole').hidden = !d3 || !v.machine;
    $('btnCut').hidden = $('btnFront').hidden = !d3; $('btnMirror').hidden = d3;
    $('pathLegend').hidden = !(v.path || (v.contour && SIM.res && SIM.res.contours.length));
    DVIEW.dirty = true;
  }
  $('dimSw').addEventListener('click', e => { const b = e.target.closest('[data-dim]'); if (!b) return; S.view.dim = b.dataset.dim; saveState(); syncView(); GFX.fit(); });
  $('btnFit').addEventListener('click', () => DVIEW.fit());
  $('btnFront').addEventListener('click', () => DVIEW.front());
  for (const [id, k] of Object.entries(SCHALTER)) $(id).addEventListener('click', () => { S.view[k] = !S.view[k]; saveState(); syncView(); if (k === 'mirror' || k === 'machine') DVIEW.fit(); });
  $('btnWhole').addEventListener('click', () => DVIEW.fit(true));
  $('btnCabin').addEventListener('click', () => { const l = Object.keys(KABINE); S.view.cabin = l[(l.indexOf(S.view.cabin) + 1) % 4]; saveState(); syncView(); });

  /* Fertigteil: am Programmende „Bauteil herausnehmen“, dann STL speichern und Messen */
  let kamera = null;
  const f3 = v => fmt(Math.abs(v) < 0.0005 ? 0 : v);
  const BAUTEIL = PALUI.bauteil(UI, {
    schneidet: m => m.tool > 0,
    flaeche: () => $('viewport'),
    umschalten(an) { DVIEW.scene.opt.measure = an; },
    project: p => DVIEW.project(p),
    werte(P) {
      const punkte = P.map(p => `Ø${f3(2 * p.r)} Z${f3(p.z - DVIEW.scene.wz)}`);
      if (P.length < 2) return { zeilen: [], punkte };
      const [a, b] = P, d = a.w && b.w ? Math.hypot(b.w[0] - a.w[0], b.w[1] - a.w[1], b.w[2] - a.w[2]) : Math.hypot(b.z - a.z, b.r - a.r);
      return { zeilen: [['Abstand', f3(d) + ' mm'], ['ΔZ', f3(b.z - a.z)], ['ΔØ', f3(2 * (b.r - a.r))], ['ΔR', f3(b.r - a.r)]], punkte };
    }
  });
  function bauteilZurueck() {
    if (!DVIEW.scene.opt.part) return;
    DVIEW.scene.opt.part = false; DVIEW.bauteil(null);
    if (kamera) { DVIEW.camState(kamera); kamera = null; } else DVIEW.fit();
  }
  /* Herausnehmen: das Bauteil wird aus allen Bewegungen exakt berechnet (scharfe Kanten statt Simulationsraster) */
  let rechnet = false;
  $('btnPartCalc').addEventListener('click', async () => {
    if (rechnet) return;
    rechnet = true;
    const b = $('btnPartCalc'), sp = b.querySelector('span') || b, text = sp.textContent, r = SIM.res; b.disabled = true; sp.textContent = 'Wird berechnet …';
    let teil = null;
    try {
      const wasm = await PAL_FT.laden();
      await new Promise(f => requestAnimationFrame(() => setTimeout(f, 20)));   // Hinweis zuerst anzeigen
      if (SIM.res === r) teil = DFT.build(wasm, { moves: r.moves, tools: S.tools, stock: S.stock });
    } catch (e) { console.error('Bauteil:', e); }                              // dann bleibt es beim Simulationsmodell
    rechnet = false; b.disabled = false; sp.textContent = text;
    if (SIM.res !== r || SIM.playing || SIM.T < r.total - 1e-9) return;
    kamera = DVIEW.camState(); DVIEW.scene.opt.part = true; DVIEW.bauteil(teil);
    if (DVIEW.has3D && S.view.dim !== '3d') { S.view.dim = '3d'; syncView(); }
    DVIEW.fit(); DVIEW.camState({ yaw: 0.65, pitch: 0.4 });                     // schräg von vorn: Stirnseite und Mantel sichtbar
  });
  $('btnPartBack').addEventListener('click', bauteilZurueck);
  $('btnPartStl').addEventListener('click', () => { const b = DVIEW.stl(M_dateien.fileName().replace(/\.nc$/, '')); if (b) PALUI.grund.herunterladen(M_dateien.fileName().replace(/\.nc$/, '') + '.stl', b, 'model/stl'); });
  DVIEW.onPick(p => { if (p && !p.raw) BAUTEIL.punkt(p); });

  /* =================== Hauptschleife =================== */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (takt(dt)) {
      if (DVIEW.scene.opt.part && (SIM.playing || SIM.T < SIM.res.total - 1e-9)) bauteilZurueck();
      updateDRO(); BAUTEIL.leiste({ draussen: DVIEW.scene.opt.part });
    }
    if (screen === 'sim' && (DVIEW.dirty || DVIEW.spinning)) { DVIEW.draw(dt * 1000); if (BAUTEIL.an) BAUTEIL.zeichnen(); }
    else if (screen !== 'sim') DVIEW.dirty = false;
    requestAnimationFrame(frame);
  }

  /* Schnittstelle für die Befehlsübersicht (js/dreh/befehle-seite.js): Beispiel im Simulator öffnen */
  window.DAPP = { open: LEKTION.oeffnen, show };
  for (const el of $$('.plist, .msglist, .helpdock, .exlist')) touchScroll(el, tapClick);

  /* =================== Start =================== */
  interpret();
  { const h = location.hash.slice(1); show(h === 'befehle' ? 'befehle' : h === 'sim' ? 'sim' : 'prog'); }
  M_eingabe.setCurLine(0);
  requestAnimationFrame(frame);
})();
