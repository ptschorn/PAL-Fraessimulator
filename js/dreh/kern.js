/* ===== CNC-Lab Drehen: Interpreter für das PAL-Programmiersystem Drehen =====
   Zerlegen der Sätze, Programmablauf und Kontur-Geometrie kommen aus js/nc-basis.js (gemeinsam mit dem Fräsen).
   Koordinaten intern: Ebene (z, r) – z längs der Drehachse, r = Radius (X-Werte im Programm sind Durchmesser).
   Maschinenkoordinaten: z = 0 an der Spannfläche der Backen (Futteranschlag), positiv zum Reitstock.
   Die Bewegungen beschreiben den Bezugspunkt P des Werkzeugs (theoretische Schneidenspitze bzw. Bohrerspitze).
   Ausgabe von run(): { moves, msgs, stops, contours, total, … } wie beim Fräsen – Zeiten in Sekunden.
   Angetriebene Werkzeuge: Sätze zwischen G17/G19 und G18 rechnet der Fräskern (js/pal-kern.js), siehe fraesAbschnitt().
   Solche Bewegungen tragen m.fr = { e: 17 | 19, R, c, p, q } mit Punkten p, q = [x, y, z] in der Bearbeitungsebene
   (x Radius, z Maschine; R > 0: y ist die Abwicklung auf dem Mantel mit Radius R; c Drehlage der Spindel in Grad).
   Umspannen (G30): Bewegung mit m.um = { k } – Werkstück gewendet, z neu = k − z alt; m.sp zählt die Einspannungen. */
