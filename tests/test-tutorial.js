/* Prüft den Tutorial-Kurs:  node tests/test-tutorial.js
   – Programmbeispiele laufen ohne Fehler
   – Musterlösungen werden angenommen, eine falsche Antwort abgelehnt
   – gleichwertige andere Lösungen der Projekte werden angenommen (Werkstückvergleich)
   – alle verwiesenen Befehle (Befehls-/Erklärungsblöcke, ref) gibt es in der Befehlsübersicht
   – der eingebaute Kurs (tutorial-kurs.js) stimmt mit tutorials/grundkurs.json überein */
const path = require('path');
const js = f => path.join(__dirname, '..', 'js', f);
global.PAL = require(js('pal-kern.js'));
const { EXAMPLES } = require(js('beispiele.js'));
const KURS = require(js('lernen/tutorial-kurs.js'));
const LESSONS = global.LESSONS = require(js('lernen/lektionen.js'));
const BLOCKS = require(js('lernen/bloecke.js'));
const GRUNDKURS = require(path.join(__dirname, '..', 'tutorials', 'grundkurs.json'));
const LCHECK = require(js('lernen/pruefung.js'));
const MO = { x: -110, y: -45, z: -12 };
const ti = p => ({ x: p.x + MO.x, y: p.y + MO.y, z: p.z + MO.z });
const setup = EXAMPLES.find(e => e.id === 'vorlage').setup;
const zero = {}; for (const k in setup.zero) zero[k] = ti(setup.zero[k]);
const cfg = { tools: setup.tools, zero, rapid: setup.machine.rapid, tcp: ti(setup.machine.tcp), maxRpm: setup.machine.maxRpm, mo: MO };
const run = c => PAL.run(c, cfg);
const W0 = zero.G54;
const opt = { tools: setup.tools, toW: p => ({ x: p.x - W0.x, y: p.y - W0.y, z: p.z - W0.z }), L: setup.stock.L, B: setup.stock.B, H: setup.stock.H };
const fmtP = (m, p) => { const w = PAL.toWks(m.frame, p); return `X${w.x.toFixed(2)} Y${w.y.toFixed(2)} Z${w.z.toFixed(2)}`; };
const check = (t, a) => (t.mode === 'cut' ? LCHECK.compareCut(t, a, run, opt) : LCHECK.compare(t, a, run, fmtP));

