/* Prüft Befehlshilfe und Tastenfeld beider Bereiche: Jeder vom Interpreter unterstützte G-Befehl hat eine Taste,
   einen Hilfetext und eine Skizze, jede Adresse eine Erklärung.   Aufruf: node tests/test-hilfe.js */
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const ctx = vm.createContext({ console });
ctx.globalThis = ctx;
ctx.DBEF = require('./befehle')('drehen');
for (const f of ['nc-basis.js', 'pal-kern.js', 'dreh/kern.js', 'sim/skizze.js', 'befehlshilfe.js', 'dreh/hilfe.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, { filename: f });
let nf = 0, n = 0;
const pruef = (was, liste) => { n++; if (liste.length) { nf++; console.log(`✗ ${was}: ${liste.join(', ')}`); } };
const F = require('./fraesteil'), D = require('./drehteil');
for (const [name, hilfe, kern, run, bekannt] of [
  ['Fräsen', 'CMDHELP', 'PAL', c => F.run(c), require('./befehle')('fraesen')],
  ['Drehen', 'DHELP', 'DREH', c => D.DREH.run(c, { stock: D.STOCK }), ctx.DBEF]
]) {
  const H = vm.runInContext(hilfe, ctx), K = vm.runInContext(kern, ctx), g = H.KEYS.allG.map(x => 'G' + x), m = H.KEYS.allM.map(x => 'M' + x);
  const kann = [];
  for (let i = 0; i < 100; i++) if (!run(`%1\nG54\nG${i}`).msgs.some(x => /nicht unterstützt|keine gültige/.test(x.text))) kann.push('G' + i);
  pruef(`${name}: Befehl ohne Taste`, kann.filter(x => !g.includes(x)));
  pruef(`${name}: Taste ohne Befehl`, g.filter(x => !kann.includes(x)));
  pruef(`${name}: Taste ohne Hilfe`, [...g, ...m].filter(x => !H.H[x]));
  pruef(`${name}: Hilfe ohne Taste`, Object.keys(H.H).filter(x => /^[GM]\d/.test(x) && !g.includes(x.replace(/f$/, '')) && !m.includes(x)));
  pruef(`${name}: Hilfe ohne Skizze`, Object.keys(H.H).filter(x => !H.SK[H.H[x].sk]));
  pruef(`${name}: Adresse ohne Erklärung`, [...K.ADDR].filter(a => !H.ADDR[a] && !H.KEYS.notSim.includes(a)));
  pruef(`${name}: Verweis in die Befehlsübersicht führt ins Leere`, Object.keys(H.H).filter(x => H.ref(x) && !bekannt.some(b => b.id === H.ref(x))));
}
console.log(`${n} Prüfungen der Befehlshilfe, ${nf} Fehler.`);
process.exit(nf ? 1 : 0);
