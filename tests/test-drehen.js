/* Prüft die Drehbefehle: alle Beispiele der Befehlsübersicht Drehen und die Beispielprojekte laufen
   ohne Fehler, ohne Eilgang im Werkstoff, ohne Schnitt bei stehender Spindel und ohne Futterkollision.
   Aufruf: node tests/test-drehen.js */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
global.DREH = require(path.join(root, 'js/dreh/kern.js'));
const DMAT = require(path.join(root, 'js/dreh/material.js'));
const DBEF = require(path.join(root, 'js/dreh/befehle.js'));

const cases = DBEF.map(b => ({ name: 'Befehl ' + b.id, code: b.ex, stock: { D: 50, L: 100, di: 0, E: 30, planz: 1 } }));
// Beispielprojekte aus js/dreh/app.js
const app = fs.readFileSync(path.join(root, 'js/dreh/app.js'), 'utf8');
for (const m of app.matchAll(/\{ name: '([^']+)', stock: (\{[^}]+\}), code: `([^`]+)` \}/g)) {
  cases.push({ name: 'Beispiel ' + m[1], code: m[3], stock: Function('return ' + m[2])() });
}

let err = 0, n = 0;
const fail = (c, t) => { err++; console.log('✗ ' + c.name + ': ' + t); };
for (const c of cases) {
  n++;
  const r = DREH.run(c.code, { stock: c.stock });
  for (const m of r.msgs) if (m.lvl === 'err' || m.lvl === 'warn') fail(c, `${m.lvl} Zeile ${m.line + 1}: ${m.text}`);
  if (!r.moves.length) fail(c, 'keine Bewegungen');
  const g = DMAT.create(c.stock), seen = new Set();
  for (const m of r.moves) {
    if (!m.tool) continue;
    const sh = DREH.toolShape(DREH.DEFAULT_TOOLS[m.tool]);
    const cut = (m.pitch ? DMAT.sweepThread(g, sh, m.a, m.b, m.pitch, 0) : DMAT.sweep(g, sh, m.a, m.b)) * g.h * g.h;
    const p = [];
    if (m.kind === 'G0' && cut > 0.2) p.push('Eilgang im Werkstoff');
    if (cut > 0.02 && !m.spin) p.push('Schnitt bei stehender Spindel');
    if (DMAT.chuckHit(g, sh, m.a, m.b)) p.push('Kollision mit dem Futter');
    for (const t of p) { const k = t + m.line; if (!seen.has(k)) { seen.add(k); fail(c, `${t} in Zeile ${m.line + 1}`); } }
  }
}
if (n < 30) { err++; console.log('✗ zu wenige Fälle gefunden: ' + n); }
console.log(`${n} Drehprogramme geprüft, ${err} Fehler.`);
process.exit(err ? 1 : 0);
