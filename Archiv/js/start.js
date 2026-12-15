/* ===== Startseite: Auswahl Tutorial, Befehlsübersicht, Befehlsübungen, Freies Fräsen ===== */
const START = (() => {
  const $ = id => document.getElementById(id);
  for (const b of document.querySelectorAll('[data-start]')) b.addEventListener('click', () => SIMAPP.show(b.dataset.start));
  function enter() {
    const p = SIMAPP.projectName;
    $('stProj').textContent = p && p !== 'Kein Projekt geladen' ? `Aktuelles Projekt: ${p}` : 'Neues Programm beginnen';
    $('stCmds').textContent = `${LESSONS.length} Befehle in ${new Set(LESSONS.map(l => l.g)).size} Gruppen`;
    $('stUeb').textContent = `${UEB.solved} von ${LESSONS.length} Übungen gelöst`;
    $('stTut').textContent = TUT.status;
  }
  if (!$('scr-start').hidden) enter();
  return { enter };
})();
