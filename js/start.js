/* ===== Startseite: Einstieg ins Tutorial und die vier Bereiche ===== */
const START = (() => {
  const $ = id => document.getElementById(id);
  for (const b of document.querySelectorAll('[data-start]')) b.addEventListener('click', () => SIMAPP.show(b.dataset.start));
  function enter() {
    const p = SIMAPP.projectName;
    $('stProj').textContent = p && p !== 'Kein Projekt geladen' ? `Projekt: ${p}` : 'Neues Programm beginnen';
    $('stCmds').textContent = `${LESSONS.length} Befehle`;
    $('stUeb').textContent = UEB.solved ? `${UEB.solved} Aufgaben gelöst` : '4 Bereiche · 3 Stufen';
    $('stTut').textContent = TUT.status;
  }
  if (!$('scr-start').hidden) enter();
  return { enter };
})();
