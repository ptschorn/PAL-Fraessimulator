/* Dreht einzelne Befehle und Zyklen und vergleicht das Werkstück mit dem berechneten Sollprofil:
   Konturen, Bögen, Schneidenradiuskorrektur, Schruppen, Einstiche, Freistiche, Bohren und Gewinde.
   Aufruf: node tests/test-drehteile.js */
'use strict';
const T = require('./drehteil');
let nf = 0,
  anz = 0;
const melde = (ok, name, ...info) => {
  anz++;
  if (!ok) {
    nf++;
    console.log('✗ ' + name, ...info);
  }
};
// Programm drehen und mit dem Sollprofil vergleichen (Punkte [z, Durchmesser] oder Radius f(z))
function chk(name, code, p, o = {}) {
  const t = T.turn(code, o.stock, o.tools),
    f = typeof p === 'function' ? p : T.profil(p),
    c = T.compare(o.innen ? t.ri : t.ra, f, o.z0 ?? -44, o.z1 ?? -0.1, o);
  melde(!c.bad && !t.bad.length && !t.flags.length, name, c.worst || '', t.bad.map((m) => `Zeile ${m.line === null ? '–' : m.line + 1}: ${m.text}`).join(' | '), t.flags.join(', '));
}

/* ---------- Konturen und Schruppzyklen ---------- */
{
  const K = '%1\nG54 G90 G18\nG92 S3000\nG96 S180 F0.25 T1 TC1 M4 M8\nG0 X52 Z0\nG1 X-1.6\nG0 X52 Z2\n',
    E = '\nG14 H0\nM30';
  const K2 = '%1\nG54 G90 G18\nG92 S3000\nG96 S180 F0.25 T1 TC1 M4 M8\nG0 X52 Z0\nG1 X-1.6\nG0 X52 Z2\nG14 H0\nG96 S200 F0.1 T2 TC1 M4 M8\n';
  chk(
    'G1 zylinder',
    K + 'G0 X40\nG1 Z-20\nG1 X52' + E,
    [
      [0, 40],
      [-20, 40],
      [-20, 50],
      [-60, 50],
    ],
    { rand: 1 },
  );
  const KT = [
    [0, 20],
    [-2, 24],
    [-18, 24],
    [-20, 28],
    [-20, 36],
    [-35, 36],
    [-40, 46],
    [-40, 50],
    [-60, 50],
  ];
  const KC = 'G0 X20 Z2\nG1 Z0\nG1 X24 Z-2\nG1 Z-18\nG1 X28 Z-20\nG1 X36\nG1 Z-35\nG1 X46 Z-40\nG1 X52\nG80';
  const kont = T.profil(KT);
  chk('G81 H24', K + 'G81 D2 AX0.5 AZ0.1 H24\n' + KC + E, kont, { rand: 1 });
  chk('G81 default+H4', K + 'G81 D2 AX0.5 AZ0.1\n' + KC + '\nG81 H4\n' + KC + E, kont, { rand: 1 });
  chk('G81 H3 AK', K + 'G81 D3 AK0.5 H3\n' + KC + E, (z) => Math.min(25, kont(z) + 0.5), { rand: 1, tol: 0.25 });
  chk('SRK aussen', K2 + 'G81 D2 H24\n' + KC + E, kont, { rand: 0.6 });
  // SRK Bahn von Hand mit Schlichtstahl
  chk('G42 Kontur', K + 'G81 D2 AX0.5 AZ0.1\n' + KC + '\nG14 H0\nG96 S200 F0.1 T2 TC1 M4\nG0 X18 Z2\nG42 G1 X20 Z0\nG1 X24 Z-2\nG1 Z-18\nG1 X28 Z-20\nG1 X36\nG1 Z-35\nG1 X46 Z-40\nG1 X54\nG40 G1 X56 Z-38' + E, kont, {
    rand: 0.5,
  });
  chk('G42 G46/G47', K + 'G81 D2 AX0.5 AZ0.1\n' + KC + '\nG14 H0\nG96 S200 F0.1 T2 TC1 M4\nG0 X10 Z4\nG42 G47 RR2 X20 Z0\nG1 X24 Z-2\nG1 Z-18\nG1 X28 Z-20\nG1 X36\nG1 Z-35\nG1 X46 Z-40\nG1 X54\nG40 G45 DL2' + E, kont, {
    rand: 0.5,
  });
  // RN
  const rnd = (z) => {
    if (z > -2) return 18 - z;
    if (z > -17) return 20;
    if (z > -20) {
      const d = -17 - z;
      return 20 + 3 - Math.sqrt(Math.max(0, 9 - d * d));
    }
    return 25;
  };
  chk('RN- RN+', K2 + 'G81 D2 H24\nG0 X0 Z2\nG1 Z0\nG1 X40 RN-2\nG1 Z-20 RN3\nG1 X52\nG80' + E, rnd, { rand: 0.3 });
  const arc = (z) => {
    if (z > -5) return 15 + Math.sqrt(25 - (z + 5) ** 2);
    if (z > -20) return 20;
    if (z > -25) return 25 - Math.sqrt(25 - (z + 20) ** 2);
    return 25;
  };
  chk('G2 G3 R', K2 + 'G81 D2 H24\nG0 X30 Z2\nG1 Z0\nG3 X40 Z-5 R5\nG1 Z-20\nG2 X50 Z-25 R5\nG1 X54\nG80' + E, arc, { rand: 0.3 });
  chk('G2 G3 IK', K2 + 'G81 D2 H24\nG0 X30 Z2\nG1 Z0\nG3 X40 Z-5 I0 K-5\nG1 Z-20\nG2 X50 Z-25 I5 K0\nG1 X54\nG80' + E, arc, { rand: 0.3 });
  chk('G3 AO', K2 + 'G81 D2 H24\nG0 X30 Z2\nG1 Z0\nG3 IA30 KA-5 AO90\nG1 Z-20\nG2 IA50 KA-20 AO90\nG1 X54\nG80' + E, arc, { rand: 0.3 });
  // Tal (fallende Kontur)
  const tal = [
    [0, 40],
    [-10, 40],
    [-14, 32],
    [-24, 32],
    [-28, 40],
    [-40, 40],
    [-40, 50],
    [-60, 50],
  ];
  chk('G81 Tal H24', K2 + 'G81 D1.5 H24\nG0 X40 Z2\nG1 Z-10\nG1 X32 Z-14\nG1 Z-24\nG1 X40 Z-28\nG1 Z-40\nG1 X52\nG80' + E, tal, { rand: 0.6 });
  chk(
    'G81 Tal H1+H4',
    K2 + 'G81 D1.5 H1 AX0.4\nG0 X40 Z2\nG1 Z-10\nG1 X32 Z-14\nG1 Z-24\nG1 X40 Z-28\nG1 Z-40\nG1 X52\nG80\nG81 H4\nG0 X40 Z2\nG1 Z-10\nG1 X32 Z-14\nG1 Z-24\nG1 X40 Z-28\nG1 Z-40\nG1 X52\nG80' + E,
    tal,
    { rand: 0.6 },
  );
  // G82
  const pl = [
    [0, 20],
    [-2, 30],
    [-6, 30],
    [-6, 50],
    [-60, 50],
  ];
  chk('G82 H24', K + 'G82 D1.5 H24 AZ0.1\nG0 X52 Z-6\nG1 X30\nG1 Z-2\nG1 X20 Z0\nG1 X-1.6\nG80' + E, pl, { rand: 1 });
  chk('G82 Kontur innen→außen', K + 'G82 D1.5 H24 AZ0.1\nG0 X-1.6 Z0\nG1 X20\nG1 X30 Z-2\nG1 Z-6\nG1 X54\nG80' + E, pl, { rand: 1 });
  // innen
  const KI = '%1\nG54 G90 G18\nG92 S3000\nG97 S900 F0.12 T8 TC1 M3\nG0 X0 Z2\nG84 ZA-50 D10 V2\nG14 H2\nG96 S150 F0.2 T6 TC1 M4\nG0 X20 Z2\n';
  const inn = [
    [0, 36],
    [-3, 30],
    [-15, 30],
    [-15, 24],
    [-35, 24],
    [-35, 20],
    [-60, 20],
  ];
  chk('G81 innen H24', KI + 'G81 D1 AX0.4 AZ0.1 H24\nG0 X36 Z2\nG1 Z0\nG1 X30 Z-3\nG1 Z-15\nG1 X24\nG1 Z-35\nG1 X18\nG80\nG0 Z2' + E, inn, { innen: true, rand: 0.6, z0: -40 });
}

