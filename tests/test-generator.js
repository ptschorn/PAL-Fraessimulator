/* Prüft die generierten Befehlsübungen:  node tests/test-generator.js [Anzahl je Stufe]
   – jede erzeugte Musterlösung läuft fehlerfrei und wird als richtig erkannt
   – eine falsche Antwort wird abgelehnt */
const path = require('path');
const js = f => path.join(__dirname, '..', 'js', f);
global.PAL = require(js('pal-kern.js'));
const { EXAMPLES } = require(js('beispiele.js'));
global.LCHECK = require(js('lernen/pruefung.js'));
const GEN = require(js('lernen/generator.js'));
const MO = { x: -110, y: -45, z: -12 };
const ti = p => ({ x: p.x + MO.x, y: p.y + MO.y, z: p.z + MO.z });
const setup = EXAMPLES.find(e => e.id === 'vorlage').setup;
const zero = {}; for (const k in setup.zero) zero[k] = ti(setup.zero[k]);
const cfg = { tools: setup.tools, zero, rapid: setup.machine.rapid, tcp: ti(setup.machine.tcp), maxRpm: setup.machine.maxRpm, mo: MO };
const run = c => PAL.run(c, cfg);
const W0 = zero.G54;
const toW = p => ({ x: p.x - W0.x, y: p.y - W0.y, z: p.z - W0.z });
const o = { tools: setup.tools, toW, L: 100, B: 80, H: 20 };
const fmtP = (m, p) => { const w = PAL.toWks(m.frame, p); return `X${w.x.toFixed(2)} Y${w.y.toFixed(2)} Z${w.z.toFixed(2)}`; };
const OK_WARN = [/Keine Nullpunktverschiebung aktiv/, /wird auf die Höchstdrehzahl .* begrenzt/];
const N = +process.argv[2] || 12;
let fails = 0, cnt = 0;
const fail = (...a) => { fails++; console.log('FEHLER', ...a); };
for (const c of GEN.CATS) for (const lv of [1, 2, 3]) for (let s = 1; s <= N; s++) {
  cnt++;
  let t; try { t = GEN.make(c.id, lv, s); } catch (e) { fail(c.id, lv, s, 'Erzeugung:', e.message); continue; }
  const r = run(LCHECK.assemble(t, t.sol));
  const bad = r.msgs.filter(m => m.lvl !== 'info' && !OK_WARN.some(re => re.test(m.text)));
  if (bad.length) fail(t.code, 'Lösung meldet:', JSON.stringify(bad.slice(0, 2)), '\n' + t.sol);
  const ok = GEN.check(t, t.sol, run, o, fmtP);
  if (!ok.ok) fail(t.code, 'Lösung abgelehnt:', ok.errs, '\n' + t.sol);
  // jede Stelle der Kontur muss vom Fräser (R5) erreichbar sein – keine Ecken, die stehen bleiben
  if (t.check === 'contour') {
    const P = GEN.polyOf(t.part, 1), C = [];
    for (const m of r.moves) for (let k = 1; k < m.pts.length; k++) { const a = toW(m.pts[k - 1]), b = toW(m.pts[k]); if (Math.min(a.z, b.z) > -t.depth + 0.05) continue; const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(L / 0.2)); for (let i = 0; i <= n; i++) C.push([a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n]); }
    let worst = 0; for (const [x, y] of P) { let d = 1e9; for (const c of C) d = Math.min(d, Math.hypot(c[0] - x, c[1] - y)); worst = Math.max(worst, d - 5); }
    if (worst > 0.15) fail(t.code, `Konturstelle nicht erreichbar (${worst.toFixed(2)} mm)`);
  }
  const wrong = t.check === 'cut' ? t.sol.split('\n').slice(0, -2).join('\n') : t.sol.split('\n').slice(0, -2).join('\n');
  if (GEN.check(t, wrong, run, o, fmtP).ok) fail(t.code, 'unvollständige Antwort angenommen');
}
console.log(`${cnt} Aufgaben geprüft, ${fails} Fehler.`);
process.exit(fails ? 1 : 0);
