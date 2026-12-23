/* Prüft die Befehle für angetriebene Werkzeuge und das Umspannen: Beispielprogramme nach dem Tabellenbuch (G17, G19, G30,
   Gewindebolzen) und einzelne Adressen. Verglichen wird der Werkstoff an ausgewählten Stellen.
   Aufruf: node tests/test-drehfraesen.js */
'use strict';
const T = require('./drehteil');
let n = 0, nf = 0;
const ok = (b, name, ...info) => { n++; if (!b) { nf++; console.log('✗ ' + name, ...info); } };
const W = T.DREH.DEFAULT_TOOLS, um = (r, a) => [r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)];
function lauf(name, code, stock = T.STOCK, tools = W) {
  const t = T.turn(code, stock, tools);
  ok(!t.r.aborted && !t.bad.length && !t.flags.length, name, t.bad.map(m => `Zeile ${m.line + 1}: ${m.text}`).join(' | '), t.flags.join(', '));
  return t;
}
/* Fehler bzw. Warnung mit diesem Text erwartet */
const meldet = (name, code, text) => { const m = T.DREH.run(code, { stock: T.STOCK, tools: W }).msgs.filter(x => x.lvl !== 'info'); ok(m.some(x => text.test(x.text)), name, m.map(x => x.text).join(' | ') || 'keine Meldung'); };

