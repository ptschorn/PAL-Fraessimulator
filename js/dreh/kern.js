/* ===== CNC-Lab Drehen: Interpreter für das PAL-Programmiersystem Drehen =====
   Koordinaten intern: Ebene (z, r) – z längs der Drehachse, r = Radius (X-Werte im Programm sind Durchmesser).
   Maschinenkoordinaten: z = 0 an der Spannfläche der Backen (Futteranschlag), positiv zum Reitstock.
   Die Bewegungen beschreiben den Bezugspunkt P des Werkzeugs (theoretische Schneidenspitze bzw. Bohrerspitze).
   Ausgabe von run(): { moves, msgs, contours, end, toolsUsed } – Zeiten in Sekunden. */
const DREH = (() => {
  'use strict';

  /* ---------- Adressen und Zerlegen ---------- */
  const ADDR = new Set(['N', 'G', 'M', 'T', 'TC', 'S', 'F', 'E', 'X', 'XA', 'XI', 'Z', 'ZA', 'ZI', 'I', 'IA', 'K', 'KA', 'R', 'AO', 'O',
    'RN', 'D', 'AS', 'AX', 'AZ', 'AK', 'AE', 'H', 'L', 'U', 'V', 'VB', 'DA', 'DR', 'DM', 'ET', 'EB', 'EO', 'LE', 'EP', 'RO', 'LO', 'RG', 'LG',
    'SX', 'XS', 'ZS', 'Q', 'HS', 'TURN', 'DRA', 'C', 'W']);
  const fmt = (v, d = 3) => (Math.round(v * 10 ** d) / 10 ** d).toString().replace('.', ',');
  const EPS = 1e-6;

  function stripComment(line) {
    let out = '', depth = 0;
    for (const ch of line) {
      if (ch === '(') { depth++; continue; }
      if (ch === ')') { if (depth > 0) depth--; continue; }
      if (depth === 0) { if (ch === ';') break; out += ch; }
    }
    return { code: out, unclosed: depth > 0 };
  }
  function tokenize(code) {
    const s = code.toUpperCase().replace(/[–−]/g, '-');
    const words = [];
    const re = /(TURN|DRA|[A-Z]{1,2})\s*=?\s*([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))?/y;
    let i = 0;
    while (i < s.length) {
      while (i < s.length && /\s/.test(s[i])) i++;
      if (i >= s.length) break;
      re.lastIndex = i;
      const m = re.exec(s);
      if (!m) return { error: `Unverständliches Wort „${s.slice(i).trim().split(/\s+/)[0]}“ – erwartet wird Adressbuchstabe + Zahl, z. B. X20.` };
      if (!ADDR.has(m[1])) return { error: `Unbekannte Adresse „${m[1]}“ – wird beim Drehen in dieser Version nicht unterstützt.` };
      const raw = m[2];
      words.push({ a: m[1], v: raw === undefined ? NaN : parseFloat(raw.replace(',', '.')), bare: raw === undefined, sign: raw ? raw[0] : '' });
      i = re.lastIndex;
    }
    return { words };
  }

  /* ---------- 2D-Geometrie in (z, r) ---------- */
  const P2 = (z, r) => ({ z, r });
  const sub = (a, b) => P2(a.z - b.z, a.r - b.r);
  const add = (a, b) => P2(a.z + b.z, a.r + b.r);
  const mul = (a, k) => P2(a.z * k, a.r * k);
  const len = a => Math.hypot(a.z, a.r);
  const dist = (a, b) => Math.hypot(a.z - b.z, a.r - b.r);
  const norm = a => { const l = len(a) || 1; return P2(a.z / l, a.r / l); };
  const cross = (a, b) => a.z * b.r - a.r * b.z;
  const dot = (a, b) => a.z * b.z + a.r * b.r;
  const rightN = t => P2(t.r, -t.z);        // rechts der Bewegungsrichtung (z nach rechts, r nach oben)
  const leftN = t => P2(-t.r, t.z);
  const ang = (c, p) => Math.atan2(p.r - c.r, p.z - c.z);
  function sweepOf(e) {                      // vorzeichenbehafteter Bogenwinkel (CCW positiv)
    let s = ang(e.c, e.b) - ang(e.c, e.a);
    if (e.cw) { while (s >= -EPS) s -= 2 * Math.PI; } else { while (s <= EPS) s += 2 * Math.PI; }
    if (e.full) s = e.cw ? -2 * Math.PI : 2 * Math.PI;
    return s;
  }
  function tanAt(e, atEnd) {
    if (e.t === 'L') return norm(sub(e.b, e.a));
    const p = atEnd ? e.b : e.a, v = sub(p, e.c);
    return norm(e.cw ? P2(v.r, -v.z) : P2(-v.r, v.z));
  }
  function elemLen(e) { return e.t === 'L' ? dist(e.a, e.b) : Math.abs(sweepOf(e)) * e.R; }
  function pointsOf(e, tol = 0.01) {
    if (e.t === 'L') return [e.a, e.b];
    const sw = sweepOf(e), a0 = ang(e.c, e.a);
    const step = Math.max(0.02, Math.min(Math.PI / 36, 2 * Math.acos(Math.max(-1, 1 - tol / Math.max(e.R, tol)))));
    const n = Math.max(2, Math.ceil(Math.abs(sw) / step));
    const out = [];
    for (let i = 0; i <= n; i++) { const t = a0 + sw * i / n; out.push(P2(e.c.z + e.R * Math.cos(t), e.c.r + e.R * Math.sin(t))); }
    out[0] = e.a; out[n] = e.b;
    return out;
  }
  // Schnitt zweier Grundelemente (unendliche Gerade bzw. voller Kreis)
  function interPrim(p, q) {
    const res = [];
    if (p.t === 'L' && q.t === 'L') {
      const d1 = sub(p.b, p.a), d2 = sub(q.b, q.a), den = cross(d1, d2);
      if (Math.abs(den) < 1e-12) return res;
      const t = cross(sub(q.a, p.a), d2) / den;
      res.push(add(p.a, mul(d1, t)));
      return res;
    }
    if (p.t === 'A' && q.t === 'L') return interPrim(q, p);
    if (p.t === 'L' && q.t === 'A') {
      const d = norm(sub(p.b, p.a)), f = sub(p.a, q.c);
      const b = dot(f, d), c = dot(f, f) - q.R * q.R, disc = b * b - c;
      if (disc < -1e-9) return res;
      const s = Math.sqrt(Math.max(0, disc));
      res.push(add(p.a, mul(d, -b - s)), add(p.a, mul(d, -b + s)));
      return res;
    }
    const dd = dist(p.c, q.c);
    if (dd < 1e-12 || dd > p.R + q.R + 1e-9 || dd < Math.abs(p.R - q.R) - 1e-9) return res;
    const a = (p.R * p.R - q.R * q.R + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, p.R * p.R - a * a));
    const u = norm(sub(q.c, p.c)), m = add(p.c, mul(u, a));
    res.push(add(m, mul(P2(-u.r, u.z), h)), add(m, mul(P2(u.r, -u.z), h)));
    return res;
  }
  const nearest = (pts, P) => pts.reduce((best, x) => (!best || dist(x, P) < dist(best, P) ? x : best), null);
  // Element um d zur Seite side ('R'|'L') versetzen
  function offsetElem(e, d, side) {
    if (e.t === 'L') {
      const n = mul(side === 'R' ? rightN(tanAt(e)) : leftN(tanAt(e)), d);
      return { ...e, a: add(e.a, n), b: add(e.b, n) };
    }
    const t = tanAt(e, false), n = side === 'R' ? rightN(t) : leftN(t);
    const outward = dot(n, sub(e.a, e.c)) > 0;
    const R2 = outward ? e.R + d : e.R - d;
    if (R2 < 1e-6) return null;
    const k = R2 / e.R;
    return { ...e, R: R2, a: add(e.c, mul(sub(e.a, e.c), k)), b: add(e.c, mul(sub(e.b, e.c), k)) };
  }
  // Konturzug (Elementliste) versetzen – Ecken: außen Kreisbogen um die Ecke, innen Schnittpunkt
  function offsetChain(chain, d, side) {
    if (d < EPS) return chain.map(e => ({ ...e }));
    const off = [];
    for (const e of chain) { const o = offsetElem(e, d, side); if (!o) return { error: 'Ein Kreisbogen der Kontur ist kleiner als der Schneidenradius.' }; off.push(o); }
    const out = [];
    for (let i = 0; i < off.length; i++) {
      let o = { ...off[i] };
      if (out.length) {
        const prev = out[out.length - 1], orig = chain[i - 1], corner = orig.b;
        const t1 = tanAt(orig, true), t2 = tanAt(chain[i], false), cr = cross(t1, t2);
        if (dist(prev.b, o.a) > 1e-6) {
          const gap = (side === 'R' && cr > 0) || (side === 'L' && cr < 0) || (Math.abs(cr) < 1e-9 && dot(t1, t2) < 0);
          if (gap) out.push({ t: 'A', a: prev.b, b: o.a, c: corner, R: d, cw: side === 'L', join: true, line: chain[i].line });
          else {
            const X = nearest(interPrim(prev, o), corner);
            if (X && dist(X, corner) < 4 * d + 1) {
              prev.b = X; o.a = X;
              if (prev.t === 'L' && dot(sub(prev.b, prev.a), tanAt(chain[i - 1], true)) < -1e-9) prev.b = prev.a;   // ganz weggefallen
            } else out.push({ t: 'L', a: prev.b, b: o.a, line: chain[i].line });
          }
        }
      }
      out.push(o);
    }
    return out.filter(e => elemLen(e) > 1e-7);
  }
  // Polylinie eines Konturzugs
  function chainPts(chain, tol) {
    const pts = [];
    for (const e of chain) { const p = pointsOf(e, tol); if (pts.length) p.shift(); pts.push(...p); }
    return pts;
  }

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
    bohrer: { grp: 'Bohren', name: 'Spiralbohrer HSS 118°', short: 'Bohrer', def: 'Spiralbohrer', r: 0, bohr: true }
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
    8: { typ: 'bohrer', r: 0, d: 20, name: 'Spiralbohrer Ø20' }
  };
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
    const arcPts = (c, a0, a1, n = 8) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push(P2(c.z + r * Math.cos(a), c.r + r * Math.sin(a))); } return o; };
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
      const { v1, v2, tip, out, sgn } = insertPose(t);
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
      void sgn;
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
    if (T.bohr) { const R = (+t.d || 10) / 2, L0 = R / Math.tan(drillHalf(t)) + Math.max(20, +t.L || Math.max(40, R * 6)); return [{ poly: [P2(L0, -R - 4), P2(L0 + 45, -R - 4), P2(L0 + 45, R + 4), P2(L0, R + 4)], bar: { rc: 0, R: R + 4 }, w0: -R - 4, w1: R + 4 }]; }
    return [];
  }
  // Umriss des Halters in der Schnittebene (für 2D)
  function holderShape(t) { const p = holderParts(t); return p.length ? convex(p.flatMap(x => x.poly)) : []; }

  /* ---------- Freistichformen (G85) ---------- */
  function freistich(H, Rc, za, I, K, SX) {
    // Ecke (za, Rc): Zylinder Rc, rechts davon; Planschulter bei za nach oben. Rückgabe: Punkte ab Beginn auf dem Zylinder.
    const R0 = Rc + (SX || 0);
    if (H === 1) {                        // DIN 76 – Gewindefreistich
      const t = I, f = K, a = Math.tan(30 * Math.PI / 180) * t, rr = Math.min(0.5 * t, 0.5);
      return [P2(za + f, R0), P2(za + f - a - (SX || 0), Rc - t), P2(za + rr, Rc - t), P2(za, Rc - t + rr), P2(za, R0 + 0.01)];
    }
    // DIN 509 Form E (H2) / F (H3): R0,6 × 0,2
    const t1 = 0.2, f = 2.0, rr = 0.6, a = t1 / Math.tan(15 * Math.PI / 180);
    const pts = [P2(za + f, R0), P2(za + f - a - (SX || 0) / Math.tan(15 * Math.PI / 180), Rc - t1)];
    const zf = H === 3 ? za - 0.1 : za;
    // Bogen R0,6 in der Ecke (Boden → Planfläche)
    const c = P2(zf + rr, Rc - t1 + rr);
    for (let i = 0; i <= 6; i++) { const al = -Math.PI / 2 - (Math.PI / 2) * i / 6; pts.push(P2(c.z + rr * Math.cos(al), c.r + rr * Math.sin(al))); }
    if (H === 3) pts.push(P2(zf, Rc + 0.4), P2(za, Rc + 0.5));
    return pts;
  }

  /* ---------- Interpreter ---------- */
  const VRAPID = 8000;            // Eilgang mm/min
  const NMAX = 4500;              // Höchstdrehzahl der Maschine

  function run(program, cfg = {}) {
    const tools = cfg.tools || DEFAULT_TOOLS;
    const st = cfg.stock || { D: 50, L: 100, di: 0, E: 30, planz: 1 };
    const msgs = [], moves = [], contours = [];
    const used = new Set();
    let stopped = false;
    const msg = (lvl, line, text, key) => { if (key && msgs.some(m => m.key === key)) return; msgs.push({ lvl, line, text, key }); };
    class Stop extends Error { }
    const fail = (line, text) => { msg('err', line, text); throw new Stop(text); };

    // Maschine / Nullpunkte (z-Werte in Maschinenkoordinaten)
    const A = st.L - st.E;                       // Auskraglänge
    const wz = A - (st.planz || 0);              // Werkstücknullpunkt G54: fertige Planfläche
    const ZERO = { 54: wz, 55: wz + ((cfg.zero || {})[55] || 0), 56: wz + ((cfg.zero || {})[56] || 0), 57: wz + ((cfg.zero || {})[57] || 0) };
    const WWP = cfg.wwp || { x: 160, z: 150 };   // Werkzeugwechselpunkt (Durchmesser, z ab W)
    const home = P2(WWP.z + wz, WWP.x / 2);

    const s = {
      pos: P2(home.z, home.r), mot: 0, abs: true, g95: true, g96: false, S: 0, Svc: 0, F: 0, E: 0, nmax: 0, spin: 0, cool: false,
      T: 0, srk: 40, zero: null, shift: P2(0, 0), time: 0, n: 0, ended: false
    };
    const toolOf = n => tools[n];
    const curTool = () => toolOf(s.T);
    const W0 = () => P2((s.zero === null ? 0 : ZERO[s.zero]) + s.shift.z, s.shift.r);
    const toW = p => P2(p.z - W0().z, p.r - W0().r);
    const fromW = p => P2(p.z + W0().z, p.r + W0().r);

    function rpm(rRad) {
      if (!s.spin) return 0;
      let n;
      if (s.g96) {
        const D = Math.max(0.5, 2 * Math.abs(rRad));
        n = 1000 * s.Svc / (Math.PI * D);
        if (s.nmax > 0) n = Math.min(n, s.nmax);
      } else n = s.S;
      return Math.max(0, Math.min(n, NMAX));
    }
    let curLine = 0;
    function feedRate(rRad, fine) {
      const f = fine && s.E > 0 ? s.E : s.F;
      if (!s.g95) return f;
      const n = rpm(rRad);
      return f * n;
    }
    // eine Bewegung des Bezugspunkts P (Maschinenkoordinaten)
    const snap = () => ({ F: s.F, E: s.E, S: s.S, Svc: s.Svc, nmax: s.nmax, spin: s.spin, cool: s.cool, g95: s.g95, g96: s.g96, T: s.T, srk: s.srk });
    function emit(a, b, kind, extra = {}) {
      const L = dist(a, b);
      if (L < 1e-9 && !extra.dwell) return;
      const keep = snap();
      if (extra.st) Object.assign(s, extra.st);
      let dt, vf = 0;
      try {
        if (kind === 'G0') dt = L / (VRAPID / 60);
        else if (extra.dwell !== undefined) dt = extra.dwell;
        else if (extra.thread) { vf = extra.thread * Math.max(1, rpm((a.r + b.r) / 2)); dt = L / (Math.max(vf, 1) / 60); }
        else {
          if (!(s.F > 0)) fail(curLine, 'Kein Vorschub programmiert – F fehlt (z. B. F0.2 für 0,2 mm pro Umdrehung).');
          if (s.g95 && !s.spin) msg('err', curLine, 'Vorschub pro Umdrehung (G95) bei stehender Spindel – erst die Spindel mit M3 oder M4 einschalten.', 'g95spin' + curLine);
          vf = feedRate((a.r + b.r) / 2, extra.fine);
          dt = L / (Math.max(vf, 1) / 60);
        }
      } finally { if (extra.st) Object.assign(s, keep); }
      const S0 = extra.st || s;
      const m = {
        a: P2(a.z, a.r), b: P2(b.z, b.r), kind, line: curLine, tool: S0.T, t0: s.time, dt,
        n: Math.round((() => { const k2 = snap(); Object.assign(s, S0); const n = rpm((a.r + b.r) / 2); Object.assign(s, k2); return n; })()),
        vf: Math.round(vf), spin: S0.spin, cool: S0.cool, F: S0.F, g95: S0.g95, g96: S0.g96, Svc: S0.Svc, srk: S0.srk
      };
      if (extra.thread) m.pitch = extra.thread;
      if (extra.cycle) m.cycle = extra.cycle;
      moves.push(m);
      s.time += dt;
      if (kind !== 'G0' && m.tool) used.add(m.tool);
    }
    const moveTo = (b, kind, extra) => { emit(s.pos, b, kind, extra); s.pos = P2(b.z, b.r); };

    /* --- Konturelemente: Übergänge RN, Freistich G85, Schneidenradiuskorrektur --- */
    let pend = null;          // letztes Element, wartet auf das nächste (RN, Ecke der SRK, G85)
    let srkPrev = null;       // letztes versetztes Element (SRK)
    let srkStartPending = false;
    let collecting = null;    // Konturbeschreibung eines Zyklus (G81/G82)
    let lastProgEnd = null;   // programmierte Position (ohne SRK)

    function elemOut(e) {
      // Element an die Ausgabe: Zyklus-Kontur sammeln, sonst (ggf. mit SRK) fahren
      if (collecting) { collecting.chain.push(e); return; }
      if (s.srk === 40 || e.rapid && !srkPrev && !srkStartPending) { emitElem(e, P2(0, 0)); return; }
      srkFeed(e);
    }
    function emitElem(e, off) {
      const kind = e.rapid ? 'G0' : e.t === 'A' ? (e.cw ? 'G2' : 'G3') : 'G1';
      const pts = e.t === 'L' ? [e.a, e.b] : pointsOf(e, 0.005);
      const keep = curLine; curLine = e.line;
      // Startpunkt kann bei SRK-Übergängen abweichen → verbinden
      const start = sub(pts[0], off);
      if (dist(s.pos, start) > 1e-6) moveTo(start, kind === 'G0' ? 'G0' : 'G1', { fine: e.fine, st: e.st });
      for (let i = 1; i < pts.length; i++) moveTo(sub(pts[i], off), kind, { fine: e.fine, st: e.st });
      curLine = keep;
    }
    function srkFeed(e) {
      const t = curTool(), r = +t.r || 0, off = noseOff(t), side = s.srk === 41 ? 'L' : 'R';
      const o = offsetElem(e, r, side);
      if (!o) fail(e.line, `Kreisradius ${fmt(e.R)} mm ist kleiner als der Schneidenradius ${fmt(r)} mm.`);
      if (!srkPrev) {
        // Anfahren: von der aktuellen Lage auf den versetzten Startpunkt
        const keep = curLine; curLine = e.line;
        moveTo(sub(o.a, off), e.rapid ? 'G0' : 'G1', { st: e.st });
        curLine = keep;
        srkPrev = o; srkPrev.orig = e; srkStartPending = false;
        return;
      }
      // Ecke zwischen srkPrev und o
      const orig1 = srkPrev.orig, corner = orig1.b, t1 = tanAt(orig1, true), t2 = tanAt(e, false), cr = cross(t1, t2);
      let pre = srkPrev;
      let joinArc = null;
      if (dist(pre.b, o.a) > 1e-6) {
        const gap = (side === 'R' && cr > 0) || (side === 'L' && cr < 0) || (Math.abs(cr) < 1e-9 && dot(t1, t2) < 0);
        if (gap) joinArc = { t: 'A', a: pre.b, b: o.a, c: corner, R: r, cw: side === 'L', line: e.line, rapid: e.rapid, st: e.st };
        else {
          const X = nearest(interPrim(pre, o), corner);
          if (X && dist(X, corner) < 4 * r + 1) { pre.b = X; o.a = X; }
          else msg('warn', e.line, 'Schneidenradiuskorrektur: Ecke nicht auflösbar – Kontur prüfen.', 'srkx' + e.line);
        }
      }
      emitElem(pre, off);
      if (joinArc) emitElem(joinArc, off);
      srkPrev = o; srkPrev.orig = e;
    }
    function srkFlush() {
      if (srkPrev) { emitElem(srkPrev, noseOff(curTool())); srkPrev = null; }
    }

    function pushElem(e) {
      // RN-Übergang zum vorigen Element
      if (pend) {
        const p = pend;
        if (p.rn) {
          const res = transition(p, e, p.rn);
          if (!res) msg('warn', p.line, `RN${p.rn > 0 ? '+' : ''}${fmt(p.rn)}: Übergang zum nächsten Element nicht möglich (zu kurz oder tangential).`, 'rnx' + p.line);
          else { p.b = res.p1; e = { ...e, a: res.p2 }; if (p.t === 'A') fixArc(p); if (e.t === 'A') fixArc(e); elemOut(p); elemOut(res.el); pend = e; return; }
        }
        elemOut(p);
      }
      pend = e;
    }
    function flushPend(reason) {
      if (pend) {
        if (pend.rn) msg('warn', pend.line, `RN wirkt erst zusammen mit dem nächsten Konturelement – hier folgt keines (${reason}).`, 'rnend' + pend.line);
        elemOut(pend); pend = null;
      }
    }
    function fixArc(e) { e.R = dist(e.c, e.a); }
    // Verrundung (rn>0) bzw. Fase (rn<0) zwischen e1 und e2 an deren gemeinsamem Punkt
    function transition(e1, e2, rn) {
      const P = e1.b, t1 = tanAt(e1, true), t2 = tanAt(e2, false), cr = cross(t1, t2);
      if (Math.abs(cr) < 1e-6) return null;
      if (rn < 0) {
        const w = -rn;
        const p1 = alongBack(e1, w), p2 = alongFwd(e2, w);
        if (!p1 || !p2) return null;
        return { p1, p2, el: { t: 'L', a: p1, b: p2, line: e1.line, fine: true, st: e1.st } };
      }
      const r = rn, side = cr > 0 ? 'L' : 'R';
      const o1 = offsetElem(e1, r, side), o2 = offsetElem(e2, r, side);
      if (!o1 || !o2) return null;
      const C = nearest(interPrim(o1, o2), P);
      if (!C) return null;
      const foot = (e, X) => e.t === 'L' ? (() => { const d = norm(sub(e.b, e.a)); return add(e.a, mul(d, dot(sub(X, e.a), d))); })() : add(e.c, mul(norm(sub(X, e.c)), e.R));
      const p1 = foot(e1, C), p2 = foot(e2, C);
      if (e1.t === 'L' && dot(sub(p1, e1.a), t1) < -1e-6) return null;
      if (e2.t === 'L' && dot(sub(e2.b, p2), t2) < -1e-6) return null;
      return { p1, p2, el: { t: 'A', a: p1, b: p2, c: C, R: r, cw: cr < 0, line: e1.line, fine: true, st: e1.st } };
    }
    function alongBack(e, w) {
      if (e.t === 'L') { const L = dist(e.a, e.b); if (w > L + 1e-9) return null; return add(e.b, mul(norm(sub(e.a, e.b)), w)); }
      const X = nearest(interPrim(e, { t: 'A', c: e.b, R: w }).filter(q => dist(q, e.a) < dist(e.a, e.b) + w), e.a);
      return X;
    }
    function alongFwd(e, w) {
      if (e.t === 'L') { const L = dist(e.a, e.b); if (w > L + 1e-9) return null; return add(e.a, mul(norm(sub(e.b, e.a)), w)); }
      return nearest(interPrim(e, { t: 'A', c: e.a, R: w }), e.b);
    }

    /* --- Zielpunkt aus X/XA/XI, Z/ZA/ZI (programmierte Lage, Maschinenkoordinaten) --- */
    function target(W, from) {
      const f = toW(from);
      let z = f.z, r = f.r, any = false;
      if (W.X !== undefined) { r = s.abs ? W.X / 2 : f.r + W.X; any = true; }
      if (W.XA !== undefined) { r = W.XA / 2; any = true; }
      if (W.XI !== undefined) { r = f.r + W.XI; any = true; }
      if (W.Z !== undefined) { z = s.abs ? W.Z : f.z + W.Z; any = true; }
      if (W.ZA !== undefined) { z = W.ZA; any = true; }
      if (W.ZI !== undefined) { z = f.z + W.ZI; any = true; }
      return { p: fromW(P2(z, r)), any };
    }
    const progPos = () => (pend ? pend.b : lastProgEnd || s.pos);

    /* --- Bögen --- */
    function arcElem(W, from, cw, line) {
      const T = target(W, from);
      let b = T.p;
      let c = null;
      const fw = toW(from);
      if (W.I !== undefined || W.K !== undefined || W.IA !== undefined || W.KA !== undefined) {
        const cr = W.IA !== undefined ? W.IA / 2 : fw.r + (W.I || 0);
        const cz = W.KA !== undefined ? W.KA : fw.z + (W.K || 0);
        c = fromW(P2(cz, cr));
        if (!T.any && W.AO !== undefined) {
          const a0 = ang(c, from), a1 = a0 + (cw ? -1 : 1) * W.AO * Math.PI / 180, R = dist(c, from);
          b = P2(c.z + R * Math.cos(a1), c.r + R * Math.sin(a1));
        } else if (!T.any) fail(line, 'Kreisbogen: Endpunkt fehlt (X/Z oder Öffnungswinkel AO).');
        const R1 = dist(c, from), R2 = dist(c, b);
        if (Math.abs(R1 - R2) > 0.01) fail(line, `Kreisbogen: Start- und Endpunkt liegen nicht gleich weit vom Mittelpunkt entfernt (${fmt(R1)} / ${fmt(R2)} mm). I und K prüfen – I ist ein Radiusmaß.`);
        return { t: 'A', a: from, b, c, R: R1, cw, line, full: dist(from, b) < 1e-6 };
      }
      if (W.R !== undefined) {
        if (!T.any) fail(line, 'Kreisbogen mit R: Endpunkt X/Z fehlt.');
        const R = Math.abs(W.R), d = dist(from, b);
        if (d < 1e-9) fail(line, 'Kreisbogen: Start- und Endpunkt sind gleich.');
        if (d > 2 * R + 1e-6) fail(line, `Kreisbogen: Radius R${fmt(R)} ist zu klein für den Abstand ${fmt(d)} mm zwischen Start- und Endpunkt.`);
        const m = mul(add(from, b), 0.5), h = Math.sqrt(Math.max(0, R * R - d * d / 4)), u = norm(sub(b, from));
        const big = W.O === 2;
        // kurzer Bogen: Mittelpunkt links der Sehne bei G3, rechts bei G2
        const left = (!cw) !== big;
        c = add(m, mul(left ? leftN(u) : rightN(u), h));
        return { t: 'A', a: from, b, c, R, cw, line };
      }
      fail(line, 'Kreisbogen: Radius R oder Mittelpunkt I/K angeben.');
    }

    /* --- Zyklen --- */
    function needTool(line, kinds, what) {
      const t = curTool();
      if (!t) fail(line, `${what}: Kein Werkzeug eingewechselt – vorher T… aufrufen.`);
      const T = TOOLTYPES[t.typ] || {};
      if (kinds && !kinds.some(k => T[k] !== undefined && T[k] !== false)) msg('warn', line, `${what}: Werkzeug T${s.T} (${T.short || t.typ}) ist dafür ungeeignet.`, 'tk' + line);
      return t;
    }
    function roughing(cyc, line) {
      const { W, chain, start, axial } = cyc;
      if (!chain.length) fail(line, `${axial ? 'G82' : 'G81'}: Keine Kontur zwischen Zyklusaufruf und G80.`);
      const t = needTool(line, ['srk'], axial ? 'G82 Planschruppen' : 'G81 Längsschruppen');
      const r = +t.r || 0, off = noseOff(t);
      const D = W.D;
      const H = W.H || 1;
      if (!(D > 0) && H !== 4) fail(line, 'Zustellung D fehlt (z. B. D2).');
      const AX = (W.AX || 0) / 2, AZ = W.AZ || 0;
      const inner = (TOOLTYPES[t.typ] || {}).srk === 'innen';
      const side = 'R';
      // Kontur mit Aufmaß: als Kette um AX/AZ verschoben (näherungsweise: Punktverschiebung)
      const shift = e => ({ ...e, a: P2(e.a.z + AZ, e.a.r + (inner ? -AX : AX)), b: P2(e.b.z + AZ, e.b.r + (inner ? -AX : AX)), c: e.c ? P2(e.c.z + AZ, e.c.r + (inner ? -AX : AX)) : undefined });
      const chainA = (AX || AZ) ? chain.map(shift) : chain;
      // Bahn des Schneidenmittelpunkts entlang der Kontur
      let dir = side;
      { // Seite: Werkzeug liegt außerhalb des Werkstoffs – am Element mit der deutlichsten Richtung bestimmen
        let best = null, bv = -1;
        for (const e of chain) { const tt = tanAt(e, false); const v = axial ? Math.abs(tt.r) : Math.abs(tt.z); if (v > bv) { bv = v; best = tt; } }
        const n = rightN(best);
        dir = inner ? (n.r < 0 ? 'R' : 'L') : (axial ? (n.z > 0 ? 'R' : 'L') : (n.r > 0 ? 'R' : 'L'));
      }
      const offPath = offsetChain(chainA, r, dir);
      if (offPath.error) fail(line, offPath.error);
      const pts = chainPts(offPath, 0.01);
      const fin = offsetChain(chain, r, dir);
      const finPts = fin.error ? pts : chainPts(fin, 0.005);
      const kname = axial ? 'G82' : 'G81';
      const cmove = (b, kind, fine) => moveTo(b, kind, { cycle: kname, fine });
      const P0 = P2(start.z, start.r);
      const lift = 1;
      if (!axial) {
        // Längsschruppen: Ebenen in r
        const sgn = inner ? 1 : -1;               // Zustellrichtung
        const Plim = (inner ? Math.max(...pts.map(p => p.r)) : Math.min(...pts.map(p => p.r))) - off.r;   // letzte Lage von P
        const levels = [];
        if (D > 0) {
          let x = P0.r;
          for (let k = 0; k < 500; k++) {
            x += sgn * D;
            if (inner ? x >= Plim - 1e-6 : x <= Plim + 1e-6) { levels.push(Plim); break; }
            levels.push(x);
          }
        }
        let prev = P0.r;
        for (const x of levels) {
          const cr = x + off.r;            // Höhe des Mittelpunkts
          // erster Treffer beim Fahren in -Z ab P0.z
          let zc = -Infinity, hi = -1;
          for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1], b = pts[i];
            if ((a.r - cr) * (b.r - cr) <= 0 && Math.abs(a.r - b.r) > 1e-12) {
              const z = a.z + (cr - a.r) * (b.z - a.z) / (b.r - a.r);
              if (z <= P0.z + off.z + 1e-9 && z > zc) { zc = z; hi = i; }
            } else if (Math.abs(a.r - cr) < 1e-12 && Math.abs(b.r - cr) < 1e-12) { const z = Math.min(Math.max(a.z, b.z), P0.z + off.z); if (z > zc) { zc = z; hi = i; } }
          }
          if (!isFinite(zc)) { zc = Math.min(...pts.map(p => p.z)); hi = pts.length; }
          const zP = zc - off.z;
          if (zP >= P0.z - 1e-6) { prev = x; continue; }
          cmove(P2(P0.z, x), 'G0');
          cmove(P2(zP, x), 'G1');
          if (H === 2 || H === 24) {
            // entlang der Kontur bis zur vorigen Ebene auswinkeln
            // ab dem Treffpunkt der Kontur folgen, bis die vorige Schnittebene erreicht ist
            for (let i = hi; i < pts.length; i++) {
              const a = pts[i - 1], p = pts[i];
              const pr = p.r - off.r;
              if (inner ? pr <= prev : pr >= prev) {
                const ar = a.r - off.r;
                if (Math.abs(pr - ar) > 1e-9) { const t = (prev - ar) / (pr - ar); cmove(P2(a.z + (p.z - a.z) * t - off.z, prev), 'G1'); }
                break;
              }
              cmove(P2(p.z - off.z, pr), 'G1');
            }
            cmove(P2(s.pos.z + lift, s.pos.r - sgn * lift), 'G1');
          } else cmove(P2(zP + lift, x - sgn * lift), 'G1');
          cmove(P2(P0.z, s.pos.r), 'G0');
          prev = x;
        }
      } else {
        // Planschruppen: Ebenen in z, Schnitt in -r
        const zmin = Math.min(...pts.map(p => p.z));
        const Plim = zmin - off.z;
        const levels = [];
        if (D > 0) {
          let z = P0.z;
          for (let k = 0; k < 500; k++) { z -= D; if (z <= Plim + 1e-6) { levels.push(Plim); break; } levels.push(z); }
        }
        for (const z of levels) {
          const cz = z + off.z;
          let rc = -Infinity;
          for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1], b = pts[i];
            if ((a.z - cz) * (b.z - cz) <= 0 && Math.abs(a.z - b.z) > 1e-12) {
              const rr = a.r + (cz - a.z) * (b.r - a.r) / (b.z - a.z);
              if (rr <= P0.r + off.r + 1e-9 && rr > rc) rc = rr;
            }
          }
          const rP = isFinite(rc) ? rc - off.r : -r;
          if (rP >= P0.r - 1e-6) continue;
          cmove(P2(z, P0.r), 'G0');
          cmove(P2(z, rP), 'G1');
          cmove(P2(z + lift, rP + lift), 'G1');
          cmove(P2(s.pos.z, P0.r), 'G0');
        }
      }
      // Konturschnitt
      if (H === 3 || H === 24 || H === 4) {
        const path = H === 3 ? pts : finPts;
        const first = path[0];
        cmove(P2(first.z - off.z, axial ? P0.r : s.pos.r), 'G0');
        cmove(P2(first.z - off.z, first.r - off.r), 'G0');
        for (let i = 1; i < path.length; i++) cmove(P2(path[i].z - off.z, path[i].r - off.r), 'G1', H !== 3);
        const endP = path[path.length - 1];
        cmove(P2(endP.z - off.z + (axial ? lift : 0), endP.r - off.r + (axial ? 0 : (inner ? -lift : lift))), 'G1');
      }
      cmove(P2(s.pos.z, P0.r), 'G0');
      cmove(P0, 'G0');
      contours.push({ line, pts: chainPts(chain, 0.01) });
    }

    function drilling(W, line) {
      const t = needTool(line, ['bohr'], 'G84 Bohren');
      void t;
      const z0 = s.pos.z;
      if (Math.abs(s.pos.r) > 0.01) msg('warn', line, `G84: Der Bohrer steht nicht in der Drehmitte (X${fmt(2 * toW(s.pos).r)}) – vorher G0 X0 fahren.`, 'g84x' + line);
      let zb;
      if (W.ZA !== undefined) zb = fromW(P2(W.ZA, 0)).z;
      else if (W.ZI !== undefined) zb = z0 + W.ZI;
      else fail(line, 'G84: Bohrtiefe ZA oder ZI fehlt.');
      if (zb >= z0) fail(line, 'G84: Die Bohrtiefe liegt nicht vor dem Startpunkt (ZA kleiner als die aktuelle Z-Position wählen).');
      const V = W.V !== undefined ? W.V : 0, VB = W.VB !== undefined ? W.VB : 1;
      const surf = z0 - V;
      let D = W.D > 0 ? W.D : (zb - z0) * -1, DR = W.DR || 0, DM = W.DM || 0;
      let depth = surf, first = true;
      const pr = s.pos.r;
      const step = (b, kind) => moveTo(P2(b, pr), kind, { cycle: 'G84' });
      if (V > 0) step(surf, 'G0');
      while (depth > zb + 1e-9) {
        let d = first && W.DA > 0 ? W.DA : D;
        if (!first) { D = Math.max(DM, D - DR); d = D; }
        const next = Math.max(zb, depth - Math.max(d, 0.1));
        if (!first) step(depth + VB, 'G0');
        step(next, 'G1');
        depth = next;
        first = false;
        if (depth > zb + 1e-9) step(z0, 'G0');
      }
      if (W.U > 0) emit(s.pos, s.pos, 'G4', { dwell: W.U });
      step(z0, 'G0');
    }

    function grooveCorners(W, axial, line) {
      const XA = W.XA !== undefined ? W.XA / 2 : (W.XI !== undefined ? toW(s.pos).r + W.XI : NaN);
      const ZA = W.ZA !== undefined ? W.ZA : (W.ZI !== undefined ? toW(s.pos).z + W.ZI : NaN);
      if (!isFinite(XA) || !isFinite(ZA)) fail(line, `${axial ? 'G88' : 'G86'}: Lage des Einstichs fehlt (XA und ZA).`);
      if (!(W.ET > 0)) fail(line, `${axial ? 'G88' : 'G86'}: Einstichtiefe ET fehlt.`);
      if (!(W.EB > 0) && !(W.EO > 0)) fail(line, `${axial ? 'G88' : 'G86'}: Einstichbreite EB (am Grund) oder EO (an der Öffnung) fehlt.`);
      const ET = W.ET, as = (W.AS || 0) * Math.PI / 180, ae = (W.AE || 0) * Math.PI / 180;
      let EB = W.EB > 0 ? W.EB : W.EO - ET * (Math.tan(as) + Math.tan(ae));
      let EO = W.EO > 0 ? W.EO : EB + ET * (Math.tan(as) + Math.tan(ae));
      if (EB <= 0) fail(line, 'Einstich: Die Breite am Grund wird bei diesen Flankenwinkeln kleiner als 0.');
      // lokale Koordinaten: u = Breitenrichtung (+Z bzw. +X), v = Tiefe (0 an der Öffnung, ET am Grund)
      // Ecken: o+ (u=EO/2), o- (u=-EO/2), g- , g+  relativ zur Mitte der Öffnung
      const da = ET * Math.tan(as), de = ET * Math.tan(ae);
      const o1 = { u: 0, v: 0 }, o2 = { u: -EO, v: 0 }, g2 = { u: -EO + de, v: ET }, g1 = { u: -da, v: ET };
      const EP = W.EP || 1;
      // Bezugspunkt bestimmt die Verschiebung so, dass der gewählte Punkt auf (XA, ZA) liegt
      const ref = { 1: o1, 2: o2, 3: g2, 4: g1, 5: { u: -EO / 2, v: 0 }, 6: { u: (g1.u + g2.u) / 2, v: ET } }[EP];
      if (!ref) fail(line, 'Einstich: EP muss zwischen 1 und 6 liegen.');
      return { XA, ZA, ET, EB, EO, ref, pts: { o1, o2, g2, g1 }, EP };
    }
    function grooving(W, line, axial) {
      const t = needTool(line, ['stech'], axial ? 'G88 Axialeinstich' : 'G86 Radialeinstich');
      const T = TOOLTYPES[t.typ] || {};
      const b = +t.b || 3;
      const g = grooveCorners(W, axial, line);
      const inner = axial ? false : (W.LE === 2 || T.stech === 'innen');
      if (axial && T.stech !== 'axial') msg('warn', line, 'G88 braucht einen Planeinstechmeißel (axial).', 'g88t' + line);
      if (!axial && T.stech === 'axial') msg('warn', line, 'G86 braucht einen radialen Einstechmeißel.', 'g86t' + line);
      if (!axial && (W.LE === 2) !== (T.stech === 'innen')) msg('warn', line, W.LE === 2 ? 'LE2 (Inneneinstich) braucht einen Inneneinstechmeißel.' : 'Mit einem Inneneinstechmeißel LE2 (innen) programmieren.', 'le' + line);
      if (b > g.EB + 1e-6) fail(line, `Einstich: Die Breite am Grund (${fmt(g.EB)} mm) ist kleiner als die Werkzeugbreite (${fmt(b)} mm).`);
      const V = W.V !== undefined ? W.V : 1, D = W.D > 0 ? W.D : 0, AK = W.AK || 0;
      // Umrechnung lokal → Maschine
      const toM = (u, v) => {
        const du = u - g.ref.u, dv = v - g.ref.v;
        if (axial) return fromW(P2(g.ZA - dv, g.XA + du));                // Tiefe in -Z, Breite in +r
        return fromW(P2(g.ZA + du, inner ? g.XA + dv : g.XA - dv));       // Tiefe in -r (außen) / +r (innen)
      };
      const cyc = axial ? 'G88' : 'G86';
      const mv = (p, kind) => moveTo(p, kind, { cycle: cyc });
      // Werkzeug-Bezugspunkt: radial – linke Ecke (−Z) der Schneide; axial – untere Ecke (kleiner r)
      const Pof = (u, v) => toM(u, v);
      const uL = g.pts.g2.u + AK, uR = g.pts.g1.u - AK - b;   // Bereich für die linke Werkzeugkante am Grund
      const vB = g.ET - AK, vO = -V;
      const pos = [];
      if (uR < uL - 1e-9) pos.push((uL + uR) / 2);
      else { const n = Math.max(1, Math.ceil((uR - uL) / (b * 0.8))); for (let i = 0; i <= n; i++) pos.push(uL + (uR - uL) * i / n); }
      // Mitte zuerst, dann abwechselnd
      const order = [...pos].sort((p, q) => Math.abs(p - (uL + uR) / 2) - Math.abs(q - (uL + uR) / 2));
      for (const u of order) {
        mv(Pof(u, vO), 'G0');
        if (D > 0) {
          let v = 0;
          while (v < vB - 1e-9) {
            const nv = Math.min(vB, v + D);
            mv(Pof(u, nv), 'G1');
            v = nv;
            if (v < vB - 1e-9) { mv(Pof(u, v - 0.5), 'G0'); mv(Pof(u, v), 'G0'); }
          }
        } else mv(Pof(u, vB), 'G1');
        mv(Pof(u, vO), 'G0');
      }
      if (W.H === 14 || W.RO || W.LO || W.RG || W.LG || W.AS || W.AE) {
        // Schlichten: rechte Flanke mit der rechten Werkzeugecke, Grund, linke Flanke mit der linken Ecke
        const chf = (k) => W[k] || 0;
        const right = [];      // Punkte für die rechte Ecke (u-Werte des Profils)
        const o1 = g.pts.o1, g1 = g.pts.g1, g2 = g.pts.g2, o2 = g.pts.o2;
        const rch = chf('RO'), lch = chf('LO');
        right.push({ u: o1.u + Math.abs(rch) + 0.5, v: vO });
        if (rch) right.push({ u: o1.u + Math.abs(rch), v: 0 }, { u: o1.u - (rch < 0 ? 0 : 0), v: Math.abs(rch) });
        else right.push({ u: o1.u, v: 0 });
        right.push({ u: g1.u, v: g.ET });
        for (const p of right) mv(Pof(p.u - b, p.v), p === right[0] ? 'G0' : 'G1');
        mv(Pof(g2.u, g.ET), 'G1');
        const left = [{ u: g2.u, v: g.ET }];
        if (lch) left.push({ u: o2.u, v: Math.abs(lch) }, { u: o2.u - Math.abs(lch), v: 0 });
        else left.push({ u: o2.u, v: 0 });
        left.push({ u: o2.u - Math.abs(lch), v: vO });
        for (const p of left) mv(Pof(p.u, p.v), 'G1');
      }
      contours.push({ line, pts: [g.pts.o1, g.pts.g1, g.pts.g2, g.pts.o2].map(p => toM(p.u, p.v)) });
    }

    function threading(W, line, single) {
      const t = needTool(line, ['gew'], single ? 'G33 Gewindestrehlgang' : 'G31 Gewindezyklus');
      const T = TOOLTYPES[t.typ] || {};
      const inner = T.gew === 'innen';
      const F = W.F;
      if (!(F > 0)) fail(line, `${single ? 'G33' : 'G31'}: Gewindesteigung F fehlt (z. B. F1.5).`);
      if (!s.spin) fail(line, 'Gewinde: Die Spindel steht – vorher M3 oder M4.');
      if (single) {
        const T2 = target(W, s.pos);
        if (!T2.any) fail(line, 'G33: Endpunkt X/Z fehlt.');
        moveTo(T2.p, 'G33', { thread: F, cycle: 'G33' });
        return;
      }
      const e = target({ XA: W.XA, XI: W.XI, ZA: W.ZA, ZI: W.ZI, X: W.X, Z: W.Z }, s.pos);
      if (W.XS === undefined || W.ZS === undefined) fail(line, 'G31: Startpunkt XS und ZS angeben.');
      if (!(W.D > 0)) fail(line, 'G31: Gewindetiefe D fehlt.');
      const S0 = fromW(P2(W.ZS, W.XS / 2)), E0 = e.p;
      const D = W.D, Q = Math.max(1, Math.round(W.Q || Math.max(3, Math.ceil(D / 0.12)))), O = Math.max(0, Math.round(W.O || 0));
      const sg = inner ? 1 : -1, safe = 1.5;
      const P0 = P2(s.pos.z, s.pos.r);
      const mv = (p, kind, th) => moveTo(p, kind, { cycle: 'G31', thread: th });
      for (let i = 1; i <= Q + O; i++) {
        const k = Math.min(i, Q);
        const d = D * Math.sqrt(k / Q);
        let dz = 0;
        if (W.H === 14 && i <= Q) dz = (i % 2 ? 1 : -1) * 0.5 * (d - D * Math.sqrt((k - 1) / Q)) * Math.tan(Math.PI / 6);
        mv(P2(S0.z + dz, S0.r - sg * safe), 'G0');
        mv(P2(S0.z + dz, S0.r + sg * d), 'G0');
        mv(P2(E0.z + dz, E0.r + sg * d), 'G33', F);
        mv(P2(E0.z + dz, E0.r - sg * safe), 'G1', F);       // Rückzug am Gewindeende (im Auslauf)
      }
      mv(P2(S0.z, S0.r - sg * safe), 'G0');
      mv(P0, 'G0');
    }

    /* --- Programmstruktur: Hauptprogramm, Unterprogramme %L…, Satznummern --- */
    const lines = String(program || '').replace(/\r/g, '').split('\n');
    const subs = {};
    let mainEnd = lines.length;
    for (let i = 0; i < lines.length; i++) {
      const m = /^\s*%\s*L\s*(\d+)/i.exec(lines[i]);
      if (m) { if (mainEnd === lines.length) mainEnd = i; subs[+m[1]] = i + 1; }
    }
    const nOf = {};
    lines.forEach((l, i) => { const m = /^\s*N\s*(\d+)/i.exec(stripComment(l).code); if (m && nOf[+m[1]] === undefined) nOf[+m[1]] = i; });
    const parsed = lines.map((l, i) => {
      const sc = stripComment(l);
      if (sc.unclosed) msg('warn', i, 'Kommentar ohne schließende Klammer.', 'cm' + i);
      const code = sc.code.trim();
      if (!code || /^%/.test(code)) return null;
      const tk = tokenize(code);
      return { i, tk };
    });

    function execLine(i, kind) {
      const P = parsed[i];
      if (!P) return null;
      curLine = i;
      if (P.tk.error) fail(i, P.tk.error);
      const W = {}, G = [], M = [];
      for (const w of P.tk.words) {
        if (w.bare && !['G', 'M'].includes(w.a)) fail(i, `Adresse ${w.a} ohne Wert.`);
        if (w.a === 'G') { if (!Number.isInteger(w.v)) fail(i, `G-Befehl ohne gültige Nummer.`); G.push(w.v); }
        else if (w.a === 'M') M.push(w.v);
        else if (w.a === 'N') { /* Satznummer */ }
        else { if (W[w.a] !== undefined && w.a !== 'H') msg('warn', i, `Adresse ${w.a} mehrfach im Satz – der letzte Wert gilt.`, 'dup' + i + w.a); W[w.a] = w.v; if (w.a === 'RN') W.RNsign = w.sign; }
      }
      // Zyklusaufrufe, die die Kontur erwarten
      if (collecting && G.includes(80)) {
        flushPend('G80'); const cyc = collecting; collecting = null;
        s.pos = cyc.start;
        lastProgEnd = null;
        roughing(cyc, cyc.line);
        return null;
      }
      // modale Einstellungen
      for (const g of G) {
        if (g === 90) s.abs = true; else if (g === 91) s.abs = false;
        else if (g === 94) s.g95 = false; else if (g === 95) s.g95 = true;
        else if (g === 96) s.g96 = true; else if (g === 97) s.g96 = false;
        else if (g === 53) { s.zero = null; s.shift = P2(0, 0); }
        else if (g >= 54 && g <= 57) s.zero = g;
        else if (g === 50) s.shift = P2(0, 0);
        else if (g === 18 || g === 71 || g === 9) { /* Drehebene / mm / Genauhalt */ }
        else if (g === 17 || g === 19) fail(i, `G${g}: Bearbeitung mit angetriebenen Werkzeugen wird in CNC-Lab Drehen nicht unterstützt – nur G18 (Drehebene).`);
      }
      if (W.F !== undefined && !G.some(g => g === 31 || g === 33)) { if (W.F < 0) fail(i, 'F darf nicht negativ sein.'); s.F = W.F; }
      if (W.E !== undefined && !G.includes(85)) s.E = W.E;
      if (W.S !== undefined && !G.includes(92)) { if (s.g96) s.Svc = W.S; else s.S = W.S; }
      if (G.includes(92)) { if (!(W.S > 0)) fail(i, 'G92: Höchstdrehzahl S fehlt (z. B. G92 S3000).'); s.nmax = W.S; }
      if (G.includes(96) && W.S !== undefined) s.Svc = W.S;
      if (G.includes(97) && W.S !== undefined) s.S = W.S;
      if (s.g96 && s.Svc > 0 && !(s.nmax > 0)) msg('warn', i, 'Konstante Schnittgeschwindigkeit G96 ohne Drehzahlbegrenzung G92 – bei kleinem Durchmesser würde die Spindel sehr schnell drehen. Vorher z. B. G92 S3000.', 'g92');
      if (G.includes(59)) {
        const sh = P2(s.shift.z, s.shift.r);
        if (W.ZA !== undefined) sh.z = W.ZA; if (W.ZI !== undefined) sh.z += W.ZI;
        if (W.XA !== undefined) sh.r = W.XA / 2; if (W.XI !== undefined) sh.r += W.XI;
        if (sh.r !== 0) msg('warn', i, 'G59 mit X verschiebt die Drehmitte – beim Drehen normalerweise nur Z verschieben.', 'g59x' + i);
        s.shift = sh;
        return null;
      }
      // Werkzeugwechsel
      if (W.T !== undefined) {
        flushPend('Werkzeugwechsel'); srkFlush();
        const n = Math.round(W.T);
        if (n !== 0 && !toolOf(n)) fail(i, `Werkzeug T${n} ist in der Werkzeugtabelle nicht angelegt.`);
        if (s.srk !== 40) msg('warn', i, 'Werkzeugwechsel bei aktiver Schneidenradiuskorrektur – vorher G40.', 'tsrk' + i);
        // Abstand zum Werkstück prüfen
        const sz = toW(s.pos);
        const nearZ = s.pos.z < A + 15 && s.pos.z > -st.E - 5, nearR = s.pos.r < st.D / 2 + 15;
        if (s.T && n !== s.T && nearZ && nearR) msg('warn', i, `Werkzeugwechsel nahe am Werkstück (X${fmt(2 * sz.r, 1)} Z${fmt(sz.z, 1)}) – vorher mit G14 den Werkzeugwechselpunkt anfahren.`, 'tnear' + i);
        s.T = n;
        if (W.TC === undefined && n) msg('info', i, `Tipp: Mit dem Werkzeug die Korrekturnummer angeben, z. B. T${n} TC1.`, 'tc');
      }
      for (const m of M) {
        if (m === 3 || m === 4) s.spin = m;
        else if (m === 5) s.spin = 0;
        else if (m === 8) s.cool = true; else if (m === 9) s.cool = false;
        else if (m === 30 || m === 2) { s.ended = true; }
        else if (m === 17) { /* Unterprogrammende – unten */ }
        else if (m === 6 || m === 0 || m === 1 || m === 60) { /* Werkzeugwechsel / Halt */ }
        else msg('warn', i, `M${m} wird in CNC-Lab Drehen nicht ausgewertet.`, 'm' + m);
      }
      if (s.spin && s.g96 && !(s.Svc > 0)) msg('warn', i, 'G96 ohne Schnittgeschwindigkeit S – z. B. G96 S180.', 'g96s');
      // SRK
      for (const g of G) {
        if (g === 40) { if (s.srk !== 40) { flushPend('G40'); srkFlush(); } s.srk = 40; }
        if (g === 41 || g === 42) {
          const t = curTool();
          if (!t) fail(i, `G${g}: Kein Werkzeug eingewechselt.`);
          if (s.srk !== g) { flushPend('G4x'); srkFlush(); srkStartPending = true; }
          s.srk = g;
          if (!(+t.r > 0)) msg('info', i, `G${g}: Werkzeug T${s.T} hat keinen Schneidenradius – die Korrektur bewirkt nichts.`, 'srk0' + s.T);
        }
      }
      // Bewegungsart
      const motG = G.filter(g => g >= 0 && g <= 3);
      if (motG.length) s.mot = motG[motG.length - 1];
      const special = G.find(g => [4, 14, 22, 23, 31, 33, 81, 82, 84, 85, 86, 88].includes(g));
      if (special === 22) {
        if (!(W.L >= 0)) fail(i, 'G22: Unterprogrammnummer L fehlt.');
        if (subs[W.L] === undefined) fail(i, `Unterprogramm L${W.L} nicht gefunden. Lege es unterhalb des Hauptprogramms mit einer Kopfzeile %L${W.L} an und beende es mit M17.`);
        return { call: W.L, times: Math.max(1, Math.round(W.H || 1)) };
      }
      if (special === 23) {
        const ns = P.tk.words.filter((w, k) => w.a === 'N' && !(k === 0)).map(w => w.v);
        if (ns.length !== 2) fail(i, 'G23: Start- und Endsatznummer angeben, z. B. G23 N20 N50 H2.');
        const la = nOf[ns[0]], lb = nOf[ns[1]];
        if (la === undefined || lb === undefined) fail(i, `G23: Satznummer N${la === undefined ? ns[0] : ns[1]} nicht gefunden.`);
        if (lb < la || (i >= la && i <= lb)) fail(i, 'G23: Bereich ungültig.');
        return { repeat: [la, lb], times: Math.max(1, Math.round(W.H || 1)) };
      }
      if (special === 4) {
        flushPend('G4');
        const tsec = W.U !== undefined ? W.U : W.H !== undefined ? W.H : (W.F || 0);
        emit(s.pos, s.pos, 'G4', { dwell: Math.max(0, tsec) });
        return null;
      }
      if (special === 14) {
        flushPend('G14'); srkFlush();
        if (s.srk !== 40) msg('warn', i, 'G14 bei aktiver Schneidenradiuskorrektur – vorher G40.', 'g14srk' + i);
        const H = W.H || 0;
        if (H === 1) moveTo(P2(s.pos.z, home.r), 'G0');
        else if (H === 2) moveTo(P2(home.z, s.pos.r), 'G0');
        moveTo(home, 'G0');
        lastProgEnd = null;
        return null;
      }
      if (special === 81 || special === 82) {
        flushPend('Zyklus'); srkFlush();
        if (s.srk !== 40) msg('warn', i, 'Schruppzyklus bei aktiver Schneidenradiuskorrektur – der Zyklus berücksichtigt den Schneidenradius selbst.', 'cyc40' + i);
        collecting = { W, chain: [], start: P2(s.pos.z, s.pos.r), axial: special === 82, line: i };
        lastProgEnd = s.pos;
        return null;
      }
      if (special === 84) { flushPend('G84'); srkFlush(); drilling(W, i); lastProgEnd = null; return null; }
      if (special === 86 || special === 88) { flushPend('Einstich'); srkFlush(); const keep = P2(s.pos.z, s.pos.r); grooving(W, i, special === 88); moveTo(keep, 'G0'); lastProgEnd = null; return null; }
      if (special === 31 || special === 33) { flushPend('Gewinde'); srkFlush(); threading(W, i, special === 33); lastProgEnd = null; return null; }
      if (special === 85) {
        // Freistich an der Ecke XA/ZA – vorheriges Element ist der Zylinder davor
        const xa = W.XA !== undefined ? W.XA / 2 : W.X !== undefined ? W.X / 2 : NaN, za = W.ZA !== undefined ? W.ZA : W.Z;
        if (!isFinite(xa) || za === undefined) fail(i, 'G85: Lage XA und ZA des Freistichs angeben.');
        const H = W.H || 2;
        if (H === 1 && (!(W.I > 0) || !(W.K > 0))) fail(i, 'G85 H1 (DIN 76): Freistichtiefe I und Breite K angeben.');
        const corner = fromW(P2(za, xa));
        const p = pend;
        if (!p || p.t !== 'L' || Math.abs(p.b.r - p.a.r) > 1e-6 || dist(p.b, corner) > 0.01 || p.b.z > p.a.z) fail(i, 'G85: Der Freistich muss direkt nach einem Längselement (Zylinder in −Z) programmiert werden, das an der Ecke XA/ZA endet.');
        const pts = freistich(H, corner.r, corner.z, W.I, W.K, W.SX).map(q => q);
        if (p.a.z < pts[0].z + 0.05) fail(i, 'G85: Das Längselement davor ist kürzer als der Freistich.');
        p.b = pts[0];
        for (let k = 1; k < pts.length; k++) pushElem({ t: 'L', a: pts[k - 1], b: pts[k], line: i, fine: true, st: snap() });
        lastProgEnd = pts[pts.length - 1];
        // Ende liegt auf der Planschulter
        if (W.E > 0) { /* Eintauchvorschub – Zeit leicht vereinfacht */ }
        return null;
      }
      // Wegbefehle
      const T = target(W, progPos());
      const hasArcData = ['I', 'K', 'IA', 'KA', 'R', 'AO'].some(k => W[k] !== undefined);
      const lineGeom = W.D !== undefined || W.AS !== undefined;
      if (T.any || hasArcData || lineGeom) {
        if (!collecting && !s.T && s.mot !== 0) fail(i, 'Bewegung im Arbeitsgang ohne Werkzeug – vorher T… aufrufen.');
        const from = progPos();
        let e;
        if (s.mot === 2 || s.mot === 3) e = arcElem(W, from, s.mot === 2, i);
        else {
          let b = T.p;
          if (lineGeom) {
            if (!(W.AS !== undefined)) fail(i, 'Länge D braucht den Anstiegswinkel AS.');
            const a = W.AS * Math.PI / 180, dir = P2(Math.cos(a), Math.sin(a));
            if (W.D !== undefined) b = add(from, mul(dir, W.D));
            else if (W.X !== undefined || W.XA !== undefined || W.XI !== undefined) {
              const tr = toW(T.p).r, fr = toW(from).r;
              if (Math.abs(dir.r) < 1e-9) fail(i, 'AS: Bei waagerechter Strecke Z statt X angeben.');
              b = add(from, mul(dir, (tr - fr) / dir.r));
            } else if (W.Z !== undefined || W.ZA !== undefined || W.ZI !== undefined) {
              const tz = toW(T.p).z, fz = toW(from).z;
              if (Math.abs(dir.z) < 1e-9) fail(i, 'AS: Bei senkrechter Strecke X statt Z angeben.');
              b = add(from, mul(dir, (tz - fz) / dir.z));
            } else fail(i, 'AS: Zusätzlich D, X oder Z angeben.');
          }
          e = { t: 'L', a: from, b, line: i, rapid: s.mot === 0 };
        }
        e.st = snap();
        if (collecting && !collecting.started) { collecting.started = true; collecting.cstart = e.b; lastProgEnd = e.b; return null; }
        if (W.RN !== undefined) { if (s.mot === 0 && !collecting) msg('warn', i, 'RN im Eilgang wird nicht ausgeführt.', 'rn0' + i); else e.rn = W.RN; }
        if (toW(e.b).r < -((+(curTool() || {}).r || 0) + 0.5)) msg('warn', i, 'X ist negativ – das Werkzeug fährt deutlich über die Drehmitte hinaus.', 'xneg' + i);
        if (dist(e.a, e.b) < 1e-9 && e.t === 'L') return null;
        if (e.rapid && !collecting) { flushPend('Eilgang'); if (s.srk !== 40 && !srkPrev && !srkStartPending) { /* ohne Korrektur */ } }
        if (e.rapid && !collecting && s.srk === 40) { flushPend('Eilgang'); emitElem(e, P2(0, 0)); lastProgEnd = null; return null; }
        pushElem(e);
        lastProgEnd = e.b;
      } else if (G.some(g => g >= 1 && g <= 3) && !Object.keys(W).length) { /* nur Modalwechsel */ }
      return null;
    }

    function runRange(a, b, kind, depth) {
      if (depth > 8) fail(curLine, 'Zu viele verschachtelte Unterprogramme/Wiederholungen.');
      for (let i = a; i < b && !s.ended; i++) {
        const P = parsed[i];
        if (!P) continue;
        if (!P.tk.error && P.tk.words.some(w => w.a === 'M' && w.v === 17)) {
          if (kind === 'sub') { execLine(i, kind); return; }
          msg('warn', i, 'M17 (Unterprogrammende) im Hauptprogramm.', 'm17');
        }
        const r = execLine(i, kind);
        if (r && r.call !== undefined) {
          const start = subs[r.call];
          let end = lines.length;
          for (let k = start; k < lines.length; k++) if (/^\s*%/.test(lines[k])) { end = k; break; }
          for (let k = 0; k < r.times; k++) { flushPend('Unterprogramm'); runRange(start, end, 'sub', depth + 1); }
        } else if (r && r.repeat) {
          for (let k = 0; k < r.times; k++) runRange(r.repeat[0], r.repeat[1] + 1, kind, depth + 1);
        }
      }
    }

    try {
      runRange(0, mainEnd, 'main', 0);
      if (collecting) fail(collecting.line, `${collecting.axial ? 'G82' : 'G81'}: Die Konturbeschreibung wird nicht mit G80 abgeschlossen.`);
      flushPend('Programmende'); srkFlush();
      if (!s.ended) msg('warn', Math.max(0, mainEnd - 1), 'Programmende M30 fehlt.', 'm30');
    } catch (e) {
      if (!(e instanceof Stop)) { msg('err', curLine, 'Interner Fehler: ' + e.message); console.error(e); }
      stopped = true;
    }
    void stopped;
    if (!moves.length && !msgs.some(m => m.lvl === 'err')) msg('info', 0, 'Das Programm enthält keine Bewegungen.', 'nomove');
    return { moves, msgs, contours, toolsUsed: [...used], time: s.time, home, zero: ZERO, wz };
  }

  return { run, tokenize, stripComment, drillHalf, TOOLTYPES, ALIAS, DEFAULT_TOOLS, toolShape, holderShape, holderParts, insertPose, noseOff, convex, fmt, ADDR,
    _geo: { offsetChain, chainPts, interPrim, pointsOf, sweepOf, tanAt } };
})();
if (typeof module !== 'undefined') module.exports = DREH;
