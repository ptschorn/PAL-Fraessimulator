/* ===== Vorschaumodus für den Tutorial-Editor =====
   editor.html bettet index.html?vorschau#tutorial ein und schickt das bearbeitete Tutorial per postMessage,
   bzw. index.html?vorschau#befehle und die bearbeiteten Befehle (Befehlsübersicht).
   In diesem Modus wird nichts gespeichert. */
(() => {
  if (!/[?&]vorschau\b/.test(location.search)) return;
  window.__palNoSave = true;
  document.documentElement.classList.add('vorschau');
  window.addEventListener('message', e => {
    const d = e.data;
    if (d && d.type === 'pal-befehle-vorschau' && Array.isArray(d.befehle)) {
      const L = JSON.parse(JSON.stringify(d.befehle));
      for (const l of L) { if (l.exs && l.exs.length) l.ex = l.exs[0].code; l.p = l.p || []; }
      LESSONS.splice(0, LESSONS.length, ...L);
      document.documentElement.classList.add('vorschau-befehle');   // Liste ausblenden – die Auswahl ist im Editor
      if (document.getElementById('scr-befehle').hidden) SIMAPP.show('befehle');
      BEF.open(Math.max(-1, Math.min(LESSONS.length - 1, d.i ?? 0)), { keepScroll: !!d.keepScroll });
      return;
    }
    if (!d || d.type !== 'pal-tutorial-vorschau' || !d.kurs) return;
    TUT.previewKurs(d.kurs, d.i || 0);
    if (document.getElementById('scr-tutorial').hidden) SIMAPP.show('tutorial');
  });
  try { (window.parent !== window ? window.parent : window.opener).postMessage({ type: 'pal-vorschau-bereit' }, '*'); } catch (e) { /* ohne Editor */ }
})();
