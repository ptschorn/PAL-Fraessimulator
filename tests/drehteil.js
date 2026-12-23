/* Hilfe für die Tests: Drehprogramm rechnen und den Werkstoff als Halbschnitt liefern.
   const T = require('./drehteil'); const t = T.turn(code [, stock, tools]);
   t.ra(z) Außenradius, t.ri(z) Innenradius des Werkstücks bei z (ab Werkstücknullpunkt); t.flags Auffälligkeiten */
const path = require('path');
const js = f => path.join(__dirname, '..', 'js', f);
const DREH = global.DREH = global.DREH || require(js('dreh/kern.js'));
const DMAT = require(js('dreh/material.js'));
const STOCK = { D: 50, L: 100, di: 0, E: 30, planz: 1 };
function turn(code, stock = STOCK, tools = DREH.DEFAULT_TOOLS) {
  const r = DREH.run(code, { stock, tools }), flags = new Set(), formen = {}; let g = DMAT.create(stock), wz = r.wz;
  for (const m of r.moves) {
    const tl = tools[m.tool], sh = tl && (formen[m.tool] || (formen[m.tool] = DREH.toolShape(tl))), e = DMAT.bewegen(g, m, tl, sh, 0, 1), wo = ` in Zeile ${m.line + 1}`;
    g = e.g; if (m.um) wz = r.moves[Math.min(r.moves.length - 1, r.moves.indexOf(m) + 1)].wz;
    if (m.kind === 'G0' && e.weg > (m.fr ? 0.6 : 0.2)) flags.add('Eilgang im Werkstoff' + wo);
    if (e.weg > (m.fr ? 0.2 : 0.02) && !m.spin) flags.add('Schnitt bei stehender Spindel' + wo);
    if (e.futter) flags.add('Kollision mit dem Futter' + wo);
    if (e.pinole) flags.add('Kollision mit der Pinole' + wo);
  }
  const col = z => Math.floor((z + wz - g.z0) / g.h), an = (i, j) => i >= 0 && i < g.nz && g.cells[j * g.nz + i];
  return {
    r, g, flags: [...flags], bad: r.msgs.filter(m => m.lvl !== 'info'),
    ra: z => { const i = col(z); for (let j = g.nr - 1; j >= 0; j--) if (an(i, j)) return (j + 1) * g.h; return 0; },
    ri: z => { const i = col(z); for (let j = 0; j < g.nr; j++) if (an(i, j)) return j * g.h; return 0; },
    raum: (x, y, z) => DFR.fest(g, x, y, z + wz),          // Werkstoff an der Stelle (mit angetriebenen Werkzeugen)
    fest: (z, x) => !!an(col(z), Math.min(g.nr - 1, Math.floor(x / g.h)))
  };
}
/* Vergleich mit dem Sollprofil f(z) (Radius) zwischen z0 und z1; Sprungstellen (± rand) bleiben unberücksichtigt */
function compare(ist, f, z0, z1, { tol = 0.06, rand = 0.1, step = 0.05 } = {}) {
  let n = 0, bad = 0, worst = null;
  for (let z = z0; z <= z1; z += step) {
    const e = f(z);
    if (Math.abs(f(z - rand) - e) > 0.35 || Math.abs(f(z + rand) - e) > 0.35) continue;
    n++; const d = ist(z) - e;
    if (Math.abs(d) > tol) { bad++; if (!worst || Math.abs(d) > Math.abs(worst.d)) worst = { z: +z.toFixed(2), ist: +ist(z).toFixed(3), soll: +e.toFixed(3), d: +d.toFixed(3) }; }
  }
  return { n, bad, worst };
}
/* Sollprofil aus Punkten [z, Durchmesser] (z fallend) */
const profil = p => z => { for (let k = 1; k < p.length; k++) if (z <= p[k - 1][0] && z >= p[k][0]) { const [a, d] = p[k - 1], [b, e] = p[k]; return (Math.abs(a - b) < 1e-9 ? Math.max(d, e) : d + (e - d) * (a - z) / (a - b)) / 2; } return p[p.length - 1][1] / 2; };
module.exports = { DREH, DMAT, STOCK, turn, compare, profil };
