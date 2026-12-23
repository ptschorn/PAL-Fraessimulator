/* ===== SCORM-2004-Anbindung =====
   Läuft das Tool als Lernpaket in Moodle, wird der Zwischenstand nicht im Browser,
   sondern pro Schülerin/Schüler auf dem Moodle-Server gespeichert (cmi.suspend_data).
   Gespeichert werden alle Einträge, die das Tool sonst in localStorage ablegt (Schlüssel „pal-…“ und „cnclab-…“).
   index.html und drehen.html gehören zum selben Lernpaket: Beim Wechsel dazwischen bleibt die Moodle-Sitzung offen.
   Zusätzlich meldet das Tool den Fortschritt: Tutorial als Fortschritt, Befehlsübungen als Punkte (0–12: Bereiche × Stufen mit mindestens einer gelösten Aufgabe).
   Ohne Moodle (kein SCORM-API gefunden) verhält sich das Tool wie die normale Version. */
(() => {
  'use strict';
  const EIGEN = k => /^(pal-|cnclab-)/.test(k);
  const MAX = 64000;          // SCORM 2004: suspend_data bis 64 000 Zeichen

  function findAPI(w) {
    for (let n = 0; w && n < 10; n++) {
      try { if (w.API_1484_11) return w.API_1484_11; } catch (e) { /* fremde Herkunft */ }
      if (!w.parent || w.parent === w) break;
      w = w.parent;
    }
    return null;
  }
  let api = findAPI(window);
  if (!api) { try { if (window.opener) api = findAPI(window.opener); } catch (e) { /* ohne Opener */ } }
  const info = { mode: 'browser', saved: null, error: '' };
  window.PALSCORM = info;
  if (!api) return;

  const get = k => { try { return String(api.GetValue(k) || ''); } catch (e) { return ''; } };
  const set = (k, v) => { try { return api.SetValue(k, String(v)) === 'true'; } catch (e) { return false; } };
  const err = () => { try { const c = api.GetLastError(); return c && c !== '0' ? `${c}: ${api.GetErrorString(c)}` : ''; } catch (e) { return ''; } };

  // 103 = Sitzung läuft schon (Wechsel zwischen index.html und drehen.html)
  try { if (String(api.Initialize('')) !== 'true' && String(api.GetLastError()) !== '103') { info.error = 'Initialize: ' + err(); return; } } catch (e) { info.error = String(e); return; }
  info.mode = 'moodle';

  /* Moodle-Player: Rahmen des Lernpakets auf die volle Fenstergröße ziehen (ohne Rand oben, rechts, unten).
     Nur wenn das Paket in einem eigenen Fenster läuft – im aktuellen Fenster bleibt Moodles Navigation sichtbar.
     Eigenes Fenster: Das Fenster wurde von Moodle geöffnet ODER die oberste Seite hat keine Moodle-Navigationsleiste. */
  info.frame = '';
  try {
    const top = window.top, tdoc = top.document;
    const popup = (() => { try { return !!top.opener; } catch (e) { return false; } })();
    const nav = !!tdoc.querySelector('nav.navbar, .primary-navigation, #page-header, .drawer-toggles, #nav-drawer');
    if (popup || !nav) {
      let w = window, n = 0;
      while (w !== top && w.frameElement && n++ < 5) {
        const fe = w.frameElement, doc = fe.ownerDocument;
        fe.classList.add('pal-scorm-full');
        if (!doc.getElementById('palScormFull')) {
          const st = doc.createElement('style'); st.id = 'palScormFull';
          st.textContent = 'html, body { margin: 0 !important; padding: 0 !important; overflow: hidden !important; background: #15191d !important; }' +
            '.pal-scorm-full { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; max-width: none !important; max-height: none !important; border: 0 !important; margin: 0 !important; padding: 0 !important; z-index: 2147483000 !important; }';
          (doc.head || doc.documentElement).appendChild(st);
        }
        w = w.parent;
      }
      info.frame = `Vollbild (${n} Rahmen${popup ? ', eigenes Fenster' : ', ohne Moodle-Leiste'})`;
    } else info.frame = 'im Moodle-Fenster';
  } catch (e) { info.frame = 'Rahmen nicht erreichbar'; }

  /* gespeicherten Stand lesen */
  let data = {};
  const raw = get('cmi.suspend_data');
  try {
    if (raw.startsWith('Z:')) data = JSON.parse(LZString.decompressFromBase64(raw.slice(2)) || '{}');
    else if (raw.startsWith('J:')) data = JSON.parse(raw.slice(2));
  } catch (e) { data = {}; info.error = 'Stand konnte nicht gelesen werden'; }

  /* Speicher des Tools ersetzen: Werte liegen nur im Arbeitsspeicher und werden an Moodle übertragen */
  const mem = new Map(Object.entries(data).map(([k, v]) => [k, String(v)]));
  let timer = 0;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(save, 2500); };
  const store = {
    getItem: k => (mem.has(String(k)) ? mem.get(String(k)) : null),
    setItem: (k, v) => { mem.set(String(k), String(v)); schedule(); },
    removeItem: k => { mem.delete(String(k)); schedule(); },
    clear: () => { mem.clear(); schedule(); },
    key: i => [...mem.keys()][i] ?? null,
    get length() { return mem.size; }
  };
  let ok = false;
  try { Object.defineProperty(window, 'localStorage', { configurable: true, get: () => store }); ok = window.localStorage === store; } catch (e) { ok = false; }
  if (!ok) {
    // Ausweichweg: echten Speicher nutzen, aber vorher fremde Stände entfernen und dann den eigenen Stand einspielen
    const ls = window.localStorage;
    try {
      for (let i = ls.length - 1; i >= 0; i--) { const k = ls.key(i); if (k && EIGEN(k)) ls.removeItem(k); }
      for (const [k, v] of mem) ls.setItem(k, v);
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { orig.call(this, k, v); if (this === ls) { mem.set(String(k), String(v)); schedule(); } };
    } catch (e) { /* ohne Speicher */ }
  }

  /* Fortschritt für Moodle (Bewertung und Abschluss) */
  function report() {
    try {
      if (typeof TUT !== 'undefined' && TUT.progress) {
        const p = TUT.progress, f = p.total ? p.n / p.total : 0;
        set('cmi.progress_measure', f.toFixed(4));
        set('cmi.completion_status', p.total && p.n >= p.total ? 'completed' : (p.n > 0 || mem.size ? 'incomplete' : 'not attempted'));
      }
      // Befehlsübungen: Punkte = Felder (4 Bereiche × 3 Stufen), in denen mindestens eine Aufgabe gelöst wurde
      let g = {}; try { g = JSON.parse(mem.get('pal-gen-uebungen') || '{}'); } catch (e) { g = {}; }
      const felder = Object.values(g.solved || {}).filter(v => v > 0).length, t = 12;
      set('cmi.score.min', 0); set('cmi.score.max', t); set('cmi.score.raw', felder);
      set('cmi.score.scaled', (felder / t).toFixed(4));
    } catch (e) { /* Fortschritt optional */ }
  }

  function save() {
    clearTimeout(timer);
    const obj = {};
    for (const [k, v] of mem) if (EIGEN(k)) obj[k] = v;
    let s = 'J:' + JSON.stringify(obj);
    if (s.length > MAX) s = 'Z:' + LZString.compressToBase64(s.slice(2));
    if (s.length > MAX) { info.error = 'Zwischenstand zu groß für Moodle (' + s.length + ' Zeichen)'; return false; }
    set('cmi.suspend_data', s);
    set('cmi.exit', 'suspend');
    report();
    let c = false; try { c = String(api.Commit('')) === 'true'; } catch (e) { c = false; }
    info.saved = c ? new Date() : info.saved; info.error = c ? '' : 'Speichern fehlgeschlagen ' + err();
    info.size = s.length;
    if (window.PALSCORM_onsave) window.PALSCORM_onsave(info);
    return c;
  }
  info.save = save;

  let ended = false, intern = false;
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); intern = !!a && /^(index|drehen)\.html/.test(a.getAttribute('href')); }, true);
  const finish = () => { if (ended) return; ended = true; save(); if (intern) return; try { api.Terminate(''); } catch (e) { /* schon beendet */ } };
  window.addEventListener('pagehide', finish);
  window.addEventListener('beforeunload', finish);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
  window.addEventListener('load', () => { report(); try { api.Commit(''); } catch (e) { /* egal */ } });
})();
