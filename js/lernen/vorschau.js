/* ===== Vorschaumodus für den Editor =====
   editor.html bettet index.html?vorschau#tutorial ein und schickt das bearbeitete Tutorial per postMessage. Die Vorschau
   der Befehle (index.html?vorschau#befehle) steckt in js/lernen/befehlsseite.js. In diesem Modus wird nichts gespeichert. */
(() => {
  if (!/[?&]vorschau\b/.test(location.search)) return;
  window.__palNoSave = true;
  document.documentElement.classList.add('vorschau');
  window.addEventListener('message', e => {
    const d = e.data;
    if (!d || d.type !== 'pal-tutorial-vorschau' || !d.kurs) return;
    TUT.previewKurs(d.kurs, d.i || 0);
    if (document.getElementById('scr-tutorial').hidden) SIMAPP.show('tutorial');
  });
  LEHR.bereit();
})();
