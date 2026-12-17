/* Prüft den Aufgaben-Baukasten:  node tests/test-baukasten.js   (alle Kombinationen: --viel; neue Festwerte: --festwerte)
   – viele Auswahl-Kombinationen und Zufallszahlen: Musterlösung läuft fehlerfrei und wird angenommen
   – eine falsche Lösung (ohne letzte Bearbeitung) wird abgelehnt
   – Nummer → Auswahl → Nummer ist eindeutig, Tippfehler werden erkannt
   – feste Nummern ergeben weiterhin genau dieselbe Aufgabe (tests/beispiele/baukasten-b2.json) */
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const js = f => path.join(__dirname, '..', 'js', f);
global.PAL = require(js('pal-kern.js'));
const { EXAMPLES } = require(js('beispiele.js'));
const LCHECK = require(js('lernen/pruefung.js'));
global.GEN = require(js('lernen/generator.js'));
const B = require(js('lernen/baukasten.js'));
const MO = { x: -110, y: -45, z: -12 };
const ti = p => ({ x: p.x + MO.x, y: p.y + MO.y, z: p.z + MO.z });
const setup = EXAMPLES.find(e => e.id === 'vorlage').setup;
const zero = {}; for (const k in setup.zero) zero[k] = ti(setup.zero[k]);
const cfg = { tools: setup.tools, zero, rapid: setup.machine.rapid, tcp: ti(setup.machine.tcp), maxRpm: setup.machine.maxRpm, mo: MO };
const run = c => PAL.run(c, cfg);
const W0 = zero.G54;
const opt = { tools: setup.tools, toW: p => ({ x: p.x - W0.x, y: p.y - W0.y, z: p.z - W0.z }), L: setup.stock.L, B: setup.stock.B, H: setup.stock.H };

let fails = 0, n = 0, made = 0, skipped = 0;
const fail = (...a) => { fails++; console.log('FEHLER', ...a); };
// Kombinationen
const combos = [];
for (const kontur of ['', 'nut', 'zapfen']) for (const boegen of [false, true]) for (const aussp of [false, true]) {
  if (!kontur && (boegen || aussp)) continue;
  const CS = [['G79'], ['G76'], ['G77'], ['G78'], ['G79', 'G76'], ['G77', 'G78'], ['G79', 'G77']];
  for (const tas of [[], ['g72'], ['g73'], ['g72', 'g73']]) for (const bohren of ['', 'G81', 'G83']) for (let k = 0; k < CS.length; k++) {
    if (!tas.length && !bohren && k) continue;
    const i = combos.length;
    const o = { kontur, boegen, aussp, g72: tas.includes('g72'), c72: CS[k], g73: tas.includes('g73'), c73: CS[(k + 2) % CS.length], bohren, cb: CS[(k + 5) % CS.length], zentr: bohren === 'G83', stufe: 1 + (i % 3), kopf: i % 2 === 0, bem: i % 3 ? 'masse' : 'tabelle' };
    if (B.valid(o).length) continue;
    combos.push(o);
  }
}
const VIEL = process.argv.includes('--viel');
const seeds = VIEL ? [11, 222, 3333, 4444, 5555] : [1234];
for (const o of combos.filter((c, i) => VIEL || i % 4 === 0)) for (const seed of seeds) {
  n++;
  let t;
  try { t = B.roll(o, seed); } catch (e) { skipped++; if (!/passt nicht/.test(e.message)) fail(JSON.stringify(o), e.message); continue; }
  made++;
  const p = B.parse(t.code);
  const want = { ...o, c72: o.g72 ? B.CALLS.filter(c => o.c72.includes(c)) : [], c73: o.g73 ? B.CALLS.filter(c => o.c73.includes(c)) : [], cb: o.bohren ? B.CALLS.filter(c => o.cb.includes(c)) : [] };
  if (!p || Object.keys(want).some(k => JSON.stringify(p.o[k]) !== JSON.stringify(want[k]))) fail(t.code, 'Nummer passt nicht zur Auswahl', JSON.stringify(p && p.o));
  const t2 = B.make(t.code); if (t2.sol !== t.sol) fail(t.code, 'nicht eindeutig');
  const step = B.toStep(t), task = step.task;
  const r = LCHECK.compareCut(task, task.sol, run, opt);
  if (!r.ok) { fail(t.code, 'Musterlösung abgelehnt', r.errs.join(' / ')); continue; }
  // Zapfen: außen herum darf kein Material stehen bleiben (Rand des Rohteils komplett abgetragen)
  if (o.kontur === 'zapfen') {
    const dm = LCHECK.depthMap(run(LCHECK.assemble(task, task.sol)), { ...opt, cell: 0.5 });
    let left = 0;
    for (let j = 0; j < dm.ny; j++) for (let i = 0; i < dm.nx; i++) { const x = (i + 0.5) * dm.cell, y = (j + 0.5) * dm.cell; if ((x < 6 || y < 6 || x > 94 || y > 74) && dm.z[j * dm.nx + i] > -2.9) left++; }
    if (left) fail(t.code, `Zapfen: außen bleibt Material stehen (${left} Zellen)`);
  }
  const lines = task.sol.split('\n'), cut = lines.slice(0, Math.max(1, lines.length - 6)).join('\n') + '\nM30';
  if (LCHECK.compareCut(task, cut, run, opt).ok) fail(t.code, 'unvollständige Lösung angenommen');
  for (const [re] of task.need) { try { new RegExp(re); } catch (e) { fail(t.code, 'ungültiges Muster', re); } }
}
// Tippfehler
const t0 = B.roll(B.DEF, 4321), bad = t0.code.replace(/-(\d)/, (m, d) => '-' + ((+d + 1) % 10));
if (B.parse(bad)) fail('Tippfehler nicht erkannt', t0.code, bad);
if (!B.parse('B1-1JJPA-2041') || !B.parse('B1-1JJPA-2041').alt) fail('alte B1-Nummer nicht erkannt');
try { B.make('B1-1JJPA-2041'); fail('B1-Nummer erzeugt eine Aufgabe'); } catch (e) { if (!/B1/.test(e.message)) fail('B1-Meldung unklar', e.message); }
// Festwerte
const FW = path.join(__dirname, 'beispiele', 'baukasten-b2.json');
const hash = t => crypto.createHash('sha1').update(t.sol + '|' + JSON.stringify(t.notes) + '|' + JSON.stringify(t.table)).digest('hex').slice(0, 16);
if (process.argv.includes('--festwerte')) {
  const out = {}; combos.filter((o, i) => i % 7 === 0).forEach((o, i) => { try { const t = B.roll(o, 1000 + i * 37); out[t.code] = hash(t); } catch (e) { /* passt nicht */ } });
  fs.writeFileSync(FW, JSON.stringify(out, null, 1) + '\n'); console.log(`${Object.keys(out).length} Festwerte geschrieben.`);
} else {
  const fw = JSON.parse(fs.readFileSync(FW, 'utf8'));
  for (const [code, h] of Object.entries(fw)) { let t; try { t = B.make(code); } catch (e) { fail(code, 'Festwert nicht mehr erzeugbar'); continue; } if (hash(t) !== h) fail(code, 'Festwert verändert – bestehende Nummern ergäben eine andere Aufgabe'); }
  n += Object.keys(fw).length;
}
console.log(`${n} Baukasten-Aufgaben geprüft (${made} erzeugt, ${skipped} passen nicht aufs Rohteil), ${fails} Fehler.`);
process.exit(fails ? 1 : 0);
