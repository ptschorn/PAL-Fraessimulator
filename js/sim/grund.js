/* ===== Grundfunktionen der Oberfläche: gemeinsam für Fräsen (js/oberflaeche.js) und Drehen (js/dreh/app.js) =====
   Kurzschreibweisen, Zahlenformate, Voreinstellungen, Schriftgröße, Speichern im Browser, Herunterladen. */
(globalThis.PALUI = globalThis.PALUI || {}).grund = (() => {
  const $ = id => document.getElementById(id);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const fmt = (v, d = 3) => (Number.isFinite(v) ? v.toFixed(d).replace('.', globalThis.PAL_DEC || ',') : '–');   // feste Nachkommastellen
  const kurz = (v, d = 3) => (Number.isFinite(+v) ? NC.fmt(+v, d) : '–');                                          // ohne überflüssige Nullen
  const zahl = s => parseFloat(String(s).replace(',', '.'));                                                       // Eingabefeld → Zahl
  // Farben zur Auswahl in der Werkzeugtabelle
  const SWATCHES = ['#e8a33d', '#3d8fe8', '#36b37e', '#d65db1', '#e8603d', '#8a6be8', '#2fb8c9', '#b5a92f', '#d64545', '#5c6bc0', '#7cb342', '#8d6e63'];
  // Einstellungen (Zahnrad), die beide Bereiche haben
  const UI_DEF = { help: true, keys: true, keysTools: true, font: 16, dec: '.', nStep: 10, keysStart: 'last', speed0: 5, stopWarn: true, msgMin: false };

  /* Starteinstellungen anwenden: Dezimaltrenner, Tastenfeld */
  function starten(S) {
    globalThis.PAL_DEC = S.ui.dec === '.' ? '.' : ',';
    if (S.ui.keysStart === 'on' || S.ui.keysStart === 'off') S.ui.keys = S.ui.keysTools = S.ui.keysStart === 'on';
  }
  /* Schriftgröße des Editors; liefert die Zeilenhöhe */
  function schrift(S) {
    const fs = [14, 16, 19, 22].includes(+S.ui.font) ? +S.ui.font : 16, lh = Math.round(fs * 1.625);
    document.documentElement.style.setProperty('--ed-fs', fs + 'px');
    document.documentElement.style.setProperty('--lh', lh + 'px');
    return lh;
  }
  /* Zustand im Browser speichern (verzögert); erlaubt() = false: gerade nicht speichern */
  function speicher(key, hole, erlaubt = () => true) {
    let t = null;
    const jetzt = () => { clearTimeout(t); t = null; if (window.__palNoSave || !erlaubt()) return; try { localStorage.setItem(key, JSON.stringify(hole())); } catch (e) { /* ohne Speicher */ } };
    const bald = () => { if (!erlaubt()) return; clearTimeout(t); t = setTimeout(jetzt, 400); };
    window.addEventListener('pagehide', () => { if (t !== null) jetzt(); });      // letzte Änderung beim Schließen nicht verlieren
    return { jetzt, bald, stopp: () => { clearTimeout(t); t = null; } };
  }
  function herunterladen(name, inhalt, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([inhalt], { type })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return { $, $$, esc, clone, fmt, kurz, zahl, SWATCHES, UI_DEF, starten, schrift, speicher, herunterladen };
})();
