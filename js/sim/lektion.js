/* ===== Beispielprogramme im Simulator: gemeinsam für Fräsen und Drehen =====
   Ein Programm aus Befehlsübersicht, Übungen oder Tutorial läuft mit der Standard-Einrichtung im Simulator. Das eigene
   Projekt wird gemerkt und beim Verlassen wiederhergestellt; solange „aktiv“, wird nichts im Browser gespeichert.
   o.vorlage() Einrichtung für Beispiele, o.sichern() eigene Einrichtung, o.dateien Teile aus js/sim/dateien.js,
   o.namen { Bildschirm: Beschriftung des Zurück-Knopfs }, o.nachStart(woher), o.nachEnde() – optional */
(globalThis.PALUI = globalThis.PALUI || {}).lektion = (UI, o) => {
  const { $, S, clone } = UI, knopf = $('skBack');
  let L = null;      // { woher, code, cur, setup }
  knopf.addEventListener('click', () => UI.show(L ? L.woher : 'prog'));
  return {
    get aktiv() { return !!L; },
    get eigenerName() { return L ? L.cur.name : null; },
    oeffnen(code, name, woher) {
      if (!L) L = { code: UI.ta.value, cur: clone(S.cur), setup: clone(o.sichern()) };
      L.woher = woher;
      o.dateien.applySetup(clone(o.vorlage()));
      o.dateien.setCode(code, null, name);
      if (o.nachStart) o.nachStart(woher);
      UI.show('sim', () => { UI.GFX.fit(true); UI.play(); });
    },
    /* beim Bildschirmwechsel: Programmbereich verlassen → eigenes Projekt zurückholen; Knopf anzeigen */
    wechsel(imSimulator) {
      if (L && !imSimulator) {
        const { code, cur, setup } = L; L = null;
        if (o.nachEnde) o.nachEnde();
        o.dateien.applySetup(setup); o.dateien.setCode(code, cur.id, cur.name);
      }
      knopf.hidden = !L;
      if (L) knopf.textContent = '← ' + (o.namen[L.woher] || 'Zurück');
    }
  };
};
