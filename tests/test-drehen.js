/* Prüft die Drehbefehle: alle Beispiele der Befehlsübersicht Drehen und die Beispielprojekte laufen
   ohne Fehler, ohne Eilgang im Werkstoff, ohne Schnitt bei stehender Spindel und ohne Futterkollision.
   Aufruf: node tests/test-drehen.js */
'use strict';
const T = require('./drehteil');
const { DVORGABE, DBEISPIELE } = require('../js/dreh/beispiele.js');
const cases = [
  ...require('./befehle')('drehen').flatMap(b => (b.exs || [{ code: b.ex }]).map(e => ({ name: 'Befehl ' + b.id, code: e.code, stock: DVORGABE.stock }))),
  { name: 'Vorlage', code: DVORGABE.code, stock: DVORGABE.stock },
  ...DBEISPIELE.map(b => ({ name: 'Beispiel ' + b.name, code: b.code, stock: b.stock }))
];
let err = 0;
for (const c of cases) {
  const t = T.turn(c.code, c.stock), fehler = [...t.bad.map(m => `${m.lvl} Zeile ${m.line === null ? '–' : m.line + 1}: ${m.text}`), ...t.flags];
  if (!t.r.moves.length) fehler.push('keine Bewegungen');
  for (const f of fehler) { err++; console.log(`✗ ${c.name}: ${f}`); }
}
/* „Bauteil herausnehmen“: das exakt berechnete Bauteil hat dasselbe Volumen wie das Simulationsmodell */
(async () => {
  globalThis.self = globalThis; globalThis.PAL_FT = require('../js/fertigteil.js');
  const DFT = require('../js/dreh/fertigteil.js'), M = require('../js/lib/manifold.js'), wasm = await (globalThis.ManifoldModule || M)({ wasmBinary: Buffer.from(globalThis.MANIFOLD_WASM_B64, 'base64') });
  wasm.setup();
  for (const c of cases) {
    const t = T.turn(c.code, c.stock), g = t.g, H = g.fr ? 0.5 : g.h; let v = 0;
    if (g.fr) { for (let z = g.z0 + H / 2; z < g.z0 + g.L; z += H) for (let y = -g.R; y < g.R; y += H) for (let x = -g.R; x < g.R; x += H) if (DFR.fest(g, x + H / 2, y + H / 2, z)) v += H ** 3; }
    else for (let j = 0; j < g.nr; j++) for (let i = 0; i < g.nz; i++) if (g.cells[j * g.nz + i]) v += 2 * Math.PI * (j + 0.5) * g.h ** 3;
    const b = DFT.build(wasm, { moves: t.r.moves, tools: T.DREH.DEFAULT_TOOLS, stock: c.stock }), d = Math.abs(b.volume - v) / v;
    if (!(d < 0.006)) { err++; console.log(`✗ ${c.name}: Bauteil ${b.volume.toFixed(0)} mm³, Simulation ${v.toFixed(0)} mm³`); }
  }
  /* Gewinde als Schraubenlinie: Lage der tiefsten Stelle bei 0° und 90°, außen und innen, rechts (M3) und links (M4) */
  const G = (m, innen, extra = '') => `%1\nG54\nG97 S600 ${innen ? 'T9' : 'T4'} ${m}\nG0 ${innen ? 'X16' : 'X30'} Z5\nG31 ${innen ? 'XA20 ZA-20 XS20' : 'XA24 ZA-20 XS24'} ZS6 F2 D1.2 Q6 ${extra}\nG0 Z5\nG14 H0\nM30`;
  const tools = { 4: { typ: 'gewinde', r: 0 }, 9: { typ: 'gewinde_innen', r: 0 } };
  for (const [name, m, innen, soll, extra] of [['außen rechts', 'M3', 0, 0.5, ''], ['außen links', 'M4', 0, -0.5, ''], ['innen rechts', 'M3', 1, 0.5, ''], ['außen H14', 'M3', 0, 0.5, 'H14']]) {
    const stock = { D: innen ? 40 : 24, L: 60, di: innen ? 20 : 0, E: 25, planz: 0 }, r = T.DREH.run(G(m, innen, extra), { stock, tools }), b = DFT.build(wasm, { moves: r.moves, tools, stock }), d = DFT.dreiecke(b).pos;
    const tief = w => { let best = null; for (let z = -10; z < -7.99; z += 0.02) { const c = Math.cos(w), s = Math.sin(w), t = DFT.treffer(d, innen ? [z + r.wz, 0, 0] : [z + r.wz, 50 * c, 50 * s], innen ? [0, c, s] : [0, -c, -s]); if (t !== null && (!best || t > best.t)) best = { t, z }; } return best; };
    const a = tief(0.001), q = tief(Math.PI / 2), dz = ((q.z - a.z + 3) % 2) - 1, rad = innen ? a.t : 50 - a.t;
    if (Math.abs(dz - soll) > 0.05 || Math.abs(rad - (innen ? 11.2 : 10.8)) > 0.03) { err++; console.log(`✗ Gewinde ${name}: Versatz je Vierteldrehung ${dz.toFixed(2)} statt ${soll}, Kernradius ${rad.toFixed(2)}`); }
  }
  console.log(`${cases.length} Drehprogramme geprüft, ${err} Fehler.`);
  process.exit(err ? 1 : 0);
})();
