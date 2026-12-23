/* Fräst einzelne Befehle und Zyklen und vergleicht das Werkstück Zelle für Zelle mit der berechneten Sollform:
   Geraden, Bögen, Polarkoordinaten, Radiuskorrektur mit An-/Abfahren, Taschen, Nuten, Bohrbilder, Nullpunkte, Unterprogramme.
   Aufruf: node tests/test-fraesteile.js */
'use strict';
const T = require('./fraesteil');
const K = '%1\nG17 G54 G90 G94\nT1 M6\nS3000 F300 M3\n';
const E = '\nG0 Z50\nM30';
let nf = 0,
  anz = 0;
const melde = (ok, name, ...info) => {
  anz++;
  if (!ok) {
    nf++;
    console.log('✗ ' + name, ...info);
  }
};
// Programm fräsen und mit der Sollhöhe f(x, y) vergleichen (0 = Oberfläche, NaN = nicht prüfen)
const faelle = []; // zusätzlich als exaktes Fertigteil („Bauteil berechnen“) prüfen
function chk(name, code, f, o = {}) {
  const t = T.mill(code, o),
    c = T.compare(t, f, o);
  melde(!c.bad && !t.bad.length && !t.flags.length, name, c.worst || '', t.bad.map((m) => `Zeile ${m.line + 1}: ${m.text}`).join(' | '), t.flags.join(', '));
  faelle.push({ name, t, f, o });
}
const seg = (x, y, a, b, c, d) => {
  const ex = c - a,
    ey = d - b,
    l = ex * ex + ey * ey;
  let t = l ? ((x - a) * ex + (y - b) * ey) / l : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - a - t * ex, y - b - t * ey);
};
const rrect = (x, y, cx, cy, L, B, r) => {
  const dx = Math.abs(x - cx) - (L / 2 - r),
    dy = Math.abs(y - cy) - (B / 2 - r);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
};
const rot = (x, y, cx, cy, a) => {
  const c = Math.cos((a * Math.PI) / 180),
    s = Math.sin((a * Math.PI) / 180),
    dx = x - cx,
    dy = y - cy;
  return [c * dx + s * dy, -s * dx + c * dy];
};
// 1 Nut
chk('G1', K + 'G0 X20 Y20 Z2\nG1 Z-3\nG1 X70 Y50' + E, (x, y) => (seg(x, y, 20, 20, 70, 50) < 5 ? -3 : 0));
chk('G91', K + 'G0 X20 Y20 Z2\nG1 Z-3\nG91 G1 X50 Y30\nG90' + E, (x, y) => (seg(x, y, 20, 20, 70, 50) < 5 ? -3 : 0));
chk('XI/XA', K + 'G0 X20 Y20 Z2\nG1 Z-3\nG1 XI50 YA50' + E, (x, y) => (seg(x, y, 20, 20, 70, 50) < 5 ? -3 : 0));
chk('G1 D AS', K + 'G0 X20 Y20 Z2\nG1 Z-3\nG1 D40 AS30' + E, (x, y) => (seg(x, y, 20, 20, 20 + 40 * Math.cos(Math.PI / 6), 40) < 5 ? -3 : 0));
chk('G1 X AS', K + 'G0 X20 Y20 Z2\nG1 Z-3\nG1 X60 AS45' + E, (x, y) => (seg(x, y, 20, 20, 60, 60) < 5 ? -3 : 0));
const ring = (x, y, cx, cy, r) => Math.abs(Math.hypot(x - cx, y - cy) - r) < 5;
chk('G2 Vollkreis', K + 'G0 X30 Y40 Z2\nG1 Z-3\nG2 X30 Y40 I20 J0' + E, (x, y) => (ring(x, y, 50, 40, 20) ? -3 : 0));
chk('G3 halb', K + 'G0 X30 Y40 Z2\nG1 Z-3\nG3 X70 Y40 R20' + E, (x, y) => ((ring(x, y, 50, 40, 20) && y <= 40) || Math.hypot(x - 30, y - 40) < 5 || Math.hypot(x - 70, y - 40) < 5 ? -3 : 0));
chk('G2 R- gross', K + 'G0 X50 Y20 Z2\nG1 Z-3\nG2 X70 Y40 R-20' + E, (x, y) => {
  const q = ring(x, y, 70, 20, 20);
  const q1 = ring(x, y, 50, 40, 20) && !(x > 50 && y < 40);
  return q1 || Math.hypot(x - 50, y - 20) < 5 || Math.hypot(x - 70, y - 40) < 5 ? -3 : 0;
});
chk('G2 AO', K + 'G0 X30 Y40 Z2\nG1 Z-3\nG2 IA50 JA40 AO90' + E, (x, y) => ((ring(x, y, 50, 40, 20) && x <= 50 && y >= 40) || Math.hypot(x - 30, y - 40) < 5 || Math.hypot(x - 50, y - 60) < 5 ? -3 : 0));
chk('G11 G13', K + 'G10 IA50 JA40 RP20 AP0 Z2\nG1 Z-3\nG13 IA50 JA40 AP90\nG11 IA50 JA40 RP20 AP180' + E, (x, y) =>
  (ring(x, y, 50, 40, 20) && x >= 50 && y >= 40) || Math.hypot(x - 70, y - 40) < 5 || seg(x, y, 50, 60, 30, 40) < 5 ? -3 : 0,
);
// Konturen
const out = (x, y, r1, r2) => rrect(x, y, 50, 40, 60, 40, 8);
const KO = (g, ap, dep) => K + `G0 X50 Y-10 Z2\nG0 Z-3\n${ap}\nG1 X80 Y20 RN8\nG1 Y60 RN8\nG1 X20 RN8\nG1 Y20 RN8\nG1 X50\n${dep}` + E;
const ofull = (x, y) => {
  const d = out(x, y);
  return d > 0 && d < 10 ? -3 : 0;
};
for (const [n, a, d] of [
  ['G42 direkt', 'G42 G1 X50 Y20 F300', 'G40 G1 X50 Y-10'],
  ['G42 G45', 'G42 G45 DL12 X50 Y20', 'G40 G45 DL12'],
  ['G42 G46', 'G42 G46 RR12 X50 Y20', 'G40 G46 RR12'],
  ['G42 G47', 'G42 G47 RR8 X50 Y20', 'G40 G47 RR8'],
]) {
  const t = T.mill(KO(42, a, d));
  let bad = 0,
    w;
  for (let y = 0.25; y < 80; y += 0.5)
    for (let x = 0.25; x < 100; x += 0.5) {
      const s = out(x, y);
      if (s < -0.3 && t.z(x, y) < -0.05) {
        bad++;
        w = [x, y, 'im Teil gefräst'];
      }
      if (s > 0.3 && s < 9.5 && t.z(x, y) > -2.95) {
        bad++;
        w = [x, y, 'steht noch', t.z(x, y)];
      }
    }
  melde(
    !bad,
    n,
    bad,
    w || '',
    t.bad.map((m) => m.text),
  );
}
// G41 innen (Tasche gegen UZS -> links)
{
  const t = T.mill(K + 'G0 X50 Y40 Z2\nG1 Z-3 F100\nG41 G1 X50 Y20 F300\nG1 X80 RN8\nG1 Y60 RN8\nG1 X20 RN8\nG1 Y20 RN8\nG1 X50\nG40 G1 X50 Y40' + E);
  let bad = 0,
    w;
  for (let y = 0.25; y < 80; y += 0.5)
    for (let x = 0.25; x < 100; x += 0.5) {
      const s = out(x, y);
      if (s > 0.3 && t.z(x, y) < -0.05) {
        bad++;
        w = [x, y, 'außen'];
      }
      if (s < -0.3 && s > -9.5 && t.z(x, y) > -2.95) {
        bad++;
        w = [x, y, 'steht'];
      }
    }
  melde(
    !bad,
    'G41 innen',
    bad,
    w || '',
    t.bad.map((m) => m.text),
  );
}
// Zyklen
for (const [ep, sx, sy] of [
  [0, 0, 0],
  [1, -1, -1],
  [2, 1, -1],
  [3, 1, 1],
  [4, -1, 1],
])
  chk('G72 EP' + ep, K + `G72 ZI-6 LP40 BP24 D3 V2 RN6 EP${ep}\nG79 X50 Y40 Z0` + E, (x, y) => (rrect(x, y, 50 + sx * 20, 40 + sy * 12, 40, 24, 6) < 0 ? -6 : 0));
