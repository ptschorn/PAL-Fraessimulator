/* Prüft das Blockformat der Tutorialseiten:  node tests/test-bloecke.js
   – ältere Tutorial-Dateien (d, cmds, demo) werden vollständig in Blöcke umgewandelt
   – jede Blockart lässt sich anlegen und als HTML darstellen
   – grundkurs.json enthält nur gültige Blöcke */
const path = require('path');
const js = f => path.join(__dirname, '..', 'js', f);
const LESSONS = global.LESSONS = require(js('lernen/lektionen.js'));
global.LERN = { lessonHtml: l => `<LEKTION ${l.id}>`, linesHtml: c => `<CODE ${c.split('\n').length}>` };
const BLOCKS = require(js('lernen/bloecke.js'));
const ALT = require('./beispiele/altes-format.json');
const GK = require('../tutorials/grundkurs.json');
let fails = 0, n = 0;
const ok = (c, ...m) => { n++; if (!c) { fails++; console.log('FEHLER', ...m); } };

// 1. Umwandlung des alten Formats
for (const s of ALT.kapitel[0].steps) {
  const b = BLOCKS.fromLegacy(s), types = b.map(x => x.type);
  const textAll = b.map(x => (x.html || '') + (x.titel || '')).join('');
  // kein Text geht verloren: jede Überschrift der Erklärungen und der Anfang des Textes stehen in den Blöcken
  ok(!s.d || textAll.includes(s.d.split('<h4')[0].trim().slice(0, 60)), s.id, 'Text fehlt');
  ok((s.d || '').split('<h4 class="kdet-h">').length - 1 === types.filter(t => t === 'erklaerung').length, s.id, 'Erklärungen fehlen');
  ok(b.filter(x => x.type === 'erklaerung').every(x => x.id), s.id, 'Erklärung ohne Befehl');
  ok(JSON.stringify(b.filter(x => x.type === 'befehl').map(x => x.id)) === JSON.stringify(s.cmds || []), s.id, 'Befehle falsch', types);
  ok(!s.cmds || !s.cmds.length || types.includes('ueberschrift'), s.id, 'Abschnittsüberschrift fehlt');
  const p = b.filter(x => x.type === 'programm');
  ok(s.demo ? p.length === 1 && p[0].code === s.demo && p[0].auto && !p[0].zeigen : !p.length, s.id, 'Programmbeispiel falsch');
  ok(BLOCKS.of(s).length === b.length, s.id, 'of() ≠ fromLegacy()');
}
// 2. jede Blockart anlegen und darstellen
for (const t of Object.keys(BLOCKS.TYPES)) {
  const b = BLOCKS.make(t, 'g81');
  ok(b && b.type === t, t, 'make');
  if (t === 'merke' || t === 'formel') b.text = 'x';
  if (t === 'tabelle') b.rows = [['A', 'B']];
  if (t === 'programm') b.code = 'G0 X0';
  if (t === 'bild') { b.src = 'data:image/png;base64,iVBORw0KGgo='; b.unter = 'Fräser'; }
  const h = BLOCKS.html([b]);
  ok(typeof h === 'string' && h.length > 0, t, 'leeres HTML');
  if (t === 'bild') {
    ok(/<figure class="kbild kbild-voll"><img src="data:image\/png/.test(h) && /figcaption>Fräser</.test(h), t, 'Bild-HTML');
    ok(BLOCKS.html([{ type: 'bild', src: 'javascript:alert(1)' }]) === '' && BLOCKS.html([{ type: 'bild', src: 'x" onerror="a' }]) === '', t, 'unsichere Quelle nicht gefiltert');
  }
}
ok(BLOCKS.html([{ type: 'befehl', id: 'gibtesnicht' }]) === '', 'unbekannter Befehl erzeugt HTML');
ok(BLOCKS.autoProg({ type: 'info', blocks: [{ type: 'programm', code: 'G0 X1', auto: true }] }).code === 'G0 X1', 'autoProg');
// 3. Grundkurs: nur gültige Blöcke
for (const c of GK.kapitel) for (const s of c.steps) {
  ok(Array.isArray(s.blocks) && !('d' in s) && !('cmds' in s) && !('demo' in s), s.id, 'Grundkurs nicht im Blockformat');
  for (const b of s.blocks || []) ok(BLOCKS.TYPES[b.type], s.id, 'Blockart', b.type);
}
console.log(`${n} Prüfungen der Blöcke, ${fails} Fehler.`);
process.exit(fails ? 1 : 0);