if (typeof NC === 'undefined' && typeof module !== 'undefined') globalThis.NC = require('../nc-basis.js');
if (typeof PAL === 'undefined' && typeof module !== 'undefined') globalThis.PAL = require('../pal-kern.js');
const DREH = (() => {
  'use strict';

  const { RAD, ABORT, fmt, stripComment, satz, MFUNK } = NC;
  const GEO = NC.geo('z', 'r');
  const { P: P2, sub, add, mul, len, unit: norm, cross, dot, dist, tanAt, sideN, elLen, geoPts, offsetGeo, intersect, gekuerztOk } = GEO;
  const ADDR = new Set(['N', 'G', 'M', 'T', 'TC', 'S', 'F', 'E', 'X', 'XA', 'XI', 'Z', 'ZA', 'ZI', 'I', 'IA', 'K', 'KA', 'R', 'AO', 'O',
    'RN', 'D', 'DL', 'RR', 'AS', 'AX', 'AZ', 'AK', 'AE', 'AV', 'H', 'L', 'U', 'V', 'VB', 'DA', 'DR', 'DM', 'ET', 'EB', 'EO', 'LE', 'EP', 'RO', 'LO', 'RG', 'LG',
    'SX', 'XS', 'ZS', 'Q', 'TR', 'TL', 'TX', 'TZ', 'RP', 'AP', 'IP', 'CM', 'CR', 'DE', 'C']);
  // Adressen, die nur in den Fräsebenen G17 und G19 vorkommen, und Schlüsselwörter der Ebenenanwahl
  const ADDR_FR = ['Y', 'YA', 'YI', 'J', 'JA', 'LP', 'BP', 'AN', 'AI', 'AR', 'QM', 'BA', 'WA', 'CB', 'LZ', 'BZ', 'RZ', 'HA', 'HI', 'AL', 'W', 'OI', 'RI', 'DI', 'WI', 'FP'];
  const WOERTER = ['TURN', 'GSU', 'DRA', 'HS', 'GS'], NUR_FR = new Set(ADDR_FR);
  for (const a of ADDR_FR) ADDR.add(a);
  const tokenize = NC.zerleger({ addr: ADDR, beispiel: 'X20', wo: 'beim Drehen in dieser Version', woerter: WOERTER });
  const ang = (c, p) => Math.atan2(p.r - c.r, p.z - c.z);

  /* ---------- Werkzeuge: Form relativ zum Bezugspunkt P ----------
     Drehwerkzeuge mit Wendeplatten nach ISO 1832: Plattenform (C = Raute 80°, D = 55°, V = 35°, T = Dreieck,
     W = Trigon, S = Quadrat), Größe über den Inkreis (ic). Der Halter legt den Einstellwinkel κr fest. */
  const TOOLTYPES = {
    cnmg: { grp: 'Außendrehen', name: 'CNMG 120408 – Raute 80°, Halter PCLNR 95° (Schruppen, Plandrehen)', short: 'CNMG 80°', def: 'CNMG 120408', r: 0.8, srk: 'aussen', form: 'rhombus', w: 80, k: 95, ic: 12.7, B: 25, f: 32 },
    wnmg: { grp: 'Außendrehen', name: 'WNMG 080408 – Trigon 80°, Halter PWLNR 95° (Schruppen)', short: 'WNMG 80°', def: 'WNMG 080408', r: 0.8, srk: 'aussen', form: 'trigon', w: 80, k: 95, ic: 12.7, B: 25, f: 32 },
    snmg: { grp: 'Außendrehen', name: 'SNMG 120408 – Quadrat 90°, Halter PSBNR 75° (Längsschruppen)', short: 'SNMG 90°', def: 'SNMG 120408', r: 0.8, srk: 'aussen', form: 'square', w: 90, k: 75, ic: 12.7, B: 25, f: 22 },
    tnmg: { grp: 'Außendrehen', name: 'TNMG 160408 – Dreieck 60°, Halter MTJNR 93°', short: 'TNMG 60°', def: 'TNMG 160408', r: 0.8, srk: 'aussen', form: 'triangle', w: 60, k: 93, ic: 9.525, B: 20, f: 25 },
    dnmg: { grp: 'Außendrehen', name: 'DNMG 150608 – Raute 55°, Halter PDJNR 93° (Kopieren)', short: 'DNMG 55°', def: 'DNMG 150608', r: 0.8, srk: 'aussen', form: 'rhombus', w: 55, k: 93, ic: 12.7, B: 25, f: 32 },
    dcmt: { grp: 'Außendrehen', name: 'DCMT 11T304 – Raute 55°, Halter SDJCR 93° (Schlichten)', short: 'DCMT 55°', def: 'DCMT 11T304', r: 0.4, srk: 'aussen', form: 'rhombus', w: 55, k: 93, ic: 9.525, B: 20, f: 25 },
    vbmt: { grp: 'Außendrehen', name: 'VBMT 160404 – Raute 35°, Halter SVJBR 93° (Schlichten, Kopieren)', short: 'VBMT 35°', def: 'VBMT 160404', r: 0.4, srk: 'aussen', form: 'rhombus', w: 35, k: 93, ic: 9.525, B: 20, f: 25 },
    vnmg: { grp: 'Außendrehen', name: 'VNMG 160408 – Raute 35°, Halter MVJNR 93° (Kopieren)', short: 'VNMG 35°', def: 'VNMG 160408', r: 0.8, srk: 'aussen', form: 'rhombus', w: 35, k: 93, ic: 9.525, B: 25, f: 32 },
    ccmt_i: { grp: 'Innendrehen', name: 'CCMT 09T304 – Raute 80°, Bohrstange S16R-SCLCR 95° (ab Ø 20)', short: 'CCMT 80° innen', def: 'CCMT 09T304 innen', r: 0.4, srk: 'innen', form: 'rhombus', w: 80, k: 95, ic: 9.525, bar: 16 },
    dcmt_i: { grp: 'Innendrehen', name: 'DCMT 11T304 – Raute 55°, Bohrstange S16R-SDUCR 93° (ab Ø 20)', short: 'DCMT 55° innen', def: 'DCMT 11T304 innen', r: 0.4, srk: 'innen', form: 'rhombus', w: 55, k: 93, ic: 9.525, bar: 16 },
    tcmt_i: { grp: 'Innendrehen', name: 'TCMT 110204 – Dreieck 60°, Bohrstange S10K-STFCR 91° (ab Ø 13)', short: 'TCMT 60° innen', def: 'TCMT 110204 innen', r: 0.4, srk: 'innen', form: 'triangle', w: 60, k: 91, ic: 6.35, bar: 10 },
    stech: { grp: 'Einstechen', name: 'Einstechplatte radial außen (Halter MGEHR)', short: 'Einstechen außen', def: 'Einstechplatte', r: 0.2, stech: 'radial' },
    stech_innen: { grp: 'Einstechen', name: 'Einstechplatte radial innen (Bohrstange MGIVR)', short: 'Einstechen innen', def: 'Einstechplatte innen', r: 0.2, stech: 'innen' },
    stech_axial: { grp: 'Einstechen', name: 'Einstechplatte axial (Planeinstich, Halter MGHH)', short: 'Planeinstich', def: 'Planeinstechplatte', r: 0.2, stech: 'axial' },
    gewinde: { grp: 'Gewinde', name: '16ER AG60 – Gewindeplatte 60° außen, Halter SER', short: '16ER 60°', def: '16ER AG60', r: 0, gew: 'aussen' },
    gewinde_innen: { grp: 'Gewinde', name: '16IR AG60 – Gewindeplatte 60° innen, Bohrstange SNR', short: '16IR 60° innen', def: '16IR AG60 innen', r: 0, gew: 'innen' },
    bohrer: { grp: 'Bohren', name: 'Spiralbohrer HSS 118°', short: 'Bohrer', def: 'Spiralbohrer', r: 0, bohr: true },
    // angetriebene Werkzeuge: antr = Werkzeugart im Fräskern, w = Spitzenwinkel
    a_fraeser: { grp: 'Angetrieben', name: 'Schaftfräser, angetrieben', short: 'Schaftfräser', def: 'Schaftfräser angetrieben', r: 0, antr: 'flat', d: 10 },
    a_radius: { grp: 'Angetrieben', name: 'Radiusfräser, angetrieben', short: 'Radiusfräser', def: 'Radiusfräser angetrieben', r: 0, antr: 'ball', d: 6 },
    a_bohrer: { grp: 'Angetrieben', name: 'Spiralbohrer 118°, angetrieben', short: 'Bohrer angetr.', def: 'Spiralbohrer angetrieben', r: 0, antr: 'drill', d: 8, w: 118 },
    a_anbohrer: { grp: 'Angetrieben', name: 'NC-Anbohrer 90°, angetrieben', short: 'NC-Anbohrer', def: 'NC-Anbohrer angetrieben', r: 0, antr: 'center', d: 10, w: 90 },
    a_gewinde: { grp: 'Angetrieben', name: 'Gewindebohrer, angetrieben', short: 'Gewindebohrer', def: 'Gewindebohrer angetrieben', r: 0, antr: 'tap', d: 8 },
    a_reibahle: { grp: 'Angetrieben', name: 'Reibahle, angetrieben', short: 'Reibahle', def: 'Reibahle angetrieben', r: 0, antr: 'reamer', d: 8 }
  };
  // ältere Bezeichnungen (gespeicherte Projekte)
  const ALIAS = { aussen: 'cnmg', schlicht: 'vbmt', innen: 'dcmt_i' };
  for (const [o, n] of Object.entries(ALIAS)) Object.defineProperty(TOOLTYPES, o, { value: TOOLTYPES[n], enumerable: false });
  const DEFAULT_TOOLS = {
    1: { typ: 'cnmg', r: 0.8, name: 'CNMG 120408' },
    2: { typ: 'vbmt', r: 0.4, name: 'VBMT 160404' },
    3: { typ: 'stech', r: 0.2, b: 3, name: 'Einstechplatte 3 mm' },
    4: { typ: 'gewinde', r: 0, name: '16ER AG60' },
    5: { typ: 'bohrer', r: 0, d: 10, name: 'Spiralbohrer Ø10' },
    6: { typ: 'dcmt_i', r: 0.4, name: 'DCMT 11T304 innen' },
    7: { typ: 'stech_axial', r: 0.2, b: 3, name: 'Planeinstechplatte 3 mm' },
    8: { typ: 'bohrer', r: 0, d: 20, name: 'Spiralbohrer Ø20' },
    9: { typ: 'a_fraeser', r: 0, d: 10, name: 'Schaftfräser Ø10 angetrieben' },
    10: { typ: 'a_fraeser', r: 0, d: 6, name: 'Schaftfräser Ø6 angetrieben' },
    11: { typ: 'a_bohrer', r: 0, d: 8, name: 'Spiralbohrer Ø8 angetrieben' },
    12: { typ: 'a_bohrer', r: 0, d: 5, name: 'Spiralbohrer Ø5 angetrieben' },
    13: { typ: 'a_gewinde', r: 0, d: 6, name: 'Gewindebohrer M6 angetrieben' },
    14: { typ: 'a_anbohrer', r: 0, d: 10, name: 'NC-Anbohrer Ø10 angetrieben' }
  };
  /* Angetriebenes Werkzeug: Radius, Kegelhöhe der Spitze, halber Spitzenwinkel, Schneidenlänge */
  function antrieb(t) {
    const T = TOOLTYPES[t.typ], R = Math.max(0.25, (+t.d || T.d) / 2), halb = T.w ? Math.max(30, Math.min(170, +t.angle || T.w)) / 2 * RAD : 0;
    return { art: T.antr, R, halb, kegel: halb ? R / Math.tan(halb) : 0, L: Math.max(5, +t.L || Math.max(25, R * 6)) };
  }
  // Lage des Schneidenmittelpunkts C relativ zu P (für die Schneidenradiuskorrektur)
  function noseOff(t) {
    const r = +t.r || 0, T = TOOLTYPES[t.typ] || {};
    if (T.srk === 'innen') return P2(r, -r);
    if (T.srk === 'aussen') return P2(r, r);
    return P2(0, 0);
  }
  // Umriss einer Wendeplatte: Spitze im Ursprung, erste Kante entlang +z, gegen den Uhrzeigersinn, Inkreis ic
  function insertOutline(form, eps, ic) {
    const ext = form === 'triangle' ? [120, 120, 120] : form === 'square' ? [90, 90, 90, 90]
      : form === 'trigon' ? [100, 20, 100, 20, 100, 20] : [180 - eps, eps, 180 - eps, eps];
    // ext[0] gehört zur Spitze; Lauf beginnt an der Spitze
    const pts = [P2(0, 0)];
    let a = 0;
    for (let k = 1; k < ext.length; k++) { const q = pts[k - 1]; pts.push(P2(q.z + Math.cos(a), q.r + Math.sin(a))); a += ext[k] * Math.PI / 180; }
    // Inkreisradius = 2·Fläche / Umfang
    let A = 0; for (let k = 0; k < pts.length; k++) { const p = pts[k], q = pts[(k + 1) % pts.length]; A += p.z * q.r - q.z * p.r; }
    const sc = (ic / 2) / (Math.abs(A) / pts.length);   // Umfang = Seitenzahl (Seitenlänge 1)
    return pts.map(p => mul(p, sc));
  }
  const rot = (p, a) => P2(p.z * Math.cos(a) - p.r * Math.sin(a), p.z * Math.sin(a) + p.r * Math.cos(a));
  // Wendeplatte in Lage: Spitze, Richtungen der Haupt- (v1) und Nebenschneide (v2), Umriss (ohne Eckenradius)
  function insertPose(t) {
    const T = TOOLTYPES[t.typ] || TOOLTYPES.cnmg, r = Math.max(0, +t.r || 0), sgn = T.srk === 'innen' ? -1 : 1;
    const kr = Math.max(45, Math.min(120, +t.k || T.k)), k = kr * Math.PI / 180, w = T.w * Math.PI / 180;
    const f1 = sgn * (Math.PI - k), f2 = f1 - sgn * w;           // Winkel zur +Z-Achse
    const v1 = P2(Math.cos(f1), Math.sin(f1)), v2 = P2(Math.cos(f2), Math.sin(f2));
    const C = noseOff(t), bis = norm(add(v1, v2));
    const tip = r > 0 ? sub(C, mul(bis, r / Math.sin(w / 2))) : P2(0, 0);
    const base = sgn > 0 ? f2 : f1;                               // lokale erste Kante (Winkel 0) → base
    const out = insertOutline(T.form || 'rhombus', T.w, Math.max(3, +t.ic || T.ic || 12.7)).map(p => add(tip, rot(p, base)));
    return { T, r, sgn, v1, v2, C, tip, out, ic: Math.max(3, +t.ic || T.ic || 12.7) };
  }
  // konvexes Umrisspolygon des schneidenden Teils (gegen den Uhrzeigersinn), relativ zu P
  function toolShape(t) {
    const T = TOOLTYPES[t.typ] || TOOLTYPES.cnmg, r = Math.max(0, +t.r || 0);
    const arcPts = (c, a0, a1, n = 16) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push(P2(c.z + r * Math.cos(a), c.r + r * Math.sin(a))); } return o; };
    if (T.srk) {
      const { v1, v2, C, tip, out } = insertPose(t);
      const poly = out.slice(1);
      if (r > 0) {
        const t1 = add(tip, mul(v1, dot(sub(C, tip), v1))), t2 = add(tip, mul(v2, dot(sub(C, tip), v2)));
        const a1 = ang(C, t1); let sw = ang(C, t2) - a1;
        while (sw > Math.PI) sw -= 2 * Math.PI; while (sw < -Math.PI) sw += 2 * Math.PI;
        poly.push(...arcPts(C, a1, a1 + sw));
      } else poly.push(tip);
      return convex(poly);
    }
    if (T.stech) {
      const b = Math.max(0.5, +t.b || 3), H = Math.max(3, +t.H || 14), rr = Math.min(r, b / 2);
      const box = (z0, z1, r0, r1) => [P2(z0, r0), P2(z1, r0), P2(z1, r1), P2(z0, r1)];
      // Schneidenecken mit Radius
      const corner = (c, a0) => arcPts(c, a0, a0 + Math.PI / 2, 4);
      if (T.stech === 'axial') return convex(rr > 0 ? [...corner(P2(rr, rr), Math.PI), ...corner(P2(rr, b - rr), Math.PI / 2), P2(H, b), P2(H, 0)] : box(0, H, 0, b));
      const rad = rr > 0 ? [...corner(P2(rr, rr), Math.PI), ...corner(P2(b - rr, rr), -Math.PI / 2), P2(b, H), P2(0, H)] : box(0, b, 0, H);
      if (T.stech === 'innen') return convex(rad.map(p => P2(p.z, -p.r)));
      return convex(rad);
    }
    if (T.gew) {   // Dreieckplatte 16 mm, Profilspitze 60°
      // Profilspitze mit Flankenwinkel fl (60° metrisch, 55° Whitworth), Platte 16 mm
      const s = T.gew === 'innen' ? -1 : 1, fl = Math.max(30, Math.min(80, +t.fl || 60)) * Math.PI / 180, h = 14.3, w = h * Math.tan(fl / 2);
      return convex([P2(0, 0), P2(w, s * h), P2(-w, s * h)]);
    }
    if (T.antr) {     // Werkzeugachse längs z (Stirnfläche); für die Mantelfläche dreht die Anzeige den Umriss
      const { art, R, kegel, L } = antrieb(t);
      if (art === 'ball') return convex([...Array.from({ length: 13 }, (_, i) => { const a = Math.PI / 2 + Math.PI * i / 12; return P2(R + R * Math.cos(a), R * Math.sin(a)); }), P2(L, R), P2(L, -R)]);
      return convex([P2(0, kegel ? 0 : R), P2(0, kegel ? 0 : -R), P2(kegel, R), P2(kegel, -R), P2(kegel + L, R), P2(kegel + L, -R)]);
    }
    if (T.bohr) {
      const R = Math.max(0.5, (+t.d || 10) / 2), tipL = R / Math.tan(drillHalf(t)), Lf = Math.max(20, +t.L || Math.max(40, R * 6));
      return convex([P2(0, 0), P2(tipL, R), P2(tipL + Lf, R), P2(tipL + Lf, -R), P2(tipL, -R)]);
    }
    return [P2(0, 0)];
  }
  const drillHalf = t => Math.max(30, Math.min(160, +t.angle || 118)) / 2 * Math.PI / 180;
  function convex(pts) {
    const p = pts.map(q => [q.z, q.r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1)).map(([z, r]) => P2(z, r));
  }
  // Polygon an einer Geraden abschneiden: behalten wird die Seite, in die n zeigt
  function clipHalf(poly, a, n) {
    const out = [], d = p => (p.z - a.z) * n.z + (p.r - a.r) * n.r;
    for (let k = 0; k < poly.length; k++) {
      const p = poly[k], q = poly[(k + 1) % poly.length], dp = d(p), dq = d(q);
      if (dp >= 0) out.push(p);
      if ((dp >= 0) !== (dq >= 0)) { const t = dp / (dp - dq); out.push(P2(p.z + (q.z - p.z) * t, p.r + (q.r - p.r) * t)); }
    }
    return out;
  }
  // Halter (nur zur Darstellung): Liste von Teilen { poly, w0, w1 } – w = Lage quer zur Schnittebene
  // (Spanfläche der Platte bei w = 0, Halter darunter). Der Halter bleibt hinter beiden Schneiden.
  function holderParts(t) {
    const T = TOOLTYPES[t.typ] || {};
    if (T.srk) {
      const { v1, v2, tip, out } = insertPose(t);
      const cen = mul(out.reduce((s, p) => add(s, p), P2(0, 0)), 1 / out.length);
      const behind = (poly, v, gap) => {           // hinter der Schneide durch die Spitze in Richtung v
        let n = P2(-v.r, v.z); if (dot(n, sub(cen, tip)) < 0) n = mul(n, -1);
        return clipHalf(poly, add(tip, mul(n, gap)), n);
      };
      const inset = out.slice(1).map(p => add(p, mul(norm(sub(cen, p)), 0.9)));
      const parts = [];
      if (T.srk === 'aussen') {
        const B = T.B || 25, z0 = tip.z + (T.f || B + 7) - B, rs = tip.r + 3.5;   // Schaft B × B, Maß f bis zur Spitze
        // Schaft endet kurz über der Schneidecke; dazwischen trägt der Kopf die Platte
        let head = convex([...inset, P2(z0, rs), P2(z0 + B, rs), P2(z0 + B, rs + 30), P2(z0, rs + 30)]);
        head = behind(behind(head, v1, 0.6), v2, 0.6);
        parts.push({ poly: head, w0: -B, w1: -1.2 });
        parts.push({ poly: [P2(z0, rs + 30), P2(z0 + B, rs + 30), P2(z0 + B, rs + 110), P2(z0, rs + 110)], w0: -B, w1: -1.2, shank: true });
      } else {
        const D = T.bar || 16, rt = tip.r - 1, rb = rt - D;
        let head = convex([...inset, P2(tip.z + 4, rt), P2(tip.z + 4, rb), P2(tip.z + D * 1.4, rb), P2(tip.z + D * 1.4, rt)]);
        head = behind(behind(head, v1, 0.8), v2, 0.8);
        parts.push({ poly: head, w0: -D * 0.5, w1: -1.2 });
        parts.push({ poly: [P2(tip.z + D * 1.4, rb), P2(tip.z + D * 1.4 + 110, rb), P2(tip.z + D * 1.4 + 110, rt), P2(tip.z + D * 1.4, rt)], bar: { rc: (rt + rb) / 2, R: D / 2 }, w0: -D / 2, w1: D / 2 });
      }
      return parts;
    }
    if (T.stech) {
      const b = +t.b || 3, bl = Math.max(0.4, b - 0.4), o = (b - bl) / 2, Hs = Math.max(3, +t.H || 14), Hb = Hs + 12;
      if (T.stech === 'axial') return [{ poly: [P2(Hs, o), P2(Hb + 4, o), P2(Hb + 4, o + bl), P2(Hs, o + bl)], w0: -6, w1: -1 }, { poly: [P2(Hb + 4, -14), P2(Hb + 94, -14), P2(Hb + 94, b + 8), P2(Hb + 4, b + 8)], w0: -20, w1: -1, shank: true }];
      if (T.stech === 'innen') return [{ poly: [P2(o, -Hs), P2(o + bl, -Hs), P2(o + bl, -Hs - 6), P2(o, -Hs - 6)], w0: -5, w1: -1 }, { poly: [P2(o - 1, -Hs - 6), P2(110, -Hs - 6), P2(110, -Hs - 18), P2(o - 1, -Hs - 18)], bar: { rc: -Hs - 12, R: 6 }, w0: -6, w1: 6 }];
      return [{ poly: [P2(o, Hs), P2(o + bl, Hs), P2(o + bl, Hb), P2(o, Hb)], w0: -6, w1: -1 }, { poly: [P2(-1, Hb), P2(19, Hb), P2(19, Hb + 94), P2(-1, Hb + 94)], w0: -20, w1: -1, shank: true }];
    }
    if (T.gew) {
      const s = T.gew === 'innen' ? -1 : 1, a = 16.5, h = 14.3;
      // Plattensitz hinter den Flanken, dann Schaft / Bohrstange
      const seat = [P2(-a / 2 + 1.6, s * (h - 2.5)), P2(a / 2 - 1.6, s * (h - 2.5)), P2(a / 2 + 2, s * (h + 3)), P2(-a / 2 - 2, s * (h + 3))];
      if (s < 0) return [{ poly: seat, w0: -6, w1: -1.2 }, { poly: [P2(-4, -h - 3), P2(110, -h - 3), P2(110, -h - 15), P2(-4, -h - 15)], bar: { rc: -h - 9, R: 6 }, w0: -6, w1: 6 }];
      return [{ poly: seat, w0: -12, w1: -1.2 }, { poly: [P2(-a / 2 - 2, h + 3), P2(-a / 2 + 18, h + 3), P2(-a / 2 + 18, h + 95), P2(-a / 2 - 2, h + 95)], w0: -20, w1: -1.2, shank: true }];
    }
    if (T.antr) { const { R, kegel, L } = antrieb(t), a = kegel + L, Rh = R + 7; return [{ poly: [P2(a, -Rh), P2(a + 40, -Rh), P2(a + 40, Rh), P2(a, Rh)], bar: { rc: 0, R: Rh }, w0: -Rh, w1: Rh }]; }
    if (T.bohr) { const R = (+t.d || 10) / 2, L0 = R / Math.tan(drillHalf(t)) + Math.max(20, +t.L || Math.max(40, R * 6)); return [{ poly: [P2(L0, -R - 4), P2(L0 + 45, -R - 4), P2(L0 + 45, R + 4), P2(L0, R + 4)], bar: { rc: 0, R: R + 4 }, w0: -R - 4, w1: R + 4 }]; }
    return [];
  }
  // Umriss des Halters in der Schnittebene (für 2D)
  function holderShape(t) { const p = holderParts(t); return p.length ? convex(p.flatMap(x => x.poly)) : []; }

  /* ---------- Freistichformen (G85) ----------
     Eckpunkte vom Zylinder (Radius Rc) über den Freistichgrund zur Planschulter bei za; rn: Radius in der Ecke am Grund.
     sg = 1 außen (Freistich nach innen), −1 innen (Freistich nach außen) */
  function freistich(W, H, Rc, za, sg) {
    const SX = W.SX || 0;                         // Schleifaufmaß: der Freistich wird um SX tiefer, damit er nach dem Schleifen bleibt
    if (H === 1) {                                // DIN 76 Gewindefreistich: Tiefe I, Breite K, Flanke 30°
      const t = W.I + SX, rn = 0.7 * W.I;
      return { rn, pts: [P2(za + W.K, Rc), P2(za + W.K - t / Math.tan(30 * RAD), Rc - sg * t), P2(za, Rc - sg * t), P2(za, Rc - sg * (t - rn - 0.01))] };
    }
    // DIN 509 Form E (H2) und F (H3): Radius × Tiefe und Breite nach dem Durchmesser
    const [rn, t1, f, t2] = 2 * Rc <= 18 ? [0.6, 0.2, 2, 0.1] : 2 * Rc <= 80 ? [0.6, 0.3, 2.5, 0.2] : [1, 0.4, 4, 0.3];
    const t = t1 + SX, za2 = za - (H === 3 ? t2 + SX : 0), hoch = H === 3 ? (za - za2) / Math.tan(8 * RAD) : t1 + SX;
    return { rn, pts: [P2(za + f + SX / Math.tan(15 * RAD), Rc), P2(za + f - t1 / Math.tan(15 * RAD), Rc - sg * t), P2(za2, Rc - sg * t), P2(za, Rc - sg * (t - Math.max(hoch, rn + 0.01)))] };
  }

  /* ---------- Interpreter ---------- */
  const VRAPID = 8000;            // Eilgang mm/min
  const NMAX = 4500;              // Höchstdrehzahl der Maschine
  const NICHT = {                 // bekannte, hier nicht umgesetzte Funktionen mit Begründung
    32: 'Gewindebohrzyklus',
    51: 'Nullpunkt setzen', 61: 'Konturzug mit Geraden', 62: 'Konturzug mit Kreisbögen', 63: 'Konturzug mit Kreisbögen', 83: 'Konturparalleler Schruppzyklus', 87: 'Radialer Konturstechzyklus', 89: 'Axialer Konturstechzyklus'
  };
  /* Adressen mit Längen (bzw. Vorschub je Länge), die bei G70 von Zoll in mm umgerechnet werden */
  const INCH = ['X', 'Z', 'XA', 'ZA', 'XI', 'ZI', 'I', 'K', 'IA', 'KA', 'R', 'RN', 'D', 'DL', 'RR', 'F', 'E', 'AX', 'AZ', 'AK', 'V', 'VB', 'DA', 'DR', 'DM', 'ET', 'EB', 'EO', 'RO', 'LO', 'RG', 'LG', 'SX', 'XS', 'ZS', 'TR', 'TL', 'TX', 'TZ', 'RP', 'DE'];
  const NUR_EBENE = { 72: 'Rechtecktasche', 73: 'Kreistasche', 74: 'Nut', 75: 'Kreisbogennut', 76: 'Lochreihe', 77: 'Lochkreis', 79: 'Zyklusaufruf' };
  const EXTRA_M = [10, 11, 63];           // nur beim Drehen: Reitstockpinole, Einspannrichtung beim Umspannen

  /* Drehzahl in 1/min beim Radius r (S: Zustand oder Bewegung mit spin, g96, S, Svc, nmax) */
  function drehzahl(S, r) {
    if (!S.spin) return 0;
    let n = S.S;
    if (S.g96) { n = 1000 * S.Svc / (Math.PI * Math.max(0.5, 2 * Math.abs(r))); if (S.nmax > 0) n = Math.min(n, S.nmax); }
    return Math.max(0, Math.min(n, NMAX));
  }

  /* Konturzug für einen Zyklus versetzen: um d zur Seite side (41 links, 42 rechts), dazu die Aufmaße az und ar in Richtung
     vom Werkstoff weg. Elemente, die der Versatz ganz aufzehrt (enge Innenradien, kurze Absätze), entfallen. */
  function versetzen(els, d, side, az = 0, ar = 0) {
    const schub = n => P2(Math.abs(n.z) > 1e-6 ? Math.sign(n.z) * az : 0, Math.abs(n.r) > 1e-6 ? Math.sign(n.r) * ar : 0);
    let L = [], entfallen = 0;
    for (const e of els) {
      if (elLen(e) < 1e-9) continue;
      let o; try { o = offsetGeo(e, d, side, ''); } catch (er) { entfallen++; continue; }
      const m = e.type === 'line' ? tanAt(e) : norm(add(tanAt(e, false), tanAt(e, true))), v = schub(sideN(len(m) > 0.5 ? m : tanAt(e), side));
      L.push({ e, o: { ...o, s: add(o.s, v), e: add(o.e, v), ...(o.c ? { c: add(o.c, v) } : {}) } });
    }
    for (;;) {
      const out = L.map(x => ({ ...x.o })), zwischen = [];
      for (let k = 0; k + 1 < out.length; k++) {
        const a = out[k], b = out[k + 1], e1 = L[k].e, e2 = L[k + 1].e;
        if (dist(a.e, b.s) < 1e-7) continue;
        const t1 = tanAt(e1, true), t2 = tanAt(e2, false), cr = cross(t1, t2), nachbar = dist(e1.e, e2.s) < 1e-6;
        if (nachbar && (side === 42 ? cr > -1e-9 : cr < 1e-9)) {
          // Außenecke: Bogen um den Eckpunkt, mit Aufmaß über Geraden angeschlossen
          const n1 = sideN(t1, side), n2 = sideN(t2, side), v1 = schub(n1), v2 = schub(n2);
          const c = add(e1.e, P2(v1.z || v2.z, v1.r || v2.r)), p = add(c, mul(n1, d)), q = add(c, mul(n2, d)), dir = side === 42 ? 3 : 2;
          zwischen[k] = [{ type: 'line', kind: 'G1', s: a.e, e: p }, ...(d > 1e-9 && Math.abs(cr) > 1e-9 ? [{ type: 'arc', kind: 'G' + dir, s: p, e: q, c, R: d, dir }] : [{ type: 'line', kind: 'G1', s: p, e: q }]), { type: 'line', kind: 'G1', s: q, e: b.s }].filter(g => dist(g.s, g.e) > 1e-7);
        } else {
          const X = intersect(a, b, nachbar ? e1.e : mul(add(e1.e, e2.s), 0.5));
          if (X) { a.e = X; b.s = X; } else zwischen[k] = [{ type: 'line', kind: 'G1', s: a.e, e: b.s }];
        }
      }
      const weg = L.length > 1 ? out.findIndex((g, k) => !gekuerztOk(g, L[k].o)) : -1;
      if (weg < 0) return { els: out.flatMap((g, k) => [g, ...(zwischen[k] || [])]), entfallen };
      L.splice(weg, 1); entfallen++;
    }
  }
  /* Elementliste als eine Punktfolge */
  const zugPts = els => els.flatMap((e, i) => (i ? geoPts(e).slice(1) : geoPts(e)));
  const umkehren = els => els.slice().reverse().map(e => ({ ...e, s: e.e, e: e.s, dir: e.dir && 5 - e.dir }));

  function run(program, cfg = {}) {
    const tools = cfg.tools || DEFAULT_TOOLS;
    const st = cfg.stock || { D: 50, L: 100, di: 0, E: 30, planz: 1 };
    const { msgs, msg, fail } = NC.meldungen();
    const lines = String(program || '').split(/\r?\n/);
    const moves = [], contours = [], stops = [], used = new Set(), executed = new Set();
    let ended = false, aborted = false, lastLine = null, t = 0;
    const prog = NC.ablauf(lines, { satz: block, msg, fail });

    // Maschine / Nullpunkte (z-Werte in Maschinenkoordinaten)
    let A = st.L - st.E;                       // Auskraglänge
    let wz = A - (st.planz || 0);              // Werkstücknullpunkt G54: fertige Planfläche
    const ZERO = { 54: wz }; for (const g of [55, 56, 57]) ZERO[g] = wz + ((cfg.zero || {})[g] || 0);
    const WWP = cfg.wwp || { x: 160, z: 150 };   // Werkzeugwechselpunkt (Durchmesser, z ab W)
    const wz0 = wz, home = P2(WWP.z + wz, WWP.x / 2);

    const s = {
      pos: P2(home.z, home.r), mot: 1, implicitG1: true, abs: true, g95: true, g96: false, S: 0, Svc: 0, F: 0, E: 0, nmax: 0, spin: 0, cool: false,
      T: 0, srk: 40, zero: null, shift: P2(0, 0), inch: false, cap: null,
      pin: false, sp: 0, TR: 0, TL: 0, TX: 0, TZ: 0
    };
    const curTool = () => tools[s.T];
    const typ = tl => TOOLTYPES[tl.typ] || {};
    const W0 = () => P2((s.zero === null ? 0 : ZERO[s.zero]) + s.shift.z, s.shift.r);
    const toW = p => sub(p, W0()), fromW = p => add(p, W0());
    /* Zustand beim Lesen des Satzes – gilt für dessen Bewegung, auch wenn sie erst später ausgegeben wird */
    const snap = () => ({ T: s.T, F: s.F, E: s.E, S: s.S, Svc: s.Svc, nmax: s.nmax, spin: s.spin, cool: s.cool, g95: s.g95, g96: s.g96, srk: s.srk, TR: s.TR, pin: s.pin });

    /* eine Bewegung des Bezugspunkts P (Maschinenkoordinaten). o: S Zustand, fein (Vorschub E), dwell (s), pitch (Steigung), cycle */
    function addMove(a, b, kind, line, o = {}) {
      // TX, TZ und TL verändern die Werkzeugkorrektur: das Werkzeug steht überall um diesen Betrag weiter weg
      const tl = curTool(), kz = s.TZ + (tl && typ(tl).bohr ? s.TL : 0), kr = s.TX * (tl && (typ(tl).srk === 'innen' || typ(tl).stech === 'innen' || typ(tl).gew === 'innen') ? -1 : 1);
      if (kz || kr) { a = P2(a.z + kz, a.r + kr); b = P2(b.z + kz, b.r + kr); }
      const L = dist(a, b), S = o.S || snap();
      if (L < 1e-9 && !o.dwell) return;
      const rm = (a.r + b.r) / 2, n = drehzahl(S, rm);
      let vf = VRAPID, dur;
      if (o.dwell) { vf = 0; dur = o.dwell; }
      else if (kind === 'G0') dur = L / vf * 60;
      else {
        const f = o.pitch || (o.fein && S.E > 0 ? S.E : S.F), jeU = o.pitch || S.g95;
        if (!(f > 0)) fail(line, 'Kein Vorschub programmiert – F fehlt (z. B. F0.2 für 0,2 mm pro Umdrehung).');
        if (jeU && !S.spin) fail(line, 'Vorschub pro Umdrehung (G95) bei stehender Spindel – erst die Spindel mit M3 oder M4 einschalten.');
        if (jeU && !(n > 0)) fail(line, S.g96 ? 'Drehzahl 0: Schnittgeschwindigkeit S zu G96 fehlt (z. B. G96 S180).' : 'Drehzahl 0: S fehlt (z. B. G97 S1000 oder G96 S180).');
        vf = jeU ? f * n : f;
        // G96: Drehzahl und Vorschub ändern sich entlang der Bahn
        if (jeU && S.g96 && Math.abs(a.r - b.r) > 0.01) { let sum = 0; for (let k = 0; k < 20; k++) sum += 1 / drehzahl(S, a.r + (b.r - a.r) * (k + 0.5) / 20); dur = L * 60 * sum / 20 / f; }
        else dur = L / vf * 60;
      }
      moves.push({
        a: P2(a.z, a.r), b: P2(b.z, b.r), kind, line, tool: S.T, t0: t, t1: t + dur, dur, n: Math.round(n), vf: Math.round(vf),
        spin: S.spin, cool: S.cool, F: S.F, S: S.S, g95: S.g95, g96: S.g96, Svc: S.Svc, nmax: S.nmax, srk: S.srk,
        pitch: o.pitch || 0, cycle: o.cycle || '', pin: S.pin, sp: s.sp, wz, w0: s.sp ? W0().z : wz
      });
      t += dur;
      if (kind !== 'G0' && S.T) used.add(S.T);
    }

    /* ---- Kontur: Übergänge RN, Schneidenradiuskorrektur, An- und Abfahren (js/nc-basis.js) ---- */
    const kontur = GEO.kontur({
      msg, fail, name: 'Schneidenradiuskorrektur', radiusName: 'Schneidenradius', warten: true,
      radius: act => Math.max(0, (+(tools[act.snap.T] || {}).r || 0) + (act.snap.TR || 0)),      // TR: konturparalleles Aufmaß
      versatz: act => noseOff(tools[act.snap.T] || {}),
      kontur: k => { k.sp = s.sp; contours.push(k); schneidePruefen(k); },
      setPos: p => { s.pos = p; },
      halt: ln => stops.push({ t, line: ln }),
      emit: (g, off) => {
        const kind = g.type === 'arc' ? 'G' + g.dir : g.kind, pts = geoPts(g).map(p => sub(p, off));
        for (let k = 1; k < pts.length; k++) addMove(pts[k - 1], pts[k], kind, g.line, { S: g.snap, fein: g.uebergang });
        const ende = pts[pts.length - 1];
        for (const ln of g.stops || []) stops.push({ t, line: ln });
        if (g.dwell) addMove(ende, ende, 'G4', g.line, { S: g.snap, dwell: g.dwell });
      }
    });
    const abschliessen = (ln, was) => kontur.abschliessen(s.srk, ln, was);

    /* Passt die Wendeplatte an die Kontur? Zeigt eine Schneide in den Werkstoff neben dem Berührpunkt, wird die Kontur verletzt
       (fallende Kontur steiler als die Nebenschneide, Planschulter bei zu kleinem Einstellwinkel). */
    function schneidePruefen(k) {
      const tl = curTool(); if (!tl || !typ(tl).srk) return;
      const { v1, v2 } = insertPose(tl);
      let wm = 0.02, wo = null;                                  // Sinus des Winkels, um den die Schneide eindringt
      for (const e of k.els) for (let i = 1; !e.frei && i < e.pts.length; i++) {
        if (dist(e.pts[i - 1], e.pts[i]) < 1e-9) continue;
        const n = sideN(norm(sub(e.pts[i], e.pts[i - 1])), k.side), w = -Math.min(dot(v1, n), dot(v2, n));
        if (w > wm) { wm = w; wo = e.line; }
      }
      if (wo !== null) msg('warn', wo, `Die Kontur ist hier ${fmt(Math.asin(Math.min(1, wm)) / RAD, 0)}° steiler, als es die Schneiden von T${s.T} (${typ(tl).short}) zulassen – die Platte verletzt die Kontur. Ein Werkzeug mit spitzerer Platte (z. B. VBMT 35°) oder größerem Einstellwinkel verwenden.`, 'platte' + k.line);
    }

    /* Zielpunkt aus X/XA/XI, Z/ZA/ZI (Werkstückkoordinaten, X als Durchmesser, inkremental als Radiusmaß) */
    const geg = (W, a) => ['', 'A', 'I'].some(k => W[a + k] !== undefined);
    function ziel(W, ln) {
      const p = toW(s.pos);
      for (const [U, ax, k] of [['X', 'r', 0.5], ['Z', 'z', 1]]) {
        const n = [U, U + 'A', U + 'I'].filter(a => W[a] !== undefined);
        if (n.length > 1) fail(ln, `${n.join(' und ')} widersprechen sich – nur eine Angabe pro Achse.`);
        if (W[U + 'A'] !== undefined) p[ax] = W[U + 'A'] * k;
        else if (W[U + 'I'] !== undefined) p[ax] += W[U + 'I'];
        else if (W[U] !== undefined) p[ax] = s.abs ? W[U] * k : p[ax] + W[U];
      }
      return p;
    }

    /* ================= Zyklen ================= */
    function werkzeugFuer(ln, art, was) {
      const tl = curTool();
      if (!tl) fail(ln, `${was}: Kein Werkzeug eingewechselt – vorher T… aufrufen.`);
      if (!typ(tl)[art]) msg('warn', ln, `${was}: Werkzeug T${s.T} (${typ(tl).short || tl.typ}) ist dafür ungeeignet.`, 'tk' + ln);
      return tl;
    }
    const fahrer = (ln, cycle) => (p, kind, o = {}) => { addMove(s.pos, p, kind, ln, { cycle, ...o }); s.pos = P2(p.z, p.r); };

    /* G81 Längs- / G82 Planschruppzyklus. Beide laufen über dieselbe Rechnung in (w, h): w Schnittrichtung (Schnitte laufen
       zu kleineren w), h Höhe über dem Werkstoff (Zustellung zu kleineren h). */
    function schruppen(cap) {
      const { W, line: ln, plan } = cap, name = plan ? 'G82' : 'G81';
      if (!cap.els.length) fail(ln, `${name}: Keine Kontur zwischen Zyklusaufruf und G80.`);
      const tl = werkzeugFuer(ln, 'srk', plan ? 'G82 Planschruppen' : 'G81 Längsschruppen');
      const r = Math.max(0, +tl.r || 0), off = noseOff(tl), innen = typ(tl).srk === 'innen', D = W.D;
      const H = W.H === undefined ? 2 : W.H;
      if (![1, 2, 3, 4, 24].includes(H)) fail(ln, `${name}: H${fmt(H)} gibt es nicht – H1, H2, H3 Schruppen, H4 Schlichten, H24 Schruppen und Schlichten.`);
      if (H !== 4 && !(D > 0)) fail(ln, `${name}: Zustellung D fehlt (z. B. D2).`);
      const ohne = ['AE', 'AS', 'AV', 'O', 'Q', 'V'].filter(k => W[k] !== undefined);
      if (ohne.length) msg('info', ln, `${name}: ${ohne.join(', ')} ${ohne.length > 1 ? 'werden' : 'wird'} im Simulator nicht ausgewertet.`, 'schr' + ln);

      const sg = innen ? -1 : 1;
      const wh = plan ? p => ({ w: sg * p.r, h: p.z }) : p => ({ w: p.z, h: sg * p.r });
      const zr = plan ? q => P2(q.h, sg * q.w) : q => P2(q.w, sg * q.h);
      let els = GEO.uebergaenge(cap.els.map(e => ({ ...e })), { msg, fail });
      const anzeige = { r: 0, line: ln, els: els.map(e => ({ line: e.line, pts: geoPts(e), frei: e.frei })) };
      // Schnittrichtung: die Kontur wird zu kleineren w durchlaufen
      const a0 = wh(els[0].s), a1 = wh(els[els.length - 1].e), rueck = a1.w > a0.w;
      if (rueck) els = umkehren(els);
      const side = plan === innen ? 42 : 41;                       // Werkzeug auf der Seite größerer h
      anzeige.side = rueck ? 83 - side : side;
      anzeige.sp = s.sp; contours.push(anzeige); schneidePruefen(anzeige);
      const AK = W.AK || 0, bahn = (d, az, ar) => {
        const v = versetzen(els, d, side, az, ar);
        if (v.entfallen) msg('info', ln, `${name}: ${v.entfallen > 1 ? v.entfallen + ' Konturelemente sind' : 'Ein Konturelement ist'} für den Schneidenradius ${fmt(r)} mm zu eng – dort bleibt etwas Werkstoff stehen.`, 'eng' + ln);
        return zugPts(v.els).map(p => wh(sub(p, off)));
      };
      const roh = bahn(r + AK, W.AZ || 0, (W.AX || 0) / 2), P0 = wh(s.pos);
      const fahre = fahrer(ln, name), nach = (w, h, kind, o) => fahre(zr({ w, h }), kind, o);
      const heben = 1;

      if (H !== 4) {
        // Kontur nach vorn bis zum Startpunkt verlängern
        const K = roh[0].w < P0.w - 1e-9 ? [{ w: P0.w, h: roh[0].h }, ...roh] : roh, hMin = Math.min(...K.map(q => q.h));
        if (hMin > P0.h - 1e-6) msg('warn', ln, `${name}: Der Startpunkt liegt nicht über der Kontur – es gibt nichts zu zerspanen. Vor dem Zyklus z. B. auf den Rohteildurchmesser fahren.`, 'schr0' + ln);
        let oben = P0.h, n = 0;
        while (oben > hMin + 1e-6 && n++ < 2000) {
          const h = Math.max(hMin, oben - D);
          // Bahnstücke dieser Ebene: überall dort, wo die Kontur unter der vorigen Ebene liegt, nie tiefer als h
          for (const st of ebene(K, h, oben)) {
            let q = st;
            if (H === 1 || H === 3) {                              // ohne Auswinkeln: am letzten Punkt auf Schnitttiefe abheben
              let k = q.length - 1; while (k > 0 && q[k].h > h + 1e-6) k--;
              if (q[k].h > h + 1e-6) continue;
              q = q.slice(0, k + 1);
            }
            const vorn = q[0].w >= P0.w - 1e-6;                    // erstes Stück beginnt vor dem Werkstück, weitere tauchen ein
            if (!vorn) nach(q[0].w, P0.h, 'G0'); else if (wh(s.pos).w < P0.w - 1e-6) nach(P0.w, wh(s.pos).h, 'G0');      // erst längs vor das Werkstück, dann zustellen
            nach(q[0].w, vorn ? q[0].h : Math.min(P0.h, oben + 0.2), 'G0');
            for (let k = vorn ? 1 : 0; k < q.length; k++) nach(q[k].w, q[k].h, 'G1', W.E > 0 && !vorn && (!k || q[k].h < q[k - 1].h - 1e-9) ? { S: { ...snap(), F: W.E } } : {});
            const e = q[q.length - 1];
            nach(e.w + heben, e.h + heben, 'G1');
            if (vorn) nach(P0.w, wh(s.pos).h, 'G0'); else nach(wh(s.pos).w, P0.h, 'G0');
          }
          oben = h;
        }
      }
      if (H !== 1 && H !== 2) {                                    // Konturschnitt: H3 mit Aufmaß, H4/H24 auf Fertigmaß
        let q = H === 3 ? roh : bahn(r, 0, 0);
        if (rueck) q = q.slice().reverse();
        nach(wh(s.pos).w, Math.max(P0.h, q[0].h), 'G0');
        nach(q[0].w, Math.max(P0.h, q[0].h), 'G0');
        nach(q[0].w, q[0].h, 'G0');
        for (let k = 1; k < q.length; k++) nach(q[k].w, q[k].h, 'G1', { fein: H !== 3 });
        const e = q[q.length - 1];
        nach(e.w + heben, e.h + heben, 'G1');
      }
      nach(wh(s.pos).w, Math.max(P0.h, wh(s.pos).h), 'G0');
      nach(P0.w, P0.h, 'G0');
    }
    /* Teile des Linienzugs K, die unter der Höhe oben liegen, nach unten begrenzt auf h (Schnittebene) */
    function ebene(K, h, oben) {
      const out = []; let cur = null;
      const setze = q => {
        const l = cur[cur.length - 1], v = cur[cur.length - 2];
        if (l && Math.abs(l.w - q.w) < 1e-9 && Math.abs(l.h - q.h) < 1e-9) return;
        if (l && v && Math.abs(l.h - q.h) < 1e-9 && Math.abs(l.h - v.h) < 1e-9) { if (q.w < l.w) l.w = q.w; return; }   // gerade weiter
        cur.push(q);
      };
      const grenze = oben - 1e-9;
      for (let i = 0; i < K.length; i++) {
        const b = K[i], a = K[i - 1];
        const teil = [];
        if (a && Math.abs(a.h - b.h) > 1e-12) {
          for (const g of [grenze, h]) { const f = (g - a.h) / (b.h - a.h); if (f > 0 && f < 1) teil.push({ w: a.w + (b.w - a.w) * f, h: g, f }); }
          teil.sort((p, q) => p.f - q.f);
        }
        for (const q of [...teil, b]) {
          const drin = q.h <= grenze + 1e-12;
          if (drin) { if (!cur) out.push(cur = []); setze({ w: q.w, h: Math.max(h, q.h) }); }
          else cur = null;
        }
        // Übergang nach oben beendet das Stück, auch wenn der Schnittpunkt der letzte Punkt darin war
        if (b.h > grenze) cur = null;
      }
      return out.filter(q => q.length > 1);
    }

    /* G84 Bohrzyklus: Spanbrechen/Entspanen auf der Drehmitte */
    function bohren(W, ln) {
      werkzeugFuer(ln, 'bohr', 'G84 Bohren');
      const z0 = s.pos.z, r = s.pos.r, fahre = fahrer(ln, 'G84'), nach = (z, kind) => fahre(P2(z, r), kind);
      if (Math.abs(r) > 0.01) msg('warn', ln, `G84: Der Bohrer steht nicht in der Drehmitte (X${fmt(2 * toW(s.pos).r)}) – vorher G0 X0 fahren.`, 'g84x' + ln);
      if (W.ZA === undefined && W.ZI === undefined) fail(ln, 'G84: Bohrtiefe ZA oder ZI fehlt.');
      const zb = W.ZA !== undefined ? fromW(P2(W.ZA, 0)).z : z0 - Math.abs(W.ZI);
      if (zb >= z0) fail(ln, 'G84: Die Bohrtiefe liegt nicht vor dem Startpunkt (ZA kleiner als die aktuelle Z-Position wählen).');
      const VB = W.VB > 0 ? W.VB : 1, DR = W.DR || 0;
      let z = z0 - (W.V > 0 ? W.V : 0), D = W.D > 0 ? W.D : z - zb;   // V: Abstand Startpunkt – Werkstück, zählt nicht zur ersten Zustellung
      const DM = W.DM > 0 ? Math.min(W.DM, D) : 0.1 * D;
      for (let k = 0; z > zb + 1e-9; k++) {
        if (k) { nach(z0, 'G0'); nach(Math.min(z0, z + VB), 'G0'); }
        z = Math.max(zb, z - (k === 0 && W.DA > 0 ? W.DA : D));
        nach(z, 'G1');
        if (k || !(W.DA > 0)) D = Math.max(DM, D - DR);
      }
      if (W.U > 0) addMove(s.pos, s.pos, 'G4', ln, { dwell: W.U, cycle: 'G84' });
      nach(z0, 'G0');
    }

    /* G86 radialer / G88 axialer Einstichzyklus. Gerechnet wird in (z = Breitenrichtung u, r = Höhe h über der Öffnung);
       u zeigt nach +Z (G86) bzw. +X (G88), der Einstich liegt bei h < 0. */
    function einstechen(W, ln, axial) {
      const name = axial ? 'G88' : 'G86', tl = werkzeugFuer(ln, 'stech', axial ? 'G88 Axialeinstich' : 'G86 Radialeinstich'), T = typ(tl);
      const b = Math.max(0.1, +tl.b || 3), re = Math.min(Math.max(0, +tl.r || 0), b / 2 - 1e-3);
      if (!geg(W, 'X') || !geg(W, 'Z')) fail(ln, `${name}: Lage des Einstichs fehlt (XA und ZA).`);
      if (!(W.ET > 0)) fail(ln, `${name}: Einstichtiefe ET fehlt.`);
      if (!(W.EB > 0) && !(W.EO > 0)) fail(ln, `${name}: Einstichbreite EB (am Grund) oder EO (an der Öffnung) fehlt.`);
      const q = ziel(W, ln), ET = W.ET, AS = W.AS || 0, AE = W.AE || 0;
      if (AS < 0 || AE < 0 || AS >= 80 || AE >= 80) fail(ln, `${name}: Flankenwinkel AS und AE müssen zwischen 0° und 80° liegen.`);
      const da = ET * Math.tan(AS * RAD), de = ET * Math.tan(AE * RAD), EO = W.EB > 0 ? W.EB + da + de : W.EO, EB = EO - da - de;
      if (EB <= 0) fail(ln, 'Einstich: Die Breite am Grund wird bei diesen Flankenwinkeln kleiner als 0.');
      if (W.EB > 0 && W.EO > 0 && Math.abs(W.EO - EO) > 0.01) msg('warn', ln, `${name}: EB, EO und die Flankenwinkel passen nicht zusammen – gerechnet wird mit EB${fmt(EB)} (EO wäre ${fmt(EO)}).`, 'ebeo' + ln);
      if (b > EB + 1e-6) fail(ln, `Einstich: Die Breite am Grund (${fmt(EB)} mm) ist kleiner als die Werkzeugbreite (${fmt(b)} mm).`);
      const innen = !axial && (W.LE === 2 || (W.LE === undefined && T.stech === 'innen'));
      if (axial && T.stech !== 'axial') msg('warn', ln, 'G88 braucht einen Planeinstechmeißel (axial).', 'g88t' + ln);
      if (!axial && T.stech === 'axial') msg('warn', ln, 'G86 braucht einen radialen Einstechmeißel.', 'g86t' + ln);
      if (!axial && T.stech !== 'axial' && innen !== (T.stech === 'innen')) msg('warn', ln, innen ? 'LE2 (Inneneinstich) braucht einen Inneneinstechmeißel.' : 'Mit einem Inneneinstechmeißel LE2 (innen) programmieren.', 'le' + ln);
      // Ecken: Öffnung +/−, Grund −/+ ; Bezugspunkt EP 1–6
      const o1 = P2(0, 0), g1 = P2(-da, -ET), g2 = P2(-da - EB, -ET), o2 = P2(-EO, 0);
      const ref = { 1: o1, 2: o2, 3: g2, 4: g1, 5: P2(-EO / 2, 0), 6: P2((g1.z + g2.z) / 2, -ET) }[W.EP === undefined ? 1 : W.EP];
      if (!ref) fail(ln, 'Einstich: EP muss zwischen 1 und 6 liegen.');
      const zuM = p => { const u = p.z - ref.z, h = p.r - ref.r; return fromW(axial ? P2(q.z + h, q.r + u) : P2(q.z + u, innen ? q.r - h : q.r + h)); };
      // Profil mit Fasen und Radien (RO/LO an der Öffnung, RG/LG am Grund; + Radius, − Fase)
      const rand = 1 + Math.max(Math.abs(W.RO || 0), Math.abs(W.LO || 0)) * 2;
      const el = (p1, p2, rn) => ({ type: 'line', kind: 'G1', s: { ...p1 }, e: { ...p2 }, rn: rn || 0, line: ln, stops: [], dwell: 0 });
      const profil = GEO.uebergaenge([el(P2(rand, 0), o1, W.RO), el(o1, g1, W.RG), el(g1, g2, W.LG), el(g2, o2, W.LO), el(o2, P2(-EO - rand, 0), 0)], { msg, fail });
      const zug = zugPts(profil);
      contours.push({ side: 40, r: 0, line: ln, sp: s.sp, els: [{ line: ln, pts: zug.slice(1, -1).map(zuM) }] });

      const V = W.V > 0 ? W.V : 1, D = W.D > 0 ? W.D : 0, H = W.H === undefined ? 0 : W.H;
      if (![0, 1, 2, 4, 14, 24].includes(H)) fail(ln, `${name}: H${fmt(H)} gibt es nicht – H1 vorstechen, H4 schlichten, H14 beides.`);
      if (H === 2 || H === 24) msg('info', ln, `${name}: Stechdrehen (H${H}) wird in CNC-Lab wie H${H === 2 ? 1 : 14} mit einzelnen Einstichen gerechnet.`, 'stdr' + ln);
      const schlicht = H === 14 || H === 24 || H === 4 || (!H && ['RO', 'LO', 'RG', 'LG', 'AS', 'AE', 'AK'].some(k => W[k])), AK = Math.max(0, W.AK || 0);
      const fahre = fahrer(ln, name), start = P2(s.pos.z, s.pos.r);
      const nach = (u, h, kind, o) => fahre(zuM(P2(u, h)), kind, o);      // Bezugspunkt: Schneidenecke auf der Seite −u
      /* größte zulässige Tiefe für die Schneide [u, u + b]: höchster Punkt des Profils unter der Schneide */
      const tief = u => {
        let m = -Infinity;
        const an = x => { for (let k = 1; k < zug.length; k++) { const p = zug[k - 1], n = zug[k]; if (x <= p.z + 1e-9 && x >= n.z - 1e-9) m = Math.max(m, p.z - n.z < 1e-9 ? Math.max(p.r, n.r) : p.r + (n.r - p.r) * (p.z - x) / (p.z - n.z)); } };
        an(u - AK + 1e-6); an(u + b + AK - 1e-6);
        for (const p of zug) if (p.z > u - AK + 1e-6 && p.z < u + b + AK - 1e-6) m = Math.max(m, p.r);
        return Math.min(0, m + AK);
      };
      if (H !== 4) {
        // Vorstechen: zuerst in der Mitte auf volle Tiefe, dann abwechselnd nach außen, solange unter der Schneide Werkstoff liegt
        const mitte = (g1.z + g2.z) / 2 - b / 2, uL = g2.z + AK, uR = g1.z - AK - b, step = 0.8 * b;
        const lagen = [uR > uL ? mitte : (uL + uR) / 2];
        for (const [dir, rnd] of [[1, uR], [-1, uL]]) {
          if (uR > uL) { const n = Math.ceil(Math.abs(rnd - mitte) / step - 1e-9); for (let k = 1; k <= n; k++) lagen.push(mitte + (rnd - mitte) * k / n); }
          for (let k = 1; k < 200; k++) { const u = Math.max(uL, Math.min(uR, rnd)) + dir * step * k; if (tief(u) > -0.1) break; lagen.push(u); }   // schräge Flanken
        }
        lagen.sort((x, y) => Math.abs(x - mitte) - Math.abs(y - mitte));
        for (const u of lagen) {
          const grund = Math.abs(u - lagen[0]) < 1e-9 && uR <= uL ? -ET + AK : tief(u);
          nach(u, V, 'G0');
          for (let h = D ? 0 : grund; ; h -= D) {
            const z = D ? Math.max(grund, h - D) : grund;
            nach(u, z, 'G1');
            if (z <= grund + 1e-9) break;
            nach(u, z + 0.5, 'G0');
          }
          nach(u, V, 'G0');
        }
      }
      if (schlicht) {
        // Schlichten: beide Flanken von oben mit der jeweiligen Schneidenecke, Treffpunkt am Grund
        const C = zugPts(versetzen(profil, re, 42).els), uM = (g1.z + g2.z) / 2;
        const halb = (pts, seite) => {                                     // Bahn der Schneidenecke bis zur Mitte des Grunds
          const grenze = seite > 0 ? Math.max(uM - b / 2, g2.z) + b - re : Math.min(uM + b / 2, g1.z) - b + re;
          const out = [];
          for (let k = 0; k < pts.length; k++) {
            const p = pts[k], v = pts[k - 1];
            if (seite * (p.z - grenze) >= 0) { out.push(p); continue; }
            if (v && Math.abs(p.z - v.z) > 1e-9) out.push(P2(grenze, v.r + (p.r - v.r) * (grenze - v.z) / (p.z - v.z)));
            break;
          }
          return out;
        };
        for (const [pts, seite] of [[halb(C, 1), 1], [halb(C.slice().reverse(), -1), -1]]) {
          const dz = seite > 0 ? -(b - re) : -re;                          // Eckenmittelpunkt → Bezugspunkt
          nach(pts[0].z + dz, V, 'G0');
          for (const p of pts) nach(p.z + dz, p.r - re, 'G1', { fein: true });
          nach(wohin(s.pos).z, V, 'G0');
        }
      }
      fahre(start, 'G0');
      function wohin(p) { const w = toW(p); return axial ? P2(w.r - q.r + ref.z, w.z - q.z + ref.r) : P2(w.z - q.z + ref.z, (innen ? q.r - w.r : w.r - q.r) + ref.r); }
    }

    /* G31 Gewindezyklus, G33 einzelner Gewindestrehlgang */
    function gewinde(W, ln, einzeln) {
      const name = einzeln ? 'G33' : 'G31', tl = werkzeugFuer(ln, 'gew', einzeln ? 'G33 Gewindestrehlgang' : 'G31 Gewindezyklus');
      const F = W.F, fahre = fahrer(ln, name);
      if (!(F > 0)) fail(ln, `${name}: Gewindesteigung F fehlt (z. B. F1.5).`);
      if (!s.spin) fail(ln, 'Gewinde: Die Spindel steht – vorher M3 oder M4.');
      if (s.g96) msg('warn', ln, `${name}: Gewinde mit fester Drehzahl G97 schneiden – bei G96 ändert sich die Drehzahl mit dem Durchmesser.`, 'g96gew' + ln);
      const E0 = fromW(ziel(W, ln));
      if (einzeln) {
        if (!geg(W, 'X') && !geg(W, 'Z')) fail(ln, 'G33: Endpunkt X/Z fehlt.');
        fahre(E0, 'G33', { pitch: F });
        return;
      }
      if (W.XS === undefined || W.ZS === undefined) fail(ln, 'G31: Startpunkt XS und ZS angeben.');
      if (!geg(W, 'Z')) fail(ln, 'G31: Endpunkt ZA fehlt.');
      if (!(W.D > 0)) fail(ln, 'G31: Gewindetiefe D fehlt.');
      const S0 = fromW(P2(W.ZS, W.XS / 2)), D = W.D, sg = typ(tl).gew === 'innen' ? 1 : -1, frei = 1.5, P0 = P2(s.pos.z, s.pos.r);
      if (!geg(W, 'X')) E0.r = S0.r;
      const H = W.H === undefined ? 11 : W.H;
      if (![11, 12, 13, 14].includes(H)) fail(ln, `G31: H${fmt(H)} gibt es nicht – H11 radial, H12 linke Flanke, H13 rechte Flanke, H14 wechselseitig.`);
      const Q = Math.max(1, Math.round(W.Q || Math.max(3, Math.ceil(D / 0.12)))), O = Math.max(0, Math.round(W.O || 0));
      const tiefe = k => D * Math.sqrt(k / Q);                             // gleicher Spanquerschnitt je Schnitt
      for (let i = 1; i <= Q + O; i++) {
        const k = Math.min(i, Q), d = tiefe(k), rest = sg * d;
        const tan = Math.tan(Math.max(30, Math.min(80, +tl.fl || 60)) / 2 * RAD);
        // H11 radial, H12/H13 entlang der rechten/linken Flanke (es schneidet nur die linke bzw. rechte), H14 abwechselnd
        const dz = H === 14 && i <= Q ? (i % 2 ? 1 : -1) * 0.5 * (d - tiefe(k - 1)) * tan : H === 12 ? (D - d) * tan : H === 13 ? -(D - d) * tan : 0;
        fahre(P2(S0.z + dz, S0.r - sg * frei), 'G0');
        fahre(P2(S0.z + dz, S0.r + rest), 'G0');
        fahre(P2(E0.z + dz, E0.r + rest), 'G33', { pitch: F });
        fahre(P2(E0.z + dz, E0.r - sg * frei), 'G1', { pitch: F });        // Rückzug am Gewindeende (im Auslauf)
      }
      fahre(P2(S0.z, S0.r - sg * frei), 'G0');
      fahre(P0, 'G0');
    }

    /* ================= Angetriebene Werkzeuge und Umspannen ================= */
    /* G17/G19: Der Abschnitt bis G18, zur nächsten Ebene, G30 oder zum Programmende läuft im Fräskern. Zeilennummern bleiben gleich,
       alle anderen Zeilen sind leer; Unterprogramme sind weiter erreichbar. In G19 heißen die Achsen im Fräskern anders:
       Y → X, Z → Y, Zustellung X → Z. */
    function fraesAbschnitt(ln, { W, gs, ms }) {
      const e = gs.includes(17) ? 17 : 19;
      if (!gs.includes(15)) msg('info', ln, `G${e} steht nach PAL zusammen mit G15 (z. B. G15 G${e}${e === 17 ? ' IP3' : ' IP1 DM50'}).`, 'g15');
      if (gs.filter(g => [17, 18, 19].includes(g)).length > 1) fail(ln, 'Nur eine Bearbeitungsebene pro Satz: G17, G18 oder G19.');
      abschliessen(ln, 'Die Anwahl einer Fräsebene');
      const IP = W.IP === undefined ? (e === 17 ? 3 : W.DM > 0 ? 1 : 0) : W.IP;
      if (!(e === 17 ? [3, 5] : [0, 1, 5]).includes(IP)) fail(ln, e === 17 ? `G17: IP${fmt(IP)} gibt es hier nicht – IP3 Stirnseitenbearbeitung.` : `G19: IP${fmt(IP)} gibt es hier nicht – IP0 Sehnenfläche, IP1 Mantelfläche, IP5 Standard- und Mehrseitenbearbeitung.`);
      if (W.GS !== undefined) fail(ln, 'GS (Gegenspindel ohne Drehung des Koordinatensystems) wird nicht unterstützt – GSU verwenden.');
      for (const a of ['AR', 'WA', 'WI']) if (W[a] !== undefined) fail(ln, `${a} ist bei der Ebenenanwahl nicht möglich. Das Drehen um die Spindelachse geht mit CM (fest) oder CR (inkremental).`);
      const R = e === 19 && IP === 1 ? (W.DM > 0 ? W.DM : st.D) / 2 : 0;
      if (e === 19 && IP === 1 && !(W.DM > 0)) msg('warn', ln, `G19 IP1: Durchmesser DM der Mantelfläche fehlt – gerechnet wird mit dem Rohteildurchmesser DM${fmt(st.D)}.`, 'dm' + ln);
      const c = s.c = W.CM !== undefined ? W.CM : (s.c || 0) + (W.CR || 0);

      // Text des Abschnitts
      const teil = prog.teilEnde(ln), CODE = z => stripComment(lines[z]).code.toUpperCase();
      let bis = ln + 1; while (bis < teil && !/G(17|18|19|30)(?!\d)|M(30|0?2|17)(?!\d)/.test(CODE(bis))) bis++;
      const kopf = lines.findIndex(l => /^\s*%?\s*L\s*\d+\s*$/i.test(stripComment(l).code)), ACHSE = { X: 'Z', Y: 'X', Z: 'Y', I: 'K', J: 'I', K: 'J' };
      const satzText = (z, erster) => {
        if (/^\s*%/.test(lines[z])) return lines[z];
        let t = CODE(z);
        if (erster) t = t.replace(/(TURN|GSU|HS|DRA)/g, ' ').replace(/(IP|DM|CM|CR)\s*=?\s*[+-]?[\d.,]+/g, ' ').replace(/G(15|17|19)(?!\d)/g, ' ');
        if (/(^|[^A-Z])T\s*\d/.test(t) && !/M0?6(?!\d)/.test(t)) t += ' M6';                          // der Revolver schwenkt ohne M6
        t = t.replace(/TC\s*=?\s*\d+/g, ' ');
        return e === 19 ? t.replace(/(^|[^A-Z])([XYZ])([AI]?)(?=\s*=?\s*[-+.,\d])/g, (m, v, a, x) => v + ACHSE[a] + x).replace(/(^|[^A-Z])([IJK])(A?)(?=\s*=?\s*[-+.,\d])/g, (m, v, a, x) => v + ACHSE[a] + x) : t;
      };
      const text = lines.map((l, z) => (z === ln ? satzText(z, true) : (z > ln && z < bis) || (kopf >= 0 && z >= kopf) ? satzText(z) : ''));
      for (let z = ln; z < bis; z++) for (const m of CODE(z).matchAll(/(?:^|[^A-Z])T\s*(\d+)/g)) {
        const tl = tools[+m[1]];
        if (+m[1] && !tl) fail(z, `Werkzeug T${m[1]} steht nicht in der Werkzeugtabelle.`);
        if (tl && !typ(tl).antr) fail(z, `T${m[1]} (${typ(tl).short}) ist kein angetriebenes Werkzeug – in den Ebenen G17 und G19 wird gefräst und gebohrt.`);
      }

      // Koordinaten: Maschinenpunkt (z, r) ↔ Fräskern (x, y, z)
      const lok = p => (e === 17 ? { x: p.r, y: 0, z: p.z } : { x: 0, y: p.z, z: p.r }), np = z => (e === 17 ? { x: 0, y: 0, z } : { x: 0, y: z, z: 0 });
      const xyz = q => (e === 17 ? [q.x, q.y, q.z] : [q.z, q.x, q.y]);
      const liste = Object.keys(tools).filter(n => (TOOLTYPES[tools[n].typ] || {}).antr), idx = liste.indexOf(String(s.T));
      const fr = {
        tools: liste.map(n => { const a = antrieb(tools[n]); return { nr: +n, name: tools[n].name || '', type: a.art, D: 2 * a.R, rc: a.art === 'ball' ? a.R : 0, angle: a.halb ? 2 * a.halb / RAD : 118, tipD: 0, lc: a.L, L: a.L + 10, z: 2 }; }),
        zero: Object.fromEntries(Object.entries(ZERO).map(([g, z]) => ['G' + g, np(z + (+g === s.zero ? s.shift.z : 0))])), mo: np(0),
        tcp: lok(home), maxRpm: s.nmax > 0 ? s.nmax : NMAX, rapid: VRAPID,
        start: {
          pos: lok(s.pos), abs: s.abs, zp: s.zero === null ? 'G53' : 'G' + s.zero, implicitG1: s.implicitG1, motion: s.mot, tool: idx, feedMode: s.g95 ? 95 : 94, F: s.F, S: s.S,
          coolant: s.cool, inch: s.inch
        }
      };
      const r = PAL.run(text.join('\n'), fr), t0 = t, zurueck = { Z: 'X', X: 'Y', Y: 'Z' };
      for (const m of r.msgs) {
        if (m.line === null || /M6|TC\d/.test(m.text)) continue;
        const tx = e === 19 ? m.text.replace(/(^|[^A-Za-zÄÖÜäöü])([XYZ])([AI]?)(?=[-\d\s,.:/)]|$)/g, (x, v, a, y) => v + zurueck[a] + y) : m.text;
        msg(m.lvl, m.line, tx, 'fr' + m.line + tx);
      }
      for (const x of r.stops) stops.push({ t: t0 + x.t, line: x.line });
      for (const k of r.contours) contours.push({ line: k.line, side: k.side, r: k.r, sp: s.sp, fr: { e, R, c }, els: k.els.map(el => ({ line: el.line, pts: el.pts.map(q => xyz(q)) })) });
      for (const m of r.moves) {
        const T = m.tool >= 0 ? +liste[m.tool] : 0, spin = m.spindle === 'M3' ? 3 : m.spindle === 'M4' ? 4 : 0, steht = m.len < 1e-9;
        const kind = m.kind === 'WZW' ? (steht ? 'G4' : 'G0') : steht ? 'G4' : m.kind, basis = { kind, line: m.line, tool: T, n: Math.round(m.n || 0), vf: Math.round(m.vf || 0), spin, cool: !!m.coolant, F: m.F, S: m.S, g95: m.feedMode === 95, g96: false, Svc: 0, nmax: 0, srk: m.comp, pitch: 0, cycle: m.label || '', pin: s.pin, sp: s.sp, wz, w0: s.sp ? W0().z : wz };
        const setze = (p, q, d) => { moves.push({ ...basis, a: P2(p[2], p[0]), b: P2(q[2], q[0]), t0: t, t1: t + d, dur: d, fr: { e, R, c, p, q } }); t += d; };
        if (steht) { const p = xyz(m.pts[0]); setze(p, p, m.dur); continue; }
        if (kind !== 'G0' && T) used.add(T);
        for (let i = 1; i < m.pts.length; i++) {
          const p = xyz(m.pts[i - 1]), q = xyz(m.pts[i]), L = m.cl[i] - m.cl[i - 1]; if (L < 1e-9) continue;
          const nn = R ? Math.max(1, Math.ceil(Math.abs(q[1] - p[1]) / R / (3 * RAD))) : 1, an = f => p.map((v, j) => v + (q[j] - v) * f);       // Mantelfläche: höchstens 3° je Stück
          for (let j = 0; j < nn; j++) setze(an(j / nn), an((j + 1) / nn), m.dur * L / m.len / nn);
        }
      }
      for (let z = ln; z < bis; z++) if (CODE(z).trim()) { executed.add(z); lastLine = z; }
      const E = r.ende, p = xyz(E.pos);
      s.pos = P2(p[2], p[0]); s.T = E.tool >= 0 ? +liste[E.tool] : 0; s.TR = s.TL = s.TX = s.TZ = 0;
      Object.assign(s, { spin: 0, S: E.S, F: E.F, g95: E.feedMode === 95, g96: false, cool: E.coolant, abs: E.abs, inch: E.inch, implicitG1: false, srk: 40, mot: E.motion });
      if (r.aborted) throw ABORT;
      if (E.comp !== 40) msg('warn', bis - 1, 'Die Fräserradiuskorrektur ist beim Verlassen der Ebene nicht mit G40 abgewählt.');
      if (Math.abs(p[1]) > 1e-6 && Math.abs(p[0]) < st.D / 2 + 1 && p[2] < A) msg('warn', bis - 1, 'Vor dem Wechsel der Ebene mit G14 den Werkzeugwechselpunkt anfahren.', 'ebw' + ln);
      if (bis >= teil || !/G(17|18|19|30)(?!\d)/.test(CODE(bis))) msg('info', bis - 1, `Nach der Bearbeitung in G${e} am Programmende wieder die Drehebene anwählen (G15 G18 TURN).`, 'g18end');
      return { weiter: bis };
    }

    /* G30: Werkstück wenden. Der alte Nullpunkt W bleibt am Werkstück, Z zeigt danach zur anderen Seite; DE = Lage der Backen-
       vorderkante im gewendeten Koordinatensystem. Die Ansicht zeigt auch die zweite Einspannung mit dem Futter links. */
    function umspannen(W, ln) {
      abschliessen(ln, 'Das Umspannen');
      const Q = W.Q === undefined ? 1 : W.Q;
      if (![1, 2, 3].includes(Q)) fail(ln, `G30: Q${fmt(Q)} gibt es nicht – Q1 Umspannen auf der Hauptspindel, Q2 Gegenspindel nur positionieren und spannen, Q3 Übernahme in die Gegenspindel.`);
      if (!(W.DE > 0)) fail(ln, 'G30: Einspannposition DE (Abstand vom Werkstücknullpunkt zur Vorderkante des Spannmittels) fehlt.');
      if (s.pin) msg('warn', ln, 'G30: Die Reitstockpinole ist noch gesetzt – vorher mit M10 lösen.', 'pin' + ln);
      const w = W0().z, dauer = 3 + (W.U > 0 ? W.U : 0);
      if (s.pos.r < st.D / 2 + 5 || s.pos.z < A) msg('warn', ln, 'G30: Das Werkzeug steht noch am Werkstück – vorher mit G14 den Werkzeugwechselpunkt anfahren.', 'um' + ln);
      if (W.DE > w + st.E) fail(ln, `G30: DE${fmt(W.DE)} ist größer als das Werkstück.`);
      s.spin = 0; s.cool = false; s.pin = false;
      if (Q === 2) { msg('info', ln, 'G30 Q2: Die Gegenspindel stützt das Werkstück nur – die Bearbeitung geht in der Hauptspindel weiter.', 'q2'); addMove(s.pos, s.pos, 'G4', ln, { dwell: dauer, cycle: 'Gegenspindel' }); return; }
      const k = w - W.DE, links = -st.E;                       // z neu = k − z alt
      addMove(s.pos, s.pos, 'G4', ln, { dwell: dauer, cycle: 'Umspannen' });
      if (!moves.length) fail(ln, 'G30 ohne vorherige Bearbeitung.');
      s.sp++; wz = -W.DE; A = k - links;
      for (const g of [54, 55, 56, 57]) ZERO[g] = wz + ((cfg.zero || {})[g] || 0);
      moves[moves.length - 1].um = { k };
      s.shift = P2(0, 0); s.zero = s.zero === null ? 54 : s.zero;
    }

    /* ================= Satzverarbeitung ================= */
    const schalten = o => { if (!o) return; if (o.spin !== undefined) s.spin = o.spin; if (o.cool !== undefined) s.cool = o.cool; };
    /* Konturelement aus den Adressen des Satzes; liefert null, wenn der Satz keinen Weg enthält */
    function element(W, ln, mot, kontur) {
      const hatZiel = geg(W, 'X') || geg(W, 'Z'), hatBogen = ['I', 'K', 'IA', 'KA', 'R', 'AO'].some(k => W[k] !== undefined), hatDAS = W.D !== undefined || W.AS !== undefined;
      if (!hatZiel && !hatBogen && !hatDAS) return null;
      const a = toW(s.pos), z = ziel(W, ln), gg = [geg(W, 'Z'), geg(W, 'X')], el = { s: s.pos, line: ln, snap: snap(), comp: s.srk, rn: W.RN || 0, stops: [], dwell: 0, feed: 1 };
      if (mot === 2 || mot === 3) {
        const c = ['I', 'K', 'IA', 'KA'].some(k => W[k] !== undefined) ? [W.KA !== undefined ? W.KA : a.z + (W.K || 0), W.IA !== undefined ? W.IA / 2 : a.r + (W.I || 0)] : null;
        let k; try { k = GEO.kreis([a.z, a.r], [z.z, z.r], mot, { c, R: W.R, O: W.O, AO: W.AO, AS: W.AS }, gg, ['I', 'K']); } catch (e) { fail(ln, String(e)); }
        Object.assign(el, { type: 'arc', kind: 'G' + mot, e: fromW(P2(k.ea, k.eb)), c: fromW(P2(k.ca, k.cb)), R: k.r, dir: mot, full: k.full });
      } else {
        if (hatBogen) msg('warn', ln, `I/K/R werden bei G${mot} ignoriert.`);
        if (hatDAS) { try { [z.z, z.r] = GEO.strecke([a.z, a.r], [z.z, z.r], W.D, W.AS, gg, ['Z', 'X']); } catch (e) { fail(ln, String(e)); } }
        Object.assign(el, { type: 'line', kind: kontur ? 'G1' : 'G' + mot, e: fromW(z) });
      }
      return el;
    }
    /* G85: Freistich zwischen dem letzten Längselement und der Planschulter in die Kontur einfügen */
    function freistichSatz(W, ln, letztes, dazu) {
      const H = W.H === undefined ? 2 : W.H, name = 'G85';
      if (![1, 2, 3].includes(H)) fail(ln, 'G85: H1 (DIN 76), H2 (DIN 509 E) oder H3 (DIN 509 F) angeben.');
      if (!geg(W, 'X') || !geg(W, 'Z')) fail(ln, 'G85: Lage XA und ZA des Freistichs angeben.');
      if (H === 1 && (!(W.I > 0) || !(W.K > 0))) fail(ln, 'G85 H1 (DIN 76): Freistichtiefe I und Breite K angeben.');
      const ecke = fromW(ziel(W, ln)); let p = letztes;
      const laengs = q => q && q.type === 'line' && Math.abs(q.e.r - q.s.r) < 1e-6 && q.e.z < q.s.z;
      if (!p || Math.abs(s.pos.r - ecke.r) > 0.01) fail(ln, `${name}: Vor dem Freistich muss das Werkzeug auf dem Durchmesser XA des Zylinders stehen (letztes Konturelement endet bei X${fmt(2 * toW(s.pos).r)}).`);
      if (s.pos.z > ecke.z + 0.01) {              // Zylinder bis zur Ecke gehört nach PAL zum Freistichzyklus
        if (laengs(p) && !p.rn) p.e = ecke; else { p = { type: 'line', kind: 'G1', s: { ...s.pos }, e: ecke, line: ln, snap: snap(), comp: s.srk, rn: 0, stops: [], dwell: 0, feed: 1 }; dazu(p); }
      }
      if (!laengs(p) || dist(p.e, ecke) > 0.01) fail(ln, `${name}: Der Freistich muss an einem Zylinder in −Z liegen, der an der Ecke XA/ZA endet.`);
      const tl = curTool(), { rn, pts } = freistich(W, H, ecke.r, ecke.z, tl && (typ(tl).srk === 'innen' || typ(tl).stech === 'innen') ? -1 : 1);
      if (pts[1].z <= pts[2].z + 0.05) fail(ln, 'G85 H1: Die Breite K ist für die Tiefe I zu klein (Flanke 30°).');
      if (p.s.z < pts[0].z + 0.05) fail(ln, 'G85: Das Längselement davor ist kürzer als der Freistich.');
      p.e = pts[0];
      const S = snap(); if (W.E > 0) S.E = W.E;
      for (let k = 1; k < pts.length; k++) dazu({ type: 'line', kind: 'G1', s: pts[k - 1], e: pts[k], line: ln, snap: S, comp: s.srk, rn: k === 2 ? rn : 0, stops: [], dwell: 0, feed: 1, uebergang: true, frei: H === 3 && k > 1 });   // frei: Planseite von Form F (8° hinterschnitten) nicht beanstanden
      s.pos = P2(pts[3].z, pts[3].r);
    }
    /* ein Satz der Konturbeschreibung G81/G82 … G80 */
    function konturSatz(ln, { W, gs, ms }) {
      const cp = s.cap;
      if (ms.length || W.T !== undefined) fail(ln, 'In der Konturbeschreibung (G81/G82 … G80) sind keine Werkzeugaufrufe und M-Funktionen erlaubt – fehlt der Abschluss mit G80?');
      if (W.F !== undefined) s.F = W.F;
      if (W.E !== undefined && !gs.includes(85)) s.E = W.E;
      let ende = false, frei = false;
      for (const g of gs) {
        if (g <= 3) cp.mot = g;
        else if (g === 90 || g === 91) s.abs = g === 90;
        else if (g === 80) ende = true;
        else if (g === 85) frei = true;
        else if (g >= 40 && g <= 42) msg('info', ln, 'Im Schruppzyklus ist keine Schneidenradiuskorrektur nötig – der Zyklus berücksichtigt den Schneidenradius selbst.', 'cyc40');
        else fail(ln, `G${g} ist in der Konturbeschreibung (G81/G82 … G80) nicht erlaubt – fehlt der Abschluss mit G80?`);
      }
      if (frei) freistichSatz(W, ln, cp.els[cp.els.length - 1], el => cp.els.push(el));
      else {
        const el = element(W, ln, cp.start ? Math.max(1, cp.mot) : 1, true);
        if (el) {
          if (cp.start) { if (elLen(el) > 1e-9) cp.els.push(el); } else cp.start = true;      // der erste Punkt ist der Anfang der Kontur
          s.pos = el.e;
        }
      }
      if (ende) { s.cap = null; s.pos = cp.pos; schruppen(cp); }
    }

    function block(ln) {
      const roh = lines[ln].trim();
      if (!roh || roh.startsWith('%')) return undefined;
      const { code, unclosed } = stripComment(roh);
      if (unclosed) msg('warn', ln, 'Kommentarklammer „(“ wird nicht geschlossen.');
      if (!code.trim()) return undefined;
      const tk = tokenize(code);
      if (tk.error) fail(ln, tk.error);
      executed.add(ln); lastLine = ln;
      let Z; try { Z = satz(tk.words, undefined, EXTRA_M); } catch (e) { fail(ln, String(e)); }
      const { W, gs, ms } = Z;
      if (gs.includes(70)) { s.inch = true; msg('info', ln, 'G70: Maße in Zoll. Der Simulator rechnet intern in mm (1 Zoll = 25,4 mm); die Positionsanzeige bleibt in mm.', 'g70'); }
      if (gs.includes(71)) s.inch = false;
      if (s.inch) for (const k of INCH) if (W[k] !== undefined) W[k] *= 25.4;
      if (s.cap) { konturSatz(ln, Z); return undefined; }
      if (gs.includes(17) || gs.includes(19)) return fraesAbschnitt(ln, Z);
      const fremd = Object.keys(W).filter(a => NUR_FR.has(a));
      if (fremd.length && !gs.some(g => NUR_EBENE[g])) fail(ln, `${fremd.join(', ')}: Diese Adressen gibt es nur in den Fräsebenen – vorher G15 G17 (Stirnfläche) oder G15 G19 (Mantelfläche) anwählen.`);

      // ---- G-Funktionen
      let motion = null, sonder = null, apdep;
      const has = g => gs.includes(g);
      for (const g of gs) switch (g) {
        case 0: case 1: case 2: case 3: if (motion !== null) fail(ln, `Mehrere Wegbedingungen im Satz (G${motion} und G${g}).`); motion = g; break;
        case 90: case 91: s.abs = g === 90; break;
        case 94: case 95: s.g95 = g === 95; break;
        case 96: case 97: s.g96 = g === 96; break;
        case 45: case 46: case 47: apdep = g; break;
        case 9: case 15: case 18: case 70: case 71: case 80: case 92: case 40: case 41: case 42: case 50: case 53: case 54: case 55: case 56: case 57: break;   // unten
        case 4: case 14: case 22: case 23: case 30: case 31: case 33: case 58: case 59: case 81: case 82: case 84: case 85: case 86: case 88:
          if (sonder !== null) fail(ln, `G${sonder} und G${g} gehören in getrennte Sätze.`);
          sonder = g; break;
        case 72: case 73: case 74: case 75: case 76: case 77: case 79: fail(ln, `G${g} (${NUR_EBENE[g]}) ist ein Fräszyklus für angetriebene Werkzeuge – vorher die Ebene mit G15 G17 oder G15 G19 anwählen.`); break;
        default: fail(ln, NICHT[g] ? `G${g} (${NICHT[g]}) wird in CNC-Lab Drehen nicht unterstützt.` : `G${g} wird in dieser Version nicht unterstützt.`);
      }
      if (motion !== null && sonder !== null && sonder !== 4) fail(ln, `G${sonder} und die Wegbedingung G${motion} dürfen nicht im selben Satz stehen.`);
      if (has(15) && !has(18)) fail(ln, 'G15 steht immer zusammen mit einer Bearbeitungsebene: G15 G17 (Stirnfläche), G15 G18 (Drehen) oder G15 G19 (Mantelfläche).');
      const flags = WOERTER.filter(w => W[w] !== undefined);
      if (flags.length && !has(18)) fail(ln, `${flags.join(' ')} gehört zur Ebenenanwahl (G15 G18 …).`);
      if (W.GS !== undefined) fail(ln, 'GS (Gegenspindel ohne Drehung des Koordinatensystems) wird nicht unterstützt – GSU verwenden.');
      if (W.GSU !== undefined && !s.sp) msg('warn', ln, 'GSU: Es ist noch kein Werkstück in der Gegenspindel – vorher mit G30 umspannen.', 'gsu' + ln);
      if (sonder === 30) { umspannen(W, ln); return undefined; }
      const zyklus = [31, 33, 81, 82, 84, 85, 86, 88].includes(sonder);

      // ---- Nullpunkte
      const np = gs.find(g => g >= 53 && g <= 57);
      if (np !== undefined || has(50) || sonder === 58 || sonder === 59) abschliessen(ln, 'Eine Nullpunktverschiebung');
      if (np !== undefined) { s.zero = np === 53 ? null : np; s.shift = P2(0, 0); }
      if (has(50)) s.shift = P2(0, 0);
      if (sonder === 58 || sonder === 59) {
        if (s.zero === null) msg('warn', ln, `G${sonder} ohne einstellbaren Nullpunkt (G54–G57) bezieht sich auf den Maschinennullpunkt.`);
        const pol = sonder === 58 ? [(W.RP || 0) * Math.cos((W.AP || 0) * RAD), (W.RP || 0) * Math.sin((W.AP || 0) * RAD)] : [0, 0];     // polar: AP zur +Z-Achse
        const v = P2(s.shift.z + (W.ZI || 0) + (W.Z || 0) + pol[0], s.shift.r + (W.XI || 0) + (W.X || 0) / 2 + (Math.abs(pol[1]) < 1e-9 ? 0 : pol[1]));
        if (W.ZA !== undefined) v.z = W.ZA;
        if (W.XA !== undefined) v.r = W.XA / 2;
        if (v.r !== 0) msg('warn', ln, `G${sonder} mit X verschiebt die Drehmitte – beim Drehen normalerweise nur Z verschieben.`, 'g59x' + ln);
        s.shift = v;
      }

      // ---- Technologie
      if (W.F !== undefined && sonder !== 31 && sonder !== 33) { if (W.F < 0) fail(ln, 'Negativer Vorschub F ist nicht zulässig.'); s.F = W.F; }
      if (W.E !== undefined && !zyklus) s.E = W.E;
      if (W.S !== undefined && W.S < 0) fail(ln, 'Negative Drehzahl S ist nicht zulässig.');
      if (has(92)) { if (!(W.S > 0)) fail(ln, 'G92: Höchstdrehzahl S fehlt (z. B. G92 S3000).'); s.nmax = W.S; }
      else if (W.S !== undefined) { if (s.g96) s.Svc = W.S; else s.S = W.S; }
      if (W.T !== undefined) {
        abschliessen(ln, 'Ein Werkzeugwechsel');
        if (!Number.isInteger(W.T) || W.T < 0) fail(ln, `T${fmt(W.T)} ist keine gültige Werkzeugnummer.`);
        if (W.T !== 0 && !tools[W.T]) fail(ln, `Werkzeug T${W.T} steht nicht in der Werkzeugtabelle.`);
        const w = toW(s.pos);
        if (s.T && W.T !== s.T && s.pos.z < A + 15 && s.pos.z > -st.E - 5 && s.pos.r < st.D / 2 + 15) msg('warn', ln, `Werkzeugwechsel nahe am Werkstück (X${fmt(2 * w.r, 1)} Z${fmt(w.z, 1)}) – vorher mit G14 den Werkzeugwechselpunkt anfahren.`, 'tnear' + ln);
        s.T = W.T; s.TR = s.TL = s.TX = s.TZ = 0;
        if (W.TC === undefined && W.T) msg('info', ln, `Tipp: Mit dem Werkzeug die Korrekturnummer angeben, z. B. T${W.T} TC1.`, 'tc');
      }
      if (W.TC !== undefined && W.T === undefined) s.TR = s.TL = s.TX = s.TZ = 0;
      const tk0 = ['TR', 'TL', 'TX', 'TZ'].filter(k => W[k] !== undefined);
      if (tk0.length) {
        abschliessen(ln, 'Eine Änderung der Werkzeugkorrektur');
        for (const k of tk0) s[k] = W[k];
        const tl = curTool();
        if (!tl) msg('warn', ln, `${tk0.join(', ')} ohne Werkzeug – zusammen mit T programmieren.`);
        else if (W.TL && !typ(tl).bohr) msg('warn', ln, 'TL wirkt nur bei Bohrern und angetriebenen Werkzeugen – bei Drehmeißeln TX und TZ verwenden.', 'tl' + ln);
        else if (W.TR && !typ(tl).srk) msg('warn', ln, 'TR verändert den Schneidenradius und wirkt nur bei Drehmeißeln mit G41/G42.', 'tr' + ln);
      }
      if (ms.includes(11) || ms.includes(10)) { abschliessen(ln, 'Das Bewegen der Pinole'); s.pin = ms.includes(11); addMove(s.pos, s.pos, 'G4', ln, { dwell: 1, cycle: s.pin ? 'Pinole setzen' : 'Pinole lösen' }); }
      if (ms.includes(63)) msg('info', ln, 'M63 gehört in den Satz mit G30 (Umspannen).', 'm63');
      if (ms.includes(60)) msg('info', ln, 'M60: konstanter Vorschub – das ist auch die Grundeinstellung des Simulators.', 'm60');
      for (const m of ms) schalten(MFUNK.vor[m]);
      if (s.g96 && s.spin && !(s.Svc > 0)) msg('warn', ln, 'G96 ohne Schnittgeschwindigkeit S – z. B. G96 S180.', 'g96s');
      if (s.g96 && s.Svc > 0 && !(s.nmax > 0)) msg('warn', ln, 'Konstante Schnittgeschwindigkeit G96 ohne Drehzahlbegrenzung G92 – bei kleinem Durchmesser würde die Spindel sehr schnell drehen. Vorher z. B. G92 S3000.', 'g92');

      // ---- Schneidenradiuskorrektur
      const srk = gs.filter(g => g >= 40 && g <= 42).pop();
      if (srk !== undefined && srk !== s.srk) {
        if (srk !== 40) {
          const tl = curTool();
          if (s.srk !== 40) fail(ln, 'Wechsel zwischen G41 und G42 ist nur über G40 möglich.');
          if (!tl) fail(ln, `G${srk}: Kein Werkzeug eingewechselt.`);
          if (!(+tl.r > 0)) msg('info', ln, `G${srk}: Werkzeug T${s.T} hat keinen Schneidenradius – die Korrektur bewirkt nichts.`, 'srk0' + s.T);
        }
        s.srk = srk;
      }

      // ---- Sonderfunktionen und Zyklen
      if (sonder === 4) {
        let sek; try { sek = NC.verweilzeit(W, drehzahl(s, s.pos.r)); } catch (e) { fail(ln, String(e)); }
        const e = kontur.letztes();
        if (e) e.dwell += sek; else addMove(s.pos, s.pos, 'G4', ln, { dwell: sek });
      } else if (sonder === 14) {
        abschliessen(ln, 'G14');
        const H = W.H || 0, fahre = fahrer(ln, '');
        if (![0, 1, 2].includes(H)) fail(ln, `G14: H${fmt(H)} gibt es nicht – H0 beide Achsen gleichzeitig, H1 zuerst X, H2 zuerst Z.`);
        if (H === 1) fahre(P2(s.pos.z, home.r), 'G0');
        if (H === 2) fahre(P2(home.z, s.pos.r), 'G0');
        fahre(home, 'G0');
      } else if (sonder === 85) freistichSatz(W, ln, kontur.letztes(), el => kontur.push(el, s.srk));
      else if (zyklus) {
        abschliessen(ln, 'Ein Zyklusaufruf');
        if (sonder === 81 || sonder === 82) s.cap = { W, els: [], start: false, mot: 1, pos: P2(s.pos.z, s.pos.r), plan: sonder === 82, line: ln };
        else if (sonder === 84) bohren(W, ln);
        else if (sonder === 86 || sonder === 88) einstechen(W, ln, sonder === 88);
        else gewinde(W, ln, sonder === 33);
      } else if (sonder === null) {
        // ---- Bewegung
        if (motion !== null) { s.mot = motion; s.implicitG1 = false; }
        const mot = s.mot;
        let el = element(W, ln, mot);
        if (!el && apdep !== undefined) el = { type: 'line', kind: 'G' + (mot === 0 ? 0 : 1), s: s.pos, e: { ...s.pos }, line: ln, snap: snap(), comp: s.srk, rn: 0, stops: [], dwell: 0, feed: 1 };
        if (el) {
          if (s.implicitG1) { msg('info', ln, 'Keine Wegbedingung programmiert: Nach PAL gilt beim Programmstart G1 (Einschaltzustand). Eilgang nur mit G0.', 'implG1'); s.implicitG1 = false; }
          if (s.zero === null) msg('warn', ln, 'Keine Nullpunktverschiebung aktiv (G54–G57 fehlt). Die Koordinaten beziehen sich auf den Maschinennullpunkt M.', 'nozp');
          if (mot !== 0 && curTool() && typ(curTool()).antr) msg('warn', ln, `T${s.T} ist ein angetriebenes Werkzeug – dafür erst G15 G17 oder G15 G19 anwählen.`, 'antr' + ln);
          if (mot !== 0 && !s.T) fail(ln, 'Bewegung im Arbeitsgang ohne Werkzeug – vorher T… aufrufen.');
          if (toW(el.e).r < -((+(curTool() || {}).r || 0) + 0.5)) msg('warn', ln, 'X ist negativ – das Werkzeug fährt deutlich über die Drehmitte hinaus.', 'xneg' + ln);
          if (apdep !== undefined) {
            const ap = { g: apdep, DL: W.DL, RR: W.RR };
            if (s.srk !== 40) el.approach = ap;
            else if (kontur.korrigiert()) el.depart = ap;
            else fail(ln, `G${apdep} (tangentiales An-/Abfahren) braucht eine Radiuskorrektur: Anfahren mit G41/G42, Abfahren mit G40.`);
          }
          s.pos = el.e;
          kontur.push(el, s.srk);
        } else if (W.RN !== undefined) { const e = kontur.letztes(); if (e) e.rn = W.RN; else msg('warn', ln, 'RN ohne vorhergehendes Konturelement wird ignoriert.'); }
      }

      // ---- M-Funktionen am Satzende, Programmsteuerung
      for (const m of ms) {
        schalten(MFUNK.nach[m]);
        if (m === 0) { const e = kontur.letztes(); if (e) e.stops.push(ln); else stops.push({ t, line: ln }); }
        if (m === 1) msg('info', ln, 'M1 (wahlweiser Halt) wird im Simulator übergangen.', 'm1');
      }
      if (sonder === 22 && prog.unterprogramm(ln, W, Z) === 'end') return 'end';
      if (sonder === 23 && prog.wiederholung(ln, Z) === 'end') return 'end';
      if (ms.includes(17)) return 'ret';
      if (ms.includes(30) || ms.includes(2)) return 'end';
      return undefined;
    }

    try {
      ended = prog.haupt() === 'end';
      if (s.cap) fail(s.cap.line, `${s.cap.plan ? 'G82' : 'G81'}: Die Konturbeschreibung wird nicht mit G80 abgeschlossen.`);
      if (!ended && executed.size > 0) msg('warn', null, 'Programmende M30 fehlt.');
      if (s.srk !== 40 && kontur.leer()) msg('warn', null, 'Schneidenradiuskorrektur am Programmende nicht mit G40 abgewählt.');
      kontur.flush();
    } catch (e) {
      if (e !== ABORT) { msg('err', null, 'Interner Fehler: ' + (e && e.message ? e.message : e)); if (e && e.stack) console.error(e); }
      aborted = true;
      const n = msgs.length; try { kontur.rest(); } catch (e2) { /* Rest verwerfen */ } msgs.length = n;
      msg('info', null, 'Die Simulation läuft bis zum fehlerhaften Satz.');
    }
    if (!moves.length && !aborted) msg('info', null, 'Das Programm enthält keine Bewegungen.', 'nomove');
    return { moves, msgs, stops: stops.sort((a, b) => a.t - b.t), contours, toolsUsed: [...used], total: t, aborted, blocks: executed.size, lastLine, home, zero: ZERO, wz: wz0 };
  }

  return { run, ADDR, antrieb, tokenize, stripComment, fmt, drehzahl, drillHalf, TOOLTYPES, ALIAS, DEFAULT_TOOLS, toolShape, holderShape, holderParts, insertPose, noseOff, convex, versetzen, geo: GEO };
})();
if (typeof module !== 'undefined') module.exports = DREH;
