/* ===== Oberfläche, Simulation und 3D-Darstellung ===== */
(() => {
  const $ = id => document.getElementById(id);
  const $$ = sel => [...document.querySelectorAll(sel)];
  const fmt = (v, d = 3) => (Number.isFinite(v) ? v.toFixed(d).replace('.', globalThis.PAL_DEC || ',') : '–');
  const clone = o => JSON.parse(JSON.stringify(o));
  const PAL_COLORS = ['#e8a33d', '#3d8fe8', '#36b37e', '#d65db1', '#e8603d', '#8a6be8', '#2fb8c9', '#b5a92f'];
  const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const autoColor = nr => PAL_COLORS[((nr || 1) - 1 + 800) % 8];
  const toolColor = t => (t && typeof t === 'object' ? (/^#[0-9a-f]{6}$/i.test(t.color || '') ? t.color : autoColor(t.nr)) : autoColor(t));
  const SWATCHES = ['#e8a33d', '#3d8fe8', '#36b37e', '#d65db1', '#e8603d', '#8a6be8', '#2fb8c9', '#b5a92f', '#d64545', '#5c6bc0', '#7cb342', '#8d6e63'];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let LH = 26;
  /* Maschinennullpunkt M links vorne auf der Tischoberfläche. Intern rechnet die Simulation mit der Rohteilunterseite
     auf Z 0; MO ist die Lage von M in diesem internen System. Angezeigt und eingegeben wird immer echtes MKS. */
  const MO = { x: -110, y: -45, z: -12 };            // Rohteilunterseite liegt 12 mm über dem Tisch (Parallelunterlagen), mit Schraubstock 52 mm
  const VISE_H = 40;                                    // Höhe des Schraubstocks unter den Parallelunterlagen
  const CHUCK_H = 60;                                   // Dreibackenfutter: Rohteilunterseite auf den Backenstufen, 60 mm über dem Tisch
  // Höhe der Rohteilunterseite über dem Tisch je Spannmittel
  const zBase = m => (m && m.chuck ? CHUCK_H : 12 + (m && m.vise ? VISE_H : 0));
  const setMO = () => { MO.z = -zBase(S && S.machine); };
  /* Symbole der Bezugspunkte (wie im Tabellenbuch): weiße Kreisscheibe mit schwarzem Rand und Achsenkreuz, das über
     den Kreis hinausragt; innen ein zweiter Kreis mit einem geschwärzten Viertel – M oben links, W unten rechts */
  const ZRED = '#fff', ZINK = '#111';   // Scheibe weiß statt rot
  const zeroSvg = (kind, r) => {
    const ri = r * 0.62, e = r * 1.3, w = Math.max(1, r / 9);
    const q = kind === 'W' ? `M0 0L${ri} 0A${ri} ${ri} 0 0 1 0 ${ri}Z` : `M0 0L${-ri} 0A${ri} ${ri} 0 0 1 0 ${-ri}Z`;
    return `<circle r="${r}" fill="${ZRED}" stroke="${ZINK}" stroke-width="${w * 1.3}"/>` +
      `<path d="${q}" fill="${ZINK}"/><circle r="${ri}" fill="none" stroke="${ZINK}" stroke-width="${w}"/>` +
      `<path d="M${-e} 0H${e}M0 ${-e}V${e}" stroke="${ZINK}" stroke-width="${w * 0.8}"/>`;
  };
  const zeroCanvas = (ctx, x, y, r, kind) => {
    const ri = r * 0.62, e = r * 1.3, w = Math.max(1, r / 9);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x - e, y); ctx.lineTo(x + e, y); ctx.moveTo(x, y - e); ctx.lineTo(x, y + e);
    ctx.lineWidth = w * 0.8 + 2; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.stroke();   // heller Rand, auch auf dunklem Grund sichtbar
    ctx.lineWidth = w * 0.8; ctx.strokeStyle = ZINK; ctx.stroke();
    ctx.fillStyle = ZRED; ctx.strokeStyle = ZINK; ctx.lineWidth = w * 1.3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ZINK; ctx.beginPath(); ctx.moveTo(x, y);
    if (kind === 'W') ctx.arc(x, y, ri, 0, 0.5 * Math.PI); else ctx.arc(x, y, ri, Math.PI, 1.5 * Math.PI);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, ri, 0, 2 * Math.PI); ctx.stroke();
    ctx.lineWidth = w * 0.8; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
    ctx.restore();
  };
  const MO_V3 = { x: 450, y: 260, z: 400 };            // v3: M am Ende der Verfahrwege
  const toInt = p => ({ x: p.x + MO.x, y: p.y + MO.y, z: p.z + MO.z });
  // Kühlmitteldüsen am Spindelflansch (Winkel um die Spindelachse); COOL_TIP: Düsenspitze relativ zur Spindelnase
  const COOL_NOZ = [Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4, -Math.PI / 4];
  const COOL_TIP = ang => { const a = [50 * Math.cos(ang), 50 * Math.sin(ang), 27], t = [0, 0, -60], f = 24 / Math.hypot(t[0] - a[0], t[1] - a[1], t[2] - a[2]); return [a[0] + (t[0] - a[0]) * f, a[1] + (t[1] - a[1]) * f, a[2] + (t[2] - a[2]) * f]; };
  /* Schwenken (G15/G16) an der Maschine: Schwenktisch A (um X) + Rundtisch C (um Z), Schwenkkopf B (um Y).
     Lage R = Rz(c)·Rx(a)·Ry(b): Tisch dreht um −a und −c, Kopf um b. */
  function swivelPivot() {
    const s = ST(), ty0 = MO.y, ty1 = Math.max(MO.y + 230, s.y0 + s.B + 35);
    return { zA: MO.z - 22, yA: (ty0 + ty1) / 2, xc: s.x0 + s.L / 2, yc: s.y0 + s.B / 2 };
  }
  const swivelAng = R9 => {
    if (!R9) return [0, 0, 0];
    const ax = Math.asin(Math.max(-1, Math.min(1, R9[7])));
    return [ax, Math.atan2(-R9[6], R9[8]), Math.abs(Math.cos(ax)) > 1e-6 ? Math.atan2(-R9[1], R9[4]) : 0];
  };
  // Winkel zum Zeitpunkt SIM.T; nach einem Ebenenwechsel schwenken Tisch und Kopf während der folgenden Eilgangbewegung
  function swivelAngles(cs) {
    const Rf = cs.m && cs.m.frame && cs.m.frame.R ? cs.m.frame.R : null;
    let [a, b, c] = swivelAng(Rf);
    const mi = cs.m ? moveAt(SIM.T) : -1, mv = SIM.res && SIM.res.moves;
    if (mi > 0 && mv[mi] === cs.m && (cs.m.kind === 'G0' || cs.m.kind === 'WZW') && cs.m.dur > 0) {
      const q = swivelAng(mv[mi - 1].frame && mv[mi - 1].frame.R ? mv[mi - 1].frame.R : null);
      if (Math.abs(q[0] - a) + Math.abs(q[1] - b) + Math.abs(q[2] - c) > 1e-6) {
        let f = Math.max(0, Math.min(1, (SIM.T - cs.m.t0) / cs.m.dur)); f = f * f * (3 - 2 * f);
        a = q[0] + (a - q[0]) * f; b = q[1] + (b - q[1]) * f; c = q[2] + (c - q[2]) * f;
      }
    }
    return [a, b, c];
  }
  // Werkzeugspitze im Maschinenkoordinatensystem (Tisch geschwenkt) – das fahren die Linearachsen X, Y, Z
  function swivelTip(p, ang) {
    if (!ang[0] && !ang[2]) return p;
    const P = swivelPivot();
    let x = p.x, y = p.y, z = p.z;
    const c = Math.cos(-ang[2]), s = Math.sin(-ang[2]); let dx = x - P.xc, dy = y - P.yc;
    x = P.xc + c * dx - s * dy; y = P.yc + s * dx + c * dy;
    const ca = Math.cos(-ang[0]), sa = Math.sin(-ang[0]); dy = y - P.yA; const dz = z - P.zA;
    y = P.yA + ca * dy - sa * dz; z = P.zA + sa * dy + ca * dz;
    return { x, y, z };
  }
  // Rohteil in internen Koordinaten; bei Rund/Vieleck sind L und B das umschließende Rechteck
  const ST = () => { const sh = PAL.stockShape(S.stock); return { ...S.stock, ...(sh ? { L: sh.L, B: sh.B } : {}), shape: sh, x0: S.stock.x0 + MO.x, y0: S.stock.y0 + MO.y }; };
  const num = v => (Math.round(v * 1000) / 1000).toString().replace('.', globalThis.PAL_DEC || ',');
  const MATS = { alu: ['Aluminium', '#b8c0c9'], steel: ['Stahl', '#8f98a3'], pom: ['Kunststoff', '#e4dfd2'] };

  /* ---------------- Zustand ---------------- */
  const STORE_KEY = 'pal-fraessim-v1';
  let LESSON = null;   // Programm aus Befehlsübersicht/Tutorial: { back, snap } – eigenes Projekt wird danach wiederhergestellt
  let migrated = false;   // loadState hat Grundeinstellungen umgestellt: sofort speichern
  let S = loadState();
  if (migrated) { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* ohne Speicher */ } }
  // Ton-Einstellungen getrennt gespeichert: gelten auch in Lektionsprogrammen, deren Zustand nicht gespeichert wird
  function loadTon() { try { const t = JSON.parse(localStorage.getItem('pal-ton')); if (t && t.snd && t.snd.v >= 2) { S.sound = t.sound === true; S.snd = { ...S.snd, ...t.snd }; } } catch (e) { /* ohne Speicher */ } }
  function saveTon() { try { localStorage.setItem('pal-ton', JSON.stringify({ sound: S.sound === true, snd: S.snd })); } catch (e) { /* ohne Speicher */ } }
  loadTon();
  // Starteinstellungen: Dezimaltrenner, Tastenfeld
  globalThis.PAL_DEC = S.ui.dec === '.' ? '.' : ',';
  if (S.ui.keysStart === 'on') S.ui.keys = S.ui.keysTools = true;
  else if (S.ui.keysStart === 'off') S.ui.keys = S.ui.keysTools = false;
  function applyFont() {
    const fs = [14, 16, 19, 22].includes(+S.ui.font) ? +S.ui.font : 16;
    LH = Math.round(fs * 1.625);
    document.documentElement.style.setProperty('--ed-fs', fs + 'px');
    document.documentElement.style.setProperty('--lh', LH + 'px');
  }
  applyFont();
  function loadState() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { s = null; }
    const d = clone(DEFAULTS);
    // erster Start: kein Projekt geladen – leeres Programm mit Standard-Werkzeugtabelle
    if (!s || !s.tools) return { ...d, ...clone(EXAMPLES.find(x => x.id === 'vorlage').setup), code: '', cur: { id: null, name: '' }, v: 7, ui: { help: true, keys: true, keysTools: true, font: 16, dec: '.', nStep: 10, keysStart: 'last', speed0: 5, sp5: 1, def365: 1, def366: 1, def367: 1, def502: 1, stopWarn: true, cabinStart: 'last' }, snd: { vol: 60, spin: false, cut: false, rap: false, cool: false, v: 2 } };
    if (!(s.v >= 2)) { for (const t of d.tools) if (!s.tools.some(x => x.nr === t.nr)) s.tools.push(t); s.v = 2; }
    const v0 = s.v || 0;
    if (!(v0 >= 4)) migrateMks(s); else if (v0 === 6) unshiftVise(s);
    if (!(v0 >= 5)) { if (s.machine && (!s.machine.res || s.machine.res === 360)) s.machine.res = 560; }   // Standard jetzt „fein“
    if (s.ui && !s.ui.sp5) { if (s.ui.speed0 === 10) s.ui.speed0 = 5; s.ui.sp5 = 1; }   // Standard jetzt 5×
    // neue Grundeinstellungen (einmalig): Späne aus, Dezimalpunkt, Akzentfarbe Orange
    // einmalig: Planfräser 45° (T14) in vorhandene Werkzeugtabellen aufnehmen, wenn die Nummer frei ist
    if (!(s.ui && s.ui.def502)) { s.ui = { ...(s.ui || {}), def502: 1 }; if (Array.isArray(s.tools) && !s.tools.some(t => t && t.nr === 14)) s.tools = [...s.tools, { ...DEFAULTS.tools.find(t => t.nr === 14) }]; migrated = true; }
    if (!(s.ui && s.ui.def367)) { s.ui = { ...(s.ui || {}), def367: 1 }; s.showContour = false; migrated = true; }   // einmalig: Kontur aus
    if (!(s.ui && s.ui.def366)) { s.ui = { ...(s.ui || {}), stopWarn: true, def366: 1 }; migrated = true; }   // einmalig: bei Warnungen anhalten
    if (!(s.ui && s.ui.def365)) {
      s.ui = { ...(s.ui || {}), dec: '.', def365: 1 }; s.showChips = false; migrated = true;
      try { localStorage.removeItem('pal-accent'); document.documentElement.dataset.accent = 'orange'; } catch (e) { /* ohne Speicher */ }
    }
    s.v = 7;
    return { v: 7,
      stock: { ...d.stock, ...s.stock }, zero: { ...d.zero, ...s.zero },
      machine: { ...d.machine, ...s.machine, tcp: { ...d.machine.tcp, ...(s.machine || {}).tcp } },
      tools: (Array.isArray(s.tools) ? s.tools.map(t => (t && t.type === 'face' && !(t.angle > 0 && t.angle <= 90) ? { ...t, angle: 90 } : t)) : s.tools), code: typeof s.code === 'string' ? s.code : EXAMPLES[0].code, cur: s.cur || { id: null, name: '' },
      msgFilt: typeof s.msgFilt === 'string' ? s.msgFilt : 'all',
      showMachine: s.showMachine, showTable: s.showTable, showWks: s.showWks, showChips: s.showChips === true, showCoolant: s.showCoolant, showColors: s.showColors, showPath: s.showPath, showContour: s.showContour, showEdges: s.showEdges, sound: s.snd && s.snd.v >= 2 ? s.sound === true : false, ui: { help: true, keys: true, keysTools: true, font: 16, dec: '.', nStep: 10, keysStart: 'last', speed0: 5, stopWarn: true, cabinStart: 'last', ...(s.ui || {}) }, snd: s.snd && s.snd.v >= 2 ? { vol: 60, spin: false, cut: false, rap: false, cool: false, ...s.snd } : { vol: (s.snd && s.snd.vol) ?? 60, spin: false, cut: false, rap: false, cool: false, v: 2 }
    };
  }
  function migrateMks(s) {
    // bis v2 lag M auf der Rohteilauflage, in v3 am Ende der Verfahrwege, ab v4 links vorne auf dem Tisch
    const from = s.v >= 3 ? MO_V3 : { x: 0, y: 0, z: 0 };
    const d = { x: from.x - MO.x, y: from.y - MO.y, z: from.z - MO.z };
    const sh = p => { if (p && (p.x || p.y || p.z)) { p.x += d.x; p.y += d.y; p.z += d.z; } };
    if (s.stock) { if (s.stock.x0 !== undefined) s.stock.x0 += d.x; if (s.stock.y0 !== undefined) s.stock.y0 += d.y; }
    if (s.zero) for (const k of Object.keys(s.zero)) sh(s.zero[k]);
    if (s.machine && s.machine.tcp) { const t = s.machine.tcp; t.x = (t.x || 0) + d.x; t.y = (t.y || 0) + d.y; t.z = (t.z || 0) + d.z; }
    s.v = 7;
  }
  // Nullpunkte in Z verschieben, wenn sich die Rohteilunterseite durch den Schraubstock hebt oder senkt
  function shiftZero(zero, dz) {
    if (zero) for (const k of Object.keys(zero)) { const p = zero[k]; if (p && (p.x || p.y || p.z)) p.z = (p.z || 0) + dz; }
  }
  // v6 hatte den Schraubstock immer eingebaut (+40 mm); ab v7 ist er abwählbar und standardmäßig aus
  function unshiftVise(s) {
    if (s.machine && s.machine.vise !== undefined) return;
    shiftZero(s.zero, -VISE_H);
    if (s.machine) s.machine.vise = false;
    s.v = 7;
  }
  let saveTimer = null;
  function saveState() {
    if (LESSON) return;   // Lektionsprogramme nicht dauerhaft speichern
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { if (window.__palNoSave) return; try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* ohne Speicher */ } }, 400);
  }

  const SIM = { res: null, T: 0, playing: false, stopAt: null, speed: 5, single: false, cur: { mi: 0, u: 0 }, dyn: [], dynKeys: new Set(), profs: [], status: 'Bereit', flash: 0, jog: { x: 0, y: 0, z: 0, a: 0, b: 0, c: 0 } };   // a, b, c: Drehachsen in Grad
  let stock = null;
  let screen = 'prog';

  /* ---------------- Syntaxfarben ---------------- */
  const ADDR_CLASS = a => {
    if (a === 'G') return 'syn-g';
    if (a === 'M') return 'syn-m';
    if (a === 'N') return 'syn-n';
    if (a === 'T' || a === 'TC' || a === 'TR' || a === 'TL') return 'syn-t';
    if (a === 'F' || a === 'S') return 'syn-fs';
    if (PAL.ADDR.has(a)) return 'syn-ax';
    return 'syn-bad';
  };
  function hlCode(seg) {
    return esc(seg).replace(/([A-Za-z]{1,2})(\s*=?\s*[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))/g,
      (m, a, v) => `<span class="${ADDR_CLASS(a.toUpperCase())}">${a}${v}</span>`);
  }
  function hlLine(line) {
    if (line.trim().startsWith('%')) return `<span class="syn-pct">${esc(line)}</span>`;
    let out = '', buf = '', depth = 0, cm = '';
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (depth === 0 && ch === ';') { out += hlCode(buf); buf = ''; out += `<span class="syn-c">${esc(line.slice(i))}</span>`; return out; }
      if (ch === '(') { if (depth === 0) { out += hlCode(buf); buf = ''; } depth++; cm += ch; continue; }
      if (depth > 0) { cm += ch; if (ch === ')') { depth--; if (depth === 0) { out += `<span class="syn-c">${esc(cm)}</span>`; cm = ''; } } continue; }
      buf += ch;
    }
    out += hlCode(buf);
    if (cm) out += `<span class="syn-c">${esc(cm)}</span>`;
    return out;
  }

  /* Gemeinsamer Zugriff für die Teile in js/sim/ (Getter: immer der aktuelle Wert) */
  const UI = {
    get $() { return $; },
    get $$() { return $$; },
    get applyMat() { return M_rohteil.applyMat; },
    get armed() { return armed; },
    get cam() { return cam; },
    get canvas() { return canvas; }, set canvas(v) { canvas = v; },
    get clone() { return clone; },
    get COOL_NOZ() { return COOL_NOZ; },
    get COOL_TIP() { return COOL_TIP; },
    get curLine() { return M_eingabe.curLine; }, set curLine(v) { M_eingabe.curLine = v; },
    get editorEl() { return M_eingabe.editorEl; },
    get esc() { return esc; },
    get fmt() { return fmt; },
    get fmtTime() { return fmtTime; },
    get G3() { return G3; },
    get GFX() { return GFX; },
    get GPUHINT() { return M_ansicht2d.GPUHINT; },
    get hex() { return hex; },
    get hlLine() { return hlLine; },
    get ICON_INFO() { return M_eingabe.ICON_INFO; },
    get ICON_WARN() { return M_eingabe.ICON_WARN; },
    get init2D() { return M_ansicht2d.init2D; },
    get inp() { return M_eingabe.inp; },
    get interpret() { return interpret; },
    get keyBtn() { return M_eingabe.keyBtn; },
    get LH() { return LH; },
    get lines() { return M_eingabe.lines; },
    get make2D() { return M_ansicht2d.make2D; },
    get MATS() { return MATS; },
    get migrateMks() { return migrateMks; },
    get MO() { return MO; },
    get num() { return num; },
    get PAL_COLORS() { return PAL_COLORS; },
    get progName() { return progName; },
    get S() { return S; },
    get saveState() { return saveState; },
    get saveTon() { return saveTon; },
    get screen() { return screen; },
    get setMO() { return setMO; },
    get shiftZero() { return shiftZero; },
    get show() { return show; },
    get SIM() { return SIM; },
    get ST() { return ST; },
    get stock() { return stock; },
    get STOCKED() { return M_rohteil.STOCKED; },
    get SWATCHES() { return SWATCHES; },
    get swivelAngles() { return swivelAngles; },
    get swivelPivot() { return swivelPivot; },
    get ta() { return M_eingabe.ta; },
    get undoReset() { return M_eingabe.undoReset; },
    get toInt() { return toInt; },
    get toolColor() { return toolColor; },
    get TOOLED() { return M_werkzeuge.TOOLED; },
    get unshiftVise() { return unshiftVise; },
    get updateSetupKeys() { return updateSetupKeys; },
    get VISE_H() { return VISE_H; },
    get CHUCK_H() { return CHUCK_H; },
    get zeroSvg() { return zeroSvg; },
    get zeroCanvas() { return zeroCanvas; },
    get zBase() { return zBase; }
  };
  /* Programmeditor, Tastenfeld und Befehlshilfe: js/sim/eingabe.js */
  const M_eingabe = PALUI.eingabe(UI);
  const { applyUiToggles, gotoLine, lineFlags, lines, renderEditor, setCurLine, ta, tapClick, touchScroll, updateHelp } = M_eingabe;
  /* ---------------- Interpretation ---------------- */
  function cfg() {
    const zero = {}; for (const k of Object.keys(S.zero)) zero[k] = toInt(S.zero[k]);
    return { tools: S.tools, zero, rapid: S.machine.rapid, tcp: toInt(S.machine.tcp), maxRpm: S.machine.maxRpm, mo: MO };
  }
  function progName() {
    const h = lines().find(l => l.trim().startsWith('%'));
    if (!h) return 'ohne Programmkopf';
    return h.trim().replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function interpret(rebuildStock = false) {
    SIM.playing = false; SIM.stopAt = null;
    SIM.res = PAL.run(ta.value, cfg());
    // Passt der Werkstücknullpunkt in Z zum Rohteil? Sonst fräst das Programm in der Luft oder zu tief.
    {
      const used = new Set(SIM.res.moves.map(m => m.zp).filter(z => z && z !== 'G53'));
      const st = ST(), top = st.H - MO.z, bot = -MO.z;
      for (const g of used) {
        const z = S.zero[g] && S.zero[g].z; if (typeof z !== 'number') continue;
        if (Math.abs(z - top) < 0.01 || Math.abs(z - bot) < 0.01) continue;
        const d = z - top, ln0 = lines().findIndex(l => new RegExp('\\b' + g + '\\b', 'i').test(l.replace(/\(.*?\)|;.*$/g, ''))), ln = ln0 >= 0 ? ln0 : SIM.res.moves.find(m => m.zp === g).line;
        SIM.res.msgs.unshift({ lvl: 'warn', line: ln, text: `${g} liegt in Z ${num(Math.abs(d))} mm ${d > 0 ? 'über' : 'unter'} der Rohteiloberkante (Nullpunkt Z ${num(z)}, Oberkante Z ${num(top)}). Z0 im Programm ist dann nicht die Oberfläche – das Werkzeug fräst ${d > 0 ? 'in der Luft' : 'zu tief'}. Nullpunkt im Tab „Rohteil / Nullpunkt“ prüfen.` });
      }
    }
    SIM.profs = S.tools.map(t => PAL.cutProfile(t));
    const st = ST();
    const shKey = st.shape ? [st.shape.form, st.D, st.n, st.SW].join(',') : '';
    if (rebuildStock || !stock || stock.L !== st.L || stock.B !== st.B || stock.H !== st.H || stock.x0 !== st.x0 || stock.y0 !== st.y0 || stock.N !== S.machine.res || stock.shKey !== shKey) {
      stock = new PAL.Stock(st.L, st.B, st.H, st.x0, st.y0, S.machine.res, st.shape);
      stock.N = S.machine.res; stock.shKey = shKey;
      GFX.buildStock();
      GFX.buildFixture();
    }
    SIM.step = Math.min(stock.cx, stock.cy) * 0.5;
    // 3D-Materialmodell (Volumen): genaue Radien, Fasen und Hinterschneidungen in der 3D-Ansicht.
    // Rastergröße aus der Einstellung „Auflösung“, begrenzt auf rund 25 Mio. Rasterpunkte. Das Höhenfeld läuft für die 2D-Ansichten mit.
    SIM.voxOn = true;
    {
      const res = S.machine.res || 560, key = [st.L, st.B, st.H, st.x0, st.y0, res, shKey].join(',');
      if (!SIM.vox || SIM.voxKey !== key) {
        SIM.vox = null; SIM.voxKey = null;
        const vc = Math.max(Math.max(st.L, st.B) / (res * 0.9), Math.cbrt(st.L * st.B * st.H / 2.5e7));
        // bevorzugt in Hintergrund-Threads (volumen.js), sonst wie bisher im Hauptthread
        try { SIM.vox = (typeof PAL_VOX !== 'undefined' && PAL_VOX.make(st, S.stock, vc)) || new PAL.VoxStock(st.L, st.B, st.H, st.x0, st.y0, vc, st.shape); SIM.voxKey = key; }
        catch (e) { SIM.vox = null; }   // zu wenig Speicher: Höhenfeld wie bisher
      }
      SIM.voxOn = !!SIM.vox;
      SIM.vsdf = S.tools.map(t => PAL.toolSDF(t));
      if (SIM.vox && SIM.vox.isProxy) { SIM.vox.setTools(S.tools); SIM.vox.onCut = (tag, fl) => dynFlags(tag, fl); }
    }
    GFX.voxReset && GFX.voxReset();
    // Gewindebohrungen für die Gewindedarstellung: G1-Abwärtsbewegungen mit Gewindebohrer
    SIM.taps = [];
    for (const m of SIM.res.moves) {
      const t = S.tools[m.tool]; if (!t || t.type !== 'tap' || m.kind !== 'G1') continue;
      const a0 = m.pts[0], a1 = m.pts[m.pts.length - 1];
      if (Math.hypot(a1.x - a0.x, a1.y - a0.y) > 1e-6 || a1.z >= a0.z) continue;
      SIM.taps.push({ x: a0.x, y: a0.y, r: t.D / 2, p: (m.feedMode === 95 && m.F > 0 ? m.F : 1.25) * (m.spindle === 'M4' ? -1 : 1), za: a0.z, zb: a1.z, t0: m.t0, t1: m.t1 });
    }
    // Gewindefräser (Kamm) schneidet die Gänge im 3D-Modell selbst – angedeutete Gänge nur für andere Werkzeuge
    for (const th of SIM.res.threads || []) if (th.ttype !== 'thread') SIM.taps.push({ ...th });
    resetSim();
    GFX.buildPath();
    syncPath();
    GFX.toolMeshes = {};
    $('pname').textContent = curName();
    renderMessages(); renderEditor(); renderPlist(); updateProgInfo(); setStatus('Bereit'); updateHelp();
    GFX.dirty = true;
  }
  function resetSim() {
    jogZero();
    stock.reset(); if (SIM.voxOn && SIM.vox) SIM.vox.reset(); SIM.cur = { mi: 0, u: 0 }; SIM.T = 0; SIM.dyn = []; SIM.dynKeys.clear();
    GFX.dirty = true;
  }
  function seek(T) {
    T = Math.max(0, Math.min(T, SIM.res.total));
    if (T < SIM.T - 1e-9) { stock.reset(); if (SIM.voxOn && SIM.vox) SIM.vox.reset(); SIM.cur = { mi: 0, u: 0 }; SIM.dyn = []; SIM.dynKeys.clear(); }
    advance(T); SIM.T = T; GFX.dirty = true;
  }
  function advance(T) {
    const moves = SIM.res.moves, c = SIM.cur;
    while (c.mi < moves.length) {
      const m = moves[c.mi];
      if (T <= m.t0 && m.len > 0) break;
      const done = T >= m.t1 - 1e-9;
      const uT = done ? m.len : (m.dur > 0 ? Math.min(m.len, (T - m.t0) / m.dur * m.len) : m.len);
      if (uT > c.u + 1e-12) stampRange(m, c.u, uT);
      c.u = uT;
      if (done) { c.mi++; c.u = 0; } else break;
    }
  }
  function stampRange(m, u0, u1) {
    if (m.tool < 0) return;
    const tl = S.tools[m.tool]; if (!tl) return;
    const prof = SIM.profs[m.tool], R = PAL.cutR(tl), lc = tl.lc, id = m.tool + 1, uc = PAL.undercut(tl);
    const p = m.pts, cl = m.cl, step = SIM.step;
    const ax = m.frame && m.frame.axis && m.frame.axis[2] < 1 - 1e-9 ? m.frame.axis : null;
    let k = 0, u = u0, flags = 0;
    while (true) {
      while (k < p.length - 2 && cl[k + 1] < u) k++;
      const sl = cl[k + 1] - cl[k], f = sl > 0 ? (u - cl[k]) / sl : 0;
      const a = p[k], b = p[k + 1];
      if (ax) flags |= stock.stampTilted(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f, ax, R, prof, lc, tl.L || lc + 30, id);
      else flags |= stock.stamp(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f, R, prof, lc, id, uc);
      if (u >= u1) break;
      u = Math.min(u1, u + step);
    }
    if (SIM.voxOn && SIM.vox) {
      // 3D-Modell: Bahnstück [u0, u1] als Punktliste; die Meldungen kommen dann aus dem 3D-Modell (genauer als das Höhenfeld)
      const at = uu => { let kk = 0; while (kk < p.length - 2 && cl[kk + 1] < uu) kk++; const sl = cl[kk + 1] - cl[kk], ff = sl > 0 ? Math.min(1, (uu - cl[kk]) / sl) : 0, A = p[kk], B = p[kk + 1]; return { x: A.x + (B.x - A.x) * ff, y: A.y + (B.y - A.y) * ff, z: A.z + (B.z - A.z) * ff }; };
      const pl = [at(u0)];
      for (let kk = 1; kk < cl.length - 1; kk++) if (cl[kk] > u0 + 1e-9 && cl[kk] < u1 - 1e-9) pl.push(p[kk]);
      if (u1 > u0 + 1e-9) pl.push(at(u1));
      const sharp = ['chamfer', 'center'].includes(PAL.baseType(tl));
      // Hintergrund-Thread: Meldungen kommen kurz danach über dynFlags
      if (SIM.vox.isProxy) { SIM.vox.sweepAsync(pl, ax, m.tool, id, sharp, { line: m.line, kind: m.kind, spindle: m.spindle, tool: m.tool }); return; }
      flags = SIM.vox.sweep(pl, ax, SIM.vsdf[m.tool], id, sharp);
    }
    dynFlags(m, flags);
  }
  function dynFlags(m, flags) {
    const tl = S.tools[m.tool]; if (!tl) return;
    if (flags & 1) {
      if (m.kind === 'G0' || m.kind === 'WZW') addDyn(m.line, 'rapid', 'Eilgang im Material! Mit G0 darf nicht zerspant werden – hier G1 mit Vorschub verwenden.');
      if (m.spindle === 'M5') addDyn(m.line, 'spindle', 'Werkzeug schneidet bei stehender Spindel – M3/M4 fehlt.');
    }
    if (flags & 2) addDyn(m.line, 'shank', `Schneidenlänge überschritten: Schaft oder Halter von T${tl.nr} berührt das Material (Zustellung zu tief für ${fmt(tl.lc, 1)} mm Schneidenlänge).`);
  }
  let msgDirty = false;
  function addDyn(line, type, text) {
    const key = line + ':' + type;
    if (SIM.dynKeys.has(key)) return;
    SIM.dynKeys.add(key);
    SIM.dyn.push({ lvl: 'crash', line, text });
    SIM.flash = 1; msgDirty = true;
    if (S.ui.stopWarn && SIM.playing) { SIM.playing = false; SIM.stopAt = null; SIM.warnHalt = true; }
  }
  function moveAt(T) {
    const mv = SIM.res.moves;
    if (!mv.length) return -1;
    let lo = 0, hi = mv.length - 1;
    if (T >= mv[hi].t1) return hi;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (mv[mid].t1 <= T) lo = mid + 1; else hi = mid; }
    return lo;
  }
  function posAt(m, T) {
    const u = T >= m.t1 ? m.len : m.dur > 0 ? Math.max(0, (T - m.t0) / m.dur * m.len) : m.len;
    const p = m.pts, cl = m.cl;
    let k = 0; while (k < p.length - 2 && cl[k + 1] < u) k++;
    const sl = cl[k + 1] - cl[k], f = sl > 0 ? Math.min(1, (u - cl[k]) / sl) : 1;
    const a = p[k], b = p[k + 1];
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
  }
  // Lage aus dem Programm, dazu ein Versatz aus dem Handbetrieb (SIM.jog)
  function currentState() {
    const j = SIM.jog, add = p => (j.x || j.y || j.z ? { ...p, x: p.x + j.x, y: p.y + j.y, z: p.z + j.z } : p);
    const mi = moveAt(SIM.T);
    if (mi < 0) return { pos: add(toInt(S.machine.tcp)), m: null, tool: -1 };
    const m = SIM.res.moves[mi];
    if (SIM.T < m.t0) return { pos: add(m.pts[0]), m, tool: m.tool };
    return { pos: add(posAt(m, SIM.T)), m, tool: m.tool };
  }
  const jogOn = () => { const j = SIM.jog; return !!(j.x || j.y || j.z || j.a || j.b || j.c); };
  const jogZero = () => { const j = SIM.jog; if (jogOn()) { j.x = j.y = j.z = j.a = j.b = j.c = 0; GFX.dirty = true; if (jogSyncFn) jogSyncFn(); } };
  let jogSyncFn = null;   // Anzeige des Handbetriebs aktualisieren (gesetzt weiter unten)

  /* ---------------- Meldungen ---------------- */
  const LVL = { err: 'Fehler', warn: 'Warnung', info: 'Hinweis', crash: 'Kollision', ok: 'OK' };
  function lineLabel(l) {
    if (l === null || l === undefined) return '';
    const m = /^\s*N(\d+)/i.exec(lines()[l] || '');
    return m ? 'N' + m[1] : 'Z' + (l + 1);
  }
  const MSGF = [['all', 'Alle'], ['err', 'Fehler'], ['warn', 'Warnungen'], ['info', 'Hinweise']];
  document.addEventListener('click', e => {
    const b = e.target.closest('.msgfilt .mf'); if (!b || b.disabled) return;
    S.msgFilt = b.dataset.f; saveState(); renderMessages();
  });
  function renderMessages() {
    msgDirty = false;
    const r = SIM.res; if (!r) return;
    const all = [...SIM.dyn, ...r.msgs];
    const errs = all.filter(m => m.lvl === 'err' || m.lvl === 'crash').length;
    const warns = all.filter(m => m.lvl === 'warn').length;
    if (!all.some(m => m.lvl === 'err')) all.push({ lvl: 'ok', line: null, text: `Programm geprüft: ${r.blocks} Sätze, Bearbeitungszeit ${fmtTime(r.total)} min.` });
    for (const c of $$('.msgcount')) {
      c.textContent = errs ? `${errs} Fehler` : warns ? `${warns} Warnung${warns > 1 ? 'en' : ''}` : 'keine Fehler';
      c.className = 'chip msgcount ' + (errs ? 'err' : warns ? 'warn' : 'ok');
    }
    // Filter nach Kategorie (Alle / Fehler / Warnungen / Hinweise)
    const cat = m => (m.lvl === 'crash' ? 'err' : m.lvl);
    const cnt = { all: all.filter(m => m.lvl !== 'ok').length, err: errs, warn: warns, info: all.filter(m => m.lvl === 'info').length };
    let fk = S.msgFilt || 'all';
    if (fk !== 'all' && !cnt[fk]) fk = 'all';   // Kategorie leer: wieder alles zeigen
    for (const box of $$('.msgfilt')) {
      box.innerHTML = MSGF.map(([k, t]) => `<button type="button" class="mf mf-${k}" data-f="${k}" aria-pressed="${k === fk}"${k !== 'all' && !cnt[k] ? ' disabled' : ''}>${t}<b>${cnt[k]}</b></button>`).join('');
    }
    const shown = fk === 'all' ? all : all.filter(m => cat(m) === fk);
    for (const ul of $$('.msglist')) {
      ul.innerHTML = '';
      for (const m of shown) {
        const li = document.createElement('li');
        li.className = 'msg msg-' + m.lvl;
        const lt = lineLabel(m.line);
        li.innerHTML = `<span class="msg-line">${lt || '–'}</span><span><span class="msg-lvl">${LVL[m.lvl]}</span><span class="msg-txt"></span></span>`;
        li.querySelector('.msg-txt').textContent = m.text;
        if (lt) {
          li.tabIndex = 0; li.title = `Zeile ${m.line + 1} im Editor öffnen`;
          li.addEventListener('click', () => gotoLine(m.line));
          li.addEventListener('keydown', e => { if (e.key === 'Enter') gotoLine(m.line); });
        }
        ul.appendChild(li);
      }
    }
    if (screen === 'prog') updateHelp();
  }
  function fmtTime(s) { s = Math.max(0, s); const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${m}:${String(r).padStart(2, '0')}`; }
  function updateProgInfo() {
    const r = SIM.res;
    $('progInfo').textContent = `${r.blocks} Sätze · ${fmtTime(r.total)} min`;
  }

  /* ---------------- Programmliste (Simulation) ---------------- */
  const plist = $('plist');
  let simLine = -1;
  function renderPlist() {
    const L = lines(), { err, crash } = lineFlags();
    plist.innerHTML = L.map((l, i) => `<div class="pl${i === simLine ? ' act' : ''}${err.has(i) ? ' err' : crash.has(i) ? ' crash' : ''}" data-l="${i}">${hlLine(l) || ' '}</div>`).join('');
  }
  function setSimLine(l) {
    if (l === simLine) return;
    const prev = simLine; simLine = l;
    const c = plist.children;
    if (prev >= 0 && c[prev]) c[prev].classList.remove('act');
    if (l >= 0 && c[l]) {
      c[l].classList.add('act');
      const top = c[l].offsetTop;
      if (top < plist.scrollTop + 20 || top > plist.scrollTop + plist.clientHeight - 60) plist.scrollTop = top - plist.clientHeight / 3;
    }
    $('simPos').textContent = l >= 0 ? `${lineLabel(l)} · Zeile ${l + 1}` : '';
  }
  // Abgeschnittene Sätze: ganzer Satz als Einblendung (Maus: beim Drüberfahren, Touch: beim Antippen)
  const plTip = document.createElement('div'); plTip.className = 'pltip'; plTip.hidden = true; plTip.setAttribute('role', 'tooltip'); document.body.appendChild(plTip);
  let tipL = -1, tipT = null;
  function hideTip() { clearTimeout(tipT); plTip.hidden = true; tipL = -1; }
  function showTip(l, ms) {
    const d = plist.querySelector(`.pl[data-l="${l}"]`);
    if (!d || d.scrollWidth <= d.clientWidth + 1) { hideTip(); return; }
    clearTimeout(tipT);
    if (tipL !== l) {
      plTip.innerHTML = hlLine(lines()[l]); plTip.hidden = false;
      const r = d.getBoundingClientRect(), w = Math.min(Math.max(r.width, 280), innerWidth - 16);
      plTip.style.width = w + 'px'; plTip.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
      const h = plTip.offsetHeight; plTip.style.top = (r.bottom + 4 + h > innerHeight - 8 ? r.top - 4 - h : r.bottom + 4) + 'px';
      tipL = l;
    }
    if (ms) tipT = setTimeout(hideTip, ms);
  }
  let hovT = null;
  plist.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const d = e.target.closest('.pl'), l = d ? +d.dataset.l : -1;
    if (l === tipL) return;
    clearTimeout(hovT); hideTip();
    if (l >= 0) hovT = setTimeout(() => showTip(l), 300);
  });
  plist.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; clearTimeout(hovT); hideTip(); });
  let tipAt = 0;   // Mitlaufen der Liste direkt nach dem Antippen soll die Einblendung nicht schließen
  plist.addEventListener('scroll', () => { if (performance.now() - tipAt < 600) return; clearTimeout(hovT); hideTip(); }, { passive: true });
  let lastTap = { l: -1, t: 0 };   // Doppeltipp/Doppelklick auf einen Satz: im Editor öffnen
  plist.addEventListener('click', e => {
    const d = e.target.closest('.pl'); if (!d) return;
    const l = +d.dataset.l, now = performance.now();
    if (lastTap.l === l && now - lastTap.t < 400) { lastTap = { l: -1, t: 0 }; hideTip(); gotoLine(l); return; }
    lastTap = { l, t: now };
    const m = SIM.res.moves.find(x => x.line === l);
    if (m) { SIM.playing = false; seek(m.t0 + 1e-6); setStatus('Pause'); renderMessages(); renderPlist(); }
    hideTip(); tipAt = performance.now(); requestAnimationFrame(() => showTip(l, 4000));
  });

  /* ---------------- Steuerung ---------------- */
  const STATE_C = { 'Läuft': 'run', 'Einzelsatz': 'run', 'Pause': 'hold', 'Satzende': 'hold', 'Halt M0': 'hold', 'Berechne …': 'hold', 'Halt: Fehler': 'err', 'Fertig': 'done' };
  function setStatus(s) {
    SIM.status = s; $('stateTxt').textContent = s === 'Pause' ? 'Programm angehalten' : s === 'Satzende' ? 'Satzende – weiter mit Zyklus-Start' : s;
    $('state').dataset.c = STATE_C[s] || '';
  }
  function play() {
    if (!SIM.res.moves.length) return;
    if (SIM.T >= SIM.res.total - 1e-9) { seek(0); }
    jogZero();   // Zyklus-Start: das Werkzeug fährt zurück auf die Programmposition
    SIM.stopAt = null; SIM.playing = true; setStatus('Läuft'); GFX.dirty = true;
  }
  function pause() { SIM.playing = false; SIM.stopAt = null; setStatus('Pause'); GFX.dirty = true; }   // dirty: Knopf sofort auf ▶ umstellen
  function stepBlock() {
    const mv = SIM.res.moves; if (!mv.length) return;
    if (SIM.T >= SIM.res.total - 1e-9) seek(0);
    let mi = moveAt(SIM.T + 1e-7);
    if (SIM.T >= mv[mi].t1 - 1e-9 && mi < mv.length - 1) mi++;
    const line = mv[mi].line;
    let j = mi; while (j + 1 < mv.length && mv[j + 1].line === line) j++;
    SIM.stopAt = mv[j].t1; SIM.playing = true; setStatus('Einzelsatz');
  }
  function toEnd() {
    SIM.playing = false; setStatus('Berechne …');
    setTimeout(() => { seek(SIM.res.total); setStatus('Fertig'); renderMessages(); renderEditor(); renderPlist(); }, 20);
  }
  function cycleStart() { SND.start(); if (SIM.playing) pause(); else if (SIM.single) stepBlock(); else play(); }
  function setMode(single) {
    SIM.single = single; GFX.dirty = true;
    $('mAuto').setAttribute('aria-pressed', String(!single)); $('mSingle').setAttribute('aria-pressed', String(single));
    updateMode();
  }
  $('mAuto').addEventListener('click', () => setMode(false));
  $('mSingle').addEventListener('click', () => setMode(true));
  $('btnPlay').addEventListener('click', cycleStart);
  $('btnEnd').addEventListener('click', toEnd);
  $('btnReset').addEventListener('click', () => { SIM.playing = false; resetSim(); setStatus('Bereit'); renderMessages(); renderEditor(); renderPlist(); });
  $('speedSel').addEventListener('change', e => { SIM.speed = +e.target.value; });
  $('speedSel').value = String(S.ui.speed0 || 5); if (!$('speedSel').value) $('speedSel').value = '5';
  SIM.speed = +$('speedSel').value;
  const tl = $('timeline');
  tl.addEventListener('input', () => { SIM.playing = false; seek(+tl.value / 1000 * SIM.res.total); setStatus('Pause'); });
  tl.addEventListener('change', () => { renderMessages(); renderEditor(); renderPlist(); });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveProject(); return; }
    if (/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
    if (e.code === 'Space' && screen === 'sim') { e.preventDefault(); cycleStart(); }
  });

  /* ---------------- Bildschirme ---------------- */
  const MODE = { start: ['START', 'setup'], befehle: ['BEFEHLE', 'setup'], uebungen: ['ÜBUNGEN', 'setup'], tutorial: ['TUTORIAL', 'setup'], prog: ['BEARBEITEN', 'edit'], tools: ['EINRICHTEN', 'setup'], stock: ['EINRICHTEN', 'setup'], files: ['PROJEKTE', 'setup'], hilfe: ['ANLEITUNG', 'setup'] };
  function updateMode() {
    const [t, m] = screen === 'sim' ? (SIM.single ? ['EINZELSATZ', 'single'] : ['AUTOMATIK', 'auto']) : MODE[screen];
    $('mode').textContent = t; $('mode').dataset.m = m;
  }
  function isDirty(s) { return (s === 'tools' && TOOLED.dirty) || (s === 'stock' && STOCKED.dirty); }
  let pendingGo = null;
  const AREA = { start: 'start', befehle: 'befehle', uebungen: 'uebungen', tutorial: 'tutorial', hilfe: 'hilfe' };
  const AREA_NAME = { befehle: 'Befehls\u00adübersicht', uebungen: 'Befehls\u00adübungen', tutorial: 'Tutorial' };   // weiches Trennzeichen: passt zweizeilig auf den Knopf
  function show(name, after) {
    if (name !== screen && isDirty(screen)) {
      pendingGo = [name, after];
      $('dlgTxt').textContent = screen === 'tools' ? 'Die Werkzeugtabelle wurde geändert. Sollen die Änderungen übernommen werden?' : 'Rohteil, Nullpunkte oder Maschinenwerte wurden geändert. Sollen die Änderungen übernommen werden?';
      $('dlgBack').hidden = false; $('dlgApply').focus();
      return;
    }
    const area = AREA[name] || 'fraesen';
    if (LESSON && area !== 'fraesen') endLesson();
    screen = name;
    document.body.dataset.area = area;
    try { if (location.hash.slice(1) !== area) history.replaceState(null, '', '#' + area); } catch (e) { /* ohne Adresse */ }
    $('skBack').hidden = !LESSON;
    if (LESSON) $('skBack').textContent = '← ' + (AREA_NAME[LESSON.back] || 'Zurück');
    for (const sec of $$('.screen')) sec.hidden = sec.id !== 'scr-' + name;
    for (const b of $$('[data-go]')) { if (b.dataset.go === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    const vp = $('viewport');
    if (name === 'sim') $('slotSim').appendChild(vp);
    const setup = name === 'tools' || name === 'stock';
    $('skApply').style.visibility = $('skCancel').style.visibility = setup ? 'visible' : 'hidden';
    $('skApply').classList.toggle('off', !setup); $('skCancel').classList.toggle('off', !setup);
    if (name === 'prog') { renderEditor(); updateHelp(); }
    if (name === 'sim') { renderPlist(); GFX.dirty = true; }
    if (name === 'tools') TOOLED.enter();
    if (name === 'stock') STOCKED.enter();
    if (name === 'files') renderFiles();
    if (name === 'start' && typeof START !== 'undefined') START.enter();
    if (name === 'befehle' && typeof BEF !== 'undefined') BEF.enter();
    if (name === 'uebungen' && typeof UEB !== 'undefined') UEB.enter();
    if (name === 'tutorial' && typeof TUT !== 'undefined') TUT.enter();
    if (name === 'hilfe' && typeof HILFE !== 'undefined') HILFE.enter();
    updateMode(); updateSetupKeys(); applyUiToggles();
    GFX.dirty = true;
    if (after) requestAnimationFrame(after);
  }
  /* Übergänge (View Transitions) – ohne Unterstützung oder bei „weniger Bewegung“ geht alles ohne Animation */
  const vtOk = () => !!document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function vtRun(cls, pairs, update) {
    // pairs: [[Element vorher, Element nachher, Name], …] – das Element „vorher“ wird zum Element „nachher“
    const de = document.documentElement;
    for (const [a, , n] of pairs) if (a) a.style.viewTransitionName = n;
    de.classList.add(cls);
    const el = x => (typeof x === 'function' ? x() : x);
    const clean = () => { for (const [a, b] of pairs) for (const e of [el(a), el(b)]) if (e && e.style) e.style.viewTransitionName = ''; de.classList.remove(cls); };
    let vt;
    try { vt = document.startViewTransition(() => { for (const [a] of pairs) if (a) a.style.viewTransitionName = ''; update(); for (const [, b, n] of pairs) { const e = el(b); if (e) e.style.viewTransitionName = n; } }); }
    catch (e) { clean(); update(); return; }
    vt.finished.finally(() => { clean(); for (const sc of $$('.screen')) sc.style.viewTransitionName = ''; });
  }
  // Dialog wächst aus seinem Knopf bzw. schrumpft beim Schließen dorthin zurück
  function zoomDlg(back, btn, v, openNow) {
    if (v === !back.hidden) return;
    const dlg = back.querySelector('[role="dialog"]');
    if (!vtOk() || !btn.offsetParent || !dlg) { openNow(v); return; }
    vtRun(v ? 'vt-set-in' : 'vt-set-out', [[v ? btn : dlg, v ? dlg : btn, 'setzoom']], () => openNow(v));
  }
  // Reiter (Programm, Simulation, Werkzeuge, Rohteil, Projekte): neuer Bildschirm schiebt sich in Richtung der Reihenfolge herein
  const TABS = ['start', 'hilfe', 'prog', 'sim', 'tools', 'stock', 'files'];   // Reihenfolge wie in der Leiste
  function goTab(name) {
    const a = TABS.indexOf(screen), b = TABS.indexOf(name);
    if (name === screen || a < 0 || b < 0 || isDirty(screen) || !vtOk()) { show(name); return; }
    vtRun(b > a ? 'vt-tab-fwd' : 'vt-tab-back', [[$('scr-' + screen), () => $('scr-' + name), 'tabscr']], () => show(name));
  }
  for (const b of $$('[data-go]')) b.addEventListener('click', () => goTab(b.dataset.go));
  {
    const back = $('infoBack');
    const openNow = v => { back.hidden = !v; if (v) $('infoClose').focus(); else $('btnInfo').focus(); };
    const open = v => zoomDlg(back, $('btnInfo'), v, openNow);
    $('btnInfo').addEventListener('click', () => open(true));
    $('infoClose').addEventListener('click', () => open(false));
    back.addEventListener('click', e => { if (e.target === back) open(false); });
    back.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  }
  /* Vollbild: ganzes Browserfenster (nur wenn der Browser es erlaubt, z. B. nicht auf dem iPhone) */
  {
    const d = document, el = d.documentElement, b = $('btnFull');
    const enabled = d.fullscreenEnabled || d.webkitFullscreenEnabled;
    const cur = () => d.fullscreenElement || d.webkitFullscreenElement;
    const sync = () => {
      const on = !!cur();
      b.setAttribute('aria-pressed', String(on));
      b.title = on ? 'Vollbild beenden' : 'Vollbild'; b.setAttribute('aria-label', b.title);
      b.querySelector('.fs-on').style.display = on ? 'none' : '';
      b.querySelector('.fs-off').style.display = on ? '' : 'none';
    };
    if (enabled) {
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
  /* Meldungen im Programmbildschirm einklappbar – die Befehlshilfe bekommt dann den Platz */
  {
    const win = $('msgWin'), tog = $('msgTog');
    const set = min => { win.classList.toggle('min', min); tog.setAttribute('aria-expanded', String(!min)); tog.title = min ? 'Meldungen ausklappen' : 'Meldungen einklappen'; tog.setAttribute('aria-label', tog.title); };
    set(!!S.ui.msgMin);
    // Klick auf die ganze Kopfleiste (auch den Pfeil) klappt ein und aus
    win.querySelector('.wh').addEventListener('click', () => { S.ui.msgMin = !win.classList.contains('min'); saveState(); set(S.ui.msgMin); });
  }
  /* Simulation rechts unten: Meldungen und Handbetrieb – immer genau eines ausgeklappt */
  {
    const P = { msg: [$('simMsgWin'), $('simMsgTog'), 'Meldungen'], jog: [$('jogWin'), $('jogTog'), 'Handbetrieb'] };
    const set = open => {
      for (const [k, [win, tog, name]] of Object.entries(P)) {
        const min = open !== k;
        win.classList.toggle('min', min); tog.setAttribute('aria-expanded', String(!min));
        tog.title = `${name} ${min ? 'ausklappen' : 'einklappen'}`; tog.setAttribute('aria-label', tog.title);
      }
    };
    set(S.ui.simPanel === 'jog' ? 'jog' : 'msg');
    // Klick auf die Kopfleiste: eingeklapptes Fenster ausklappen; beim ausgeklappten wechselt es zum anderen
    for (const k of Object.keys(P)) P[k][0].querySelector('.wh').addEventListener('click', () => {
      S.ui.simPanel = P[k][0].classList.contains('min') ? k : (k === 'msg' ? 'jog' : 'msg'); saveState(); set(S.ui.simPanel);
    });
  }
  /* Handbetrieb: Achsen schrittweise oder (gedrückt halten) fortlaufend verfahren. Nur bei angehaltenem Programm;
     der Versatz gilt bis „Zurück zur Programmposition“, Reset oder Zyklus-Start. Es wird nicht zerspant. */
  {
    let inc = 1, rep = null, endMsg = '';
    const ROT_LIM = { a: 110, b: 90, c: 0 };   // Schwenkbereich der Wiege (A) und des Kopfes (B); C ohne Anschlag
    // aktuelle Winkel der Drehachsen in Grad (Programm + Handbetrieb)
    const angNow = () => { const r = SIM.res ? swivelAngles(currentState()) : [0, 0, 0], j = SIM.jog, d = 180 / Math.PI; return { a: r[0] * d + j.a, b: r[1] * d + j.b, c: r[2] * d + j.c }; };
    // Software-Endschalter: Werkzeugspitze bleibt über dem Tisch (Tischfläche in X/Y, Z ab Tischoberfläche bis über den Wechselpunkt)
    const limits = () => {
      const T = GFX.tableRect || { x0: MO.x, y0: MO.y, x1: MO.x + 420, y1: MO.y + 230 };
      // Z: Spindelnase höchstens so hoch wie im Maschinenmodell vorgesehen (Abstreifer bleibt auf der Abdeckung) – Werkzeuglänge abziehen
      const t = currentState().tool, tl = t >= 0 && S.tools[t] ? (P => P[P.length - 1].z)(PAL.toolOutline(S.tools[t])) : 0;
      const W = GFX.mach && GFX.mach.xWin, x = W ? [Math.max(T.x0, W[0]), Math.min(T.x1, W[1])] : [T.x0, T.x1];   // X: auch im Fenster des Ständers
      return { x, y: [T.y0, T.y1], z: [Math.max(MO.z, GFX.mach && GFX.mach.noseMin !== undefined ? GFX.mach.noseMin - tl : -Infinity), (GFX.mach && GFX.mach.noseMax !== undefined ? GFX.mach.noseMax : MO.z + Math.max(S.machine.tcp.z, 100) + 165) - tl] };   // +165: Abstreifer endet 5 mm unter der Oberkante der Abdeckung
    };
    const note = $('jogNote'), back = $('jogBack');
    const sync = () => {
      const j = SIM.jog, on = jogOn(), rot = !!(j.a || j.b || j.c);
      back.disabled = !on;
      const ang = angNow();
      for (const k of ['a', 'b', 'c']) $('jogAng' + k.toUpperCase()).textContent = `${k.toUpperCase()} ${fmt(ang[k])}°`;
      $('jogInfo').textContent = on ? 'verfahren' : '';
      // Werkzeugspitze gegen das Rohteil prüfen (Höhenfeld): angekratzt oder im Material
      let msg = 'Taste kurz tippen: ein Schritt. Gedrückt halten: fährt weiter.', cls = '';
      if (rot) msg = GFX.showMachine ? 'Drehachsen verfahren: Tisch (A, C) bzw. Kopf (B) sind geschwenkt.' : 'Drehachsen verfahren – sichtbar nur mit eingeblendeter Maschine (Ansicht → Maschine).';
      else if (on && stock) {
        const p = currentState().pos, i = Math.floor((p.x - stock.x0) / stock.cx), k = Math.floor((p.y - stock.y0) / stock.cy);
        const t = currentState().tool, R = t >= 0 && S.tools[t] ? S.tools[t].D / 2 : 0;
        let top = -Infinity;   // höchste Stelle des Rohteils unter dem Werkzeug
        const ri = Math.ceil(R / stock.cx), rk = Math.ceil(R / stock.cy);
        for (let b = k - rk; b <= k + rk; b++) for (let a = i - ri; a <= i + ri; a++) {
          if (a < 0 || b < 0 || a >= stock.nx || b >= stock.ny) continue;
          const dx = stock.x0 + (a + 0.5) * stock.cx - p.x, dy = stock.y0 + (b + 0.5) * stock.cy - p.y;
          if (Math.hypot(dx, dy) > R + Math.hypot(stock.cx, stock.cy) * 0.75) continue;
          const h = stock.h[(b * stock.nx + a) * 2]; if (h > 0.001 && h > top) top = h;
        }
        if (top > -Infinity) {
          const d = p.z - top;
          if (d < -0.005) { msg = `Achtung: Werkzeug steckt ${fmt(-d)} mm im Werkstück.`; cls = 'warn'; }
          else if (d <= 0.02) { msg = 'Werkstück angekratzt (Werkzeug liegt auf der Oberfläche).'; cls = 'touch'; }
          else msg = `Abstand Werkzeugspitze – Werkstück: ${fmt(d)} mm`;
        } else msg = 'Kein Werkstück unter dem Werkzeug.';
      }
      if (endMsg) { msg = endMsg + (cls === 'warn' ? ' ' + msg : ''); cls = 'warn'; }
      note.textContent = msg; note.className = 'jognote' + (cls ? ' ' + cls : '');
    };
    jogSyncFn = sync;
    const step = (ax, dir) => {
      if (SIM.playing) { pause(); }
      if (ax === 'a' || ax === 'b' || ax === 'c') {
        // Drehachsen in Grad; Grenzen gelten für den Gesamtwinkel (Programm + Handbetrieb)
        const tot = angNow()[ax], prog = tot - SIM.jog[ax], lim = ROT_LIM[ax];
        let want = tot + dir * inc;
        endMsg = '';
        if (lim && (want > lim + 1e-9 || want < -lim - 1e-9)) {
          want = Math.min(lim, Math.max(-lim, want));
          endMsg = `Software-Endschalter ${ax.toUpperCase()}${dir > 0 ? '+' : '−'} erreicht (±${lim}°).`;
          stopRep();
        }
        if (!lim) want = ((want + 180) % 360 + 360) % 360 - 180;   // C dreht endlos, Anzeige −180 … 180°
        SIM.jog[ax] = Math.round((want - prog) * 1e4) / 1e4;
        GFX.dirty = true; sync(); return;
      }
      const cur = currentState().pos[ax], base = cur - SIM.jog[ax], [lo, hi] = limits()[ax];
      let want = cur + dir * inc;
      endMsg = '';
      if (want > hi + 1e-9 || want < lo - 1e-9) {
        want = Math.min(hi, Math.max(lo, want));
        endMsg = `Software-Endschalter ${ax.toUpperCase()}${dir > 0 ? '+' : '−'} erreicht – weiter geht es in dieser Richtung nicht.`;
        stopRep();
      }
      SIM.jog[ax] = Math.round((want - base) * 1e4) / 1e4;
      GFX.dirty = true; sync();
    };
    const stopRep = () => { if (rep) { clearTimeout(rep.t); rep.b.classList.remove('on'); rep = null; } };
    for (const b of $$('#jogWin .jb')) {
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); stopRep();
        const ax = b.dataset.ax, dir = +b.dataset.dir;
        step(ax, dir); b.classList.add('on');
        rep = { b, t: 0 };
        const again = d => { if (rep) rep.t = setTimeout(() => { step(ax, dir); again(70); }, d); };
        again(380);   // erst nach kurzer Pause fortlaufend
      });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stopRep);
      b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); step(b.dataset.ax, +b.dataset.dir); } });
    }
    $('jogWin').querySelector('.joginc').addEventListener('click', e => {
      const b = e.target.closest('[data-inc]'); if (!b) return;
      inc = +b.dataset.inc;
      for (const x of $$('#jogWin [data-inc]')) x.setAttribute('aria-pressed', String(x === b));
    });
    back.addEventListener('click', () => { endMsg = ''; jogZero(); sync(); });
    sync();
  }
  /* Einstellungen: Anzeige, Programmeingabe, Simulation, Ton, Maschine, Daten */
  {
    const back = $('setBack');
    const press = (sel, attr, val) => { for (const b of $$(sel + ' [' + attr + ']')) b.setAttribute('aria-pressed', String(b.getAttribute(attr) === val)); };
    // Auswahllisten mit wenigen Werten als Segmentknöpfe (die Liste bleibt unsichtbar die Quelle)
    const segSels = $$('#setBack select[data-seg]');
    for (const sel of segSels) {
      const lab = sel.dataset.seg.split('|'), seg = document.createElement('div');
      seg.className = 'seg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', sel.getAttribute('aria-label') || '');
      seg.innerHTML = [...sel.options].map((o, i) => `<button type="button" data-v="${o.value}">${lab[i] || o.textContent}</button>`).join('');
      seg.addEventListener('click', e => {
        const b = e.target.closest('[data-v]'); if (!b) return;
        sel.value = b.dataset.v; sel.dispatchEvent(new Event('change', { bubbles: true })); syncSegs();
      });
      sel.hidden = true; sel.after(seg); sel._seg = seg;
    }
    const syncSegs = () => { for (const sel of segSels) for (const b of sel._seg.children) b.setAttribute('aria-pressed', String(b.dataset.v === sel.value)); };
    // Farbschema: hell, grau, dunkel oder wie das Betriebssystem
    const themePref = () => { try { const t = localStorage.getItem('pal-theme'); return t === 'light' || t === 'grey' || t === 'system' ? t : 'dark'; } catch (e) { return 'dark'; } };
    const mqLight = matchMedia('(prefers-color-scheme: light)');
    const applyTheme = () => {
      const t = themePref(), th = t === 'system' ? (mqLight.matches ? 'light' : '') : t === 'dark' ? '' : t;
      if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme;
    };
    try { mqLight.addEventListener('change', () => { if (themePref() === 'system') { applyTheme(); GFX.dirty = true; } }); } catch (e) { /* alter Browser */ }
    const syncSet = () => {
      const th = themePref();
      for (const b of $$('#setTheme [data-th]')) b.setAttribute('aria-pressed', String(b.dataset.th === th));
      const acc = document.documentElement.dataset.accent === 'orange' ? 'orange' : 'green';
      for (const b of $$('#setAccent [data-acc]')) b.setAttribute('aria-pressed', String(b.dataset.acc === acc));
      $('setRes').value = String(S.machine.res);
      $('setFont').value = String(S.ui.font || 16);
      press('#setDec', 'data-dec', S.ui.dec === '.' ? '.' : ',');
      $('setNStep').value = String(S.ui.nStep ?? 10);
      $('setKeys').value = S.ui.keysStart || 'last';
      $('setSpeed').value = String(S.ui.speed0 || 5);
      press('#setStopWarn', 'data-v', S.ui.stopWarn ? '1' : '0');
      $('setCabin').value = S.ui.cabinStart || 'last';
      $('setVol').value = String(S.snd.vol ?? 60);
      for (const b of $$('#setSnd [data-s]')) b.setAttribute('aria-pressed', String(SND.on && S.snd[b.dataset.s] === true));
      $('setMsg').textContent = '';
      syncSegs();
    };
    const openNow = v => { back.hidden = !v; if (v) { syncSet(); $('setClose').focus(); } else $('btnSet').focus(); };
    const open = v => zoomDlg(back, $('btnSet'), v, openNow);   // wächst aus dem Zahnrad, schrumpft beim Schließen zurück
    $('btnSet').addEventListener('click', () => open(true));
    $('setClose').addEventListener('click', () => open(false));
    back.addEventListener('click', e => { if (e.target === back) open(false); });
    back.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
    // Anzeige
    $('setTheme').addEventListener('click', e => {
      const b = e.target.closest('[data-th]'); if (!b) return;
      try { localStorage.setItem('pal-theme', b.dataset.th); } catch (er) { /* ohne Speicher */ }
      applyTheme(); syncSet(); GFX.dirty = true;
    });
    $('setAccent').addEventListener('click', e => {
      const b = e.target.closest('[data-acc]'); if (!b) return;
      try { localStorage.setItem('pal-accent', b.dataset.acc); } catch (er) { /* ohne Speicher */ }
      if (b.dataset.acc === 'orange') document.documentElement.dataset.accent = 'orange'; else delete document.documentElement.dataset.accent;
      syncSet(); GFX.dirty = true;
    });
    $('setFont').addEventListener('change', e => { S.ui.font = +e.target.value; saveState(); applyFont(); renderEditor(); });
    $('setDec').addEventListener('click', e => {
      const b = e.target.closest('[data-dec]'); if (!b) return;
      S.ui.dec = b.dataset.dec; globalThis.PAL_DEC = S.ui.dec; saveState(); syncSet(); interpret(); GFX.dirty = true;
    });
    // Programmeingabe
    $('setNStep').addEventListener('change', e => { S.ui.nStep = +e.target.value; saveState(); });
    $('setKeys').addEventListener('change', e => { S.ui.keysStart = e.target.value; saveState(); });
    // Simulation
    $('setSpeed').addEventListener('change', e => { S.ui.speed0 = +e.target.value; saveState(); $('speedSel').value = e.target.value; SIM.speed = +e.target.value; });
    $('setStopWarn').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; S.ui.stopWarn = b.dataset.v === '1'; saveState(); syncSet(); });
    $('setCabin').addEventListener('change', e => { S.ui.cabinStart = e.target.value; saveState(); });
    $('setRes').addEventListener('change', e => {
      const v = +e.target.value;
      S.machine.res = v; if (STOCKED.D && STOCKED.D.machine) STOCKED.D.machine.res = v;
      saveState(); interpret(true); GFX.dirty = true;
    });
    // Ton
    $('setVol').addEventListener('input', e => { S.snd.vol = +e.target.value; saveState(); saveTon(); SND.setVol(); });
    $('setSnd').addEventListener('click', e => {
      const b = e.target.closest('[data-s]'); if (!b) return;
      const k = b.dataset.s, now = SND.on && S.snd[k] === true;
      if (!SND.on && !now) for (const q of SND.KINDS) S.snd[q] = false;   // Ton war aus: nur die gewählte Art einschalten
      S.snd[k] = !now; saveState(); saveTon(); SND.sync(); syncSet();
    });
    // Daten: Sicherung und Zurücksetzen (alle Schlüssel dieser Anwendung im Browserspeicher)
    const ownKeys = () => { const k = []; try { for (let i = 0; i < localStorage.length; i++) { const n = localStorage.key(i); if (/^pal-/.test(n)) k.push(n); } } catch (e) { /* ohne Speicher */ } return k; };
    const msg = t => { $('setMsg').textContent = t; };
    $('setExport').addEventListener('click', () => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* ohne Speicher */ }
      const data = {}; for (const k of ownKeys()) data[k] = localStorage.getItem(k);
      const ver = (document.querySelector('.about dd') || {}).textContent || '';
      const blob = new Blob([JSON.stringify({ app: 'PAL-Frässimulator', version: ver, date: new Date().toISOString(), data }, null, 1)], { type: 'application/json' });
      const d = new Date(), p2 = x => String(x).padStart(2, '0');
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `PAL-Fraessimulator-Sicherung-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.json`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      msg('Sicherung wurde heruntergeladen.');
    });
    let pendingImp = null;
    const resetImp = () => { pendingImp = null; $('setImport').textContent = 'Importieren'; $('setImport').classList.remove('btn-warn'); };
    $('setImport').addEventListener('click', () => {
      if (!pendingImp) { $('setImportFile').value = ''; $('setImportFile').click(); return; }
      try {
        for (const k of ownKeys()) localStorage.removeItem(k);
        for (const [k, v] of Object.entries(pendingImp.data)) if (/^pal-/.test(k) && typeof v === 'string') localStorage.setItem(k, v);
      } catch (er) { msg('Die Sicherung konnte nicht gespeichert werden (Speicher voll?).'); resetImp(); return; }
      clearTimeout(saveTimer); window.__palNoSave = true; location.reload();
    });
    $('setImportFile').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      let j; try { j = JSON.parse(await f.text()); } catch (er) { msg('Die Datei ist keine gültige Sicherung.'); return; }
      if (!j || j.app !== 'PAL-Frässimulator' || !j.data || typeof j.data !== 'object') { msg('Die Datei ist keine Sicherung des PAL-Frässimulators.'); return; }
      pendingImp = j; $('setImport').textContent = 'Laden bestätigen'; $('setImport').classList.add('btn-warn');
      msg(`Sicherung vom ${j.date ? new Date(j.date).toLocaleString('de-DE') : '?'}${j.version ? ' (Version ' + j.version + ')' : ''}: Die aktuellen Daten werden ersetzt. Zum Laden „Laden bestätigen“ antippen.`);
      setTimeout(resetImp, 15000);
    });
    $('setReset').addEventListener('click', e => {
      const b = e.currentTarget;
      if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.textContent = 'Wirklich alles löschen?'; msg('Noch einmal antippen löscht Programme, Projekte, Werkzeuge, Einstellungen und Lernfortschritt.'); setTimeout(() => { b.dataset.arm = ''; b.textContent = 'Zurücksetzen'; }, 5000); return; }
      try { for (const k of ownKeys()) localStorage.removeItem(k); } catch (er) { /* ohne Speicher */ }
      clearTimeout(saveTimer); window.__palNoSave = true; location.reload();
    });
  }
  function closeDlg() { $('dlgBack').hidden = true; }
  $('dlgStay').addEventListener('click', () => { pendingGo = null; closeDlg(); });
  $('dlgDrop').addEventListener('click', () => { closeDlg(); (screen === 'tools' ? TOOLED : STOCKED).cancel(); const p = pendingGo; pendingGo = null; if (p) show(p[0], p[1]); });
  $('dlgApply').addEventListener('click', () => {
    closeDlg();
    const ok = (screen === 'tools' ? TOOLED : STOCKED).apply();
    const p = pendingGo; pendingGo = null;
    if (ok !== false && p) show(p[0], p[1]);
  });
  $('dlgBack').addEventListener('keydown', e => { if (e.key === 'Escape') { pendingGo = null; closeDlg(); } });
  function updateSetupKeys() {
    const ed = screen === 'tools' ? TOOLED : screen === 'stock' ? STOCKED : null;
    $('skApply').disabled = $('skCancel').disabled = !(ed && ed.dirty);
    $('skApply').style.opacity = $('skCancel').style.opacity = ed && ed.dirty ? '' : '.45';
    $$('[data-go="tools"]')[0].classList.toggle('dirty', TOOLED.dirty);
    $$('[data-go="stock"]')[0].classList.toggle('dirty', STOCKED.dirty);
  }
  $('skApply').addEventListener('click', () => { (screen === 'tools' ? TOOLED : STOCKED).apply(); });
  $('skCancel').addEventListener('click', () => { (screen === 'tools' ? TOOLED : STOCKED).cancel(); });
  function armed(btn, txt, fn) {
    if (btn._armed) { clearTimeout(btn._t); btn._armed = false; btn.textContent = btn._orig; btn.classList.remove('armed'); fn(); return; }
    btn._orig = btn.textContent; btn._armed = true; btn.textContent = txt; btn.classList.add('armed');
    btn._t = setTimeout(() => { btn._armed = false; btn.textContent = btn._orig; btn.classList.remove('armed'); }, 3200);
  }

  /* Werkzeugtabelle: js/sim/werkzeuge.js */
  const M_werkzeuge = PALUI.werkzeuge(UI);
  const { TOOLED } = M_werkzeuge;
  /* Rohteil und Nullpunkte: js/sim/rohteil.js */
  const M_rohteil = PALUI.rohteil(UI);
  const { STOCKED, applyMat } = M_rohteil;
  /* Dateien und Programmbibliothek: js/sim/dateien.js */
  const M_dateien = PALUI.dateien(UI);
  const { applySetup, curName, renderFiles, saveProject, setCode } = M_dateien;
  /* ---------------- Positions- und Technologieanzeige ---------------- */
  const MODAL_CACHE = { k: '' };
  function updateDRO() {
    const cs = currentState(), m = SIM.T > 0 || SIM.playing ? cs.m : null;
    const p = cs.pos, w = m ? PAL.toWks(m.frame, p) : p;
    $('droX').textContent = fmt(w.x); $('droY').textContent = fmt(w.y); $('droZ').textContent = fmt(w.z);
    let rw = { x: 0, y: 0, z: 0 };
    if (m && SIM.T < m.t1 - 1e-9 && (SIM.T > 0 || SIM.playing) && !jogOn()) { const e = PAL.toWks(m.frame, m.pts[m.pts.length - 1]); rw = { x: e.x - w.x, y: e.y - w.y, z: e.z - w.z }; }
    $('rwX').textContent = fmt(rw.x); $('rwY').textContent = fmt(rw.y); $('rwZ').textContent = fmt(rw.z);
    const ang = m ? swivelAngles(cs) : [0, 0, 0], pm = swivelTip(p, ang), dg = v => fmt(v * 180 / Math.PI, 1).replace(/,0$/, '') + '°';
    const angTxt = [['A', ang[0]], ['B', ang[1]], ['C', ang[2]]].filter(q => Math.abs(q[1]) > 1e-6).map(q => `  ${q[0]} ${dg(q[1])}`).join('');
    $('droM').textContent = `X ${fmt(pm.x - MO.x)}  Y ${fmt(pm.y - MO.y)}  Z ${fmt(pm.z - MO.z)}${angTxt}`;
    const zpTxt = m ? (m.zp === 'G53' ? 'Maschine G53' : 'Werkstück ' + m.zp) + (m.frame && m.frame.moved ? ' + G59' + (m.frame.phi ? ` ∠${fmt(m.frame.phi, 1)}°` : '') : '') + (m.frame && (m.frame.mx < 0 || m.frame.my < 0) ? ' · G66' : '') : 'Maschine G53';
    $('droZp').textContent = zpTxt;
    const tool = cs.tool >= 0 ? S.tools[cs.tool] : null;
    if (m) {
      const rapid = m.kind === 'G0' || m.kind === 'WZW';
      const kind = m.kind === 'WZW' ? 'G0' : (m.gmot !== null && m.gmot !== undefined && m.gmot >= 10 ? 'G' + m.gmot : m.kind);
      const n = m.n, vf = rapid ? S.machine.rapid : m.vf;
      $('techT').innerHTML = tool ? `<b class="mono" style="color:${toolColor(tool)}">T${tool.nr}</b> ${esc(tool.name)} · Ø${fmt(tool.D, 1).replace(',0', '')}${tool.z ? ' · z = ' + tool.z : ''}` : 'kein Werkzeug eingewechselt';
      $('techS').textContent = `${fmt(n, 0)} 1/min`;
      $('barS').style.width = Math.min(100, n / S.machine.maxRpm * 100) + '%';
      $('techSd').textContent = m.spindle === 'M5' ? 'M5 steht' : m.spindle === 'M3' ? 'M3 ↻' : 'M4 ↺';
      $('techF').textContent = rapid ? 'Eilgang' : `${fmt(vf, 0)} mm/min`;
      $('barF').style.width = Math.min(100, vf / S.machine.rapid * 100) + '%';
      $('barF').style.background = rapid ? '#e6474d' : '';
      $('techFd').textContent = rapid ? fmt(S.machine.rapid, 0) : m.feedMode === 95 ? `F${fmt(m.F, 3)} mm/U` : 'G94';
      if (tool && n > 0) {
        const vc = Math.PI * tool.D * n / 1000, fz = !rapid && vf > 0 && tool.z > 0 ? vf / (n * tool.z) : NaN;
        $('techVc').textContent = `vc ${fmt(vc, 0)} m/min${Number.isFinite(fz) ? ` · fz ${fmt(fz, 3)} mm` : ''}`;
      } else $('techVc').textContent = 'vc – · fz –';
      const mk = [kind, 'G' + m.plane, m.abs ? 'G90' : 'G91', m.zp, 'G' + m.feedMode, 'G' + m.comp, m.spindle, m.coolant ? 'M8' : 'M9'].join('|');
      if (mk !== MODAL_CACHE.k) {
        MODAL_CACHE.k = mk;
        const parts = mk.split('|');
        $('modal').innerHTML = parts.map((x, i) => `<span class="${i === 0 ? 'on' : x.startsWith('M') ? 'm' : ''}">${x}</span>`).join('');
      }
      $('techN').textContent = `${m.N !== null && m.N !== undefined ? 'N' + m.N + ' · ' : ''}Zeile ${m.line + 1}${m.label ? ' · ' + m.label : ''}`;
      // Programmende erreicht: letzten ausgeführten Satz (z. B. M30) anzeigen, auch wenn er keine Bewegung hat
      const atEnd = SIM.res.total > 0 && SIM.T >= SIM.res.total - 1e-9 && SIM.res.lastLine !== null;
      const ln = atEnd ? SIM.res.lastLine : m.line;
      setSimLine(SIM.T > 0 || SIM.playing ? ln : -1);
      if (atEnd) $('techN').textContent = `${lineLabel(ln)} · Zeile ${ln + 1} · Programmende`;
    } else {
      $('techT').textContent = 'kein Werkzeug eingewechselt'; $('techS').textContent = '0 1/min'; $('techSd').textContent = 'M5';
      $('techF').textContent = '–'; $('techFd').textContent = ''; $('barS').style.width = '0'; $('barF').style.width = '0';
      $('techVc').textContent = 'vc – · fz –'; $('techN').textContent = '–';
      $('modal').innerHTML = ['G0', 'G17', 'G90', 'G53', 'G94', 'G40', 'M5', 'M9'].map((x, i) => `<span class="${i === 0 ? 'on' : x.startsWith('M') ? 'm' : ''}">${x}</span>`).join('');
      MODAL_CACHE.k = '';
      setSimLine(-1);
    }
    $('vol').textContent = `${fmt(stock.removed / 1000, 2)} cm³ zerspant`;
    $('timeTxt').textContent = `${fmtTime(SIM.T)} / ${fmtTime(SIM.res.total)}`;
    if (document.activeElement !== tl) tl.value = SIM.res.total > 0 ? Math.round(SIM.T / SIM.res.total * 1000) : 0;
    const pb = $('btnPlay');
    pb.classList.toggle('go', !SIM.playing); pb.classList.toggle('stop', SIM.playing);
    pb.querySelector('svg').innerHTML = SIM.playing ? '<path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/>' : '<path d="M4 2.5v11l9-5.5z" fill="currentColor"/>';
    $('btnPlayTxt').textContent = SIM.playing ? 'Halt' : SIM.single ? 'Zyklus-Start (1 Satz)' : 'Zyklus-Start';
    if (pb.title !== $('btnPlayTxt').textContent) pb.title = $('btnPlayTxt').textContent;
    return cs;
  }


  /* ---------------- Ansichtsmenü ---------------- */
  {
    const btn = $('btnView'), menu = $('vmenu');
    const set = open => {
      // Abschnitte ohne sichtbare Schalter (z. B. in 2D) ausblenden
      if (open) for (const sec of menu.querySelectorAll('.vsec')) sec.hidden = ![...sec.querySelectorAll('button')].some(b => !b.hidden);
      menu.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    };
    btn.addEventListener('click', () => set(menu.hidden));
    document.addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#viewMenu')) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { set(false); btn.focus(); } });
    menu.addEventListener('click', e => { if (e.target.closest('[data-view],[data-close]')) set(false); });
    $('btnFit').addEventListener('click', () => { if (M_ansicht3d.VIEW2D) (GFX.fit2D || GFX.fit)(); else GFX.fit(true); });
  }
  /* ================= 3D-Darstellung mit WebGPU ================= */
  let canvas = $('gl');
  const G3 = { buildStock() {}, fit() {}, draw() {} };   // wird nach dem (asynchronen) Start von WebGPU gefüllt
  function syncPath() { $('btnPath').setAttribute('aria-pressed', String(GFX.showPath)); $('pathLegend').hidden = !(GFX.showPath || (GFX.showContour && SIM.res && SIM.res.contours && SIM.res.contours.length)); }
  const GFX = { dirty: true, toolMeshes: {}, showPath: S.showPath === true, showContour: S.showContour === true, buildStock() {}, buildFixture() {}, buildPath() {}, fit() {} };
  /* Programmierte Kontur bei G41/G42: zeigt, dass der Fräser daneben fährt */
  $('btnPath').addEventListener('click', () => { GFX.showPath = !GFX.showPath; S.showPath = GFX.showPath; saveState(); syncPath(); GFX.dirty = true; });
  $('btnContour').setAttribute('aria-pressed', String(GFX.showContour));
  $('btnContour').addEventListener('click', e => { GFX.showContour = !GFX.showContour; S.showContour = GFX.showContour; saveState(); e.currentTarget.setAttribute('aria-pressed', String(GFX.showContour)); syncPath(); GFX.dirty = true; });
  GFX.sideViews = S.sideViews === true;
  $('btnSides').setAttribute('aria-pressed', String(GFX.sideViews));
  $('btnSides').addEventListener('click', e => { GFX.sideViews = !GFX.sideViews; S.sideViews = GFX.sideViews; saveState(); e.currentTarget.setAttribute('aria-pressed', String(GFX.sideViews)); (GFX.fit2D || GFX.fit)(); });
  const cam = window.PAL_CAM = { yaw: -2.2, pitch: 0.62, dist: 260, target: [100, 70, 10], ortho: false, fov: 38 * Math.PI / 180 };

  /* 2D-Simulation: Draufsicht und Ansicht von vorn: js/sim/ansicht2d.js */
  const M_ansicht2d = PALUI.ansicht2d(UI);
  /* 3D-Darstellung (WebGPU) und Umschalten 3D/2D: js/sim/ansicht3d.js */
  const M_ansicht3d = PALUI.ansicht3d(UI);
  const { setDim } = M_ansicht3d;
  /* Geräusche (Web Audio, synthetisch): js/sim/ton.js */
  const M_ton = PALUI.ton(UI);
  const { SND } = M_ton;
  /* ---------------- Hauptschleife ---------------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (SIM.playing && SIM.res) {
      let Tn = SIM.T + dt * SIM.speed, reason = null;
      if (SIM.stopAt !== null && Tn >= SIM.stopAt) { Tn = SIM.stopAt; reason = 'step'; }
      for (const s of SIM.res.stops) if (s.t > SIM.T + 1e-9 && s.t <= Tn) { Tn = s.t; reason = 'm0'; break; }
      if (Tn >= SIM.res.total) { Tn = SIM.res.total; reason = 'end'; }
      advance(Tn); SIM.T = Tn; GFX.dirty = true;
      if (SIM.warnHalt) { SIM.warnHalt = false; setStatus('Halt: Warnung'); renderMessages(); renderEditor(); renderPlist(); reason = null; }
      else if (reason) {
        SIM.playing = false; SIM.stopAt = null;
        setStatus(reason === 'end' ? (SIM.res.aborted ? 'Halt: Fehler' : 'Fertig') : reason === 'm0' ? 'Halt M0' : 'Satzende');
        renderMessages(); renderEditor(); renderPlist();
      }
    } else if (SIM.warnHalt) { SIM.warnHalt = false; setStatus('Halt: Warnung'); renderMessages(); renderEditor(); renderPlist(); }   // Warnung aus dem Hintergrund-Thread
    if (msgDirty) { renderMessages(); renderEditor(); renderPlist(); }
    if (SIM.flash > 0) {
      SIM.flash = Math.max(0, SIM.flash - dt * 1.5);
      $('viewport').style.setProperty('--flash', SIM.flash.toFixed(3));
      GFX.dirty = true;
    }
    if (GFX.dirty || SIM.playing || (GFX.fx && GFX.fx.active)) {
      const cs = updateDRO();
      if (GFX.fx) GFX.fx.step(dt, cs);
      SND.update(dt, cs);
      if (GFX.draw) GFX.draw(cs);
      GFX.dirty = false;
    } else SND.update(dt, null);
    requestAnimationFrame(frame);
  }

  for (const el of document.querySelectorAll('.plist, .msglist, .helpdock, .exlist, .helpwrap')) touchScroll(el, tapClick);
  /* ---------------- Programme aus Befehlsübersicht und Tutorial ---------------- */
  function endLesson() {
    const snap = LESSON.snap; LESSON = null;
    setDim('3d');
    applySetup(snap.setup);
    setCode(snap.code, snap.cur.id, snap.cur.name);
  }
  if (typeof PAL_VOX !== 'undefined') {
    PAL_VOX.onDirty = () => { GFX.dirty = true; };
    // Threads ausgefallen: 3D-Modell im Hauptthread neu aufbauen
    PAL_VOX.onFail = () => { SIM.vox = null; SIM.voxKey = null; if (GFX.voxReset) GFX.voxReset(); const T = SIM.T; interpret(true); seek(T); GFX.dirty = true; };
  }
  window.GFX_CAP = () => (GFX.capture ? GFX.capture() : Promise.resolve(null));
  window.PAL_GFX = GFX;
  window.SIMAPP = {
    open(code, name, back) {
      if (!LESSON) LESSON = { snap: { code: ta.value, cur: clone(S.cur), setup: clone({ v: 7, tools: S.tools, stock: S.stock, zero: S.zero, machine: S.machine }) } };
      LESSON.back = back;
      applySetup(clone(EXAMPLES.find(x => x.id === 'vorlage').setup));
      setCode(code, null, name);
      setDim(back === 'befehle' ? '2d' : '3d');
      show('sim', () => { GFX.fit(true); SND.start(); play(); });
    },
    show,
    get projectName() { return LESSON ? LESSON.snap.cur.name : curName(); }
  };
  $('skBack').addEventListener('click', () => { const b = LESSON && LESSON.back; show(b || 'start'); });
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); const t = { start: 'start', befehle: 'befehle', uebungen: 'uebungen', tutorial: 'tutorial', hilfe: 'hilfe', fraesen: 'prog' }[h]; if (t && AREA[screen] !== h && !(h === 'fraesen' && !AREA[screen])) show(t); });
  /* ---------------- Start ---------------- */
  setMO(); applyMat(); applyUiToggles(); syncPath();
  interpret(true);
  GFX.fit(true);
  { const h = location.hash.slice(1); show({ befehle: 'befehle', uebungen: 'uebungen', tutorial: 'tutorial', hilfe: 'hilfe', fraesen: 'prog' }[h] || 'start'); }
  setCurLine(0);
  requestAnimationFrame(frame);
})();

