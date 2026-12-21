/* ===== Rahmen der Simulator-Oberfläche: gemeinsam für Fräsen (oberflaeche.js) und Drehen (js/dreh/app.js) =====
   Syntaxfarben, Meldungen mit Filter, Programmliste der Simulation, Reiterwechsel, Dialoge (Über, Einstellungen,
   nicht übernommene Änderungen), Vollbild, Übernehmen/Abbrechen. Maschinenabhängiges kommt über UI:
   UI.MACH.kern (Interpreter: ADDR, tokenize, stripComment), UI.seekLine(l) (Simulation auf Satz l stellen),
   UI.TOOLED / UI.STOCKED (Werkzeuge, Rohteil), UI.show, UI.screen, UI.isDirty, UI.STORE_KEY, UI.stopSave … */
(globalThis.PALUI = globalThis.PALUI || {}).rahmen = UI => {
  const { $, $$, S, SIM, esc, saveState } = UI;
  const KERN = () => (UI.MACH && UI.MACH.kern) || PAL;
  const dirty = () => { if (UI.GFX) UI.GFX.dirty = true; };
  /* ---------------- Syntaxfarben ---------------- */
  const ADDR_CLASS = a => {
    if (a === 'G') return 'syn-g';
    if (a === 'M') return 'syn-m';
    if (a === 'N') return 'syn-n';
    if (a === 'T' || a === 'TC' || a === 'TR' || a === 'TL') return 'syn-t';
    if (a === 'F' || a === 'S') return 'syn-fs';
    if (KERN().ADDR.has(a)) return 'syn-ax';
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

  /* ---------------- Meldungen ---------------- */
  const LVL = { err: 'Fehler', warn: 'Warnung', info: 'Hinweis', crash: 'Kollision', ok: 'OK' };
  function lineLabel(l) {
    if (l === null || l === undefined) return '';
    const m = /^\s*N(\d+)/i.exec(UI.lines()[l] || '');
    return m ? 'N' + m[1] : 'Z' + (l + 1);
  }
  const MSGF = [['all', 'Alle'], ['err', 'Fehler'], ['warn', 'Warnungen'], ['info', 'Hinweise']];
  document.addEventListener('click', e => {
    const b = e.target.closest('.msgfilt .mf'); if (!b || b.disabled) return;
    S.msgFilt = b.dataset.f; saveState(); renderMessages();
  });
  function renderMessages() {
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
          li.addEventListener('click', () => UI.gotoLine(m.line));
          li.addEventListener('keydown', e => { if (e.key === 'Enter') UI.gotoLine(m.line); });
        }
        ul.appendChild(li);
      }
    }
    if (UI.screen === 'prog') UI.updateHelp();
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
    const L = UI.lines(), { err, crash } = UI.lineFlags();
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
      plTip.innerHTML = hlLine(UI.lines()[l]); plTip.hidden = false;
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
    if (lastTap.l === l && now - lastTap.t < 400) { lastTap = { l: -1, t: 0 }; hideTip(); UI.gotoLine(l); return; }
    lastTap = { l, t: now };
    if (UI.seekLine(l)) { renderMessages(); renderPlist(); }
    hideTip(); tipAt = performance.now(); requestAnimationFrame(() => showTip(l, 4000));
  });

  let pendingGo = null;
  // Wechsel mit nicht übernommenen Änderungen: Rückfrage
  function askLeave(name, after) {
    pendingGo = [name, after];
    $('dlgTxt').textContent = UI.screen === 'tools' ? 'Die Werkzeugtabelle wurde geändert. Sollen die Änderungen übernommen werden?' : (UI.MACH && UI.MACH.stockDirtyText) || 'Rohteil, Nullpunkte oder Maschinenwerte wurden geändert. Sollen die Änderungen übernommen werden?';
    $('dlgBack').hidden = false; $('dlgApply').focus();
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
  const TABS = UI.TABS || ['start', 'hilfe', 'prog', 'sim', 'tools', 'stock', 'files'];   // Reihenfolge wie in der Leiste
  function goTab(name) {
    const screen = UI.screen, a = TABS.indexOf(screen), b = TABS.indexOf(name);
    if (name === screen || a < 0 || b < 0 || UI.isDirty(screen) || !vtOk()) { UI.show(name); return; }
    vtRun(b > a ? 'vt-tab-fwd' : 'vt-tab-back', [[$('scr-' + screen), () => $('scr-' + name), 'tabscr']], () => UI.show(name));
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
    if (win && tog) {
    const set = min => { win.classList.toggle('min', min); tog.setAttribute('aria-expanded', String(!min)); tog.title = min ? 'Meldungen ausklappen' : 'Meldungen einklappen'; tog.setAttribute('aria-label', tog.title); };
    set(!!S.ui.msgMin);
    // Klick auf die ganze Kopfleiste (auch den Pfeil) klappt ein und aus
    win.querySelector('.wh').addEventListener('click', () => { S.ui.msgMin = !win.classList.contains('min'); saveState(); set(S.ui.msgMin); });
    }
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
    try { mqLight.addEventListener('change', () => { if (themePref() === 'system') { applyTheme(); dirty(); } }); } catch (e) { /* alter Browser */ }
    const syncSet = () => {
      const th = themePref();
      for (const b of $$('#setTheme [data-th]')) b.setAttribute('aria-pressed', String(b.dataset.th === th));
      const acc = document.documentElement.dataset.accent === 'orange' ? 'orange' : 'green';
      for (const b of $$('#setAccent [data-acc]')) b.setAttribute('aria-pressed', String(b.dataset.acc === acc));
      if ($('setRes')) $('setRes').value = String(S.machine.res);
      $('setFont').value = String(S.ui.font || 16);
      press('#setDec', 'data-dec', S.ui.dec === '.' ? '.' : ',');
      $('setNStep').value = String(S.ui.nStep ?? 10);
      $('setKeys').value = S.ui.keysStart || 'last';
      $('setSpeed').value = String(S.ui.speed0 || 5);
      press('#setStopWarn', 'data-v', S.ui.stopWarn ? '1' : '0');
      if ($('setCabin')) $('setCabin').value = S.ui.cabinStart || 'last';
      if ($('setVol')) $('setVol').value = String(S.snd.vol ?? 60);
      const SND = UI.SND; for (const b of $$('#setSnd [data-s]')) b.setAttribute('aria-pressed', String(SND && SND.on && S.snd[b.dataset.s] === true));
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
      applyTheme(); syncSet(); dirty();
    });
    $('setAccent').addEventListener('click', e => {
      const b = e.target.closest('[data-acc]'); if (!b) return;
      try { localStorage.setItem('pal-accent', b.dataset.acc); } catch (er) { /* ohne Speicher */ }
      if (b.dataset.acc === 'orange') document.documentElement.dataset.accent = 'orange'; else delete document.documentElement.dataset.accent;
      syncSet(); dirty();
    });
    $('setFont').addEventListener('change', e => { S.ui.font = +e.target.value; saveState(); UI.applyFont(); UI.renderEditor(); });
    $('setDec').addEventListener('click', e => {
      const b = e.target.closest('[data-dec]'); if (!b) return;
      S.ui.dec = b.dataset.dec; globalThis.PAL_DEC = S.ui.dec; saveState(); syncSet(); UI.interpret(); dirty();
    });
    // Programmeingabe
    $('setNStep').addEventListener('change', e => { S.ui.nStep = +e.target.value; saveState(); });
    $('setKeys').addEventListener('change', e => { S.ui.keysStart = e.target.value; saveState(); });
    // Simulation
    $('setSpeed').addEventListener('change', e => { S.ui.speed0 = +e.target.value; saveState(); $('speedSel').value = e.target.value; $('speedSel').dispatchEvent(new Event('change')); });
    $('setStopWarn').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; S.ui.stopWarn = b.dataset.v === '1'; saveState(); syncSet(); });
    if ($('setCabin')) $('setCabin').addEventListener('change', e => { S.ui.cabinStart = e.target.value; saveState(); });
    if ($('setRes')) $('setRes').addEventListener('change', e => {
      const v = +e.target.value;
      S.machine.res = v; if (UI.STOCKED.D && UI.STOCKED.D.machine) UI.STOCKED.D.machine.res = v;
      saveState(); UI.interpret(true); dirty();
    });
    // Ton
    if ($('setVol')) $('setVol').addEventListener('input', e => { const SND = UI.SND; S.snd.vol = +e.target.value; saveState(); UI.saveTon(); SND.setVol(); });
    if ($('setSnd')) $('setSnd').addEventListener('click', e => {
      const SND = UI.SND;
      const b = e.target.closest('[data-s]'); if (!b) return;
      const k = b.dataset.s, now = SND.on && S.snd[k] === true;
      if (!SND.on && !now) for (const q of SND.KINDS) S.snd[q] = false;   // Ton war aus: nur die gewählte Art einschalten
      S.snd[k] = !now; saveState(); UI.saveTon(); SND.sync(); syncSet();
    });
    // Daten: Sicherung und Zurücksetzen (alle Schlüssel dieser Anwendung im Browserspeicher)
    const OWN = /^(pal-|cnclab-)/;   // alle Schlüssel von CNC-Lab (Fräsen und Drehen)
    const ownKeys = () => { const k = []; try { for (let i = 0; i < localStorage.length; i++) { const n = localStorage.key(i); if (OWN.test(n)) k.push(n); } } catch (e) { /* ohne Speicher */ } return k; };
    const msg = t => { $('setMsg').textContent = t; };
    $('setExport').addEventListener('click', () => {
      try { localStorage.setItem(UI.STORE_KEY, JSON.stringify(S)); } catch (e) { /* ohne Speicher */ }
      const data = {}; for (const k of ownKeys()) data[k] = localStorage.getItem(k);
      const ver = (document.querySelector('.about dd') || {}).textContent || '';
      const blob = new Blob([JSON.stringify({ app: 'CNC-Lab', version: ver, date: new Date().toISOString(), data }, null, 1)], { type: 'application/json' });
      const d = new Date(), p2 = x => String(x).padStart(2, '0');
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `CNC-Lab-Sicherung-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.json`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      msg('Sicherung wurde heruntergeladen.');
    });
    let pendingImp = null;
    const resetImp = () => { pendingImp = null; $('setImport').textContent = 'Importieren'; $('setImport').classList.remove('btn-warn'); };
    $('setImport').addEventListener('click', () => {
      if (!pendingImp) { $('setImportFile').value = ''; $('setImportFile').click(); return; }
      try {
        for (const k of ownKeys()) localStorage.removeItem(k);
        for (const [k, v] of Object.entries(pendingImp.data)) if (OWN.test(k) && typeof v === 'string') localStorage.setItem(k, v);
      } catch (er) { msg('Die Sicherung konnte nicht gespeichert werden (Speicher voll?).'); resetImp(); return; }
      UI.stopSave(); window.__palNoSave = true; location.reload();
    });
    $('setImportFile').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      let j; try { j = JSON.parse(await f.text()); } catch (er) { msg('Die Datei ist keine gültige Sicherung.'); return; }
      if (!j || !['CNC-Lab', 'PAL-Frässimulator'].includes(j.app) || !j.data || typeof j.data !== 'object') { msg('Die Datei ist keine Sicherung von CNC-Lab.'); return; }
      pendingImp = j; $('setImport').textContent = 'Laden bestätigen'; $('setImport').classList.add('btn-warn');
      msg(`Sicherung vom ${j.date ? new Date(j.date).toLocaleString('de-DE') : '?'}${j.version ? ' (Version ' + j.version + ')' : ''}: Die aktuellen Daten werden ersetzt. Zum Laden „Laden bestätigen“ antippen.`);
      setTimeout(resetImp, 15000);
    });
    $('setReset').addEventListener('click', e => {
      const b = e.currentTarget;
      if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.textContent = 'Wirklich alles löschen?'; msg('Noch einmal antippen löscht Programme, Projekte, Werkzeuge, Einstellungen und Lernfortschritt.'); setTimeout(() => { b.dataset.arm = ''; b.textContent = 'Zurücksetzen'; }, 5000); return; }
      try { for (const k of ownKeys()) localStorage.removeItem(k); } catch (er) { /* ohne Speicher */ }
      UI.stopSave(); window.__palNoSave = true; location.reload();
    });
  }
  function closeDlg() { $('dlgBack').hidden = true; }
  $('dlgStay').addEventListener('click', () => { pendingGo = null; closeDlg(); });
  $('dlgDrop').addEventListener('click', () => { closeDlg(); (UI.screen === 'tools' ? UI.TOOLED : UI.STOCKED).cancel(); const p = pendingGo; pendingGo = null; if (p) UI.show(p[0], p[1]); });
  $('dlgApply').addEventListener('click', () => {
    closeDlg();
    const ok = (UI.screen === 'tools' ? UI.TOOLED : UI.STOCKED).apply();
    const p = pendingGo; pendingGo = null;
    if (ok !== false && p) UI.show(p[0], p[1]);
  });
  $('dlgBack').addEventListener('keydown', e => { if (e.key === 'Escape') { pendingGo = null; closeDlg(); } });
  function updateSetupKeys() {
    const TOOLED = UI.TOOLED, STOCKED = UI.STOCKED, ed = UI.screen === 'tools' ? TOOLED : UI.screen === 'stock' ? STOCKED : null;
    $('skApply').disabled = $('skCancel').disabled = !(ed && ed.dirty);
    $('skApply').style.opacity = $('skCancel').style.opacity = ed && ed.dirty ? '' : '.45';
    $$('[data-go="tools"]')[0].classList.toggle('dirty', TOOLED.dirty);
    $$('[data-go="stock"]')[0].classList.toggle('dirty', STOCKED.dirty);
  }
  $('skApply').addEventListener('click', () => { const ed = UI.screen === 'tools' ? UI.TOOLED : UI.screen === 'stock' ? UI.STOCKED : null; if (ed) ed.apply(); });
  $('skCancel').addEventListener('click', () => { const ed = UI.screen === 'tools' ? UI.TOOLED : UI.screen === 'stock' ? UI.STOCKED : null; if (ed) ed.cancel(); });
  // Bildschirm umschalten: sichtbarer Abschnitt, markierter Reiter, Übernehmen/Abbrechen nur beim Einrichten
  function showScreen(name) {
    for (const sec of $$('.screen')) sec.hidden = sec.id !== 'scr-' + name;
    for (const b of $$('[data-go]')) { if (b.dataset.go === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    const setup = name === 'tools' || name === 'stock';
    $('skApply').style.visibility = $('skCancel').style.visibility = setup ? 'visible' : 'hidden';
    $('skApply').classList.toggle('off', !setup); $('skCancel').classList.toggle('off', !setup);
  }
  function armed(btn, txt, fn) {
    if (btn._armed) { clearTimeout(btn._t); btn._armed = false; btn.textContent = btn._orig; btn.classList.remove('armed'); fn(); return; }
    btn._orig = btn.textContent; btn._armed = true; btn.textContent = txt; btn.classList.add('armed');
    btn._t = setTimeout(() => { btn._armed = false; btn.textContent = btn._orig; btn.classList.remove('armed'); }, 3200);
  }


  return { hlLine, lineLabel, renderMessages, fmtTime, updateProgInfo, renderPlist, setSimLine, hideTip, zoomDlg, vtRun, goTab, askLeave, updateSetupKeys, armed, showScreen };
};
