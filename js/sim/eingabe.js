/* ===== Programmeditor, Tastenfeld und Befehlshilfe =====
   Teil der Simulator-Oberfläche (oberflaeche.js). Gemeinsame Werte und Funktionen kommen über UI;
   „UI.name“ wird erst beim Zugriff gelesen (Werte, die sich ändern oder später entstehen). */
(globalThis.PALUI = globalThis.PALUI || {}).eingabe = UI => {
  const { $, $$, S, SIM, esc, hlLine, interpret, saveState, show } = UI;
  /* Maschine (gemeinsam für Fräsen und Drehen): UI.MACH.kern – Interpreter (stripComment, tokenize, ADDR),
     UI.MACH.help – Befehlshilfe im Format von CMDHELP (H, SK, REQ, ADDR, pick), UI.MACH.keys – Tastenfeld */
  const MACH = UI.MACH || {};
  const KERN = () => MACH.kern || PAL;
  const HELP = () => MACH.help || CMDHELP;
  const on$ = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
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
    const top = l * UI.LH;
    const E = editorEl;
    if (top < E.scrollTop + UI.LH * 0.5 || top > E.scrollTop + E.clientHeight - 2 * UI.LH) E.scrollTop = Math.max(0, top - E.clientHeight / 3);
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
  /* ---------------- Rückgängig / Wiederholen ----------------
     Eigener Verlauf (Tastenfeld und Eingabezeile ändern das Programm per Skript – das kennt der Browser-Verlauf nicht).
     Tippen in derselben Zeile kurz hintereinander zählt als ein Schritt. */
  const undoS = [], redoS = [];
  let lastCode = ta.value, lastT = 0, lastL = 0, applying = false;
  const snap = () => ({ code: lastCode, line: lastL });
  function recordChange() {
    if (applying || ta.value === lastCode) return;
    const now = performance.now();
    if (!undoS.length || now - lastT > 900 || curLine !== lastL || lastCode.split('\n').length !== ta.value.split('\n').length) {
      undoS.push(snap()); if (undoS.length > 300) undoS.shift();
    }
    redoS.length = 0; lastCode = ta.value; lastT = now; lastL = curLine;
    undoBtns();
  }
  function undoBtns() { if ($('skUndo')) $('skUndo').disabled = !undoS.length; if ($('skRedo')) $('skRedo').disabled = !redoS.length; }
  function undoStep(redo) {
    const from = redo ? redoS : undoS, to = redo ? undoS : redoS;
    if (!from.length) return;
    const e = from.pop();
    to.push({ code: ta.value, line: curLine });
    applying = true;
    const st = editorEl.scrollTop;
    ta.value = e.code; editorEl.scrollTop = st;
    codeChanged();
    applying = false;
    lastCode = ta.value; lastT = 0; lastL = e.line;
    const l = Math.min(e.line, lines().length - 1);
    curLine = -1; setCurLine(l); ensureVisible(l);
    undoBtns();
  }
  // neues Programm geladen: Verlauf beginnt neu
  function undoReset() { undoS.length = redoS.length = 0; lastCode = ta.value; lastT = 0; undoBtns(); }
  on$('skUndo', 'click', () => undoStep(false));
  on$('skRedo', 'click', () => undoStep(true));
  document.addEventListener('keydown', e => {
    if (UI.screen !== 'prog' || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undoStep(false); }
    else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); undoStep(true); }
  });
  let editTimer = null;
  function codeChanged() {
    recordChange();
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
    const l = Math.max(0, Math.min(L.length - 1, Math.floor((e.clientY - r.top - 6) / UI.LH)));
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
  const MK = MACH.keys || {};
  const ALLG = MK.allG || [0, 1, 2, 3, 4, 9, 10, 11, 12, 13, 14, 17, 18, 19, 22, 23, 40, 41, 42, 45, 46, 47, 50, 53, 54, 55, 56, 57, 58, 59, 66, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 90, 91, 92, 94, 95, 96, 97].map(g => 'G' + g);
  const ALLM = MK.allM || [0, 1, 3, 4, 5, 6, 8, 9, 13, 14, 15, 17, 30].map(m => 'M' + m);
  const KEYS = MK.keys || {
    g: ['G', 'G0', 'G1', 'G2', 'G3', 'G17', 'G40', 'G41', 'G42', 'G46', 'G47', 'G54', 'G90', 'G91', 'G72', 'G81', 'G79'],
    m: ['M3', 'M5', 'M6', 'M8', 'M9', 'M30'],
    a: ['X', 'Y', 'Z', 'I', 'J', 'K', 'XA', 'YA', 'ZA', 'IA', 'JA', 'R', 'RN', 'RP', 'AP', 'AI', 'AS', 'D', 'F', 'S', 'T', 'N', 'V'],
    n: ['7', '8', '9', '⌫', '4', '5', '6', '−', '1', '2', '3', '.', '0', '␣']
  };
  const PER = 23;
  const chunk = arr => { const out = []; for (let i = 0; i < arr.length; i += PER) out.push(arr.slice(i, i + PER)); return out; };
  const NOT_SIM = MK.notSim || ['AM', 'BM', 'BR', 'CR'];
  const A_ORDER = MK.aOrder || ['H', 'XI', 'YI', 'ZI', 'KA', 'L', 'O', 'U', 'E', 'W', 'Q', 'DL', 'RR', 'WV', 'AO', 'AR', 'WA', 'WI', 'TC', 'TR', 'TL', 'LP', 'BP', 'AK', 'AL', 'EP', 'RZ', 'AN', 'RI', 'DI', 'OI', 'DA', 'DR', 'DM', 'VB', 'LZ', 'BZ', 'HA', 'HI', 'QM', 'BA', 'CB', 'CM', 'RM', 'DN', 'BG'];
  const restA = A_ORDER.concat([...KERN().ADDR].filter(x => !['G', 'M'].includes(x) && !KEYS.a.includes(x) && !A_ORDER.includes(x) && !NOT_SIM.includes(x)));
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
    typeKey(lastEdit, k);
  });
  // Taste in ein Eingabefeld schreiben (Leerzeichen vor Adressen, nach G/M-Funktionen automatisch)
  function typeKey(el, k) {
    el.focus();
    let a = el.selectionStart, z = el.selectionEnd;
    if (k === '⌫') {
      if (a === z && a > 0) a--;
      el.setRangeText('', a, z, 'end');
    } else {
      let s = k === '−' ? '-' : k === '␣' ? ' ' : k === '↵' ? '\n' : k;
      if (s === '(' || s === ';') { const before = el.value.slice(0, a); if (before && !/\s$/.test(before)) s = ' ' + s; }
      if (/^[A-Z]/.test(s)) {
        const before = el.value.slice(0, a);
        if (before && !/[\s]$/.test(before)) s = ' ' + s;
        if (/^ ?[GM]\d/.test(s)) s += ' ';
      }
      el.setRangeText(s, a, z, 'end');
    }
    el.dispatchEvent(new Event('input'));
  }

  /* ---------------- Schwebendes Tastenfeld (Tutorial, Befehlsübungen) ----------------
     Klappt auf, sobald man in ein Aufgabenfeld tippt, und liegt unten über dem Inhalt.
     Schließt beim Tippen außerhalb oder mit ✕ (dann erscheint wieder die normale Tastatur). */
  const kf = document.createElement('div');
  kf.className = 'kpfloat'; kf.id = 'kpFloat'; kf.hidden = true;
  kf.setAttribute('role', 'group'); kf.setAttribute('aria-label', 'Tastenfeld');
  document.body.appendChild(kf);
  const kfPage = { gm: 0, ad: 0 };
  let kfEl = null, kfPad = null;
  function kfRender() {
    const blk = id => { const sv = keyPage[id]; keyPage[id] = kfPage[id]; const h = blockHtml(id); keyPage[id] = sv; return h; };
    kf.innerHTML = `<div class="kfhead"><span>Tastenfeld</span><button class="kfclose" type="button" data-kf="close" aria-label="Tastenfeld schließen" title="Tastenfeld schließen (normale Tastatur)">✕</button></div>` +
      `<div class="keys"><div class="kblock g6">${blk('gm')}</div><div class="kblock g6">${blk('ad')}</div>` +
      `<div class="kblock n4">${KEYS.n.map(k => keyBtn(k, 'kn')).join('')}<button class="key kgo wide" type="button" data-key="↵" aria-label="Neue Zeile">↵ Neue Zeile</button></div></div>`;
  }
  // Scrollbereich um die Höhe des Tastenfelds verlängern und das Feld darüber sichtbar machen
  const scrollParent = el => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight - 1) return p; } return document.scrollingElement; };
  function kfFit() {
    if (!kfEl || kf.hidden) return;
    const sk = document.querySelector('.softkeys'), skH = sk && sk.offsetParent ? sk.getBoundingClientRect().height : 0;
    kf.style.bottom = skH + 'px';   // über der Leiste unten, damit der Tastenfeld-Knopf erreichbar bleibt
    const h = kf.offsetHeight + skH, sp = scrollParent(kfEl);
    if (kfPad && kfPad.el !== sp) { kfPad.el.style.paddingBottom = kfPad.old; kfPad = null; }
    if (!kfPad) { kfPad = { el: sp, old: sp.style.paddingBottom }; }
    sp.style.paddingBottom = (h + 16) + 'px';
    const r = kfEl.getBoundingClientRect(), top = innerHeight - h - 12;
    if (r.bottom > top) sp.scrollTop += Math.min(r.bottom - top, r.top - 70);
  }
  // Tastenfeld-Knopf unten in der Leiste (Tutorial/Befehlsübungen): ein = Tastenfeld beim Antippen, aus = normale Tastatur
  function kfApply() {
    const on = S.ui.keysLern !== false;
    for (const id of ['kAns', 'uAns']) { const el = $(id); if (el) el.inputMode = on && el === kfEl && !kf.hidden ? 'none' : 'text'; }
    if (!on) { kfOff = null; kfHide(); }
    else if (kf.hidden && kfOff === null && document.activeElement && ['kAns', 'uAns'].includes(document.activeElement.id)) kfShow(document.activeElement);
  }
  function kfShow(el) {
    if (S.ui.keysLern === false) return;
    kfEl = el; el.inputMode = 'none';   // Tablet: keine zweite Bildschirmtastatur
    if (kf.hidden) { kfRender(); kf.hidden = false; }
    kfFit(); requestAnimationFrame(kfFit);
  }
  function kfHide(keepFocus) {
    if (kf.hidden) return;
    kf.hidden = true;
    if (kfPad) { kfPad.el.style.paddingBottom = kfPad.old; kfPad = null; }
    if (kfEl) kfEl.inputMode = 'text';
    if (!keepFocus) kfEl = null;
  }
  let kfOff = null;   // mit ✕ geschlossen: bis zum Verlassen des Felds nicht wieder öffnen
  for (const id of ['kAns', 'uAns']) {
    const el = $(id); if (!el) continue;
    el.addEventListener('focus', () => { if (kfOff !== el) kfShow(el); });
    el.addEventListener('pointerdown', () => { if (kfOff !== el && kf.hidden) kfShow(el); });
    el.addEventListener('input', () => { if (!kf.hidden && kfEl === el) requestAnimationFrame(kfFit); });
  }
  document.addEventListener('pointerdown', e => {
    if (kf.hidden && !kfOff) return;
    if (kf.contains(e.target) || (kfEl && e.target === kfEl) || (kfOff && e.target === kfOff)) return;
    kfOff = null; kfHide();
  }, true);
  kf.addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); });   // Fokus bleibt im Aufgabenfeld
  kf.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !kfEl) return;
    if (b.dataset.kf === 'close') { const el = kfEl; kfOff = el; kfHide(); el.blur(); el.focus(); return; }
    const k = b.dataset.key; if (!k) return;
    if (k.startsWith('page:')) { const id = k.slice(5); kfPage[id] = (kfPage[id] + 1) % PAGES[id].length; kfRender(); return; }
    typeKey(kfEl, k);
  });
  addEventListener('resize', () => requestAnimationFrame(kfFit));
  // Bildschirmwechsel: Tastenfeld zu
  new MutationObserver(() => { if (kfEl && !kfEl.offsetParent) { kfOff = null; kfHide(); } }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['hidden', 'class'] });
  function applyUiToggles() {
    $('keys').hidden = !S.ui.keys;
    if ($('kpTools')) $('kpTools').hidden = S.ui.keysTools === false;
    const scr0 = typeof UI.screen !== 'undefined' ? UI.screen : '';
    for (const id of ['skUndo', 'skRedo']) if ($(id)) $(id).classList.toggle('off', scr0 !== 'prog');
    const scr = scr0, onT = scr === 'tools', onL = scr === 'tutorial' || scr === 'uebungen', kb = $('btnKeysTog');
    kb.hidden = !(scr === 'prog' || onT || onL);
    kb.setAttribute('aria-pressed', String(onT ? S.ui.keysTools !== false : onL ? S.ui.keysLern !== false : !!S.ui.keys));
    if (onL) kfApply(); else if (typeof kfHide === 'function') kfHide();
    if ($('kpTools')) for (const i of $$('#tdFields input[type="number"]')) i.inputMode = S.ui.keysTools === false ? 'decimal' : 'none';
    // Tablet: Bei eingeblendetem Tastenfeld keine Bildschirmtastatur ausfahren (Cursor bleibt sichtbar)
    inp.inputMode = ta.inputMode = S.ui.keys ? 'none' : 'text';
    updateHelp();
  }
  $('btnKeysTog').addEventListener('click', () => {
    if (UI.screen === 'tools') S.ui.keysTools = S.ui.keysTools === false;
    else if (UI.screen === 'tutorial' || UI.screen === 'uebungen') S.ui.keysLern = S.ui.keysLern === false;
    else S.ui.keys = !S.ui.keys;
    saveState(); applyUiToggles();
  });

  /* ---------------- Zahlentastenfeld der Werkzeugtabelle (Fräsen und Drehen) ---------------- */
  let kpLast = null;   // zuletzt benutztes Zahlenfeld
  if ($('tdFields')) $('tdFields').addEventListener('focusin', e => { if (e.target.dataset.k) { if (e.target !== kpLast) delete e.target._kpv; kpLast = e.target; } });
  if ($('tdFields')) $('tdFields').addEventListener('keydown', e => { delete e.target._kpv; });   // mit der Tastatur getippt
  if ($('kpTools')) {
  const KP = ['7', '8', '9', '⌫', '4', '5', '6', '−', '1', '2', '3', '.', '0', 'C'];
  $('kpTools').innerHTML = KP.map(k => keyBtn(k, 'kn')).join('') + '<button class="key kgo wide" type="button" data-key="next">Wert übernehmen</button>';
  $('kpTools').addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.target.closest('.key')) e.preventDefault(); });   // nur Maus: Fokus halten; Touch darf scrollen
  $('kpTools').addEventListener('click', e => {
    const b = e.target.closest('[data-key]'); if (!b) return;
    const el = kpLast && document.body.contains(kpLast) ? kpLast : $('tdFields').querySelector('input[data-k="D"]') || $('tdFields').querySelector('input');
    if (!el) return;
    const k = b.dataset.key;
    if (k === 'next') {
      const all = [...$('tdFields').querySelectorAll('input')], i = all.indexOf(el);
      const nx = all[(i + 1) % all.length]; nx.focus(); nx.select && nx.select(); delete nx._kpv; kpLast = nx; return;
    }
    el.focus();
    // Zahlenfelder liefern „1.“ als leeren Wert – deshalb die Eingabe des Tastenfelds selbst mitführen
    let v = el._kpv !== undefined ? el._kpv : String(el.value);
    if (k === 'C') v = '';
    else if (k === '⌫') v = v.slice(0, -1);
    else if (k === '−') v = v.startsWith('-') ? v.slice(1) : '-' + v;
    else v += k;
    el.value = v; el._kpv = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });

  }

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
  // Verweis zur ausführlichen Erklärung in der Befehlsübersicht (HELP().ref: Hilfeschlüssel → Kennung des Befehls)
  function refLink(k) {
    const id = HELP().ref ? HELP().ref(k) : null;
    return id && UI.openRef ? `<button type="button" class="ch-ref" data-ref="${esc(id)}" title="Ausführliche Erklärung mit Zeichnung und Beispiel">Befehlsübersicht →</button>` : '';
  }
  function updateHelp() {
    const box = $('cmdHelp'), st = $('inpState');
    const text = lines()[curLine] || '';
    const parsed = KERN().stripComment(text).code.trim();
    const tok = parsed && !parsed.startsWith('%') ? KERN().tokenize(parsed) : { words: [] };
    const words = tok.words || [];
    const msgs = lineMsgs(curLine);
    const problem = tok.error || (msgs.find(m => m.lvl === 'err' || m.lvl === 'crash') || msgs[0] || {}).text;
    if (!text.trim()) { st.textContent = 'neuer Satz'; st.dataset.s = ''; }
    else if (!parsed || parsed.startsWith('%')) { st.textContent = parsed.startsWith('%') ? 'Programmkopf' : 'Kommentar'; st.dataset.s = ''; }
    else if (problem) { st.textContent = tok.error || msgs.some(m => m.lvl === 'err') ? 'Fehler' : msgs.some(m => m.lvl === 'crash') ? 'Kollision' : 'Warnung'; st.dataset.s = 'err'; }
    else { st.textContent = 'Satz gültig'; st.dataset.s = 'ok'; }
    if (keyHelp) { renderKeyHelp(keyHelp); return; }
    helpKey = HELP().pick(words);
    const H = helpKey && HELP().H[helpKey];
    if (!H) {
      $('helpWhat').textContent = '';
      box.innerHTML = `<div class="ch-empty">${parsed && !parsed.startsWith('%') && problem ? `<div class="ch-f" style="margin:-16px -16px 12px">${ICON_WARN}<span>${esc(problem)}</span></div>` : ''}Hier erscheint die Hilfe zum Befehl im aktuellen Satz – mit Skizze, Adressen und den <b>mindestens nötigen</b> Angaben.<br><br>Tipp: Eine Taste im Tastenfeld <b>lange drücken</b> zeigt die Hilfe zu diesem Befehl oder dieser Adresse.</div>`;
      return;
    }
    $('helpWhat').textContent = helpKey;
    const have = new Set(words.map(w => w.a));
    const req = HELP().REQ[helpKey] || {};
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
    const sk = H.sk ? HELP().SK[H.sk] : '';
    box.innerHTML = `<div class="ch-h">${ICON_INFO}<b>${esc(H.t)}</b>${refLink(helpKey)}</div>
      ${params || sk ? `<div class="ch-b${HELP().bCls ? ' ' + HELP().bCls : ''}">${sk}<div class="ch-p">${params || '<span></span><span>keine weiteren Adressen</span>'}</div></div>` : ''}
      ${H.n || hasReq ? `<div class="ch-note">${hasReq ? '<span class="a req chbox" title="mindestens nötig"></span> = mindestens nötig. ' : ''}${esc(H.n || '')}</div>` : ''}
      ${prob ? `<div class="ch-f">${ICON_WARN}<span>${esc(prob)}</span></div>` : `<div class="ch-f ok">${ICON_OK}<span>Satz gültig.</span></div>`}`;
    box.hidden = false;
    placeHelp();
  }
  /* Tastenhilfe: lange auf eine Taste drücken */
  let keyHelp = null;
  function usedIn(adr) {
    const out = [];
    for (const [k, v] of Object.entries(HELP().H)) if (/^G\d/.test(k) && v.p.some(([a]) => a.split(/[\s/]+/).includes(adr))) out.push(k);
    return out;
  }
  function renderKeyHelp(k) {
    const box = $('cmdHelp');
    $('helpWhat').textContent = 'Taste ' + k;
    const H = HELP().H[k];
    let body;
    if (H) {
      const req = HELP().REQ[k] || {};
      const params = H.p.map(([a, d]) => `<span class="a${req[a] ? ' req' : ''}">${esc(a)}</span><span>${esc(d)}</span>`).join('');
      const sk = H.sk ? HELP().SK[H.sk] : '';
      const hasReq = Object.keys(req).length > 0;
      body = `<div class="ch-h">${ICON_INFO}<b>${esc(H.t)}</b>${refLink(k)}<button type="button" aria-label="Tastenhilfe schließen" data-close>✕</button></div>
        ${params || sk ? `<div class="ch-b${HELP().bCls ? ' ' + HELP().bCls : ''}">${sk}<div class="ch-p">${params || '<span></span><span>keine weiteren Adressen</span>'}</div></div>` : ''}
        ${H.n || hasReq ? `<div class="ch-note">${hasReq ? '<span class="a req chbox" title="mindestens nötig"></span> = mindestens nötig. ' : ''}${esc(H.n || '')}</div>` : ''}`;
    } else {
      const used = /^[A-Z]{1,2}$/.test(k) && k !== 'G' && k !== 'M' ? usedIn(k) : [];
      body = `<div class="ch-h">${ICON_INFO}<b>${esc(k)}${/^[A-Z]/.test(k) ? ' · Adresse' : ' · Zeichen'}</b><span>Tastenhilfe</span><button type="button" aria-label="Tastenhilfe schließen" data-close>✕</button></div>
        <div class="ch-note" style="padding-top:10px;font-size:14px;color:var(--ink)">${esc(HELP().ADDR[k] || '')}</div>
        ${used.length ? `<div class="ch-note">Kommt vor bei: <span class="mono">${used.join(' ')}</span></div>` : ''}`;
    }
    box.innerHTML = body + `<div class="ch-f ok" style="background:var(--blue-soft);border-top-color:var(--blue-line)">${ICON_INFO}<span>Kurz tippen fügt <b class="mono">${esc(k)}</b> ein, lange drücken zeigt diese Hilfe.</span></div>`;
    box.hidden = false;
  }
  function hasKeyHelp(k) { return !!(HELP().H[k] || HELP().ADDR[k]); }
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
    const r = e.target.closest('[data-ref]');
    if (r) { if (UI.openRef) UI.openRef(r.dataset.ref); return; }
    if (!e.target.closest('[data-close]')) return;
    if (keyHelp) { keyHelp = null; updateHelp(); }
  });
  function placeHelp() {
    /* Befehlshilfe ist fest im rechten Fenster – nichts zu positionieren */
  }

  return { ICON_INFO, ICON_WARN, applyUiToggles, undoReset,
    get curLine() { return curLine; }, set curLine(v) { curLine = v; }, editorEl, gotoLine, inp, keyBtn,
    lineFlags, lines, renderEditor, setCurLine, ta, tapClick, touchScroll, updateHelp };
};
