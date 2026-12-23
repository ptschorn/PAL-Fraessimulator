/* Prüft alle Befehle ohne Browser:  node tests/test-lektionen.js
   – Aufbau von befehle/fraesen.json und befehle/drehen.json (Pflichtfelder, eindeutige Kennungen)
   – jedes Beispiel läuft ohne Fehler und Warnungen durch den PAL-Interpreter
   – jede Musterlösung wird von der Übungsprüfung als richtig erkannt
   – eine offensichtlich falsche Antwort wird abgelehnt */
const path = require('path');
const js = f => path.join(__dirname, '..', 'js', f);
global.PAL = require(js('pal-kern.js'));
const { EXAMPLES } = require(js('beispiele.js'));
const LESSONS = require('./befehle')('fraesen');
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
/* Aufbau beider Befehlsdateien (befehle/fraesen.json und befehle/drehen.json) */
for (const [bereich, L] of [['fraesen', LESSONS], ['drehen', require('./befehle')('drehen')]]) {
  const ids = new Set();
  for (const l of L) {
    for (const f of ['id', 'g', 'k', 't']) if (typeof l[f] !== 'string' || !l[f].trim()) fail(bereich, l.id || l.k, `Feld „${f}“ fehlt`);
    if (ids.has(l.id)) fail(bereich, 'Kennung doppelt:', l.id); ids.add(l.id);
    if (!Array.isArray(l.p) || l.p.some(p => !Array.isArray(p) || p.length !== 3)) fail(bereich, l.id, 'Adressen nicht im Format [Adresse, Bedeutung, Angabe]');
    if (!String(l.ex || '').trim()) fail(bereich, l.id, 'kein Beispiel');
  }
  /* Grafiken befehle/bilder/<bereich>/<kennung>.svg: jede Datei gehört zu einem Befehl und ist ein SVG */
  const fs = require('fs'), dir = path.join(__dirname, '..', 'befehle', 'bilder', bereich);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.svg')) : [];
  for (const f of files) {
    const id = f.slice(0, -4), t = fs.readFileSync(path.join(dir, f), 'utf8').trim();
    if (!ids.has(id)) fail(bereich, `Grafik ${f} gehört zu keinem Befehl (Kennung geändert?)`);
    if (!t.startsWith('<svg') || !t.endsWith('</svg>')) fail(bereich, `Grafik ${f} ist kein SVG`);
  }
  const ohne = L.filter(l => !files.includes(l.id + '.svg')).map(l => l.id);
  if (ohne.length) console.log(`Hinweis ${bereich}: ohne Grafik: ${ohne.join(', ')}`);
}
console.log(`${LESSONS.length} Lektionen geprüft, ${fails} Fehler.`);
process.exit(fails ? 1 : 0);
