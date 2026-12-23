/* Prüft die Bausteine des Grafik-Editors: Jeder lässt sich zeichnen, verschieben und in der Größe ändern,
   jeder Griff wirkt, nichts wird ungültig.   Aufruf: node tests/test-grafik.js */
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const clone = o => JSON.parse(JSON.stringify(o)), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const ctx = vm.createContext({ console, window: { EDAPI: { esc, clone } }, document: {} });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'grafik-editor.js'), 'utf8') + '\nglobalThis.GKED = GKED;', ctx, { filename: 'grafik-editor.js' });
const { T, PAL, faktoren } = ctx.GKED;
let n = 0, nf = 0;
const pruef = (ok, was) => { n++; if (!ok) { nf++; console.log('✗ ' + was); } };
const gleich = (a, b, tol = 0.15) => Math.abs(a - b) <= tol, anders = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
const heil = it => !/NaN|undefined|Infinity/.test(T[it.t].render(it)) && !/:null/.test(JSON.stringify(it));
const SEITEN = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]];

const EL = [
  ['Rechteck (SVG)', { t: 'el', tag: 'rect', a: { x: '10', y: '20', width: '60', height: '40' }, inner: '' }],
  ['Kreis (SVG)', { t: 'el', tag: 'circle', a: { cx: '50', cy: '50', r: '20' }, inner: '' }],
  ['Fläche (SVG)', { t: 'el', tag: 'path', a: { d: 'M10 10H90V60a10 10 0 01-10 10L10 70Z' }, inner: '' }],
  ['Kurve (SVG)', { t: 'el', tag: 'path', a: { d: 'M0 0C10 20 30 20 40 0S70-20 80 0Q90 20 100 0T120 0' }, inner: '' }],
  ['Text (SVG)', { t: 'el', tag: 'text', a: { x: '10', y: '40', 'font-size': '14' }, inner: 'A<tspan x="30" dy="4">B</tspan>' }]
].map(([name, it]) => [name, () => clone(it)]);

for (const [name, neu] of [...PAL.flatMap(([, liste]) => liste), ...EL]) {
  const it = clone(neu(200, 200)), t = T[it.t], art = t.groesse(it), griffe = t.handles(it);
  pruef(heil(it), `${name}: wird nicht gezeichnet`);
  pruef(art || griffe.length >= 2, `${name}: Größe lässt sich nicht ziehen`);

  // verschieben und zurück
  const v = clone(it); t.move(v, 15, -10); pruef(anders(v, it) && heil(v), `${name}: Verschieben`);
  t.move(v, -15, 10); pruef(T[v.t].render(v) === t.render(it) || it.tag === 'path', `${name}: Verschieben und zurück`);

  // runde Griffe: an die eigene Stelle gezogen ändern sie nichts Sichtbares, sonst schon
  griffe.forEach((g, i) => {
    const a = clone(it); t.handles(a)[i].set(a, g.x + 12, g.y + 9); pruef(anders(a, it) && heil(a), `${name}: Griff ${i + 1} ohne Wirkung`);
    const b = clone(it); t.handles(b)[i].set(b, g.x, g.y); const h = t.handles(b)[i]; pruef(gleich(h.x, g.x) && gleich(h.y, g.y), `${name}: Griff ${i + 1} springt`);
  });

  // Größenrahmen: Kante folgt dem Zeiger, Gegenseite (oder Mitte) bleibt stehen
  if (!art) continue;
  const fest = (t.fest && t.fest(it)) || '', b0 = t.box ? t.box(it) : { x: 10, y: 20, width: 60, height: 40 };
  for (const H of SEITEN) {
    if (art === 'prop' && (fest === 'xy') !== (!H[0] || !H[1])) continue;
    for (const d of [30, -5]) {
      const gx = b0.x + b0.width / 2 * (1 + H[0]), gy = b0.y + b0.height / 2 * (1 + H[1]), k = faktoren({ art, fest, box: b0 }, H, gx + H[0] * d, gy + H[1] * d, false), a = clone(it);
      t.scale(a, k); pruef(anders(a, it) && heil(a), `${name}: Rahmen ${H} ohne Wirkung`);
      if (!t.box) continue;
      const b = t.box(a), breite = (h, w, m) => (h ? w + d * (m ? 2 : 1) : w);
      if (art === 'frei') pruef(gleich(b.width, breite(H[0], b0.width, fest.includes('x')), 0.3) && gleich(b.height, breite(H[1], b0.height, false), 0.3), `${name}: Rahmen ${H} ${d}: ${b.width} × ${b.height}`);
      if (H[0] > 0 && !fest) pruef(gleich(b.x, b0.x), `${name}: linke Kante wandert`);
      if (H[1] > 0 && !fest) pruef(gleich(b.y, b0.y), `${name}: obere Kante wandert`);
      if (fest) pruef(gleich(b.x + b.width / 2, b0.x + b0.width / 2), `${name}: Mitte wandert`);
    }
    // weit über die Gegenseite gezogen: nie negativ
    const a = clone(it); t.scale(a, faktoren({ art, fest, box: b0 }, H, b0.x - H[0] * 900, b0.y - H[1] * 900, false)); pruef(heil(a) && !/(?: r|width|height)="-/.test(t.render(a)), `${name}: umgeklappt`);
  }
}
console.log(`${n} Prüfungen der Grafik-Bausteine, ${nf} Fehler.`);
process.exit(nf ? 1 : 0);