/* G17: Vierkant 50 auf Ø80 */
{
  const t = lauf('G17 Vierkant', '%1\nG54\nG14 H0\nG15 G17 IP3\nG97 G94 T9 S1500 F300 M3\nG0 X-40 Y50 Z2\nG1 Z-15\nG41 G46 X0 Y25 RR5\nG1 X25\nY-25\nX-25\nY25\nX5\nG40 G46 RR5\nG0 Z5\nG14 H0\nG15 G18 TURN\nM30', { D: 80, L: 120, di: 0, E: 40, planz: 0 });
  for (const [x, y, z, soll] of [[0, 0, -5, 1], [24.7, 0, -5, 1], [25.3, 0, -5, 0], [0, 24.7, -5, 1], [0, -25.3, -5, 0], [24, 24, -5, 1], [30, 0, -14.7, 0], [30, 0, -15.3, 1]]) ok(t.raum(x, y, z) === !!soll, `G17 Vierkant bei X${x} Y${y} Z${z}`);
}
/* G19 IP1: sechs Bohrungen Ø8 über den Umfang Ø64, 16 tief */
{
  const t = lauf('G19 Mantelfläche', '%2\nG54\nG14 H0\nG15 G19 IP1 DM64\nG59 XA32\nG97 G94 T11 S1500 F150 M13\nG0 X8 Z-15\nG81 XA-16 V2\nG76 X0 Y0 Z-15 AS0 D33,51 O6\nG14 H1 M9\nG15 G18 TURN\nM30', { D: 64, L: 100, di: 0, E: 30, planz: 0 });
  for (let i = 0; i < 6; i++) {
    ok(!t.raum(...um(20, 60 * i), -15) && !t.raum(...um(31, 60 * i), -18.6) && t.raum(...um(31, 60 * i), -19.4), `Bohrung ${i + 1}`);
    ok(t.raum(...um(15, 60 * i), -15) && t.raum(...um(25, 60 * i + 30), -15), `Werkstoff um Bohrung ${i + 1}`);
  }
}
/* G19 IP0 mit CM: Fläche bei 90° */
{
  const t = lauf('G19 Sehnenfläche', '%3\nG54\nG14 H0\nG15 G19 IP0 CM90\nG97 G94 T9 S1500 F300 M3\nG0 X20 Y-32 Z-4\nG1 Y32\nG0 X40\nG14 H0\nG15 G18 TURN\nM30');
  ok(t.raum(0, 19.7, -5) && !t.raum(0, 20.3, -5) && t.raum(20.3, 0, -5) && t.raum(0, -24, -5), 'Fläche liegt bei 90°');
}
/* G72 Tasche auf der Stirnfläche, G74 Nut auf dem Mantel */
{
  const t = lauf('G72 Tasche', '%4\nG54\nG14 H0\nG15 G17\nG97 G94 T10 S2500 F250 M13\nG0 X0 Y0 Z5\nG72 ZA-6 LP28 BP18 RN4 D3 V2\nG79 X0 Y0 Z1\nG0 Z5\nG14 H0\nG15 G18 TURN\nM30');
  ok(!t.raum(13.7, 0, -5.7) && t.raum(14.3, 0, -3) && !t.raum(0, 8.7, -3) && t.raum(0, 9.3, -3) && t.raum(0, 0, -6.3), 'Maße der Tasche');
  const u = lauf('G74 Passfedernut', '%5\nG54\nG14 H0\nG15 G19 IP1 DM50\nG59 XA25\nG97 G94 T10 S2500 F200 M13\nG0 X5 Y0 Z-25\nG74 XA-4 LP30 BP8 EP0 D2 V2\nG79 X0 Y0 Z-25 AR90\nG0 X5\nG14 H1\nG15 G18 TURN\nM30');
  ok(!u.raum(21.3, 0, -25) && u.raum(20.7, 0, -25) && !u.raum(23, 3.6, -25) && u.raum(23, 4.6, -25) && !u.raum(23, 0, -39.6) && u.raum(23, 0, -40.4), 'Maße der Passfedernut');
}
/* G30: wenden, zweite Seite drehen; Fräsung der ersten Seite wandert mit */
{
  const t = lauf('G30 Umspannen', '%6\nG54\nG92 S3000\nG96 G95 T1 S200 F0.3 M4\nG0 X82 Z0\nG1 X-1.6\nG0 Z2\nG0 X82\nG81 D3 H24\nG0 X50\nG1 Z-32\nX82\nG80\nG14 H0\nG15 G19 IP0\nG97 G94 T9 S1500 F300 M3\nG0 X20 Y-32 Z-10\nG1 Y32\nG14 H1\nG30 Q3 DE30 H0 DM163 U1 E50 M63\nG15 G18 DRA GSU TURN\nG59 ZA70\nG96 G95 T1 S200 F0.3 E0.1 M3\nG0 X82 Z0.1\nG1 X-1.6\nG0 Z2\nG0 X82\nG81 D3 H24\nG0 X60\nG1 Z-20\nX82\nG80\nG14 H0\nM30', { D: 80, L: 72, di: 0, E: 36, planz: 0 });
  ok(Math.abs(t.ra(5) - 25) < 0.1 && Math.abs(t.ra(40) - 40) < 0.1 && Math.abs(t.ra(60) - 30) < 0.1 && t.ra(70.3) === 0, 'Durchmesser nach dem Umspannen', t.ra(5), t.ra(40), t.ra(60));
  ok(Math.abs(t.g.chuck.Rs - 25) < 0.1, 'Futter spannt auf Ø50', t.g.chuck.Rs);
  ok(!t.raum(-21, 0, 10) && t.raum(21, 0, 10), 'Fräsung ist mitgewendet');
}
/* Gewindebolzen (CNC-Programm nach PAL) */
{
  const tools = { 1: { typ: 'cnmg', r: 0.8 }, 2: { typ: 'dnmg', r: 0.8 }, 3: { typ: 'vbmt', r: 0.4 }, 4: { typ: 'gewinde', r: 0 }, 5: { typ: 'stech', b: 3, r: 0.2, H: 22 } };
  const t = lauf('Gewindebolzen', '%10\nN1 G54\nN2 G92 S4000\nN3 G14 H0\nN4 G96 T1 S250 F0.2 M4\nN5 G0 X44 Z0.1 M8\nN6 G1 X-1.6\nN7 Z2\nN8 G14 H0 M9\nN9 G96 T2 S200 F0.4 M4\nN10 G0 X42 Z2 M8\nN11 G81 D3 AX0.5 AZ0.1\nN12 G0 X18\nN13 G1 Z0\nN14 X24 RN-2\nN15 G85 XA24 ZA-22 I1.5 K5 H1\nN16 G1 X30.009 RN-2\nN17 G85 XA30.009 ZA-50 H2\nN18 G1 X41 RN3\nN19 Z-62\nN20 X44\nN21 G80\nN22 G14 H0 M9\nN23 G96 T3 S300 F0.1 M4\nN24 G0 X0 Z2 M8\nN25 G42 G1 Z0\nN26 G23 N14 N20\nN27 G40\nN28 G14 H0 M9\nN29 G97 T4 S1989 M3\nN30 G31 XA24 ZA-21.55 F2 D1.23 XS24 ZS6 Q10 O2 H14 M8\nN31 G14 H0 M9\nN32 G96 T5 S155 F0.05 M4\nN33 G0 X44 Z-60 M8\nN34 G86 XA42 ZA-60 ET19,5 LE1 EB3.1 EP1 D3 V2\nN35 G14 H1 M9\nN36 M30', { D: 42, L: 110, di: 0, E: 35, planz: 1 }, tools);
  for (const [z, d] of [[-20, 21], [-30, 30], [-45, 30], [-56, 41]]) ok(Math.abs(2 * t.ra(z) - d) < 0.12, `Gewindebolzen Ø bei Z${z}`, 2 * t.ra(z));
}
/* Werkzeugkorrektur, Gewindezustellung, Unterprogramm mit Satzbereich, polare Verschiebung, Pinole */
{
  const K = '%1\nG54\nG92 S3000\nG96 S180 F0.1 T1 TC1 M4\nG0 X52 Z0\nG1 X-1.6\nG0 Z2\n', D = 'G0 X44 Z2\nG1 Z-20\nG1 X52\nG14 H0\nM30';
  ok(Math.abs(lauf('TX', K + 'TX0.5\n' + D).ra(-10) - 22.5) < 0.06, 'TX0.5 vergrößert den Radius um 0,5');
  ok(Math.abs(lauf('TR', K + 'G0 X54\nTR0.5\nG42 G0 X44 Z2\nG1 Z-20\nG1 X52\nG40 G1 X56\nG14 H0\nM30').ra(-10) - 22.5) < 0.06, 'TR0.5: Aufmaß 0,5');
  { const t = lauf('TZ', K + 'G0 X52\nTZ1\n' + D); ok(Math.abs(t.ra(-18) - 22) < 0.06 && Math.abs(t.ra(-19.5) - 25) < 0.06, 'TZ1: Absatz 1 mm kürzer', t.ra(-18), t.ra(-19.5)); }
  const G = h => T.DREH.run(`%1\nG54\nG97 S600 T4 M3\nG0 X30 Z5\nG31 XA24 ZA-20 XS24 ZS5 F2 D1.2 Q6 H${h}\nG14 H0\nM30`, { stock: T.STOCK, tools: W }).moves.filter(m => m.kind === 'G33').map(m => +(m.a.z - 69 - 5).toFixed(3));
  ok(G(11).every(z => z === 0) && G(12)[0] > 0.3 && G(13)[0] < -0.3 && G(12)[5] === 0 && G(13)[5] === 0, 'G31 H11–H13');
  const z = T.DREH.run('%1\nG54\nG96 S100 F0.1 T1 M4\nG0 X60 Z0\nG22 L5 N20 N20 H2\nG14 H0\nM30\n%L5\nN10 G1 X50\nN20 G91 G1 Z-3\nN25 G90\nN30 M17', { stock: T.STOCK, tools: W });
  ok(!z.aborted && z.moves.filter(m => m.kind === 'G1').length === 2, 'G22 mit N…N…', z.msgs.map(m => m.text).join(' | '));
  const p = T.DREH.run('%1\nG54\nG58 RP10 AP180\nG96 S100 F0.1 T1 M4\nG0 X60 Z0\nM30', { stock: T.STOCK, tools: W }).moves.pop();
  ok(Math.abs(p.b.z - 59) < 1e-6 && Math.abs(p.b.r - 30) < 1e-6, 'G58 polar', p.b);
  meldet('Fräszyklus ohne Ebene', '%1\nG54\nG72 ZA-5 LP10 BP10 D2 V2\nM30', /vorher die Ebene/);
  meldet('Drehmeißel in G17', '%1\nG54\nG15 G17\nT1 S100 M3\nG15 G18\nM30', /kein angetriebenes Werkzeug/);
  meldet('Y in G18', '%1\nG54\nG0 X10 Y5\nM30', /nur in den Fräsebenen/);
  meldet('G30 ohne DE', '%1\nG54\nG30 Q3\nM30', /DE/);
  const pin = T.turn('%1\nG54\nG92 S3000\nM11\nG96 S180 F0.1 T1 M4\nG0 X52 Z0\nG1 X-1.6\nG14 H0\nM30');
  ok(pin.flags.some(f => /Pinole/.test(f)), 'Kollision mit der Pinole erkannt');
}
console.log(`${n} Prüfungen zu angetriebenen Werkzeugen und Umspannen, ${nf} Fehler.`);
process.exit(nf ? 1 : 0);