/* ---------- Einstiche, Freistiche, Bohren, Gewinde ---------- */
{
  const K = '%1\nG54 G90 G18\nG92 S3000\nG96 S180 F0.25 T1 TC1 M4 M8\nG0 X52 Z0\nG1 X-1.6\nG0 X40 Z2\nG1 Z-45\nG1 X52\nG0 Z2\nG14 H0\n',
    E = '\nG0 X60\nG14 H0\nM30';
  const G = 'G96 S120 F0.08 T3 TC1 M4\nG0 X44 Z-15\n';
  const nut = (a, b, d) => (z) => (z <= a && z >= b ? d / 2 : 20);
  chk('G86 EB8 D2 H14', K + G + 'G86 XA40 ZA-15 ET4 EB8 EP1 D2 H14' + E, nut(-15, -23, 32), { rand: 0.35 });
  chk('G86 EB8', K + G + 'G86 XA40 ZA-15 ET4 EB8' + E, nut(-15, -23, 32), { rand: 0.35, tol: 0.12 });
  chk('G86 EB3', K + G + 'G86 XA40 ZA-15 ET4 EB3' + E, nut(-15, -18, 32), { rand: 0.35 });
  chk('G86 EB3 H14', K + G + 'G86 XA40 ZA-15 ET4 EB3 H14 AK0.1' + E, nut(-15, -18, 32), { rand: 0.35 });
  for (const [ep, x, z] of [
    [2, 40, -23],
    [3, 32, -23],
    [4, 32, -15],
    [5, 40, -19],
    [6, 32, -19],
  ])
    chk('G86 EP' + ep, K + G + `G86 XA${x} ZA${z} ET4 EB8 EP${ep} D2 H14` + E, nut(-15, -23, 32), { rand: 0.35 });
  {
    const f = (z) => {
      const u = 4 - Math.abs(z + 19);
      /* Abstand zur Flanke innen */ if (u > 0) return 16;
      if (u > -0.5) return 19.5 - u;
      return 20;
    };
    chk('G86 RO-0.5 LO-0.5', K + G + 'G86 XA40 ZA-15 ET4 EB8 EP1 D2 RO-0.5 LO-0.5 H14' + E, f, { rand: 0.3 });
  }
  {
    const f = (z) => {
      const u = 4 - Math.abs(z + 19);
      if (u >= 1) return 16;
      if (u > 0) {
        return 16 + 1 - Math.sqrt(1 - (1 - u) ** 2);
      }
      if (u > -0.5) {
        return 20 - 0.5 + Math.sqrt(0.25 - (0.5 + u) ** 2);
      }
      return 20;
    };
    chk('G86 RO0.5 LO0.5 RG1 LG1', K + G + 'G86 XA40 ZA-15 ET4 EB8 EP1 D2 RO0.5 LO0.5 RG1 LG1 H14 AK0.1' + E, f, { rand: 0.3 });
  }
  {
    const da = 5 * Math.tan(Math.PI / 12),
      de = 5 * Math.tan(Math.PI / 6);
    const f = (z) => {
      if (z > -12 || z < -12 - da - 5 - de) return 20;
      if (z > -12 - da) return 20 - (-12 - z) / Math.tan(Math.PI / 12);
      if (z > -17 - da) return 15;
      return 15 + (-17 - da - z) / Math.tan(Math.PI / 6);
    };
    chk('G86 AS15 AE30', K + G + 'G86 XA40 ZA-12 ET5 EB5 AS15 AE30 H14 D2' + E, f, { rand: 0.3 });
    chk('G86 EO AS15 AE30', K + G + `G86 XA40 ZA-12 ET5 EO${(da + de + 5).toFixed(4)} AS15 AE30 H14` + E, f, { rand: 0.3 });
  }
  // innen
  const KI = '%1\nG54 G90 G18\nG92 S3000\nG97 S900 F0.12 T8 TC1 M3\nG0 X0 Z2\nG84 ZA-50 D10 V2\nG14 H2\nG96 S150 F0.2 T6 TC1 M4\nG0 X30 Z2\nG1 Z-40\nG1 XI-1\nG0 Z2\nG14 H2\nG96 S80 F0.05 T9 TC1 M4\nG0 X26 Z2\nG0 Z-20\n';
  const TI = { ...T.DREH.DEFAULT_TOOLS, 9: { typ: 'stech_innen', r: 0.2, b: 3, name: 'innen' } };
  chk(
    'G86 innen',
    KI + 'G86 XA30 ZA-20 ET2 EB6 LE2 RO-0.5 LO-0.5 H14\nG0 Z2\nG14 H2\nM30',
    (z) => {
      const u = 3 - Math.abs(z + 23);
      if (u > 0) return 17;
      if (u > -0.5) return 15 + 0.5 + u;
      return 15;
    },
    { innen: true, rand: 0.3, z0: -38, tools: TI },
  );
  // axial
  {
    const t = T.turn('%1\nG54 G90 G18\nG92 S3000\nG96 S180 F0.25 T1 TC1 M4 M8\nG0 X52 Z0\nG1 X-1.6\nG14 H0\nG96 S100 F0.05 T7 TC1\nG0 X30 Z3\nG88 XA30 ZA0 ET3 EB4 EP1 D1 H14 RO-0.4 LO0.4\nG0 Z5\nG14 H0\nM30');
    // EP1: Öffnung X+ bei X30 → Nut r 11..15
    let bad = 0,
      w;
    for (let x = 1; x < 24; x += 0.05) {
      let z = 1;
      while (z > -10 && !t.fest(z, x)) z -= 0.02;
      const u = 2 - Math.abs(x - 13);
      let e = u > 0 ? -3 : 0;
      if (u <= 0 && u > -0.4) e = x > 13 ? -(0.4 + u) : -(0.4 - Math.sqrt(0.16 - (0.4 + u) ** 2));
      if (Math.abs(u) < 0.3 || Math.abs(u + 0.4) < 0.05) continue;
      if (Math.abs(z - e) > 0.08) {
        bad++;
        w = [x, z, e];
      }
    }
    melde(
      !bad && !t.bad.length && !t.flags.length,
      'G88',
      w || '',
      t.bad.map((m) => m.text),
      t.flags,
    );
  }
  // Freistich
  const F = 'G96 S200 F0.1 T2 TC1 M4\nG0 X52 Z2\n';
  const fr = (rn, t, f, t2, H) => (z) => {
    const Rc = 15,
      za = -20;
    if (z < za - 1e-9) {
      return 20;
    }
    const a = t / Math.tan((15 * Math.PI) / 180);
    if (z > za + f) return Rc;
    if (z > za + f - a) return Rc - (za + f - z) * Math.tan((15 * Math.PI) / 180);
    const zc = za - t2 + rn;
    if (z > zc) return Rc - t;
    return Rc - t + rn - Math.sqrt(Math.max(0, rn * rn - (z - zc) ** 2));
  };
  chk('G85 H2', K + F + 'G81 D2 H24\nG0 X30 Z2\nG1 Z-20\nG85 XA30 ZA-20 H2\nG1 X54\nG80' + E, fr(0.6, 0.3, 2.5, 0), { rand: 0.25, z0: -30 });
  chk('G85 H3', K + F + 'G81 D2 H24\nG0 X30 Z2\nG1 Z-20\nG85 XA30 ZA-20 H3\nG1 X54\nG80' + E, (z) => (z < -19.8 ? NaN : fr(0.6, 0.3, 2.5, 0.2)(z)), { rand: 0.25, z0: -19 });
  const din76 = (z) => {
    const Rc = 12,
      za = -20,
      t = 1.15,
      K = 5.2,
      rn = 0.805,
      a = t / Math.tan(Math.PI / 6);
    if (z < za) return 20;
    if (z > za + K) return Rc;
    if (z > za + K - a) return Rc - (za + K - z) * Math.tan(Math.PI / 6);
    if (z > za + rn) return Rc - t;
    return Rc - t + rn - Math.sqrt(Math.max(0, rn * rn - (z - za - rn) ** 2));
  };
  chk('G85 H1', K + F + 'G81 D2 H24\nG0 X20 Z2\nG1 Z0\nG1 X24 Z-2\nG1 Z-20\nG85 XA24 ZA-20 H1 I1.15 K5.2\nG1 X54\nG80' + E, (z) => (z > -2 ? 10 - z : din76(z)), { rand: 0.25, z0: -30 });
  chk('G85 mit SRK', K + F + 'G81 D2 AX0.4 H2\nG0 X30 Z2\nG1 Z-20\nG1 X54\nG80\nG42 G0 X30 Z2\nG1 Z-20\nG85 XA30 ZA-20 H2\nG1 X54\nG40 G0 X60 Z2' + E, fr(0.6, 0.3, 2.5, 0), { rand: 0.25, z0: -30 });
  // Bohren
  {
    const t = T.turn('%1\nG54 G90 G18\nG92 S3000\nG96 S180 F0.25 T1 TC1 M4 M8\nG0 X52 Z0\nG1 X-1.6\nG14 H0\nG97 S900 F0.12 T5 TC1 M3\nG0 X0 Z2\nG84 ZA-30 D8 DR2 DM4 U0.5 V2 VB1\nG14 H2\nM30');
    const c = T.compare(t.ri, (z) => (z > -30 + 5 / Math.tan((59 * Math.PI) / 180) ? 5 : Math.max(0, (z + 30) * Math.tan((59 * Math.PI) / 180))), -29.5, -0.2, { rand: 0.1 });
    const tiefen = t.r.moves
      .filter((m) => m.cycle === 'G84' && m.kind === 'G1')
      .map((m) => (m.b.z - t.r.wz).toFixed(0))
      .join(' ');
    melde(
      !c.bad && !t.bad.length && !t.flags.length && tiefen === '-8 -14 -18 -22 -26 -30',
      'G84',
      c.worst || '',
      tiefen,
      t.bad.map((m) => m.text),
      t.flags,
    );
  }
  // Gewinde
  {
    const t = T.turn(K + F + 'G81 D2 H24\nG0 X20 Z2\nG1 Z0\nG1 X24 Z-2\nG1 Z-22\nG1 X54\nG80\nG14 H0\nG97 S600 T4 TC1 M3\nG0 X26 Z5\nG31 XA24 ZA-18 XS24 ZS4 D0.92 F1.5 Q6 O1' + E);
    let mn = 9e9,
      mx = 0;
    for (let z = -12; z < -6; z += 0.01) {
      const x = t.ra(z);
      mn = Math.min(mn, x);
      mx = Math.max(mx, x);
    }
    melde(
      Math.abs(2 * mn - (24 - 1.84)) < 0.05 && Math.abs(2 * mx - 24) < 0.05 && !t.bad.length && !t.flags.length,
      'G31',
      'Kern',
      (2 * mn).toFixed(2),
      'außen',
      (2 * mx).toFixed(2),
      t.bad.map((m) => m.text),
      t.flags,
    );
  }
}
console.log(`${anz} Drehteile geprüft, ${nf} Fehler.`);
process.exit(nf ? 1 : 0);