chk('G72 AR30', K + `G72 ZA-6 LP40 BP24 D3 V2 RN6\nG79 X50 Y40 Z0 AR30` + E, (x, y) => {
  const [u, v] = rot(x, y, 50, 40, 30);
  return rrect(u, v, 0, 0, 40, 24, 6) < 0 ? -6 : 0;
});
chk('G72 Zapfen', K + `G72 ZI-6 LP60 BP50 D3 V2 RN6 LZ20 BZ15 RZ3\nG79 X50 Y40 Z0` + E, (x, y) => (rrect(x, y, 50, 40, 60, 50, 6) < 0 && rrect(x, y, 50, 40, 20, 15, 3) > 0 ? -6 : 0));
chk('G72 Zapfen HI3', K + `G72 ZI-6 LP60 BP50 D3 V2 RN6 LZ20 BZ15 RZ3 HI3\nG79 X50 Y40 Z0` + E, (x, y) => (rrect(x, y, 50, 40, 60, 50, 6) < 0 ? (rrect(x, y, 50, 40, 20, 15, 3) > 0 ? -6 : -3) : 0));
chk('G72 QM2', K + `G72 ZI-6 LP40 BP30 D3 V2 RN6 QM2 BA4 WA2\nG79 X50 Y40 Z0` + E, (x, y) => (rrect(x, y, 50, 40, 40, 30, 6) < 0 ? -6 : rrect(x, y, 50, 40, 48, 38, 10) < 0 ? -2 : 0));
chk('G72 AK AL H1', K + `G72 ZI-6 LP40 BP30 D3 V2 RN6 AK1 AL0.5\nG79 X50 Y40 Z0` + E, (x, y) => (rrect(x, y, 50, 40, 38, 28, 5) < 0 ? -5.5 : 0));
chk('G72 AK H14', K + `G72 ZI-6 LP40 BP30 D3 V2 RN6 AK1 AL0.5 H14\nG79 X50 Y40 Z0` + E, (x, y) => (rrect(x, y, 50, 40, 40, 30, 6) < 0 ? -6 : 0));
chk('G73', K + `G73 ZI-6 R20 D3 V2\nG79 X50 Y40 Z0` + E, (x, y) => (Math.hypot(x - 50, y - 40) < 20 ? -6 : 0));
chk('G73 RZ', K + `G73 ZI-6 R20 RZ6 D3 V2\nG79 X50 Y40 Z0` + E, (x, y) => {
  const r = Math.hypot(x - 50, y - 40);
  return r < 20 && r > 6 ? -6 : 0;
});
for (const [ep, o] of [
  [0, 0],
  [1, -14],
  [3, 14],
  ['', 14],
])
  chk('G74 EP' + ep, K + `G74 ZI-6 LP40 BP12 D3 V2 ${ep === '' ? '' : 'EP' + ep}\nG79 X50 Y40 Z0` + E, (x, y) => (seg(x, y, 50 + o - 14, 40, 50 + o + 14, 40) < 6 ? -6 : 0));
