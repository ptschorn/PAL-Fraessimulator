/* Prüft alle Lektionen ohne Browser:  node tests/test-lektionen.js
   – jedes Beispiel läuft ohne Fehler und Warnungen durch den PAL-Interpreter
   – jede Musterlösung wird von der Übungsprüfung als richtig erkannt
   – eine offensichtlich falsche Antwort wird abgelehnt */
const path = require('path');
const js = f => path.join(__dirname, '..', 'js', f);
global.PAL = require(js('pal-kern.js'));
const { EXAMPLES } = require(js('beispiele.js'));
const LESSONS = require(js('lernen/lektionen.js'));
const LCHECK = require(js('lernen/pruefung.js'));

const MO = { x: -110, y: -45, z: -12 };
const ti = p => ({ x: p.x + MO.x, y: p.y + MO.y, z: p.z + MO.z });
const setup = EXAMPLES.find(e => e.id === 'vorlage').setup;
const zero = {}; for (const k in setup.zero) zero[k] = ti(setup.zero[k]);
const cfg = { tools: setup.tools, zero, rapid: setup.machine.rapid, tcp: ti(setup.machine.tcp), maxRpm: setup.machine.maxRpm, mo: MO };
const run = c => PAL.run(c, cfg);
const fmtP = (m, p) => { const w = PAL.toWks(m.frame, p); return `X${w.x.toFixed(2)} Y${w.y.toFixed(2)} Z${w.z.toFixed(2)}`; };
/* erwartete Meldungen, die keine Fehler sind */
const OK_WARN = [/Keine Nullpunktverschiebung aktiv/, /wird auf die Höchstdrehzahl .* begrenzt/];

let fails = 0;
const fail = (...a) => { fails++; console.log('FEHLER', ...a); };
for (const l of LESSONS) {
  for (const ex of l.exs ? l.exs.map(e => e.code) : [l.ex]) {
    const r = run(ex);
    const bad = r.msgs.filter(m => m.lvl !== 'info' && !OK_WARN.some(re => re.test(m.text)));
    if (bad.length || !r.moves.length) fail(l.id, 'Beispiel:', JSON.stringify(bad));
  }
  const ok = LCHECK.compare(l.task, l.task.sol, run, fmtP);
  if (!ok.ok) fail(l.id, 'Lösung abgelehnt:', ok.errs);
  if (LCHECK.compare(l.task, 'G4 U0.1', run, fmtP).ok) fail(l.id, 'falsche Antwort angenommen');
}
console.log(`${LESSONS.length} Lektionen geprüft, ${fails} Fehler.`);
process.exit(fails ? 1 : 0);
