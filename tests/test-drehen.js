/* Prüft die Drehbefehle: alle Beispiele der Befehlsübersicht Drehen und die Beispielprojekte laufen
   ohne Fehler, ohne Eilgang im Werkstoff, ohne Schnitt bei stehender Spindel und ohne Futterkollision.
   Aufruf: node tests/test-drehen.js */
'use strict';
const T = require('./drehteil');
const { DVORGABE, DBEISPIELE } = require('../js/dreh/beispiele.js');
const cases = [
  ...require('./befehle')('drehen').map(b => ({ name: 'Befehl ' + b.id, code: b.ex, stock: DVORGABE.stock })),
  { name: 'Vorlage', code: DVORGABE.code, stock: DVORGABE.stock },
  ...DBEISPIELE.map(b => ({ name: 'Beispiel ' + b.name, code: b.code, stock: b.stock }))
];
let err = 0;
for (const c of cases) {
  const t = T.turn(c.code, c.stock), fehler = [...t.bad.map(m => `${m.lvl} Zeile ${m.line === null ? '–' : m.line + 1}: ${m.text}`), ...t.flags];
  if (!t.r.moves.length) fehler.push('keine Bewegungen');
  for (const f of fehler) { err++; console.log(`✗ ${c.name}: ${f}`); }
}
console.log(`${cases.length} Drehprogramme geprüft, ${err} Fehler.`);
process.exit(err ? 1 : 0);
