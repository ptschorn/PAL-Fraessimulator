/* ===== Geräusche (Web Audio, synthetisch) =====
   Teil der Simulator-Oberfläche (oberflaeche.js). Gemeinsame Werte und Funktionen kommen über UI;
   „UI.name“ wird erst beim Zugriff gelesen (Werte, die sich ändern oder später entstehen). */
(globalThis.PALUI = globalThis.PALUI || {}).ton = UI => {
  const { S, SIM, saveState, saveTon } = UI;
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
    const removedNow = () => SIM.voxOn && SIM.vox ? SIM.vox.removed : UI.stock ? UI.stock.removed : 0;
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

  return { SND };
};