/* gleichwertige Alternativen und typische Fehler je Projekt */
const ALT = {
  k2p: { ok: ['G0 X20 Y20 Z5\nG1 Z-2 F100\nG1 Y60 F300\nG1 X80\nG1 Y20\nG1 X20\nG0 Z100\nM30'], bad: ['G0 X20 Y20 Z2\nG1 Z-2 F150\nG1 X80 F300\nG1 Y60\nG1 X20\nG0 Z50\nM30', 'G0 X20 Y20 Z2\nG0 Z-2\nG1 X80 F300\nG1 Y60\nG1 X20\nG1 Y20\nG0 Z50\nM30'] },
  k3p: { ok: ['G0 X10 Y10 Z2\nG1 Z-2 F150\nG1 X26 F300\nY24\nX42\nY38\nX58\nY52\nX74\nY66\nG0 Z50\nM30'], bad: ['G0 X10 Y10 Z2\nG1 Z-2 F150\nG91 G1 X16 F300\nY14\nX16\nY14\nX16\nY14\nG90 G0 Z50\nM30'] },
  k4p: { ok: ['G0 X30 Y55 Z2\nG1 Z-2 F150\nG1 X70 F300\nG2 X70 Y25 R15\nG1 X30\nG2 X30 Y55 R15\nG0 Z50\nM30'], bad: ['G0 X30 Y25 Z2\nG1 Z-2 F150\nG1 X70 F300\nG2 X70 Y55 I0 J15\nG1 X30\nG2 X30 Y25 I0 J-15\nG0 Z50\nM30'] },
  k5p: { ok: ['G0 X-10 Y40 Z2\nG1 Z-4 F150\nG42 G1 X10 Y40 F300\nG1 Y10 RN8\nG1 X90 RN-6\nG1 Y70 RN8\nG1 X10 RN8\nG1 Y40\nG40 G1 X-10 Y40\nG0 Z50\nM30',
               'G0 X50 Y-10 Z5\nG41 G45 DL10 X50 Y10 Z-4 WV2 F300\nG1 X10 RN8\nG1 Y70 RN8\nG1 X90 RN8\nG1 Y10 RN-6\nG1 X50\nG40 G45 DL10 WV5\nG0 Z50\nM30'],
         bad: ['G0 X-10 Y40 Z2\nG1 Z-4 F150\nG41 G1 X10 Y40 F300\nG1 Y70 RN8\nG1 X90 RN8\nG1 Y10 RN8\nG1 X10 RN8\nG1 Y40\nG40 G1 X-10 Y40\nG0 Z50\nM30',
               'G0 X-5 Y40 Z2\nG1 Z-4 F150\nG1 X5 Y40 F300\nG1 Y75\nG1 X95\nG1 Y5\nG1 X5\nG1 Y40\nG0 Z50\nM30'] },
  k6p: { ok: ['G73 ZI-6 R12 D2 V2 H1\nG79 X75 Y40 Z0\nG72 ZI-5 LP40 BP30 RN5 D5 V2 H1\nG79 X30 Y40 Z0\nG0 Z50\nM30'], bad: ['G72 ZI-5 LP40 BP30 RN5 D2.5 V2 H1\nG79 X30 Y40 Z0\nG73 ZI-5 R12 D3 V2 H1\nG79 X75 Y40 Z0\nG0 Z50\nM30'] },
  k7p: { ok: ['%5\nG17 G54 G90 G94\nT2 M6\nS2000 F150 M3\nG81 ZI-22 V2 W10\nG77 IA50 JA40 R28 AN30 AP330 O6 Z0\nT1 M6\nS3000 F300 M3\nG73 ZI-5 R15 D5 V2 W10 H1\nG79 X50 Y40 Z0\nG0 Z50\nM30'],
         bad: ['%5\nG17 G54 G90 G94\nT1 M6\nS3000 F300 M3\nG73 ZI-5 R15 D2.5 V2 W10 H1\nG79 X50 Y40 Z0\nT2 M6\nS2000 F150 M3\nG81 ZI-22 V2 W10\nG77 IA50 JA40 R28 AN0 AI60 O6 Z0\nG0 Z50\nM30'] }
};
let fails = 0, n = 0;
const fail = (...a) => { fails++; console.log('FEHLER', ...a); };
for (const ch of KURS) for (const s of ch.steps) {
  n++;
  if (!Array.isArray(s.blocks) || (s.type === 'info' && !s.blocks.length)) fail(s.id, 'keine Blöcke');
  for (const id of s.ref || []) if (!LESSONS.some(l => l.id === id)) fail(s.id, 'unbekannte Lektion', id);
  for (const b of s.blocks || []) {
    if (!BLOCKS.TYPES[b.type]) fail(s.id, 'unbekannte Blockart', b.type);
    if ((b.type === 'befehl' || (b.type === 'erklaerung' && b.id)) && !LESSONS.some(l => l.id === b.id)) fail(s.id, 'unbekannte Lektion im Block', b.id);
    if (b.type === 'programm') { const r = run(b.code); const bad = r.msgs.filter(m => m.lvl === 'err' || m.lvl === 'warn'); if (bad.length || !r.moves.length) fail(s.id, 'Programmbeispiel', JSON.stringify(bad)); }
  }
  if (!s.task) continue;
  const ok = check(s.task, s.task.sol); if (!ok.ok) fail(s.id, 'Lösung abgelehnt', ok.errs);
  if (check(s.task, 'G4 U0.1').ok) fail(s.id, 'falsche Antwort angenommen');
  for (const a of (ALT[s.id] || {}).ok || []) { const r = check(s.task, a); if (!r.ok) fail(s.id, 'Alternative abgelehnt', r.errs); }
  for (const a of (ALT[s.id] || {}).bad || []) { const r = check(s.task, a); if (r.ok) fail(s.id, 'Fehler nicht erkannt:', a.split('\n').slice(0, 3).join(' | ')); else if (process.argv[2]) console.log('  ', s.id, 'erkannt:', r.errs.join(' / ')); }
}
if (JSON.stringify(KURS) !== JSON.stringify(GRUNDKURS.kapitel)) fail('tutorial-kurs.js', 'weicht von tutorials/grundkurs.json ab – python tools/grundkurs.py ausführen');
console.log(`${n} Schritte in ${KURS.length} Kapiteln geprüft, ${fails} Fehler.`);
process.exit(fails ? 1 : 0);