const arcs = (x, y, cx, cy, R, a0, a1, w) => {
  let a = (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
  while (a < a0) a += 360;
  const r = Math.hypot(x - cx, y - cy);
  if (a <= a1 && Math.abs(r - R) < w) return true;
  for (const q of [a0, a1]) {
    const p = (q * Math.PI) / 180;
    if (Math.hypot(x - cx - R * Math.cos(p), y - cy - R * Math.sin(p)) < w) return true;
  }
  return false;
};
chk('G75', K + `G75 ZI-6 BP12 RP25 AN30 AO120 D3 V2\nG79 X50 Y30 Z0` + E, (x, y) => (arcs(x, y, 50, 30, 25, 30, 150, 6) ? -6 : 0));
chk('G75 EP1', K + `G75 ZI-6 BP12 RP25 AN30 AP150 D3 V2 EP1\nG79 X70 Y40 Z0` + E, (x, y) => (arcs(x, y, 70 - 25 * Math.cos(Math.PI / 6), 40 - 12.5, 25, 30, 150, 6) ? -6 : 0));
chk('G75 EP3', K + `G75 ZI-6 BP12 RP25 AN30 AP150 D3 V2 EP3\nG79 X30 Y40 Z0` + E, (x, y) => (arcs(x, y, 30 + 25 * Math.cos(Math.PI / 6), 40 - 12.5, 25, 30, 150, 6) ? -6 : 0));
const KB = '%1\nG17 G54 G90 G94\nT2 M6\nS2000 F150 M3\n';
const hole = (x, y, cx, cy, d, z, ang = 118) => {
  const r = Math.hypot(x - cx, y - cy);
  return r < d / 2 ? Math.min(0, -z + r / Math.tan(((ang / 2) * Math.PI) / 180)) : 0;
};
const holes = (ps, d, z) => (x, y) => Math.min(...ps.map((p) => hole(x, y, p[0], p[1], d, z)));
for (const g of ['G81 ZI-12 V2', 'G82 ZI-12 D4 V2', 'G83 ZI-12 D4 V2', 'G85 ZI-12 V2', 'G86 ZI-12 V2']) chk(g, KB + g + '\nG79 X30 Y30 Z0' + E, holes([[30, 30]], 8, 12), { tol: 0.12 });
chk(
  'G76',
  KB + 'G81 ZI-12 V2\nG76 X20 Y20 Z0 AS30 D15 O4' + E,
  holes(
    [0, 1, 2, 3].map((k) => [20 + 15 * k * Math.cos(Math.PI / 6), 20 + 7.5 * k]),
    8,
    12,
  ),
  { tol: 0.12 },
);
chk(
  'G76 Q1',
  KB + 'G81 ZI-12 V2\nG76 X20 Y20 Z0 AS0 D20 O4 Q1 DI15 OI4' + E,
  holes([].concat(...[0, 1, 2, 3].map((j) => [0, 1, 2, 3].filter((k) => j == 0 || j == 3 || k == 0 || k == 3).map((k) => [20 + 20 * k, 20 + 15 * j]))), 8, 12),
  { tol: 0.12 },
);
chk(
  'G76 Q2',
  KB + 'G81 ZI-12 V2\nG76 X20 Y20 Z0 AS0 D20 O4 Q2 DI15 OI3 AI80' + E,
  holes([].concat(...[0, 1, 2].map((j) => [0, 1, 2, 3].map((k) => [20 + 20 * k + 15 * j * Math.cos((80 * Math.PI) / 180), 20 + 15 * j * Math.sin((80 * Math.PI) / 180)]))), 8, 12),
  { tol: 0.12 },
);
const circ = (cx, cy, R, as) => as.map((a) => [cx + R * Math.cos((a * Math.PI) / 180), cy + R * Math.sin((a * Math.PI) / 180)]);
chk('G77 AI', KB + 'G81 ZI-12 V2\nG77 IA50 JA40 R25 AN15 AI60 O6 Z0' + E, holes(circ(50, 40, 25, [15, 75, 135, 195, 255, 315]), 8, 12), { tol: 0.12 });
chk('G77 AP', KB + 'G81 ZI-12 V2\nG77 IA50 JA40 R25 AN0 AP180 O5 Z0 H3 FP500' + E, holes(circ(50, 40, 25, [0, 45, 90, 135, 180]), 8, 12), { tol: 0.12 });
chk('G77 RI OI', KB + 'G81 ZI-12 V2\nG77 IA50 JA40 R15 AN0 AI90 O4 Z0 RI12 OI2' + E, holes(circ(50, 40, 15, [0, 90, 180, 270]).concat(circ(50, 40, 27, [0, 90, 180, 270])), 8, 12), { tol: 0.12 });
chk('G78', KB + 'G81 ZI-12 V2\nG78 IA50 JA40 RP20 AP30 Z0' + E, holes(circ(50, 40, 20, [30]), 8, 12), { tol: 0.12 });
chk('G77 Q1 Nut', K + 'G74 ZI-4 LP22 BP10 D4 V2 EP0\nG77 IA50 JA40 R25 AN0 AI90 O4 Z0 Q1' + E, (x, y) =>
  [0, 90, 180, 270].some((a) => {
    const p = (a * Math.PI) / 180,
      c = [50 + 25 * Math.cos(p), 40 + 25 * Math.sin(p)];
    return seg(x, y, c[0] - 6 * Math.cos(p), c[1] - 6 * Math.sin(p), c[0] + 6 * Math.cos(p), c[1] + 6 * Math.sin(p)) < 5;
  })
    ? -4
    : 0,
);
chk(
  'G87',
  K + 'G87 ZI-8 R12 D2 V2\nG79 X50 Y40 Z0' + E,
  (x, y) => {
    const r = Math.hypot(x - 50, y - 40);
    return r < 12 && r > 2.2 ? -8 : r <= 2.2 ? NaN : 0;
  },
  {},
);
// Nullpunkte
chk('G59 WA', K + 'G59 XA50 YA40 WA30\nG0 X-20 Y0 Z2\nG1 Z-3\nG1 X20' + E, (x, y) => {
  const c = Math.cos(Math.PI / 6) * 20;
  return seg(x, y, 50 - c, 30, 50 + c, 50) < 5 ? -3 : 0;
});
chk('G59 zweimal XI', K + 'G59 XI50 YI40 WI30\nG59 XI10\nG0 X-20 Y0 Z2\nG1 Z-3\nG1 X0' + E, (x, y) => {
  const c = Math.cos(Math.PI / 6);
  return seg(x, y, 50 - 10 * c, 35, 50 + 10 * c, 45) < 5 ? -3 : 0;
});
chk('G58', K + 'G58 RP50 AP30\nG0 X0 Y0 Z2\nG1 Z-3\nG1 X20' + E, (x, y) => (seg(x, y, 50 * Math.cos(Math.PI / 6), 25, 20 + 50 * Math.cos(Math.PI / 6), 25) < 5 ? -3 : 0));
chk('G66 X', K + 'G59 XA50 YA40\nG66 X\nG0 X10 Y0 Z2\nG1 Z-3\nG1 X30 Y20\nG66' + E, (x, y) => (seg(x, y, 40, 40, 20, 60) < 5 ? -3 : 0));
chk('G66 Bogen', K + 'G59 XA50 YA40\nG66 X\nG0 X10 Y0 Z2\nG1 Z-3\nG2 X30 Y0 R10\nG66' + E, (x, y) => ((ring(x, y, 30, 40, 10) && y >= 40) || Math.hypot(x - 40, y - 40) < 5 || Math.hypot(x - 20, y - 40) < 5 ? -3 : 0));
chk(
  'G22/G23',
  K + 'G22 L1 H2\nG0 X10 Y60 Z2\nN20 G91 G1 Z-3\nN30 G1 X20\nN40 G0 Z3\nN50 X5\nG90\nG0 Z2\nG0 X50 Y60\nG91\nG23 N20 N50 H1\nG90' + E + '\n%L1\nG90 G0 X20 Y20 Z2\nG91 G1 Z-4\nG1 X30\nG0 Z4\nG90\nM17',
  (x, y) => (seg(x, y, 20, 20, 50, 20) < 5 ? -2 : seg(x, y, 10, 60, 30, 60) < 5 || seg(x, y, 50, 60, 70, 60) < 5 ? -1 : 0),
);
// Konturtasche
const KT = K + 'G34 ZI-6 AK0.3 AL0.2\nG35 T1 D3 S3000 F400 M3\nG37 T1 D6 S3500 F300 H4 M3\nG38 H1\nG0 X20 Y15\nG1 X80 RN8\nG1 Y65 RN8\nG1 X20 RN8\nG1 Y15 RN8\nG80\nG38 H2\nG0 X42 Y40\nG2 X42 Y40 I8 J0\nG80\nG39 ZA0 V2';
chk('G34..39', KT + E, (x, y) => (rrect(x, y, 50, 40, 60, 50, 8) < 0 && Math.hypot(x - 50, y - 40) > 8 ? -6 : 0), { rand: 0.6, tol: 0.05 });
(async () => {
  for (const { name, t, f, o } of faelle) {
    const c = T.compare(await T.fertigteil(t), f, { ...o, rand: Math.max(0.45, o.rand || 0) });
    melde(!c.bad, name + ' (Fertigteil)', c.worst || '');
  }
  // weitere Werkzeugarten auf Bogen und Schraubenlinie: Fertigteil gegen das Höhenmodell der Simulation
  for (const [typ, D] of [['flat', 10], ['ball', 10], ['torus', 12], ['reamer', 8], ['engrave', 6], ['drill', 8], ['chamfer', 12]]) {
    const tools = [{ ...T.cfg.tools[0], ...(T.cfg.tools.find((w) => w.type === typ) || {}), type: typ, D, nr: 1 }];
    for (const [form, code] of [['Bogen', 'G0 X30 Y40 Z5\nG1 Z-2\nG2 X70 Y40 R20'], ['Schraubenlinie', 'G0 X40 Y40 Z2\nG1 Z0\nG3 X40 Y40 Z-3 I12 J0']]) {
      const t = T.mill(`%1\nG17 G54 G90 G94\nT1 M6\nS3000 F300 M3\n${code}\nG0 Z50\nM30`, { tools }), e = await T.fertigteil(t, tools);
      let falsch = 0;
      for (let y = 0.625; y < 80; y += 0.5) for (let x = 0.625; x < 100; x += 0.5) {
        let d = Infinity;
        for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) d = Math.min(d, Math.abs(e.z(x + a, y + b) - t.z(x, y)));
        if (d > 0.15) falsch++;
      }
      melde(!falsch, `${typ} ${form} (Fertigteil)`, falsch, 'Stellen');
    }
  }
  console.log(`${anz} Frästeile geprüft, ${nf} Fehler.`);
  process.exit(nf ? 1 : 0);
})();
