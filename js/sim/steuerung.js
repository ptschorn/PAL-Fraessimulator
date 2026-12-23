/* ===== Ablaufsteuerung der Simulation: gemeinsam für Fräsen (js/oberflaeche.js) und Drehen (js/dreh/app.js) =====
   Zyklus-Start, Pause, Einzelsatz, Bis Ende, Reset, Tempo, Zeitleiste, programmierter Halt M0, Halt bei Kollisionen,
   Ansichtsmenü und Tastatur. SIM: { res, T, playing, single, speed, stopAt, cur: { mi, f }, dyn, dynKeys, status, flash }.
   Der Bereich liefert UI.ABLAUF:
     neu()                Werkstück zurücksetzen
     abtragen(m, f0, f1)  Bewegung m vom Anteil f0 bis f1 zerspanen
     start()              vor jedem Zyklus-Start (z. B. Handbetrieb beenden, Ton freigeben) – optional
     geaendert()          nach Sprung, Halt oder Statuswechsel – optional */
(globalThis.PALUI = globalThis.PALUI || {}).steuerung = UI => {
  const { $, S, SIM } = UI, A = UI.ABLAUF;
  Object.assign(SIM, { T: 0, playing: false, stopAt: null, single: S.single === true, cur: { mi: 0, f: 0 }, dyn: [], dynKeys: new Set(), status: 'Bereit', flash: 0, warnHalt: false });
  const dirty = () => { UI.GFX.dirty = true; };
  let msgDirty = false;
  const listen = () => { msgDirty = false; UI.renderMessages(); UI.renderEditor(); UI.renderPlist(); };

  /* Meldungen zum Stand der Simulation (hinter der Zeilennummer der Technologieanzeige) */
  const STATUS = { 'Halt M0': 'programmierter Halt M0 – weiter mit Zyklus-Start', 'Halt: Warnung': 'angehalten wegen einer Kollision', 'Halt: Fehler': 'Programm bricht hier ab', Satzende: 'Satzende – weiter mit Zyklus-Start' };
  function setStatus(s) { SIM.status = s; if (A.geaendert) A.geaendert(); dirty(); }

  /* ---------- Zeit und Werkstück ---------- */
  function neu() { SIM.T = 0; SIM.cur = { mi: 0, f: 0 }; SIM.dyn = []; SIM.dynKeys.clear(); SIM.warnHalt = false; A.neu(); msgDirty = true; dirty(); }
  function advance(T) {
    const mv = SIM.res.moves, c = SIM.cur;
    while (c.mi < mv.length) {
      const m = mv[c.mi], ende = T >= m.t1 - 1e-9;
      if (!ende && T <= m.t0) break;
      const f = ende || !(m.dur > 0) ? 1 : (T - m.t0) / m.dur;
      if (f > c.f + 1e-12) A.abtragen(m, c.f, f);
      c.f = f;
      if (!ende) break;
      c.mi++; c.f = 0;
    }
    SIM.T = T; dirty();
  }
  function seek(T) {
    T = Math.max(0, Math.min(T, SIM.res.total));
    if (T < SIM.T - 1e-9) neu();
    advance(T);
  }
  /* Nummer der Bewegung zur Zeit T (−1: Programm ohne Bewegung) */
  function moveAt(T) {
    const mv = SIM.res ? SIM.res.moves : [];
    if (!mv.length) return -1;
    let lo = 0, hi = mv.length - 1;
    if (T >= mv[hi].t1) return hi;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (mv[mid].t1 <= T) lo = mid + 1; else hi = mid; }
    return lo;
  }
  const anteil = (m, T) => (m.dur > 0 ? Math.max(0, Math.min(1, (T - m.t0) / m.dur)) : 1);

  /* Auffälligkeit während der Simulation (Kollision, Eilgang im Werkstoff …) */
  function addDyn(line, art, text) {
    const key = line + ':' + art;
    if (SIM.dynKeys.has(key)) return;
    SIM.dynKeys.add(key); SIM.dyn.push({ lvl: 'crash', line, text });
    SIM.flash = 1; msgDirty = true;
    if (S.ui.stopWarn !== false && SIM.playing) { SIM.playing = false; SIM.stopAt = null; SIM.warnHalt = true; }
  }

  /* ---------- Bedienung ---------- */
  function anfang() { if (SIM.T >= SIM.res.total - 1e-9) neu(); if (A.start) A.start(); }
  function play() { if (!SIM.res.moves.length) return; anfang(); SIM.stopAt = null; SIM.playing = true; setStatus('Läuft'); }
  function pause() { SIM.playing = false; SIM.stopAt = null; setStatus('Pause'); }
  function stepBlock() {
    const mv = SIM.res.moves; if (!mv.length) return;
    anfang();
    let k = moveAt(SIM.T + 1e-7);
    if (SIM.T >= mv[k].t1 - 1e-9 && k < mv.length - 1) k++;
    while (k + 1 < mv.length && mv[k + 1].line === mv[k].line) k++;
    SIM.stopAt = mv[k].t1; SIM.playing = true; setStatus('Einzelsatz');
  }
  function toEnd() {
    SIM.playing = false; setStatus('Berechne …');
    setTimeout(() => { seek(SIM.res.total); setStatus(SIM.res.aborted ? 'Halt: Fehler' : 'Fertig'); listen(); }, 20);
  }
  function reset() { SIM.playing = false; neu(); setStatus('Bereit'); listen(); }
  function cycleStart() { if (SIM.playing) pause(); else if (SIM.single) stepBlock(); else play(); }
  function setMode(single) {
    SIM.single = S.single = single; UI.saveState(); dirty();
    $('mAuto').setAttribute('aria-pressed', String(!single)); $('mSingle').setAttribute('aria-pressed', String(single));
  }
  $('mAuto').addEventListener('click', () => setMode(false));
  $('mSingle').addEventListener('click', () => setMode(true));
  $('mAuto').setAttribute('aria-pressed', String(!SIM.single)); $('mSingle').setAttribute('aria-pressed', String(SIM.single));
  $('btnPlay').addEventListener('click', cycleStart);
  $('btnEnd').addEventListener('click', toEnd);
  $('btnReset').addEventListener('click', reset);
  const sp = $('speedSel');
  sp.addEventListener('change', () => { SIM.speed = +sp.value; });
  sp.value = String(S.ui.speed0 || 5); if (!sp.value) sp.value = '5';
  SIM.speed = +sp.value;
  const tl = $('timeline');
  tl.addEventListener('input', () => { SIM.playing = false; seek(+tl.value / 1000 * SIM.res.total); setStatus('Pause'); });
  tl.addEventListener('change', listen);
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); UI.saveProject(); return; }
    if (/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
    if (e.code === 'Space' && UI.screen === 'sim') { e.preventDefault(); cycleStart(); }
  });
  /* Ansichtsmenü in der Simulation */
  {
    const btn = $('btnView'), menu = $('vmenu');
    const set = open => {
      if (open) for (const sec of menu.querySelectorAll('.vsec')) sec.hidden = ![...sec.querySelectorAll('button')].some(b => !b.hidden);   // Abschnitte ohne sichtbare Schalter (z. B. in 2D) ausblenden
      menu.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    };
    btn.addEventListener('click', () => set(menu.hidden));
    document.addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#viewMenu')) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { set(false); btn.focus(); } });
    menu.addEventListener('click', e => { if (e.target.closest('[data-view],[data-close]')) set(false); });
  }

  /* ---------- Takt der Hauptschleife ----------
     dt: Sekunden seit dem letzten Bild; liefert true, wenn neu gezeichnet werden muss */
  function takt(dt) {
    if (SIM.playing && SIM.res) {
      let Tn = SIM.T + dt * SIM.speed, grund = null;
      if (SIM.stopAt !== null && Tn >= SIM.stopAt) { Tn = SIM.stopAt; grund = 'Satzende'; }
      for (const s of SIM.res.stops) if (s.t > SIM.T + 1e-9 && s.t <= Tn) { Tn = s.t; grund = 'Halt M0'; break; }
      if (Tn >= SIM.res.total && grund !== 'Halt M0') { Tn = SIM.res.total; grund = SIM.res.aborted ? 'Halt: Fehler' : 'Fertig'; }
      advance(Tn);
      if (grund && !SIM.warnHalt) { SIM.playing = false; SIM.stopAt = null; setStatus(grund); msgDirty = true; }
    }
    if (SIM.warnHalt) { SIM.warnHalt = false; setStatus('Halt: Warnung'); msgDirty = true; }      // auch später aus dem Hintergrund-Thread
    if (msgDirty) listen();
    if (SIM.flash > 0) {
      SIM.flash = Math.max(0, SIM.flash - dt * 1.5);
      $('viewport').style.setProperty('--flash', SIM.flash.toFixed(3));
      dirty();
    }
    return UI.GFX.dirty || SIM.playing;
  }

  /* ---------- Anzeige: Zeitleiste, Zeit, Startknopf ---------- */
  function anzeige() {
    const r = SIM.res, pb = $('btnPlay'), txt = SIM.playing ? 'Halt' : SIM.single ? 'Zyklus-Start (1 Satz)' : 'Zyklus-Start';
    $('timeTxt').textContent = `${UI.fmtTime(SIM.T)} / ${UI.fmtTime(r.total)}`;
    if (document.activeElement !== tl || SIM.playing) tl.value = r.total > 0 ? Math.round(SIM.T / r.total * 1000) : 0;
    if (pb.dataset.s === txt) return;
    pb.dataset.s = txt; pb.title = $('btnPlayTxt').textContent = txt;
    pb.classList.toggle('go', !SIM.playing); pb.classList.toggle('stop', SIM.playing);
    pb.querySelector('svg').innerHTML = SIM.playing ? '<path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/>' : '<path d="M4 2.5v11l9-5.5z" fill="currentColor"/>';
  }
  /* Zeile zur Bewegung m: Text für die Technologieanzeige und markierter Satz in der Programmliste */
  function satzAnzeige(m) {
    const r = SIM.res, an = m && (SIM.T > 0 || SIM.playing);
    if (!an) { UI.setSimLine(-1); $('techN').textContent = '–'; return; }
    // Programmende erreicht: letzten ausgeführten Satz (z. B. M30) zeigen, auch wenn er keine Bewegung hat
    const ende = r.total > 0 && SIM.T >= r.total - 1e-9 && r.lastLine !== null, ln = ende ? r.lastLine : m.line;
    UI.setSimLine(ln);
    $('techN').textContent = [UI.lineLabel(ln), `Zeile ${ln + 1}`, STATUS[SIM.status] || (ende ? 'Programmende' : m.label)].filter(Boolean).join(' · ');
  }
  return { seek, advance, moveAt, anteil, addDyn, play, pause, stepBlock, toEnd, reset, cycleStart, setStatus, takt, anzeige, satzAnzeige, listen };
};
