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
  const setMO = () => { MO.z = -(12 + (S && S.machine && S.machine.vise ? VISE_H : 0)); };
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
  const ST = () => ({ ...S.stock, x0: S.stock.x0 + MO.x, y0: S.stock.y0 + MO.y });
  const num = v => (Math.round(v * 1000) / 1000).toString().replace('.', globalThis.PAL_DEC || ',');
  const MATS = { alu: ['Aluminium', '#b8c0c9'], steel: ['Stahl', '#8f98a3'], pom: ['Kunststoff', '#e4dfd2'] };

  /* ---------------- Zustand ---------------- */
  const STORE_KEY = 'pal-fraessim-v1';
  let LESSON = null;   // Programm aus Befehlsübersicht/Tutorial: { back, snap } – eigenes Projekt wird danach wiederhergestellt
  let S = loadState();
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
    if (!s || !s.tools) return { ...d, ...clone(EXAMPLES.find(x => x.id === 'vorlage').setup), code: '', cur: { id: null, name: '' }, v: 7, ui: { help: true, keys: true, keysTools: true, font: 16, dec: ',', nStep: 10, keysStart: 'last', speed0: 10, stopWarn: false, cabinStart: 'last' }, snd: { vol: 60, spin: false, cut: false, rap: false, cool: false, v: 2 } };
    if (!(s.v >= 2)) { for (const t of d.tools) if (!s.tools.some(x => x.nr === t.nr)) s.tools.push(t); s.v = 2; }
    const v0 = s.v || 0;
    if (!(v0 >= 4)) migrateMks(s); else if (v0 === 6) unshiftVise(s);
    if (!(v0 >= 5)) { if (s.machine && (!s.machine.res || s.machine.res === 360)) s.machine.res = 560; }   // Standard jetzt „fein“
    s.v = 7;
    return { v: 7,
      stock: { ...d.stock, ...s.stock }, zero: { ...d.zero, ...s.zero },
      machine: { ...d.machine, ...s.machine, tcp: { ...d.machine.tcp, ...(s.machine || {}).tcp } },
      tools: s.tools, code: typeof s.code === 'string' ? s.code : EXAMPLES[0].code, cur: s.cur || { id: null, name: '' },
      showMachine: s.showMachine, showTable: s.showTable, showWks: s.showWks, showChips: s.showChips, showCoolant: s.showCoolant, showColors: s.showColors, showPath: s.showPath, showContour: s.showContour, sound: s.snd && s.snd.v >= 2 ? s.sound === true : false, ui: { help: true, keys: true, keysTools: true, font: 16, dec: ',', nStep: 10, keysStart: 'last', speed0: 10, stopWarn: false, cabinStart: 'last', ...(s.ui || {}) }, snd: s.snd && s.snd.v >= 2 ? { vol: 60, spin: false, cut: false, rap: false, cool: false, ...s.snd } : { vol: (s.snd && s.snd.vol) ?? 60, spin: false, cut: false, rap: false, cool: false, v: 2 }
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

  const SIM = { res: null, T: 0, playing: false, stopAt: null, speed: 10, single: false, cur: { mi: 0, u: 0 }, dyn: [], dynKeys: new Set(), profs: [], status: 'Bereit', flash: 0 };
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

  /* ---------------- Editor ---------------- */
  const ta = $('code'), inp = $('inp'), hlInner = $('hlInner'), gutInner = $('gutterInner'), editorEl = $('editor');
  ta.value = S.code;
  let curLine = 0, lastEdit = inp;
  const lines = () => ta.value.split('\n');
  function lineFlags() {
    const err = new Set(), crash = new Set();
    if (SIM.res) for (const m of SIM.res.msgs) if (m.lvl === 'err' && m.line !== null) err.add(m.line);
    for (const m of SIM.dyn) crash.add(m.line);
    return { err, crash };
  }
  function renderEditor() {
    const L = lines(), { err, crash } = lineFlags();
    let h = '', g = '';
    L.forEach((l, i) => {
      const cls = (i === curLine ? ' edit' : '') + (err.has(i) ? ' err' : crash.has(i) ? ' crash' : '');
      h += `<div class="hl-l${cls}">${hlLine(l) || ' '}</div>`;
      g += `<div class="g-l${cls}">${i + 1}</div>`;
    });
    hlInner.innerHTML = h; gutInner.innerHTML = g;
    $('progPos').textContent = `Zeile ${curLine + 1} / ${L.length}`;
    syncScroll();
  }
  function syncScroll() {
    // Editor scrollt als Ganzes (Gutter, Farben und Textfeld gemeinsam) – flüssig auch auf dem iPad
    placeHelp();
  }
  function markEdit(prev) {
    const hl = hlInner.children, gl = gutInner.children;
    if (prev !== undefined && hl[prev]) { hl[prev].classList.remove('edit'); gl[prev].classList.remove('edit'); }
    if (hl[curLine]) { hl[curLine].classList.add('edit'); gl[curLine].classList.add('edit'); }
    $('progPos').textContent = `Zeile ${curLine + 1} / ${hl.length}`;
  }
  function ensureVisible(l) {
    const top = l * LH;
    const E = editorEl;
    if (top < E.scrollTop + LH * 0.5 || top > E.scrollTop + E.clientHeight - 2 * LH) E.scrollTop = Math.max(0, top - E.clientHeight / 3);
  }
  function setCurLine(l, fromEditor) {
    const L = lines();
    l = Math.max(0, Math.min(L.length - 1, l));
    const prev = curLine; curLine = l;
    if (prev !== l) { markEdit(prev); keyHelp = null; }
    if (!fromEditor || document.activeElement !== inp) inp.value = L[l] || '';
    updateHelp();
  }
  function cursorFromEditor() {
    const l = ta.value.slice(0, ta.selectionStart).split('\n').length - 1;
    setCurLine(l, true);
  }
  function gotoLine(l) {
    if (l === null || l === undefined) return;
    show('prog', () => {
      const L = lines();
      let pos = 0; for (let i = 0; i < l; i++) pos += L[i].length + 1;
      ta.focus(); ta.setSelectionRange(pos, pos + (L[l] || '').length);
      setCurLine(l); ensureVisible(l);
    });
  }
  let editTimer = null;
  function codeChanged() {
    S.code = ta.value; saveState();
    renderEditor();
    clearTimeout(editTimer); editTimer = setTimeout(() => interpret(), 350);
  }
  ta.addEventListener('input', () => { keyHelp = null; codeChanged(); cursorFromEditor(); });
  ta.addEventListener('scroll', () => { ta.scrollTop = 0; ta.scrollLeft = 0; });   // Textfeld selbst scrollt nie
  for (const ev of ['click', 'keyup', 'select']) ta.addEventListener(ev, cursorFromEditor);
  ta.addEventListener('focus', () => { lastEdit = ta; });
  inp.addEventListener('focus', () => { lastEdit = inp; });

  function setLineText(i, text) {
    const L = lines(); L[i] = text;
    const st = editorEl.scrollTop, sl = editorEl.scrollLeft;
    ta.value = L.join('\n');
    let pos = 0; for (let k = 0; k < i; k++) pos += L[k].length + 1;
    ta.setSelectionRange(pos, pos);
    editorEl.scrollTop = st; editorEl.scrollLeft = sl;
    codeChanged();
  }
  inp.addEventListener('input', () => {
    keyHelp = null;
    const s = inp.selectionStart, e = inp.selectionEnd;
    const up = inp.value.toUpperCase();
    if (up !== inp.value) { inp.value = up; inp.setSelectionRange(s, e); }
    setLineText(curLine, inp.value);
    updateHelp();
  });
  function commitLine() {
    const L = lines(), cur = L[curLine] || '';
    const m = /^\s*N(\d+)/i.exec(cur);
    let next = '';
    if (m) {
      const n = +m[1];
      const after = L.slice(curLine + 1).map(s => /^\s*N(\d+)/i.exec(s)).find(Boolean);
      const stp = +S.ui.nStep || 0;
      let nn = stp ? n + stp : null;
      if (nn && after && +after[1] <= nn) nn = +after[1] - n > 1 ? n + Math.floor((+after[1] - n) / 2) : null;
      next = nn ? `N${nn} ` : '';
    }
    L.splice(curLine + 1, 0, next);
    const st = editorEl.scrollTop;
    ta.value = L.join('\n'); editorEl.scrollTop = st;
    codeChanged();
    setCurLine(curLine + 1);
    inp.value = next; inp.focus(); inp.setSelectionRange(next.length, next.length);
    ensureVisible(curLine);
  }
  // aktuellen Satz (Zeile) löschen
  function deleteLine() {
    const L = lines();
    L.splice(curLine, 1);
    if (!L.length) L.push('');
    const st = editorEl.scrollTop;
    ta.value = L.join('\n'); editorEl.scrollTop = st;
    codeChanged();
    const l = Math.min(curLine, L.length - 1);
    curLine = -1; setCurLine(l);
    inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length);
    ensureVisible(l);
  }
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); commitLine(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault(); setCurLine(curLine + (e.key === 'ArrowUp' ? -1 : 1)); ensureVisible(curLine);
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  });

  /* ---------------- Touch-Scrollen: folgt dem Finger sofort, mit Schwung ---------------- */
  function touchScroll(E, onTap) {
    let st = null, moved = false, hist = [], raf = 0;
    E.addEventListener('touchstart', e => { if (e.touches.length === 1) e.preventDefault(); }, { passive: false });
    E.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch' || st) return;
      cancelAnimationFrame(raf);
      st = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: E.scrollLeft, sy: E.scrollTop };
      moved = false; hist = [{ t: performance.now(), x: e.clientX, y: e.clientY }];
    });
    E.addEventListener('pointermove', e => {
      if (!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!moved && Math.hypot(dx, dy) > 5) moved = true;
      if (moved) { E.scrollLeft = st.sx - dx; E.scrollTop = st.sy - dy; }
      hist.push({ t: performance.now(), x: e.clientX, y: e.clientY }); if (hist.length > 8) hist.shift();
    });
    const end = e => {
      if (!st || e.pointerId !== st.id) return;
      if (!moved) { if (e.type === 'pointerup') onTap(e); }
      else {
        const now = performance.now(), h = hist.filter(p => now - p.t < 100);
        if (h.length > 1) {
          const a0 = h[0], b0 = h[h.length - 1], dt = Math.max(8, b0.t - a0.t);
          let vx = (b0.x - a0.x) / dt, vy = (b0.y - a0.y) / dt, last = now;
          const step = t => {
            const d = t - last; last = t;
            E.scrollLeft -= vx * d; E.scrollTop -= vy * d;
            const f = Math.pow(0.996, d); vx *= f; vy *= f;
            if (Math.hypot(vx, vy) > 0.03) raf = requestAnimationFrame(step);
          };
          raf = requestAnimationFrame(step);
        }
      }
      st = null;
    };
    E.addEventListener('pointerup', end); E.addEventListener('pointercancel', end);
  }
  const CHW = (() => { const s = document.createElement('span'); s.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:16px var(--f-mono)'; s.textContent = 'X'.repeat(40); document.body.appendChild(s); const w = s.getBoundingClientRect().width / 40; s.remove(); return w || 9.6; });
  let chw = 0;
  touchScroll(editorEl, e => {
    // Tippen: Cursor an die angetippte Stelle setzen
    if (!chw) chw = CHW();
    const r = ta.getBoundingClientRect(), L = lines();
    const l = Math.max(0, Math.min(L.length - 1, Math.floor((e.clientY - r.top - 6) / LH)));
    const c = Math.max(0, Math.min(L[l].length, Math.round((e.clientX - r.left - 14) / chw)));
    let pos = 0; for (let i = 0; i < l; i++) pos += L[i].length + 1;
    pos += c;
    ta.focus({ preventScroll: true }); ta.setSelectionRange(pos, pos); lastEdit = ta;
    cursorFromEditor();
  });
  const tapClick = e => {
    const t = document.elementFromPoint(e.clientX, e.clientY); if (!t) return;
    if (/INPUT|TEXTAREA|SELECT/.test(t.tagName)) t.focus(); else t.click();
  };

  /* ---------------- Tastenfeld ---------------- */
  const ALLG = [0, 1, 2, 3, 4, 9, 10, 11, 12, 13, 14, 17, 18, 19, 22, 23, 40, 41, 42, 45, 46, 47, 50, 53, 54, 55, 56, 57, 58, 59, 66, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 90, 91, 92, 94, 95, 96, 97].map(g => 'G' + g);
  const ALLM = [0, 1, 3, 4, 5, 6, 8, 9, 13, 14, 15, 17, 30].map(m => 'M' + m);
  const KEYS = {
    g: ['G', 'G0', 'G1', 'G2', 'G3', 'G17', 'G40', 'G41', 'G42', 'G46', 'G47', 'G54', 'G90', 'G91', 'G72', 'G81', 'G79'],
    m: ['M3', 'M5', 'M6', 'M8', 'M9', 'M30'],
    a: ['X', 'Y', 'Z', 'I', 'J', 'K', 'XA', 'YA', 'ZA', 'IA', 'JA', 'R', 'RN', 'RP', 'AP', 'AI', 'AS', 'D', 'F', 'S', 'T', 'N', 'V'],
    n: ['7', '8', '9', '⌫', '4', '5', '6', '−', '1', '2', '3', '.', '0', '␣']
  };
  const PER = 23;
  const chunk = arr => { const out = []; for (let i = 0; i < arr.length; i += PER) out.push(arr.slice(i, i + PER)); return out; };
  const NOT_SIM = ['AM', 'BM', 'BR', 'CR'];
  const A_ORDER = ['H', 'XI', 'YI', 'ZI', 'KA', 'L', 'O', 'U', 'E', 'W', 'Q', 'DL', 'RR', 'WV', 'AO', 'AR', 'WA', 'WI', 'TC', 'TR', 'TL', 'LP', 'BP', 'AK', 'AL', 'EP', 'RZ', 'AN', 'RI', 'DI', 'OI', 'DA', 'DR', 'DM', 'VB', 'LZ', 'BZ', 'HA', 'HI', 'QM', 'BA', 'CB', 'CM', 'RM', 'DN', 'BG'];
  const restA = A_ORDER.concat([...PAL.ADDR].filter(x => !['G', 'M'].includes(x) && !KEYS.a.includes(x) && !A_ORDER.includes(x) && !NOT_SIM.includes(x)));
  const PAGES = {
    gm: [[...KEYS.g, ...KEYS.m], ...chunk([...ALLG.filter(g => !KEYS.g.includes(g)), ...ALLM.filter(m => !KEYS.m.includes(m))])],
    ad: [KEYS.a, ...chunk([...restA, '(', ')', ';', '%'])]
  };
  const keyBtn = (k, cls) => `<button class="key ${cls}" type="button" data-key="${esc(k)}" aria-label="${k === '⌫' ? 'Zeichen löschen' : k === '␣' ? 'Leerzeichen' : k === '−' ? 'Minus' : esc(k)}">${esc(k)}</button>`;
  const keyPage = { gm: 0, ad: 0 };
  const keyCls = k => /^G/.test(k) ? 'kg' : /^M/.test(k) ? 'km' : /^[();%]$/.test(k) ? 'kn' : '';
  function blockHtml(id) {
    const pages = PAGES[id], p = keyPage[id], keys = pages[p];
    const pad = '<span aria-hidden="true"></span>'.repeat(PER - keys.length);
    const lbl = id === 'gm' ? 'G- und M-Funktionen' : 'Adressen und Zeichen';
    return keys.map(k => keyBtn(k, keyCls(k))).join('') + pad +
      `<button class="key kpage" type="button" data-key="page:${id}" aria-label="${lbl}: Seite ${p + 1} von ${pages.length}, weiter zur nächsten Seite">${p + 1}/${pages.length} ▶</button>`;
  }
  function renderKeys() {
    $('keys').innerHTML =
      `<div class="kblock g6">${blockHtml('gm')}</div>` +
      `<div class="kblock g6">${blockHtml('ad')}</div>` +
      `<div class="kblock n4">${KEYS.n.map(k => keyBtn(k, 'kn')).join('')}<span class="kgo-row wide"><button class="key kgo" type="button" data-key="enter">Satz übernehmen</button><button class="key kdel" type="button" data-key="delline" aria-label="Satz löschen" title="Satz (Zeile) löschen"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg></button></span></div>`;
  }
  renderKeys();
  $('keys').addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.target.closest('.key')) e.preventDefault(); });   // nur Maus: Fokus halten; Touch darf scrollen
  $('keys').addEventListener('click', e => {
    const b = e.target.closest('[data-key]'); if (!b) return;
    if (b._long) { b._long = false; return; }
    const k = b.dataset.key;
    if (!k.startsWith('page:')) keyHelp = null;
    if (k === 'enter') { commitLine(); return; }
    if (k === 'delline') { deleteLine(); return; }
    if (k.startsWith('page:')) { const id = k.slice(5); keyPage[id] = (keyPage[id] + 1) % PAGES[id].length; renderKeys(); return; }
    const el = lastEdit;
    el.focus();
    let a = el.selectionStart, z = el.selectionEnd;
    if (k === '⌫') {
      if (a === z && a > 0) a--;
      el.setRangeText('', a, z, 'end');
    } else {
      let s = k === '−' ? '-' : k === '␣' ? ' ' : k;
      if (s === '(' || s === ';') { const before = el.value.slice(0, a); if (before && !/\s$/.test(before)) s = ' ' + s; }
      if (/^[A-Z]/.test(s)) {
        const before = el.value.slice(0, a);
        if (before && !/\s$/.test(before)) s = ' ' + s;
        if (/^ ?[GM]\d/.test(s)) s += ' ';
      }
      el.setRangeText(s, a, z, 'end');
    }
    el.dispatchEvent(new Event('input'));
  });
  function applyUiToggles() {
    $('keys').hidden = !S.ui.keys;
    $('kpTools').hidden = S.ui.keysTools === false;
    const onT = typeof screen !== 'undefined' && screen === 'tools', kb = $('btnKeysTog');
    kb.hidden = !(typeof screen !== 'undefined' && (screen === 'prog' || screen === 'tools'));
    kb.setAttribute('aria-pressed', String(onT ? S.ui.keysTools !== false : !!S.ui.keys));
    for (const i of $$('#tdFields input[type="number"]')) i.inputMode = S.ui.keysTools === false ? 'decimal' : 'none';
    // Tablet: Bei eingeblendetem Tastenfeld keine Bildschirmtastatur ausfahren (Cursor bleibt sichtbar)
    inp.inputMode = ta.inputMode = S.ui.keys ? 'none' : 'text';
    updateHelp();
  }
  $('btnKeysTog').addEventListener('click', () => {
    if (screen === 'tools') S.ui.keysTools = S.ui.keysTools === false; else S.ui.keys = !S.ui.keys;
    saveState(); applyUiToggles();
  });

  /* ---------------- Befehlshilfe ---------------- */
  const ICON_WARN = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 3l9.5 17h-19z"/><path d="M12 10v4.5M12 17.5h.01"/></svg>';
  const ICON_OK = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#2f7d3b" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const ICON_INFO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1d4f86" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/></svg>';
  function lineMsgs(l) {
    const out = [];
    if (SIM.res) for (const m of SIM.res.msgs) if (m.line === l && (m.lvl === 'err' || m.lvl === 'warn')) out.push(m);
    for (const m of SIM.dyn) if (m.line === l) out.push(m);
    return out;
  }
  let helpKey = null;
  function updateHelp() {
    const box = $('cmdHelp'), st = $('inpState');
    const text = lines()[curLine] || '';
    const parsed = PAL.stripComment(text).code.trim();
    const tok = parsed && !parsed.startsWith('%') ? PAL.tokenize(parsed) : { words: [] };
    const words = tok.words || [];
    const msgs = lineMsgs(curLine);
    const problem = tok.error || (msgs.find(m => m.lvl === 'err' || m.lvl === 'crash') || msgs[0] || {}).text;
    if (!text.trim()) { st.textContent = 'neuer Satz'; st.dataset.s = ''; }
    else if (!parsed || parsed.startsWith('%')) { st.textContent = parsed.startsWith('%') ? 'Programmkopf' : 'Kommentar'; st.dataset.s = ''; }
    else if (problem) { st.textContent = tok.error || msgs.some(m => m.lvl === 'err') ? 'Fehler' : msgs.some(m => m.lvl === 'crash') ? 'Kollision' : 'Warnung'; st.dataset.s = 'err'; }
    else { st.textContent = 'Satz gültig'; st.dataset.s = 'ok'; }
    if (keyHelp) { renderKeyHelp(keyHelp); return; }
    helpKey = CMDHELP.pick(words);
    const H = helpKey && CMDHELP.H[helpKey];
    if (!H) {
      $('helpWhat').textContent = '';
      box.innerHTML = `<div class="ch-empty">${parsed && !parsed.startsWith('%') && problem ? `<div class="ch-f" style="margin:-16px -16px 12px">${ICON_WARN}<span>${esc(problem)}</span></div>` : ''}Hier erscheint die Hilfe zum Befehl im aktuellen Satz – mit Skizze, Adressen und den <b>mindestens nötigen</b> Angaben.<br><br>Tipp: Eine Taste im Tastenfeld <b>lange drücken</b> zeigt die Hilfe zu diesem Befehl oder dieser Adresse.</div>`;
      return;
    }
    $('helpWhat').textContent = helpKey;
    const have = new Set(words.map(w => w.a));
    const req = CMDHELP.REQ[helpKey] || {};
    const missing = [];
    const params = H.p.map(([a, d]) => {
      const adr = a.split(/[\s/]+/).filter(x => /^[A-Z]{1,2}$/.test(x));
      const on = adr.length && adr.some(x => have.has(x));
      const rq = req[a];
      if (rq && !rq.some(x => have.has(x))) missing.push(a);
      return `<span class="a${rq ? ' req' : ''}${on ? ' have' : ''}"${rq ? ' title="mindestens nötig"' : ''}>${esc(a)}</span><span>${esc(d)}</span>`;
    }).join('');
    const hasReq = Object.keys(req).length > 0;
    const prob = problem || (missing.length ? `Es fehlt noch mindestens: ${missing.join(', ')}.` : '');
    if (!problem && missing.length) { st.textContent = 'Unvollständig'; st.dataset.s = 'err'; }
    const sk = H.sk ? CMDHELP.SK[H.sk] : '';
    box.innerHTML = `<div class="ch-h">${ICON_INFO}<b>${esc(H.t)}</b><span>aktueller Satz</span></div>
      ${params || sk ? `<div class="ch-b">${sk}<div class="ch-p">${params || '<span></span><span>keine weiteren Adressen</span>'}</div></div>` : ''}
      ${H.n || hasReq ? `<div class="ch-note">${hasReq ? '<span class="a req chbox" title="mindestens nötig"></span> = mindestens nötig. ' : ''}${esc(H.n || '')}</div>` : ''}
      ${prob ? `<div class="ch-f">${ICON_WARN}<span>${esc(prob)}</span></div>` : `<div class="ch-f ok">${ICON_OK}<span>Satz gültig.</span></div>`}`;
    box.hidden = false;
    placeHelp();
  }
  /* Tastenhilfe: lange auf eine Taste drücken */
  let keyHelp = null;
  function usedIn(adr) {
    const out = [];
    for (const [k, v] of Object.entries(CMDHELP.H)) if (/^G\d/.test(k) && v.p.some(([a]) => a.split(/[\s/]+/).includes(adr))) out.push(k);
    return out;
  }
  function renderKeyHelp(k) {
    const box = $('cmdHelp');
    $('helpWhat').textContent = 'Taste ' + k;
    const H = CMDHELP.H[k];
    let body;
    if (H) {
      const req = CMDHELP.REQ[k] || {};
      const params = H.p.map(([a, d]) => `<span class="a${req[a] ? ' req' : ''}">${esc(a)}</span><span>${esc(d)}</span>`).join('');
      const sk = H.sk ? CMDHELP.SK[H.sk] : '';
      const hasReq = Object.keys(req).length > 0;
      body = `<div class="ch-h">${ICON_INFO}<b>${esc(H.t)}</b><span>Tastenhilfe</span><button type="button" aria-label="Tastenhilfe schließen" data-close>✕</button></div>
        ${params || sk ? `<div class="ch-b">${sk}<div class="ch-p">${params || '<span></span><span>keine weiteren Adressen</span>'}</div></div>` : ''}
        ${H.n || hasReq ? `<div class="ch-note">${hasReq ? '<span class="a req chbox" title="mindestens nötig"></span> = mindestens nötig. ' : ''}${esc(H.n || '')}</div>` : ''}`;
    } else {
      const used = /^[A-Z]{1,2}$/.test(k) && k !== 'G' && k !== 'M' ? usedIn(k) : [];
      body = `<div class="ch-h">${ICON_INFO}<b>${esc(k)}${/^[A-Z]/.test(k) ? ' · Adresse' : ' · Zeichen'}</b><span>Tastenhilfe</span><button type="button" aria-label="Tastenhilfe schließen" data-close>✕</button></div>
        <div class="ch-note" style="padding-top:10px;font-size:14px;color:var(--ink)">${esc(CMDHELP.ADDR[k] || '')}</div>
        ${used.length ? `<div class="ch-note">Kommt vor bei: <span class="mono">${used.join(' ')}</span></div>` : ''}`;
    }
    box.innerHTML = body + `<div class="ch-f ok" style="background:var(--blue-soft);border-top-color:var(--blue-line)">${ICON_INFO}<span>Kurz tippen fügt <b class="mono">${esc(k)}</b> ein, lange drücken zeigt diese Hilfe.</span></div>`;
    box.hidden = false;
  }
  function hasKeyHelp(k) { return !!(CMDHELP.H[k] || CMDHELP.ADDR[k]); }
  function clearKeyHelp() { if (keyHelp) { keyHelp = null; updateHelp(); } }
  {
    let lpTimer = null, lpBtn = null;
    const keysEl = $('keys');
    keysEl.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-key]'); if (!b || !hasKeyHelp(b.dataset.key)) return;
      clearTimeout(lpTimer); lpBtn = b; b._long = false;
      lpTimer = setTimeout(() => { b._long = true; keyHelp = b.dataset.key; updateHelp(); if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) { /* ohne */ } }, 450);
    });
    const stop = () => { clearTimeout(lpTimer); lpTimer = null; };
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) keysEl.addEventListener(ev, stop);
    keysEl.addEventListener('contextmenu', e => { if (e.target.closest('[data-key]')) e.preventDefault(); });
  }
  $('cmdHelp').addEventListener('click', e => {
    if (!e.target.closest('[data-close]')) return;
    if (keyHelp) { keyHelp = null; updateHelp(); }
  });
  function placeHelp() {
    /* Befehlshilfe ist fest im rechten Fenster – nichts zu positionieren */
  }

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
    if (rebuildStock || !stock || stock.L !== st.L || stock.B !== st.B || stock.H !== st.H || stock.x0 !== st.x0 || stock.y0 !== st.y0 || stock.N !== S.machine.res) {
      stock = new PAL.Stock(st.L, st.B, st.H, st.x0, st.y0, S.machine.res);
      stock.N = S.machine.res;
      GFX.buildStock();
      GFX.buildFixture();
    }
    SIM.step = Math.min(stock.cx, stock.cy) * 0.5;
    // 3D-Materialmodell (Volumen): genaue Radien, Fasen und Hinterschneidungen in der 3D-Ansicht.
    // Rastergröße aus der Einstellung „Auflösung“, begrenzt auf rund 25 Mio. Rasterpunkte. Das Höhenfeld läuft für die 2D-Ansichten mit.
    SIM.voxOn = true;
    {
      const res = S.machine.res || 560, key = [st.L, st.B, st.H, st.x0, st.y0, res].join(',');
      if (!SIM.vox || SIM.voxKey !== key) {
        SIM.vox = null; SIM.voxKey = null;
        try { SIM.vox = new PAL.VoxStock(st.L, st.B, st.H, st.x0, st.y0, Math.max(Math.max(st.L, st.B) / (res * 0.9), Math.cbrt(st.L * st.B * st.H / 2.5e7))); SIM.voxKey = key; }
        catch (e) { SIM.vox = null; }   // zu wenig Speicher: Höhenfeld wie bisher
      }
      SIM.voxOn = !!SIM.vox;
      SIM.vsdf = S.tools.map(t => PAL.toolSDF(t));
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
    const prof = SIM.profs[m.tool], R = tl.D / 2, lc = tl.lc, id = m.tool + 1;
    const p = m.pts, cl = m.cl, step = SIM.step;
    const ax = m.frame && m.frame.axis && m.frame.axis[2] < 1 - 1e-9 ? m.frame.axis : null;
    let k = 0, u = u0, flags = 0;
    while (true) {
      while (k < p.length - 2 && cl[k + 1] < u) k++;
      const sl = cl[k + 1] - cl[k], f = sl > 0 ? (u - cl[k]) / sl : 0;
      const a = p[k], b = p[k + 1];
      if (ax) flags |= stock.stampTilted(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f, ax, R, prof, lc, tl.L || lc + 30, id);
      else flags |= stock.stamp(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f, R, prof, lc, id);
      if (u >= u1) break;
      u = Math.min(u1, u + step);
    }
    if (SIM.voxOn && SIM.vox) {
      // 3D-Modell: Bahnstück [u0, u1] als Punktliste; die Meldungen kommen dann aus dem 3D-Modell (genauer als das Höhenfeld)
      const at = uu => { let kk = 0; while (kk < p.length - 2 && cl[kk + 1] < uu) kk++; const sl = cl[kk + 1] - cl[kk], ff = sl > 0 ? Math.min(1, (uu - cl[kk]) / sl) : 0, A = p[kk], B = p[kk + 1]; return { x: A.x + (B.x - A.x) * ff, y: A.y + (B.y - A.y) * ff, z: A.z + (B.z - A.z) * ff }; };
      const pl = [at(u0)];
      for (let kk = 1; kk < cl.length - 1; kk++) if (cl[kk] > u0 + 1e-9 && cl[kk] < u1 - 1e-9) pl.push(p[kk]);
      if (u1 > u0 + 1e-9) pl.push(at(u1));
      flags = SIM.vox.sweep(pl, ax, SIM.vsdf[m.tool], id, ['chamfer', 'center'].includes(tl.type));
    }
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
  function currentState() {
    const mi = moveAt(SIM.T);
    if (mi < 0) return { pos: toInt(S.machine.tcp), m: null, tool: -1 };
    const m = SIM.res.moves[mi];
    if (SIM.T < m.t0) return { pos: m.pts[0], m, tool: m.tool };
    return { pos: posAt(m, SIM.T), m, tool: m.tool };
  }

  /* ---------------- Meldungen ---------------- */
  const LVL = { err: 'Fehler', warn: 'Warnung', info: 'Hinweis', crash: 'Kollision', ok: 'OK' };
  function lineLabel(l) {
    if (l === null || l === undefined) return '';
    const m = /^\s*N(\d+)/i.exec(lines()[l] || '');
    return m ? 'N' + m[1] : 'Z' + (l + 1);
  }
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
    for (const ul of $$('.msglist')) {
      ul.innerHTML = '';
      for (const m of all) {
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
  plist.addEventListener('click', e => {
    const d = e.target.closest('.pl'); if (!d) return;
    const l = +d.dataset.l, m = SIM.res.moves.find(x => x.line === l);
    if (!m) return;
    SIM.playing = false; seek(m.t0 + 1e-6); setStatus('Pause');
    renderMessages(); renderPlist();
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
  $('speedSel').value = String(S.ui.speed0 || 10); if (!$('speedSel').value) $('speedSel').value = '10';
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
  const AREA_NAME = { befehle: 'Befehlsübersicht', uebungen: 'Befehlsübungen', tutorial: 'Tutorial' };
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
  for (const b of $$('[data-go]')) b.addEventListener('click', () => show(b.dataset.go));
  {
    const back = $('infoBack');
    const open = v => { back.hidden = !v; if (v) $('infoClose').focus(); else $('btnInfo').focus(); };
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
    tog.addEventListener('click', () => { S.ui.msgMin = !win.classList.contains('min'); saveState(); set(S.ui.msgMin); });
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
    // Farbschema: hell, dunkel oder wie das Betriebssystem
    const themePref = () => { try { const t = localStorage.getItem('pal-theme'); return t === 'light' || t === 'system' ? t : 'dark'; } catch (e) { return 'dark'; } };
    const mqLight = matchMedia('(prefers-color-scheme: light)');
    const applyTheme = () => {
      const t = themePref(), light = t === 'light' || (t === 'system' && mqLight.matches);
      if (light) document.documentElement.dataset.theme = 'light'; else delete document.documentElement.dataset.theme;
    };
    try { mqLight.addEventListener('change', () => { if (themePref() === 'system') { applyTheme(); GFX.dirty = true; } }); } catch (e) { /* alter Browser */ }
    const syncSet = () => {
      const th = themePref();
      for (const b of $$('#setTheme [data-th]')) b.setAttribute('aria-pressed', String(b.dataset.th === th));
      $('setRes').value = String(S.machine.res);
      $('setFont').value = String(S.ui.font || 16);
      press('#setDec', 'data-dec', S.ui.dec === '.' ? '.' : ',');
      $('setNStep').value = String(S.ui.nStep ?? 10);
      $('setKeys').value = S.ui.keysStart || 'last';
      $('setSpeed').value = String(S.ui.speed0 || 10);
      press('#setStopWarn', 'data-v', S.ui.stopWarn ? '1' : '0');
      $('setCabin').value = S.ui.cabinStart || 'last';
      $('setVol').value = String(S.snd.vol ?? 60);
      for (const b of $$('#setSnd [data-s]')) b.setAttribute('aria-pressed', String(SND.on && S.snd[b.dataset.s] === true));
      $('setMsg').textContent = '';
      syncSegs();
    };
    const open = v => { back.hidden = !v; if (v) { syncSet(); $('setClose').focus(); } else $('btnSet').focus(); };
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

  /* ---------------- Werkzeugtabelle ---------------- */
  const FIELD = {
    D: ['Ø D', 'mm'], rc: ['Eckenradius r', 'mm'], angle: ['Spitzenwinkel', '°'], tipD: ['Spitzen-Ø', 'mm'],
    lc: ['Schneidenlänge', 'mm'], L: ['Auskraglänge', 'mm'], z: ['Schneiden z', ''],
    P: ['Steigung P', 'mm'], dn: ['Hals-Ø', 'mm'], ln: ['Halslänge', 'mm']
  };
  const fieldLbl = (t, f) => t.type === 'dovetail' && f === 'angle' ? ['Flankenwinkel', '°'] : (t.type === 'tslot' || t.type === 'dovetail') && f === 'lc' ? ['Schneidenbreite', 'mm'] : FIELD[f];
  const TYPE_ICON = {
    flat: '<rect x="8" y="2" width="10" height="26" fill="currentColor"/>',
    face: '<rect x="3" y="14" width="20" height="8" fill="currentColor"/><rect x="9" y="2" width="8" height="12" fill="currentColor"/>',
    ball: '<path d="M8 2h10v21a5 5 0 0 1-10 0z" fill="currentColor"/>',
    torus: '<path d="M6 2h14v20a4 4 0 0 1-4 4h-6a4 4 0 0 1-4-4z" fill="currentColor"/>',
    drill: '<path d="M8 2h10v19l-5 7-5-7z" fill="currentColor"/>',
    center: '<path d="M7 2h12v14l-6 11-6-11z" fill="currentColor"/>',
    chamfer: '<path d="M10 2h6v13h5l-6 10h-4L5 15h5z" fill="currentColor"/>',
    tap: '<path d="M9 2h8v24H9z" fill="currentColor"/><path d="M8 10h10M8 14h10M8 18h10M8 22h10" stroke="#fff" stroke-width="1.2"/>',
    thread: '<path d="M10 2h6v12h-6z" fill="currentColor"/><path d="M7 14h12l2 2-2 2 2 2-2 2 2 2-2 2H7l-2-2 2-2-2-2 2-2-2-2z" fill="currentColor"/>',
    reamer: '<path d="M9 2h8v23l-1 2h-6l-1-2z" fill="currentColor"/><path d="M11 9v16M15 9v16" stroke="#fff" stroke-width="1"/>',
    tslot: '<path d="M10 2h6v16h-6z" fill="currentColor"/><path d="M11 18h4v3h-4z" fill="currentColor"/><path d="M3 21h20v6H3z" fill="currentColor"/>',
    dovetail: '<path d="M10 2h6v16h-6z" fill="currentColor"/><path d="M11 18h4v3h-4z" fill="currentColor"/><path d="M8 21h10l5 6H3z" fill="currentColor"/>'
  };
  const TYPE_SHORT = { flat: 'Schaft', face: 'Plan', ball: 'Radius', torus: 'Torus', drill: 'Bohrer', center: 'Anbohrer', chamfer: 'Fase', tap: 'Gewinde', thread: 'Gew.-Fräs.', reamer: 'Reibahle', tslot: 'T-Nut', dovetail: 'Schwalbe' };
  function rAngle(t) {
    if (t.type === 'ball') return 'R' + fmt(t.D / 2, 1).replace(',0', '');
    if (t.type === 'torus') return 'r' + fmt(t.rc, 1).replace(',0', '');
    if (t.type === 'drill' || t.type === 'center' || t.type === 'chamfer' || t.type === 'dovetail') return fmt(t.angle, 0) + '°';
    if (t.type === 'thread') return 'P' + fmt(PAL.threadPitch(t), 2).replace(/,?0+$/, '');
    return '–';
  }
  function toolSketch(t) {
    const P = PAL.toolOutline(t);
    const zH = P.find(p => p.part === 'holder').z, zTop = zH + 14;
    const rMax = Math.max(...P.filter(p => p.z <= zTop).map(p => p.r));
    const W = 240, H = 300, padT = 14, padB = 56;
    const s = Math.min((W / 2 - 46) / Math.max(rMax, 1), (H - padT - padB) / zTop);
    const cx = 92, X = r => cx + r * s, Y = z => H - padB - z * s;
    const pts = P.filter(p => p.z <= zTop + 1e-9).map(p => ({ ...p }));
    if (pts[pts.length - 1].z < zTop) pts.push({ r: pts[pts.length - 1].r, z: zTop, part: 'holder' });
    let d = '';
    pts.forEach((p, i) => { d += (i ? 'L' : 'M') + X(p.r).toFixed(1) + ' ' + Y(Math.min(p.z, zTop)).toFixed(1); });
    for (let i = pts.length - 1; i >= 0; i--) d += 'L' + X(-pts[i].r).toFixed(1) + ' ' + Y(Math.min(pts[i].z, zTop)).toFixed(1);
    const zc = P.find(p => p.part === 'shank').z;
    const rD = t.D / 2, lab = (x, y, s2, c, a = 'start') => `<text x="${x}" y="${y}" text-anchor="${a}" font-family="IBM Plex Mono" font-size="13" font-weight="600" fill="${c}">${s2}</text>`;
    const yDim = Y(0) + 22;
    const xr1 = X(rMax) + 16, xr2 = xr1 + 34;
    let ang = '';
    if (t.type === 'drill' || t.type === 'center' || t.type === 'chamfer') ang = lab(X(-rD) - 6, Y(0) - 2, fmt(t.angle, 0) + '°', '#1d4f86', 'end');
    if (t.type === 'torus') ang = lab(X(-rD) - 6, Y(0) - 2, 'r' + fmt(t.rc, 1), '#1d4f86', 'end');
    if (t.type === 'dovetail') ang = lab(X(-rD) - 6, Y(0) - 2, fmt(t.angle, 0) + '°', '#1d4f86', 'end');
    if (t.type === 'thread') ang = lab(X(-rD) - 6, Y(t.lc / 2), 'P' + fmt(PAL.threadPitch(t), 2).replace(/,?0+$/, ''), '#1d4f86', 'end');
    return `<svg role="img" aria-label="Skizze ${esc(t.name)}: Durchmesser ${fmt(t.D, 1)} mm, Schneidenlänge ${fmt(t.lc, 1)} mm, Auskraglänge ${fmt(t.L, 1)} mm" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <defs><clipPath id="tsClip"><rect x="0" y="${Y(zc)}" width="${W}" height="${H}"/></clipPath><clipPath id="tsHold"><rect x="0" y="0" width="${W}" height="${Y(zH)}"/></clipPath></defs>
      <path d="${d}Z" fill="#c7ccd3" stroke="#6f7a86"/>
      <path d="${d}Z" fill="#4d5560" clip-path="url(#tsHold)"/>
      <path d="${d}Z" fill="${toolColor(t)}" stroke="#5b4a3a" stroke-width=".8" clip-path="url(#tsClip)"/>
      <path d="M${cx} ${padT - 6}V${Y(0) + 8}" stroke="#1c232b" stroke-width=".8" stroke-dasharray="5 3"/>
      <path d="M${X(-rD)} ${yDim}H${X(rD)}M${X(-rD)} ${yDim - 6}v12M${X(rD)} ${yDim - 6}v12" stroke="#058b8c" stroke-width="2"/>
      ${lab(cx, yDim + 22, 'Ø ' + fmt(t.D, 1).replace(',0', ''), '#046b6c', 'middle')}
      <path d="M${xr1} ${Y(0)}V${Y(t.lc)}M${xr1 - 6} ${Y(0)}h12M${xr1 - 6} ${Y(t.lc)}h12" stroke="#1d4f86" stroke-width="1.5"/>
      ${lab(xr1 + 5, (Y(0) + Y(t.lc)) / 2 + 4, fmt(t.lc, 1).replace(',0', ''), '#1d4f86')}
      <path d="M${xr2} ${Y(0)}V${Y(zH)}M${xr2 - 6} ${Y(0)}h12M${xr2 - 6} ${Y(zH)}h12" stroke="#1d4f86" stroke-width="1.5"/>
      ${lab(xr2 + 5, (Y(0) + Y(zH)) / 2 + 4, fmt(t.L, 1).replace(',0', ''), '#1d4f86')}
      ${ang}
    </svg>`;
  }
  const TOOLED = {
    D: null, sel: 0, dirty: false, lastField: null,
    enter() { if (!this.dirty) this.D = clone(S.tools); this.sel = Math.min(this.sel, Math.max(0, this.D.length - 1)); this.render(); },
    render() { this.table(); this.detail(); updateSetupKeys(); },
    table() {
      const tb = $('toolTable').tBodies[0];
      tb.innerHTML = this.D.map((t, i) => `<tr class="${i === this.sel ? 'sel' : ''}" data-i="${i}" tabindex="0" aria-selected="${i === this.sel}">
        <td class="l tart"><svg width="16" height="19" viewBox="0 0 26 30" aria-hidden="true" style="color:${toolColor(t)}">${TYPE_ICON[t.type] || ''}</svg>${esc((TOOL_TYPES[t.type] || {}).label || t.type).replace(' (Kugel)', '')}</td>
        <td class="l tn"><span class="tsw" style="background:${toolColor(t)}"></span>T${t.nr}</td><td class="l ui">${esc(t.name)}</td>
        <td>${fmt(t.D, 1)}</td><td>${rAngle(t)}</td><td>${fmt(t.lc, 0)}</td><td>${fmt(t.L, 0)}</td><td>${fmt(t.z, 0)}</td></tr>`).join('') ||
        '<tr><td colspan="8" class="l ui" style="color:var(--muted)">Keine Werkzeuge – mit „Neues Werkzeug“ anlegen.</td></tr>';
      $('toolCount').textContent = `${this.D.length} Werkzeug${this.D.length === 1 ? '' : 'e'}`;
    },
    detail() {
      const t = this.D[this.sel];
      if (!t) { $('tdTitle').textContent = 'Kein Werkzeug'; $('tdSketch').innerHTML = ''; $('tdColor').innerHTML = ''; $('tdTypes').innerHTML = ''; $('tdFields').innerHTML = ''; $('tdHint').innerHTML = ''; return; }
      $('tdTitle').textContent = `T${t.nr} · ${t.name}`;
      $('tdState').textContent = this.dirty ? 'geändert – noch nicht übernommen' : 'wird bearbeitet';
      $('tdSketch').innerHTML = toolSketch(t);
      $('tdTypes').innerHTML = `<select id="tdTypeSel" aria-label="Werkzeugart">` + Object.keys(TOOL_TYPES).map(k => `<option value="${k}"${k === t.type ? ' selected' : ''}>${esc(TOOL_TYPES[k].label)}</option>`).join('') + `</select>`;
      const fld = (k, lbl, unit, val, type = 'number', extra = '') => `<label class="fld"${extra}><span class="lbl">${lbl}</span><span class="field"><input data-k="${k}" type="${type}" ${type === 'number' ? `step="any" min="0" inputmode="${S.ui.keysTools === false ? 'decimal' : 'none'}"` : ''} value="${esc(val)}">${unit ? `<em>${unit}</em>` : ''}</span></label>`;
      $('tdFields').innerHTML = fld('nr', 'T-Nummer', '', t.nr) + fld('name', 'Name', '', t.name, 'text') +
        TOOL_TYPES[t.type].fields.map(f => fld(f, fieldLbl(t, f)[0], fieldLbl(t, f)[1], t[f] ?? '')).join('');
      $('tdColor').innerHTML = `<div class="fld"><span class="lbl">Farbe in der Simulation</span><div class="colrow">` +
        SWATCHES.map(c => `<button type="button" class="csw" data-col="${c}" style="background:${c}" aria-label="Farbe ${c}" aria-pressed="${toolColor(t).toLowerCase() === c}"></button>`).join('') +
        `</div></div>`;
      this.hint();
    },
    hint(msg) {
      const t = this.D[this.sel]; if (!t) return;
      let txt = '', warn = false;
      if (msg) { const h = $('tdHint'); h.className = 'hintbox warn'; h.innerHTML = ICON_WARN + `<span>${msg}</span>`; return; }
      const dup = this.D.filter(x => x.nr === t.nr).length > 1;
      if (dup) { txt = `<b>T${t.nr}</b> ist doppelt vergeben – im Programm wird das erste Werkzeug mit dieser Nummer verwendet.`; warn = true; }
      else if (t.type === 'chamfer') {
        const need = (t.D - t.tipD) / 2 / Math.tan((t.angle / 2) * Math.PI / 180);
        txt = `<b>Ø D</b> ist der größte Durchmesser der Fase. Die Schneidenlänge muss mindestens ${fmt(need, 1)} mm betragen.`;
        warn = t.lc < need - 1e-6;
      } else if (t.type === 'torus') { txt = `Der Eckenradius r muss kleiner als D/2 = ${fmt(t.D / 2, 1)} mm sein.`; warn = !(t.rc < t.D / 2); }
      else if (t.type === 'ball') txt = `Kugelradius = D/2 = ${fmt(t.D / 2, 2)} mm. Die Werkzeugspitze ist der unterste Punkt der Kugel.`;
      else if (t.type === 'drill') txt = 'Spitzenwinkel meist 118°. Die Bohrtiefe im Zyklus bezieht sich auf die Bohrerspitze.';
      else if (t.type === 'center') txt = 'NC-Anbohrer mit 90° Spitzenwinkel zentriert und fast zugleich an (Bohrungsdurchmesser + Fase).';
      else if (t.type === 'tap') txt = 'Gewindebohren mit G84; F ist dort die Steigung in mm/U (M8: F1.25). Vorher mit Ø6,8 vorbohren.';
      else if (t.type === 'thread') txt = `Gewindefräsen mit G88: Die Steigung D im Zyklus muss zur Steigung P des Fräsers (${fmt(PAL.threadPitch(t), 2)} mm) passen. Ø D des Fräsers muss kleiner als das Kernloch sein.`;
      else if (t.type === 'reamer') txt = 'Reiben mit G81 nach dem Vorbohren (z. B. Ø7,8 für H7 Ø8). Geringe Drehzahl, großer Vorschub, Aufmaß etwa 0,2 mm.';
      else if (t.type === 'tslot') { txt = `T-Nutenfräser: erst die Nut mit dem Schaftfräser (Breite ≥ Hals-Ø ${fmt(t.dn || 0, 1)}), dann seitlich in Nuttiefe einfahren – nicht senkrecht eintauchen.`; warn = !(t.dn < t.D); }
      else if (t.type === 'dovetail') { txt = 'Schwalbenschwanzfräser: Nut vorher mit dem Schaftfräser vorarbeiten, dann in Tiefe seitlich einfahren. Der Flankenwinkel ist meist 45° oder 60°.'; warn = !(t.dn < t.D); }
      else txt = 'Die Schneidenlänge begrenzt die Zustelltiefe. Taucht der Schaft ins Material, meldet die Simulation eine Kollision.';
      const h = $('tdHint');
      h.className = 'hintbox' + (warn ? ' warn' : '');
      h.innerHTML = (warn ? ICON_WARN : ICON_INFO) + `<span>${txt}</span>`;
    },
    change() { this.dirty = true; $('tdState').textContent = 'geändert – noch nicht übernommen'; updateSetupKeys(); },
    apply() {
      if (!this.dirty) return false;
      const dup = this.D.findIndex((x, i) => this.D.some((y, j) => j < i && y.nr === x.nr));
      if (dup >= 0) {
        if (screen !== 'tools') show('tools');
        this.sel = dup; this.render();
        this.hint(`T${this.D[dup].nr} ist doppelt vergeben. Bitte eine andere Nummer eintragen, z. B. T${this.nextNr()} – erst dann kann übernommen werden.`);
        return false;
      }
      S.tools = clone(this.D); this.dirty = false; saveState(); interpret(); this.render();
      return true;
    },
    cancel() { this.D = clone(S.tools); this.dirty = false; this.sel = Math.min(this.sel, Math.max(0, this.D.length - 1)); this.render(); },
    nextNr() { return Math.max(0, ...this.D.map(t => t.nr)) + 1; }
  };
  $('toolTable').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-i]'); if (!tr) return;
    TOOLED.sel = +tr.dataset.i; TOOLED.table(); TOOLED.detail();
  });
  $('toolTable').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); TOOLED.sel = Math.max(0, Math.min(TOOLED.D.length - 1, TOOLED.sel + (e.key === 'ArrowDown' ? 1 : -1)));
      TOOLED.table(); TOOLED.detail(); $('toolTable').querySelector(`tr[data-i="${TOOLED.sel}"]`).focus();
    }
  });
  $('tdTypes').addEventListener('change', e => {
    if (e.target.id !== 'tdTypeSel') return;
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    const old = t.type; t.type = e.target.value;
    if (t.name === TOOL_TYPES[old].label || t.name.startsWith(TOOL_TYPES[old].label.split(' ')[0])) t.name = TOOL_TYPES[t.type].label.replace(' (Kugel)', '');
    if (t.type === 'chamfer' && !(t.angle > 0 && t.angle < 180)) t.angle = 90;
    if (t.type === 'center') t.angle = 90;
    if (t.type === 'drill' && !(t.angle > 0)) t.angle = 118;
    if (t.type === 'drill' && old !== 'drill') t.angle = 118;
    if (t.type === 'chamfer' && t.lc < (t.D / 2 - t.tipD / 2)) t.lc = Math.ceil(t.D / 2);
    if (t.type === 'ball') t.rc = t.D / 2;
    if (t.type === 'torus' && !(t.rc > 0 && t.rc < t.D / 2)) t.rc = Math.min(2, t.D / 4);
    if (t.type === 'thread' && !(t.P > 0)) t.P = PAL.threadPitch(t);
    if ((t.type === 'tslot' || t.type === 'dovetail') && !(t.dn > 0 && t.dn < t.D)) t.dn = Math.round(t.D * 0.4 * 10) / 10;
    if ((t.type === 'tslot' || t.type === 'dovetail') && !(t.ln > 0)) t.ln = t.type === 'tslot' ? 12 : 8;
    if (t.type === 'dovetail' && old !== 'dovetail') t.angle = 60;
    if ((t.type === 'tslot' || t.type === 'dovetail') && old !== t.type) t.lc = Math.min(t.lc, Math.max(4, Math.round(t.D * 0.3)));
    if (t.type === 'reamer' && old !== 'reamer') t.z = 6;
    TOOLED.change(); TOOLED.table(); TOOLED.detail();
  });
  $('tdFields').addEventListener('focusin', e => { if (e.target.dataset.k) TOOLED.lastField = e.target; });
  $('tdFields').addEventListener('focusout', e => {
    if (e.target.dataset.k !== 'nr') return;
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    e.target.value = t.nr; e.target.closest('.field').classList.remove('bad'); TOOLED.hint();
  });
  $('tdColor').addEventListener('click', e => {
    const b = e.target.closest('[data-col]'); if (!b) return;
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    t.color = b.dataset.col; TOOLED.change(); TOOLED.table(); TOOLED.render();
  });
  $('tdFields').addEventListener('input', e => {
    const k = e.target.dataset.k; if (!k) return;
    const t = TOOLED.D[TOOLED.sel];
    if (k === 'name') t.name = e.target.value;
    else {
      const v = parseFloat(String(e.target.value).replace(',', '.'));
      if (!Number.isFinite(v)) return;
      if (k === 'nr') {
        const nr = Math.max(1, Math.round(v));
        const other = TOOLED.D.find((x, i) => i !== TOOLED.sel && x.nr === nr);
        e.target.closest('.field').classList.toggle('bad', !!other);
        if (other) { TOOLED.hint(`T${nr} ist schon vergeben (${esc(other.name)}). Jede Werkzeugnummer darf nur einmal vorkommen – nächste freie Nummer: T${TOOLED.nextNr()}.`); return; }
        t.nr = nr;
      }
      else t[k] = Math.max(k === 'D' ? 0.1 : 0, v);
      if (k === 'D' && t.type === 'ball') t.rc = t.D / 2;
    }
    TOOLED.change(); TOOLED.table();
    $('tdTitle').textContent = `T${t.nr} · ${t.name}`;
    $('tdSketch').innerHTML = toolSketch(t); TOOLED.hint();
  });
  $('btnToolNew').addEventListener('click', () => {
    TOOLED.D.push({ nr: TOOLED.nextNr(), name: 'Schaftfräser', type: 'flat', D: 8, rc: 0, angle: 118, tipD: 0, lc: 20, L: 55, z: 3 });
    TOOLED.sel = TOOLED.D.length - 1; TOOLED.change(); TOOLED.render();
  });
  $('btnToolCopy').addEventListener('click', () => {
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    TOOLED.D.splice(TOOLED.sel + 1, 0, { ...clone(t), nr: TOOLED.nextNr() });
    TOOLED.sel++; TOOLED.change(); TOOLED.render();
  });
  $('btnToolDel').addEventListener('click', e => {
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    armed(e.currentTarget, `T${t.nr} löschen?`, () => {
      TOOLED.D.splice(TOOLED.sel, 1); TOOLED.sel = Math.max(0, Math.min(TOOLED.sel, TOOLED.D.length - 1)); TOOLED.change(); TOOLED.render();
    });
  });
  $('btnFactory').addEventListener('click', e => armed(e.currentTarget, 'Alles zurücksetzen?', () => {
    const d = clone(DEFAULTS); S.stock = d.stock; S.zero = d.zero; S.machine = d.machine; S.tools = d.tools;
    TOOLED.dirty = false; STOCKED.dirty = false; saveState(); applyMat(); interpret(true); GFX.fit(true); TOOLED.enter();
  }));
  const KP = ['7', '8', '9', '⌫', '4', '5', '6', '−', '1', '2', '3', '.', '0', 'C'];
  $('kpTools').innerHTML = KP.map(k => keyBtn(k, 'kn')).join('') + '<button class="key kgo wide" type="button" data-key="next">Wert übernehmen</button>';
  $('kpTools').addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.target.closest('.key')) e.preventDefault(); });   // nur Maus: Fokus halten; Touch darf scrollen
  $('kpTools').addEventListener('click', e => {
    const b = e.target.closest('[data-key]'); if (!b) return;
    const el = TOOLED.lastField && document.body.contains(TOOLED.lastField) ? TOOLED.lastField : $('tdFields').querySelector('input[data-k="D"]') || $('tdFields').querySelector('input');
    if (!el) return;
    const k = b.dataset.key;
    if (k === 'next') {
      const all = [...$('tdFields').querySelectorAll('input')], i = all.indexOf(el);
      const nx = all[(i + 1) % all.length]; nx.focus(); nx.select && nx.select(); TOOLED.lastField = nx; return;
    }
    el.focus();
    let v = String(el.value);
    if (k === 'C') v = '';
    else if (k === '⌫') v = v.slice(0, -1);
    else if (k === '−') v = v.startsWith('-') ? v.slice(1) : '-' + v;
    else v += k;
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });

  /* ---------------- Rohteil & Nullpunkte ---------------- */
  const ZPS = ['G54', 'G55', 'G56', 'G57'];
  const PTS = (() => {
    const out = {};
    for (const [xk, xn] of [[0, 'links'], [1, 'rechts']]) for (const [yk, yn] of [[0, 'vorne'], [1, 'hinten']]) for (const [zk, zn] of [[1, 'oben'], [0, 'unten']])
      out[`c${xk}${yk}${zk}`] = { fx: xk, fy: yk, fz: zk, name: `Ecke ${xn} ${yn} ${zn}` };
    out.ctop = { fx: 0.5, fy: 0.5, fz: 1, name: 'Mitte oben' };
    out.cbot = { fx: 0.5, fy: 0.5, fz: 0, name: 'Mitte unten' };
    return out;
  })();
  const SNUM = [['stL', 'stock', 'L', 1], ['stB', 'stock', 'B', 1], ['stH', 'stock', 'H', 0.5], ['stX', 'stock', 'x0'], ['stY', 'stock', 'y0'],
    ['mRapid', 'machine', 'rapid', 100], ['mMaxRpm', 'machine', 'maxRpm', 100]];
  const STOCKED = {
    D: null, dirty: false, target: 'G54',
    enter() { if (!this.dirty) this.D = { stock: clone(S.stock), zero: clone(S.zero), machine: clone(S.machine) }; this.render(); },
    render() {
      const D = this.D;
      for (const [id, g, k] of SNUM) if (document.activeElement !== $(id)) $(id).value = D[g][k];
      for (const a of ['x', 'y', 'z']) { const el = $('mTcp' + a.toUpperCase()); if (document.activeElement !== el) el.value = D.machine.tcp[a]; }
      for (const b of $$('#matPills [data-mat]')) b.setAttribute('aria-pressed', String(b.dataset.mat === (D.stock.mat || 'alu')));
      for (const b of $$('#clampPills [data-vise]')) b.setAttribute('aria-pressed', String((b.dataset.vise === '1') === !!D.machine.vise));
      const zb = 12 + (D.machine.vise ? VISE_H : 0);
      $('stockNote').textContent = (D.machine.vise ? `Das Rohteil ist im Schraubstock (${VISE_H} mm hoch) auf 12 mm Parallelunterlagen gespannt` : 'Das Rohteil liegt auf 12 mm hohen Parallelunterlagen auf dem Tisch') +
        `, seine Unterseite also bei Z ${num(zb)}. Lage = linke vordere untere Ecke in Maschinenkoordinaten. M liegt links vorne auf der Tischoberfläche.`;
      this.table(); this.svg(); updateSetupKeys();
    },
    table() {
      const D = this.D, tb = $('zpTable').tBodies[0];
      if (!tb.children.length) {
        tb.innerHTML = ZPS.map(g => `<tr data-g="${g}" title="${g} als Ziel für die Eckenauswahl wählen"><td class="l tn">${g}</td>${['x', 'y', 'z'].map(a => `<td><input type="number" step="any" data-g="${g}" data-a="${a}" aria-label="${g} ${a.toUpperCase()}"></td>`).join('')}</tr>`).join('');
      }
      for (const tr of tb.children) {
        tr.classList.toggle('sel', tr.dataset.g === this.target);
        for (const el of tr.querySelectorAll('input')) if (document.activeElement !== el) el.value = +(+D.zero[el.dataset.g][el.dataset.a]).toFixed(4);
      }
      const z = D.zero[this.target];
      const dir = (v, neg, pos) => (Math.abs(v) < 1e-9 ? null : `${num(Math.abs(v))} mm ${v < 0 ? neg : pos}`);
      const parts = [dir(z.x, 'links', 'rechts'), dir(z.y, 'vor', 'hinter'), dir(z.z, 'unter', 'über')].filter(Boolean);
      $('zpNote').textContent = `Werte in Maschinenkoordinaten. M liegt links vorne auf der Tischoberfläche. ` +
        (parts.length ? `W von ${this.target} liegt ${parts.join(', ').replace(/, ([^,]*)$/, ' und $1')} M.` : `${this.target} liegt genau auf M.`);
    },
    ptCoords(k) { const s = this.D.stock, p = PTS[k]; return { x: s.x0 + p.fx * s.L, y: s.y0 + p.fy * s.B, z: p.fz * s.H + 12 + (this.D.machine.vise ? VISE_H : 0) }; },
    selected() {
      const z = this.D.zero[this.target];
      for (const k of Object.keys(PTS)) { const c = this.ptCoords(k); if (Math.abs(c.x - z.x) < 1e-6 && Math.abs(c.y - z.y) < 1e-6 && Math.abs(c.z - z.z) < 1e-6) return k; }
      return null;
    },
    svg() {
      const s = this.D.stock, sel = this.selected();
      const L = s.L, B = s.B, ez = Math.max(1, Math.min(4, 0.2 * Math.max(L, B) / s.H)), Hh = s.H * ez;
      const ux = [0.91, 0.414], uy = [0.894, -0.447];
      const raw = (x, y, z) => [x * ux[0] + y * uy[0], x * ux[1] + y * uy[1] - z];
      const c = [raw(0, 0, 0), raw(L, 0, 0), raw(0, B, 0), raw(L, B, 0), raw(0, 0, Hh), raw(L, 0, Hh), raw(0, B, Hh), raw(L, B, Hh)];
      const minX = Math.min(...c.map(p => p[0])), maxX = Math.max(...c.map(p => p[0])), minY = Math.min(...c.map(p => p[1])), maxY = Math.max(...c.map(p => p[1]));
      const VW = 620, VH = 440, sc = Math.min((VW - 180) / (maxX - minX), (VH - 150) / (maxY - minY));
      const ox = (VW - (maxX - minX) * sc) / 2 - minX * sc, oy = (VH - (maxY - minY) * sc) / 2 - minY * sc + 10;
      const P = (x, y, z) => { const r = raw(x, y, z * ez); return [ox + r[0] * sc, oy + r[1] * sc]; };
      const pp = a => a.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
      const top = [P(0, 0, s.H), P(L, 0, s.H), P(L, B, s.H), P(0, B, s.H)];
      const front = [P(0, 0, s.H), P(L, 0, s.H), P(L, 0, 0), P(0, 0, 0)];
      const right = [P(L, 0, s.H), P(L, B, s.H), P(L, B, 0), P(L, 0, 0)];
      const hid = P(0, B, 0);
      const mat = MATS[s.mat || 'alu'][1];
      const shade = (h, f) => { const v = hex(h).map(x => Math.round(x * 255 * f)); return `rgb(${v.join(',')})`; };
      const lighten = h => `rgb(${hex(h).map(x => Math.round((x * 0.7 + 0.3) * 255)).join(',')})`;
      const ang = (a, b) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI).toFixed(1);
      const midF = P(L / 2, 0, s.H * 0.5), midR = P(L, B / 2, s.H * 0.5), hR = P(L, B, s.H / 2);
      let g = `<polygon points="${pp(front)}" fill="${shade(mat, 0.92)}" stroke="#6f7a86"/>
        <polygon points="${pp(right)}" fill="${shade(mat, 0.72)}" stroke="#6f7a86"/>
        <polygon points="${pp(top)}" fill="${lighten(mat)}" stroke="#6f7a86"/>
        <path d="M${hid}L${P(0, B, s.H)}M${hid}L${P(0, 0, 0)}M${hid}L${P(L, B, 0)}" stroke="#6f7a86" stroke-width="1.3" stroke-dasharray="6 5" fill="none"/>
        <text x="${midF[0]}" y="${midF[1] + 5}" text-anchor="middle" font-family="IBM Plex Mono" font-size="15" fill="#1c232b" transform="rotate(${ang(P(0, 0, 0), P(L, 0, 0))} ${midF[0]} ${midF[1]})">L = ${fmt(L, 1).replace(',0', '')}</text>
        <text x="${midR[0]}" y="${midR[1] + 5}" text-anchor="middle" font-family="IBM Plex Mono" font-size="15" fill="#fff" transform="rotate(${ang(P(L, 0, 0), P(L, B, 0))} ${midR[0]} ${midR[1]})">B = ${fmt(B, 1).replace(',0', '')}</text>
        <text x="${hR[0] + 14}" y="${hR[1] + 5}" font-family="IBM Plex Mono" font-size="15" fill="#3c4651">H = ${fmt(s.H, 1).replace(',0', '')}</text>`;
      for (const [k, p] of Object.entries(PTS)) {
        if (k === sel) continue;
        const q = P(p.fx * L, p.fy * B, p.fz * s.H), hidden = k === 'c010' || k === 'cbot';
        g += `<g class="pt" data-pt="${k}" tabindex="0" role="button" aria-label="${p.name} als ${this.target} übernehmen"><circle cx="${q[0]}" cy="${q[1]}" r="18" fill="transparent"/><circle cx="${q[0]}" cy="${q[1]}" r="${hidden ? 8 : 10}" fill="#fff" stroke="#1d4f86" stroke-width="3"${hidden ? ' stroke-dasharray="3 3"' : ''}/></g>`;
      }
      if (sel) {
        const p = PTS[sel], o = P(p.fx * L, p.fy * B, p.fz * s.H), AL = 80;
        const n = v => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
        const dx = n([ux[0], ux[1]]), dy = n([uy[0], uy[1]]);
        const ar = (d, col, lb) => { const e = [o[0] + d[0] * AL, o[1] + d[1] * AL]; const a = Math.atan2(d[1], d[0]) * 180 / Math.PI;
          return `<path d="M${o[0]} ${o[1]}L${e[0]} ${e[1]}" stroke="${col}" stroke-width="4"/><path d="M0 0l-13 -6v12z" fill="${col}" transform="translate(${e[0]} ${e[1]}) rotate(${a})"/><text x="${e[0] + d[0] * 14 - 8}" y="${e[1] + d[1] * 14 + 6}" font-family="IBM Plex Mono" font-size="17" font-weight="600" fill="${col}">${lb}</text>`; };
        g += ar(dx, '#d63a3a', 'X+') + ar(dy, '#2f8a3e', 'Y+') + ar([0, -1], '#2f6fd6', 'Z+');
        g += `<g class="pt" data-pt="${sel}" tabindex="0" role="button" aria-label="${p.name} ist ${this.target}"><circle cx="${o[0]}" cy="${o[1]}" r="16" fill="#058b8c" stroke="#fff" stroke-width="4"/><text x="${o[0]}" y="${o[1] + 6}" text-anchor="middle" font-family="IBM Plex Sans" font-size="16" font-weight="700" fill="#fff">W</text></g>`;
      }
      const svgEl = $('cornerSvg');
      svgEl.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
      svgEl.innerHTML = g;
      $('selBadge').innerHTML = sel ? `<b>${PTS[sel].name}</b><span style="color:var(--muted)">→ ist ${this.target}</span>` : `<b>${this.target}</b><span style="color:var(--muted)">frei eingegeben – keine Ecke des Rohteils</span>`;
    },
    pick(k) { this.D.zero[this.target] = this.ptCoords(k); this.change(); this.table(); this.svg(); },
    change() { this.dirty = true; updateSetupKeys(); },
    apply() {
      if (!this.dirty) return;
      const viseCh = !!this.D.machine.vise !== !!S.machine.vise;
      const resCh = this.D.machine.res !== S.machine.res || viseCh;
      const stCh = JSON.stringify(this.D.stock) !== JSON.stringify(S.stock) || viseCh;
      S.stock = clone(this.D.stock); S.zero = clone(this.D.zero); S.machine = clone(this.D.machine);
      setMO();
      this.dirty = false; saveState(); applyMat(); interpret(resCh); if (stCh) GFX.fit(true); this.render();
    },
    cancel() { this.dirty = false; this.enter(); }
  };
  for (const [id, g, k, min] of SNUM) $(id).addEventListener('input', e => {
    const v = parseFloat(e.target.value); if (!Number.isFinite(v)) return;
    STOCKED.D[g][k] = min !== undefined ? Math.max(min, v) : v; STOCKED.change(); STOCKED.svg(); STOCKED.table();
  });
  for (const a of ['x', 'y', 'z']) $('mTcp' + a.toUpperCase()).addEventListener('input', e => {
    const v = parseFloat(e.target.value); if (!Number.isFinite(v)) return;
    STOCKED.D.machine.tcp[a] = v; STOCKED.change();
  });
  for (const b of $$('[data-rst]')) b.addEventListener('click', e => {
    e.preventDefault();
    const k = b.dataset.rst === 'stX' ? 'x0' : 'y0';
    STOCKED.D.stock[k] = DEFAULTS.stock[k]; $(b.dataset.rst).value = DEFAULTS.stock[k];
    STOCKED.change(); STOCKED.svg(); STOCKED.table();
  });
  $('matPills').addEventListener('click', e => {
    const b = e.target.closest('[data-mat]'); if (!b) return;
    STOCKED.D.stock.mat = b.dataset.mat; STOCKED.change(); STOCKED.render();
  });
  $('zpTable').addEventListener('input', e => {
    const el = e.target; if (!el.dataset.g) return;
    const v = parseFloat(el.value); if (!Number.isFinite(v)) return;
    STOCKED.D.zero[el.dataset.g][el.dataset.a] = v; STOCKED.change(); STOCKED.svg();
  });
  $('zpTable').addEventListener('focusin', e => { if (e.target.dataset.g && e.target.dataset.g !== STOCKED.target) { STOCKED.target = e.target.dataset.g; STOCKED.table(); STOCKED.svg(); } });
  $('zpTable').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-g]'); if (!tr || tr.dataset.g === STOCKED.target) return;
    STOCKED.target = tr.dataset.g; STOCKED.table(); STOCKED.svg();
  });
  $('cornerSvg').addEventListener('click', e => { const g = e.target.closest('[data-pt]'); if (g) STOCKED.pick(g.dataset.pt); });
  $('cornerSvg').addEventListener('keydown', e => { const g = e.target.closest('[data-pt]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); STOCKED.pick(g.dataset.pt); } });
  $('clampPills').addEventListener('click', e => {
    const b = e.target.closest('[data-vise]'); if (!b) return;
    const v = b.dataset.vise === '1'; if (v === !!STOCKED.D.machine.vise) return;
    STOCKED.D.machine.vise = v;
    shiftZero(STOCKED.D.zero, v ? VISE_H : -VISE_H);          // Nullpunkte bleiben auf dem Rohteil
    STOCKED.change(); STOCKED.render();
  });
  function applyMat() {
    document.documentElement.style.setProperty('--stock', MATS[S.stock.mat || 'alu'][1]);
    if (GFX.readTheme) GFX.readTheme();
  }

  /* ---------------- Dateien und Programmbibliothek ---------------- */
  const LIB_KEY = 'pal-fraessim-lib';
  let LIB = [];
  try { LIB = JSON.parse(localStorage.getItem(LIB_KEY)) || []; } catch (e) { LIB = []; }
  if (!Array.isArray(LIB)) LIB = [];
  if (!S.cur) S.cur = { id: null, name: '' };
  function saveLib() { try { localStorage.setItem(LIB_KEY, JSON.stringify(LIB)); return true; } catch (e) { return false; } }
  function curName() { return (S.cur.name || '').trim() || (ta.value.trim() ? progName() : 'Kein Projekt geladen'); }
  function setCur(id, name) { S.cur = { id, name: name || '' }; saveState(); $('pname').textContent = curName(); }
  function fileName() {
    let base = (S.cur.name || '').trim();
    if (!base) {
      const m = /%\s*(\d+)\s*\(?\s*([^)\n]*)/.exec(lines().find(l => l.trim().startsWith('%')) || '');
      base = m ? (m[1] + (m[2] ? '_' + m[2].trim().split(/\s+/)[0] : '')) : 'programm';
    }
    return base.replace(/[^\w\-äöüÄÖÜß]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') + '.nc';
  }
  function download(name, text, type = 'text/plain') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function saveProgram() { download(fileName(), ta.value.replace(/\n/g, '\r\n')); fileMsg(`Gespeichert als ${fileName()}.`); }
  function fileMsg(t) { const n = $('fileMsg'); n.textContent = t; n.hidden = false; clearTimeout(n._t); n._t = setTimeout(() => { n.hidden = true; }, 6000); }
  const isKnown = () => !ta.value.trim() || EXAMPLES.some(e => e.code === ta.value) || LIB.some(p => p.code === ta.value);
  function setCode(code, id = null, name = '') {
    ta.value = code; S.code = code; S.cur = { id, name }; saveState(); editorEl.scrollTop = 0; curLine = 0; inp.value = lines()[0] || '';
    interpret(); GFX.fit(true);
  }
  const fmtDate = t => new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const headOf = code => (code.split('\n').find(l => l.trim().startsWith('%')) || '').trim();
  function libEntry() { return S.cur.id ? LIB.find(p => p.id === S.cur.id) : null; }
  function renderFiles() {
    const lib = [...LIB].sort((a, b) => b.saved - a.saved);
    $('libList').innerHTML = lib.length ? lib.map(p => `<div class="excard${p.id === S.cur.id ? ' cur' : ''}"><div class="grow"><h3>${esc(p.name)}</h3><p>${esc(setupInfo(p))} · ${fmtDate(p.saved)}</p></div>
        <button class="btn" type="button" data-lib="${p.id}">Laden</button><button class="btn" type="button" data-libdel="${p.id}" aria-label="${esc(p.name)} löschen">Löschen</button></div>`).join('')
      : '<p class="note">Noch keine Projekte im Browser gespeichert. Rechts einen Namen vergeben und „Im Browser speichern“ wählen.</p>';
    $('exList').innerHTML = EXAMPLES.map(ex => {
      const n = ex.code.split('\n').filter(l => l.trim() && !l.trim().startsWith('(')).length;
      return `<div class="excard"><div class="grow"><h3>${esc(ex.name)}</h3><p>${esc(headOf(ex.code) || '–')} · ${n} Zeilen<br>${esc(setupInfo(ex.setup))}</p></div><button class="btn" type="button" data-ex="${ex.id}">Laden</button></div>`;
    }).join('');
    if (document.activeElement !== $('nameIn')) $('nameIn').value = S.cur.name || '';
    $('nameIn').placeholder = progName();
    const e = libEntry(), same = e && e.code === ta.value && e.name === (S.cur.name || '').trim();
    $('libState').textContent = e ? (same ? 'im Browser gespeichert' : 'geändert – noch nicht gespeichert') : 'noch nicht im Browser gespeichert';
    $('libState').dataset.s = same ? 'ok' : 'warn';
    $('btnLibSave').textContent = e ? 'Im Browser speichern (überschreiben)' : 'Im Browser speichern';
    const r = SIM.res, used = [...new Set(r.moves.filter(m => m.tool >= 0).map(m => S.tools[m.tool] && 'T' + S.tools[m.tool].nr))].filter(Boolean);
    $('curProj').innerHTML = `<dt>Rohteil</dt><dd>${esc(setupInfo({ stock: S.stock, tools: [] }).replace(/ · $/, ''))}</dd><dt>Werkzeuge</dt><dd>${S.tools.map(t => 'T' + t.nr).join(' ') || '–'}</dd>`;
    $('curProg').innerHTML = `<dt>Programmkopf</dt><dd>${esc(progName())}</dd><dt>Dateiname</dt><dd>${esc(fileName())}</dd><dt>Sätze</dt><dd>${r.blocks}</dd><dt>Bearbeitungszeit</dt><dd>${fmtTime(r.total)} min</dd><dt>Benutzt</dt><dd>${used.join(' ') || '–'}</dd>`;
  }
  function setupInfo(p) {
    const s = p.stock || {}, tools = p.tools || [];
    const st = s.L ? `${MATS[s.mat || 'alu'][0]} ${num(s.L)}×${num(s.B)}×${num(s.H)}` : '';
    return [st, tools.length ? tools.map(t => 'T' + t.nr).join(' ') : ''].filter(Boolean).join(' · ');
  }
  $('nameIn').addEventListener('input', e => { S.cur.name = e.target.value; saveState(); $('pname').textContent = curName(); renderFiles(); });
  function libSave(asCopy) {
    const name = (S.cur.name || '').trim() || progName();
    let e = asCopy ? null : libEntry();
    const data = { name, code: ta.value, tools: clone(S.tools), stock: clone(S.stock), zero: clone(S.zero), machine: clone(S.machine), v: 7, saved: Date.now() };
    if (e) Object.assign(e, data);
    else { e = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ...data }; LIB.push(e); }
    if (!saveLib()) { fileMsg('Speichern im Browser fehlgeschlagen – vermutlich ist der Speicher voll.'); return; }
    S.cur = { id: e.id, name }; saveState(); $('pname').textContent = name;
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
      if (isKnown() || (libEntry() && libEntry().code === ta.value)) go(); else armed(lb, 'Ersetzen?', go);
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
    const ex = EXAMPLES.find(x => x.id === b.dataset.ex);
    const go = () => { applySetup(JSON.parse(JSON.stringify(ex.setup))); setCode(ex.code, null, ex.id === 'vorlage' ? '' : ex.name); show('prog'); };
    if (isKnown()) go(); else armed(b, 'Ersetzen?', go);
  });
  $('btnNew').addEventListener('click', e => {
    const ex = EXAMPLES.find(x => x.id === 'vorlage');
    const go = () => { applySetup(JSON.parse(JSON.stringify(ex.setup))); setCode(ex.code, null, ''); renderFiles(); $('nameIn').focus(); fileMsg('Neues Projekt mit Standard-Werkzeugtabelle angelegt – bitte einen Namen vergeben.'); };
    if (isKnown()) go(); else armed(e.currentTarget, 'Verwerfen?', go);
  });
  $('btnOpen').addEventListener('click', () => $('fileIn').click());
  function applySetup(d) {
    if (!Array.isArray(d.tools)) throw new Error('keine Werkzeugtabelle enthalten');
    if (typeof d.v === 'number' && d.v < 4) migrateMks(d);
    else if (d.v === undefined && d.app === 'pal-fraessimulator') migrateMks(d);
    else if (d.v === 6) unshiftVise(d);
    const def = clone(DEFAULTS);
    S.tools = d.tools; S.stock = { ...def.stock, ...d.stock }; S.zero = { ...def.zero, ...d.zero };
    S.machine = { ...def.machine, ...d.machine, tcp: { ...def.machine.tcp, ...(d.machine || {}).tcp } };
    setMO();
    TOOLED.dirty = STOCKED.dirty = false; saveState(); applyMat();
  }
  function projectData() {
    return JSON.stringify({ app: 'pal-fraessimulator', v: 7, typ: 'projekt', name: curName(), code: ta.value, tools: S.tools, stock: S.stock, zero: S.zero, machine: S.machine }, null, 2);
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
    rd.onload = () => {
      e.target.value = '';
      const txt = String(rd.result);
      if (/\.json$/i.test(f.name) || /^\s*\{/.test(txt)) {
        try {
          const d = JSON.parse(txt);
          applySetup(d);
          if (typeof d.code === 'string') { setCode(d.code.replace(/\r\n?/g, '\n'), null, d.name || base); show('prog'); }
          else { interpret(true); GFX.fit(true); renderFiles(); }
          fileMsg(typeof d.code === 'string' ? `Projekt geladen: Programm und Einrichtdaten (${S.tools.length} Werkzeuge) aus ${f.name}.` : `Die Datei enthält nur Einrichtdaten – das Programm ist unverändert.`);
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
  /* ---------------- Positions- und Technologieanzeige ---------------- */
  const MODAL_CACHE = { k: '' };
  function updateDRO() {
    const cs = currentState(), m = SIM.T > 0 || SIM.playing ? cs.m : null;
    const p = cs.pos, w = m ? PAL.toWks(m.frame, p) : p;
    $('droX').textContent = fmt(w.x); $('droY').textContent = fmt(w.y); $('droZ').textContent = fmt(w.z);
    let rw = { x: 0, y: 0, z: 0 };
    if (m && SIM.T < m.t1 - 1e-9 && (SIM.T > 0 || SIM.playing)) { const e = PAL.toWks(m.frame, m.pts[m.pts.length - 1]); rw = { x: e.x - w.x, y: e.y - w.y, z: e.z - w.z }; }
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
    $('btnFit').addEventListener('click', () => { if (VIEW2D) (GFX.fit2D || GFX.fit)(); else GFX.fit(true); });
  }
  /* ================= 3D-Darstellung mit WebGPU ================= */
  let canvas = $('gl');
  const G3 = { buildStock() {}, fit() {}, draw() {} };   // wird nach dem (asynchronen) Start von WebGPU gefüllt
  function syncPath() { $('btnPath').setAttribute('aria-pressed', String(GFX.showPath)); $('pathLegend').hidden = !(GFX.showPath || (GFX.showContour && SIM.res && SIM.res.contours && SIM.res.contours.length)); }
  const GFX = { dirty: true, toolMeshes: {}, showPath: S.showPath === true, showContour: S.showContour !== false, buildStock() {}, buildFixture() {}, buildPath() {}, fit() {} };
  /* Programmierte Kontur bei G41/G42: zeigt, dass der Fräser daneben fährt */
  $('btnPath').addEventListener('click', () => { GFX.showPath = !GFX.showPath; S.showPath = GFX.showPath; saveState(); syncPath(); GFX.dirty = true; });
  $('btnContour').setAttribute('aria-pressed', String(GFX.showContour));
  $('btnContour').addEventListener('click', e => { GFX.showContour = !GFX.showContour; S.showContour = GFX.showContour; saveState(); e.currentTarget.setAttribute('aria-pressed', String(GFX.showContour)); syncPath(); GFX.dirty = true; });
  GFX.sideViews = S.sideViews === true;
  $('btnSides').setAttribute('aria-pressed', String(GFX.sideViews));
  $('btnSides').addEventListener('click', e => { GFX.sideViews = !GFX.sideViews; S.sideViews = GFX.sideViews; saveState(); e.currentTarget.setAttribute('aria-pressed', String(GFX.sideViews)); (GFX.fit2D || GFX.fit)(); });
  const cam = window.PAL_CAM = { yaw: -2.2, pitch: 0.62, dist: 260, target: [100, 70, 10], ortho: false, fov: 38 * Math.PI / 180 };

  /* ---------- 2D-Simulation: Draufsicht und Ansicht von vorn (auch Ausweichlösung ohne WebGL2) ---------- */
  function make2D(c2) {
    const ctx = c2.getContext('2d');
    const view = { cx: 0, cy: 0, s: 2 };
    let off = null, offCtx = null, img = null, levX = null, levY = null, wallX = null, wallY = null, full = true;
    let cols = {};
    const readCols = () => {
      const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
      cols = { bg: g('--view-bg'), stock: g('--stock'), ink: g('--ink'), muted: g('--muted'), faint: g('--faint'), accent: g('--accent'), accent2: g('--accent-2'),
        line: g('--cv-stock-line'), edge: g('--cv-edge'), hidden: g('--cv-hidden'), fill: g('--cv-fill'), sep: g('--cv-sep'), top: g('--cv-top') };
      full = true; GFX.dirty = true;
    };
    readCols();
    new MutationObserver(readCols).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const buildStock = () => {
      off = document.createElement('canvas'); off.width = stock.nx; off.height = stock.ny;
      offCtx = off.getContext('2d'); img = offCtx.createImageData(stock.nx, stock.ny);
      levX = new Array(stock.nx); levY = new Array(stock.ny); wallX = new Array(stock.nx + 1); wallY = new Array(stock.ny + 1);
      full = true;
    };
    const sides = () => GFX.sideViews === true;
    const ZOFF = 110;   // Platz links neben der Ansicht von rechts für das Werkzeug
    // Aufteilung: Draufsicht allein oder mit Ansicht von vorn (darunter) und von rechts (daneben)
    const lay = () => {
      const W = c2.clientWidth || 600, H = c2.clientHeight || 400;
      if (!sides()) return { W, H, sides: false, leftW: W, topH: H };
      const st = ST();
      const sideW = Math.round(Math.max(160, Math.min(W * 0.4, ZOFF + st.H * view.s + 50)));
      const topH = Math.round(H * 0.6);
      return { W, H, sides: true, leftW: W - sideW, sideW, topH, frontY: topH + 1, frontH: H - topH - 1 };
    };
    const fit = () => {
      const st = ST(), W = c2.clientWidth || 600, H = c2.clientHeight || 400;
      view.cx = st.x0 + st.L / 2; view.cy = st.y0 + st.B / 2;
      view.s = sides()
        ? Math.min((W - ZOFF - 90) / (st.L * 1.25 + st.H), (H * 0.6 - 60) / (st.B * 1.25), (H * 0.4 - 60) / (st.H + 34))
        : Math.min(W / (st.L * 1.3), (H - 70) / (st.B * 1.3));
      view.s = Math.max(0.2, view.s);
      GFX.dirty = true;
    };
    function paint() {
      if (!img) return;
      const nx = stock.nx, ny = stock.ny;
      const d = full ? { i0: 0, j0: 0, i1: nx - 1, j1: ny - 1 } : stock.dirty;
      if (!d) return;
      const h = stock.h, Hs = stock.H, data = img.data, raw = hex(cols.stock || '#b8c0c9');
      const i0 = Math.max(0, d.i0 - 1), i1 = Math.min(nx - 1, d.i1 + 1), j0 = Math.max(0, d.j0 - 1), j1 = Math.min(ny - 1, d.j1 + 1);
      const L = [-0.45, 0.5, 0.74];
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = (j * nx + i) * 2, z = h[k], t = Math.round(h[k + 1]);
        const p = ((ny - 1 - j) * nx + i) * 4;
        if (z <= 0.015) { data[p + 3] = 0; continue; }
        const tc = t > 0 && S.tools[t - 1] && GFX.showColors !== false ? hex(toolColor(S.tools[t - 1])) : null;
        const base = tc ? raw.map((v, q) => v * 0.55 + tc[q] * 0.45) : raw;
        const zl = h[(j * nx + Math.max(0, i - 1)) * 2], zr = h[(j * nx + Math.min(nx - 1, i + 1)) * 2];
        const zd = h[(Math.max(0, j - 1) * nx + i) * 2], zu = h[(Math.min(ny - 1, j + 1) * nx + i) * 2];
        const gx = (zr - zl) / (2 * stock.cx), gy = (zu - zd) / (2 * stock.cy), nl = Math.hypot(gx, gy, 1);
        const shade = Math.max(0.25, (-gx * L[0] - gy * L[1] + L[2]) / nl);
        const depth = 0.35 + 0.65 * Math.max(0, z) / Hs;
        const f = Math.min(1.15, shade * 1.2) * depth;
        data[p] = base[0] * 255 * f; data[p + 1] = base[1] * 255 * f; data[p + 2] = base[2] * 255 * f; data[p + 3] = 255;
      }
      offCtx.putImageData(img, 0, 0, i0, ny - 1 - j1, i1 - i0 + 1, j1 - j0 + 1);
      // Seitenansichten je Spalte (Blick von vorn) bzw. je Zeile (Blick von rechts), Tiefe q = 0 ist dem Betrachter am nächsten:
      // Kanten liegen an den Grenzen von Umriss (höchste Stelle), Vorderfläche und verdeckten Ausschnitten
      // (Höhen, an denen hinter höherem Material Werkstoff fehlt). Werden die Grenzen benachbarter Spalten
      // verbunden, entstehen auch schräge und runde Kanten (Senkungen, Fasen, Radien).
      const levels = (n, at) => {
        // jede verdeckte Vertiefung (zusammenhängende Zellen hinter höherem Material) einzeln: [tiefste Stelle, Höhe davor]
        let rm = -1, top = 0, cav = null; const iv = [];
        const f0 = at(0);
        for (let q = 0; q < n; q++) {
          const z = at(q);
          if (rm > z + 0.05) { if (cav) cav[0] = Math.min(cav[0], z); else cav = [z, rm]; }
          else if (cav) { iv.push(cav); cav = null; }
          if (z > rm) rm = z; if (z > top) top = z;
        }
        if (cav) iv.push(cav);
        iv.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const m = []; for (const v of iv) { const l = m[m.length - 1]; if (l && Math.abs(v[0] - l[0]) < 0.05 && Math.abs(v[1] - l[1]) < 0.05) continue; m.push(v); }
        const T = [];   // { z, k: Art (a Umriss, f Vorderfläche, c verdeckt), t: 0 unten / 1 oben }
        T.push({ z: top, k: 'a', t: 1 });
        if (f0 < top - 0.05) T.push({ z: f0, k: 'f', t: 1 });
        for (const v of m) if (v[1] - v[0] >= 0.1) { if (v[0] > 0.05) T.push({ z: v[0], k: 'c', t: 0 }); if (v[1] < top - 0.05) T.push({ z: v[1], k: 'c', t: 1 }); }
        T.top = top; return T;
      };
      for (let i = i0; i <= i1; i++) levX[i] = levels(ny, q => h[(q * nx + i) * 2]);
      for (let j = j0; j <= j1; j++) levY[j] = levels(nx, q => h[(j * nx + (nx - 1 - q)) * 2]);
      // senkrechte Kanten zwischen zwei Spalten: Höhensprünge, sichtbar oder verdeckt (davor höheres Material)
      const merge = iv => { iv.sort((a, b) => a[0] - b[0]); const o = []; for (const v of iv) { const l = o[o.length - 1]; if (l && v[0] <= l[1] + 0.05) { l[1] = Math.max(l[1], v[1]); l[2] += v[2] || 1; } else o.push([v[0], v[1], v[2] || 1]); } return o; };
      // Nur zusammenhängende Sprünge über mehrere Zellen zählen als Kante (Treppen runder Konturen fallen weg)
      const walls = (n, hA, hB) => {
        const vis = [], hid = []; let front = -1, run = [];
        const flush = () => { if (run.length >= 4) for (const r of run) (r[2] ? vis : hid).push([r[0], r[1], 1]); run = []; };
        for (let q = 0; q < n; q++) {
          const a = hA(q), b = hB(q), lo = Math.min(a, b), hi = Math.max(a, b);
          if (hi - lo >= 0.6) {
            if (front <= lo + 0.05) run.push([lo, hi, true]);
            else if (front >= hi - 0.05) run.push([lo, hi, false]);
            else { run.push([lo, front, false]); run.push([front, hi, true]); }
          } else flush();
          if (a > front) front = a; if (b > front) front = b;
        }
        flush();
        return { vis: merge(vis), hid: merge(hid) };
      };
      const hX = (i, q) => (i < 0 || i >= nx ? 0 : h[(q * nx + i) * 2]);
      for (let b = i0; b <= i1 + 1; b++) wallX[b] = walls(ny, q => hX(b - 1, q), q => hX(b, q));
      const hY = (j, q) => (j < 0 || j >= ny ? 0 : h[(j * nx + (nx - 1 - q)) * 2]);
      for (let b = j0; b <= j1 + 1; b++) wallY[b] = walls(nx, q => hY(b - 1, q), q => hY(b, q));
      stock.dirty = null; full = false;
    }
    const lbl = (t, x, y) => { ctx.fillStyle = cols.faint || cols.muted; ctx.font = '600 10.5px "IBM Plex Sans", sans-serif'; ctx.fillText(t.toUpperCase().split('').join(' '), x, y); };
    const PC = { G0: '#e6474d', G1: '#12b887', G2: '#4dabf7', G3: '#8c80fa', WZW: '#9aa1a9' };
    const draw = cs => {
      const dpr = Math.min(2, window.devicePixelRatio || 1), Lo = lay(), W = Lo.W, H = Lo.H;
      if (c2.width !== Math.round(W * dpr) || c2.height !== Math.round(H * dpr)) { c2.width = Math.round(W * dpr); c2.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = cols.bg || '#1a1f24'; ctx.fillRect(0, 0, W, H);
      if (!stock) return;
      paint();
      const s = ST();
      const X = x => (x - view.cx) * view.s + Lo.leftW / 2, Y = y => Lo.topH / 2 + 12 - (y - view.cy) * view.s;
      const tool = cs.tool >= 0 ? S.tools[cs.tool] : null, p = cs.pos;
      const tcol = tool ? toolColor(tool) : cols.muted;
      const inMat = p.z < s.H;
      const wOn = GFX.showWks !== false && cs.m && cs.m.frame && (cs.m.zp !== 'G53' || cs.m.frame.shifted);
      const poly = (pts, map) => { ctx.beginPath(); pts.forEach((q, i) => { const [a, b] = map(q); if (i) ctx.lineTo(a, b); else ctx.moveTo(a, b); }); ctx.stroke(); };
      const paths = map => {
        if (!GFX.showPath || !SIM.res) return;
        ctx.lineWidth = 1.4;
        for (const m of SIM.res.moves) {
          if (m.len < 1e-9) continue;
          ctx.globalAlpha = m.t1 <= SIM.T + 1e-6 ? 1 : 0.3;
          ctx.strokeStyle = PC[m.kind] || PC.G1;
          ctx.setLineDash(m.kind === 'G0' || m.kind === 'WZW' ? [5, 4] : []);
          poly(m.pts, map);
        }
        ctx.globalAlpha = 1; ctx.setLineDash([]);
      };

      /* --- Draufsicht --- */
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, Lo.leftW, Lo.topH); ctx.clip();
      ctx.fillStyle = cols.top; ctx.fillRect(X(s.x0), Y(s.y0 + s.B), s.L * view.s, s.B * view.s);
      ctx.imageSmoothingEnabled = false;
      if (off) ctx.drawImage(off, X(s.x0), Y(s.y0 + s.B), s.L * view.s, s.B * view.s);
      ctx.lineWidth = 1; ctx.strokeStyle = cols.line; ctx.strokeRect(X(s.x0) + .5, Y(s.y0 + s.B) + .5, s.L * view.s - 1, s.B * view.s - 1);
      paths(q => [X(q.x), Y(q.y)]);
      if (GFX.showContour && SIM.res && SIM.res.contours) {
        for (const [c, w] of [['#1c232b', 4.5], ['#f5b700', 2.5]]) {
          ctx.lineWidth = w; ctx.strokeStyle = c;
          for (const k of SIM.res.contours) for (const e of k.els) poly(e.pts, q => [X(q.x), Y(q.y)]);
        }
      }
      const axes = (x, y, label, c, f) => {
        const L = 22;
        const ph = f ? f.phi * Math.PI / 180 : 0, mx = f ? f.mx : 1, my = f ? f.my : 1;
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ee6262'; ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x) + L * Math.cos(ph) * mx, Y(y) - L * Math.sin(ph) * mx); ctx.stroke();
        ctx.strokeStyle = '#46b862'; ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x) - L * Math.sin(ph) * my, Y(y) - L * Math.cos(ph) * my); ctx.stroke();
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(x), Y(y), 4, 0, 7); ctx.fill();
        ctx.font = '600 11px "IBM Plex Mono", monospace'; ctx.fillStyle = cols.ink; ctx.fillText(label, X(x) - 14, Y(y) + 14);
      };
      if (GFX.showWks !== false) axes(MO.x, MO.y, 'M', '#8f98a2');
      if (wOn) axes(cs.m.frame.ox, cs.m.frame.oy, 'W', cols.accent, cs.m.frame);
      { const r = tool ? Math.max(tool.D / 2 * view.s, 3) : 6;
        ctx.lineWidth = 2; ctx.setLineDash(inMat ? [] : [4, 3]);
        ctx.fillStyle = tool ? tcol + (inMat ? '80' : '33') : 'rgba(143,152,162,.25)'; ctx.strokeStyle = tcol;
        ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        { const ax = cs.m && cs.m.frame && cs.m.frame.axis;   // geschwenkt: Werkzeugachse in der Draufsicht
          if (ax && tool && Math.hypot(ax[0], ax[1]) > 1e-6) { const Lk = Math.max(tool.L || 50, (tool.lc || 20) + 5); ctx.lineWidth = Math.max(2, r * 1.2); ctx.strokeStyle = tcol + '55'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(X(p.x), Y(p.y)); ctx.lineTo(X(p.x + ax[0] * Lk), Y(p.y + ax[1] * Lk)); ctx.stroke(); ctx.lineCap = 'butt'; } }
        ctx.lineWidth = 1; ctx.strokeStyle = cols.ink;
        ctx.beginPath(); ctx.moveTo(X(p.x) - 4, Y(p.y)); ctx.lineTo(X(p.x) + 4, Y(p.y)); ctx.moveTo(X(p.x), Y(p.y) - 4); ctx.lineTo(X(p.x), Y(p.y) + 4); ctx.stroke(); }
      ctx.restore();
      lbl('Draufsicht', 12, 62);
      if (!Lo.sides) return;

      /* --- Seitenansichten: vorn (X-Z) unter der Draufsicht, rechts (Y-Z) neben der Draufsicht --- */
      ctx.fillStyle = cols.sep; ctx.fillRect(0, Lo.topH, Lo.leftW, 1); ctx.fillRect(Lo.leftW, 0, 1, Lo.topH + 1);
      const zTop = Lo.frontY + Math.max(40, Lo.frontH * 0.42);
      const Z = z => zTop - (z - s.H) * view.s;
      const Zx = z => Lo.leftW + ZOFF - (z - s.H) * view.s;   // rechts: Oberseite zur Draufsicht hin, Z+ nach links
      const elev = (o) => {
        // o.P(a, z) → Bildschirm; a = Koordinate entlang der Ansicht (X bzw. Y), z = Höhe über Rohteilunterseite
        const P = o.P, L2 = (a1, z1, a2, z2) => { const [x1, y1] = P(a1, z1), [x2, y2] = P(a2, z2); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); };
        const poly = pts => { ctx.beginPath(); pts.forEach(([a, z], i) => { const [x, y] = P(a, z); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); };
        ctx.save(); ctx.beginPath(); ctx.rect(...o.clip); ctx.clip();
        const cw = o.len / o.n, ex = i => o.a0 + i * cw, xc = i => o.a0 + (i + 0.5) * cw;
        const lev = o.lev;
        if (lev && lev[0]) {
          // Umriss (höchste Stelle je Spalte) als Fläche
          const pts = [[o.a0, 0]];
          for (let i = 0; i < o.n; i++) { const t = lev[i] ? lev[i].top : s.H; pts.push([ex(i), t], [ex(i + 1), t]); }
          pts.push([o.a0 + o.len, 0]); poly(pts);
          ctx.fillStyle = cols.fill; ctx.fill();
          // Kanten sammeln: Grenzen benachbarter Spalten verbinden (waagerecht, schräg oder rund)
          const segs = [];   // [a1, z1, a2, z2, sichtbar]
          const tol = 2.5 * cw;
          const usedL = lev.map(T => (T ? T.map(() => false) : null));
          for (let i = 0; i < o.n; i++) {
            const A = lev[i], B = lev[i + 1]; if (!A) continue;
            const usedR = B ? B.map(() => false) : null;
            A.forEach((pt, a) => {
              let best = -1, bd = tol;
              if (B) B.forEach((qt, b) => { if (!usedR[b] && qt.k === pt.k && qt.t === pt.t) { const d = Math.abs(qt.z - pt.z); if (d <= bd) { bd = d; best = b; } } });
              const vis = pt.k !== 'c';
              if (best >= 0) { usedR[best] = true; usedL[i + 1][best] = true; segs.push([xc(i), pt.z, xc(i + 1), B[best].z, vis]); }
              else segs.push([xc(i), pt.z, ex(i + 1), pt.z, vis]);
              if (!usedL[i][a]) segs.push([ex(i), pt.z, xc(i), pt.z, vis]);
            });
          }
          segs.push([o.a0, 0, o.a0 + o.len, 0, true]);
          // Bei runden Konturen liegen mehrere Sprünge nebeneinander: nur den stärksten (längsten) behalten
          const strongest = (i, v, key) => {
            for (let d = -3; d <= 3; d++) {
              const w = d && o.wall[i + d]; if (!w) continue;
              for (const u of w[key]) { const ov = Math.min(u[1], v[1]) - Math.max(u[0], v[0]); if (ov >= 0.7 * (v[1] - v[0]) && (u[2] > v[2] || (u[2] === v[2] && d < 0))) return false; }
            }
            return true;
          };
          for (let i = 0; i <= o.n; i++) {
            const w = o.wall[i]; if (!w) continue;
            for (const v of w.hid) if (strongest(i, v, 'hid')) segs.push([ex(i), v[0], ex(i), v[1], false]);
            for (const v of w.vis) if (strongest(i, v, 'vis')) segs.push([ex(i), v[0], ex(i), v[1], true]);
          }
          ctx.lineCap = 'butt';
          for (const vis of [false, true]) {
            ctx.setLineDash(vis ? [] : [4, 3]); ctx.lineWidth = vis ? 1.4 : 1;
            ctx.strokeStyle = vis ? cols.edge : cols.hidden;
            if (vis) {
              ctx.beginPath();
              for (const g of segs) if (g[4]) L2(g[0], g[1], g[2], g[3]);
              ctx.stroke();
            } else {
              // verdeckte Kanten bestehen aus vielen kurzen Stücken: das Strichmuster am Bildschirmort ausrichten,
              // damit aneinanderstoßende Stücke eine durchgehende Strichlinie ergeben
              for (const g of segs) {
                if (g[4]) continue;
                const [x1, y1] = P(g[0], g[1]), [x2, y2] = P(g[2], g[3]), dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy);
                if (l < 1e-6) continue;
                ctx.lineDashOffset = -((x1 * dx + y1 * dy) / l);
                ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
              }
              ctx.lineDashOffset = 0;
            }
          }
          ctx.setLineDash([]);
        }
        paths(q => P(o.pick(q), q.z));
        if (tool) {
          const r = tool.D / 2, x = o.pa, z = Math.min(p.z, o.zMax), lc = tool.lc || 20, Lk = Math.max(tool.L || 50, lc + 5);
          const tp = tool.type, ang = (tool.angle || 118) * Math.PI / 360;
          const tipH = tp === 'drill' || tp === 'center' ? r / Math.tan(ang) : tp === 'chamfer' ? (r - (tool.tipD || 0) / 2) / Math.tan(ang) : 0;
          const pts = [];
          if (tp === 'ball') { for (let k = 0; k <= 16; k++) { const t = Math.PI + Math.PI * k / 16; pts.push([x + r * Math.cos(t), z + r + r * Math.sin(t)]); } }
          else if (tipH > 0) { const t2 = tp === 'chamfer' ? (tool.tipD || 0) / 2 : 0; pts.push([x - r, z + tipH], [x - t2, z], [x + t2, z], [x + r, z + tipH]); }
          else pts.push([x - r, z], [x + r, z]);
          pts.push([x + r, z + lc], [x - r, z + lc]);
          // geschwenktes Werkzeug (G15/G16): Umriss entlang der projizierten Werkzeugachse kippen
          const ax = cs.m && cs.m.frame && cs.m.frame.axis;
          let tw = q => q;
          if (ax) {
            const nA = o.pick({ x: ax[0], y: ax[1], z: 0 }), nZ = ax[2], pl = Math.hypot(nA, nZ) || 1, pA = nZ / pl, pZ = -nA / pl;
            tw = ([a, zz]) => { const u = a - x, hh = zz - z; return [x + hh * nA + u * pA, z + hh * nZ + u * pZ]; };
          }
          poly(pts.map(tw)); ctx.fillStyle = tcol + (inMat ? 'cc' : '99'); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = tcol; ctx.stroke();
          const rs = Math.min(r, Math.max(r * 0.8, 3));
          poly([[x - rs, z + lc], [x + rs, z + lc], [x + rs, z + Lk], [x - rs, z + Lk]].map(tw)); ctx.fillStyle = '#c7ccd3'; ctx.fill();
        }
        if (wOn) {
          const wa = o.wa, wzz = cs.m.frame.oz !== undefined ? cs.m.frame.oz : s.H;
          const [wx, wy] = P(wa, wzz), [ax, ay] = P(wa + 1, wzz), [zx, zy] = P(wa, wzz + 1);
          const n = (dx, dy) => { const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
          const da = n(ax - wx, ay - wy), dz = n(zx - wx, zy - wy);
          ctx.lineWidth = 2;
          ctx.strokeStyle = o.hc; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + da[0] * 22, wy + da[1] * 22); ctx.stroke();
          ctx.strokeStyle = '#5b9cf0'; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + dz[0] * 22, wy + dz[1] * 22); ctx.stroke();
          ctx.fillStyle = cols.accent; ctx.beginPath(); ctx.arc(wx, wy, 4, 0, 7); ctx.fill();
          ctx.font = '600 11px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
          ctx.fillStyle = '#5b9cf0'; ctx.fillText('Z+', wx + dz[0] * 34, wy + dz[1] * 34 + 4);
          ctx.fillStyle = o.hc; ctx.fillText(o.hn, wx + da[0] * 34, wy + da[1] * 34 + 4);
          ctx.textAlign = 'start';
        }
        ctx.restore();
      };
      elev({ clip: [0, Lo.frontY, Lo.leftW, Lo.frontH], P: (a, z) => [X(a), Z(z)], a0: s.x0, len: s.L, lev: levX, wall: wallX, n: stock.nx,
        pa: p.x, pick: q => q.x, wa: wOn ? cs.m.frame.ox : 0, hc: '#ee6262', hn: 'X+', zMax: s.H + (zTop - Lo.frontY - 26) / view.s });
      elev({ clip: [Lo.leftW + 1, 0, Lo.sideW, Lo.topH], P: (a, z) => [Zx(z), Y(a)], a0: s.y0, len: s.B, lev: levY, wall: wallY, n: stock.ny,
        pa: p.y, pick: q => q.y, wa: wOn ? cs.m.frame.oy : 0, hc: '#46b862', hn: 'Y+', zMax: s.H + (ZOFF - 26) / view.s });
      lbl('Ansicht von vorn', 12, Lo.frontY + 18); lbl('Ansicht von rechts', Lo.leftW + 12, 62);
    };
    let drag = null;
    c2.addEventListener('contextmenu', e => e.preventDefault());
    c2.addEventListener('pointerdown', e => { c2.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY }; });
    c2.addEventListener('pointermove', e => {
      if (!drag) return;
      view.cx -= (e.clientX - drag.x) / view.s; view.cy += (e.clientY - drag.y) / view.s;
      drag = { x: e.clientX, y: e.clientY }; GFX.dirty = true;
    });
    const end = () => { drag = null; };
    c2.addEventListener('pointerup', end); c2.addEventListener('pointercancel', end);
    c2.addEventListener('wheel', e => {
      e.preventDefault();
      const r = c2.getBoundingClientRect(), Lo = lay(), mx = e.clientX - r.left - Lo.leftW / 2, my = e.clientY - r.top - (Lo.topH / 2 + 12);
      const wx = view.cx + mx / view.s, wy = view.cy - my / view.s;
      view.s = Math.max(0.2, Math.min(80, view.s * Math.exp(-e.deltaY * 0.0012)));
      view.cx = wx - mx / view.s; view.cy = wy + my / view.s; GFX.dirty = true;
    }, { passive: false });
    new ResizeObserver(() => { GFX.dirty = true; }).observe(c2);
    return { buildStock, fit, draw, readCols, invalidate() { full = true; } };
  }

  // Ausweichlösung: ohne WebGPU läuft nur die 2D-Simulation
  const GPUHINT = 'Die 3D-Ansicht braucht WebGPU – z. B. aktuelles Chrome oder Edge, Safari ab Version 26 oder Firefox ab Version 141 (Windows). Unter Linux und auf älteren Geräten fehlt es oft noch.';
  function init2D(reason) {
    const c2 = canvas.cloneNode(false); canvas.replaceWith(c2); canvas = c2;
    $('noGLWhy').textContent = (reason ? `Grund: ${reason}. ` : '') + GPUHINT;
    $('noGL').hidden = false;
    $('noGLClose').addEventListener('click', () => { $('noGL').hidden = true; });
    document.querySelectorAll('[data-view="iso"],[data-view="front"],[data-view="right"],#btnOrtho').forEach(b => { b.hidden = true; });
    if ($('lblW')) { $('lblW').remove(); $('lblM').remove(); }
    ['lblWX', 'lblWY', 'lblWZ'].forEach(id => { $(id).hidden = true; });
    $('dimSw').hidden = true; $('btnSides').hidden = false;
    if ($('gl2d')) $('gl2d').hidden = true;
    const R = make2D(c2);
    GFX.buildStock = R.buildStock; GFX.fit = R.fit; GFX.draw = R.draw; GFX.readTheme = R.readCols;
    if (stock) R.buildStock();
    document.querySelectorAll('[data-view="top"]').forEach(b => b.addEventListener('click', () => GFX.fit()));
  }

  /* ---------- Umschalten 3D / 2D ---------- */
  let VIEW2D = false;
  let R2 = null;
  // 3D nicht möglich (nachträglich): bei 2D bleiben, Umschalter ausblenden
  function fallback2D(reason) {
    $('noGLWhy').textContent = (reason ? `Grund: ${reason}. ` : '') + GPUHINT;
    $('noGL').hidden = false;
    $('noGLClose').onclick = () => { $('noGL').hidden = true; };
    setDim('2d'); $('dimSw').hidden = true;
  }
  if (!navigator.gpu) init2D('Dieser Browser stellt kein WebGPU bereit');
  else {
    R2 = make2D($('gl2d'));
    GFX.buildStock = () => { G3.buildStock(); R2.buildStock(); };
    GFX.fit = whole => { G3.fit(whole); R2.fit(); };
    GFX.draw = cs => (VIEW2D ? R2.draw(cs) : G3.draw(cs));
    GFX.fit2D = R2.fit;
    document.querySelectorAll('[data-view="top"]').forEach(b => b.addEventListener('click', () => { if (VIEW2D) R2.fit(); }));
    (async () => {
      try {
        const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
        if (!adapter) throw new Error('kein passender Grafikadapter gefunden');
        const device = await adapter.requestDevice();
        const gctx = canvas.getContext('webgpu');
        if (!gctx) throw new Error('WebGPU-Zeichenfläche nicht verfügbar');
        device.lost.then(info => { if (info.reason !== 'destroyed') fallback2D('Der Grafikkontext ist abgestürzt'); });
        device.addEventListener('uncapturederror', ev => console.error('WebGPU:', ev.error && ev.error.message));
        setup3D(device, gctx);
        if (stock) GFX.buildFixture();
        if (SIM.res) GFX.buildPath();
        G3.fit(true); GFX.dirty = true;
      } catch (e) { console.error(e); fallback2D('3D konnte nicht gestartet werden (' + String(e.message || e).slice(0, 120) + ')'); }
    })();
  }
  const ONLY3D = '#partBar,#btnCabin,[data-view="iso"],[data-view="front"],[data-view="right"],#btnOrtho,#btnMachine,#btnTable,#btnChips,#btnCool,#vsecFx';
  const hid3 = new Map();
  function setDim(d) {
    if (!R2) return;
    const two = d === '2d';
    if (two === VIEW2D) { syncDim(); return; }
    VIEW2D = two;
    canvas.hidden = two; $('gl2d').hidden = !two;
    for (const b of document.querySelectorAll(ONLY3D)) {
      if (two) { hid3.set(b, b.hidden); b.hidden = true; } else if (hid3.has(b)) b.hidden = hid3.get(b);
    }
    $('btnSides').hidden = !two;
    if (two) { ['lblW', 'lblM', 'lblWX', 'lblWY', 'lblWZ'].forEach(id => { if ($(id)) $(id).hidden = true; }); R2.invalidate(); R2.fit(); }
    else if (stock) stock.dirty = { i0: 0, j0: 0, i1: stock.nx - 1, j1: stock.ny - 1 };
    syncDim(); GFX.dirty = true;
  }
  function syncDim() { for (const b of document.querySelectorAll('#dimSw [data-dim]')) b.setAttribute('aria-pressed', String((b.dataset.dim === '2d') === VIEW2D)); }
  $('dimSw').addEventListener('click', e => { const b = e.target.closest('[data-dim]'); if (b) setDim(b.dataset.dim); });
  syncDim();
  function setup3D(device, gctx) {
    const format = navigator.gpu.getPreferredCanvasFormat();
    // Testbetrieb (window.PAL_OFFSCREEN): nur in eine eigene Textur zeichnen und per GFX.capture auslesen
    const OFF = !!window.PAL_OFFSCREEN;
    if (!OFF) gctx.configure({ device, format, alphaMode: 'opaque' });
    const SAMPLES = 4;
    const BU = GPUBufferUsage;

    /* --- Render-Ziele (Kantenglättung 4×, Tiefenpuffer) --- */
    let msTex = null, depthTex = null, msView = null, depthView = null, texW = 0, texH = 0;
    function targets() {
      if (canvas.width === texW && canvas.height === texH && msTex) return;
      if (msTex) msTex.destroy(); if (depthTex) depthTex.destroy();
      texW = canvas.width; texH = canvas.height;
      msTex = device.createTexture({ size: [texW, texH], sampleCount: SAMPLES, format, usage: GPUTextureUsage.RENDER_ATTACHMENT });
      depthTex = device.createTexture({ size: [texW, texH], sampleCount: SAMPLES, format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT });
      msView = msTex.createView(); depthView = depthTex.createView();
    }

    /* --- Uniform-Ringpuffer: je Zeichenaufruf ein Block (dynamischer Offset) --- */
    const UB_SIZE = 512 * 1024, SLOT = 256, BIG = 1024;
    const ubuf = device.createBuffer({ size: UB_SIZE, usage: BU.UNIFORM | BU.COPY_DST });
    const ustage = new Float32Array(UB_SIZE / 4); let uoff = 0;
    function uput(arr, size = SLOT) {
      if (uoff + size > UB_SIZE) return UB_SIZE - BIG;   // (praktisch nie: über 2000 Zeichenaufrufe)
      const o = uoff; ustage.set(arr, o / 4); uoff += size; return o;
    }
    const bgl = (size) => device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: size } }] });
    const layS = bgl(SLOT), layB = bgl(BIG);
    const bgS = device.createBindGroup({ layout: layS, entries: [{ binding: 0, resource: { buffer: ubuf, size: SLOT } }] });
    const bgB = device.createBindGroup({ layout: layB, entries: [{ binding: 0, resource: { buffer: ubuf, size: BIG } }] });
    const plS = device.createPipelineLayout({ bindGroupLayouts: [layS] }), plB = device.createPipelineLayout({ bindGroupLayouts: [layB] });

    const LIGHT = `
      fn shade(n: vec3f, V: vec3f, c: vec3f, amb0: f32, dk: f32, spw: f32, spk: f32) -> vec3f {
        let L1 = normalize(vec3f(0.35, -0.55, 0.9)); let L2 = normalize(vec3f(-0.6, 0.45, 0.35));
        let d = max(dot(n, L1), 0.0) * dk + max(dot(n, L2), 0.0) * 0.24;
        let H = normalize(L1 + V); let sp = pow(max(dot(n, H), 0.0), spw) * spk;
        return c * (amb0 + d) + vec3f(sp);
      }`;
    const blendA = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
    const mkPipe = (layout, code, buffers, o = {}) => device.createRenderPipeline({
      layout,
      vertex: { module: device.createShaderModule({ code }), entryPoint: 'vs', buffers },
      fragment: { module: device.createShaderModule({ code }), entryPoint: 'fs', targets: [o.blend ? { format, blend: blendA } : { format }] },
      primitive: { topology: o.topology || 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: o.depthWrite !== false, depthCompare: o.depthCompare || 'less' },
      multisample: { count: SAMPLES }
    });
    const V3 = loc => ({ arrayStride: 12, attributes: [{ shaderLocation: loc, offset: 0, format: 'float32x3' }] });

    /* --- Netze (Maschine, Werkzeug, Achsenpfeile) --- */
    const MESH = `
      struct U { vp: mat4x4f, eye: vec4f, off: vec4f, p0: vec4f, m0: vec4f, m1: vec4f, m2: vec4f };
      @group(0) @binding(0) var<uniform> u: U;
      fn mp(p: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, p) + u.m0.w, dot(u.m1.xyz, p) + u.m1.w, dot(u.m2.xyz, p) + u.m2.w); }
      fn mn(n: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, n), dot(u.m1.xyz, n), dot(u.m2.xyz, n)); }
      struct VO { @builtin(position) pos: vec4f, @location(0) n: vec3f, @location(1) c: vec3f, @location(2) w: vec3f };
      @vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f) -> VO {
        var o: VO; o.w = mp(p) + u.off.xyz; o.pos = u.vp * vec4f(o.w, 1.0); o.n = mn(n); o.c = c; return o;
      }
      ${LIGHT}
      @fragment fn fs(i: VO) -> @location(0) vec4f {
        let n = normalize(i.n); let V = normalize(u.eye.xyz - i.w);
        return vec4f(shade(n, V, i.c, 0.3, 0.7, 32.0, 0.4), u.off.w);
      }`;
    const meshBufs = [V3(0), V3(1), V3(2)];
    const meshPipe = mkPipe(plS, MESH, meshBufs);
    const meshPipeT = mkPipe(plS, MESH, meshBufs, { blend: true, depthWrite: false, depthCompare: 'always' });
    const meshPipeG = mkPipe(plS, MESH, meshBufs, { blend: true, depthWrite: false, depthCompare: 'less' });   // Glas, durchsichtige Kabine
    const gbuf = (arr, usage = BU.VERTEX) => {
      const size = Math.ceil(arr.byteLength / 4) * 4;
      const b = device.createBuffer({ size: Math.max(16, size), usage: usage | BU.COPY_DST });
      if (size) {
        let src = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
        if (size !== arr.byteLength) { const t = new Uint8Array(size); t.set(src); src = t; }
        device.queue.writeBuffer(b, 0, src);
      }
      return b;
    };
    function makeMesh(pos, nor, col) {
      return { bufs: [gbuf(new Float32Array(pos)), gbuf(new Float32Array(nor)), gbuf(new Float32Array(col))], count: pos.length / 3 };
    }
    const freeMesh = m => { if (m) for (const b of m.bufs) b.destroy(); };

    /* --- 3D-Materialmodell: Oberfläche aus dem Volumenmodell, mit Gewindegängen --- */
    const VOX = `
      struct U { vp: mat4x4f, eye: vec4f, off: vec4f, p0: vec4f, m0: vec4f, m1: vec4f, m2: vec4f, hole: array<vec4f, 24>, hz: array<vec4f, 24> };
      @group(0) @binding(0) var<uniform> u: U;
      fn mp(p: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, p) + u.m0.w, dot(u.m1.xyz, p) + u.m1.w, dot(u.m2.xyz, p) + u.m2.w); }
      fn mn(n: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, n), dot(u.m1.xyz, n), dot(u.m2.xyz, n)); }
      struct VO { @builtin(position) pos: vec4f, @location(0) n: vec3f, @location(1) c: vec3f, @location(2) w: vec3f, @location(3) l: vec3f };
      @vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec4f) -> VO {
        var o: VO; o.w = mp(p) + u.off.xyz; o.pos = u.vp * vec4f(o.w, 1.0); o.n = mn(n); o.c = c.rgb; o.l = p; return o;
      }
      ${LIGHT}
      @fragment fn fs(i: VO) -> @location(0) vec4f {
        var base = i.c; var spk = 1.0;
        let q = i.l;
        let hn = i32(u.p0.x);
        for (var k = 0; k < 24; k++) {
          if (k >= hn) { break; }
          let h = u.hole[k]; let hz = u.hz[k].xy;
          let dv = q.xy - h.xy; let rr = length(dv);
          if (rr > h.z * 0.7 && rr < h.z * 1.18 && q.z >= hz.x - 0.05 && q.z <= min(hz.y, u.p0.y) + 0.02) {
            let ph = (q.z - atan2(dv.y, dv.x) / 6.2831853 * h.w) / abs(h.w);
            let ridge = smoothstep(0.15, 0.85, abs(fract(ph) - 0.5) * 2.0);
            base = base * mix(0.55, 1.18, ridge); spk = spk * ridge;
          }
        }
        let vn = normalize(i.n);
        var fn0 = normalize(cross(dpdx(i.w), dpdy(i.w)));
        if (dot(fn0, vn) < 0.0) { fn0 = -fn0; }
        let n = select(vn, fn0, dot(fn0, vn) < 0.88);
        let V = normalize(u.eye.xyz - i.w);
        return vec4f(shade(n, V, base, 0.26 + 0.1 * n.z, 0.72, 48.0, 0.25 * spk), 1.0);
      }`;
    const voxPipe = mkPipe(plB, VOX, [V3(0), V3(1), { arrayStride: 4, attributes: [{ shaderLocation: 2, offset: 0, format: 'unorm8x4' }] }]);

    /* --- Linien (Werkzeugbahn, Kontur, Maschinenachsen) --- */
    const LINE = `
      struct U { vp: mat4x4f, eye: vec4f, off: vec4f, p0: vec4f, m0: vec4f, m1: vec4f, m2: vec4f };
      @group(0) @binding(0) var<uniform> u: U;
      fn mp(p: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, p) + u.m0.w, dot(u.m1.xyz, p) + u.m1.w, dot(u.m2.xyz, p) + u.m2.w); }
      fn mn(n: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, n), dot(u.m1.xyz, n), dot(u.m2.xyz, n)); }
      struct VO { @builtin(position) pos: vec4f, @location(0) c: vec4f };
      @vertex fn vs(@location(0) p: vec3f, @location(1) c: vec4f, @location(2) t: f32) -> VO {
        var o: VO; o.pos = u.vp * vec4f(mp(p) + u.off.xyz, 1.0);
        o.pos.z = o.pos.z - 0.0004 * o.pos.w;
        let done = t <= u.p0.x + 1e-4;
        let a = select(select(0.45, 1.0, done), 0.16, u.p0.y > 0.5);
        o.c = vec4f(c.rgb, c.a * a); return o;
      }
      @fragment fn fs(i: VO) -> @location(0) vec4f { return i.c; }`;
    const lineBufs = [{ arrayStride: 32, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x4' }, { shaderLocation: 2, offset: 28, format: 'float32' }] }];
    const linePipeA = mkPipe(plS, LINE, lineBufs, { topology: 'line-list', blend: true, depthWrite: false, depthCompare: 'always' });
    const linePipeD = mkPipe(plS, LINE, lineBufs, { topology: 'line-list', blend: true, depthWrite: false, depthCompare: 'less' });
    const lineBuf = data => (data.length ? { buf: gbuf(new Float32Array(data)), count: data.length / 8 } : null);

    /* --- Punkte (Späne, Kühlmittel) als kleine Scheiben --- */
    const PTS = `
      struct U { vp: mat4x4f, eye: vec4f, off: vec4f, p0: vec4f, m0: vec4f, m1: vec4f, m2: vec4f };
      @group(0) @binding(0) var<uniform> u: U;
      fn mp(p: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, p) + u.m0.w, dot(u.m1.xyz, p) + u.m1.w, dot(u.m2.xyz, p) + u.m2.w); }
      fn mn(n: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, n), dot(u.m1.xyz, n), dot(u.m2.xyz, n)); }
      struct VO { @builtin(position) pos: vec4f, @location(0) c: vec4f, @location(1) q: vec2f };
      @vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) p: vec3f, @location(1) c: vec4f, @location(2) s: f32) -> VO {
        var o: VO;
        let corner = vec2f(select(-1.0, 1.0, (vi & 1u) == 1u), select(-1.0, 1.0, (vi & 2u) == 2u));
        var cp = u.vp * vec4f(mp(p) + u.off.xyz, 1.0);
        let px = clamp(s * u.p0.x / cp.w, 1.5, 16.0);
        cp = vec4f(cp.xy + corner * px / vec2f(u.p0.y, u.p0.z) * cp.w, cp.z, cp.w);
        o.pos = cp; o.c = c; o.q = corner; return o;
      }
      @fragment fn fs(i: VO) -> @location(0) vec4f {
        let r = dot(i.q, i.q); if (r > 1.0) { discard; }
        return vec4f(i.c.rgb * (1.05 - 0.35 * r), i.c.a);
      }`;
    const ptBufs = [{ arrayStride: 32, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x4' }, { shaderLocation: 2, offset: 28, format: 'float32' }] }];
    const ptPipe = mkPipe(plS, PTS, ptBufs, { topology: 'triangle-strip' });
    const ptPipeT = mkPipe(plS, PTS, ptBufs, { topology: 'triangle-strip', blend: true, depthWrite: false });

    /* --- Kamera-Matrizen (GL-Konvention, für WebGPU auf Tiefe 0…1 umgerechnet) --- */
    let VP = null, VPg = null;
    const ZFIX = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.5, 0, 0, 0, 0.5, 1]);
    // Uniform-Block für einen Zeichenaufruf: vp, eye, off(xyz, w), p0
    // Lage eines Bauteils (3×4: Drehung + Verschiebung), z. B. Schwenktisch oder Schwenkkopf
    const M_ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    let MODEL = M_ID;
    const ublock = (off, w = 1, p0 = [0, 0, 0, 0], extra = null, size = SLOT) => {
      const a = new Float32Array(size / 4);
      a.set(VPg, 0); a.set(eyeV, 16); a[20] = off[0]; a[21] = off[1]; a[22] = off[2]; a[23] = w; a.set(p0, 24); a.set(MODEL, 28);
      if (extra) a.set(extra, 40);
      return uput(a, size);
    };
    // Hilfen für 3×4-Lagen: Drehung um eine Achse durch einen Punkt, Verkettung, Punkt abbilden
    const rotM = (axis, ang, piv) => {
      const c = Math.cos(ang), s = Math.sin(ang);
      const r = axis === 'x' ? [1, 0, 0, 0, c, -s, 0, s, c] : axis === 'y' ? [c, 0, s, 0, 1, 0, -s, 0, c] : [c, -s, 0, s, c, 0, 0, 0, 1];
      const t = [0, 1, 2].map(i => piv[i] - (r[i * 3] * piv[0] + r[i * 3 + 1] * piv[1] + r[i * 3 + 2] * piv[2]));
      return new Float32Array([r[0], r[1], r[2], t[0], r[3], r[4], r[5], t[1], r[6], r[7], r[8], t[2]]);
    };
    const mulM = (A, B) => {   // A ∘ B
      const o = new Float32Array(12);
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) o[i * 4 + j] = A[i * 4] * B[j] + A[i * 4 + 1] * B[4 + j] + A[i * 4 + 2] * B[8 + j];
        o[i * 4 + 3] = A[i * 4] * B[3] + A[i * 4 + 1] * B[7] + A[i * 4 + 2] * B[11] + A[i * 4 + 3];
      }
      return o;
    };
    const apM = (A, p) => [A[0] * p[0] + A[1] * p[1] + A[2] * p[2] + A[3], A[4] * p[0] + A[5] * p[1] + A[6] * p[2] + A[7], A[8] * p[0] + A[9] * p[1] + A[10] * p[2] + A[11]];
    let eyeV = [0, 0, 0, 0];

    /* --- Rohteil --- */
    G3.buildStock = () => { GFX.dirty = true; };
    const voxMeshes = new Map(); let voxColKey = '', voxVer = -1;
    const voxFree = m => { for (const b of m.bufs) b.destroy(); };
    GFX.voxReset = () => { for (const m of voxMeshes.values()) voxFree(m); voxMeshes.clear(); voxColKey = ''; };

    /* --- Berechnetes Fertigteil (exakt mit Manifold, nach Programmende auf Knopfdruck) --- */
    let partGpu = null, partColKey = '', partBusy = false;
    const PART = { mesh: null, shaded: null, res: null, T: 0 };
    const pb = $('partBar'), bCalc = $('btnPartCalc'), bStl = $('btnPartStl'), bBack = $('btnPartBack'), pInfo = $('partInfo');
    function partExit() {
      if (PART.cam) { Object.assign(cam, PART.cam); PART.cam = null; }
      PART.mesh = PART.shaded = PART.res = null;
      if (partGpu) { voxFree(partGpu); partGpu = null; }
      GFX.dirty = true;
    }
    function partUI() {
      if (!pb) return;
      const r = SIM.res;
      if (PART.shaded && (PART.res !== r || Math.abs(SIM.T - PART.T) > 1e-9)) partExit();
      const atEnd = !!(r && r.total > 0 && SIM.T >= r.total - 1e-9 && !SIM.playing && r.moves.some(m => m.tool >= 0));
      const on = !!PART.shaded, show = (atEnd || on || partBusy) && !VIEW2D;
      const lg = $('pathLegend'); if (lg && lg.style.visibility !== (on ? 'hidden' : '')) lg.style.visibility = on ? 'hidden' : '';
      if (pb.hidden === show) pb.hidden = !show;
      if (bCalc.hidden !== on) bCalc.hidden = on;
      for (const el of [pInfo, bStl, bBack]) if (el.hidden === on) el.hidden = !on;
    }
    function loadManifold() {
      if (!loadManifold.p) {
        loadManifold.p = new Promise((res, rej) => {
          if (self.ManifoldModule) return res();
          const sc = document.createElement('script');
          sc.src = 'js/lib/manifold.js'; sc.onload = () => res(); sc.onerror = () => rej(new Error('Die Datei js/lib/manifold.js wurde nicht gefunden.'));
          document.head.appendChild(sc);
        }).then(async () => {
          const b = atob(self.MANIFOLD_WASM_B64), u = new Uint8Array(b.length);
          for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
          const w = await self.ManifoldModule({ wasmBinary: u });
          w.setup();
          return w;
        });
        loadManifold.p.catch(() => { loadManifold.p = null; });
      }
      return loadManifold.p;
    }
    if (bCalc) bCalc.addEventListener('click', async () => {
      if (partBusy) return;
      partBusy = true; bCalc.disabled = true; const lbl = bCalc.textContent; bCalc.textContent = 'Wird berechnet …';
      try {
        // noch nicht am Programmende: erst bis zum Ende rechnen
        const r = SIM.res, T = SIM.T;
        const wasm = await loadManifold();
        await new Promise(res => requestAnimationFrame(() => setTimeout(res, 20)));   // Hinweis zuerst anzeigen
        const st = ST();
        const mesh = PAL_FT.build(wasm, { moves: r.moves.filter(m => m.t0 < T + 1e-9), tools: S.tools, stock: st, outline: PAL.toolOutline });
        if (SIM.res !== r) return;
        PART.mesh = mesh; PART.shaded = PAL_FT.shade(mesh); PART.res = r; PART.T = SIM.T; partColKey = '';
        // Kamera auf das Bauteil (alte Einstellung merken)
        PART.cam = { target: cam.target.slice(), dist: cam.dist, yaw: cam.yaw, pitch: cam.pitch };
        const st2 = ST(); cam.target = [st2.x0 + st2.L / 2, st2.y0 + st2.B / 2, st2.H * 0.5]; cam.dist = Math.max(st2.L, st2.B, st2.H * 3) * 1.9;
        GFX.dirty = true;
      } catch (e) {
        console.error(e);
        alert('Das Fertigteil konnte nicht berechnet werden: ' + (e && e.message ? e.message : e));
      } finally {
        partBusy = false; bCalc.disabled = false; bCalc.textContent = lbl; partUI();
      }
    });
    if (bBack) bBack.addEventListener('click', partExit);
    setInterval(partUI, 400);   // Knopf auch ohne neues Bild aktuell halten
    if (bStl) bStl.addEventListener('click', () => {
      if (!PART.mesh) return;
      const st = ST(), m = PART.mesh, pos = new Float32Array(m.pos);
      for (let i = 0; i < pos.length; i += 3) { pos[i] -= st.x0; pos[i + 1] -= st.y0; }   // Rohteilecke links vorn unten = Ursprung
      const name = ((ta.value.match(/^\s*%\s*(\S+)/m) || [])[1] || 'Fertigteil').replace(/[^\w\-]+/g, '_');
      const blob = new Blob([PAL_FT.stl({ pos, tri: m.tri }, name)], { type: 'model/stl' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'Fertigteil_' + name + '.stl';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
    function voxUpload(mm) {
      const nV = mm.pos.length / 3, Cc = new Uint8Array(nV * 4), cache = new Map();
      const colOf = t => {
        let c = rawCol;
        if (t > 0) { if (GFX.showColors === false) c = rawCol.map(x => x * 0.9); else { const pc = palFlat.subarray((t - 1) % 24 * 3, (t - 1) % 24 * 3 + 3); c = [0, 1, 2].map(i => rawCol[i] + (pc[i] - rawCol[i]) * 0.5); } }
        return c.map(x => Math.round(Math.min(1, Math.max(0, x)) * 255));
      };
      for (let v = 0; v < nV; v++) { const t = mm.tid[v]; let c = cache.get(t); if (!c) { c = colOf(t); cache.set(t, c); } Cc[v * 4] = c[0]; Cc[v * 4 + 1] = c[1]; Cc[v * 4 + 2] = c[2]; Cc[v * 4 + 3] = 255; }
      const idx = new Uint32Array(mm.idx);
      return { bufs: [gbuf(new Float32Array(mm.pos)), gbuf(new Float32Array(mm.nor)), gbuf(Cc), gbuf(idx, BU.INDEX)], count: idx.length };
    }
    function voxPrepare() {
      const V = SIM.vox;
      updPal();
      const ck = (GFX.showColors === false ? 'n' : 'c') + rawCol.join(',') + Array.from(palFlat).join(',');
      if (ck !== voxColKey) { voxColKey = ck; for (let i = 0; i < V.cnx * V.cny * V.cnz; i++) V.dirty.add(i); }
      const t0 = performance.now(), full = voxMeshes.size === 0 || V.dirty.size > V.cnx * V.cny * V.cnz / 2;
      for (const ch of [...V.dirty]) {
        V.dirty.delete(ch);
        const old = voxMeshes.get(ch); if (old) { voxFree(old); voxMeshes.delete(ch); }
        const mm = V.meshChunk(ch);
        if (mm.idx.length) voxMeshes.set(ch, voxUpload(mm));
        if (!full && performance.now() - t0 > 45) break;
      }
      if (V.dirty.size > 0) GFX.again = true;
    }
    function tapUniforms() {
      const ex = new Float32Array(24 * 4 * 2);
      let n = 0;
      for (const tp of SIM.taps || []) {
        if (SIM.T <= tp.t0 || n >= 24) continue;
        const f = Math.min(1, (SIM.T - tp.t0) / Math.max(1e-9, tp.t1 - tp.t0));
        ex.set([tp.x, tp.y, tp.r, tp.p], n * 4);
        ex.set(tp.up ? [tp.zb, tp.zb + (tp.za - tp.zb) * f] : [tp.za + (tp.zb - tp.za) * f, tp.za], 96 + n * 4);
        n++;
      }
      return { n, ex };
    }

    /* --- Geometrie-Bausteine --- */
    function boxGeo(g, x0, y0, z0, x1, y1, z1, c) {
      const F = [
        [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]],
        [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1]],
        [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]],
        [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]],
        [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]],
        [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]]
      ];
      for (const [a, b, cc, d, n] of F) for (const v of [a, b, cc, a, cc, d]) { g.p.push(...v); g.n.push(...n); g.c.push(...c); }
    }
    // Quader mit gerundeten Kanten parallel zur Achse axis ('z': senkrechte Kanten rund)
    function rboxGeo(g, x0, y0, z0, x1, y1, z1, r, c, axis = 'z', seg = 8) {
      // Querschnitt (u, v), Länge w
      const map = axis === 'z' ? (u, v, w) => [u, v, w] : axis === 'x' ? (u, v, w) => [w, u, v] : (u, v, w) => [u, w, v];
      const [u0, u1, v0, v1, w0, w1] = axis === 'z' ? [x0, x1, y0, y1, z0, z1] : axis === 'x' ? [y0, y1, z0, z1, x0, x1] : [x0, x1, z0, z1, y0, y1];
      r = Math.max(0, Math.min(r, (u1 - u0) / 2 - 0.01, (v1 - v0) / 2 - 0.01));
      const ring = [];
      for (const [cu, cv, a0] of [[u1 - r, v0 + r, -90], [u1 - r, v1 - r, 0], [u0 + r, v1 - r, 90], [u0 + r, v0 + r, 180]]) {
        for (let k = 0; k <= seg; k++) { const a = (a0 + 90 * k / seg) * Math.PI / 180; ring.push([cu + r * Math.cos(a), cv + r * Math.sin(a), Math.cos(a), Math.sin(a)]); }
      }
      const put = (v, n) => { g.p.push(...v); g.n.push(...n); g.c.push(...c); };
      const nA = map(0, 0, -1), nB = map(0, 0, 1), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        const A0 = map(a[0], a[1], w0), A1 = map(a[0], a[1], w1), B0 = map(b[0], b[1], w0), B1 = map(b[0], b[1], w1);
        const na = map(a[2], a[3], 0), nb = map(b[2], b[3], 0);
        put(A0, na); put(B0, nb); put(B1, nb); put(A0, na); put(B1, nb); put(A1, na);
        put(map(cu, cv, w0), nA); put(B0, nA); put(A0, nA);
        put(map(cu, cv, w1), nB); put(A1, nB); put(B1, nB);
      }
    }
    // Prisma entlang x mit konvexem Querschnitt [[y,z],...] gegen den Uhrzeigersinn (von +x gesehen)
    function prismX(g, x0, x1, poly, c) {
      const put = (v, n) => { g.p.push(...v); g.n.push(...n); g.c.push(...c); };
      const n = poly.length;
      for (let i = 1; i < n - 1; i++) {
        const a = poly[0], b = poly[i], d = poly[i + 1];
        put([x1, a[0], a[1]], [1, 0, 0]); put([x1, b[0], b[1]], [1, 0, 0]); put([x1, d[0], d[1]], [1, 0, 0]);
        put([x0, a[0], a[1]], [-1, 0, 0]); put([x0, d[0], d[1]], [-1, 0, 0]); put([x0, b[0], b[1]], [-1, 0, 0]);
      }
      for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n], dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz), nn = [0, dz / l, -dy / l];
        put([x0, a[0], a[1]], nn); put([x0, b[0], b[1]], nn); put([x1, b[0], b[1]], nn);
        put([x0, a[0], a[1]], nn); put([x1, b[0], b[1]], nn); put([x1, a[0], a[1]], nn);
      }
    }
    // Prisma entlang y, Querschnitt [[x,z],...] gegen den Uhrzeigersinn (von +y gesehen)
    function prismY(g, y0, y1, poly, c) {
      const put = (v, n) => { g.p.push(...v); g.n.push(...n); g.c.push(...c); };
      const n = poly.length;
      for (let i = 1; i < n - 1; i++) {
        const a = poly[0], b = poly[i], d = poly[i + 1];
        put([a[0], y0, a[1]], [0, -1, 0]); put([b[0], y0, b[1]], [0, -1, 0]); put([d[0], y0, d[1]], [0, -1, 0]);
        put([a[0], y1, a[1]], [0, 1, 0]); put([d[0], y1, d[1]], [0, 1, 0]); put([b[0], y1, b[1]], [0, 1, 0]);
      }
      for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nn = [dz / l, 0, -dx / l];
        put([a[0], y0, a[1]], nn); put([b[0], y1, b[1]], nn); put([b[0], y0, b[1]], nn);
        put([a[0], y0, a[1]], nn); put([a[0], y1, a[1]], nn); put([b[0], y1, b[1]], nn);
      }
    }
    // Querschnitt Kopf: Rechteck mit abgeschrägten oberen Kanten
    const headSec = (cx, cz, w, h, ch) => [[cx - w, cz - h], [cx + w, cz - h], [cx + w, cz + h - ch], [cx + w - ch, cz + h], [cx - w + ch, cz + h], [cx - w, cz + h - ch]];
    // Wellschlauch entlang einer kubischen Bézierkurve
    function hoseGeo(g, P, r, c, n = 40, seg = 14) {
      const B = t => { const u = 1 - t; return [0, 1, 2].map(i => u * u * u * P[0][i] + 3 * u * u * t * P[1][i] + 3 * u * t * t * P[2][i] + t * t * t * P[3][i]); };
      const pts = []; for (let i = 0; i <= n; i++) pts.push(B(i / n));
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[i + 1];
        let T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const L = Math.hypot(...T); T = T.map(v => v / L);
        const U = Math.abs(T[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
        let X = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]]; const xl = Math.hypot(...X); X = X.map(v => v / xl);
        const Y = [T[1] * X[2] - T[2] * X[1], T[2] * X[0] - T[0] * X[2], T[0] * X[1] - T[1] * X[0]];
        const rr = i % 2 ? r : r * 1.1, col = i % 2 ? c : c.map(v => v * 0.85);
        for (let j = 0; j < seg; j++) {
          const w0 = j / seg * 2 * Math.PI, w1 = (j + 1) / seg * 2 * Math.PI;
          const nv = w => [X[0] * Math.cos(w) + Y[0] * Math.sin(w), X[1] * Math.cos(w) + Y[1] * Math.sin(w), X[2] * Math.cos(w) + Y[2] * Math.sin(w)];
          const n0 = nv(w0), n1 = nv(w1), q = (p, nn) => [p[0] + nn[0] * rr, p[1] + nn[1] * rr, p[2] + nn[2] * rr];
          for (const [v, nn] of [[q(a, n0), n0], [q(b, n0), n0], [q(b, n1), n1], [q(a, n0), n0], [q(b, n1), n1], [q(a, n1), n1]]) { g.p.push(...v); g.n.push(...nn); g.c.push(...col); }
        }
      }
    }
    let fixture = null, clamps = null;   // fixture: Tischplatte (schwenkt um A), clamps: Rundtisch, Schraubstock, Unterlagen (A und C)
    function cylGeo(g, cx, cy, z0, z1, r, c, seg = 36, axis = 'z') {
      for (let k = 0; k < seg; k++) {
        const t0 = k / seg * 2 * Math.PI, t1 = (k + 1) / seg * 2 * Math.PI;
        const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
        const P = (cc, ss, z) => axis === 'z' ? [cx + r * cc, cy + r * ss, z] : axis === 'x' ? [z, cx + r * cc, cy + r * ss] : [cx + r * cc, z, cy + r * ss];
        const N = (cc, ss, nz) => axis === 'z' ? [cc, ss, nz] : axis === 'x' ? [nz, cc, ss] : [cc, nz, ss];
        const A0 = P(c0, s0, z0), A1 = P(c1, s1, z0), B0 = P(c0, s0, z1), B1 = P(c1, s1, z1);
        for (const [v, n] of [[A0, N(c0, s0, 0)], [B0, N(c0, s0, 0)], [B1, N(c1, s1, 0)], [A0, N(c0, s0, 0)], [B1, N(c1, s1, 0)], [A1, N(c1, s1, 0)]]) { g.p.push(...v); g.n.push(...n); g.c.push(...c); }
        const C0 = axis === 'z' ? [cx, cy, z0] : axis === 'x' ? [z0, cx, cy] : [cx, z0, cy], C1 = axis === 'z' ? [cx, cy, z1] : axis === 'x' ? [z1, cx, cy] : [cx, z1, cy];
        const d = axis === 'z' ? [0, 0, -1] : axis === 'x' ? [-1, 0, 0] : [0, -1, 0], u = axis === 'z' ? [0, 0, 1] : axis === 'x' ? [1, 0, 0] : [0, 1, 0];
        for (const v of [C0, A1, A0]) { g.p.push(...v); g.n.push(...d); g.c.push(...c); }
        for (const v of [C1, B0, B1]) { g.p.push(...v); g.n.push(...u); g.c.push(...c); }
      }
    }
    GFX.mach = null;
    GFX.buildFixture = () => {
      const s = ST(), g = { p: [], n: [], c: [] };
      // Tisch fest: linke vordere Ecke der Oberfläche = Maschinennullpunkt M; wächst nur bei großen Rohteilen mit
      const tx0 = MO.x, ty0 = MO.y, tx1 = Math.max(MO.x + 420, s.x0 + s.L + 40), ty1 = Math.max(MO.y + 230, s.y0 + s.B + 35);
      GFX.tableRect = { x0: tx0, y0: ty0, x1: tx1, y1: ty1, z: MO.z };
      const tW = tx1 - tx0, tD = ty1 - ty0, sx = (tx0 + tx1) / 2, sy = (ty0 + ty1) / 2;
      const tz = MO.z, TABLE = [0.36, 0.39, 0.43], SLOT_ = [0.2, 0.22, 0.25], PAR = [0.55, 0.58, 0.62];
      boxGeo(g, tx0, ty0, tz - 44, tx1, ty1, tz, TABLE);
      for (let k = 1; k <= 4; k++) { const y = ty0 + tD * k / 5; boxGeo(g, tx0, y - 4, tz - 0.4, tx1, y + 4, tz + 0.02, SLOT_); }
      // Schwenkachse A (parallel zu X) mit Zapfen an beiden Tischenden
      const zA = tz - 22, yA = sy;
      // Wiege: runde Flansche an beiden Tischenden, Wellen in die Bettwände
      for (const [a0, a1, sg] of [[tx0 - 26, tx0, -1], [tx1, tx1 + 26, 1]]) {
        cylGeo(g, yA, zA, a0, a1, Math.min(92, tD * 0.42), [0.8, 0.81, 0.83], 56, 'x');
        cylGeo(g, yA, zA, sg < 0 ? a0 - 2 : a1, sg < 0 ? a0 : a1 + 2, Math.min(70, tD * 0.32), [0.62, 0.64, 0.67], 48, 'x');
        cylGeo(g, yA, zA, sg < 0 ? a0 - 75 : a1, sg < 0 ? a0 : a1 + 75, 34, [0.7, 0.73, 0.77], 32, 'x');   // Welle bis in die Bettwand
      }
      const gT = g; const gC = { p: [], n: [], c: [] };
      // Rundtisch (Achse C) unter der Spannung: Drehpunkt Mitte Rohteil
      const xc = s.x0 + s.L / 2, yc = s.y0 + s.B / 2, rC = Math.min(Math.max(s.L, s.B) / 2 + 48, Math.min(tW, tD) / 2 - 4);
      cylGeo(gC, xc, yc, tz + 0.03, tz + 0.6, rC, [0.27, 0.29, 0.33], 72);
      cylGeo(gC, xc, yc, tz + 0.6, tz + 0.8, rC - 5, [0.36, 0.39, 0.43], 72);
      boxGeo(gC, xc - 2.5, yc - rC + 1, tz + 0.6, xc + 2.5, yc - rC + 14, tz + 1.1, [0.86, 0.42, 0.16]);
      GFX.swivel = swivelPivot();
      { const g = gC;
      const vise = !!S.machine.vise;
      const VZ = vise ? tz + VISE_H : tz, VC = [0.24, 0.37, 0.52], STEEL = [0.68, 0.71, 0.75], BLK = [0.16, 0.17, 0.19];
      if (vise) {
        const jz = Math.max(3, Math.min(s.H - 3, s.H * 0.5));
        const jx0 = s.x0 - 8, jx1 = s.x0 + s.L + 8, bx0 = jx0 - 10, bx1 = jx1 + 10, cxv = (s.x0 + s.x0 + s.L) / 2;
        const yf = s.y0, yb = s.y0 + s.B, yFront = yf - 60, yBack = yb + 34;
        boxGeo(g, bx0, yFront, tz, bx1, yBack, VZ - 4, VC);
        boxGeo(g, bx0 + 3, yFront, VZ - 4, bx1 - 3, yBack, VZ, STEEL);
        boxGeo(g, bx0, yb + 6, VZ, bx1, yBack, jz, VC);
        boxGeo(g, jx0, yb, VZ, jx1, yb + 6, jz, STEEL);
        boxGeo(g, bx0, yf - 34, VZ, bx1, yf - 6, jz, VC);
        boxGeo(g, jx0, yf - 6, VZ, jx1, yf, jz, STEEL);
        const zc = (tz + VZ) / 2 + 4, yk = yFront - 30;
        cylGeo(g, cxv, zc, yFront - 22, yFront, 9, STEEL, 20, 'y');
        boxGeo(g, cxv - 12, yFront - 34, zc - 12, cxv + 12, yFront - 22, zc + 12, BLK);
        const overTable = yk > GFX.tableRect.y0 - 2;
        const down = overTable ? Math.max(8, zc - tz - 6) : 75;
        boxGeo(g, cxv - 6, yk - 4, zc - down, cxv + 6, yk + 4, zc + 8, BLK);
        cylGeo(g, cxv, zc - down + 4, yk - 30, yk - 4, 7, BLK, 16, 'y');
        GFX.viseTops = [[bx0, yFront, bx1, yBack, VZ], [bx0, yb, bx1, yBack, jz], [bx0, yf - 34, bx1, yf, jz]];
      }
      const pw = Math.min(10, s.B / 6);
      boxGeo(g, s.x0 + 2, s.y0 + 1, VZ, s.x0 + s.L - 2, s.y0 + 1 + pw, -0.02, PAR);
      boxGeo(g, s.x0 + 2, s.y0 + s.B - 1 - pw, VZ, s.x0 + s.L - 2, s.y0 + s.B - 1, -0.02, PAR);
      GFX.viseTops = vise ? GFX.viseTops : [];
      }
      freeMesh(fixture); fixture = makeMesh(gT.p, gT.n, gT.c);
      freeMesh(clamps); clamps = makeMesh(gC.p, gC.n, gC.c);

      // ---- moderne 5-Achs-Maschine: Monoblock-Bett mit eingebauter Schwenkwiege, Werkzeug fährt X, Y, Z ----
      const PAINT = [0.9, 0.91, 0.92], DARK = [0.2, 0.22, 0.25], CAST = [0.55, 0.58, 0.62], ACC = [0.86, 0.42, 0.16], RAIL = [0.72, 0.75, 0.79];
      const GREY = [0.36, 0.39, 0.43], STEEL = [0.66, 0.69, 0.73];
      const BEDC = [0.42, 0.44, 0.47], MOVC = [0.52, 0.54, 0.57], GRN = [0.18, 0.72, 0.5];
      const WT = 90, gap = 50;                                   // Wandstärke, Luft zwischen Wiege und Wand
      const wx0 = tx0 - gap - 26 - WT, wx1 = tx1 + gap + 26 + WT;   // Bett außen in X
      // Kopf-Kinematik: Ständer hinten fährt X, Z-Schlitten fährt am Ständer hoch/runter, Y-Pinole fährt waagerecht rein/raus
      const Ytr = tD / 2 + 70, PV0 = 230, HR = 95;                          // PV0: B-Achse = Achse der Y-Pinole über der Spindelnase
      const rz0 = PV0 - HR, rz1 = PV0 + HR;                                 // Kopf/Y-Pinole: Höhenband relativ zur Spindelnase
      const Lr = 2 * Ytr + 60;                                              // Länge der Y-Pinole hinter dem Kopf
      const yC0 = sy + 110 + Ytr, yC1 = Math.max(yC0 + 260, sy + 100 + Lr + Ytr + 10);   // Ständer vorn/hinten
      const yb0 = ty0 - 70, yb1 = yC1 + 20;                                 // Bett vorn / hinten
      const zBT = tz + 150, zB0 = tz - 400, zFloor = tz - 250;     // Oberkante Bett (Y-Führungen), Unterkante, Wannenboden
      const ib0 = tx0 - gap - 26, ib1 = tx1 + gap + 26;            // Wanne innen
      const gb = { p: [], n: [], c: [] };
      rboxGeo(gb, wx0, yb0, zB0, wx1, yb1, zFloor, 30, GREY);                       // Bettfuß
      // Seitenwände durchgehend niedrig, nur der hintere Block trägt den Ständer
      const zLow = zA + 105;
      for (const [x0, x1] of [[wx0, ib0], [ib1, wx1]]) {
        const C = 110;
        prismX(gb, x0, x1, [[yb0, zFloor], [yC0 - 10, zFloor], [yC0 - 10, zLow], [yb0 + C, zLow], [yb0, zLow - C]], BEDC);   // endet im hinteren Block
      }
            rboxGeo(gb, ib0 - 2, yb0, zFloor, ib1 + 2, yb0 + 40, tz - 175, 10, BEDC);  // niedrige Vorderwand
      boxGeo(gb, ib0, yb0 + 40, zFloor, ib1, ty1 + 60, zFloor + 4, [0.3, 0.32, 0.35]); // Wannenboden
      // Lagergehäuse der A-Achse außen an den Wänden, Motor links
      for (const [x, sg] of [[wx0, -1], [wx1, 1]]) {
        cylGeo(gb, sy, zA, sg < 0 ? x - 26 : x, sg < 0 ? x : x + 26, 86, STEEL, 56, 'x');
        cylGeo(gb, sy, zA, sg < 0 ? x - 34 : x + 26, sg < 0 ? x - 26 : x + 34, 60, CAST, 48, 'x');
        cylGeo(gb, sy, zA, sg < 0 ? x - 36 : x + 34, sg < 0 ? x - 34 : x + 36, 20, DARK, 24, 'x');
      }
      cylGeo(gb, sy, zA - 150, wx0 - 130, wx0 - 2, 46, DARK, 40, 'x');
      rboxGeo(gb, wx0 - 40, sy - 40, zA - 170, wx0 - 2, sy + 40, zA - 60, 8, DARK);
      // hinterer Bettblock, trägt den feststehenden Ständer
      const yk0 = yC0 - 40;
      rboxGeo(gb, wx0, yk0, zFloor, wx1, yb1, zBT, 24, BEDC);
      // Ständer steht fest; die Y-Pinole fährt in X und Z hinter der Lamellenabdeckung
      const hzMin = tz - 40, hzMax = tz + Math.max(S.machine.tcp.z, 100) + 120;   // Lagen der Spindelnase
      const colTop = hzMax + rz1 + 120;
      const bri = { p: [], n: [], c: [] }, car = { p: [], n: [], c: [] }, WHITE0 = [0.94, 0.95, 0.96];
      // feststehender Ständer über die ganze Maschinenbreite, vorn eingelassene Lamellenabdeckung
      const fw = 60, lz0 = zBT + 70, lz1 = colTop - 60, COLC = [0.84, 0.85, 0.86];
      const cx0 = wx0 + 3, cx1 = wx1 - 3;                                                          // nicht bündig mit dem Bett (kein Flimmern)
      rboxGeo(bri, cx0, yC0 + 18, zBT + 1, cx1, yC1 - 3, colTop, 24, COLC, 'z');                   // Ständerkörper
      rboxGeo(bri, cx0, yC0, zBT + 1, cx0 + fw, yC0 + 40, colTop, 12, COLC, 'z');                  // Pfosten links
      rboxGeo(bri, cx1 - fw, yC0, zBT + 1, cx1, yC0 + 40, colTop, 12, COLC, 'z');                  // Pfosten rechts
      boxGeo(bri, cx0 + fw - 2, yC0, lz1, cx1 - fw + 2, yC0 + 20, colTop, COLC);                   // Sturz
      boxGeo(bri, cx0 + fw - 2, yC0, zBT + 1, cx1 - fw + 2, yC0 + 20, lz0, COLC);                  // Brüstung
      for (let x = cx0 + fw, k = 0; x < cx1 - fw; x += 22, k++) boxGeo(bri, x, yC0 + 12, lz0, Math.min(x + 20, cx1 - fw), yC0 + 18, lz1, k % 2 ? [0.6, 0.62, 0.65] : [0.72, 0.74, 0.77]);
      // Z-Abdeckung: Streifen mit Querlamellen über und unter der Pinole (fährt in X mit)
      const zst = { p: [], n: [], c: [] };
      for (let z = lz0, k = 0; z < lz1; z += 18, k++) boxGeo(zst, sx - 110, yC0 + 7, z, sx + 110, yC0 + 12, Math.min(z + 16, lz1), k % 2 ? [0.62, 0.64, 0.67] : [0.74, 0.76, 0.79]);
      for (const x of [sx - 116, sx + 110]) boxGeo(zst, x, yC0 + 6, lz0, x + 6, yC0 + 12, lz1, [0.3, 0.31, 0.33]);
      // Abstreifer, wo die Y-Pinole in den Ständer fährt (fährt X und Z mit)
      const fr = [0.16, 0.17, 0.19];
      rboxGeo(car, sx - 104, yC0, rz0 - 10, sx + 104, yC0 + 6.5, rz1 + 10, 40, fr, 'y');
      // ---- Kabine (geschlossener Arbeitsraum) wie bei modernen Bearbeitungszentren ----
      const xe0 = wx0 - 110, xe1 = wx1 + 110, ye0 = yb0 - 150, ye1 = yb1 + 30;   // Rückwand der Kabine liegt an der Maschinenrückseite an
      const ze0 = zB0 - 20, zRoof = Math.max(zBT + 760, S.machine.tcp.z + MO.z + 700, colTop + 120);
      const cab = { p: [], n: [], c: [] }, gls = { p: [], n: [], c: [] };
      const WHITE = [0.94, 0.95, 0.96], ANTH = [0.24, 0.26, 0.29], BLACK = [0.08, 0.085, 0.09], GLASS = [0.55, 0.68, 0.78], SILV = [0.78, 0.8, 0.83];
      const W = xe1 - xe0, zP = ze0 + 90;
      // Sockel (schwarz, zurückgesetzt) und Korpus (anthrazit)
      rboxGeo(cab, xe0 + 30, ye0 + 40, ze0, xe1 - 30, ye1 - 10, zP, 10, BLACK);
      boxGeo(cab, xe0, ye1 - 30, zP, xe1, ye1, zRoof - 30, ANTH);                                         // Rückwand (an der Maschine)
      boxGeo(cab, xe1 - 24, ye0 + 60, zP, xe1, ye1 - 30, zRoof - 30, ANTH);                              // Seite rechts
      const sw0 = ye0 + 220, sw1 = ye0 + 380, sz0 = zBT - 80, sz1 = zRoof - 260;                        // kleines Seitenfenster links
      boxGeo(cab, xe0, ye0 + 60, zP, xe0 + 24, ye1 - 30, sz0, ANTH);
      boxGeo(cab, xe0, ye0 + 60, sz1, xe0 + 24, ye1 - 30, zRoof - 30, ANTH);
      boxGeo(cab, xe0, ye0 + 60, sz0, xe0 + 24, sw0, sz1, ANTH);
      boxGeo(cab, xe0, sw1, sz0, xe0 + 24, ye1 - 30, sz1, ANTH);
      boxGeo(gls, xe0 + 8, sw0, sz0, xe0 + 14, sw1, sz1, [0.15, 0.2, 0.25]);
      rboxGeo(cab, xe0, ye0, zRoof - 34, xe1, ye1, zRoof, 10, ANTH, 'x');                               // Dach
      // Front: zwei schmale weiße Säulen gerade bis zum Dach, dazwischen die Tür, sonst anthrazit
      const pwd = 56, X0 = xe0 + W * 0.12, I0 = X0 + pwd, I1 = xe1 - W * 0.2, ZI = zRoof - 30;
      boxGeo(cab, xe0, ye0 + 50, zP, X0, ye0 + 80, zRoof - 30, ANTH);                                     // Feld links
      boxGeo(cab, I1 + pwd, ye0 + 50, zP, xe1, ye0 + 80, zRoof - 30, ANTH);                               // Feld rechts
      rboxGeo(cab, X0, ye0 - 10, zP, I0, ye0 + 90, zRoof + 3, 14, WHITE, 'z');                                // weiße Säule links
      rboxGeo(cab, I1, ye0 - 10, zP, I1 + pwd, ye0 + 90, zRoof + 3, 14, WHITE, 'z');                          // weiße Säule rechts
      // Tür: schwarzer Rahmen um große, durchsichtige Fenster
      const t0 = I0 + 6, t1 = I1 - 6, dy0 = ye0 - 30, dy1 = ye0 + 50;
      const g0 = t0 + 50, g1 = t0 + (t1 - t0) * 0.68, h0 = g1 + 36, h1 = t1 - 46, gz0 = zBT - 170, gz1 = ZI - 90;
      boxGeo(cab, t0, dy0, zP, t1, dy1, gz0, BLACK);                                                       // unter den Fenstern
      boxGeo(cab, t0, dy0, gz1, t1, dy1, ZI, BLACK);                                                       // über den Fenstern
      boxGeo(cab, t0, dy0, gz0, g0, dy1, gz1, BLACK);                                                      // links
      boxGeo(cab, g1, dy0, gz0, h0, dy1, gz1, BLACK);                                                      // Mittelsteg
      boxGeo(cab, h1, dy0, gz0, t1, dy1, gz1, BLACK);                                                      // rechts
      boxGeo(gls, g0, ye0 - 12, gz0, g1, ye0 - 8, gz1, GLASS);
      boxGeo(gls, h0, ye0 - 12, gz0, h1, ye0 - 8, gz1, GLASS);
      boxGeo(cab, g0, dy0 - 1, gz1 + 25, g0 + 150, dy0, gz1 + 39, [0.85, 0.86, 0.88]);                    // Schriftzug
      boxGeo(cab, g0, dy0 - 1, gz1 + 47, g0 + 90, dy0, gz1 + 55, [0.6, 0.62, 0.65]);
      rboxGeo(cab, g1 + 6, dy0 - 15, (gz0 + gz1) / 2 - 120, g1 + 20, dy0, (gz0 + gz1) / 2 + 120, 6, SILV);  // Griff
      // Signalleuchte vorn links auf dem Dach
      const lx = xe0 + 70, ly = ye0 + 140;
      cylGeo(cab, lx, ly, zRoof, zRoof + 30, 18, ANTH);
      cylGeo(cab, lx, ly, zRoof + 30, zRoof + 150, 15, [0.82, 0.88, 0.86]);
      cylGeo(cab, lx, ly, zRoof + 110, zRoof + 145, 15.5, [0.2, 0.75, 0.4]);
      cylGeo(cab, lx, ly, zRoof + 150, zRoof + 160, 16, ANTH);
      // Bedienpult vor dem rechten weißen Feld, an kurzem Arm (nur mit Kabine)
      const gp = { p: [], n: [], c: [] };
      const pw = 190, pcx = xe1 + 200, py = ye0 - 190, pz = zBT - 20, ARM = [0.25, 0.27, 0.3];
      rboxGeo(gp, xe1 - 6, ye0 + 40, pz + 120, pcx + 30, ye0 + 100, pz + 180, 14, ARM, 'x');                // Arm aus der Seitenwand
      rboxGeo(gp, pcx - 30, py + 20, pz + 120, pcx + 30, ye0 + 100, pz + 180, 14, ARM, 'y');               // Arm nach vorn zum Pult
      rboxGeo(gp, pcx - pw, py - 40, pz - 20, pcx + pw, py + 30, pz + 170, 16, [0.2, 0.21, 0.23], 'y');     // Tastatur
      boxGeo(gp, pcx - pw + 15, py - 42, pz, pcx + pw - 15, py - 38, pz + 150, [0.32, 0.34, 0.37]);
      cylGeo(gp, pcx - pw + 45, pz + 40, py - 60, py - 42, 18, [0.85, 0.1, 0.12], 28, 'y');
      rboxGeo(gp, pcx - pw, py - 30, pz + 175, pcx + pw, py + 30, pz + 430, 18, SILV, 'y');                 // Bildschirm
      boxGeo(gp, pcx - pw + 18, py - 32, pz + 195, pcx + pw - 18, py - 30, pz + 410, [0.92, 0.94, 0.97]);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) { const bx = pcx - pw + 50 + k * (2 * pw - 100) / 5, bz = pz + 360 - r * 50; boxGeo(gp, bx - 10, py - 33, bz - 10, bx + 10, py - 32, bz + 10, [0.3 + 0.1 * k % 0.5, 0.5, 0.75]); }
      // Spindelkopf: fester Teil (Z-Schlitten mit Gabel) und Schwenkteil (Achse B, parallel zu Y) mit Drehpunkt PV über der Spindelnase
      const PV = PV0, D = PV + 14;
      const gh = { p: [], n: [], c: [] }, gw = { p: [], n: [], c: [] };
      cylGeo(gw, sx, sy, 0, 38, 32, RAIL, 48);
      // drehender Kopf (B-Achse um die Achse der Y-Pinole): Kopfblock + Spindelgehäuse in einem Stück
      const HG = [0.8, 0.81, 0.82];
      prismY(gw, sy - 100, sy + 96, headSec(sx, PV, 95, HR, 38), HG);
      for (const yy of [sy - 101, sy + 96.5]) boxGeo(gw, sx - 70, yy, PV - 40, sx - 66, yy + 0.5, PV + 40, [0.6, 0.61, 0.63]);   // Deckelfugen
      boxGeo(gw, sx - 95, sy - 100, PV - HR - 26, sx + 95, sy + 96, PV - HR, [0.1, 0.1, 0.11]);             // schwarze Spindelplatte
      cylGeo(gw, sx, sy, 50, PV - HR - 26, 58, [0.74, 0.76, 0.79], 64);
      cylGeo(gw, sx, sy, 38, 50, 50, DARK, 48);
      for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * Math.PI; cylGeo(gw, sx + 80 * Math.cos(a) * 0.95, sy + 80 * Math.sin(a) * 0.95, PV - HR - 30, PV - HR - 26, 4, [0.85, 0.7, 0.2], 12); }
      boxGeo(gw, sx - 3, sy - 101, PV - HR + 8, sx + 3, sy - 100, PV - HR + 40, ACC);                     // Zeiger für den Schwenkwinkel
      // Kühlmittel wie an echten Spindeln: fester Flansch am Spindelgehäuse mit vier Düsenblöcken, Düsen zeigen auf die Werkzeugspitze
      cylGeo(gw, sx, sy, 38, 50, 64, [0.8, 0.82, 0.85], 64);
      cylGeo(gw, sx, sy, 37, 38, 58, [0.6, 0.62, 0.66], 64);
      {
        const NOZ = [0.78, 0.2, 0.14], NOZ2 = [0.9, 0.4, 0.25], BLK = [0.86, 0.87, 0.89];
        // schräger Zylinder von a nach b
        const rod = (a, b, r, col, seg = 14) => {
          let T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const L = Math.hypot(...T); T = T.map(v => v / L);
          const U = Math.abs(T[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
          let X = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]]; const xl = Math.hypot(...X); X = X.map(v => v / xl);
          const Y = [T[1] * X[2] - T[2] * X[1], T[2] * X[0] - T[0] * X[2], T[0] * X[1] - T[1] * X[0]];
          const P = (q, w) => { const c = Math.cos(w), sn = Math.sin(w); return [[q[0] + (X[0] * c + Y[0] * sn) * r, q[1] + (X[1] * c + Y[1] * sn) * r, q[2] + (X[2] * c + Y[2] * sn) * r], [X[0] * c + Y[0] * sn, X[1] * c + Y[1] * sn, X[2] * c + Y[2] * sn]]; };
          for (let j = 0; j < seg; j++) {
            const w0 = j / seg * 2 * Math.PI, w1 = (j + 1) / seg * 2 * Math.PI;
            const [a0, n0] = P(a, w0), [a1, n1] = P(a, w1), [b0] = P(b, w0), [b1] = P(b, w1);
            for (const [v, n] of [[a0, n0], [b0, n0], [b1, n1], [a0, n0], [b1, n1], [a1, n1]]) { gw.p.push(...v); gw.n.push(...n); gw.c.push(...col); }
            for (const [v, n] of [[b, T], [b0, T], [b1, T]]) { gw.p.push(...v); gw.n.push(...n); gw.c.push(...col); }
          }
        };
        for (const ang of COOL_NOZ) {
          const ca = Math.cos(ang), sa = Math.sin(ang), bx = sx + 50 * ca, by = sy + 50 * sa;
          cylGeo(gw, bx, by, 26, 37, 7.5, BLK, 28);
          // Düse: vom Block schräg nach innen-unten auf die Werkzeugachse
          const a = [bx, by, 27], tipL = COOL_TIP(ang), b = [sx + tipL[0], sy + tipL[1], tipL[2]];
          const m = [a[0] + (b[0] - a[0]) * 0.35, a[1] + (b[1] - a[1]) * 0.35, a[2] + (b[2] - a[2]) * 0.35];
          rod(a, m, 3.4, NOZ); rod(m, [m[0] + (b[0] - m[0]) * 0.12, m[1] + (b[1] - m[1]) * 0.12, m[2] + (b[2] - m[2]) * 0.12], 4.2, NOZ2); rod(m, b, 2.6, NOZ);
        }
      }
      // feste Y-Pinole hinter dem Kopf, dazwischen der Schlitz der B-Achse
      prismY(gh, sy + 104, sy + 100 + Lr, headSec(sx, PV, 95, HR, 38), [0.88, 0.88, 0.86]);
      for (const [dx, dz] of [[-55, 60], [55, 60], [-55, -60], [55, -60]]) cylGeo(gh, sx + dx, PV + dz, sy + 103, sy + 104, 4, [0.4, 0.42, 0.45], 12, 'y');
      prismY(gh, sy + 95, sy + 105, headSec(sx, PV, 87, HR - 8, 34), [0.12, 0.13, 0.15]);
      if (GFX.mach) { for (const k of ['bed', 'bridge', 'carriage', 'head', 'swing', 'cab', 'glass', 'panel', 'zstrip']) freeMesh(GFX.mach[k]); }
      GFX.mach = {
        sx, sy, PV, zA,
        bed: makeMesh(gb.p, gb.n, gb.c), zstrip: makeMesh(zst.p, zst.n, zst.c), bridge: makeMesh(bri.p, bri.n, bri.c), carriage: makeMesh(car.p, car.n, car.c), head: makeMesh(gh.p, gh.n, gh.c),
        swing: makeMesh(gw.p, gw.n, gw.c), cab: makeMesh(cab.p, cab.n, cab.c), glass: makeMesh(gls.p, gls.n, gls.c), panel: makeMesh(gp.p, gp.n, gp.c),
        span: Math.max(pcx + pw - xe0 + 200, (zRoof - ze0) * 0.9), zc: (ze0 + zRoof) / 2, yc: (ye0 + ye1) / 2 - 60, cx: (xe0 + pcx + pw) / 2
      };
      GFX.dirty = true;
    };
    // Werkzeug als Drehkörper mit angedeuteten Spannuten (gewendelt bzw. gerade) und Werkzeughalter
    const FLUTE = { flat: [30, 0.2], ball: [30, 0.2], torus: [30, 0.2], drill: [30, 0.28], reamer: [6, 0.12], tap: [0, 0.22], thread: [0, 0.25],
      chamfer: [0, 0.22], center: [0, 0.25], face: [0, 0.18], tslot: [12, 0.14], dovetail: [0, 0.14] };
    function toolMesh(idx, Rm, spin) {
      const t = S.tools[idx]; if (!t) return null;
      const key = idx + JSON.stringify(t) + (GFX.showColors === false ? 'n' : 'c') + (spin ? 's' : '') + (Rm ? Rm.map(v => v.toFixed(5)).join(':') : '');
      const rot = v => Rm ? [Rm[0] * v[0] + Rm[1] * v[1] + Rm[2] * v[2], Rm[3] * v[0] + Rm[4] * v[1] + Rm[5] * v[2], Rm[6] * v[0] + Rm[7] * v[1] + Rm[8] * v[2]] : v;
      if (GFX.toolMeshes[key]) return GFX.toolMeshes[key];
      const P = PAL.toolOutline(t), seg = 64, pos = [], nor = [], col = [];
      const steel = [0.72, 0.75, 0.79], holder = [0.25, 0.27, 0.3], nut = [0.55, 0.58, 0.62], cc = GFX.showColors === false ? [0.6, 0.63, 0.67] : hex(toolColor(t));
      // dreht die Spindel, verschwimmen die Spannuten: dann glatter Drehkörper
      const R = t.D / 2, nf = Math.max(1, Math.min(12, Math.round(t.z || 2))), [hel, fdep] = spin ? [0, 0] : (FLUTE[t.type] || [0, 0]);
      const kH = Math.tan(hel * Math.PI / 180) / Math.max(R, 0.5);           // Drall: Winkelversatz je mm Höhe
      // Spannut: schmale Rille je Schneide; w in [0, 1] (1 = Nutgrund)
      const flute = (th, z) => { if (!fdep) return 0; const u = Math.cos(nf * (th - z * kH)); return u > 0.55 ? Math.pow((u - 0.55) / 0.45, 1.5) : 0; };
      const tri = (A, B, C, ca, cb, cc2, ref) => {
        const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); if (l < 1e-12) return;
        n = n.map(q => q / l); if (n[0] * ref[0] + n[1] * ref[1] + n[2] * ref[2] < 0) n = n.map(q => -q);
        for (const [p, c] of [[A, ca], [B, cb], [C, cc2]]) { pos.push(...rot(p)); nor.push(...rot(n)); col.push(...c); }
      };
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i], b = P[i + 1];
        const dr = b.r - a.r, dz = b.z - a.z, l = Math.hypot(dr, dz); if (l < 1e-9) continue;
        const nr = dz / l, nz = -dr / l, isCut = b.part === 'cut';
        const base = isCut ? cc : b.part === 'shank' ? steel : (b.z - P.find(p => p.part === 'holder').z < 9.5 && b.part === 'holder' ? nut : holder);
        // Schneidteil fein unterteilen, damit der Drall sichtbar wird
        const ns = isCut && fdep ? Math.max(1, Math.ceil(Math.abs(dz) / 0.5)) : 1;
        for (let k = 0; k < ns; k++) {
          const z0 = a.z + dz * k / ns, z1 = a.z + dz * (k + 1) / ns, r0 = a.r + dr * k / ns, r1 = a.r + dr * (k + 1) / ns;
          for (let sI = 0; sI < seg; sI++) {
            const t0 = sI / seg * 2 * Math.PI, t1 = (sI + 1) / seg * 2 * Math.PI;
            const V = (r, z, th) => { const w = isCut ? flute(th, z) : 0, rr = r * (1 - fdep * w); return [[rr * Math.cos(th), rr * Math.sin(th), z], w]; };
            const [A0, wA0] = V(r0, z0, t0), [A1, wA1] = V(r0, z0, t1), [B0, wB0] = V(r1, z1, t0), [B1, wB1] = V(r1, z1, t1);
            const sh = w => isCut ? base.map(q => q * (1 - 0.45 * w)) : base;
            const tm = (t0 + t1) / 2, ref = [nr * Math.cos(tm), nr * Math.sin(tm), nz];
            tri(A0, B0, B1, sh(wA0), sh(wB0), sh(wB1), ref); tri(A0, B1, A1, sh(wA0), sh(wB1), sh(wA1), ref);
          }
        }
      }
      return (GFX.toolMeshes[key] = makeMesh(pos, nor, col));
    }

    /* --- Späne und Kühlmittel (Partikel im Tisch-/Rohteilkoordinatensystem) --- */
    const FX = (() => {
      const MAXC = 5000, MAXW = 900;
      const C = { p: new Float32Array(MAXC * 3), v: new Float32Array(MAXC * 3), col: new Float32Array(MAXC * 3), s: new Float32Array(MAXC), live: new Uint8Array(MAXC), n: 0, next: 0 };
      const Wd = { p: new Float32Array(MAXW * 3), v: new Float32Array(MAXW * 3), life: new Float32Array(MAXW), s: new Float32Array(MAXW), next: 0 };
      let lastRemoved = 0, flying = 0, emitAcc = 0, wAcc = 0, active = false;
      const data = new Float32Array((MAXC + MAXW) * 8);
      const pbuf = device.createBuffer({ size: data.byteLength, usage: BU.VERTEX | BU.COPY_DST });
      function clear() { C.live.fill(0); C.n = 0; Wd.life.fill(0); flying = 0; }
      const onStock = (x, y) => stock && x >= stock.x0 && y >= stock.y0 && x < stock.x0 + stock.L && y < stock.y0 + stock.B;
      function ground(x, y) {
        if (stock && x >= stock.x0 && y >= stock.y0 && x < stock.x0 + stock.L && y < stock.y0 + stock.B) {
          const i = Math.min(stock.nx - 1, Math.floor((x - stock.x0) / stock.cx)), j = Math.min(stock.ny - 1, Math.floor((y - stock.y0) / stock.cy));
          return stock.h[(j * stock.nx + i) * 2];
        }
        let top = -Infinity;
        for (const b of GFX.viseTops || []) if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && b[4] > top) top = b[4];
        if (top > -Infinity) return top;
        const T = GFX.tableRect;
        if (T && x >= T.x0 && x <= T.x1 && y >= T.y0 && y <= T.y1) return T.z;
        return -Infinity;
      }
      function spawnChip(cs, tl, depth) {
        const k = C.next; C.next = (C.next + 1) % MAXC; if (!C.live[k]) C.n++;
        const R = tl.D / 2, a = Math.random() * Math.PI * 2, dir = cs.m && cs.m.spindle === 'M4' ? -1 : 1;
        const h = Math.random() * Math.max(0.3, Math.min(depth, tl.lc || depth));
        C.p[k * 3] = cs.pos.x + R * Math.cos(a); C.p[k * 3 + 1] = cs.pos.y + R * Math.sin(a); C.p[k * 3 + 2] = cs.pos.z + h;
        const sp = 90 + Math.random() * 220, tx = Math.sin(a) * dir, ty = -Math.cos(a) * dir;
        C.v[k * 3] = (tx * 0.8 + Math.cos(a) * 0.5) * sp; C.v[k * 3 + 1] = (ty * 0.8 + Math.sin(a) * 0.5) * sp; C.v[k * 3 + 2] = (0.4 + Math.random() * 0.9) * sp;
        const f = 0.85 + Math.random() * 0.35;
        C.col[k * 3] = Math.min(1, rawCol[0] * f); C.col[k * 3 + 1] = Math.min(1, rawCol[1] * f); C.col[k * 3 + 2] = Math.min(1, rawCol[2] * f);
        C.s[k] = Math.max(0.6, Math.min(2.2, tl.D * 0.09)) * (0.7 + Math.random() * 0.6);
        C.live[k] = 2;
      }
      function spawnDrop(x, y, z, vx, vy, vz, life, s) {
        const k = Wd.next; Wd.next = (Wd.next + 1) % MAXW;
        Wd.p[k * 3] = x; Wd.p[k * 3 + 1] = y; Wd.p[k * 3 + 2] = z; Wd.v[k * 3] = vx; Wd.v[k * 3 + 1] = vy; Wd.v[k * 3 + 2] = vz; Wd.life[k] = life; Wd.s[k] = s;
      }
      function step(dt, cs) {
        if (!stock) return;
        if (stock.removed < lastRemoved - 1e-6) clear();
        const dRem = Math.max(0, stock.removed - lastRemoved); lastRemoved = stock.removed;
        const tl = cs.tool >= 0 ? S.tools[cs.tool] : null;
        const run = SIM.playing && cs.m && cs.m.spindle !== 'M5';
        if (GFX.showChips && tl && dRem > 0 && SIM.playing) {
          emitAcc += Math.min(60, 2 + Math.sqrt(dRem) * 2.2);
          const depth = Math.max(0.2, stock.H - cs.pos.z);
          while (emitAcc >= 1) { spawnChip(cs, tl, depth); emitAcc -= 1; }
        }
        if (GFX.showCoolant && run && cs.m.coolant && tl) {
          const P = PAL.toolOutline(tl), Lt = P[P.length - 1].z;
          // Düsen sitzen am (ggf. geschwenkten) Kopf: Lage über Kopfwinkel B und Tischlage zurück ins Werkstück rechnen
          const bt = GFX.lastBeta || 0, TMl = GFX.lastTM;
          const toReal = v => {
            const w = [Math.cos(bt) * v[0] + Math.sin(bt) * v[2], v[1], -Math.sin(bt) * v[0] + Math.cos(bt) * v[2]];
            return TMl ? [TMl[0] * w[0] + TMl[4] * w[1] + TMl[8] * w[2], TMl[1] * w[0] + TMl[5] * w[1] + TMl[9] * w[2], TMl[2] * w[0] + TMl[6] * w[1] + TMl[10] * w[2]] : w;
          };
          const ct = COOL_TIP(COOL_NOZ[(Math.random() * 4) | 0]), no = toReal([ct[0], ct[1], Lt + ct[2]]), to = toReal([0, 0, Math.min(4, tl.lc * 0.3)]);
          const nx = cs.pos.x + no[0], ny = cs.pos.y + no[1], nz = cs.pos.z + no[2];
          const tx = cs.pos.x + to[0], ty = cs.pos.y + to[1], tz = cs.pos.z + to[2];
          let dx = tx - nx, dy = ty - ny, dz = tz - nz; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
          wAcc += dt * 900;
          while (wAcc >= 1) {
            wAcc -= 1;
            const sp = 650 + Math.random() * 150, j = 0.04;
            const u0 = Math.random() * dt * sp;
            spawnDrop(nx + dx * u0, ny + dy * u0, nz + dz * u0, (dx + (Math.random() - 0.5) * j) * sp, (dy + (Math.random() - 0.5) * j) * sp, (dz + (Math.random() - 0.5) * j) * sp, L / sp * 1.6, 1.4 + Math.random() * 1.0);
          }
        } else wAcc = 0;
        const g = 3500;
        flying = 0;
        for (let k = 0; k < MAXC; k++) {
          if (C.live[k] !== 2) continue;
          flying++;
          C.v[k * 3 + 2] -= g * dt;
          const x = C.p[k * 3] + C.v[k * 3] * dt, y = C.p[k * 3 + 1] + C.v[k * 3 + 1] * dt, z = C.p[k * 3 + 2] + C.v[k * 3 + 2] * dt;
          const gz = ground(x, y);
          if (z <= gz && C.v[k * 3 + 2] < 0) {
            if (onStock(x, y)) {
              if (C.s[k] < 0) { C.live[k] = 0; C.n--; continue; }
              C.s[k] = -C.s[k];
              C.p[k * 3] = x; C.p[k * 3 + 1] = y; C.p[k * 3 + 2] = gz + 0.2;
              C.v[k * 3 + 2] = -C.v[k * 3 + 2] * 0.35; C.v[k * 3] *= 0.6; C.v[k * 3 + 1] *= 0.6;
            } else { C.p[k * 3] = x; C.p[k * 3 + 1] = y; C.p[k * 3 + 2] = gz + 0.15; C.live[k] = 1; }
          }
          else if (z < -400) { C.live[k] = 0; C.n--; }
          else { C.p[k * 3] = x; C.p[k * 3 + 1] = y; C.p[k * 3 + 2] = z; }
        }
        let drops = 0;
        for (let k = 0; k < MAXW; k++) {
          if (Wd.life[k] <= 0) continue;
          Wd.life[k] -= dt; drops++;
          Wd.v[k * 3 + 2] -= g * dt * 0.5;
          const x = Wd.p[k * 3] + Wd.v[k * 3] * dt, y = Wd.p[k * 3 + 1] + Wd.v[k * 3 + 1] * dt, z = Wd.p[k * 3 + 2] + Wd.v[k * 3 + 2] * dt;
          const gz = ground(x, y);
          if (z <= gz) {
            Wd.life[k] = 0;
            if (Math.random() < 0.35) { const a = Math.random() * 6.283, sp = 60 + Math.random() * 90; spawnDrop(x, y, gz + 0.2, Math.cos(a) * sp, Math.sin(a) * sp, 40 + Math.random() * 80, 0.25, 0.5); }
          } else { Wd.p[k * 3] = x; Wd.p[k * 3 + 1] = y; Wd.p[k * 3 + 2] = z; }
        }
        active = flying > 0 || drops > 0;
        return active;
      }
      // füllt den Punktpuffer und gibt die Zeichenaufrufe zurück
      function draw(pass, sh) {
        let n = 0;
        if (GFX.showChips) for (let k = 0; k < MAXC; k++) {
          if (!C.live[k]) continue;
          const o = n * 8;
          data[o] = C.p[k * 3]; data[o + 1] = C.p[k * 3 + 1]; data[o + 2] = C.p[k * 3 + 2];
          data[o + 3] = C.col[k * 3]; data[o + 4] = C.col[k * 3 + 1]; data[o + 5] = C.col[k * 3 + 2]; data[o + 6] = 1; data[o + 7] = Math.abs(C.s[k]); n++;
        }
        const nc = n;
        if (GFX.showCoolant) for (let k = 0; k < MAXW; k++) {
          if (Wd.life[k] <= 0) continue;
          const o = n * 8;
          data[o] = Wd.p[k * 3]; data[o + 1] = Wd.p[k * 3 + 1]; data[o + 2] = Wd.p[k * 3 + 2];
          data[o + 3] = 0.45; data[o + 4] = 0.72; data[o + 5] = 0.95; data[o + 6] = 0.55; data[o + 7] = Wd.s[k]; n++;
        }
        if (!n) return;
        device.queue.writeBuffer(pbuf, 0, data.buffer, 0, n * 32);
        const uo = ublock(sh, 1, [GFX.pxScale || 500, canvas.width, canvas.height, 0]);
        pass.setVertexBuffer(0, pbuf);
        if (nc) { pass.setPipeline(ptPipe); pass.setBindGroup(0, bgS, [uo]); pass.draw(4, nc, 0, 0); }
        if (n > nc) { pass.setPipeline(ptPipeT); pass.setBindGroup(0, bgS, [uo]); pass.draw(4, n - nc, 0, nc); }
      }
      return { step, draw, clear, get active() { return active; } };
    })();
    GFX.fx = FX;

    /* --- Bahnen --- */
    let pathL = null, axisL = null, contL = null;
    const PATHCOL = { G0: [0.9, 0.28, 0.3, 1], G1: [0.07, 0.72, 0.53, 1], G2: [0.3, 0.67, 0.97, 1], G3: [0.55, 0.5, 0.98, 1], WZW: [0.6, 0.62, 0.66, 1] };
    const freeL = l => { if (l) l.buf.destroy(); };
    GFX.buildPath = () => {
      const d = [];
      for (const m of SIM.res.moves) {
        if (m.len < 1e-9) continue;
        const c = PATHCOL[m.kind] || PATHCOL.G1;
        const dashed = m.kind === 'G0' || m.kind === 'WZW';
        for (let k = 1; k < m.pts.length; k++) {
          const a = m.pts[k - 1], b = m.pts[k];
          const tEnd = m.t0 + (m.cl[k] / m.len) * m.dur;
          if (dashed) {
            const L = m.cl[k] - m.cl[k - 1], dash = 2.5, n = Math.max(1, Math.round(L / dash));
            for (let q = 0; q < n; q += 2) {
              const f0 = q / n, f1 = Math.min(1, (q + 1) / n);
              const tq = m.t0 + ((m.cl[k - 1] + L * f1) / m.len) * m.dur;
              d.push(a.x + (b.x - a.x) * f0, a.y + (b.y - a.y) * f0, a.z + (b.z - a.z) * f0, ...c, tq);
              d.push(a.x + (b.x - a.x) * f1, a.y + (b.y - a.y) * f1, a.z + (b.z - a.z) * f1, ...c, tq);
            }
          } else d.push(a.x, a.y, a.z, ...c, tEnd, b.x, b.y, b.z, ...c, tEnd);
        }
      }
      freeL(pathL); pathL = lineBuf(d);
      // programmierte Kontur (G41/G42) – gelb, auf Frästiefe und auf der Rohteiloberseite
      const cd = [], CC = [0.96, 0.72, 0, 1], top = ST().H + 0.05;
      for (const c of SIM.res.contours || []) for (const e of c.els) for (let k = 1; k < e.pts.length; k++) {
        const a = e.pts[k - 1], b = e.pts[k];
        cd.push(a.x, a.y, a.z + 0.05, ...CC, -1, b.x, b.y, b.z + 0.05, ...CC, -1);
        if (Math.min(a.z, b.z) < top - 0.1) cd.push(a.x, a.y, top, ...CC, -1, b.x, b.y, top, ...CC, -1);
      }
      freeL(contL); contL = lineBuf(cd);
      GFX.dirty = true;
    };
    function buildAxes() {
      const d = [], L = 18, put = (o, v, c) => { d.push(o[0], o[1], o[2], ...c, -1, o[0] + v[0], o[1] + v[1], o[2] + v[2], ...c, -1); };
      const cols = [[0.92, 0.3, 0.3, 1], [0.25, 0.78, 0.4, 1], [0.35, 0.6, 1, 1]];
      const m0 = [MO.x, MO.y, MO.z];
      put(m0, [L, 0, 0], cols[0]); put(m0, [0, L, 0], cols[1]); put(m0, [0, 0, L], cols[2]);
      freeL(axisL); axisL = lineBuf(d);
    }
    buildAxes();
    /* Werkstückkoordinatensystem als 3D-Pfeile */
    function arrowGeo(g, o, u, len, r, col) {
      const n = Math.hypot(u[0], u[1], u[2]); u = u.map(v => v / n);
      const a = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      let v1 = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
      const l1 = Math.hypot(...v1); v1 = v1.map(x => x / l1);
      const v2 = [u[1] * v1[2] - u[2] * v1[1], u[2] * v1[0] - u[0] * v1[2], u[0] * v1[1] - u[1] * v1[0]];
      const P = (t, rr, ang) => [0, 1, 2].map(k => o[k] + u[k] * t + (v1[k] * Math.cos(ang) + v2[k] * Math.sin(ang)) * rr);
      const N = ang => [0, 1, 2].map(k => v1[k] * Math.cos(ang) + v2[k] * Math.sin(ang));
      const seg = 12, sh = len * 0.84, rc = r * 2.4;
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * 2 * Math.PI, a1 = (i + 1) / seg * 2 * Math.PI;
        const quad = [[P(0, r, a0), N(a0)], [P(sh, r, a0), N(a0)], [P(sh, r, a1), N(a1)], [P(0, r, a0), N(a0)], [P(sh, r, a1), N(a1)], [P(0, r, a1), N(a1)]];
        const cone = [[P(sh, rc, a0), N(a0)], [P(len, 0, a0), u], [P(sh, rc, a1), N(a1)]];
        const base = [[P(sh, 0, 0), u.map(x => -x)], [P(sh, rc, a1), u.map(x => -x)], [P(sh, rc, a0), u.map(x => -x)]];
        for (const [p, nn] of [...quad, ...cone, ...base]) { g.p.push(...p); g.n.push(...nn); g.c.push(...col); }
      }
    }
    let wksMesh = null, wksKey = '', wksTips = null;
    function buildWks(f) {
      const s = ST(), L = Math.max(14, Math.min(40, 0.22 * Math.max(s.L, s.B))), r = L * 0.016;
      const c = Math.cos(f.phi * Math.PI / 180), sn = Math.sin(f.phi * Math.PI / 180);
      const o = [f.ox, f.oy, f.oz];
      const R = f.R, rot = v => (R ? [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]] : v);
      const dirs = [[c * f.mx, sn * f.mx, 0], [-sn * f.my, c * f.my, 0], [0, 0, 1]].map(rot);
      const cols = [[0.82, 0.36, 0.36], [0.32, 0.64, 0.4], [0.34, 0.5, 0.84]];
      const g = { p: [], n: [], c: [] };
      dirs.forEach((d, i) => arrowGeo(g, o, d, L, r, cols[i]));
      freeMesh(wksMesh); wksMesh = g.p.length ? makeMesh(g.p, g.n, g.c) : null;
      wksTips = dirs.map(d => [o[0] + d[0] * (L + 4), o[1] + d[1] * (L + 4), o[2] + d[2] * (L + 4)]);
    }

    /* --- Kamera --- */
    const M4 = {
      mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
      persp(f, asp, n, fa) { const t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (fa + n) / (n - fa); o[11] = -1; o[14] = 2 * fa * n / (n - fa); return o; },
      ortho(w, h, n, fa) { const o = new Float32Array(16); o[0] = 2 / w; o[5] = 2 / h; o[10] = -2 / (fa - n); o[14] = -(fa + n) / (fa - n); o[15] = 1; return o; },
      look(e, t, u) {
        const z = norm(sub(e, t)), x = norm(cross(u, z)), y = cross(z, x);
        return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
      }
    };
    function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
    function eye() {
      const cp = Math.cos(cam.pitch);
      return [cam.target[0] + cam.dist * cp * Math.cos(cam.yaw), cam.target[1] + cam.dist * cp * Math.sin(cam.yaw), cam.target[2] + cam.dist * Math.sin(cam.pitch)];
    }
    function matrices() {
      const w = canvas.width, h = canvas.height, asp = w / h, e = eye();
      const up = Math.abs(cam.pitch) > 1.55 ? [-Math.cos(cam.yaw), -Math.sin(cam.yaw), 0] : [0, 0, 1];
      const V = M4.look(e, cam.target, up);
      const n = cam.dist * 0.01, f = cam.dist * 40;
      let P;
      if (cam.ortho) { const hh = 2 * cam.dist * Math.tan(cam.fov / 2); P = M4.ortho(hh * asp, hh, -cam.dist * 10, cam.dist * 30); }
      else P = M4.persp(cam.fov, asp, n, f);
      VP = M4.mul(P, V);
      VPg = M4.mul(ZFIX, VP);
      GFX.pxScale = P[5] * h / 2;
      eyeV = [e[0], e[1], e[2], 0];
      return e;
    }
    window.PAL_ST = () => ST();
    G3.fit = (whole) => {
      const s = ST();
      if (GFX.showMachine && whole && GFX.mach && !PART.shaded) {
        const M = GFX.mach;
        cam.target = [GFX.cabin === 'aus' ? M.sx : M.cx, M.yc, M.zc];
        cam.dist = M.span * 2.4;
      } else {
        cam.target = [s.x0 + s.L / 2, s.y0 + s.B / 2, s.H * 0.4];
        cam.dist = Math.max(s.L, s.B, s.H * 3) * 2.1;
      }
      GFX.dirty = true;
    };
    const VIEWS = { iso: [-2.2, 0.62], top: [-Math.PI / 2, Math.PI / 2 - 0.0001], front: [-Math.PI / 2, 0.03], right: [0, 0.03] };
    document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => {
      if (VIEW2D) return;
      const v = VIEWS[b.dataset.view]; cam.yaw = v[0]; cam.pitch = v[1];
      if (b.dataset.view === 'top') { cam.ortho = true; $('btnOrtho').setAttribute('aria-pressed', 'true'); }
      GFX.fit(b.dataset.view === 'iso');
    }));
    $('btnOrtho').addEventListener('click', e => { cam.ortho = !cam.ortho; e.currentTarget.setAttribute('aria-pressed', String(cam.ortho)); GFX.dirty = true; });
    GFX.showMachine = S.showMachine !== false;
    $('btnMachine').hidden = false;
    // Kabine: aus · durchsichtig · geschlossen (mit Fenstern)
    {
      const CAB = { aus: 'Kabine: aus', glas: 'Kabine: durchsichtig', zu: 'Kabine: geschlossen' }, ORDER = ['glas', 'zu', 'aus'];
      GFX.cabin = CAB[S.ui.cabinStart] ? S.ui.cabinStart : CAB[S.cabin] ? S.cabin : 'glas';
      const b = $('btnCabin');
      const sync = () => { b.textContent = CAB[GFX.cabin]; b.setAttribute('aria-pressed', String(GFX.cabin !== 'aus')); };
      b.hidden = false; sync();
      b.addEventListener('click', () => { GFX.cabin = ORDER[(ORDER.indexOf(GFX.cabin) + 1) % 3]; S.cabin = GFX.cabin; saveState(); sync(); GFX.dirty = true; });
    }
    GFX.showWks = S.showWks !== false;
    $('btnWks').hidden = false;
    $('btnWks').setAttribute('aria-pressed', String(GFX.showWks));
    $('btnWks').addEventListener('click', e => {
      GFX.showWks = !GFX.showWks; S.showWks = GFX.showWks; saveState();
      e.currentTarget.setAttribute('aria-pressed', String(GFX.showWks)); GFX.dirty = true;
    });
    GFX.showTable = S.showTable !== false;
    $('btnTable').hidden = false;
    $('btnTable').setAttribute('aria-pressed', String(GFX.showTable));
    $('btnTable').addEventListener('click', e => {
      GFX.showTable = !GFX.showTable; S.showTable = GFX.showTable; saveState();
      e.currentTarget.setAttribute('aria-pressed', String(GFX.showTable)); GFX.dirty = true;
    });
    $('btnMachine').setAttribute('aria-pressed', String(GFX.showMachine));
    GFX.showColors = S.showColors !== false;
    $('btnCols').hidden = false; $('btnCols').setAttribute('aria-pressed', String(GFX.showColors));
    $('btnCols').addEventListener('click', e => { GFX.showColors = !GFX.showColors; S.showColors = GFX.showColors; saveState(); e.currentTarget.setAttribute('aria-pressed', String(GFX.showColors)); GFX.dirty = true; });
    GFX.showChips = S.showChips !== false; GFX.showCoolant = S.showCoolant !== false;
    $('btnChips').hidden = false; $('btnCool').hidden = false; if (!VIEW2D) $('vsecFx').hidden = false; else hid3.set($('vsecFx'), false);
    $('btnChips').setAttribute('aria-pressed', String(GFX.showChips));
    $('btnCool').setAttribute('aria-pressed', String(GFX.showCoolant));
    $('btnChips').addEventListener('click', e => { GFX.showChips = !GFX.showChips; S.showChips = GFX.showChips; saveState(); e.currentTarget.setAttribute('aria-pressed', String(GFX.showChips)); GFX.dirty = true; });
    $('btnCool').addEventListener('click', e => { GFX.showCoolant = !GFX.showCoolant; S.showCoolant = GFX.showCoolant; saveState(); e.currentTarget.setAttribute('aria-pressed', String(GFX.showCoolant)); GFX.dirty = true; });
    $('btnMachine').addEventListener('click', e => {
      GFX.showMachine = !GFX.showMachine; S.showMachine = GFX.showMachine; saveState();
      e.currentTarget.setAttribute('aria-pressed', String(GFX.showMachine)); GFX.fit(true);
    });

    /* --- Maus/Touch --- */
    const ptrs = new Map(); let mode = 'rot', pinch0 = 0, cen0 = null;
    const panBy = (dx, dy) => {
      const e0 = eye(), f = norm(sub(cam.target, e0));
      const up = Math.abs(cam.pitch) > 1.55 ? [-Math.cos(cam.yaw), -Math.sin(cam.yaw), 0] : [0, 0, 1];
      const r = norm(cross(f, up)), u = cross(r, f);
      const sc = 2 * cam.dist * Math.tan(cam.fov / 2) / canvas.clientHeight;
      for (let i = 0; i < 3; i++) cam.target[i] += (-r[i] * dx + u[i] * dy) * sc;
    };
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
      try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* ohne Capture */ }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      mode = e.button === 2 || e.button === 1 || e.shiftKey ? 'pan' : 'rot';
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); cen0 = [(a.x + b.x) / 2, (a.y + b.y) / 2]; }
    });
    canvas.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return;
      const p = ptrs.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch0 > 0 && d > 0) cam.dist = Math.max(5, Math.min(5000, cam.dist * pinch0 / d)); pinch0 = d;
        const c = [(a.x + b.x) / 2, (a.y + b.y) / 2];
        if (cen0) panBy(c[0] - cen0[0], c[1] - cen0[1]);
        cen0 = c;
      } else if (mode === 'rot') {
        cam.yaw -= dx * 0.008; cam.pitch = Math.max(-1.45, Math.min(Math.PI / 2 - 0.0001, cam.pitch + dy * 0.008));
      } else panBy(dx, dy);
      GFX.dirty = true;
    });
    const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) { pinch0 = 0; cen0 = null; } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist *= Math.exp(e.deltaY * 0.0012); cam.dist = Math.max(5, Math.min(5000, cam.dist)); GFX.dirty = true; }, { passive: false });

    /* --- Theme --- */
    let bg = [0.8, 0.83, 0.86], rawCol = [0.72, 0.75, 0.78];
    function readTheme() {
      const cs = getComputedStyle(document.documentElement);
      const v = cs.getPropertyValue('--view-bg').trim();
      if (/^#[0-9a-f]{6}$/i.test(v)) bg = hex(v);
      const r = cs.getPropertyValue('--stock').trim();
      if (/^#[0-9a-f]{6}$/i.test(r)) rawCol = hex(r);
      GFX.dirty = true;
    }
    readTheme(); GFX.readTheme = readTheme;
    new MutationObserver(readTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readTheme); } catch (e) { /* alt */ }
    const palFlat = new Float32Array(72);
    const updPal = () => { for (let i = 0; i < 24; i++) { const c = hex(S.tools[i] ? toolColor(S.tools[i]) : PAL_COLORS[i % 8]); palFlat.set(c, i * 3); } };

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; GFX.dirty = true; }
    }
    new ResizeObserver(resize).observe(canvas);

    function project(p) {
      const x = p[0], y = p[1], z = p[2], m = VP;
      const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (cw <= 0) return null;
      return [(cx / cw * 0.5 + 0.5) * canvas.clientWidth, (1 - (cy / cw * 0.5 + 0.5)) * canvas.clientHeight];
    }
    function placeLabel(el, p) {
      const q = project(p);
      if (!q) { el.hidden = true; return; }
      el.hidden = false; el.style.transform = `translate(${q[0] + 4}px, ${q[1] - 18}px)`;
    }

    // Bildschirmfoto der 3D-Ansicht (für Tests; die Zeichenfläche selbst lässt sich nicht zuverlässig auslesen)
    let capReq = null;
    GFX.capture = () => new Promise(res => { capReq = res; GFX.dirty = true; });
    G3.draw = (cs) => {
      resize();
      if (!canvas.width || !canvas.height || canvas.hidden) return;
      if (OFF && !capReq) return;
      targets();
      const e = matrices();
      uoff = 0;
      if (SIM.voxOn && SIM.vox) voxPrepare();
      const enc = device.createCommandEncoder();
      const cap = capReq ? device.createTexture({ size: [texW, texH], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }) : null;
      const pass = enc.beginRenderPass({
        colorAttachments: [{ view: msView, resolveTarget: cap ? cap.createView() : gctx.getCurrentTexture().createView(), clearValue: { r: bg[0], g: bg[1], b: bg[2], a: 1 }, loadOp: 'clear', storeOp: 'discard' }],
        depthStencilAttachment: { view: depthView, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' }
      });
      const drawMesh = (mm, o, pipe = meshPipe, w = 1) => {
        if (!mm) return;
        pass.setPipeline(pipe); pass.setBindGroup(0, bgS, [ublock(o, w)]);
        pass.setVertexBuffer(0, mm.bufs[0]); pass.setVertexBuffer(1, mm.bufs[1]); pass.setVertexBuffer(2, mm.bufs[2]);
        pass.draw(mm.count);
      };

      // herausgenommenes Bauteil: alles andere ausblenden
      partUI();
      const partOn = !!PART.shaded;
      // Maschine: Tisch fährt X/Y, Spindelkopf fährt Z
      const M = GFX.showMachine && !partOn ? GFX.mach : null;
      // Geschwenkte Bearbeitungsebene (G15/G16): mit Maschine wird die Lage aufgeteilt in
      // Schwenktisch A (um X) + Rundtisch C (um Z) für das Werkstück und Schwenkkopf B (um Y) für das Werkzeug.
      // Zerlegung R = Rz(c)·Rx(x)·Ry(y)  →  Tisch T = Rx(−x)·Rz(−c), Kopf B = y; dann gilt T·R = Ry(B).
      const Rf = cs.m && cs.m.frame && cs.m.frame.R ? cs.m.frame.R : null;
      const hasTool = cs.tool >= 0 && S.tools[cs.tool];
      const LtT = hasTool ? (P => P[P.length - 1].z)(PAL.toolOutline(S.tools[cs.tool])) : 0;
      let TM = M_ID, TA = M_ID, beta = 0;
      if (M && GFX.swivel) {
        const [ax, b, cz] = swivelAngles(cs);
        beta = b;
        const sw = GFX.swivel;
        TA = Math.abs(ax) > 1e-9 ? rotM('x', -ax, [0, sw.yA, sw.zA]) : M_ID;
        const TC = Math.abs(cz) > 1e-9 ? rotM('z', -cz, [sw.xc, sw.yc, 0]) : M_ID;
        TM = mulM(TA, TC);
      }
      const tipT = M ? apM(TM, [cs.pos.x, cs.pos.y, cs.pos.z]) : [cs.pos.x, cs.pos.y, cs.pos.z];
      const hv = [Math.sin(beta), 0, Math.cos(beta)];
      // Werkzeugachse ohne Maschine: wie programmiert (Werkstück bleibt liegen)
      const piv = M ? [tipT[0] + hv[0] * (LtT + M.PV), tipT[1] + hv[1] * (LtT + M.PV), tipT[2] + hv[2] * (LtT + M.PV)] : null;
      const sh = [0, 0, 0];   // der Tisch fährt nicht mehr: X, Y, Z macht der Kopf
      GFX.lastSh = sh; GFX.lastTM = TM; GFX.lastBeta = M ? beta : 0; GFX.lastTip = [tipT[0] + sh[0], tipT[1] + sh[1], tipT[2]];
      const tipX = tipT[0] + sh[0], tipY = tipT[1] + sh[1];
      if (GFX.showTable && !partOn) { MODEL = TA; drawMesh(fixture, sh); MODEL = TM; drawMesh(clamps, sh); MODEL = M_ID; }
      if (M) {
        const fromAbove = cam.pitch > 1.2;
        drawMesh(M.bed, [0, 0, 0]);
        if (GFX.cabin !== 'aus' && cam.pitch <= 1.2) drawMesh(M.panel, [0, 0, 0]);
        if (!fromAbove) {
          const hd = [piv[0] - M.sx, piv[1] - M.sy, piv[2] - M.PV];
          drawMesh(M.bridge, [0, 0, 0]);
          drawMesh(M.zstrip, [hd[0], 0, 0]);
          drawMesh(M.carriage, [hd[0], 0, hd[2]]);
          drawMesh(M.head, hd);
          MODEL = Math.abs(beta) > 1e-9 ? rotM('y', beta, [M.sx, M.sy, M.PV]) : M_ID;
          drawMesh(M.swing, hd);
          MODEL = M_ID;
        }
      }

      // Rohteil (Volumenmodell) bzw. berechnetes Fertigteil
      if (partOn) {
        updPal();
        const ck = (GFX.showColors === false ? 'n' : 'c') + rawCol.join(',') + Array.from(palFlat).join(',');
        if (!partGpu || ck !== partColKey) {
          if (partGpu) voxFree(partGpu);
          const ps = PART.shaded, tid = new Uint8Array(ps.tool.length);
          for (let i = 0; i < tid.length; i++) tid[i] = ps.tool[i] + 1;
          partGpu = voxUpload({ pos: ps.pos, nor: ps.nor, tid, idx: ps.idx }); partColKey = ck;
        }
      }
      if (partOn || (SIM.voxOn && SIM.vox && voxMeshes.size)) {
        const tu = tapUniforms(), ex = new Float32Array(BIG / 4 - 40);
        ex.set(tu.ex.subarray(0, 96), 0); ex.set(tu.ex.subarray(96), 96);
        MODEL = TM; const uo = ublock(sh, 1, [tu.n, ST().H, 0, 0], ex, BIG); MODEL = M_ID;
        pass.setPipeline(voxPipe); pass.setBindGroup(0, bgB, [uo]);
        for (const m of (partOn ? [partGpu] : voxMeshes.values())) {
          pass.setVertexBuffer(0, m.bufs[0]); pass.setVertexBuffer(1, m.bufs[1]); pass.setVertexBuffer(2, m.bufs[2]);
          pass.setIndexBuffer(m.bufs[3], 'uint32'); pass.drawIndexed(m.count);
        }
      }

      // Werkzeug
      if (partOn) { /* Fertigteilansicht: ohne Werkzeug */ }
      else if (cs.tool >= 0) drawMesh(toolMesh(cs.tool, M ? (Math.abs(beta) > 1e-9 ? [Math.cos(beta), 0, Math.sin(beta), 0, 1, 0, -Math.sin(beta), 0, Math.cos(beta)] : null) : Rf, !!(cs.m && cs.m.spindle && cs.m.spindle !== 'M5' && !(SIM.res && SIM.T >= SIM.res.total - 1e-9))), [tipX, tipY, tipT[2]]);   // am Programmende (M5/M30) steht die Spindel
      else if (!M) {
        if (!GFX.nose) { const g = { p: [], n: [], c: [] }; boxGeo(g, -10, -10, 0, 10, 10, 30, [0.3, 0.32, 0.35]); GFX.nose = makeMesh(g.p, g.n, g.c); }
        drawMesh(GFX.nose, [cs.pos.x, cs.pos.y, cs.pos.z]);
      }

      // Späne und Kühlmittel
      if (!partOn) { MODEL = TM; FX.draw(pass, sh); MODEL = M_ID; }

      // Kabine zuletzt (durchsichtig bzw. mit Glasfenstern)
      if (M && GFX.cabin !== 'aus' && cam.pitch <= 1.2) {
        if (GFX.cabin === 'zu') { drawMesh(M.cab, [0, 0, 0]); drawMesh(M.glass, [0, 0, 0], meshPipeG, 0.22); }
        else { drawMesh(M.cab, [0, 0, 0], meshPipeG, 0.12); drawMesh(M.glass, [0, 0, 0], meshPipeG, 0.08); }
      }

      // Werkstückkoordinatensystem
      let fr = cs.m && cs.m.frame ? cs.m.frame : null;
      if (!fr) { const z = toInt(S.zero.G54); fr = { ox: z.x, oy: z.y, oz: z.z, phi: 0, mx: 1, my: 1 }; }
      const wOn = !partOn && GFX.showWks && !(cs.m && cs.m.zp === 'G53' && !(cs.m.frame && cs.m.frame.shifted));
      if (wOn) {
        const wk = [fr.ox, fr.oy, fr.oz, fr.phi, fr.mx, fr.my, S.stock.L, S.stock.B, fr.R ? fr.R.join(':') : ''].join(',');
        if (wk !== wksKey) { buildWks(fr); wksKey = wk; }
        MODEL = TM; drawMesh(wksMesh, sh, meshPipeT, 0.7); MODEL = M_ID;
      }
      const off = { x: fr.ox, y: fr.oy, z: fr.oz };
      // Linien
      const drawLine = (L, pipe, ghost, Mm = TM) => { if (!L) return; MODEL = Mm; pass.setPipeline(pipe); pass.setBindGroup(0, bgS, [ublock(sh, 1, [SIM.T, ghost, 0, 0])]); MODEL = M_ID; pass.setVertexBuffer(0, L.buf); pass.draw(L.count); };
      if (GFX.showWks && !partOn) drawLine(axisL, linePipeA, 0, TA);
      if (partOn) { /* nur das Bauteil */ }
      else if (GFX.showPath && pathL) { drawLine(pathL, linePipeA, 1); drawLine(pathL, linePipeD, 0); }
      if (GFX.showContour && contL && !partOn) { drawLine(contL, linePipeA, 1); drawLine(contL, linePipeD, 0); }
      pass.end();
      device.queue.writeBuffer(ubuf, 0, ustage.buffer, 0, Math.max(uoff, SLOT));
      let rb = null, bpr = 0;
      if (cap) { bpr = Math.ceil(texW * 4 / 256) * 256; rb = device.createBuffer({ size: bpr * texH, usage: BU.COPY_DST | BU.MAP_READ }); enc.copyTextureToBuffer({ texture: cap }, { buffer: rb, bytesPerRow: bpr }, [texW, texH]); }
      device.queue.submit([enc.finish()]);
      if (cap) {
        const res = capReq; capReq = null; const W = texW, H = texH, bgr = format.startsWith('bgra');
        rb.mapAsync(GPUMapMode.READ).then(() => {
          const src = new Uint8Array(rb.getMappedRange()), img = new ImageData(W, H);
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = y * bpr + x * 4, b = (y * W + x) * 4; img.data[b] = src[a + (bgr ? 2 : 0)]; img.data[b + 1] = src[a + 1]; img.data[b + 2] = src[a + (bgr ? 0 : 2)]; img.data[b + 3] = 255; }
          rb.unmap(); rb.destroy(); cap.destroy();
          const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; c2.getContext('2d').putImageData(img, 0, 0); res(c2.toDataURL('image/png'));
        });
      }
      if (GFX.again) { GFX.again = false; GFX.dirty = true; requestAnimationFrame(() => { GFX.dirty = true; }); }

      const onT = (A, p) => { const q = apM(A, p); return [q[0] + sh[0], q[1] + sh[1], q[2]]; };
      placeLabel($('lblW'), onT(TM, [off.x, off.y, off.z]));
      $('lblW').hidden = $('lblW').hidden || !wOn;
      ['lblWX', 'lblWY', 'lblWZ'].forEach((id, i) => {
        if (wOn && wksTips) placeLabel($(id), onT(TM, wksTips[i]));
        else $(id).hidden = true;
      });
      if (GFX.showWks && !partOn) placeLabel($('lblM'), onT(TA, [MO.x, MO.y, MO.z])); else $('lblM').hidden = true;
    };
  }

  /* ---------------- Geräusche (Web Audio, synthetisch) ---------------- */
  const SND = (() => {
    let ac = null, master, spin = {}, cut = {}, rap = {}, cool = {}, on = S.sound === true, cutLvl = 0, lastRem = 0;
    function noiseBuf() {
      const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return b;
    }
    function noiseSrc(buf) { const n = ac.createBufferSource(); n.buffer = buf; n.loop = true; n.start(); return n; }
    function init() {
      if (ac) return true;
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      try { ac = new AC(); } catch (e) { return false; }
      master = ac.createGain(); master.gain.value = vol(); master.connect(ac.destination);
      const nb = noiseBuf();
      // Spindel: Motorbrummen + Pfeifen
      spin.g = ac.createGain(); spin.g.gain.value = 0; spin.g.connect(master);
      spin.o1 = ac.createOscillator(); spin.o1.type = 'sawtooth'; spin.o2 = ac.createOscillator(); spin.o2.type = 'sine';
      spin.lp = ac.createBiquadFilter(); spin.lp.type = 'lowpass'; spin.lp.frequency.value = 900;
      const g1 = ac.createGain(); g1.gain.value = 0.35; const g2 = ac.createGain(); g2.gain.value = 0.25;
      spin.o1.connect(g1).connect(spin.lp).connect(spin.g); spin.o2.connect(g2).connect(spin.g);
      spin.o1.start(); spin.o2.start();
      // Zerspanen: gefiltertes Rauschen + Schneideneingriff (Zahnfrequenz)
      cut.g = ac.createGain(); cut.g.gain.value = 0; cut.g.connect(master);
      cut.bp = ac.createBiquadFilter(); cut.bp.type = 'bandpass'; cut.bp.Q.value = 1.2;
      noiseSrc(nb).connect(cut.bp).connect(cut.g);
      cut.tg = ac.createGain(); cut.tg.gain.value = 0; cut.tg.connect(master);
      cut.to = ac.createOscillator(); cut.to.type = 'square';
      cut.tl = ac.createBiquadFilter(); cut.tl.type = 'lowpass'; cut.tl.frequency.value = 1400;
      cut.to.connect(cut.tl).connect(cut.tg); cut.to.start();
      // Eilgang: Servopfeifen
      rap.g = ac.createGain(); rap.g.gain.value = 0; rap.g.connect(master);
      rap.o = ac.createOscillator(); rap.o.type = 'triangle'; rap.o.frequency.value = 520; rap.o.connect(rap.g); rap.o.start();
      // Kühlmittel: Rauschen hochpass
      cool.g = ac.createGain(); cool.g.gain.value = 0; cool.g.connect(master);
      cool.hp = ac.createBiquadFilter(); cool.hp.type = 'highpass'; cool.hp.frequency.value = 2500;
      noiseSrc(nb).connect(cool.hp).connect(cool.g);
      return true;
    }
    const set = (p, v, t = 0.08) => p.setTargetAtTime(v, ac.currentTime, t);
    function clunk() {
      if (!ac || !on) return;
      const t0 = ac.currentTime;
      [0, 0.35, 0.9].forEach((d, k) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(k === 1 ? 180 : 110, t0 + d); o.frequency.exponentialRampToValueAtTime(45, t0 + d + 0.15);
        g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.5, t0 + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.25);
        o.connect(g).connect(master); o.start(t0 + d); o.stop(t0 + d + 0.3);
      });
    }
    let lastMove = null;
    // abgetragenes Volumen: aus dem 3D-Modell (das Höhenfeld kennt keine Hinterschnitte – z. B. zweiter Gewindeumlauf)
    const removedNow = () => SIM.voxOn && SIM.vox ? SIM.vox.removed : stock ? stock.removed : 0;
    function update(dt, cs) {
      if (!ac) return;
      const play = on && SIM.playing && cs && cs.m;
      if (!play) { set(spin.g.gain, 0, 0.15); set(cut.g.gain, 0); set(cut.tg.gain, 0); set(rap.g.gain, 0); set(cool.g.gain, 0, 0.15); lastRem = removedNow(); return; }
      const m = cs.m, tl = cs.tool >= 0 ? S.tools[cs.tool] : null;
      const n = m.spindle === 'M5' ? 0 : (m.n || 0);
      // Spindel
      const f0 = Math.max(30, n / 60);
      set(spin.o1.frequency, f0); set(spin.o2.frequency, Math.min(4000, f0 * 6));
      set(spin.g.gain, n > 0 && S.snd.spin === true ? 0.05 + Math.min(0.05, n / 400000) : 0, 0.3);
      // Zerspanungsrate
      const rem = removedNow(), dRem = Math.max(0, rem - lastRem); lastRem = rem;
      const rate = dt > 0 ? dRem / dt / Math.max(1, SIM.speed) : 0;
      cutLvl += ((rate > 0.01 ? Math.min(1, 0.25 + Math.log10(1 + rate) / 3) : 0) - cutLvl) * Math.min(1, dt * 8);
      let band = 2200, tone = 0, toneG = 0, noiseG = 0.22;
      const type = tl ? tl.type : 'flat';
      if (type === 'drill' || type === 'center') { band = 900; tone = Math.max(60, n / 60 * 2); toneG = 0.04; noiseG = 0.25; }
      else if (type === 'tap') { band = 400; tone = Math.max(40, n / 60); toneG = 0.06; noiseG = 0.18; }
      else if (type === 'face') { band = 1500; tone = n / 60 * (tl.z || 4); toneG = 0.07; noiseG = 0.25; }
      else { band = type === 'chamfer' ? 2800 : 2000; tone = n / 60 * (tl && tl.z || 3); toneG = 0.05; noiseG = 0.2; }
      set(cut.bp.frequency, band); set(cut.to.frequency, Math.max(30, Math.min(3000, tone)));
      const cOn = S.snd.cut === true ? 1 : 0;
      set(cut.g.gain, cutLvl * noiseG * cOn, 0.05); set(cut.tg.gain, cutLvl * toneG * cOn, 0.05);
      // Eilgang
      const rapid = m.kind === 'G0' || (m.kind === 'WZW' && !(m.len < 1e-9));
      set(rap.g.gain, rapid && S.snd.rap === true ? 0.035 : 0, 0.06); if (rapid) set(rap.o.frequency, 480 + Math.min(400, (m.vf || 0) / 30));
      // Kühlmittel
      set(cool.g.gain, m.coolant && n > 0 && S.snd.cool === true ? 0.03 : 0, 0.2);
      // Werkzeugwechsel
      if (m !== lastMove && m.label === 'Werkzeugwechsel') clunk();
      lastMove = m;
    }
    const KINDS = ['spin', 'cut', 'rap', 'cool'];
    const anyKind = () => KINDS.some(k => S.snd[k] === true);
    // Ton-Knopf: ein = mindestens eine Geräuschart an; beim Einschalten ohne gewählte Art alle einschalten
    function setOn(v) {
      if (v && !anyKind()) for (const k of KINDS) S.snd[k] = true;
      on = v; S.sound = v; saveState(); saveTon(); syncBtn();
      if (v) start(); else if (ac) master.gain.setTargetAtTime(0, ac.currentTime, 0.05);
    }
    // nach einer Änderung in den Einstellungen
    function sync() { const v = anyKind(); if (v !== on) setOn(v); else if (v) start(); }
    function syncBtn() { }
    function start() {
      if (!on) return;
      if (!init()) return;
      if (ac.state !== 'running') { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); }
      master.gain.setTargetAtTime(document.hidden ? 0 : vol(), ac.currentTime, 0.05);
    }
    const vol = () => Math.max(0, Math.min(1, (S.snd.vol ?? 60) / 100));
    function setVol() { if (ac && on) master.gain.setTargetAtTime(vol(), ac.currentTime, 0.05); }
    // iPad/iPhone: auch bei Stummschalter abspielen (Safari 16.4+)
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* älterer Browser */ }
    // Browser erlauben Ton nur nach einer Bedienung: bei jeder Berührung/Taste den Audiokontext (wieder) freischalten.
    // Safari hält ihn sonst angehalten, wenn er außerhalb eines Klicks entstand, oder nach Sperrbildschirm/App-Wechsel.
    for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, () => { if (on && (!ac || ac.state !== 'running')) start(); }, { capture: true, passive: true });
    // im Hintergrund still (die Animation läuft dort nicht weiter, sonst bliebe der letzte Ton stehen)
    document.addEventListener('visibilitychange', () => { if (!ac || !on) return; if (document.hidden) master.gain.setTargetAtTime(0, ac.currentTime, 0.02); else start(); });
    return { update, start, setOn, setVol, sync, KINDS, get on() { return on; }, get dbg() { return { ac, spin, cut, rap, cool, master, cutLvl }; } };
  })();
  window.PAL_SND = SND;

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
    }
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

