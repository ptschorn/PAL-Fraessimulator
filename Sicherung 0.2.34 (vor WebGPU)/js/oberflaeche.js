/* ===== Oberfläche, Simulation und 3D-Darstellung ===== */
(() => {
  const $ = id => document.getElementById(id);
  const $$ = sel => [...document.querySelectorAll(sel)];
  const fmt = (v, d = 3) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–');
  const clone = o => JSON.parse(JSON.stringify(o));
  const PAL_COLORS = ['#e8a33d', '#3d8fe8', '#36b37e', '#d65db1', '#e8603d', '#8a6be8', '#2fb8c9', '#b5a92f'];
  const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const autoColor = nr => PAL_COLORS[((nr || 1) - 1 + 800) % 8];
  const toolColor = t => (t && typeof t === 'object' ? (/^#[0-9a-f]{6}$/i.test(t.color || '') ? t.color : autoColor(t.nr)) : autoColor(t));
  const SWATCHES = ['#e8a33d', '#3d8fe8', '#36b37e', '#d65db1', '#e8603d', '#8a6be8', '#2fb8c9', '#b5a92f', '#d64545', '#5c6bc0', '#7cb342', '#8d6e63'];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const LH = 26;
  /* Maschinennullpunkt M links vorne auf der Tischoberfläche. Intern rechnet die Simulation mit der Rohteilunterseite
     auf Z 0; MO ist die Lage von M in diesem internen System. Angezeigt und eingegeben wird immer echtes MKS. */
  const MO = { x: -110, y: -45, z: -12 };            // Rohteilunterseite liegt 12 mm über dem Tisch (Parallelunterlagen), mit Schraubstock 52 mm
  const VISE_H = 40;                                    // Höhe des Schraubstocks unter den Parallelunterlagen
  const setMO = () => { MO.z = -(12 + (S && S.machine && S.machine.vise ? VISE_H : 0)); };
  const MO_V3 = { x: 450, y: 260, z: 400 };            // v3: M am Ende der Verfahrwege
  const toInt = p => ({ x: p.x + MO.x, y: p.y + MO.y, z: p.z + MO.z });
  const ST = () => ({ ...S.stock, x0: S.stock.x0 + MO.x, y0: S.stock.y0 + MO.y });
  const num = v => (Math.round(v * 1000) / 1000).toString().replace('.', ',');
  const MATS = { alu: ['Aluminium', '#b8c0c9'], steel: ['Stahl', '#8f98a3'], pom: ['Kunststoff', '#e4dfd2'] };

  /* ---------------- Zustand ---------------- */
  const STORE_KEY = 'pal-fraessim-v1';
  let LESSON = null;   // Programm aus Befehlsübersicht/Tutorial: { back, snap } – eigenes Projekt wird danach wiederhergestellt
  let S = loadState();
  function loadState() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { s = null; }
    const d = clone(DEFAULTS);
    // erster Start: kein Projekt geladen – leeres Programm mit Standard-Werkzeugtabelle
    if (!s || !s.tools) return { ...d, ...clone(EXAMPLES.find(x => x.id === 'vorlage').setup), code: '', cur: { id: null, name: '' }, v: 7, ui: { help: true, keys: true } };
    if (!(s.v >= 2)) { for (const t of d.tools) if (!s.tools.some(x => x.nr === t.nr)) s.tools.push(t); s.v = 2; }
    const v0 = s.v || 0;
    if (!(v0 >= 4)) migrateMks(s); else if (v0 === 6) unshiftVise(s);
    if (!(v0 >= 5)) { if (s.machine && (!s.machine.res || s.machine.res === 360)) s.machine.res = 560; }   // Standard jetzt „fein“
    s.v = 7;
    return { v: 7,
      stock: { ...d.stock, ...s.stock }, zero: { ...d.zero, ...s.zero },
      machine: { ...d.machine, ...s.machine, tcp: { ...d.machine.tcp, ...(s.machine || {}).tcp } },
      tools: s.tools, code: typeof s.code === 'string' ? s.code : EXAMPLES[0].code, cur: s.cur || { id: null, name: '' },
      showMachine: s.showMachine, showTable: s.showTable, showWks: s.showWks, showChips: s.showChips, showCoolant: s.showCoolant, showColors: s.showColors, showPath: s.showPath, showContour: s.showContour, sound: s.sound, ui: { help: true, keys: true, ...(s.ui || {}) }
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
    saveTimer = setTimeout(() => { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* ohne Speicher */ } }, 400);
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
      let nn = n + 10;
      if (after && +after[1] <= nn) nn = +after[1] - n > 1 ? n + Math.floor((+after[1] - n) / 2) : null;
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
    $('btnKeysTog').setAttribute('aria-pressed', String(!!S.ui.keys));
    // Tablet: Bei eingeblendetem Tastenfeld keine Bildschirmtastatur ausfahren (Cursor bleibt sichtbar)
    inp.inputMode = ta.inputMode = S.ui.keys ? 'none' : 'text';
    updateHelp();
  }
  $('btnKeysTog').addEventListener('click', () => { S.ui.keys = !S.ui.keys; saveState(); applyUiToggles(); });

  /* ---------------- Befehlshilfe ---------------- */
  const ICON_WARN = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#046b6c" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 3l9.5 17h-19z"/><path d="M12 10v4.5M12 17.5h.01"/></svg>';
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
    const sk = H.sk ? CMDHELP.SK[H.sk] : '';
    box.innerHTML = `<div class="ch-h">${ICON_INFO}<b>${esc(H.t)}</b><span>aktueller Satz</span></div>
      ${params || sk ? `<div class="ch-b">${sk}<div class="ch-p">${params || '<span></span><span>keine weiteren Adressen</span>'}</div></div>` : ''}
      ${H.n || hasReq ? `<div class="ch-note">${hasReq ? '<span class="a req">▭</span> = mindestens nötig. ' : ''}${esc(H.n || '')}</div>` : ''}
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
        ${H.n || hasReq ? `<div class="ch-note">${hasReq ? '<span class="a req">▭</span> = mindestens nötig. ' : ''}${esc(H.n || '')}</div>` : ''}`;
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
    for (const th of SIM.res.threads || []) SIM.taps.push({ ...th });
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
    SIM.stopAt = null; SIM.playing = true; setStatus('Läuft');
  }
  function pause() { SIM.playing = false; SIM.stopAt = null; setStatus('Pause'); }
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
    SIM.single = single;
    $('mAuto').setAttribute('aria-pressed', String(!single)); $('mSingle').setAttribute('aria-pressed', String(single));
    updateMode();
  }
  $('mAuto').addEventListener('click', () => setMode(false));
  $('mSingle').addEventListener('click', () => setMode(true));
  $('btnPlay').addEventListener('click', cycleStart);
  $('btnEnd').addEventListener('click', toEnd);
  $('btnReset').addEventListener('click', () => { SIM.playing = false; resetSim(); setStatus('Bereit'); renderMessages(); renderEditor(); renderPlist(); });
  $('speedSel').addEventListener('change', e => { SIM.speed = +e.target.value; });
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
  const MODE = { start: ['START', 'setup'], befehle: ['BEFEHLE', 'setup'], uebungen: ['ÜBUNGEN', 'setup'], tutorial: ['TUTORIAL', 'setup'], prog: ['BEARBEITEN', 'edit'], tools: ['EINRICHTEN', 'setup'], stock: ['EINRICHTEN', 'setup'], files: ['PROJEKTE', 'setup'], help: ['HILFE', 'setup'] };
  function updateMode() {
    const [t, m] = screen === 'sim' ? (SIM.single ? ['EINZELSATZ', 'single'] : ['AUTOMATIK', 'auto']) : MODE[screen];
    $('mode').textContent = t; $('mode').dataset.m = m;
  }
  function isDirty(s) { return (s === 'tools' && TOOLED.dirty) || (s === 'stock' && STOCKED.dirty); }
  let pendingGo = null;
  const AREA = { start: 'start', befehle: 'befehle', uebungen: 'uebungen', tutorial: 'tutorial' };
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
    updateMode(); updateSetupKeys();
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
  /* Einstellungen: Darstellung (hell/dunkel) und Auflösung des Werkstücks */
  {
    const back = $('setBack');
    const syncSet = () => {
      const light = document.documentElement.dataset.theme === 'light';
      for (const b of $$('#setTheme [data-th]')) b.setAttribute('aria-pressed', String((b.dataset.th === 'light') === light));
      $('setRes').value = String(S.machine.res);
    };
    const open = v => { back.hidden = !v; if (v) { syncSet(); $('setClose').focus(); } else $('btnSet').focus(); };
    $('btnSet').addEventListener('click', () => open(true));
    $('setClose').addEventListener('click', () => open(false));
    back.addEventListener('click', e => { if (e.target === back) open(false); });
    back.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
    $('setTheme').addEventListener('click', e => {
      const b = e.target.closest('[data-th]'); if (!b) return;
      if (b.dataset.th === 'light') document.documentElement.dataset.theme = 'light'; else delete document.documentElement.dataset.theme;
      try { localStorage.setItem('pal-theme', b.dataset.th); } catch (er) { /* ohne Speicher */ }
      syncSet(); GFX.dirty = true;
    });
    $('setRes').addEventListener('change', e => {
      const v = +e.target.value;
      S.machine.res = v; if (STOCKED.D && STOCKED.D.machine) STOCKED.D.machine.res = v;
      saveState(); interpret(true); GFX.dirty = true;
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
    lc: ['Schneidenlänge', 'mm'], L: ['Auskraglänge', 'mm'], z: ['Schneiden z', '']
  };
  const TYPE_ICON = {
    flat: '<rect x="8" y="2" width="10" height="26" fill="currentColor"/>',
    face: '<rect x="3" y="14" width="20" height="8" fill="currentColor"/><rect x="9" y="2" width="8" height="12" fill="currentColor"/>',
    ball: '<path d="M8 2h10v21a5 5 0 0 1-10 0z" fill="currentColor"/>',
    torus: '<path d="M6 2h14v20a4 4 0 0 1-4 4h-6a4 4 0 0 1-4-4z" fill="currentColor"/>',
    drill: '<path d="M8 2h10v19l-5 7-5-7z" fill="currentColor"/>',
    center: '<path d="M7 2h12v14l-6 11-6-11z" fill="currentColor"/>',
    chamfer: '<path d="M10 2h6v13h5l-6 10h-4L5 15h5z" fill="currentColor"/>',
    tap: '<path d="M9 2h8v24H9z" fill="currentColor"/><path d="M8 10h10M8 14h10M8 18h10M8 22h10" stroke="#fff" stroke-width="1.2"/>',
    thread: '<path d="M10 2h6v14h-6z" fill="currentColor"/><path d="M6 16h14v10H6z" fill="currentColor"/><path d="M5 19h16M5 23h16" stroke="#fff" stroke-width="1.3"/>'
  };
  const TYPE_SHORT = { flat: 'Schaft', face: 'Plan', ball: 'Radius', torus: 'Torus', drill: 'Bohrer', center: 'Anbohrer', chamfer: 'Fase', tap: 'Gewinde', thread: 'Gew.-Fräs.' };
  function rAngle(t) {
    if (t.type === 'ball') return 'R' + fmt(t.D / 2, 1).replace(',0', '');
    if (t.type === 'torus') return 'r' + fmt(t.rc, 1).replace(',0', '');
    if (t.type === 'drill' || t.type === 'center' || t.type === 'chamfer') return fmt(t.angle, 0) + '°';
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
        <td class="l tn"><span class="tsw" style="background:${toolColor(t)}"></span>T${t.nr}</td><td class="l ui">${esc(t.name)}</td>
        <td>${fmt(t.D, 1)}</td><td>${rAngle(t)}</td><td>${fmt(t.lc, 0)}</td><td>${fmt(t.L, 0)}</td><td>${fmt(t.z, 0)}</td></tr>`).join('') ||
        '<tr><td colspan="7" class="l ui" style="color:var(--muted)">Keine Werkzeuge – mit „Neues Werkzeug“ anlegen.</td></tr>';
      $('toolCount').textContent = `${this.D.length} Werkzeug${this.D.length === 1 ? '' : 'e'}`;
    },
    detail() {
      const t = this.D[this.sel];
      if (!t) { $('tdTitle').textContent = 'Kein Werkzeug'; $('tdSketch').innerHTML = ''; $('tdColor').innerHTML = ''; $('tdTypes').innerHTML = ''; $('tdFields').innerHTML = ''; $('tdHint').innerHTML = ''; return; }
      $('tdTitle').textContent = `T${t.nr} · ${t.name}`;
      $('tdState').textContent = this.dirty ? 'geändert – noch nicht übernommen' : 'wird bearbeitet';
      $('tdSketch').innerHTML = toolSketch(t);
      $('tdTypes').innerHTML = Object.keys(TOOL_TYPES).map(k => `<button class="typ" type="button" data-type="${k}" aria-pressed="${k === t.type}" title="${TOOL_TYPES[k].label}"><svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true" style="color:${k === t.type ? toolColor(t) : '#8f99a4'}">${TYPE_ICON[k]}</svg>${TYPE_SHORT[k]}</button>`).join('');
      const fld = (k, lbl, unit, val, type = 'number', extra = '') => `<label class="fld"${extra}><span class="lbl">${lbl}</span><span class="field"><input data-k="${k}" type="${type}" ${type === 'number' ? 'step="any" min="0" inputmode="none"' : ''} value="${esc(val)}">${unit ? `<em>${unit}</em>` : ''}</span></label>`;
      $('tdFields').innerHTML = fld('nr', 'T-Nummer', '', t.nr) + fld('name', 'Bezeichnung', '', t.name, 'text') +
        TOOL_TYPES[t.type].fields.map(f => fld(f, FIELD[f][0], FIELD[f][1], t[f])).join('');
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
      else if (t.type === 'thread') txt = 'Gewindefräsen mit G88: Steigung D und Anzahl der Gewinderillen Q stehen im Zyklus. Ø D muss kleiner als das Kernloch sein.';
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
  $('tdTypes').addEventListener('click', e => {
    const b = e.target.closest('[data-type]'); if (!b) return;
    const t = TOOLED.D[TOOLED.sel], old = t.type; t.type = b.dataset.type;
    if (t.name === TOOL_TYPES[old].label || t.name.startsWith(TOOL_TYPES[old].label.split(' ')[0])) t.name = TOOL_TYPES[t.type].label.replace(' (Kugel)', '');
    if (t.type === 'chamfer' && !(t.angle > 0 && t.angle < 180)) t.angle = 90;
    if (t.type === 'center') t.angle = 90;
    if (t.type === 'drill' && !(t.angle > 0)) t.angle = 118;
    if (t.type === 'drill' && old !== 'drill') t.angle = 118;
    if (t.type === 'chamfer' && t.lc < (t.D / 2 - t.tipD / 2)) t.lc = Math.ceil(t.D / 2);
    if (t.type === 'ball') t.rc = t.D / 2;
    if (t.type === 'torus' && !(t.rc > 0 && t.rc < t.D / 2)) t.rc = Math.min(2, t.D / 4);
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
      for (const b of $$('#extraPills [data-pt]')) b.setAttribute('aria-pressed', String(b.dataset.pt === sel));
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
  $('extraPills').addEventListener('click', e => { const b = e.target.closest('[data-pt]'); if (b) STOCKED.pick(b.dataset.pt); });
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
  {
    const back = $('helpBack');
    const open = v => { back.hidden = !v; if (v) $('helpClose').focus(); else $('btnHelp').focus(); };
    $('btnHelp').addEventListener('click', () => open(true));
    $('helpClose').addEventListener('click', () => open(false));
    back.addEventListener('click', e => { if (e.target === back) open(false); });
    back.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  }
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
    $('droM').textContent = `X ${fmt(p.x - MO.x)}  Y ${fmt(p.y - MO.y)}  Z ${fmt(p.z - MO.z)}`;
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
    return cs;
  }


  /* ---------------- Ansichtsmenü ---------------- */
  {
    const btn = $('btnView'), menu = $('vmenu');
    const set = open => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
    btn.addEventListener('click', () => set(menu.hidden));
    document.addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#viewMenu')) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { set(false); btn.focus(); } });
    menu.addEventListener('click', e => { if (e.target.closest('[data-view]')) set(false); });
  }
  /* ================= WebGL ================= */
  let canvas = $('gl');
  let glWhy = '';
  canvas.addEventListener('webglcontextcreationerror', e => { if (e.statusMessage) glWhy = e.statusMessage; });
  let gl = null;
  for (const opt of [{ antialias: true }, {}, { powerPreference: 'low-power' }]) {
    try { gl = canvas.getContext('webgl2', opt); } catch (e) { glWhy = e.message; }
    if (gl) break;
  }
  function syncPath() { $('btnPath').setAttribute('aria-pressed', String(GFX.showPath)); $('pathLegend').hidden = !(GFX.showPath || (GFX.showContour && SIM.res && SIM.res.contours && SIM.res.contours.length)); }
  const GFX = { dirty: true, toolMeshes: {}, showPath: S.showPath === true, showContour: S.showContour !== false, buildStock() {}, buildFixture() {}, buildPath() {}, fit() {} };
  /* Programmierte Kontur bei G41/G42: zeigt, dass der Fräser daneben fährt */
  $('btnContour').setAttribute('aria-pressed', String(GFX.showContour));
  $('btnContour').addEventListener('click', e => { GFX.showContour = !GFX.showContour; S.showContour = GFX.showContour; saveState(); e.currentTarget.setAttribute('aria-pressed', String(GFX.showContour)); syncPath(); GFX.dirty = true; });
  GFX.sideViews = S.sideViews === true;
  $('btnSides').setAttribute('aria-pressed', String(GFX.sideViews));
  $('btnSides').addEventListener('click', e => { GFX.sideViews = !GFX.sideViews; S.sideViews = GFX.sideViews; saveState(); e.currentTarget.setAttribute('aria-pressed', String(GFX.sideViews)); (GFX.fit2D || GFX.fit)(); });
  const cam = { yaw: -2.2, pitch: 0.62, dist: 260, target: [100, 70, 10], ortho: false, fov: 38 * Math.PI / 180 };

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

  // Ausweichlösung: ohne WebGL2 läuft nur die 2D-Simulation
  function init2D(reason) {
    gl = null;
    const c2 = canvas.cloneNode(false); canvas.replaceWith(c2); canvas = c2;
    let gl1 = false;
    try { gl1 = !!document.createElement('canvas').getContext('webgl'); } catch (e) { gl1 = false; }
    $('noGLWhy').textContent = (reason ? `Grund laut Browser: ${reason}. ` : '') +
      (gl1 ? 'WebGL 1 ist vorhanden, WebGL 2 nicht – meist ist die Grafikkarte bzw. der Treiber für den Browser gesperrt.'
           : 'Der Browser stellt gar kein WebGL bereit – meist ist die Hardwarebeschleunigung ausgeschaltet oder der Rechner läuft ohne Grafikkarte (VM, Remote-Desktop).');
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
    if (!init2D.done) { init2D.done = true; $('btnPath').addEventListener('click', () => { GFX.showPath = !GFX.showPath; S.showPath = GFX.showPath; saveState(); syncPath(); GFX.dirty = true; }); }
  }

  if (!gl) {
    init2D(glWhy);
  } else {
    try {
      setup3D();
      if (gl.isContextLost()) throw new Error('Grafikkontext sofort verloren');
      canvas.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        init2D('Der Grafikkontext ist abgestürzt'); GFX.buildStock(); GFX.fit();
      });
    } catch (e) { console.error(e); init2D('3D konnte nicht gestartet werden (' + String(e.message || e).slice(0, 120) + ')'); }
  }
  /* ---------- Umschalten 3D / 2D ---------- */
  let VIEW2D = false;
  const R2 = gl ? make2D($('gl2d')) : null;
  if (R2) {
    const g3 = { buildStock: GFX.buildStock, fit: GFX.fit, draw: GFX.draw };
    GFX.buildStock = () => { g3.buildStock(); R2.buildStock(); };
    GFX.fit = whole => { g3.fit(whole); R2.fit(); };
    GFX.draw = cs => (VIEW2D ? R2.draw(cs) : g3.draw(cs));
    GFX.fit2D = R2.fit;
    document.querySelectorAll('[data-view="top"]').forEach(b => b.addEventListener('click', () => { if (VIEW2D) R2.fit(); }));
  }
  const ONLY3D = '[data-view="iso"],[data-view="front"],[data-view="right"],#btnOrtho,#btnMachine,#btnTable,#btnChips,#btnCool';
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
  function setup3D() {
    gl.getExtension('EXT_color_buffer_float');
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = (vs, fs) => {
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace('[0]', '')] = gl.getUniformLocation(p, info.name); }
      return { p, u };
    };

    const stockP = prog(`#version 300 es
      in vec2 aIJ;
      uniform highp sampler2D uH; uniform highp sampler2D uOffT; uniform ivec2 uN; uniform vec2 uO; uniform vec2 uC; uniform float uBot; uniform mat4 uVP; uniform vec3 uShift; uniform float uFloor;
      out vec3 vPos; flat out float vTool; out float vH; out vec3 vN;
      float hh(int a, int b){ return texelFetch(uH, ivec2(clamp(a,0,uN.x-1), clamp(b,0,uN.y-1)), 0).r; }
      void main(){
        int i=int(aIJ.x), j=int(aIJ.y);
        bool bot = (i==-2 || i==uN.x+1 || j==-2 || j==uN.y+1);
        int ci=clamp(i,0,uN.x-1), cj=clamp(j,0,uN.y-1);
        float x = i<0 ? uO.x : (i>=uN.x ? uO.x+float(uN.x)*uC.x : uO.x+(float(i)+0.5)*uC.x);
        float y = j<0 ? uO.y : (j>=uN.y ? uO.y+float(uN.y)*uC.y : uO.y+(float(j)+0.5)*uC.y);
        vec2 t = texelFetch(uH, ivec2(ci,cj), 0).rg;
        vec2 of = (i >= 0 && i < uN.x && j >= 0 && j < uN.y) ? texelFetch(uOffT, ivec2(ci,cj), 0).rg : vec2(0.0);
        vPos = vec3(x + of.x, y + of.y, (bot || uFloor > 0.5) ? uBot : t.r) + uShift; vTool = t.g; vH = t.r;
        // Wandrichtung aus großräumiger Höhenänderung (glatt, ohne Rastertreppe)
        float Gx = 0.0, Gy = 0.0;
        for (int b = -4; b <= 4; b += 2) {
          float wb = (b == 0) ? 2.0 : ((b == 2 || b == -2) ? 1.5 : 1.0);
          Gx += wb * (hh(ci+1,cj+b) + hh(ci+3,cj+b) - hh(ci-1,cj+b) - hh(ci-3,cj+b));
          Gy += wb * (hh(ci+b,cj+1) + hh(ci+b,cj+3) - hh(ci+b,cj-1) - hh(ci+b,cj-3));
        }
        vN = vec3(-Gx / uC.x, -Gy / uC.y, 0.0);
        gl_Position = uVP*vec4(vPos,1.0);
      }`, `#version 300 es
      precision highp float;
      in vec3 vPos; flat in float vTool; in float vH; in vec3 vN;
      uniform vec2 uO; uniform vec2 uC; uniform highp ivec2 uN;
      uniform vec3 uEye; uniform vec3 uRaw; uniform vec3 uPal[24]; uniform float uBot; uniform float uFloor; uniform float uCols;
      uniform vec3 uShift; uniform vec4 uHole[24]; uniform vec2 uHoleZ[24]; uniform int uHoleN; uniform float uTop;
      out vec4 o;
      void main(){
        if(uFloor > 0.5) { if(vH < uBot+0.015) discard; }   // Unterseite: nur Durchbrüche offen
        else if(vPos.z < uBot+0.015) discard;
        vec3 V = normalize(uEye - vPos);
        vec3 qq = vPos - uShift;
        float ex = uO.x + float(uN.x) * uC.x, ey = uO.y + float(uN.y) * uC.y;
        bool edge = qq.x < uO.x + uC.x * 0.55 || qq.x > ex - uC.x * 0.55 || qq.y < uO.y + uC.y * 0.55 || qq.y > ey - uC.y * 0.55;
        vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos))); if(dot(n,V) < 0.0) n = -n;
        // senkrechte Wände: glatte Normale statt Facetten
        if (!edge && uFloor < 0.5 && length(n.xy) > 0.04 && length(vN.xy) > 1e-5) {
          vec2 dir = normalize(vN.xy);
          n = abs(n.z) < 0.5 ? vec3(dir, 0.0) : normalize(vec3(dir * length(n.xy), n.z));
        }
        vec3 base = uRaw;
        int ti = int(vTool+0.5);
        if(ti>0 && uFloor < 0.5) base = uCols > 0.5 ? mix(uRaw, uPal[(ti-1)%24], 0.5) : uRaw*0.9;
        vec3 L1 = normalize(vec3(0.35,-0.55,0.9)), L2 = normalize(vec3(-0.6,0.45,0.35));
        float d = max(dot(n,L1),0.0)*0.72 + max(dot(n,L2),0.0)*0.22;
        float amb = 0.26 + 0.1*n.z;
        vec3 H = normalize(L1+V);
        float sp = pow(max(dot(n,H),0.0), 48.0) * (ti>0 ? 0.35 : 0.18);
        // Gewinde: schraubenförmige Gänge an den Wänden der Gewindebohrungen
        vec3 q = vPos - uShift;
        for (int k = 0; k < 24; k++) {
          if (k >= uHoleN) break;
          vec4 h = uHole[k]; vec2 hz = uHoleZ[k];
          vec2 dv = q.xy - h.xy; float rr = length(dv);
          if (rr > h.z * 0.7 && rr < h.z * 1.18 && q.z >= hz.x - 0.05 && q.z <= min(hz.y, uTop) + 0.02) {
            float ph = (q.z - atan(dv.y, dv.x) / 6.2831853 * h.w) / abs(h.w);
            float tri = abs(fract(ph) - 0.5) * 2.0;
            float ridge = smoothstep(0.15, 0.85, tri);
            base *= mix(0.55, 1.18, ridge);
            sp *= ridge;
          }
        }
        o = vec4(base*(amb+d) + vec3(sp), 1.0);
        if(uFloor > 0.5) o = vec4(uRaw*0.52, 1.0);        // Unterseite gleichmäßig, ohne Licht von oben
      }`);

    const meshP = prog(`#version 300 es
      in vec3 aP; in vec3 aN; in vec3 aC;
      uniform mat4 uVP; uniform vec3 uOff;
      out vec3 vN; out vec3 vC; out vec3 vW;
      void main(){ vW = aP+uOff; vN=aN; vC=aC; gl_Position = uVP*vec4(vW,1.0); }`, `#version 300 es
      precision highp float;
      in vec3 vN; in vec3 vC; in vec3 vW; uniform vec3 uEye; uniform float uAlpha;
      out vec4 o;
      void main(){
        vec3 n = normalize(vN); vec3 V = normalize(uEye - vW);
        vec3 L1 = normalize(vec3(0.35,-0.55,0.9)), L2 = normalize(vec3(-0.6,0.45,0.35));
        float d = max(dot(n,L1),0.0)*0.7 + max(dot(n,L2),0.0)*0.25;
        vec3 H = normalize(L1+V); float sp = pow(max(dot(n,H),0.0), 32.0)*0.4;
        o = vec4(vC*(0.3+d) + vec3(sp), uAlpha);
      }`);

    // 3D-Materialmodell: glatte Normalen auf Rundungen, Flächennormalen an Kanten (scharfe Kanten)
    const voxP = prog(`#version 300 es
      in vec3 aP; in vec3 aN; in vec3 aC;
      uniform mat4 uVP; uniform vec3 uOff;
      out vec3 vN; out vec3 vC; out vec3 vW;
      void main(){ vW = aP+uOff; vN=aN; vC=aC; gl_Position = uVP*vec4(vW,1.0); }`, `#version 300 es
      precision highp float;
      in vec3 vN; in vec3 vC; in vec3 vW; uniform vec3 uEye; uniform vec3 uOff;
      uniform vec4 uHole[24]; uniform vec2 uHoleZ[24]; uniform int uHoleN; uniform float uTop;
      out vec4 o;
      void main(){
        vec3 base = vC; float spk = 1.0;
        // Gewinde: schraubenförmige Gänge an den Wänden der Gewindebohrungen
        vec3 q = vW - uOff;
        for (int k = 0; k < 24; k++) {
          if (k >= uHoleN) break;
          vec4 h = uHole[k]; vec2 hz = uHoleZ[k];
          vec2 dv = q.xy - h.xy; float rr = length(dv);
          if (rr > h.z * 0.7 && rr < h.z * 1.18 && q.z >= hz.x - 0.05 && q.z <= min(hz.y, uTop) + 0.02) {
            float ph = (q.z - atan(dv.y, dv.x) / 6.2831853 * h.w) / abs(h.w);
            float ridge = smoothstep(0.15, 0.85, abs(fract(ph) - 0.5) * 2.0);
            base *= mix(0.55, 1.18, ridge); spk *= ridge;
          }
        }
        vec3 vn = normalize(vN), fn = normalize(cross(dFdx(vW), dFdy(vW)));
        if (dot(fn, vn) < 0.0) fn = -fn;
        vec3 n = dot(fn, vn) < 0.88 ? fn : vn;
        vec3 V = normalize(uEye - vW);
        vec3 L1 = normalize(vec3(0.35,-0.55,0.9)), L2 = normalize(vec3(-0.6,0.45,0.35));
        float d = max(dot(n,L1),0.0)*0.72 + max(dot(n,L2),0.0)*0.22;
        float amb = 0.26 + 0.1*n.z;
        vec3 H = normalize(L1+V); float sp = pow(max(dot(n,H),0.0), 48.0) * 0.25 * spk;
        o = vec4(base*(amb+d) + vec3(sp), 1.0);
      }`);

    const lineP = prog(`#version 300 es
      in vec3 aP; in vec4 aC; in float aT;
      uniform mat4 uVP; uniform float uT; uniform float uGhost; uniform vec3 uShift;
      out vec4 vC;
      void main(){
        gl_Position = uVP*vec4(aP+uShift,1.0);
        gl_Position.z -= 0.0008*gl_Position.w;
        bool done = aT <= uT + 1e-4;
        float a = uGhost > 0.5 ? 0.16 : (done ? 1.0 : 0.45);
        vC = vec4(aC.rgb, aC.a*a);
      }`, `#version 300 es
      precision highp float; in vec4 vC; out vec4 o; void main(){ o = vC; }`);

    /* --- Rohteil --- */
    let stockVAO = null, stockCount = 0, hTex = null, oTex = null;
    GFX.buildStock = () => {
      const nx = stock.nx, ny = stock.ny, W = nx + 4, H = ny + 4;
      const ij = new Float32Array(W * H * 2);
      let k = 0;
      for (let j = -2; j <= ny + 1; j++) for (let i = -2; i <= nx + 1; i++) { ij[k++] = i; ij[k++] = j; }
      const idx = new Uint32Array((W - 1) * (H - 1) * 6);
      k = 0;
      for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
        const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
        idx[k++] = a; idx[k++] = b; idx[k++] = d; idx[k++] = a; idx[k++] = d; idx[k++] = c;
      }
      if (stockVAO) gl.deleteVertexArray(stockVAO);
      stockVAO = gl.createVertexArray(); gl.bindVertexArray(stockVAO);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, ij, gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(stockP.p, 'aIJ'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      stockCount = idx.length;
      if (hTex) gl.deleteTexture(hTex);
      hTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, hTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, nx, ny, 0, gl.RG, gl.FLOAT, stock.h);
      if (oTex) gl.deleteTexture(oTex);
      oTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, oTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, nx, ny, 0, gl.RG, gl.FLOAT, stock.o);
      stock.dirty = null;
    };
    function uploadHeights() {
      const d = stock.dirty; if (!d) return;
      gl.bindTexture(gl.TEXTURE_2D, hTex);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, stock.nx); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, d.i0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, d.j0);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, d.i0, d.j0, d.i1 - d.i0 + 1, d.j1 - d.j0 + 1, gl.RG, gl.FLOAT, stock.h);
      gl.bindTexture(gl.TEXTURE_2D, oTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, d.i0, d.j0, d.i1 - d.i0 + 1, d.j1 - d.j0 + 1, gl.RG, gl.FLOAT, stock.o);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
      stock.dirty = null;
    }

    /* --- Meshes --- */
    function makeMesh(pos, nor, col) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const put = (name, arr, size) => {
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
        const l = gl.getAttribLocation(meshP.p, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0);
      };
      put('aP', pos, 3); put('aN', nor, 3); put('aC', col, 3);
      gl.bindVertexArray(null);
      return { vao, count: pos.length / 3 };
    }
    /* 3D-Materialmodell: Blöcke triangulieren und zeichnen */
    const voxMeshes = new Map(); let voxColKey = '';
    const voxFree = m => { gl.deleteVertexArray(m.vao); for (const b of m.bufs) gl.deleteBuffer(b); };
    GFX.voxReset = () => { for (const m of voxMeshes.values()) voxFree(m); voxMeshes.clear(); voxColKey = ''; };
    function voxUpload(mm) {
      const nV = mm.pos.length / 3, Cc = new Uint8Array(nV * 3), cache = new Map();
      const colOf = t => {
        let c = rawCol;
        if (t > 0) { if (GFX.showColors === false) c = rawCol.map(x => x * 0.9); else { const pc = palFlat.subarray((t - 1) % 24 * 3, (t - 1) % 24 * 3 + 3); c = [0, 1, 2].map(i => rawCol[i] + (pc[i] - rawCol[i]) * 0.5); } }
        return c.map(x => Math.round(Math.min(1, Math.max(0, x)) * 255));
      };
      for (let v = 0; v < nV; v++) { const t = mm.tid[v]; let c = cache.get(t); if (!c) { c = colOf(t); cache.set(t, c); } Cc[v * 3] = c[0]; Cc[v * 3 + 1] = c[1]; Cc[v * 3 + 2] = c[2]; }
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const bufs = [];
      const put = (name, arr, size, type, norm) => {
        const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
        const l = gl.getAttribLocation(voxP.p, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, type, norm, 0, 0);
      };
      put('aP', new Float32Array(mm.pos), 3, gl.FLOAT, false); put('aN', new Float32Array(mm.nor), 3, gl.FLOAT, false); put('aC', Cc, 3, gl.UNSIGNED_BYTE, true);
      const ib = gl.createBuffer(); bufs.push(ib); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mm.idx), gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { vao, bufs, count: mm.idx.length };
    }
    function voxDraw(sh, VP, e) {
      const V = SIM.vox;
      updPal();
      const ck = (GFX.showColors === false ? 'n' : 'c') + rawCol.join(',') + Array.from(palFlat).join(',');
      if (ck !== voxColKey) { voxColKey = ck; for (let i = 0; i < V.cnx * V.cny * V.cnz; i++) V.dirty.add(i); }
      // alles neu, wenn noch nichts da ist; sonst mit Zeitbudget je Bild
      const t0 = performance.now(), full = voxMeshes.size === 0 || V.dirty.size > V.cnx * V.cny * V.cnz / 2;
      for (const ch of [...V.dirty]) {
        V.dirty.delete(ch);
        const old = voxMeshes.get(ch); if (old) { voxFree(old); voxMeshes.delete(ch); }
        const mm = V.meshChunk(ch);
        if (mm.idx.length) voxMeshes.set(ch, voxUpload(mm));
        if (!full && performance.now() - t0 > 45) break;
      }
      gl.useProgram(voxP.p);
      gl.uniformMatrix4fv(voxP.u.uVP, false, VP); gl.uniform3fv(voxP.u.uEye, e);
      gl.uniform3f(voxP.u.uOff, sh[0], sh[1], sh[2]);
      {
        const hs = [], hz = [];
        for (const tp of SIM.taps || []) {
          if (SIM.T <= tp.t0 || hs.length >= 96) continue;
          const f = Math.min(1, (SIM.T - tp.t0) / Math.max(1e-9, tp.t1 - tp.t0));
          hs.push(tp.x, tp.y, tp.r, tp.p);
          if (tp.up) hz.push(tp.zb, tp.zb + (tp.za - tp.zb) * f); else hz.push(tp.za + (tp.zb - tp.za) * f, tp.za);
        }
        gl.uniform4fv(voxP.u.uHole, new Float32Array(hs.concat(new Array(96 - hs.length).fill(0)))); gl.uniform2fv(voxP.u.uHoleZ, new Float32Array(hz.concat(new Array(48 - hz.length).fill(0))));
        gl.uniform1i(voxP.u.uHoleN, hs.length / 4); gl.uniform1f(voxP.u.uTop, V.H);
      }
      for (const m of voxMeshes.values()) { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); }
      GFX.dirty = GFX.dirty || V.dirty.size > 0;
    }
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
    let fixture = null;
    function cylGeo(g, cx, cy, z0, z1, r, c, seg = 36, axis = 'z') {
      for (let k = 0; k < seg; k++) {
        const t0 = k / seg * 2 * Math.PI, t1 = (k + 1) / seg * 2 * Math.PI;
        const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
        const P = (cc, ss, z) => axis === 'z' ? [cx + r * cc, cy + r * ss, z] : [cx + r * cc, z, cy + r * ss];
        const N = (cc, ss, nz) => axis === 'z' ? [cc, ss, nz] : [cc, nz, ss];
        const A0 = P(c0, s0, z0), A1 = P(c1, s1, z0), B0 = P(c0, s0, z1), B1 = P(c1, s1, z1);
        for (const [v, n] of [[A0, N(c0, s0, 0)], [B0, N(c0, s0, 0)], [B1, N(c1, s1, 0)], [A0, N(c0, s0, 0)], [B1, N(c1, s1, 0)], [A1, N(c1, s1, 0)]]) { g.p.push(...v); g.n.push(...n); g.c.push(...c); }
        const C0 = axis === 'z' ? [cx, cy, z0] : [cx, z0, cy], C1 = axis === 'z' ? [cx, cy, z1] : [cx, z1, cy];
        const d = axis === 'z' ? [0, 0, -1] : [0, -1, 0], u = axis === 'z' ? [0, 0, 1] : [0, 1, 0];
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
      const tz = MO.z, TABLE = [0.36, 0.39, 0.43], SLOT = [0.2, 0.22, 0.25], PAR = [0.55, 0.58, 0.62];
      // Maschinentisch mit T-Nuten
      boxGeo(g, tx0, ty0, tz - 22, tx1, ty1, tz, TABLE);
      for (let k = 1; k <= 4; k++) {
        const y = ty0 + tD * k / 5;
        boxGeo(g, tx0, y - 4, tz - 0.4, tx1, y + 4, tz + 0.02, SLOT);
      }
      // Maschinenschraubstock: Grundkörper auf dem Tisch, Spannbacken klemmen das Rohteil in Y
      const vise = !!S.machine.vise;
      const VZ = vise ? tz + VISE_H : tz, VC = [0.24, 0.37, 0.52], STEEL = [0.68, 0.71, 0.75], BLK = [0.16, 0.17, 0.19];
      if (vise) {
        const jz = Math.max(3, Math.min(s.H - 3, s.H * 0.5));       // Oberkante der Backen (Rohteil ragt heraus)
        const jx0 = s.x0 - 8, jx1 = s.x0 + s.L + 8, bx0 = jx0 - 10, bx1 = jx1 + 10, cxv = (s.x0 + s.x0 + s.L) / 2;
        const yf = s.y0, yb = s.y0 + s.B, yFront = yf - 60, yBack = yb + 34;
        boxGeo(g, bx0, yFront, tz, bx1, yBack, VZ - 4, VC);                                   // Grundkörper
        boxGeo(g, bx0 + 3, yFront, VZ - 4, bx1 - 3, yBack, VZ, STEEL);                        // geschliffene Führungsbahn
        boxGeo(g, bx0, yb + 6, VZ, bx1, yBack, jz, VC);                                       // feste Backe
        boxGeo(g, jx0, yb, VZ, jx1, yb + 6, jz, STEEL);                                       // Backenplatte fest
        boxGeo(g, bx0, yf - 34, VZ, bx1, yf - 6, jz, VC);                                     // bewegliche Backe
        boxGeo(g, jx0, yf - 6, VZ, jx1, yf, jz, STEEL);                                       // Backenplatte beweglich
        // Spindel mit Vierkant und nach unten hängendem Hebel
        const zc = (tz + VZ) / 2 + 4, yk = yFront - 30;
        cylGeo(g, cxv, zc, yFront - 22, yFront, 9, STEEL, 20, 'y');
        boxGeo(g, cxv - 12, yFront - 34, zc - 12, cxv + 12, yFront - 22, zc + 12, BLK);         // Vierkant
        const overTable = yk > GFX.tableRect.y0 - 2;
        const down = overTable ? Math.max(8, zc - tz - 6) : 75;
        boxGeo(g, cxv - 6, yk - 4, zc - down, cxv + 6, yk + 4, zc + 8, BLK);                   // Hebel
        cylGeo(g, cxv, zc - down + 4, yk - 30, yk - 4, 7, BLK, 16, 'y');                      // Griff
        GFX.viseTops = [[bx0, yFront, bx1, yBack, VZ], [bx0, yb, bx1, yBack, jz], [bx0, yf - 34, bx1, yf, jz]];
      }
      // Parallelunterlagen im Schraubstock
      const pw = Math.min(10, s.B / 6);
      boxGeo(g, s.x0 + 2, s.y0 + 1, VZ, s.x0 + s.L - 2, s.y0 + 1 + pw, -0.02, PAR);
      boxGeo(g, s.x0 + 2, s.y0 + s.B - 1 - pw, VZ, s.x0 + s.L - 2, s.y0 + s.B - 1, -0.02, PAR);
      // Auflageflächen für herabfallende Späne
      GFX.viseTops = vise ? GFX.viseTops : [];
      fixture = makeMesh(g.p, g.n, g.c);

      // ---- offene Kreuztisch-Fräsmaschine ----
      const PAINT = [0.86, 0.87, 0.88], DARK = [0.24, 0.26, 0.29], CAST = [0.42, 0.45, 0.49], ACC = [0.86, 0.42, 0.16], RAIL = [0.7, 0.73, 0.77];
      const zT = tz - 22;                        // Tischunterkante
      const colFront = sy + tD / 2 + Math.max(150, s.B + 70);
      const colW = Math.max(240, tW * 0.55), colD = Math.max(260, tD * 1.1);
      const colTop = Math.max(640, S.machine.tcp.z + MO.z + 520);
      const zFoot = Math.min(zT - 46 - 110 - 60, -(colTop + 70) * 0.82);   // Tisch etwa auf Hüfthöhe
      // Sattel (Y-Schlitten): fährt in Y mit dem Tisch
      const gs = { p: [], n: [], c: [] };
      const sw = tW * 0.3;
      boxGeo(gs, sx - sw, ty0 + 14, zT - 46, sx + sw, ty1 - 14, zT - 8, CAST);                          // Sattel
      boxGeo(gs, sx - sw + 6, ty0 + 10, zT - 40, sx + sw - 6, ty1 - 10, zT - 14, CAST);                 // Sattel, abgesetzte Kante
      boxGeo(gs, sx - sw - 1, ty0 + 30, zT - 8, sx + sw + 1, ty0 + 52, zT, RAIL);                       // X-Führungen
      boxGeo(gs, sx - sw - 1, ty1 - 52, zT - 8, sx + sw + 1, ty1 - 30, zT, RAIL);
      boxGeo(gs, sx - sw + 20, ty0 + 9, zT - 34, sx + sw - 20, ty0 + 11, zT - 20, ACC);                 // Zierstreifen
      // Bett und Ständer: fest
      const gb = { p: [], n: [], c: [] };
      const bed0 = sy - tD * 0.95, bedX = Math.max(tW * 0.42, colW / 2 + 20);
      boxGeo(gb, sx - bedX, bed0, zT - 46 - 130, sx + bedX, colFront + 4, zT - 46 - 10, DARK);         // Bett
      boxGeo(gb, sx - bedX + 10, bed0 + 10, zFoot + 60, sx + bedX - 10, colFront + 4, zT - 46 - 130, PAINT); // Unterbau
      boxGeo(gb, sx - bedX + 9, bed0 + 9, zT - 46 - 175, sx + bedX - 9, bed0 + 14, zT - 46 - 160, ACC);     // Zierstreifen vorn
      boxGeo(gb, sx - bedX - 30, bed0 - 30, zFoot, sx + bedX + 30, colFront + colD + 30, zFoot + 60, [0.18, 0.19, 0.21]); // Fuß / Spänewanne
      boxGeo(gb, sx - bedX - 30, bed0 - 30, zFoot + 60, sx + bedX + 30, bed0 - 22, zFoot + 90, [0.18, 0.19, 0.21]);
      boxGeo(gb, sx - colW / 2, colFront, zFoot + 60, sx + colW / 2, colFront + colD, colTop, PAINT);   // Ständer
      boxGeo(gb, sx - colW / 2 - 1, colFront + colD * 0.45, colTop - 70, sx + colW / 2 + 1, colFront + colD * 0.55, colTop - 40, ACC); // Zierstreifen
      for (const rx of [-1, 1]) boxGeo(gb, sx + rx * colW * 0.3 - 16, colFront - 10, zT, sx + rx * colW * 0.3 + 16, colFront, colTop - 30, RAIL); // Z-Führungen
      // Faltenbalg zwischen den Z-Führungen
      for (let z = zT; z < colTop - 40; z += 16) {
        boxGeo(gb, sx - colW * 0.3 + 18, colFront - 8, z, sx + colW * 0.3 - 18, colFront - 1, z + 8, [0.2, 0.21, 0.23]);
        boxGeo(gb, sx - colW * 0.3 + 18, colFront - 4, z + 8, sx + colW * 0.3 - 18, colFront - 1, z + 16, [0.28, 0.3, 0.33]);
      }
      // Faltenbälge über den Y-Führungen (vor und hinter dem Sattelbereich)
      for (const rx of [-1, 1]) for (let y = bed0 + 10; y < colFront - 6; y += 14) {
        const x0 = sx + rx * tW * 0.22 - 24, x1 = sx + rx * tW * 0.22 + 24;
        boxGeo(gb, x0, y, zT - 56, x1, Math.min(y + 7, colFront - 4), zT - 47, [0.22, 0.23, 0.25]);
      }
      // Ständerkopf mit abgesetzter Haube
      boxGeo(gb, sx - colW / 2 + 12, colFront + 12, colTop, sx + colW / 2 - 12, colFront + colD - 12, colTop + 18, CAST);
      cylGeo(gb, sx, colFront + colD / 2, colTop + 18, colTop + 80, Math.min(66, colW * 0.26), DARK);        // Z-Motor
      cylGeo(gb, sx, colFront + colD / 2, colTop + 80, colTop + 92, Math.min(46, colW * 0.18), CAST);
      // Signalleuchte
      const lx = sx + colW / 2 - 34, ly = colFront + 34;
      cylGeo(gb, lx, ly, colTop, colTop + 60, 5, RAIL);
      [[0.15, 0.7, 0.3], [0.95, 0.75, 0.15], [0.85, 0.15, 0.15]].forEach((c, k) => cylGeo(gb, lx, ly, colTop + 60 + k * 22, colTop + 80 + k * 22, 15, c));
      cylGeo(gb, lx, ly, colTop + 126, colTop + 132, 15, DARK);
      // Seitliche Spänebleche
      for (const rx of [-1, 1]) boxGeo(gb, sx + rx * (bedX + 26) - 4, bed0 - 30, zFoot + 60, sx + rx * (bedX + 26) + 4, colFront, zFoot + 140, [0.18, 0.19, 0.21]);
      // Bedienpult am Schwenkarm (rechts vorne)
      const px = sx + bedX + 160, py = sy - tD * 0.55, pz = 260;
      boxGeo(gb, sx + colW / 2, colFront + 40, pz + 330, px + 20, colFront + 80, pz + 360, CAST);       // Arm quer
      boxGeo(gb, px - 20, py + 40, pz + 330, px + 20, colFront + 80, pz + 360, CAST);                   // Arm nach vorne
      boxGeo(gb, px - 15, py + 20, pz + 260, px + 15, py + 50, pz + 345, CAST);                         // Gelenk
      boxGeo(gb, px - 150, py - 30, pz - 40, px + 150, py + 40, pz + 270, DARK);                        // Pultgehäuse
      boxGeo(gb, px - 135, py - 32, pz + 80, px + 135, py - 28, pz + 255, [0.05, 0.09, 0.14]);           // Bildschirm
      boxGeo(gb, px - 135, py - 32, pz - 25, px + 60, py - 28, pz + 65, [0.55, 0.58, 0.62]);             // Tastatur
      boxGeo(gb, px + 75, py - 32, pz - 25, px + 135, py - 28, pz + 65, [0.85, 0.75, 0.15]);             // Not-Halt-Feld
      cylGeo(gb, px + 105, pz + 20, py - 52, py - 32, 22, [0.85, 0.1, 0.12], 28, 'y');                  // Not-Halt
      // Spindelkopf: fährt in Z, Spindelnase bei z = 0
      const gh = { p: [], n: [], c: [] };
      cylGeo(gh, sx, sy, 0, 38, 32, RAIL, 48);                                                            // Spindelnase
      cylGeo(gh, sx, sy, 38, 56, 46, DARK, 48);                                                           // Spindelring
      boxGeo(gh, sx - 95, sy - 95, 56, sx + 95, colFront - 10, 300, PAINT);                              // Spindelkasten
      boxGeo(gh, sx - 96, sy - 96, 150, sx + 96, sy - 90, 168, ACC);                                    // Zierstreifen
      boxGeo(gh, sx - 70, sy - 97, 190, sx + 70, sy - 95, 270, [0.78, 0.8, 0.82]);                      // Frontblende
      boxGeo(gh, sx - 97, sy - 70, 70, sx - 95, colFront - 30, 130, [0.78, 0.8, 0.82]);                 // Seitenblenden
      boxGeo(gh, sx + 95, sy - 70, 70, sx + 97, colFront - 30, 130, [0.78, 0.8, 0.82]);
      boxGeo(gh, sx - 80, sy - 80, 300, sx + 80, colFront - 10, 318, CAST);                              // Deckel
      cylGeo(gh, sx, sy + 20, 318, 440, 58, DARK, 48);                                                   // Spindelmotor
      cylGeo(gh, sx, sy + 20, 440, 452, 40, CAST, 48);
      // Kühlmittelschlauch (Gliederschlauch) mit Düse, zielt auf die Werkzeugschneide
      for (let k = 0; k <= 14; k++) {
        const u = k / 14, bx = 62 - 34 * u * u, by = -64 + 36 * u * u, bz = 56 - 86 * u + 10 * u * u;
        cylGeo(gh, sx + bx, sy + by, bz - 3, bz + 3, k === 14 ? 4 : 6.5, k % 2 ? [0.16, 0.42, 0.8] : [0.22, 0.5, 0.88], 14);
      }
      GFX.mach = {
        sx, sy, colFront,
        bed: makeMesh(gb.p, gb.n, gb.c), saddle: makeMesh(gs.p, gs.n, gs.c), head: makeMesh(gh.p, gh.n, gh.c),
        span: Math.max(tW, colW + 400) , zc: (zFoot + colTop) / 2
      };
    };
    function toolMesh(idx, Rm) {
      const t = S.tools[idx]; if (!t) return null;
      const key = idx + JSON.stringify(t) + (GFX.showColors === false ? 'n' : 'c') + (Rm ? Rm.map(v => v.toFixed(5)).join(':') : '');
      const rot = v => Rm ? [Rm[0] * v[0] + Rm[1] * v[1] + Rm[2] * v[2], Rm[3] * v[0] + Rm[4] * v[1] + Rm[5] * v[2], Rm[6] * v[0] + Rm[7] * v[1] + Rm[8] * v[2]] : v;
      if (GFX.toolMeshes[key]) return GFX.toolMeshes[key];
      const P = PAL.toolOutline(t), seg = 40, pos = [], nor = [], col = [];
      const steel = [0.72, 0.75, 0.79], holder = [0.25, 0.27, 0.3], cc = GFX.showColors === false ? [0.6, 0.63, 0.67] : hex(toolColor(t));
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i], b = P[i + 1];
        const dr = b.r - a.r, dz = b.z - a.z, l = Math.hypot(dr, dz); if (l < 1e-9) continue;
        const nr = dz / l, nz = -dr / l;
        const c = b.part === 'cut' ? cc : b.part === 'shank' ? steel : holder;
        for (let s = 0; s < seg; s++) {
          const t0 = s / seg * 2 * Math.PI, t1 = (s + 1) / seg * 2 * Math.PI;
          const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
          const A0 = [a.r * c0, a.r * s0, a.z], A1 = [a.r * c1, a.r * s1, a.z], B0 = [b.r * c0, b.r * s0, b.z], B1 = [b.r * c1, b.r * s1, b.z];
          const N0 = [nr * c0, nr * s0, nz], N1 = [nr * c1, nr * s1, nz];
          for (const [v, n] of [[A0, N0], [B0, N0], [B1, N1], [A0, N0], [B1, N1], [A1, N1]]) { pos.push(...rot(v)); nor.push(...rot(n)); col.push(...c); }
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
      const ptP = prog(`#version 300 es
        in vec3 aP; in vec4 aC; in float aS;
        uniform mat4 uVP; uniform vec3 uShift; uniform float uPx;
        out vec4 vC;
        void main(){ gl_Position = uVP*vec4(aP+uShift,1.0); gl_PointSize = clamp(aS*uPx/gl_Position.w, 1.5, 16.0); vC = aC; }`, `#version 300 es
        precision mediump float; in vec4 vC; out vec4 o;
        void main(){ vec2 d = gl_PointCoord*2.0-1.0; float r = dot(d,d); if (r > 1.0) discard; o = vec4(vC.rgb*(1.05-0.35*r), vC.a); }`);
      const vao = gl.createVertexArray(), buf = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const st = 8 * 4;
      [['aP', 3, 0], ['aC', 4, 12], ['aS', 1, 28]].forEach(([n, k, o]) => { const l = gl.getAttribLocation(ptP.p, n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st, o); } });
      gl.bindVertexArray(null);
      const data = new Float32Array((MAXC + MAXW) * 8);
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
        const sp = 90 + Math.random() * 220, tx = Math.sin(a) * dir, ty = -Math.cos(a) * dir;     // tangential (M3 im Uhrzeigersinn)
        C.v[k * 3] = (tx * 0.8 + Math.cos(a) * 0.5) * sp; C.v[k * 3 + 1] = (ty * 0.8 + Math.sin(a) * 0.5) * sp; C.v[k * 3 + 2] = (0.4 + Math.random() * 0.9) * sp;
        const f = 0.85 + Math.random() * 0.35;
        C.col[k * 3] = Math.min(1, rawCol[0] * f); C.col[k * 3 + 1] = Math.min(1, rawCol[1] * f); C.col[k * 3 + 2] = Math.min(1, rawCol[2] * f);
        C.s[k] = Math.max(0.6, Math.min(2.2, tl.D * 0.09)) * (0.7 + Math.random() * 0.6);
        C.live[k] = 2;    // 2 = fliegt, 1 = liegt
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
        // Späne aus dem abgetragenen Volumen
        if (GFX.showChips && tl && dRem > 0 && SIM.playing) {
          emitAcc += Math.min(60, 2 + Math.sqrt(dRem) * 2.2);
          const depth = Math.max(0.2, stock.H - cs.pos.z);
          while (emitAcc >= 1) { spawnChip(cs, tl, depth); emitAcc -= 1; }
        }
        // Kühlmittelstrahl aus der Düse zur Werkzeugspitze
        if (GFX.showCoolant && run && cs.m.coolant && tl) {
          const P = PAL.toolOutline(tl), Lt = P[P.length - 1].z;
          const nx = cs.pos.x + 28, ny = cs.pos.y - 28, nz = cs.pos.z + Lt - 20;
          const tx = cs.pos.x, ty = cs.pos.y, tz = cs.pos.z + Math.min(4, tl.lc * 0.3);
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
              // Auf dem Werkstück bleiben keine Späne liegen: abprallen, beim zweiten Aufprall verschwinden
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
      function draw(sh) {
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
        gl.useProgram(ptP.p);
        gl.uniformMatrix4fv(ptP.u.uVP, false, VP); gl.uniform3fv(ptP.u.uShift, sh); gl.uniform1f(ptP.u.uPx, GFX.pxScale || 500);
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 8), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.POINTS, 0, nc);
        if (n > nc) {
          gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
          gl.drawArrays(gl.POINTS, nc, n - nc);
          gl.depthMask(true); gl.disable(gl.BLEND);
        }
      }
      return { step, draw, clear, get active() { return active; } };
    })();
    GFX.fx = FX;

    /* --- Bahnen --- */
    let pathVAO = null, pathCount = 0, axisVAO = null, axisCount = 0, contVAO = null, contCount = 0;
    const PATHCOL = { G0: [0.9, 0.28, 0.3, 1], G1: [0.07, 0.72, 0.53, 1], G2: [0.3, 0.67, 0.97, 1], G3: [0.55, 0.5, 0.98, 1], WZW: [0.6, 0.62, 0.66, 1] };
    function lineVAO(data) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      const st = 8 * 4;
      const lp = gl.getAttribLocation(lineP.p, 'aP'), lc = gl.getAttribLocation(lineP.p, 'aC'), lt = gl.getAttribLocation(lineP.p, 'aT');
      gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, st, 0);
      gl.enableVertexAttribArray(lc); gl.vertexAttribPointer(lc, 4, gl.FLOAT, false, st, 12);
      gl.enableVertexAttribArray(lt); gl.vertexAttribPointer(lt, 1, gl.FLOAT, false, st, 28);
      gl.bindVertexArray(null);
      return vao;
    }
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
          } else {
            d.push(a.x, a.y, a.z, ...c, tEnd, b.x, b.y, b.z, ...c, tEnd);
          }
        }
      }
      if (pathVAO) gl.deleteVertexArray(pathVAO);
      pathVAO = lineVAO(d); pathCount = d.length / 8;
      // programmierte Kontur (G41/G42) – gelb, immer sichtbar (t = -1)
      // auf Frästiefe und zusätzlich auf der Rohteiloberseite, damit sie vor dem Zerspanen sichtbar ist
      const cd = [], CC = [0.96, 0.72, 0, 1], top = ST().H + 0.05;
      for (const c of SIM.res.contours || []) for (const e of c.els) for (let k = 1; k < e.pts.length; k++) {
        const a = e.pts[k - 1], b = e.pts[k];
        cd.push(a.x, a.y, a.z + 0.05, ...CC, -1, b.x, b.y, b.z + 0.05, ...CC, -1);
        if (Math.min(a.z, b.z) < top - 0.1) cd.push(a.x, a.y, top, ...CC, -1, b.x, b.y, top, ...CC, -1);
      }
      if (contVAO) gl.deleteVertexArray(contVAO);
      contVAO = lineVAO(cd); contCount = cd.length / 8;
    };
    function buildAxes(f) {
      const d = [], L = 18, put = (o, v, c) => { d.push(o[0], o[1], o[2], ...c, -1, o[0] + v[0], o[1] + v[1], o[2] + v[2], ...c, -1); };
      const cols = [[0.92, 0.3, 0.3, 1], [0.25, 0.78, 0.4, 1], [0.35, 0.6, 1, 1]];
      const c = Math.cos(f.phi * Math.PI / 180), s = Math.sin(f.phi * Math.PI / 180);
      const m0 = [MO.x, MO.y, MO.z];
      put(m0, [L, 0, 0], cols[0]); put(m0, [0, L, 0], cols[1]); put(m0, [0, 0, L], cols[2]);
      if (axisVAO) gl.deleteVertexArray(axisVAO);
      axisVAO = lineVAO(d); axisCount = d.length / 8;
    }
    let lastAxisKey = '';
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
      g.p.length && (wksMesh = makeMesh(g.p, g.n, g.c));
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
    let VP = null;
    function matrices() {
      const w = canvas.width, h = canvas.height, asp = w / h, e = eye();
      const up = Math.abs(cam.pitch) > 1.55 ? [-Math.cos(cam.yaw), -Math.sin(cam.yaw), 0] : [0, 0, 1];
      const V = M4.look(e, cam.target, up);
      const n = cam.dist * 0.01, f = cam.dist * 40;
      let P;
      if (cam.ortho) { const hh = 2 * cam.dist * Math.tan(cam.fov / 2); P = M4.ortho(hh * asp, hh, -cam.dist * 10, cam.dist * 30); }
      else P = M4.persp(cam.fov, asp, n, f);
      VP = M4.mul(P, V);
      GFX.pxScale = P[5] * h / 2;
      return e;
    }
    GFX.fit = (whole) => {
      const s = ST();
      if (GFX.showMachine && whole && GFX.mach) {
        const M = GFX.mach;
        cam.target = [M.sx + 80, M.sy + 60, M.zc + 40];
        cam.dist = M.span * 3.1;
      } else {
        cam.target = [s.x0 + s.L / 2, s.y0 + s.B / 2, s.H * 0.4];
        cam.dist = Math.max(s.L, s.B, s.H * 3) * 2.1;
      }
      GFX.dirty = true;
    };
    const VIEWS = { iso: [-2.2, 0.62], top: [-Math.PI / 2, Math.PI / 2 - 0.0001], front: [-Math.PI / 2, 0.03], right: [0, 0.03] };
    document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => {
      const v = VIEWS[b.dataset.view]; cam.yaw = v[0]; cam.pitch = v[1];
      if (b.dataset.view === 'top') { cam.ortho = true; $('btnOrtho').setAttribute('aria-pressed', 'true'); }
      GFX.fit(b.dataset.view === 'iso');
    }));
    $('btnOrtho').addEventListener('click', e => { cam.ortho = !cam.ortho; e.currentTarget.setAttribute('aria-pressed', String(cam.ortho)); GFX.dirty = true; });
    $('btnPath').addEventListener('click', () => { GFX.showPath = !GFX.showPath; S.showPath = GFX.showPath; saveState(); syncPath(); GFX.dirty = true; });
    GFX.showMachine = S.showMachine !== false;
    $('btnMachine').hidden = false;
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
    $('btnChips').hidden = false; $('btnCool').hidden = false;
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
        // zwei Finger: auseinander/zusammen = Zoom, gemeinsam ziehen = Ausschnitt verschieben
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

    GFX.draw = (cs) => {
      resize();
      const e = matrices();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);

      // Maschine: Tisch fährt X/Y, Spindelkopf fährt Z
      const M = GFX.showMachine ? GFX.mach : null;
      // geschwenktes Werkzeug: das obere Werkzeugende sitzt unter der Spindel (Schwenkkopf vereinfacht)
      const axT = cs.m && cs.m.frame && cs.m.frame.axis && cs.tool >= 0 && S.tools[cs.tool] ? cs.m.frame.axis : null;
      const LtT = axT ? (P => P[P.length - 1].z)(PAL.toolOutline(S.tools[cs.tool])) : 0;
      const topT = axT ? { x: cs.pos.x + axT[0] * LtT, y: cs.pos.y + axT[1] * LtT, z: cs.pos.z + axT[2] * LtT } : null;
      const sh = M ? (topT ? [M.sx - topT.x, M.sy - topT.y, 0] : [M.sx - cs.pos.x, M.sy - cs.pos.y, 0]) : [0, 0, 0];
      const tipX = cs.pos.x + sh[0], tipY = cs.pos.y + sh[1];
      const drawMesh = (mm, o) => { gl.uniform3f(meshP.u.uOff, o[0], o[1], o[2]); gl.bindVertexArray(mm.vao); gl.drawArrays(gl.TRIANGLES, 0, mm.count); };
      gl.useProgram(meshP.p);
      gl.uniformMatrix4fv(meshP.u.uVP, false, VP); gl.uniform3fv(meshP.u.uEye, e); gl.uniform1f(meshP.u.uAlpha, 1);
      if (GFX.showTable) drawMesh(fixture, sh);
      if (M) {
        const fromAbove = cam.pitch > 1.2;
        drawMesh(M.bed, [0, 0, 0]);
        drawMesh(M.saddle, [0, sh[1], 0]);
        if (!fromAbove) {
          let nose = cs.pos.z;
          if (topT) nose = topT.z;
          else if (cs.tool >= 0 && S.tools[cs.tool]) { const P = PAL.toolOutline(S.tools[cs.tool]); nose = cs.pos.z + P[P.length - 1].z; }
          drawMesh(M.head, [0, 0, nose]);
        }
      }

      // Rohteil
      if (SIM.voxOn && SIM.vox) voxDraw(sh, VP, e);
      else {
      uploadHeights();
      gl.useProgram(stockP.p);
      gl.uniformMatrix4fv(stockP.u.uVP, false, VP); gl.uniform3fv(stockP.u.uEye, e); gl.uniform3fv(stockP.u.uShift, sh);
      gl.uniform2i(stockP.u.uN, stock.nx, stock.ny); gl.uniform2f(stockP.u.uO, stock.x0, stock.y0); gl.uniform2f(stockP.u.uC, stock.cx, stock.cy);
      updPal(); gl.uniform1f(stockP.u.uBot, 0); gl.uniform3fv(stockP.u.uRaw, rawCol); gl.uniform3fv(stockP.u.uPal, palFlat); gl.uniform1f(stockP.u.uCols, GFX.showColors === false ? 0 : 1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, hTex); gl.uniform1i(stockP.u.uH, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, oTex); gl.uniform1i(stockP.u.uOffT, 1); gl.activeTexture(gl.TEXTURE0);
      {
        const hs = [], hz = [];
        for (const tp of SIM.taps || []) {
          if (SIM.T <= tp.t0 || hs.length >= 96) continue;
          const f = Math.min(1, (SIM.T - tp.t0) / Math.max(1e-9, tp.t1 - tp.t0));
          hs.push(tp.x, tp.y, tp.r, tp.p);
          if (tp.up) hz.push(tp.zb, tp.zb + (tp.za - tp.zb) * f); else hz.push(tp.za + (tp.zb - tp.za) * f, tp.za);
        }
        const n = hs.length / 4;
        if (n) { gl.uniform4fv(stockP.u.uHole, new Float32Array(hs.concat(new Array(96 - hs.length).fill(0)))); gl.uniform2fv(stockP.u.uHoleZ, new Float32Array(hz.concat(new Array(48 - hz.length).fill(0)))); }
        gl.uniform1i(stockP.u.uHoleN, n); gl.uniform1f(stockP.u.uTop, stock.H);
      }
      gl.uniform1f(stockP.u.uFloor, 0);
      gl.bindVertexArray(stockVAO); gl.drawElements(gl.TRIANGLES, stockCount, gl.UNSIGNED_INT, 0);
      gl.uniform1f(stockP.u.uFloor, 1);                // geschlossene Unterseite
      gl.drawElements(gl.TRIANGLES, stockCount, gl.UNSIGNED_INT, 0);
      gl.uniform1f(stockP.u.uFloor, 0);
      }

      // Werkzeug
      if (cs.tool >= 0) {
        const tm = toolMesh(cs.tool, cs.m && cs.m.frame && cs.m.frame.R ? cs.m.frame.R : null);
        if (tm) {
          gl.useProgram(meshP.p); gl.uniform3f(meshP.u.uOff, tipX, tipY, cs.pos.z);
          gl.bindVertexArray(tm.vao); gl.drawArrays(gl.TRIANGLES, 0, tm.count);
        }
      } else if (!M) {
        // Spindelnase ohne Werkzeug
        const g = { p: [], n: [], c: [] };
        boxGeo(g, -10, -10, 0, 10, 10, 30, [0.3, 0.32, 0.35]);
        if (!GFX.nose) GFX.nose = makeMesh(g.p, g.n, g.c);
        gl.useProgram(meshP.p); gl.uniform3f(meshP.u.uOff, cs.pos.x, cs.pos.y, cs.pos.z);
        gl.bindVertexArray(GFX.nose.vao); gl.drawArrays(gl.TRIANGLES, 0, GFX.nose.count);
      }

      // Späne und Kühlmittel
      FX.draw(sh);

      // Achsen
      let fr = cs.m && cs.m.frame ? cs.m.frame : null;
      if (!fr) { const z = toInt(S.zero.G54); fr = { ox: z.x, oy: z.y, oz: z.z, phi: 0, mx: 1, my: 1 }; }
      const wOn = GFX.showWks && !(cs.m && cs.m.zp === 'G53' && !(cs.m.frame && cs.m.frame.shifted));
      if (wOn) {
        const wk = [fr.ox, fr.oy, fr.oz, fr.phi, fr.mx, fr.my, S.stock.L, S.stock.B, fr.R ? fr.R.join(':') : ''].join(',');
        if (wk !== wksKey) { buildWks(fr); wksKey = wk; }
        gl.useProgram(meshP.p); gl.uniform1f(meshP.u.uAlpha, 0.7);
        gl.uniform3f(meshP.u.uOff, sh[0], sh[1], sh[2]);
        gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(wksMesh.vao); gl.drawArrays(gl.TRIANGLES, 0, wksMesh.count);
        gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.uniform1f(meshP.u.uAlpha, 1);
      }
      const off = { x: fr.ox, y: fr.oy, z: fr.oz };
      const ak = [fr.ox, fr.oy, fr.oz, fr.phi, fr.mx, fr.my].join(',');
      if (ak !== lastAxisKey) { buildAxes(fr); lastAxisKey = ak; }
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(lineP.p); gl.uniformMatrix4fv(lineP.u.uVP, false, VP); gl.uniform1f(lineP.u.uT, SIM.T); gl.uniform3fv(lineP.u.uShift, sh);
      gl.uniform1f(lineP.u.uGhost, 0);
      gl.disable(gl.DEPTH_TEST);
      if (GFX.showWks) { gl.bindVertexArray(axisVAO); gl.drawArrays(gl.LINES, 0, axisCount); }
      if (GFX.showPath && pathCount) {
        gl.uniform1f(lineP.u.uGhost, 1);
        gl.bindVertexArray(pathVAO); gl.drawArrays(gl.LINES, 0, pathCount);
        gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
        gl.uniform1f(lineP.u.uGhost, 0);
        gl.drawArrays(gl.LINES, 0, pathCount);
        gl.depthMask(true);
      }
      if (GFX.showContour && contCount) {
        gl.disable(gl.DEPTH_TEST); gl.uniform1f(lineP.u.uGhost, 1);
        gl.bindVertexArray(contVAO); gl.drawArrays(gl.LINES, 0, contCount);
        gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.uniform1f(lineP.u.uGhost, 0);
        gl.drawArrays(gl.LINES, 0, contCount);
        gl.depthMask(true);
      }
      gl.bindVertexArray(null);
      placeLabel($('lblW'), [off.x + sh[0], off.y + sh[1], off.z]);
      $('lblW').hidden = $('lblW').hidden || !wOn;
      ['lblWX', 'lblWY', 'lblWZ'].forEach((id, i) => {
        if (wOn && wksTips) placeLabel($(id), [wksTips[i][0] + sh[0], wksTips[i][1] + sh[1], wksTips[i][2]]);
        else $(id).hidden = true;
      });
      if (GFX.showWks) placeLabel($('lblM'), [MO.x + sh[0], MO.y + sh[1], MO.z]); else $('lblM').hidden = true;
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
      master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination);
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
    function update(dt, cs) {
      if (!ac) return;
      const play = on && SIM.playing && cs && cs.m;
      if (!play) { set(spin.g.gain, 0, 0.15); set(cut.g.gain, 0); set(cut.tg.gain, 0); set(rap.g.gain, 0); set(cool.g.gain, 0, 0.15); lastRem = stock ? stock.removed : 0; return; }
      const m = cs.m, tl = cs.tool >= 0 ? S.tools[cs.tool] : null;
      const n = m.spindle === 'M5' ? 0 : (m.n || 0);
      // Spindel
      const f0 = Math.max(30, n / 60);
      set(spin.o1.frequency, f0); set(spin.o2.frequency, Math.min(4000, f0 * 6));
      set(spin.g.gain, n > 0 ? 0.05 + Math.min(0.05, n / 400000) : 0, 0.3);
      // Zerspanungsrate
      const rem = stock ? stock.removed : 0, dRem = Math.max(0, rem - lastRem); lastRem = rem;
      const rate = dt > 0 ? dRem / dt / Math.max(1, SIM.speed) : 0;
      cutLvl += ((rate > 0.01 ? Math.min(1, 0.25 + Math.log10(1 + rate) / 3) : 0) - cutLvl) * Math.min(1, dt * 8);
      let band = 2200, tone = 0, toneG = 0, noiseG = 0.22;
      const type = tl ? tl.type : 'flat';
      if (type === 'drill' || type === 'center') { band = 900; tone = Math.max(60, n / 60 * 2); toneG = 0.04; noiseG = 0.25; }
      else if (type === 'tap') { band = 400; tone = Math.max(40, n / 60); toneG = 0.06; noiseG = 0.18; }
      else if (type === 'face') { band = 1500; tone = n / 60 * (tl.z || 4); toneG = 0.07; noiseG = 0.25; }
      else { band = type === 'chamfer' ? 2800 : 2000; tone = n / 60 * (tl && tl.z || 3); toneG = 0.05; noiseG = 0.2; }
      set(cut.bp.frequency, band); set(cut.to.frequency, Math.max(30, Math.min(3000, tone)));
      set(cut.g.gain, cutLvl * noiseG, 0.05); set(cut.tg.gain, cutLvl * toneG, 0.05);
      // Eilgang
      const rapid = m.kind === 'G0' || (m.kind === 'WZW' && !(m.len < 1e-9));
      set(rap.g.gain, rapid ? 0.035 : 0, 0.06); if (rapid) set(rap.o.frequency, 480 + Math.min(400, (m.vf || 0) / 30));
      // Kühlmittel
      set(cool.g.gain, m.coolant && n > 0 ? 0.03 : 0, 0.2);
      // Werkzeugwechsel
      if (m !== lastMove && m.label === 'Werkzeugwechsel') clunk();
      lastMove = m;
    }
    function setOn(v) { on = v; S.sound = v; saveState(); if (v) start(); else if (ac) master.gain.setTargetAtTime(0, ac.currentTime, 0.05); }
    function start() { if (!on) return; if (init()) { if (ac.state === 'suspended') ac.resume(); master.gain.setTargetAtTime(0.6, ac.currentTime, 0.05); } }
    return { update, start, setOn, get on() { return on; } };
  })();
  $('btnSound').setAttribute('aria-pressed', String(SND.on));
  $('btnSound').addEventListener('click', e => { SND.setOn(!SND.on); e.currentTarget.setAttribute('aria-pressed', String(SND.on)); });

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
      if (reason) {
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
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); const t = { start: 'start', befehle: 'befehle', uebungen: 'uebungen', tutorial: 'tutorial', fraesen: 'prog' }[h]; if (t && AREA[screen] !== h && !(h === 'fraesen' && !AREA[screen])) show(t); });
  /* ---------------- Start ---------------- */
  setMO(); applyMat(); applyUiToggles(); syncPath();
  interpret(true);
  GFX.fit(true);
  { const h = location.hash.slice(1); show({ befehle: 'befehle', uebungen: 'uebungen', tutorial: 'tutorial', fraesen: 'prog' }[h] || 'start'); }
  setCurLine(0);
  requestAnimationFrame(frame);
})();

