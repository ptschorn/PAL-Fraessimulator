/* ===== PAL-Kern: Parser, Interpreter, Rohteil-Modell ===== */
// Als Funktion abgelegt, damit die Hintergrund-Threads (volumen.js) denselben Kern laden können
const PAL_FACTORY = () => {
  const ADDR = new Set([
    'N', 'G', 'M', 'X', 'Y', 'Z', 'XA', 'YA', 'ZA', 'XI', 'YI', 'ZI', 'I', 'J', 'K', 'IA', 'JA', 'KA', 'R', 'F', 'S', 'T', 'TC', 'TR', 'TL',
    'D', 'DL', 'AS', 'AO', 'O', 'RN', 'RP', 'AP', 'AI', 'L', 'H', 'U', 'WV', 'RR', 'WA', 'WI', 'AR', 'V', 'W', 'LP', 'BP', 'E',
    'AK', 'AL', 'EP', 'LZ', 'BZ', 'RZ', 'HA', 'HI', 'QM', 'RM', 'BA', 'Q', 'DI', 'OI', 'AN', 'RI', 'DA', 'DR', 'DM', 'VB',
    'CB', 'CM', 'AM', 'BM', 'BR', 'CR', 'DN', 'BG', 'DB', 'RH', 'DH', 'EC', 'FP'
  ]);
  /* Adressen mit Längen (bzw. Vorschub je Länge), die bei G70 von Zoll in mm umgerechnet werden */
  const INCH = ['X', 'Y', 'Z', 'XA', 'YA', 'ZA', 'XI', 'YI', 'ZI', 'I', 'J', 'K', 'IA', 'JA', 'KA', 'R', 'F', 'E', 'TR', 'TL', 'D', 'DL', 'RN', 'RP', 'RR', 'WV', 'V', 'W',
    'LP', 'BP', 'AK', 'AL', 'LZ', 'BZ', 'RZ', 'DA', 'DR', 'DM', 'VB', 'DI', 'RI', 'DN', 'RH', 'DH', 'FP'];
  const TOOLNAME = { drill: 'Spiralbohrer', center: 'NC-Anbohrer', tap: 'Gewindebohrer', chamfer: 'Fasenfräser', reamer: 'Reibahle', tslot: 'T-Nutenfräser', dovetail: 'Schwalbenschwanzfräser',
    bore: 'Ausdrehwerkzeug', csink: 'Kegelsenker', cbore: 'Flachsenker', cdrill: 'Zentrierbohrer', sdrill: 'Stufenbohrer', engrave: 'Gravierfräser', disc: 'Scheibenfräser', qround: 'Viertelkreisfräser', taper: 'konischer Schaftfräser', slotdrill: 'Bohrnutenfräser' };
  // Werkzeugarten mit gleicher Schneidengeometrie wie eine vorhandene Art
  const BASE = { slotdrill: 'flat', bore: 'torus', csink: 'center', engrave: 'chamfer', disc: 'tslot' };
  const baseType = tl => BASE[tl.type] || tl.type;
  const HOLE = ['drill', 'tap', 'reamer', 'bore', 'cbore', 'cdrill', 'sdrill'];   // Bohrwerkzeuge ohne seitliche Schneide
  const fmt = (v, d = 3) => (Math.round(v * 10 ** d) / 10 ** d).toString().replace('.', (typeof globalThis !== 'undefined' && globalThis.PAL_DEC) || ',');
  const RAD = Math.PI / 180;
  const ABORT = { abort: true };

  /* ---------- 2D-Vektoren ---------- */
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
  const len = a => Math.hypot(a.x, a.y);
  const unit = a => { const l = Math.hypot(a.x, a.y) || 1; return { x: a.x / l, y: a.y / l }; };
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const p3 = (x, y, z) => ({ x, y, z });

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
    const re = /([A-Z]{1,2})\s*=?\s*([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))?/y;
    let i = 0;
    while (i < s.length) {
      while (i < s.length && /\s/.test(s[i])) i++;
      if (i >= s.length) break;
      re.lastIndex = i;
      const m = re.exec(s);
      if (!m) {
        const bad = s.slice(i).trim().split(/\s+/)[0];
        return { error: `Unverständliches Wort „${bad}“ – erwartet wird Adressbuchstabe + Zahl, z. B. X10.` };
      }
      if (!ADDR.has(m[1])) {
        return { error: `Unbekannte Adresse „${m[1]}“ – wird in dieser Version nicht unterstützt.` };
      }
      words.push({ a: m[1], v: m[2] === undefined ? NaN : parseFloat(m[2].replace(',', '.')), bare: m[2] === undefined });
      i = re.lastIndex;
    }
    return { words };
  }

  const PLANES = {
    17: { ax: ['x', 'y', 'z'], ic: ['I', 'J'], name: 'XY' },
    18: { ax: ['z', 'x', 'y'], ic: ['K', 'I'], name: 'ZX' },
    19: { ax: ['y', 'z', 'x'], ic: ['J', 'K'], name: 'YZ' }
  };

  /* Kreisgeometrie im WKS: liefert Mittelpunkt (in Ebenenachsen), Radius, Endpunkt */
  function arcGeom(s, e, plane, dir, W, endGiven) {
    const P = PLANES[plane];
    const [A, B] = P.ax;
    const sa = s[A], sb = s[B];
    let ea = e[A], eb = e[B];
    const icA = P.ic[0], icB = P.ic[1];
    const hasR = W.R !== undefined;
    const hasIJ = [icA, icB, icA + 'A', icB + 'A'].some(k => W[k] !== undefined);
    let ca, cb;
    if (hasR && hasIJ) throw `R und ${icA}/${icB} dürfen nicht gemeinsam programmiert werden.`;
    if (W.AO !== undefined) {
      if (!hasIJ) throw 'AO (Öffnungswinkel) ist hier nur zusammen mit dem Mittelpunkt ' + icA + '/' + icB + ' bzw. ' + icA + 'A/' + icB + 'A möglich.';
      if (endGiven) throw 'AO und Endpunkt dürfen nicht gemeinsam programmiert werden.';
    }
    if (hasR) {
      let R = W.R;
      if (W.O === 2) R = -Math.abs(R);
      const chord = Math.hypot(ea - sa, eb - sb);
      if (Math.abs(R) < 1e-9) throw 'Radius R0 ist nicht zulässig.';
      if (chord < 1e-6) throw 'Vollkreis mit R ist nicht eindeutig – programmiere den Mittelpunkt mit ' + icA + '/' + icB + '.';
      if (chord > 2 * Math.abs(R) + 1e-4) throw `Radius R${fmt(Math.abs(R))} ist zu klein: Der Abstand Start–Endpunkt beträgt ${fmt(chord)} mm (mindestens R${fmt(chord / 2)} nötig).`;
      const h = Math.sqrt(Math.max(0, R * R - chord * chord / 4));
      const mx = (sa + ea) / 2, my = (sb + eb) / 2;
      const rx = (eb - sb) / chord, ry = -(ea - sa) / chord;
      const side = (dir === 2 ? 1 : -1) * (R > 0 ? 1 : -1);
      ca = mx + side * h * rx; cb = my + side * h * ry;
    } else if (hasIJ) {
      ca = W[icA + 'A'] !== undefined ? W[icA + 'A'] : sa + (W[icA] || 0);
      cb = W[icB + 'A'] !== undefined ? W[icB + 'A'] : sb + (W[icB] || 0);
    } else {
      throw `Kreismittelpunkt fehlt: ${icA}/${icB} (inkremental vom Startpunkt), ${icA}A/${icB}A (absolut) oder R programmieren.`;
    }
    const r0 = Math.hypot(sa - ca, sb - cb);
    if (r0 < 1e-6) throw 'Kreisradius ist 0 – Mittelpunkt liegt auf dem Startpunkt.';
    if (W.AO !== undefined) {
      const a0 = Math.atan2(sb - cb, sa - ca), a1 = a0 + (dir === 2 ? -1 : 1) * W.AO * RAD;
      ea = ca + r0 * Math.cos(a1); eb = cb + r0 * Math.sin(a1);
    }
    const r1 = Math.hypot(ea - ca, eb - cb);
    if (Math.abs(r0 - r1) > 0.01) throw `Endpunkt liegt nicht auf dem Kreis: Radius am Start ${fmt(r0)} mm, am Ende ${fmt(r1)} mm. ${icA}/${icB} prüfen (inkremental vom Startpunkt).`;
    return { ca, cb, r: r0, ea, eb, full: Math.hypot(ea - sa, eb - sb) < 1e-6 && W.AO === undefined };
  }

  function arcSweep(a0, a1, dir) {
    let sw = dir === 2 ? a0 - a1 : a1 - a0;
    while (sw <= 1e-9) sw += 2 * Math.PI;
    while (sw > 2 * Math.PI + 1e-9) sw -= 2 * Math.PI;
    return sw;
  }
  function arcSteps(r, sweep) {
    const tol = 0.004;
    const step = Math.min(Math.PI / 36, r > tol ? 2 * Math.acos(1 - tol / r) : Math.PI / 36);
    return Math.min(3000, Math.max(2, Math.ceil(sweep / step)));
  }

  /* Bogen in beliebiger Ebene (WKS) als Punktliste */
  function arcPtsPlane(s, e, plane, dir, g) {
    const [A, B, C] = PLANES[plane].ax;
    const a0 = Math.atan2(s[B] - g.cb, s[A] - g.ca), a1 = Math.atan2(g.eb - g.cb, g.ea - g.ca);
    const sweep = g.full ? 2 * Math.PI : arcSweep(a0, a1, dir);
    const n = arcSteps(g.r, sweep), sg = dir === 2 ? -1 : 1, pts = [];
    for (let k = 0; k <= n; k++) {
      const f = k / n, ang = a0 + sg * sweep * f, p = {};
      p[A] = g.ca + g.r * Math.cos(ang); p[B] = g.cb + g.r * Math.sin(ang); p[C] = s[C] + (e[C] - s[C]) * f;
      pts.push(p);
    }
    return pts;
  }

  /* Bogen in XY (Maschinenkoordinaten) aus Geometrieelement */
  function geoSweep(g) {
    const a0 = Math.atan2(g.s.y - g.c.y, g.s.x - g.c.x), a1 = Math.atan2(g.e.y - g.c.y, g.e.x - g.c.x);
    let sw = arcSweep(a0, a1, g.dir);
    if (g.full && sw > 2 * Math.PI - 1e-6) sw = 2 * Math.PI;
    return { a0, sw };
  }
  function geoPts(g) {
    if (g.type === 'line') return [{ ...g.s }, { ...g.e }];
    const { a0, sw } = geoSweep(g);
    const R = g.R, n = arcSteps(R, sw), sg = g.dir === 2 ? -1 : 1, pts = [];
    for (let k = 0; k <= n; k++) {
      const f = k / n, a = a0 + sg * sw * f;
      pts.push({ x: g.c.x + R * Math.cos(a), y: g.c.y + R * Math.sin(a), z: g.s.z + (g.e.z - g.s.z) * f });
    }
    pts[n] = { ...g.e };
    return pts;
  }
  function tanAt(g, atEnd) {
    if (g.type === 'line') return unit(sub(g.e, g.s));
    const u = unit(sub(atEnd ? g.e : g.s, g.c));
    return g.dir === 3 ? { x: -u.y, y: u.x } : { x: u.y, y: -u.x };
  }
  const sideN = (t, side) => (side === 41 ? { x: -t.y, y: t.x } : { x: t.y, y: -t.x });
  const xyLen = g => (g.type === 'line' ? dist(g.s, g.e) : g.R * geoSweep(g).sw);

  /* Äquidistante (Versatz) eines Elements */
  function offsetGeo(g, r, side, what) {
    if (g.type === 'line') {
      const n = sideN(tanAt(g), side);
      return { ...g, s: { ...g.s, ...add(g.s, mul(n, r)) }, e: { ...g.e, ...add(g.e, mul(n, r)) }, src: g };
    }
    const k = ((side === 41) === (g.dir === 3)) ? -1 : 1;
    const R2 = g.R + k * r;
    if (R2 <= 1e-6) throw `${what}: Der Radius ${fmt(r)} mm ist größer als der Innenradius R${fmt(g.R)} des Kreisbogens.`;
    const us = unit(sub(g.s, g.c)), ue = unit(sub(g.e, g.c));
    return { ...g, R: R2, s: { ...g.s, ...add(g.c, mul(us, R2)) }, e: { ...g.e, ...add(g.c, mul(ue, R2)) }, src: g };
  }
  function intersect(o1, o2, P) {
    const cands = [];
    const L = o => ({ p: o.s, d: unit(sub(o.e, o.s)) });
    const lineCircle = (l, c, R) => {
      const f = sub(l.p, c), b = dot(f, l.d), cc = dot(f, f) - R * R, disc = b * b - cc;
      if (disc < -1e-9) return [];
      const sq = Math.sqrt(Math.max(0, disc));
      return [add(l.p, mul(l.d, -b - sq)), add(l.p, mul(l.d, -b + sq))];
    };
    if (o1.type === 'line' && o2.type === 'line') {
      const a = L(o1), b = L(o2), den = cross(a.d, b.d);
      if (Math.abs(den) < 1e-12) return null;
      const t = cross(sub(b.p, a.p), b.d) / den;
      cands.push(add(a.p, mul(a.d, t)));
    } else if (o1.type === 'line' || o2.type === 'line') {
      const l = o1.type === 'line' ? o1 : o2, c = o1.type === 'line' ? o2 : o1;
      cands.push(...lineCircle(L(l), c.c, c.R));
    } else {
      const d = dist(o1.c, o2.c);
      if (d < 1e-9 || d > o1.R + o2.R + 1e-9 || d < Math.abs(o1.R - o2.R) - 1e-9) return null;
      const a = (o1.R * o1.R - o2.R * o2.R + d * d) / (2 * d), h = Math.sqrt(Math.max(0, o1.R * o1.R - a * a));
      const u = unit(sub(o2.c, o1.c)), m = add(o1.c, mul(u, a)), pn = { x: -u.y, y: u.x };
      cands.push(add(m, mul(pn, h)), add(m, mul(pn, -h)));
    }
    if (!cands.length) return null;
    cands.sort((p, q) => dist(p, P) - dist(q, P));
    return cands[0];
  }
  function footOn(g, X) {
    if (g.type === 'line') { const t = tanAt(g); return add(g.s, mul(t, dot(sub(X, g.s), t))); }
    return add(g.c, mul(unit(sub(X, g.c)), g.R));
  }
  function pointAlong(g, fromEnd, w) {
    if (g.type === 'line') { const t = tanAt(g); return fromEnd ? sub(g.e, mul(t, w)) : add(g.s, mul(t, w)); }
    const base = fromEnd ? g.e : g.s;
    const a = Math.atan2(base.y - g.c.y, base.x - g.c.x), sg = g.dir === 3 ? 1 : -1;
    const da = (fromEnd ? -1 : 1) * sg * w / g.R;
    return { x: g.c.x + g.R * Math.cos(a + da), y: g.c.y + g.R * Math.sin(a + da) };
  }
  function checkTrim(g, orig, what) {
    if (g.type === 'line') {
      if (dot(sub(g.e, g.s), sub(orig.e, orig.s)) <= 1e-9) throw what;
    } else {
      const s1 = geoSweep(g).sw, s0 = geoSweep(orig).sw;
      if (s1 > s0 + 1e-6) throw what;
    }
  }

  /* ============ Interpreter ============ */
  function run(program, cfg) {
    const lines = program.split(/\r?\n/);
    const msgs = [], moves = [], stops = [], contours = [];   // contours: programmierte Kontur bei G41/G42 (vor dem Versatz)
    const seen = new Set();
    const msg = (lvl, line, text, key) => {
      const k = key || (lvl + '|' + line + '|' + text);
      if (seen.has(k)) return; seen.add(k);
      msgs.push({ lvl, line, text });
    };
    const fail = (ln, text) => { msg('err', ln, text); throw ABORT; };

    // Abschnitte: Hauptprogramm und Unterprogramme %L…
    const subs = {}, headers = [];
    lines.forEach((l, i) => {
      const m = /^\s*%?\s*L\s*(\d+)\s*(\(.*)?$/i.exec(l);
      if (m) { subs[+m[1]] = i + 1; headers.push(i); }
    });
    const sectionEnd = from => { const h = headers.find(x => x >= from); return h === undefined ? lines.length : h; };
    const sectionStart = ln => { let s = 0; for (const h of headers) if (h < ln) s = h + 1; return s; };
    const nOf = ln => { const m = /^\s*N\s*(\d+)/i.exec(lines[ln] || ''); return m ? +m[1] : null; };

    const st = {
      pos: { ...cfg.tcp }, motion: 1, implicitG1: true, plane: 17, abs: true, zp: 'G53',
      sh: { x: 0, y: 0, z: 0 }, phi: 0, mx: 1, my: 1, R: null, sw: null,
      feedMode: 94, spMode: 97, F: 0, S: 0, spindle: 'M5', coolant: false, tool: -1, preT: null,
      TR: 0, TL: 0, comp: 40, N: null, pole: null, cycle: null, maxRpm: cfg.maxRpm,
      inch: false, ktz: null, cap: null
    };
    // Nullpunkttabelle als Kopie: G51 darf sie für dieses Programm ändern, die Einstellungen bleiben unberührt
    const zeroT = {}; for (const k in cfg.zero) zeroT[k] = { ...cfg.zero[k] };
    let t = 0, ended = false;
    const executed = new Set(); let lastLine = null; const threads = [];

    /* ---- Koordinatensysteme ---- */
    const base = () => (st.zp === 'G53' ? (cfg.mo || { x: 0, y: 0, z: 0 }) : zeroT[st.zp]);
    const frame = () => {
      const b = base();
      return { ox: b.x + st.sh.x, oy: b.y + st.sh.y, oz: b.z + st.sh.z, phi: st.phi, mx: st.mx, my: st.my, zp: st.zp, R: null, moved: !!(st.sh.x || st.sh.y || st.sh.z || st.phi), shifted: !!(st.sh.x || st.sh.y || st.sh.z || st.phi || st.R) };
    };
    /* Schwenken (G15/G16): intern wird im geschwenkten System gerechnet („virtuelle“ Maschinenkoordinaten V).
       Reale Maschinenkoordinaten: P = o + R·(V − O), O = Nullpunkt in V, o = Nullpunkt real beim Schwenken. */
    const swR = v => { const w = st.sw; if (!w) return v; const d = m3v(w.R, [v.x - w.O.x, v.y - w.O.y, v.z - w.O.z]); return { x: w.o.x + d[0], y: w.o.y + d[1], z: w.o.z + d[2] }; };
    const swV = p => { const w = st.sw; if (!w) return p; const d = m3tv(w.R, [p.x - w.o.x, p.y - w.o.y, p.z - w.o.z]); return { x: w.O.x + d[0], y: w.O.y + d[1], z: w.O.z + d[2] }; };
    const frameReal = () => {
      const f = frame(); if (!st.sw) return f;
      const o = swR({ x: f.ox, y: f.oy, z: f.oz });
      return { ...f, ox: o.x, oy: o.y, oz: o.z, R: st.sw.R, axis: m3v(st.sw.R, [0, 0, 1]) };
    };
    const toM = p => {
      const f = frame(), c = Math.cos(f.phi * RAD), s = Math.sin(f.phi * RAD);
      const x = p.x * f.mx, y = p.y * f.my;
      const v = m3v(f.R, [c * x - s * y, s * x + c * y, p.z]);
      return { x: f.ox + v[0], y: f.oy + v[1], z: f.oz + v[2] };
    };
    const fromM = p => toWks(frame(), p);
    const mirrored = () => st.mx * st.my < 0;

    /* ---- Technologie ---- */
    const toolObj = () => (st.tool >= 0 ? cfg.tools[st.tool] : null);
    const rpm = () => {
      if (st.spMode === 96) {
        const tl = toolObj();
        if (!tl || tl.D <= 0) return 0;
        return Math.min(st.maxRpm, st.S * 1000 / (Math.PI * tl.D));
      }
      return st.S;
    };
    const feedRate = () => (st.feedMode === 94 ? st.F : st.F * rpm());
    const snap = () => ({
      tool: st.tool, spindle: st.spindle, coolant: st.coolant, n: rpm(), F: st.F, S: st.S, feedMode: st.feedMode, spMode: st.spMode,
      plane: st.plane, abs: st.abs, zp: st.zp, frame: frameReal(), comp: st.comp, N: st.N, gmot: st.motion, TR: st.TR, TL: st.TL
    });

    function addMove(kind, pts, feed, line, extra = {}, sn = snap()) {
      // TL (PAL: inkrementelle Veränderung der Werkzeuglänge): die Steuerung hält das Werkzeug für um TL länger,
      // die Schneide fährt also überall um TL höher als programmiert (z. B. TL0.1 = 0,1 mm Aufmaß am Boden)
      if (sn.TL && kind !== 'WZW') pts = pts.map(q => ({ ...q, z: q.z + sn.TL }));
      if (st.sw) pts = pts.map(swR);
      const cl = [0];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        cl.push(cl[i - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
      }
      const L = cl[cl.length - 1];
      let dur = feed > 0 ? L / feed * 60 : 0;
      if (extra.dwell) dur += extra.dwell;
      if (L < 1e-9 && !extra.dwell) return;
      // Drehzahl darf nach M3/M4 (M13/M14) auch in einem späteren Satz kommen – sie muss aber vor der ersten Arbeitsbewegung stehen
      if (kind !== 'G0' && kind !== 'WZW' && !extra.dwell && sn.spindle !== 'M5' && !(sn.n > 0)) msg('warn', line, 'Bewegung im Arbeitsgang ohne Drehzahl: S fehlt (z. B. S1500 vor oder in diesem Satz).', 'noS' + sn.tool);
      moves.push({
        kind, line, pts, cl, len: L, dur, t0: t, t1: t + dur, ...sn,
        tool: extra.tool !== undefined ? extra.tool : sn.tool,
        vf: kind === 'G0' || kind === 'WZW' ? cfg.rapid : feed,
        off: { x: sn.frame.ox, y: sn.frame.oy, z: sn.frame.oz }, label: extra.label || ''
      });
      t += dur;
    }

    /* ---- Konturpuffer (RN, Radiuskorrektur) ---- */
    let buf = [];
    const pushEl = el => { buf.push(el); if (st.comp === 40 && !el.rn) flush(); };
    const forceFlush = (ln, what) => {
      if (st.comp !== 40) fail(ln, `${what} ist bei aktiver Fräserradiuskorrektur nicht erlaubt – vorher G40 programmieren.`);
      flush();
    };
    function emitGeo(g) {
      const kind = g.type === 'arc' ? 'G' + g.dir : g.kind;
      addMove(kind, geoPts(g), kind === 'G0' ? cfg.rapid : g.feed, g.line, {}, g.snap);
      for (const s of g.stops || []) stops.push({ t, line: s });
      if (g.dwell) addMove(kind, [{ ...g.e }, { ...g.e }], 0, g.line, { dwell: g.dwell, label: 'Verweilzeit' }, g.snap);
    }
    function flush() {
      if (!buf.length) return;
      const list = buf; buf = [];
      // 1) Fasen und Rundungen
      const out = [];
      for (let i = 0; i < list.length; i++) {
        const e1 = list[i];
        out.push(e1);
        if (!e1.rn) continue;
        const e2 = list[i + 1];
        if (!e2 || xyLen(e2) < 1e-9 || xyLen(e1) < 1e-9 || e1.kind === 'G0' || e2.kind === 'G0') { msg('warn', e1.line, 'RN wird ignoriert: Es folgt kein passendes Konturelement in der XY-Ebene.'); continue; }
        if (e1.approach || (e1.comp !== 40 && i > 0 && list[i - 1].comp === 40) || (e1.comp !== 40 && i === 0 && !e1.contour)) { msg('warn', e1.line, 'RN im Anfahrsatz wird ignoriert.'); continue; }
        const t1 = tanAt(e1, true), t2 = tanAt(e2, false), cr = cross(t1, t2);
        if (Math.abs(cr) < 1e-7) { msg('warn', e1.line, 'RN wird ignoriert: Die Elemente gehen tangential ineinander über.'); continue; }
        try {
          if (e1.rn > 0) {
            const side = cr > 0 ? 41 : 42, rn = e1.rn;
            const o1 = offsetGeo(e1, rn, side, 'RN'), o2 = offsetGeo(e2, rn, side, 'RN');
            const X = intersect(o1, o2, e1.e);
            if (!X) throw 'Verrundung RN' + fmt(rn) + ' ist nicht möglich.';
            const T1 = footOn(e1, X), T2 = footOn(e2, X);
            const n1 = { ...e1, e: { ...T1, z: e1.e.z } }, n2s = { ...T2, z: e1.e.z };
            checkTrim(n1, e1, `Verrundung RN${fmt(rn)} ist zu groß für das Element.`);
            checkTrim({ ...e2, s: n2s }, e2, `Verrundung RN${fmt(rn)} ist zu groß für das folgende Element.`);
            e1.e = n1.e; e2.s = n2s;
            out.push({ ...e1, type: 'arc', kind: 'G' + (cr > 0 ? 3 : 2), s: { ...e1.e }, e: { ...n2s }, c: X, R: rn, dir: cr > 0 ? 3 : 2, full: false, rn: 0, stops: [], dwell: 0 });
          } else {
            const w = Math.abs(e1.rn);
            if (w >= xyLen(e1) - 1e-6 || w >= xyLen(e2) - 1e-6) throw `Fase RN-${fmt(w)} ist länger als ein angrenzendes Element.`;
            const T1 = pointAlong(e1, true, w), T2 = pointAlong(e2, false, w);
            e1.e = { ...T1, z: e1.e.z }; e2.s = { ...T2, z: e1.e.z };
            out.push({ ...e1, type: 'line', kind: 'G1', s: { ...e1.e }, e: { ...e2.s }, rn: 0, stops: [], dwell: 0 });
          }
        } catch (er) { if (er === ABORT) throw er; fail(e1.line, String(er)); }
      }
      // 2) Radiuskorrektur
      let i = 0;
      while (i < out.length) {
        if (out[i].comp === 40) { emitGeo(out[i]); i++; continue; }
        let j = i; while (j < out.length && out[j].comp !== 40) j++;
        compRegion(out.slice(i, j), j < out.length ? out[j] : null);
        i = j < out.length ? j + 1 : j;
      }
    }

    function compRegion(reg, dep) {
      const act = reg[0], side = act.comp;
      const tool = act.snap.tool >= 0 ? cfg.tools[act.snap.tool] : null;
      const r = Math.max(0, (tool ? tool.D / 2 : 0) + (act.snap.TR || 0));
      if (!tool) msg('warn', act.line, 'Radiuskorrektur ohne Werkzeug – Radius 0.');
      for (const e of reg) {
        if (e.comp !== side) fail(e.line, 'Wechsel zwischen G41 und G42 ist nur über G40 möglich.');
        if (e.plane !== 17) fail(e.line, 'Die Fräserradiuskorrektur wird nur in der Ebene G17 unterstützt.');
      }
      const contour = reg.slice(1);
      const xyEl = contour.filter(e => xyLen(e) > 1e-9);
      contours.push({ side, r, els: xyEl.map(e => ({ line: e.line, pts: geoPts(e) })) });
      // Versatz
      const offs = new Map();
      for (const e of xyEl) {
        try { offs.set(e, offsetGeo(e, r, side, 'Radiuskorrektur')); } catch (er) { fail(e.line, String(er)); }
      }
      // Übergänge
      const corners = new Map();
      for (let k = 0; k < xyEl.length - 1; k++) {
        const e1 = xyEl[k], e2 = xyEl[k + 1], o1 = offs.get(e1), o2 = offs.get(e2);
        if (dist(o1.e, o2.s) < 1e-6) continue;
        const t1 = tanAt(e1, true), t2 = tanAt(e2, false), cr = cross(t1, t2);
        const outer = (side === 41 && cr < 1e-9) || (side === 42 && cr > -1e-9);
        if (outer) {
          corners.set(e1, { type: 'arc', kind: 'G' + (side === 41 ? 2 : 3), s: { ...o1.e }, e: { ...o2.s, z: o1.e.z }, c: { x: e1.e.x, y: e1.e.y }, R: r, dir: side === 41 ? 2 : 3, full: false, feed: e2.feed, line: e2.line, snap: e2.snap, stops: [] });
        } else {
          const X = intersect(o1, o2, e1.e);
          if (!X) fail(e2.line, `Konturverletzung: Der Fräserradius ${fmt(r)} mm passt nicht in den Übergang (Zeile ${e1.line + 1} → ${e2.line + 1}).`);
          o1.e = { ...o1.e, x: X.x, y: X.y }; o2.s = { ...o2.s, x: X.x, y: X.y };
        }
      }
      for (const e of xyEl) {
        try { checkTrim(offs.get(e), offs.get(e).src, `Konturverletzung: Element ist für den Fräserradius ${fmt(r)} mm zu kurz – das Werkzeug würde die Kontur beschädigen.`); } catch (er) { fail(e.line, String(er)); }
      }
      const tanDir = (g, end) => tanAt(g, end);
      // Anfahren
      const first = xyEl[0];
      const actP0 = { ...act.s }, actZ = act.e.z;
      if (first) {
        const Q = offs.get(first).s, tq = tanDir(first, false), nq = sideN(tq, side);
        if (act.approach) approachPath(act, Q, tq, nq, side, actP0, actZ, first.s.z);
        else emitGeo({ ...act, type: 'line', s: actP0, e: { x: Q.x, y: Q.y, z: actZ } });
      } else {
        // keine Kontur: senkrecht zur Anfahrrichtung versetzen
        if (xyLen(act) > 1e-9) {
          const n = sideN(tanAt(act), side);
          emitGeo({ ...act, type: 'line', s: actP0, e: { x: act.e.x + n.x * r, y: act.e.y + n.y * r, z: actZ } });
        } else emitGeo({ ...act, type: 'line' });
      }
      // Kontur
      let curOff = first ? { ...offs.get(first).s, z: actZ } : null;
      for (const e of contour) {
        if (xyLen(e) <= 1e-9) {
          if (curOff) { emitGeo({ ...e, type: 'line', s: { ...curOff }, e: { x: curOff.x, y: curOff.y, z: e.e.z } }); curOff = { ...curOff, z: e.e.z }; }
          continue;
        }
        const o = offs.get(e);
        const g = { ...o, s: { ...o.s, z: e.s.z }, e: { ...o.e, z: e.e.z } };
        if (curOff && dist(curOff, g.s) > 1e-6) emitGeo({ ...e, type: 'line', kind: 'G1', s: { ...curOff }, e: { ...g.s } });
        emitGeo(g);
        curOff = { ...g.e };
        const c = corners.get(e);
        if (c) { c.s = { ...curOff }; c.e = { ...c.e, z: curOff.z }; emitGeo(c); curOff = { ...c.e }; }
      }
      // Abfahren
      if (!dep) { if (reg.length) msg('warn', reg[reg.length - 1].line, 'Radiuskorrektur wird nicht mit G40 abgewählt.', 'noG40'); st.pos = curOff ? { ...curOff } : st.pos; return; }
      const last = xyEl[xyEl.length - 1];
      const E = curOff || { ...dep.s };
      if (dep.depart && last) {
        departPath(dep, E, tanDir(last, true), sideN(tanDir(last, true), side), side);
      } else {
        emitGeo({ ...dep, type: 'line', s: { ...E }, e: { ...dep.e } });
        st.pos = { ...dep.e };
      }
    }

    function approachPath(act, Q, t, n, side, p0, zT, zContour) {
      const a = act.approach, feed = act.feed, sn = act.snap, ln = act.line, dirA = side === 41 ? 3 : 2;
      let S, geo;
      if (a.g === 45) {
        if (!(a.DL > 0)) fail(ln, 'G45: Länge DL der Anfahrbewegung fehlt.');
        S = sub(Q, mul(t, a.DL)); geo = { type: 'line', kind: 'G1' };
      } else {
        if (!(a.RR > 0)) fail(ln, `G${a.g}: Radius RR fehlt.`);
        const C = add(Q, mul(n, a.RR));
        S = a.g === 46 ? sub(C, mul(t, a.RR)) : add(Q, mul(n, 2 * a.RR));
        geo = { type: 'arc', c: C, R: a.RR, dir: dirA, full: false };
      }
      const base = { line: ln, snap: sn, feed, comp: act.comp, stops: [] };
      const zWV = a.WV !== undefined ? a.WV : null;
      const zTravel = zWV !== null ? Math.max(p0.z, zWV) : p0.z;
      let cur = { ...p0 };
      const go = (kind, to, f) => { emitGeo({ ...base, type: 'line', kind, s: { ...cur }, e: { ...to }, feed: f }); cur = { ...to }; };
      if (cur.z < zTravel - 1e-9) go('G0', { ...cur, z: zTravel });
      go('G0', { x: S.x, y: S.y, z: zTravel });
      if (zWV !== null && zTravel > zWV + 1e-9) go('G0', { x: S.x, y: S.y, z: zWV });
      if (a.O === 2) {
        emitGeo({ ...base, ...geo, s: { ...cur }, e: { x: Q.x, y: Q.y, z: zT } });
      } else {
        if (Math.abs(cur.z - zT) > 1e-9) go('G1', { x: S.x, y: S.y, z: zT }, act.E || feed);
        emitGeo({ ...base, ...geo, s: { ...cur }, e: { x: Q.x, y: Q.y, z: zT } });
      }
      for (const s of act.stops || []) stops.push({ t, line: s });
    }
    function departPath(dep, E, t, n, side) {
      const a = dep.depart, ln = dep.line, sn = dep.snap, feed = dep.feed || act0Feed(dep), dirA = side === 41 ? 3 : 2;
      let F, geo;
      if (a.g === 45) {
        if (!(a.DL > 0)) fail(ln, 'G45: Länge DL der Abfahrbewegung fehlt.');
        F = add(E, mul(t, a.DL)); geo = { type: 'line', kind: 'G1' };
      } else {
        if (!(a.RR > 0)) fail(ln, `G${a.g}: Radius RR fehlt.`);
        const C = add(E, mul(n, a.RR));
        F = a.g === 46 ? add(C, mul(t, a.RR)) : add(E, mul(n, 2 * a.RR));
        geo = { type: 'arc', c: C, R: a.RR, dir: dirA, full: false };
      }
      const base = { line: ln, snap: sn, feed, comp: 40, stops: [] };
      const zUp = a.WV !== undefined ? a.WV : (dep.zGiven ? dep.e.z : null);
      if (a.O === 2 && zUp !== null) {
        emitGeo({ ...base, ...geo, s: { ...E }, e: { x: F.x, y: F.y, z: zUp } });
        st.pos = { x: F.x, y: F.y, z: zUp };
      } else {
        emitGeo({ ...base, ...geo, s: { ...E }, e: { x: F.x, y: F.y, z: E.z } });
        st.pos = { x: F.x, y: F.y, z: E.z };
        if (zUp !== null && zUp > E.z + 1e-9) { emitGeo({ ...base, type: 'line', kind: 'G0', s: { ...st.pos }, e: { ...st.pos, z: zUp } }); st.pos = { ...st.pos, z: zUp }; }
      }
      for (const s of dep.stops || []) stops.push({ t, line: s });
    }
    const act0Feed = () => feedRate();

    /* ---- Zyklen ---- */
    function cycleRun(ln, calls) {
      forceFlush(ln, 'Ein Zyklusaufruf');
      const c = st.cycle;
      if (!c) fail(ln, 'Kein Bearbeitungszyklus definiert – vor G79/G76/G77/G78 z. B. G81 oder G72 programmieren.');
      const W = c.W, cl = c.line;
      const tl = toolObj();
      if (!tl) msg('warn', ln, 'Zyklus ohne Werkzeug – es wird nicht zerspant.', 'cycNoTool');
      if (st.spindle === 'M5' && c.g !== 84) msg('warn', ln, 'Zyklus bei stehender Spindel (M3/M4 fehlt).', 'cycSp' + ln);
      const vf = feedRate();
      if (vf <= 0 && c.g !== 84) fail(ln, 'Kein Vorschub F für den Zyklus programmiert.');
      const V = W.V !== undefined ? W.V : 2;
      if (W.V === undefined) msg('err', cl, `G${c.g}: Sicherheitsabstand V fehlt – Pflichtangabe nach PAL. Die Simulation rechnet mit 2 mm weiter.`, 'noV' + cl);
      calls.forEach((p, idx) => {
        const zS = p.z, zSafe = zS + V, zRet = W.W !== undefined ? W.W : zSafe;
        let zBot;
        if (W.ZA !== undefined) zBot = W.ZA;
        else if (W.ZI !== undefined) zBot = zS - Math.abs(W.ZI);
        else fail(cl, 'Tiefe fehlt: ZA (absolut) oder ZI (ab Materialoberfläche) programmieren.');
        if (zBot > zS) msg('warn', cl, 'Die Zyklustiefe liegt über der Materialoberfläche.');
        const cur = fromM(st.pos);
        const go = (kind, w, f, sn) => {
          const m = toM(w);
          addMove(kind, [{ ...st.pos }, m], kind === 'G0' ? cfg.rapid : f, ln, {}, sn || snap());
          st.pos = m;
        };
        // Positionieren (G77 H3: auf dem Teilkreis in Höhe V mit Positioniervorschub FP)
        const prev = idx > 0 ? calls[idx - 1] : null;
        if (p.h3 && prev && prev.h3 && prev.h3.ring === p.h3.ring && Math.abs(cur.z - zSafe) < 1e-6) {
          const h = p.h3, a0 = prev.h3.a, sw = h.a - a0, n = Math.max(2, Math.ceil(Math.abs(sw) / 5)), pts = [{ ...st.pos }];
          for (let k = 1; k <= n; k++) { const a = (a0 + sw * k / n) * RAD; pts.push(toM({ x: h.cx + h.R * Math.cos(a), y: h.cy + h.R * Math.sin(a), z: zSafe })); }
          const dir = sw > 0 ? 3 : 2;
          addMove('G' + (mirrored() ? 5 - dir : dir), pts, h.fp > 0 ? h.fp : vf, ln, { label: 'H3: Positionieren auf dem Teilkreis' });
          st.pos = pts[pts.length - 1];
        }
        const cur2 = fromM(st.pos);
        const zTravel = Math.max(cur2.z, zSafe);
        if (cur2.z < zTravel - 1e-9) go('G0', { ...cur2, z: zTravel });
        go('G0', { x: p.x, y: p.y, z: zTravel });
        if (zTravel > zSafe + 1e-9) go('G0', { x: p.x, y: p.y, z: zSafe });
        const ctx = { p, ar: p.ar || 0, zS, zSafe, zBot, vf, tl, ln, cl, go };
        cycleBody(c.g, W, ctx);
        const lastCall = idx === calls.length - 1;
        const up = lastCall || p.betweenRet ? zRet : zSafe;
        const now = fromM(st.pos);
        if (now.z < up - 1e-9) go('G0', { ...now, z: up });
        else if (now.z < zSafe - 1e-9) go('G0', { ...now, z: zSafe });
      });
    }
    function cycleBody(g, W, cx) {
      const { p, zS, zSafe, zBot, vf, go, cl } = cx;
      const at = z => ({ x: p.x, y: p.y, z });
      switch (g) {
        case 81: go('G1', at(zBot), vf); go('G0', at(zSafe)); break;
        case 82: case 83: {
          const D = W.D;
          if (!(D > 0)) fail(cl, `G${g}: Zustelltiefe D fehlt.`);
          const E = W.E > 0 ? W.E : vf, DR = W.DR || 0, DM = W.DM > 0 ? W.DM : 0.1 * D, VB = W.VB > 0 ? W.VB : 1;
          let z = Math.min(zS, zSafe), step = D, first = true;
          // G82: nach jeder Zustellung Verweilzeit (Voreinstellung 1 Umdrehung); U mit O1 in Sekunden, sonst in Umdrehungen
          const n82 = rpm(), dw = g !== 82 ? 0 : (W.U > 0 ? (W.O === 1 ? W.U : (n82 > 0 ? W.U * 60 / n82 : 0)) : (n82 > 0 ? 60 / n82 : 0));
          const dwell = () => { if (dw > 0) addMove('G1', [{ ...st.pos }, { ...st.pos }], 0, cx.ln, { dwell: dw, label: 'Verweilzeit' }); };
          if (W.DA > 0) { go('G1', at(Math.max(zBot, zS - W.DA)), E); z = Math.max(zBot, zS - W.DA); first = false; dwell(); if (z > zBot + 1e-9) { if (g === 82) go('G0', at(z + VB)); else { go('G0', at(zSafe)); go('G0', at(z + VB)); } } }
          while (z > zBot + 1e-9) {
            const zn = Math.max(zBot, Math.min(z, zS) - step);
            go('G1', at(zn), first ? E : vf); first = false;
            z = zn;
            dwell();
            if (z <= zBot + 1e-9) break;
            if (g === 82) go('G0', at(z + VB));
            else { go('G0', at(zSafe)); go('G0', at(z + VB)); }
            step = Math.max(DM, step - DR);
          }
          if (g === 83 && W.U > 0) addMove('G1', [{ ...st.pos }, { ...st.pos }], 0, cx.ln, { dwell: W.O === 1 || !(rpm() > 0) ? W.U : W.U * 60 / rpm(), label: 'Verweilzeit' });
          go('G0', at(zSafe));
          break;
        }
        case 84: {
          const pitch = W.F;
          if (!(pitch > 0)) fail(cl, 'G84: Gewindesteigung F (mm/U) fehlt.');
          const n = rpm();
          if (n <= 0) fail(cl, 'G84: Drehzahl S fehlt.');
          const dirM = W.M === 4 ? 'M4' : 'M3';
          const sp0 = st.spindle;
          st.spindle = dirM;
          go('G1', at(zBot), pitch * n, { ...snap(), feedMode: 95, F: pitch });
          st.spindle = dirM === 'M3' ? 'M4' : 'M3';
          go('G1', at(zSafe), pitch * n, { ...snap(), feedMode: 95, F: pitch });
          st.spindle = sp0;
          break;
        }
        case 85: go('G1', at(zBot), vf); go('G1', at(zSafe), W.E > 0 ? W.E : vf); break;
        case 86: {
          go('G1', at(zBot), vf);
          const sp0 = st.spindle; st.spindle = 'M5';
          go('G0', at(zSafe)); st.spindle = sp0; break;
        }
        case 72: case 73: case 74: case 75: pocket(g, W, cx); break;
        case 87: case 88: helixCycle(g, W, cx); break;
        default: fail(cl, `Zyklus G${g} wird nicht unterstützt.`);
      }
    }

    /* G87 Bohrfräsen, G88 Innengewindefräsen (Schraubenlinie) */
    function helixCycle(g, W, cx) {
      const { p, zS, zSafe, zBot, vf, tl, cl, go } = cx;
      if (!tl) fail(cx.ln, `G${g}: Zyklus ohne Werkzeug.`);
      const rt = Math.max(0.05, tl.D / 2 + (st.TR || 0));   // TR: Radiuswert der Steuerung
      if (W.BG !== undefined && W.BG !== 2 && W.BG !== 3) fail(cl, `BG${fmt(W.BG)} gibt es nicht (BG2 im Uhrzeigersinn, BG3 im Gegenuhrzeigersinn).`);
      const helix = (r, a0, sweep, dir, z0, z1, f) => {
        const n = Math.max(8, arcSteps(r, sweep)), sg = dir === 2 ? -1 : 1, pts = [{ ...st.pos }];
        for (let k = 1; k <= n; k++) {
          const u = k / n, a = a0 + sg * sweep * u;
          pts.push(toM({ x: p.x + r * Math.cos(a), y: p.y + r * Math.sin(a), z: z0 + (z1 - z0) * u }));
        }
        addMove('G' + (mirrored() ? 5 - dir : dir), pts, f, cx.ln, { label: 'Schraubenlinie' });
        st.pos = pts[pts.length - 1];
      };
      const at = (r, z) => ({ x: p.x + r, y: p.y, z });
      if (g === 87) {
        if (!(W.R > 0)) fail(cl, 'G87: Radius R der Bohrung fehlt.');
        let Dz = W.D;
        if (!(Dz > 0)) { Dz = Math.max(0.2, rt / 2); msg('err', cl, `G87: Zustellung D pro Schraubenlinie fehlt – Pflichtangabe nach PAL. Die Simulation rechnet mit D${fmt(Dz)}.`, 'g87d' + cl); }
        const rh = W.R - rt;
        if (rh < -1e-6) fail(cl, `G87: Das Werkzeug Ø${fmt(tl.D)} ist größer als die Bohrung Ø${fmt(2 * W.R)}.`);
        const dir = W.BG === 2 ? 2 : 3;
        if (rh < 1e-3) { msg('info', cl, 'G87: Bohrung und Fräser haben denselben Durchmesser – es wird senkrecht eingetaucht.', 'g87s' + cl); go('G1', at(0, zBot), vf); go('G0', at(0, zSafe)); return; }
        go('G1', at(rh, zSafe), vf);
        go('G1', at(rh, zS), vf);
        const depth = zS - zBot;
        if (depth > 1e-9) helix(rh, 0, 2 * Math.PI * depth / Dz, dir, zS, zBot, vf);
        const a = fromM(st.pos), ang = Math.atan2(a.y - p.y, a.x - p.x);
        helix(rh, ang, 2 * Math.PI, dir, zBot, zBot, vf);           // Vollkreis am Bohrungsgrund
        go('G1', { x: p.x, y: p.y, z: zBot }, vf);
        go('G0', { x: p.x, y: p.y, z: zSafe });
        return;
      }
      // G88
      if (!(W.DN > 0)) fail(cl, 'G88: Nenndurchmesser DN fehlt.');
      if (!W.D) fail(cl, 'G88: Gewindesteigung D fehlt (D+ von oben nach unten, D− von unten nach oben).');
      const P = Math.abs(W.D), upw = W.D < 0;
      let Q = W.Q;
      if (!(Q >= 1)) { msg('err', cl, 'G88: Gewinderillenzahl Q des Fräsers fehlt – Pflichtangabe nach PAL. Die Simulation rechnet mit Q1.', 'g88q' + cl); Q = 1; }
      Q = Math.round(Q);
      const rh = W.DN / 2 - rt;
      if (rh <= 1e-3) fail(cl, `G88: Das Werkzeug Ø${fmt(tl.D)} ist für das Gewinde M${fmt(W.DN)} zu groß.`);
      const dir = W.BG === 2 || W.BG === 3 ? W.BG : (upw ? 3 : 2);
      const right = (dir === 2) !== upw;
      if (W.BG === undefined) msg('info', cl, `G88 ohne BG: Rechtsgewinde, also BG${dir} bei D${upw ? '−' : '+'}.`, 'g88bg' + cl);
      if (!['flat', 'thread'].includes(tl.type)) msg('warn', cl, `G88: T${tl.nr} ist kein Gewindefräser – die Bahn wird trotzdem simuliert.`, 'g88t' + cl);
      const depth = zS - zBot, len = Q * P;
      const passes = Math.max(1, Math.ceil(depth / len - 1e-9));
      const t0 = t;
      const z0s = [];
      for (let k = 0; k < passes; k++) {
        if (upw) z0s.push(Math.max(zBot, Math.min(zBot + k * len, zS - P)));
        else z0s.push(Math.max(zBot, zS - (k + 1) * len) + P);
      }
      for (const zs of z0s) {
        const ze = upw ? zs + P : zs - P;
        go('G1', { x: p.x, y: p.y, z: zs }, vf);
        go('G1', at(rh, zs), vf);
        helix(rh, 0, 2 * Math.PI, dir, zs, ze, vf);
        go('G1', { x: p.x, y: p.y, z: ze }, vf);
      }
      go('G0', { x: p.x, y: p.y, z: zSafe });
      const top = toM({ x: p.x, y: p.y, z: zS }), bot = toM({ x: p.x, y: p.y, z: zBot });
      threads.push({ x: top.x, y: top.y, r: W.DN / 2, p: right ? P : -P, za: top.z, zb: bot.z, up: upw, t0, t1: t, line: cl, ttype: tl.type });
      msg('info', cl, `G88: ${right ? 'Rechts' : 'Links'}gewinde M${fmt(W.DN)}×${fmt(P)}, ${passes} ${passes > 1 ? 'Umläufe' : 'Umlauf'} mit Q${Q}.`, 'g88i' + cl + '_' + cx.ln + '_' + p.x + p.y);
    }

    /* Taschen, Nuten, Kreistaschen – mit Zapfen, Stufen und Fasen */
    function pocket(g, W, cx) {
      const { p, zS, zSafe, zBot, vf, tl, cl, go } = cx;
      if (!tl) fail(cx.ln, 'Taschenzyklus ohne Werkzeug.');
      const rtT = tl.D / 2, rt = Math.max(0.05, rtT + (st.TR || 0)), step = Math.max(0.2, 0.7 * tl.D);   // TR: Radiuswert der Steuerung (Aufmaß bzw. Passmaß)
      if (HOLE.includes(tl.type) || ((baseType(tl) === 'chamfer' || baseType(tl) === 'center') && W.QM !== -1))   // Fasen (QM−1) auch mit NC-Anbohrer
        msg('warn', cx.ln, `T${tl.nr} ist ein ${TOOLNAME[tl.type]} – Taschen und Nuten fräst man mit einem Schaftfräser. Wegen der Werkzeugspitze bleibt der Boden uneben und wirkt weniger tief.`, 'pkt' + cx.ln + '_' + tl.nr);
      const AK = W.AK || 0, AL = W.AL || 0, E = W.E > 0 ? W.E : vf;
      const H = W.H === undefined ? 1 : W.H;
      if (![1, 4, 14].includes(H)) fail(cl, `H${H} ist hier nicht zulässig (H1 Schruppen, H4 Schlichten, H14 beides).`);
      const D = W.D > 0 ? W.D : (zS - zBot);
      if (!(W.D > 0)) msg('err', cl, `G${g}: Zustelltiefe D fehlt – Pflichtangabe nach PAL. Die Simulation fräst die Tiefe in einem Schnitt.`, 'noD' + cl);

      // Bearbeitungsauswahl QM: 1 ohne Stufen (Standard), 2 mit Stufen, -1 Fasen
      const QM = W.QM === undefined ? 1 : W.QM;
      if (![1, 2, -1].includes(QM)) fail(cl, `QM${fmt(QM)} gibt es nicht (QM1 ohne Stufen, QM2 mit Stufen, QM-1 Fasen).`);
      if (QM === 2 && !(W.BA > 0 && W.WA > 0)) fail(cl, `G${g} QM2: Stufenbreite BA und Stufentiefe WA angeben.`);
      if (QM !== 2 && (W.BA !== undefined || W.WA !== undefined)) msg('warn', cl, 'Stufenbreite BA und Stufentiefe WA werden nur mit QM2 (Bearbeiten mit Stufen) gefräst.', 'qmba' + cl);
      if (QM !== -1 && (W.CB !== undefined || W.CM !== undefined)) msg('warn', cl, 'Fasenbreite CB und CM wirken nur mit QM-1 (Fasen).', 'qmcb' + cl);
      const BA = QM === 2 ? W.BA : 0, WA = QM === 2 ? W.WA : 0;
      if (QM === 2 && zS - WA < zBot + 1e-9) fail(cl, 'Die Stufentiefe WA ist größer als die Taschentiefe.');

      // Zapfen: G72 LZ/BZ (+RZ), G73 RZ; Höhe HA (absolut) oder HI (inkrementell ab Taschenboden)
      let isl = false;
      if (g === 72) {
        if ((W.LZ > 0) !== (W.BZ > 0)) fail(cl, 'G72: Für den Zapfen Länge LZ und Breite BZ angeben.');
        isl = W.LZ > 0;
        if (!isl && W.RZ !== undefined) msg('warn', cl, 'RZ (Verrundung des Zapfens) wirkt nur mit LZ/BZ.', 'rzw' + cl);
      } else if (g === 73) isl = W.RZ > 0;
      else if (['LZ', 'BZ', 'RZ'].some(k => W[k] !== undefined)) msg('warn', cl, `G${g} hat keinen Zapfen – LZ, BZ und RZ werden übergangen.`, 'nozp' + cl);
      if (W.HA !== undefined && W.HI !== undefined) fail(cl, 'HA und HI widersprechen sich – nur eine Angabe für die Zapfenhöhe.');
      if (!isl && (W.HA !== undefined || W.HI !== undefined)) msg('warn', cl, 'HA/HI (Zapfenhöhe) wirken nur mit einem Zapfen.', 'hahi' + cl);
      let zIsl = zS;
      if (isl && W.HA !== undefined) zIsl = W.HA;
      if (isl && W.HI !== undefined) zIsl = zBot + Math.abs(W.HI);
      if (isl && zIsl > zS + 1e-9) fail(cl, 'Die Zapfenhöhe darf die Materialhöhe nicht überschreiten (HA/HI ≤ Materialoberfläche).');
      if (isl && zIsl < zBot + 1e-9) fail(cl, 'Der Zapfen liegt unter dem Taschenboden – HA/HI prüfen.');

      // RM: Mindestradius der Schruppbahnen in % des Fräserdurchmessers
      if (W.RM !== undefined && !(W.RM >= 0)) fail(cl, 'RM muss ein positiver Prozentwert sein.');
      const rmR = W.RM > 0 ? W.RM / 100 * tl.D : 0;
      if (W.RM > 0) msg('info', cl, `RM${fmt(W.RM)}: Die Schruppbahnen werden mit mindestens R${fmt(rmR)} verrundet (keine trochoidalen Bahnen).`, 'rm' + cl);

      const ar = (cx.ar || 0) * RAD, ca = Math.cos(ar), sa = Math.sin(ar);
      let ox = 0, oy = 0;
      // Setzpunkt EP nach PAL: G72 EP0 Mitte (Standard), EP1 rechts oben, EP2 links oben, EP3 links unten, EP4 rechts unten
      if (g === 72 && W.EP) { const sx = { 1: -1, 2: 1, 3: 1, 4: -1 }[W.EP], sy = { 1: -1, 2: -1, 3: 1, 4: 1 }[W.EP]; if (sx === undefined) fail(cl, `G72: Setzpunkt EP${W.EP} gibt es nicht (EP0–EP4).`); ox = sx * W.LP / 2; oy = sy * W.BP / 2; }
      // G74 EP0 Mitte, EP1 rechter Bogenmittelpunkt, EP3 linker Bogenmittelpunkt (Standard)
      if (g === 74) { const ep = W.EP === undefined ? 3 : W.EP; const e = W.LP / 2 - W.BP / 2; if (ep === 1) ox = -e; else if (ep === 3) ox = e; else if (ep !== 0) fail(cl, `G74: Setzpunkt EP${ep} gibt es nicht (EP0, EP1, EP3).`); }
      const Lw = (lx, ly, z) => { const x = lx + ox, y = ly + oy; return { x: p.x + ca * x - sa * y, y: p.y + sa * x + ca * y, z }; };
      const arcW = (cxL, cyL, endL, dir, z0, z1, f) => {
        const s = fromM(st.pos);
        const sl = (() => { const x = s.x - p.x, y = s.y - p.y; return { x: ca * x + sa * y - ox, y: -sa * x + ca * y - oy }; })();
        const a0 = Math.atan2(sl.y - cyL, sl.x - cxL), a1 = Math.atan2(endL.y - cyL, endL.x - cxL);
        const R = Math.hypot(sl.x - cxL, sl.y - cyL);
        let sw = arcSweep(a0, a1, dir); if (Math.hypot(endL.x - sl.x, endL.y - sl.y) < 1e-7) sw = 2 * Math.PI;
        const n = arcSteps(R, sw), sg = dir === 2 ? -1 : 1, pts = [{ ...st.pos }];
        for (let k = 1; k <= n; k++) {
          const f2 = k / n, a = a0 + sg * sw * f2;
          pts.push(toM(Lw(cxL + R * Math.cos(a), cyL + R * Math.sin(a), z0 + (z1 - z0) * f2)));
        }
        addMove('G' + (mirrored() ? 5 - dir : dir), pts, f, cx.ln);
        st.pos = pts[pts.length - 1];
      };
      const lineL = (x, y, z, f) => go('G1', Lw(x, y, z), f);
      const enter = (x, y, z, plunge) => {
        if (plunge) {
          const s = fromM(st.pos), q = Lw(x, y, 0);
          if (Math.hypot(s.x - q.x, s.y - q.y) > 1e-6) go('G0', Lw(x, y, s.z));
          lineL(x, y, z, E);
        } else lineL(x, y, z, vf);
      };

      /* einzelne Umläufe (Werkzeugmittelpunktsbahn, lokal, gegen den Uhrzeigersinn, Start bei (a, 0)) */
      function ringRect(a, b, c, z) {
        c = Math.min(Math.max(c, 0), a, b);
        lineL(a, 0, z, vf);
        lineL(a, b - c, z, vf);
        if (c > 1e-6) arcW(a - c, b - c, { x: a - c, y: b }, 3, z, z, vf);
        lineL(-a + c, b, z, vf);
        if (c > 1e-6) arcW(-a + c, b - c, { x: -a, y: b - c }, 3, z, z, vf);
        lineL(-a, -b + c, z, vf);
        if (c > 1e-6) arcW(-a + c, -b + c, { x: -a + c, y: -b }, 3, z, z, vf);
        lineL(a - c, -b, z, vf);
        if (c > 1e-6) arcW(a - c, -b + c, { x: a, y: -b + c }, 3, z, z, vf);
        lineL(a, 0, z, vf);
      }
      const P = (r, a) => ({ x: r * Math.cos(a), y: r * Math.sin(a) });
      function ringArcSlot(Rm, a0, a1, w, z) {
        const oe = P(Rm + w, a1), ie = P(Rm - w, a1), os = P(Rm + w, a0), is = P(Rm - w, a0), ce = P(Rm, a1), cs = P(Rm, a0);
        lineL(oe.x, oe.y, z, vf);
        if (w > 1e-6) arcW(ce.x, ce.y, ie, 3, z, z, vf);
        if (Rm - w > 1e-6) arcW(0, 0, is, 2, z, z, vf); else lineL(is.x, is.y, z, vf);
        if (w > 1e-6) arcW(cs.x, cs.y, os, 3, z, z, vf);
        arcW(0, 0, oe, 3, z, z, vf);
      }

      /* ausräumen einer Ebene */
      function cutRect(ax, ay, rc, z, plunge, rough) {
        const rings = [];
        for (let o = 0; Math.min(ax - o, ay - o) > 1e-6; o += step) {
          const a = ax - o, b = ay - o;
          rings.push({ a, b, rc: Math.min(Math.max(rc - o, rough ? rmR : 0), a, b) });
        }
        if (!rings.length) rings.push({ a: Math.max(ax, 0), b: Math.max(ay, 0), rc: 0 });
        rings.reverse();
        const la = Math.max(ax - ay, 0), lb = Math.max(ay - ax, 0);
        enter(-la, -lb, z, plunge);
        if (la > 1e-6 || lb > 1e-6) lineL(la, lb, z, vf);
        for (const R of rings) ringRect(R.a, R.b, R.rc, z);
      }
      function cutRectIsland(ax, ay, rc, ix, iy, ic, z, plunge, rough) {
        const n = Math.max(1, Math.ceil(Math.max(ax - ix, ay - iy) / step - 1e-9));
        enter(ix, 0, z, plunge);
        for (let k = 0; k <= n; k++) {
          const f = k / n, a = ix + (ax - ix) * f, b = iy + (ay - iy) * f;
          let c = ic + (rc - ic) * f;
          if (rough && k < n) c = Math.max(c, rmR);
          ringRect(a, b, c, z);
        }
      }
      function cutCircle(rf, ri, z, plunge) {
        const radii = [];
        if (ri > 0) { for (let r = ri; r < rf - 1e-6; r += step) radii.push(r); radii.push(rf); }
        else { for (let r = rf; r > 1e-6; r -= step) radii.unshift(r); }
        const r0 = ri > 0 ? ri : 0;
        enter(r0, 0, z, plunge);
        radii.forEach((r, k) => {
          lineL(r, 0, z, vf);
          arcW(0, 0, { x: r, y: 0 }, ri > 0 && k === 0 ? 2 : 3, z, z, vf);
        });
      }
      function cutArcSlot(Rm, a0, a1, wf, z, plunge) {
        const s0 = P(Rm, a0);
        enter(s0.x, s0.y, z, plunge);
        arcW(0, 0, P(Rm, a1), 3, z, z, vf);
        const ws = [];
        for (let w = step / 2; w < wf - 1e-6; w += step / 2) ws.push(w);
        if (wf > 1e-6) ws.push(wf);
        for (const w of ws) ringArcSlot(Rm, a0, a1, w, z);
      }

      // Geometrie bestimmen: shape(ak, grow, withIsland, rough) liefert eine Funktion (z, plunge)
      const tooBig = what => fail(cl, `G${g}: Das Werkzeug Ø${fmt(tl.D)} ist zu groß für ${what}.`);
      let shape, a0s = 0, a1s = 0;
      if (g === 72 || g === 74) {
        if (!(W.LP > 0) || !(W.BP > 0)) fail(cl, `G${g}: Länge LP und Breite BP angeben.`);
        const rcIn = g === 74 ? W.BP / 2 : (W.RN || 0);
        if (g === 72 && rcIn < rt - 1e-6 && QM !== -1) msg('info', cl, `Eckenradius RN${fmt(rcIn)} ist kleiner als der Fräserradius – die Ecken werden mit R${fmt(rt)} gefräst.`, 'rn' + cl);
        if (isl) {
          if (W.LZ >= W.LP || W.BZ >= W.BP) fail(cl, 'G72: Der Zapfen LZ×BZ ist nicht kleiner als die Tasche LP×BP.');
          if ((W.RZ || 0) > Math.min(W.LZ, W.BZ) / 2 + 1e-9) fail(cl, 'G72: Der Verrundungsradius RZ ist größer als der halbe Zapfen.');
        }
        shape = (ak, grow, withIsl, rough) => {
          const ax = W.LP / 2 + grow - ak - rt, ay = W.BP / 2 + grow - ak - rt;
          if (ax < -1e-6 || ay < -1e-6) tooBig(g === 74 ? 'die Nut' : 'die Tasche');
          const c = Math.max(rcIn + grow - ak - rt, 0);
          if (!withIsl) return (z, pl) => cutRect(Math.max(ax, 0), Math.max(ay, 0), c, z, pl, rough);
          const ix = W.LZ / 2 + ak + rt, iy = W.BZ / 2 + ak + rt, ic = (W.RZ || 0) + ak + rt;
          if (ix > ax + 1e-6 || iy > ay + 1e-6) fail(cl, 'G72: Zwischen Zapfen und Taschenrand ist kein Platz für das Werkzeug.');
          return (z, pl) => cutRectIsland(ax, ay, c, Math.min(ix, ax), Math.min(iy, ay), ic, z, pl, rough);
        };
      } else if (g === 73) {
        if (!(W.R > 0)) fail(cl, 'G73: Radius R der Kreistasche angeben.');
        if (isl && W.RZ >= W.R) fail(cl, 'G73: Der Zapfen RZ ist nicht kleiner als die Kreistasche R.');
        shape = (ak, grow, withIsl) => {
          const rf = W.R + grow - ak - rt, ri = withIsl ? W.RZ + ak + rt : 0;
          if (rf < -1e-6) tooBig('die Kreistasche');
          if (ri > 0 && ri > rf + 1e-6) fail(cl, 'G73: Zwischen Zapfen RZ und Taschenrand ist kein Platz für das Werkzeug.');
          return (z, pl) => cutCircle(Math.max(rf, 0), Math.min(ri, Math.max(rf, 0)), z, pl);
        };
      } else {
        if (!(W.BP > 0) || !(W.RP > 0)) fail(cl, 'G75: Breite BP und Radius RP angeben.');
        a0s = (W.AN || 0) * RAD;
        if (W.AO !== undefined) a1s = a0s + W.AO * RAD; else if (W.AP !== undefined) a1s = W.AP * RAD; else fail(cl, 'G75: Öffnungswinkel AO oder Endwinkel AP angeben.');
        while (a1s <= a0s) a1s += 2 * Math.PI;
        // Setzpunkt EP nach PAL: EP0 Mittelpunkt des Nutkreises (Standard), EP1 Mitte Nutanfang, EP3 Mitte Nutende
        { const ep = W.EP === undefined ? 0 : W.EP;
          if (ep === 1) { ox = -W.RP * Math.cos(a0s); oy = -W.RP * Math.sin(a0s); }
          else if (ep === 3) { ox = -W.RP * Math.cos(a1s); oy = -W.RP * Math.sin(a1s); }
          else if (ep !== 0) fail(cl, `G75: Setzpunkt EP${ep} gibt es nicht (EP0, EP1, EP3).`); }
        shape = (ak, grow) => {
          const wf = W.BP / 2 + grow - ak - rt;
          if (wf < -1e-6) tooBig('die Nut');
          return (z, pl) => cutArcSlot(W.RP, a0s, a1s, Math.max(wf, 0), z, pl);
        };
      }
      const up = () => { const s = fromM(st.pos); if (s.z < zSafe - 1e-9) go('G0', { ...s, z: zSafe }); };

      /* QM-1: Fasen an den Oberkanten mit einem Fas- bzw. Zentrierwerkzeug */
      if (QM === -1) {
        if (!['chamfer', 'center', 'drill'].includes(baseType(tl))) fail(cl, `QM-1 (Fasen) braucht ein Fas- oder Zentrierwerkzeug – T${tl.nr} ist ein ${tl.name || 'Fräser'} ohne Spitzenwinkel.`);
        if (!(W.CB > 0)) fail(cl, 'QM-1: Fasenbreite CB angeben.');
        const CB = W.CB, k = 1 / Math.tan(Math.max(10, Math.min(179, tl.angle || 90)) / 2 * RAD);
        const r0 = baseType(tl) === 'chamfer' ? Math.min(Math.max(tl.tipD || 0, 0) / 2, rtT) : 0;
        const CM = W.CM === undefined ? 50 : W.CM;
        if (!(CM >= 0 && CM <= 100)) fail(cl, 'CM muss zwischen 0 und 100 % liegen.');
        const rc = r0 + CM / 100 * (rtT - r0);
        if (rc - CB / 2 < r0 - 1e-6 || rc + CB / 2 > rtT + 1e-6) msg('warn', cl, `Die Fase CB${fmt(CB)} passt bei CM${fmt(CM)} nicht vollständig auf die Schneide von T${tl.nr}.`, 'cbw' + cl);
        const tip = zTop => zTop - CB * k / 2 - (rc - r0) * k;
        const dIn = rc - CB / 2;          // Abstand Bahn ↔ Kante (positiv: Bahn liegt in der Tasche)
        const zTopP = zS;
        // Spitze unter dem Taschenboden? Dann fräst die Fase eine Rille in den Boden (Arbeitspunkt CM zu weit außen)
        const dip = zBot - tip(zTopP);
        if (dip > 1e-3) {
          const cmMax = Math.floor(100 * ((zTopP - zBot - CB * k / 2) / k) / (rtT - r0)), cmMin = Math.ceil(100 * (CB / 2) / (rtT - r0));
          msg('warn', cl, `QM-1: Die Spitze von T${tl.nr} taucht ${fmt(dip)} mm unter den Taschenboden – die Fase fräst eine Rille in den Boden. `
            + (cmMax >= cmMin ? `Abhilfe: CM kleiner wählen (CM${cmMin} bis CM${cmMax}).` : `Die Tasche ist für diese Fase zu flach: CB verkleinern oder ein Werkzeug mit stumpfer Spitze (Fasfräser) nehmen.`), 'cbdip' + cl);
        }
        const run = (fn, sx, sy, zt) => { up(); enter(sx, sy, zt, true); fn(zt); up(); };
        if (g === 72 || g === 74) {
          const rcIn = g === 74 ? W.BP / 2 : (W.RN || 0);
          const a = W.LP / 2 - dIn, b = W.BP / 2 - dIn;
          if (a < 0 || b < 0) tooBig('die Fase');
          run(z => ringRect(a, b, Math.max(rcIn - dIn, 0), z), a, 0, tip(zTopP));
          if (isl) { const ia = W.LZ / 2 + dIn, ib = W.BZ / 2 + dIn; run(z => ringRect(ia, ib, Math.max((W.RZ || 0) + dIn, 0), z), ia, 0, tip(zIsl)); }
        } else if (g === 73) {
          const r = W.R - dIn;
          if (r < 0) tooBig('die Fase');
          run(z => arcW(0, 0, { x: r, y: 0 }, 3, z, z, vf), r, 0, tip(zTopP));
          if (isl) { const ri = W.RZ + dIn; run(z => arcW(0, 0, { x: ri, y: 0 }, 3, z, z, vf), ri, 0, tip(zIsl)); }
        } else {
          const w = W.BP / 2 - dIn;
          if (w < 0) tooBig('die Fase');
          const s0 = P(W.RP + w, a1s);
          run(z => ringArcSlot(W.RP, a0s, a1s, w, z), s0.x, s0.y, tip(zTopP));
        }
        msg('info', cl, `QM-1: Fase ${fmt(CB)} mm an den Oberkanten (Arbeitspunkt CM${fmt(CM)} % der Schneide).`, 'cbi' + cl);
        return;
      }

      /* Ebenen: Stufe (QM2), Zapfenoberkante (HA/HI), Taschenboden */
      const levelsTo = zFloor => {
        const bps = [];
        if (QM === 2 && zS - WA > zFloor + 1e-9) bps.push(zS - WA);
        if (isl && zIsl < zS - 1e-9 && zIsl > zFloor + 1e-9) bps.push(zIsl);
        bps.push(zFloor);
        bps.sort((a, b) => b - a);
        const L = []; let z = zS;
        for (const bp of bps) while (z > bp + 1e-9) { z = Math.max(bp, z - D); L.push(z); }
        return L.length ? L : [zFloor];
      };
      const cache = {};
      const shapeAt = (ak, z, rough) => {
        const grow = QM === 2 && z >= zS - WA - 1e-9 ? BA : 0, wi = isl && z < zIsl - 1e-9;
        const key = [ak, grow, wi, rough].join('|');
        return cache[key] || (cache[key] = shape(ak, grow, wi, rough));
      };
      if (H === 1 || H === 14) {
        levelsTo(zBot + AL).forEach(z => { shapeAt(AK, z, true)(z, true); up(); });
      }
      if (H === 4 || H === 14) {
        if (H === 4 && !(AK || AL)) msg('info', cl, 'H4 ohne Aufmaß AK/AL – es wird die Endkontur gefräst.', 'h4' + cl);
        const fin = [];
        if (QM === 2) fin.push(zS - WA);
        if (isl && zIsl < zS - 1e-9) fin.push(zIsl);
        fin.push(zBot);
        [...new Set(fin)].sort((a, b) => b - a).forEach(z => { shapeAt(0, z, false)(z, true); up(); });
      }
    }

    /* ---- Satzverarbeitung ---- */

    /* ================= Konturtaschenzyklus G34 … G39 ================= */
    function rectPts(cx, cy, L, B, rn, ar) {
      const a = L / 2, b = B / 2, r = Math.max(0, Math.min(rn, a, b)), pts = [];
      const corner = (ox, oy, a0) => { const n = r > 0 ? Math.max(6, Math.ceil(r * 2)) : 0; if (!n) { pts.push({ x: ox + Math.sign(Math.cos(a0 + Math.PI / 4)) * 0, y: 0, c: [ox, oy] }); return; } for (let k = 0; k <= n; k++) { const t = a0 + k / n * Math.PI / 2; pts.push({ x: ox + r * Math.cos(t), y: oy + r * Math.sin(t) }); } };
      if (r > 0) { corner(a - r, b - r, 0); corner(-a + r, b - r, Math.PI / 2); corner(-a + r, -b + r, Math.PI); corner(a - r, -b + r, 1.5 * Math.PI); }
      else { pts.length = 0; pts.push({ x: a, y: b }, { x: -a, y: b }, { x: -a, y: -b }, { x: a, y: -b }); }
      const c = Math.cos(ar * RAD), sn = Math.sin(ar * RAD);
      return pts.map(q => ({ x: cx + c * q.x - sn * q.y, y: cy + sn * q.x + c * q.y }));
    }
    /* ein Satz innerhalb von G38 … G80: Konturelemente sammeln (mit RN zwischen den Elementen) */
    function capBlock(ln, gs, W, ms) {
      const cp = st.cap;
      if (ms.length) fail(ln, 'In der Konturbeschreibung (G38 … G80) sind keine M-Funktionen erlaubt.');
      let mot = null;
      for (const g of gs) {
        if ([0, 1, 2, 3].includes(g)) mot = g;
        else if (g === 90) st.abs = true;
        else if (g === 91) st.abs = false;
        else if (g === 80) mot = 'end';
        else fail(ln, `G${g} ist in der Konturbeschreibung (G38 … G80) nicht erlaubt – nur G0/G1 (Startpunkt, Geraden), G2, G3 und G90/G91, Abschluss mit G80.`);
      }
      if (mot === 'end') { ktzCloseContour(ln); return undefined; }
      if (mot !== null) cp.mot = mot;
      const any = ['X', 'Y', 'XA', 'YA', 'XI', 'YI'].some(k => W[k] !== undefined);
      const cur = cp.cur || { x: 0, y: 0 };
      const tgt = { x: cur.x, y: cur.y, z: 0 };
      for (const ax of ['x', 'y']) {
        const U = ax.toUpperCase();
        if (W[U + 'A'] !== undefined) tgt[ax] = W[U + 'A'];
        else if (W[U + 'I'] !== undefined) tgt[ax] = cur[ax] + W[U + 'I'];
        else if (W[U] !== undefined) tgt[ax] = st.abs ? W[U] : cur[ax] + W[U];
      }
      if (!cp.cur) {
        if (!any) return undefined;
        if (cp.mot === 2 || cp.mot === 3) fail(ln, 'G38: Die Kontur beginnt mit dem Startpunkt (G0 bzw. G1 X… Y…), danach folgen die Elemente.');
        cp.cur = cp.start = { x: tgt.x, y: tgt.y };
        if (W.RN !== undefined) cp.rnStart = W.RN;
        return undefined;
      }
      if (!any && !['I', 'J', 'IA', 'JA', 'R', 'AO'].some(k => W[k] !== undefined)) { if (W.RN !== undefined && cp.els.length) cp.els[cp.els.length - 1].rn = W.RN; return undefined; }
      const s0 = { x: cur.x, y: cur.y, z: 0 };
      let el;
      if (cp.mot === 2 || cp.mot === 3) {
        let gg;
        try { gg = arcGeom(s0, tgt, 17, cp.mot, W, any); } catch (e) { fail(ln, String(e)); }
        el = { type: 'arc', kind: 'G' + cp.mot, s: s0, e: { x: gg.ea, y: gg.eb, z: 0 }, c: { x: gg.ca, y: gg.cb }, R: gg.r, dir: cp.mot, full: gg.full, line: ln };
      } else {
        if (Math.hypot(tgt.x - cur.x, tgt.y - cur.y) < 1e-9) return undefined;
        el = { type: 'line', kind: 'G1', s: s0, e: { x: tgt.x, y: tgt.y, z: 0 }, line: ln };
      }
      el.rn = W.RN || 0;
      cp.els.push(el); cp.cur = { x: el.e.x, y: el.e.y };
      return undefined;
    }
    function ktzCloseContour(ln) {
      const cp = st.cap;
      if (!cp.start || !cp.els.length) fail(ln, 'G80: Nach G38 fehlt die Kontur (Startpunkt und mindestens ein Element).');
      const last = cp.els[cp.els.length - 1];
      if (Math.hypot(last.e.x - cp.start.x, last.e.y - cp.start.y) > 0.01) {
        msg('warn', ln, 'Die Kontur ist nicht geschlossen – der Simulator schließt sie mit einer Geraden zum Startpunkt.', 'kopen' + ln);
        cp.els.push({ type: 'line', kind: 'G1', s: { ...last.e }, e: { x: cp.start.x, y: cp.start.y, z: 0 }, rn: 0, line: ln });
      }
      if (cp.els.length === 1 && cp.els[0].type === 'line') fail(ln, 'G80: Eine geschlossene Kontur braucht mindestens drei Punkte bzw. einen Kreisbogen.');
      if (cp.rnStart) cp.els[cp.els.length - 1].rn = cp.rnStart;   // RN am Startpunkt: Ecke zwischen letztem und erstem Element
      // RN: Rundung (+) bzw. Fase (−) zwischen zwei Elementen – auch über den Start-/Endpunkt hinweg (geschlossene Kontur)
      const els = cp.els, n = els.length, out = [];
      const ins = new Map();
      for (let i = 0; i < n; i++) {
        const e1 = els[i]; if (!e1.rn) continue;
        const e2 = els[(i + 1) % n];
        if (n < 2) { msg('warn', e1.line, 'RN wird ignoriert: Es folgt kein weiteres Konturelement.'); continue; }
        const t1 = tanAt(e1, true), t2 = tanAt(e2, false), cr = cross(t1, t2);
        if (Math.abs(cr) < 1e-7) { msg('warn', e1.line, 'RN wird ignoriert: Die Elemente gehen tangential ineinander über.'); continue; }
        try {
          if (e1.rn > 0) {
            const side = cr > 0 ? 41 : 42, rn = e1.rn;
            const X = intersect(offsetGeo(e1, rn, side, 'RN'), offsetGeo(e2, rn, side, 'RN'), e1.e);
            if (!X) throw 'Verrundung RN' + fmt(rn) + ' ist nicht möglich.';
            const T1 = footOn(e1, X), T2 = footOn(e2, X);
            checkTrim({ ...e1, e: { ...T1, z: 0 } }, e1, `Verrundung RN${fmt(rn)} ist zu groß für das Element.`);
            checkTrim({ ...e2, s: { ...T2, z: 0 } }, e2, `Verrundung RN${fmt(rn)} ist zu groß für das folgende Element.`);
            e1.e = { ...T1, z: 0 }; e2.s = { ...T2, z: 0 };
            ins.set(i, { type: 'arc', s: { ...e1.e }, e: { ...e2.s }, c: X, R: rn, dir: cr > 0 ? 3 : 2, full: false });
          } else {
            const w = Math.abs(e1.rn);
            if (w >= xyLen(e1) - 1e-6 || w >= xyLen(e2) - 1e-6) throw `Fase RN-${fmt(w)} ist länger als ein angrenzendes Element.`;
            const T1 = pointAlong(e1, true, w), T2 = pointAlong(e2, false, w);
            e1.e = { ...T1, z: 0 }; e2.s = { ...T2, z: 0 };
            ins.set(i, { type: 'line', s: { ...e1.e }, e: { ...e2.s } });
          }
        } catch (er) { if (er === ABORT) throw er; fail(e1.line, String(er)); }
      }
      for (let i = 0; i < n; i++) { out.push(els[i]); if (ins.has(i)) out.push(ins.get(i)); }
      const pts = [];
      for (const g of out) { const q = geoPts(g); for (let k = 0; k < q.length - 1; k++) pts.push({ x: q[k].x, y: q[k].y }); }
      st.ktz.cont.push({ H: cp.H, pts, line: cp.line, ZI: cp.ZI, ZA: cp.ZA });
      st.cap = null;
    }
    /* Abstandsfeld des Bearbeitungsbereichs: positiv in der Tasche, negativ im Material */
    function ktzField(cont, margin = 0) {
      const polys = cont.map(c => ({ H: c.H, p: c.pts }));
      const inPoly = (pt, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < (b.x - a.x) * (pt.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
      const inside = pt => { let tas = false, isl = false, tii = false; for (const q of polys) if (inPoly(pt, q.p)) { if (q.H === 1) tas = true; else if (q.H === 2) isl = true; else tii = true; } return (tas && !isl) || tii; };
      const segs = []; for (const q of polys) for (let i = 0; i < q.p.length; i++) { const a = q.p[i], b = q.p[(i + 1) % q.p.length]; segs.push([a.x, a.y, b.x - a.x, b.y - a.y]); }
      const dmin = (x, y) => { let d = Infinity; for (const [ax, ay, dx, dy] of segs) { const l2 = dx * dx + dy * dy; let t = l2 > 0 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = ax + t * dx - x, ey = ay + t * dy - y, q = ex * ex + ey * ey; if (q < d) d = q; } return Math.sqrt(d); };
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const q of polys) if (q.H !== 2) for (const v of q.p) { x0 = Math.min(x0, v.x); y0 = Math.min(y0, v.y); x1 = Math.max(x1, v.x); y1 = Math.max(y1, v.y); }
      const h = Math.min(1, Math.max(0.15, Math.max(x1 - x0, y1 - y0) / 260));
      x0 -= 2 * h + margin; y0 -= 2 * h + margin; x1 += 2 * h + margin; y1 += 2 * h + margin;
      const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, f = new Float32Array(nx * ny);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * h, y = y0 + j * h, d = dmin(x, y); f[j * nx + i] = inside({ x, y }) ? d : -d; }
      let mx = -Infinity; for (const v of f) if (v > mx) mx = v;
      const at = (x, y) => {
        const u = (x - x0) / h, v = (y - y0) / h, i = Math.max(0, Math.min(nx - 2, Math.floor(u))), j = Math.max(0, Math.min(ny - 2, Math.floor(v))), fu = u - i, fv = v - j;
        const g = (a, b) => f[b * nx + a];
        return g(i, j) * (1 - fu) * (1 - fv) + g(i + 1, j) * fu * (1 - fv) + g(i, j + 1) * (1 - fu) * fv + g(i + 1, j + 1) * fu * fv;
      };
      return { f, nx, ny, h, x0, y0, max: mx, at, inside };
    }
    /* Höhenlinien des Abstandsfelds (Marching Squares): geschlossene Bahnen im Abstand lev von der Berandung */
    function ktzIso(F, lev) {
      const { f, nx, ny, h, x0, y0 } = F, v = (i, j) => f[j * nx + i] - lev + 1e-7;
      const P = new Map(), adj = new Map();
      const ep = (k, i, j, horiz) => {
        if (!P.has(k)) { const a = v(i, j), b = horiz ? v(i + 1, j) : v(i, j + 1), t = a / (a - b); P.set(k, horiz ? { x: x0 + (i + t) * h, y: y0 + j * h } : { x: x0 + i * h, y: y0 + (j + t) * h }); }
        return k;
      };
      const link = (a, b) => { (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); };
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const a = v(i, j) > 0, b = v(i + 1, j) > 0, c = v(i + 1, j + 1) > 0, d = v(i, j + 1) > 0;
        const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
        if (code === 0 || code === 15) continue;
        const S = () => ep('h' + (j * nx + i), i, j, true), E = () => ep('v' + (j * nx + i + 1), i + 1, j, false), N = () => ep('h' + ((j + 1) * nx + i), i, j + 1, true), Wd = () => ep('v' + (j * nx + i), i, j, false);
        switch (code) {
          case 1: case 14: link(Wd(), S()); break;
          case 2: case 13: link(S(), E()); break;
          case 3: case 12: link(Wd(), E()); break;
          case 4: case 11: link(E(), N()); break;
          case 6: case 9: link(S(), N()); break;
          case 7: case 8: link(Wd(), N()); break;
          case 5: case 10: {
            const m = (v(i, j) + v(i + 1, j) + v(i + 1, j + 1) + v(i, j + 1)) > 0;
            if ((code === 5) === m) { link(Wd(), N()); link(S(), E()); } else { link(Wd(), S()); link(E(), N()); }
            break;
          }
        }
      }
      const used = new Set(), loops = [];
      for (const k0 of adj.keys()) {
        if (used.has(k0)) continue;
        const loop = [k0]; used.add(k0);
        let prev = null, curK = k0;
        for (;;) {
          const nb = (adj.get(curK) || []).find(n => n !== prev && !used.has(n));
          if (nb === undefined) break;
          used.add(nb); loop.push(nb); prev = curK; curK = nb;
        }
        if (loop.length < 4) continue;
        let pts = loop.map(k => P.get(k));
        const q = [pts[0]]; for (const p of pts) if (Math.hypot(p.x - q[q.length - 1].x, p.y - q[q.length - 1].y) >= h * 0.35) q.push(p);
        pts = q; if (pts.length < 4) continue;
        // Bearbeitungsbereich links der Bewegung (Gleichlauf bei M3)
        const a = pts[0], b = pts[1], tl = Math.hypot(b.x - a.x, b.y - a.y) || 1, lx = (a.x + b.x) / 2 - (b.y - a.y) / tl * h * 0.5, ly = (a.y + b.y) / 2 + (b.x - a.x) / tl * h * 0.5;
        if (F.at(lx, ly) < lev) pts.reverse();
        loops.push(pts);
      }
      return loops;
    }
    /* Bahnen einer Ebene: konturparallel (ohne AN) oder parallel zum Winkel AN, danach Restmaterial */
    function ktzLevelPaths(F, o, step, rr, AN, rev) {
      const paths = [];
      const loops = L => ktzIso(F, L).map(p => ({ pts: rev ? p.slice().reverse() : p, closed: true }));
      if (AN === undefined) {
        const levs = []; for (let L = o; L <= F.max + 1e-6; L += step) levs.push(L);
        for (let k = levs.length - 1; k >= 0; k--) paths.push(...loops(levs[k]));
      } else {
        const c = Math.cos(AN * RAD), sn = Math.sin(AN * RAD), nxv = -sn, nyv = c;
        const cs = [[F.x0, F.y0], [F.x0 + F.nx * F.h, F.y0], [F.x0, F.y0 + F.ny * F.h], [F.x0 + F.nx * F.h, F.y0 + F.ny * F.h]];
        const ts = cs.map(([x, y]) => x * c + y * sn), ns = cs.map(([x, y]) => x * nxv + y * nyv);
        const t0 = Math.min(...ts), t1 = Math.max(...ts), n0 = Math.min(...ns), n1 = Math.max(...ns), dt = F.h * 0.5;
        let flip = false;
        for (let n = n0 + step / 2; n <= n1; n += step) {
          const ivs = []; let st0 = null;
          for (let t = t0; t <= t1 + dt; t += dt) {
            const x = t * c + n * nxv, y = t * sn + n * nyv, ok = F.at(x, y) >= o;
            if (ok && st0 === null) st0 = t; if (!ok && st0 !== null) { if (t - dt - st0 > 1e-6) ivs.push([st0, t - dt]); st0 = null; }
          }
          if (flip) ivs.reverse();
          for (const [a, b] of ivs) { const A = flip ? b : a, B = flip ? a : b; paths.push({ pts: [{ x: A * c + n * nxv, y: A * sn + n * nyv }, { x: B * c + n * nxv, y: B * sn + n * nyv }], closed: false }); }
          flip = !flip;
        }
        paths.push(...loops(o));
      }
      // Restmaterial: Stellen, die der Fräser erreichen kann, aber keine Bahn überdeckt
      const { nx, ny, h, x0, y0, f } = F, cov = new Uint8Array(nx * ny), rc = Math.ceil(rr / h);
      const stamp = (x, y) => { const ci = Math.round((x - x0) / h), cj = Math.round((y - y0) / h); for (let j = Math.max(0, cj - rc); j <= Math.min(ny - 1, cj + rc); j++) for (let i = Math.max(0, ci - rc); i <= Math.min(nx - 1, ci + rc); i++) if ((i - ci) ** 2 + (j - cj) ** 2 <= (rr * 0.92 / h) ** 2) cov[j * nx + i] = 1; };
      for (const pth of paths) { const q = pth.pts; for (let k = 0; k < q.length; k++) { const a = q[k], b = q[(k + 1) % q.length]; if (!pth.closed && k === q.length - 1) { stamp(a.x, a.y); break; } const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(L / (h * 1.5))); for (let s2 = 0; s2 < n; s2++) stamp(a.x + (b.x - a.x) * s2 / n, a.y + (b.y - a.y) * s2 / n); } }
      for (let guard = 0; guard < 400; guard++) {
        let best = -1, bv = -Infinity;
        for (let k = 0; k < f.length; k++) if (!cov[k] && f[k] >= o && f[k] > bv && f[k] < o + rr * 4) { bv = f[k]; best = k; }
        if (best < 0) break;
        const x = x0 + (best % nx) * h, y = y0 + Math.floor(best / nx) * h;
        paths.push({ pts: [{ x, y }], closed: false, dot: true }); stamp(x, y);
      }
      return paths;
    }
    function ktzRun(ln, W) {
      const K = st.ktz;
      if (st.cap) fail(ln, 'G39: Die Konturbeschreibung G38 ist noch nicht mit G80 abgeschlossen.');
      if (!K.cont.some(c => c.H === 1)) fail(ln, 'G39: Es fehlt eine Taschenkontur – G38 H1 … G80 programmieren.');
      let H = W.H;
      if (H === undefined) { H = (K.tech[35] ? 1 : 0) + (K.tech[37] ? 4 : 0); if (H === 5) H = 14; if (!H) fail(ln, 'G39: Es fehlt die Technologie – G35 (Schruppen) und/oder G37 (Schlichten) programmieren.'); }
      if (![1, 2, 4, 8, 14, 28].includes(H)) fail(ln, `G39: H${H} gibt es nicht – H1 Schruppen, H2 Planen (Schruppen), H4 Schlichten, H8 Planen (Schlichten), H14 Schruppen und Schlichten, H28 Planen beides.`);
      const plan = [2, 8, 28].includes(H);
      if (plan) msg('info', ln, `G39 H${H} (Planen): Der Simulator bearbeitet nur die Bodenebene – in einer Ebene, ohne Zustellung in Stufen.`, 'g39pl');
      const rough = [1, 2, 14, 28].includes(H), fin = [4, 8, 14, 28].includes(H);
      if (rough && !K.tech[35]) fail(ln, 'G39: Zum Schruppen fehlt die Schrupptechnologie G35 (Werkzeug, Zustellung).');
      if (fin && !K.tech[37]) { if (!rough) fail(ln, `G39 H${H}: Die Schlichttechnologie G37 fehlt.`); msg('warn', ln, 'G39: Ohne G37 wird nur geschruppt.', 'g39n37'); }
      const cur = fromM(st.pos);
      const zS = W.ZA !== undefined ? W.ZA : W.ZI !== undefined ? cur.z + W.ZI : W.Z !== undefined ? (st.abs ? W.Z : cur.z + W.Z) : undefined;
      if (zS === undefined) fail(ln, 'G39: Materialoberfläche fehlt – ZA (absolut) oder ZI angeben, z. B. G39 ZA0 V2.');
      const V0 = W.V !== undefined ? W.V : (K.tech[35] && K.tech[35].V !== undefined ? K.tech[35].V : undefined);
      if (V0 === undefined) fail(ln, 'G39: Sicherheitsabstand V fehlt – Pflichtangabe.');
      const zSafe = zS + V0, zRet = W.W !== undefined ? W.W : zSafe;
      // Tiefen: Taschenboden je Kontur (G38 ZI/ZA, sonst G34), Inseloberkante je Insel (sonst Materialoberfläche)
      const zOwn = (c, dflt) => (c.ZA !== undefined ? c.ZA : c.ZI !== undefined ? zS - Math.abs(c.ZI) : dflt);
      const zBot0 = K.ZA !== undefined ? K.ZA : zS - Math.abs(K.ZI);
      for (const c of K.cont) c.z = c.H === 2 ? zOwn(c, zS) : zOwn(c, zBot0);
      for (const c of K.cont) if (c.H !== 2 && c.z >= zS - 1e-6) fail(c.line === K.line ? K.line : c.line, 'Die Taschentiefe liegt nicht unter der Materialoberfläche.');
      const zMin = Math.min(...K.cont.filter(c => c.H !== 2).map(c => c.z));
      // Eintauchpunkt aus G39
      const pX = W.XA !== undefined ? W.XA : W.XI !== undefined ? cur.x + W.XI : W.X !== undefined ? (st.abs ? W.X : cur.x + W.X) : undefined;
      const pY = W.YA !== undefined ? W.YA : W.YI !== undefined ? cur.y + W.YI : W.Y !== undefined ? (st.abs ? W.Y : cur.y + W.Y) : undefined;
      const pIn = pX !== undefined || pY !== undefined ? { x: pX !== undefined ? pX : cur.x, y: pY !== undefined ? pY : cur.y } : null;
      // Felder je Ebene (welche Taschen sind schon so tief, welche Inseln stehen noch)
      const fields = new Map();
      const field = (z, margin) => {
        const act = K.cont.filter(c => (c.H === 2 ? c.z > z + 1e-6 : c.z <= z + 1e-6));
        if (!act.some(c => c.H === 1)) return null;
        const key = act.map(c => K.cont.indexOf(c)).join(',') + '|' + margin;
        if (!fields.has(key)) fields.set(key, ktzField(act, margin));
        return fields.get(key);
      };
      const go = (kind, w, f) => { const m = toM(w); addMove(kind, [{ ...st.pos }, m], kind === 'G0' ? cfg.rapid : f, ln, {}, snap()); st.pos = m; };
      const change = (tc, g) => {
        const idx = cfg.tools.findIndex(tl => tl.nr === tc.T);
        if (idx < 0) fail(tc.line, `Werkzeug T${tc.T} steht nicht in der Werkzeugtabelle.`);
        if (idx !== st.tool) {
          const up = { x: st.pos.x, y: st.pos.y, z: Math.max(st.pos.z, cfg.tcp.z) };
          addMove('WZW', [{ ...st.pos }, up], cfg.rapid, ln, { label: 'Anfahrt Wechselposition' }); st.pos = up;
          addMove('WZW', [{ ...up }, { ...up }], 0, ln, { dwell: 2, tool: idx, label: 'Werkzeugwechsel' });
          st.tool = idx;
        }
        st.TR = tc.TR || 0; st.TL = tc.TL || 0;
        if (tc.TC !== undefined) msg('info', tc.line, `TC${fmt(tc.TC)}: Im Simulator hat jedes Werkzeug genau einen Korrekturspeicher.`, 'tc');
        if (tc.S !== undefined) st.S = tc.S;
        if (tc.F !== undefined) st.F = tc.F;
        st.spindle = tc.M === 4 || tc.M === 14 ? 'M4' : 'M3';
        if (tc.M === 13 || tc.M === 14) st.coolant = true;
        const tl = cfg.tools[idx], vf = feedRate();
        if (vf <= 0) fail(tc.line, `G${g}: Kein Vorschub F programmiert.`);
        if (rpm() <= 0) msg('warn', tc.line, 'Konturtasche: Keine Drehzahl S programmiert.', 'ktzs' + tc.line);
        if ((HOLE.includes(tl.type) || baseType(tl) === 'center') && g !== 34) msg('warn', tc.line, `T${tl.nr} ist ein ${TOOLNAME[tl.type]} – Taschen fräst man mit einem Fräser.`, 'ktzwz' + tc.line);
        const r = tl.D / 2 + (st.TR || 0);   // TR: Korrektur des Radius → Bahn weiter innen/außen (Passmaßfräsen)
        if (tc.RM !== undefined) msg('info', tc.line, 'RM (Mindestradius der HSC-Bahnen) wirkt im Simulator nicht – trochoidales Fräsen ist nicht umgesetzt.', 'ktzrm');
        const rev = (tc.Q === 2) !== (st.spindle === 'M4');   // Q1 Gleichlauf, Q2 Gegenlauf; M4 kehrt die Richtung um
        return { tl, r, vf, ve: tc.E > 0 ? tc.E : vf, O: tc.O === 2 ? 2 : 1, RH: tc.RH > 0 ? tc.RH : 0.75 * tl.D / 2, DH: tc.DH > 0 ? tc.DH : 0.5 * tl.D / 2, rev, tl0: st.TL || 0 };
      };
      const segOk = (F, a, b, o) => { const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.ceil(L / F.h)); for (let k = 0; k <= n; k++) if (F.at(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n) < o - F.h) return false; return true; };
      let drilled = null, pinUsed = false;     // vorgebohrte Punkte (G34 T …), Eintauchpunkt genutzt
      const helixMsg = { done: false };
      // Eintauchen an p auf die Tiefe z: senkrecht (O1), in vorgebohrte Löcher oder auf einer Schraubenlinie (O2)
      const plunge = (F, T, p, z, zFrom) => {
        const p0 = fromM(st.pos);
        if (p0.z < zSafe - 1e-9) go('G0', { ...p0, z: zSafe });
        const hole = drilled && drilled.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 0.5);
        if (T.O === 2 && !hole) {
          // Mittelpunkt der Helix: so nahe wie möglich am Startpunkt, Kreis ganz im Bearbeitungsbereich
          const need = T.o + T.RH;
          let c = F.at(p.x, p.y) >= need ? p : null;
          if (!c) { let bd = Infinity; const R = 4 * T.r; for (let j = 0; j < F.ny; j++) for (let i = 0; i < F.nx; i++) { if (F.f[j * F.nx + i] < need) continue; const x = F.x0 + i * F.h, y = F.y0 + j * F.h, d = Math.hypot(x - p.x, y - p.y); if (d < bd && d <= R) { bd = d; c = { x, y }; } } }
          if (c && segOk(F, { x: c.x + T.RH, y: c.y }, p, T.o)) {
            const zTop = Math.min(zFrom, zS) + 0.5, turns = Math.max(1, (zTop - z) / T.DH), n = Math.ceil(turns * 48), pts = [];
            go('G0', { x: c.x + T.RH, y: c.y, z: zSafe }); go('G1', { x: c.x + T.RH, y: c.y, z: zTop }, T.ve);
            for (let k = 1; k <= n; k++) { const a = (k / n) * turns * 2 * Math.PI * (T.rev ? -1 : 1); pts.push(toM({ x: c.x + T.RH * Math.cos(a), y: c.y + T.RH * Math.sin(a), z: zTop - (zTop - z) * k / n })); }
            for (let k = 1; k <= 48; k++) { const a = (turns * 2 * Math.PI + k / 48 * 2 * Math.PI) * (T.rev ? -1 : 1); pts.push(toM({ x: c.x + T.RH * Math.cos(a), y: c.y + T.RH * Math.sin(a), z })); }
            addMove(T.rev ? 'G2' : 'G3', [{ ...st.pos }, ...pts], T.vf, ln, { label: 'helikales Eintauchen' }, snap()); st.pos = pts[pts.length - 1];
            go('G1', { x: p.x, y: p.y, z }, T.vf);
            return;
          }
          if (!helixMsg.done) { helixMsg.done = true; msg('info', ln, 'O2: An mindestens einer Stelle ist für die Helix (RH) kein Platz – dort wird senkrecht eingetaucht.', 'ktzhx'); }
        }
        go('G0', { x: p.x, y: p.y, z: zSafe });
        if (zFrom < zSafe - 1e-9 && hole) go('G0', { x: p.x, y: p.y, z: Math.min(zFrom, zS) + 0.5 });
        go('G1', { x: p.x, y: p.y, z }, T.ve);
      };
      const runPaths = (F, paths, z, T, zFrom) => {
        let here = null;
        const zz = z;   // TL wirkt in addMove auf alle Bahnen
        if (pIn) {
          if (F.at(pIn.x, pIn.y) >= T.o) { paths = [{ pts: [pIn], closed: false, dot: true }, ...paths]; pinUsed = true; }
        }
        for (const pth of paths) {
          const q = pth.pts, s0 = q[0];
          const near = here && Math.hypot(s0.x - here.x, s0.y - here.y) <= T.link && segOk(F, here, s0, T.o);
          if (near) go('G1', { x: s0.x, y: s0.y, z: zz }, T.vf);
          else plunge(F, T, s0, zz, zFrom);
          if (!pth.dot) {
            const pts = q.slice(1).map(p => toM({ x: p.x, y: p.y, z: zz }));
            if (pth.closed) pts.push(toM({ x: s0.x, y: s0.y, z: zz }));
            if (pts.length) { addMove('G1', [{ ...st.pos }, ...pts], T.vf, ln, {}, snap()); st.pos = pts[pts.length - 1]; }
          }
          const e = fromM(st.pos); here = { x: e.x, y: e.y };
        }
      };
      const up = () => { const p0 = fromM(st.pos); if (p0.z < zSafe - 1e-9) go('G0', { ...p0, z: zSafe }); };
      // Zustellebenen von der Oberfläche bis zu allen Zieltiefen (Taschenböden, Inseloberkanten, Stufen), höchstens D je Schritt
      const levelsTo = (targets, D) => {
        const tg = [...new Set(targets.map(v => Math.round(v * 1e4) / 1e4))].filter(v => v < zS - 1e-6).sort((a, b) => b - a), out = [];
        let c = zS;
        for (const t of tg) { const n = D > 0 ? Math.max(1, Math.ceil((c - t) / D - 1e-9)) : 1; for (let k = 1; k <= n; k++) out.push(c - (c - t) * k / n); c = t; }
        return out;
      };
      const AN = W.AN, AK = K.AK, AL = K.AL;
      const bottoms = K.cont.map(c => c.z).filter(z => z < zS - 1e-6);
      // Stufen (G37 QM2): oben am Rand eine Stufe BA breit, WA tief – gilt beim Schruppen und Schlichten
      const t37 = K.tech[37] || {};
      const QM = t37.QM === undefined ? 1 : t37.QM;
      if (![1, 2, -1].includes(QM)) fail(t37.line, `QM${fmt(QM)} gibt es nicht (QM1 Schlichten, QM2 mit Stufen, QM-1 Fasen).`);
      if (QM === 2 && !(t37.BA > 0 && t37.WA > 0)) fail(t37.line, 'G37 QM2: Stufenbreite BA und Stufentiefe WA angeben.');
      const BA = QM === 2 ? t37.BA : 0, zStep = QM === 2 ? zS - t37.WA : null;
      const off = z => (zStep !== null && z >= zStep - 1e-6 ? BA : 0);

      /* Vorbohren (G34 T D …): an den Eintauchpunkten der Schruppbahnen */
      if (K.pre && rough && K.tech[35]) {
        const tr = K.tech[35], tlR = cfg.tools.find(t => t.nr === tr.T);
        const Fd = field(zMin, 0);
        if (Fd && tlR) {
          const o = tlR.D / 2 + (tr.TR || 0) + AK, step = tlR.D * (tr.DB > 0 ? Math.min(100, tr.DB) / 100 : 0.8);
          const paths = ktzLevelPaths(Fd, o, step, tlR.D / 2, AN, false);
          const pts = []; let here = null;
          for (const pth of paths) { const s0 = pth.pts[0]; if (!(here && Math.hypot(s0.x - here.x, s0.y - here.y) <= step * 1.6 && segOk(Fd, here, s0, o))) pts.push(s0); const e = pth.pts[pth.closed ? 0 : pth.pts.length - 1]; here = e; }
          if (pIn && Fd.at(pIn.x, pIn.y) >= o) pts.unshift(pIn);
          const pd = K.pre, keep = pts.slice(0, 60);
          const T = change({ T: pd.T, line: pd.line, M: tr.M, S: st.S > 0 ? undefined : tr.S, F: st.F > 0 ? undefined : (tr.E || tr.F) }, 34);
          msg('info', pd.line, `G34: Vorbohren mit T${pd.T} an ${keep.length} Eintauchpunkt${keep.length === 1 ? '' : 'en'}.`, 'ktzpre');
          for (const p of keep) {
            const inC = K.cont.filter(c => c.H !== 2 && ktzField([c]).inside(p));   // Tiefe der tiefsten Tasche an dieser Stelle
            const zt = (inC.length ? Math.min(...inC.map(c => c.z)) : zMin) + AL;
            go('G0', { x: p.x, y: p.y, z: zSafe });
            let z = zS, dz = pd.D;
            while (z > zt + 1e-6) {
              const zn = Math.max(zt, z - dz);
              if (z < zS - 1e-6) go('G0', { x: p.x, y: p.y, z: z + (pd.VB > 0 ? pd.VB : 1) });
              go('G1', { x: p.x, y: p.y, z: zn }, T.vf);
              if (zn <= zt + 1e-6 && pd.U > 0) addMove('G1', [{ ...st.pos }, { ...st.pos }], 0, ln, { dwell: pd.U, label: 'Verweilzeit' });
              go('G0', { x: p.x, y: p.y, z: zSafe });
              z = zn; dz = Math.max(pd.DM > 0 ? pd.DM : 0.1 * pd.D, dz - (pd.DR || 0));
            }
          }
          drilled = keep;
        }
      }

      /* Schruppen (G35; G36 als zweiter Durchgang mit eigenem Werkzeug) */
      if (rough) {
        for (const g of [35, 36]) {
          const tc = K.tech[g]; if (!tc) continue;
          const T = change(tc, g);
          const step = T.tl.D * (tc.DB > 0 ? Math.min(100, tc.DB) / 100 : 0.8);
          const tg = plan ? [zMin + AL] : [...bottoms.map(z => z + AL), ...(zStep !== null ? [zStep] : [])];
          const lev = plan ? [zMin + AL] : levelsTo(tg, tc.D);
          let zFrom = zS, warned = false;
          for (const z of lev) {
            const F = field(z, BA + T.r);
            if (!F) continue;
            T.o = T.r + AK - off(z); T.link = step * 1.6;
            if (F.max < T.o) { if (!warned) msg('err', ln, `Konturtasche: Der Fräser T${tc.T} (Ø${fmt(T.tl.D)}) passt mit Aufmaß AK nicht in die Tasche.`, 'ktzbig' + g); warned = true; continue; }
            runPaths(F, ktzLevelPaths(F, T.o, step, T.tl.D / 2, AN, T.rev), z, T, zFrom);
            zFrom = z;
          }
          up();
        }
      }
      /* Schlichten (G37): H4 erst Rand, dann Boden · H5 erst Boden, dann Rand · H6 nur Rand · H7 nur Boden; QM-1 Fasen */
      if (fin && K.tech[37]) {
        const tc = K.tech[37], T = change(tc, 37), Hf = plan ? 7 : (tc.H || 4);
        if (![4, 5, 6, 7].includes(Hf)) fail(tc.line, `G37: H${Hf} gibt es nicht – H4 erst Rand, dann Boden; H5 erst Boden, dann Rand; H6 nur Rand; H7 nur Boden.`);
        const step = T.tl.D * (tc.DB > 0 ? Math.min(100, tc.DB) / 100 : 0.8);
        const targets = [...new Set(bottoms.map(z => Math.round(z * 1e4) / 1e4))].sort((a, b) => b - a);
        if (QM === -1) {
          // Fasen an den Oberkanten mit Fas- oder Zentrierwerkzeug: Bahn so, dass die Fase CB breit wird
          const tl = T.tl;
          if (!['chamfer', 'center', 'drill'].includes(baseType(tl))) fail(tc.line, `G37 QM-1 (Fasen) braucht ein Fas- oder Zentrierwerkzeug – T${tl.nr} hat keinen Spitzenwinkel.`);
          if (!(tc.CB > 0)) fail(tc.line, 'G37 QM-1: Fasenbreite CB angeben.');
          const k = 1 / Math.tan(Math.max(10, Math.min(179, tl.angle || 90)) / 2 * RAD), rt = tl.D / 2;
          const r0 = baseType(tl) === 'chamfer' ? Math.min(Math.max(tl.tipD || 0, 0) / 2, rt) : 0, CM = tc.CM === undefined ? 50 : tc.CM;
          const rc = r0 + CM / 100 * (rt - r0), dIn = rc - tc.CB / 2, zt = zS - tc.CB * k / 2 - (rc - r0) * k;
          const F = field(zS - 1e-3, rt + tc.CB);
          T.o = dIn; T.link = 0;
          runPaths(F, ktzIso(F, dIn).map(p => ({ pts: T.rev ? p.slice().reverse() : p, closed: true })), zt, T, zS);
          msg('info', tc.line, `G37 QM-1: Fase ${fmt(tc.CB)} mm an den Oberkanten.`, 'ktzcb');
        } else {
          const EC = tc.EC > 0 ? Math.min(5, Math.round(tc.EC)) : 0;
          const edge = () => {
            let zFrom = zS;
            for (const b of targets) {
              const lev = tc.D > 0 ? levelsTo([b, ...(zStep !== null && zStep > b ? [zStep] : [])], tc.D).filter(z => z >= b - 1e-6 && z < zFrom - 1e-6) : [b];
              for (const z of lev) {
                const F = field(z, BA + T.r); if (!F) continue;
                T.o = T.r - off(z); T.link = 0;
                if (F.max < T.o) continue;
                const loops = ktzIso(F, T.o).map(p => ({ pts: T.rev ? p.slice().reverse() : p, closed: true }));
                runPaths(F, loops, z, T, zFrom);
                if (z <= b + 1e-6) for (let e = 0; e < EC; e++) runPaths(F, loops, z, T, z);   // EC: Leerschnitte an der Endkontur
              }
              zFrom = b;
            }
          };
          const floor = () => {
            for (const b of targets) {
              const F = field(b, BA + T.r); if (!F) continue;
              T.o = T.r + (Hf === 7 ? 0 : AK); T.link = step * 1.6;
              if (F.max < T.o) continue;
              runPaths(F, ktzLevelPaths(F, T.o, step, T.tl.D / 2, AN, T.rev), b, T, b);
            }
            if (zStep !== null) { const F = field(zStep, BA + T.r); if (F) { T.o = T.r - BA; runPaths(F, ktzLevelPaths(F, T.o, step, T.tl.D / 2, AN, T.rev).filter(p => p.closed || p.dot), zStep, T, zStep); } }
          };
          if (Hf === 4) { edge(); floor(); } else if (Hf === 5) { floor(); edge(); } else if (Hf === 6) edge(); else floor();
        }
        up();
      }
      if (pIn && !pinUsed) msg('warn', ln, `G39: Der Eintauchpunkt X${fmt(pIn.x)} Y${fmt(pIn.y)} liegt nicht im Bearbeitungsbereich des Fräsers – der Zyklus wählt ihn selbst.`, 'ktzpin');
      const pe = fromM(st.pos);
      if (pe.z < zRet - 1e-9) go('G0', { ...pe, z: zRet });
    }

    function block(ln) {
      const raw = lines[ln];
      const trimmed = raw.trim();
      if (!trimmed || trimmed.startsWith('%')) return;
      const { code, unclosed } = stripComment(raw);
      if (unclosed) msg('warn', ln, 'Kommentarklammer „(“ wird nicht geschlossen.');
      if (!code.trim()) return;
      const tk = tokenize(code);
      if (tk.error) fail(ln, tk.error);
      executed.add(ln); lastLine = ln;
      const W = {}; const gs = [], ms = [], Ns = [];
      let gIdx = -1;
      tk.words.forEach((w, i) => {
        if (w.a === 'G') { gs.push(w.v); if (gIdx < 0) gIdx = i; }
        else if (w.a === 'M') ms.push(w.v);
        else if (w.a === 'N') Ns.push({ v: w.v, i });
        else if (W[w.a] !== undefined && !(w.a === 'H')) fail(ln, `Adresse ${w.a} ist im Satz doppelt programmiert.`);
        else W[w.a] = w.v;
      });
      for (const w of tk.words) if (w.bare && !(gs.includes(66) && (w.a === 'X' || w.a === 'Y'))) fail(ln, `Bei Adresse ${w.a} fehlt der Zahlenwert.`);
      const is23 = gs.includes(23);
      if (Ns.length) {
        if (!is23 && Ns.length > 1) fail(ln, 'Adresse N ist im Satz doppelt programmiert.');
        if (!is23 || Ns[0].i < gIdx) st.N = Ns[0].v;
      }

      // ---- G70 / G71: Maßeinheit Zoll / Millimeter (intern wird immer in mm gerechnet)
      if (gs.includes(70) && gs.includes(71)) fail(ln, 'G70 und G71 widersprechen sich.');
      if (gs.includes(70)) { st.inch = true; msg('info', ln, 'G70: Maße in Zoll. Der Simulator rechnet intern in mm (1 Zoll = 25,4 mm); die Positionsanzeige bleibt in mm.', 'g70'); }
      if (gs.includes(71)) st.inch = false;
      if (st.inch) for (const k of INCH) if (W[k] !== undefined) W[k] *= 25.4;

      // ---- Konturbeschreibung G38 … G80: Sätze werden als Kontur gesammelt, nicht verfahren
      if (st.cap) return capBlock(ln, gs, W, ms);

      // ---- G-Funktionen
      let motion = null, zp = null, special = [];
      for (const g of gs) {
        if (!Number.isInteger(g)) fail(ln, `G${fmt(g)} ist keine gültige G-Funktion.`);
        switch (g) {
          case 0: case 1: case 2: case 3: case 10: case 11: case 12: case 13:
            if (motion !== null) fail(ln, `Mehrere Wegbedingungen im Satz (G${motion} und G${g}).`);
            motion = g; break;
          case 17: case 18: case 19:
            if (st.comp !== 40 && g !== st.plane) fail(ln, 'Ebenenwechsel bei aktiver Radiuskorrektur – vorher G40.');
            st.plane = g; break;
          case 90: st.abs = true; break;
          case 91: st.abs = false; break;
          case 53: case 54: case 55: case 56: case 57: zp = g; break;
          case 94: case 95: st.feedMode = g; break;
          case 96: case 97: st.spMode = g; break;
          case 40: case 41: case 42: special.push(g); break;
          case 45: case 46: case 47: special.push(g); break;
          case 4: case 9: case 14: case 22: case 23: case 50: case 58: case 59: case 66: case 92: case 80:
          case 72: case 73: case 74: case 75: case 81: case 82: case 83: case 84: case 85: case 86:
          case 76: case 77: case 78: case 79:
            special.push(g); break;
          case 15: case 16: special.push(g); break;
          case 34: case 35: case 36: case 37: case 38: case 39: special.push(g); break;
          case 70: case 71: break;
          case 87: case 88: special.push(g); break;
          case 89: fail(ln, 'G89 (Außengewindefräszyklus) wird in dieser Version noch nicht unterstützt.'); break;
          case 51: special.push(g); break;
          case 61: case 62: case 63: fail(ln, `G${g} wird in dieser Version nicht unterstützt.`); break;
          default: fail(ln, `G${g} wird in dieser Version nicht unterstützt.`);
        }
      }
      const has = g => special.includes(g);
      const cycDef = [72, 73, 74, 75, 81, 82, 83, 84, 85, 86, 87, 88].find(has);
      const cycCall = [76, 77, 78, 79].find(has);
      const apdep = [45, 46, 47].find(has);
      // häufige Verwechslungen bei An- und Abfahrbewegungen: wird wie DL bzw. RR gerechnet, aber angemerkt
      if (apdep === 45 && W.DL === undefined && W.D !== undefined) {
        W.DL = W.D; delete W.D;
        msg('warn', ln, `G45: Die Länge der An- bzw. Abfahrgeraden heißt nach PAL DL, nicht D. Die Simulation rechnet mit DL${fmt(W.DL)}.`, 'g45d' + ln);
      }
      if ((apdep === 46 || apdep === 47) && W.RR === undefined && W.R !== undefined) {
        W.RR = W.R; delete W.R;
        msg('warn', ln, `G${apdep}: Der Radius der An- bzw. Abfahrbewegung heißt nach PAL RR, nicht R. Die Simulation rechnet mit RR${fmt(W.RR)}.`, 'g46r' + ln);
      }

      // ---- G51: einstellbaren Nullpunkt setzen (gemessene Werte übernehmen)
      if (has(51)) {
        forceFlush(ln, 'G51');
        if (motion !== null) fail(ln, 'G51 darf nicht mit einer Wegbedingung im selben Satz stehen.');
        const tg = zp !== null && zp !== 53 ? 'G' + zp : st.zp;
        if (tg === 'G53') fail(ln, 'G51: Welcher Nullpunkt gesetzt wird, steht mit G54 … G57 im selben Satz, z. B. G51 G54 X100 Y50 Z30.');
        const mo = cfg.mo || { x: 0, y: 0, z: 0 }, nz = { ...zeroT[tg] };
        let any = false;
        for (const ax of ['x', 'y', 'z']) { const U = ax.toUpperCase(), v = W[U + 'A'] !== undefined ? W[U + 'A'] : W[U]; if (v !== undefined) { nz[ax] = v + mo[ax]; any = true; } delete W[U]; delete W[U + 'A']; delete W[U + 'I']; }
        if (!any) fail(ln, 'G51: Lage des Nullpunkts fehlt – X, Y und/oder Z (Abstand vom Maschinennullpunkt M) angeben.');
        zeroT[tg] = nz;
        msg('info', ln, `G51: ${tg} gilt in diesem Programm bei X${fmt(nz.x - mo.x)} Y${fmt(nz.y - mo.y)} Z${fmt(nz.z - mo.z)} (Abstand von M). Die Nullpunkttabelle bleibt unverändert.`, 'g51' + ln);
      }
      // ---- Konturtaschenzyklus: Eröffnung, Technologie, Konturbeschreibung
      const ktzG = [34, 35, 36, 37, 38, 39].filter(has);
      if (ktzG.length > 1) fail(ln, `G${ktzG[0]} und G${ktzG[1]} gehören in getrennte Sätze.`);
      if (ktzG.length && motion !== null) fail(ln, `G${ktzG[0]} und eine Wegbedingung dürfen nicht im selben Satz stehen.`);
      if (has(34)) {
        forceFlush(ln, 'G34');
        if (W.ZI === undefined && W.ZA === undefined) fail(ln, 'G34: Tiefe der Tasche fehlt – ZI (ab Materialoberfläche) oder ZA (absolut) angeben.');
        if (W.ZI !== undefined && W.ZA !== undefined) fail(ln, 'G34: ZI und ZA widersprechen sich.');
        let pre = null;
        if (W.T !== undefined) {
          if (!(W.D > 0)) fail(ln, 'G34: Beim Vorbohren gehört zum Werkzeug T die Zustelltiefe D.');
          pre = { T: W.T, D: W.D, DM: W.DM, DR: W.DR, U: W.U, VB: W.VB, line: ln };
        }
        st.ktz = { ZI: W.ZI, ZA: W.ZA, AK: W.AK || 0, AL: W.AL || 0, line: ln, tech: {}, cont: [], pre };
        ['ZI', 'ZA', 'T', 'D', 'DM', 'DR', 'O', 'U', 'VB'].forEach(k => delete W[k]);
      }
      const techG = [35, 36, 37].find(has);
      if (techG !== undefined) {
        if (!st.ktz) fail(ln, `G${techG}: Zuerst den Konturtaschenzyklus mit G34 eröffnen.`);
        if (!(W.T >= 1)) fail(ln, `G${techG}: Werkzeug T fehlt – Pflichtangabe.`);
        if (techG !== 37 && !(W.D > 0)) fail(ln, `G${techG}: Zustelltiefe D fehlt – Pflichtangabe.`);
        const mm = ms.filter(m => [3, 4, 13, 14].includes(m));
        { const old = ['V', 'DB', 'O', 'RH', 'DH', 'Q', 'TR', 'TL'].filter(k => W[k] !== undefined);
          if (W.H !== undefined && !(techG === 37 && W.H === 4)) old.push('H' + fmt(W.H));
          if (old.length) msg('info', ln, `G${techG}: ${old.join(', ')} ${old.length > 1 ? 'stammen' : 'stammt'} aus dem älteren PAL-Stand (2012) und ${old.length > 1 ? 'stehen' : 'steht'} nicht in der aktuellen PAL-Programmieranleitung. Der Simulator führt ${old.length > 1 ? 'sie' : 'es'} noch aus.`, 'ktzold' + ln); }
        st.ktz.tech[techG] = { T: W.T, D: W.D, V: W.V, F: W.F, S: W.S, E: W.E, M: mm[0], H: W.H, DB: W.DB, Q: W.Q, O: W.O, RH: W.RH, DH: W.DH, TR: W.TR, TL: W.TL, TC: W.TC, QM: W.QM, CB: W.CB, CM: W.CM, BA: W.BA, WA: W.WA, EC: W.EC, RM: W.RM, line: ln };
        for (const k of ['T', 'TC', 'TR', 'TL', 'D', 'V', 'F', 'S', 'E', 'H', 'DB', 'RH', 'DH', 'O', 'Q', 'RM', 'EC', 'QM', 'CB', 'CM', 'BA', 'WA']) delete W[k];
        for (let k = ms.length - 1; k >= 0; k--) if ([3, 4, 13, 14].includes(ms[k])) ms.splice(k, 1);
      }
      if (has(38)) {
        forceFlush(ln, 'G38');
        if (!st.ktz) fail(ln, 'G38: Zuerst den Konturtaschenzyklus mit G34 eröffnen.');
        if (![1, 2, 3].includes(W.H)) fail(ln, 'G38: H1 (Tasche), H2 (Insel) oder H3 (Tasche in einer Insel) angeben.');
        if (W.ZI !== undefined && W.ZA !== undefined) fail(ln, 'G38: ZI und ZA widersprechen sich.');
        const cz = { ZI: W.ZI, ZA: W.ZA };
        { const old = ['LP', 'BP', 'R', 'ZI', 'ZA'].filter(k => W[k] !== undefined);
          if (old.length) msg('info', ln, `G38: ${old.join(', ')} (Rechteck/Kreis bzw. eigene Tiefe) ${old.length > 1 ? 'stammen' : 'stammt'} aus dem älteren PAL-Stand. Nach aktueller PAL-Anleitung wird die Kontur mit G0/G1/G2/G3 beschrieben. Der Simulator führt es noch aus.`, 'g38old' + ln); }
        const cur = fromM(st.pos), cx = W.IA !== undefined ? W.IA : (W.I !== undefined ? cur.x + W.I : undefined), cy = W.JA !== undefined ? W.JA : (W.J !== undefined ? cur.y + W.J : undefined);
        if (W.LP !== undefined || W.BP !== undefined) {
          if (!(W.LP > 0 && W.BP > 0)) fail(ln, 'G38 Rechteck: Länge LP und Breite BP angeben.');
          if (cx === undefined || cy === undefined) fail(ln, 'G38 Rechteck: Mittelpunkt IA JA angeben.');
          st.ktz.cont.push({ H: W.H, pts: rectPts(cx, cy, W.LP, W.BP, W.RN || 0, W.AR || 0), line: ln, ...cz });
        } else if (W.R !== undefined) {
          if (!(W.R > 0)) fail(ln, 'G38 Kreis: Radius R muss positiv sein.');
          if (cx === undefined || cy === undefined) fail(ln, 'G38 Kreis: Mittelpunkt IA JA angeben.');
          const n = Math.max(36, Math.ceil(W.R * 4)), pts = [];
          for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI; pts.push({ x: cx + W.R * Math.cos(a), y: cy + W.R * Math.sin(a) }); }
          st.ktz.cont.push({ H: W.H, pts, line: ln, ...cz });
        } else {
          st.cap = { H: W.H, els: [], start: null, cur: null, mot: st.motion, line: ln, ...cz };
        }
        ['H', 'LP', 'BP', 'RN', 'AR', 'R', 'IA', 'JA', 'I', 'J', 'ZI', 'ZA'].forEach(k => delete W[k]);
      }
      if (has(39)) {
        if (!st.ktz) fail(ln, 'G39: Zuerst den Konturtaschenzyklus mit G34 eröffnen und mit G38 beschreiben.');
        forceFlush(ln, 'G39');
        { const old = ['H', 'W', 'AN', 'X', 'Y', 'XA', 'YA', 'XI', 'YI'].filter(k => W[k] !== undefined);
          if (old.length) msg('info', ln, `G39: ${old.join(', ')} ${old.length > 1 ? 'stammen' : 'stammt'} aus dem älteren PAL-Stand – aktuell hat G39 nur ZA/ZI und V. Der Simulator führt es noch aus.`, 'g39old' + ln); }
        ktzRun(ln, W);
        ['X', 'Y', 'Z', 'XA', 'YA', 'ZA', 'XI', 'YI', 'ZI', 'V', 'W', 'H', 'AN'].forEach(k => delete W[k]);
      }

      // ---- G15 / G16: Schwenken der Bearbeitungsebene
      //  G15 AM BM CM: Drehwinkel um die Achsen des Maschinenkoordinatensystems (absolut, in der programmierten Reihenfolge),
      //  G15 ohne Winkel setzt das Schwenken zurück. G16 AR BR CR: inkrementelle Drehung um die Achsen der aktuellen Ebene.
      //  Drehpunkt ist der aktuelle Werkstücknullpunkt (z. B. nach G59). Positive Drehrichtung nach der Rechte-Hand-Regel.
      if (has(15) || has(16)) {
        if (has(15) && has(16)) fail(ln, 'G15 und G16 dürfen nicht im selben Satz stehen.');
        if (motion !== null) fail(ln, `G${has(15) ? 15 : 16} darf nicht mit einer Wegbedingung im selben Satz stehen.`);
        forceFlush(ln, 'Das Schwenken der Ebene');
        if (st.cycle) msg('info', ln, 'Hinweis: Die Zyklusdefinition bleibt erhalten und wirkt in der geschwenkten Ebene.', 'swcyc');
        const g = has(15) ? 15 : 16, keys = g === 15 ? { AM: 'x', BM: 'y', CM: 'z' } : { AR: 'x', BR: 'y', CR: 'z' };
        const other = g === 15 ? ['AR', 'BR', 'CR'] : ['AM', 'BM', 'CM'];
        for (const k of other) if (W[k] !== undefined) fail(ln, `${k} gehört zu G${g === 15 ? 16 : 15} – bei G${g} ${g === 15 ? 'AM, BM, CM (Maschinenachsen)' : 'AR, BR, CR (Achsen der aktuellen Ebene)'} programmieren.`);
        const seq = tk.words.filter(w => keys[w.a] !== undefined).map(w => [keys[w.a], w.v]);
        if (st.plane !== 17) msg('warn', ln, `G${g}: Nach PAL wird in der geschwenkten Ebene mit G17 (XY-Ebene) programmiert.`, 'swpl' + ln);
        const before = st.R;
        if (g === 15) {
          let Rm = null;
          for (const [ax, a] of seq) Rm = m3m(rotAx(ax, a), Rm || [1, 0, 0, 0, 1, 0, 0, 0, 1]);   // maschinenfest: von links
          st.R = isId(Rm) ? null : Rm;
          if (!seq.length && before) msg('info', ln, 'G15 ohne Winkel: Das Schwenken wird zurückgesetzt.', 'g15r' + ln);
        } else {
          if (!seq.length) fail(ln, 'G16: Mindestens einen Drehwinkel AR, BR oder CR angeben.');
          let Rm = st.R || [1, 0, 0, 0, 1, 0, 0, 0, 1];
          for (const [ax, a] of seq) Rm = m3m(Rm, rotAx(ax, a));                                  // mitgedreht: von rechts
          st.R = isId(Rm) ? null : Rm;
        }
        if (st.R || before) {
          const real = swR(st.pos), f0 = frame(), O = { x: f0.ox, y: f0.oy, z: f0.oz }, oReal = swR(O);
          st.sw = st.R ? { R: st.R, O, o: oReal } : null;
          if (!st.R) { /* zurück: V = real; Nullpunkt bleibt numerisch wie programmiert */ }
          st.pos = swV(real);
          const cur = fromM(st.pos);
          if (st.R) {
            const n = m3v(st.R, [0, 0, 1]), tilt = Math.acos(Math.max(-1, Math.min(1, n[2]))) / RAD;
            msg('info', ln, `G${g}: Bearbeitungsebene geschwenkt – Werkzeugachse ${fmt(Math.round(tilt * 100) / 100)}° gegen die Senkrechte. Position in der neuen Ebene: X${fmt(Math.round(cur.x * 1000) / 1000)} Y${fmt(Math.round(cur.y * 1000) / 1000)} Z${fmt(Math.round(cur.z * 1000) / 1000)}.`, 'swi' + ln);
          }
          addMove('WZW', [{ ...st.pos }, { ...st.pos }], 0, ln, { dwell: 1, label: st.R ? 'Schwenken der Ebene' : 'Zurückschwenken' });
          if (st.R) msg('info', ln, 'Geschwenkte Ebene: Die 3D-Ansicht zeigt auch überhängende Wände (z. B. schräge Bohrungen). Die 2D-Ansichten zeigen nur, was von oben bzw. von der Seite sichtbar ist.', 'swcut');
        }
        for (const k of ['AM', 'BM', 'CM', 'AR', 'BR', 'CR']) delete W[k];
      }

      // Nullpunkte / Koordinatentransformation (nicht während der Radiuskorrektur)
      const frameChange = zp !== null || has(50) || has(58) || has(59) || has(66);
      if (frameChange) forceFlush(ln, 'Eine Nullpunktverschiebung');
      if (st.sw && (zp !== null || has(50))) msg('warn', ln, 'Nullpunkt bei geschwenkter Ebene geändert – nach PAL erst mit G15 zurückschwenken, dann G50 bzw. G54.', 'swzp' + ln);
      if (zp !== null) { st.zp = zp === 53 ? 'G53' : 'G' + zp; st.sh = { x: 0, y: 0, z: 0 }; st.phi = 0; }
      if (has(50)) { st.sh = { x: 0, y: 0, z: 0 }; st.phi = 0; }
      const rotV = (v, deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return { x: c * v.x - s * v.y, y: s * v.x + c * v.y }; };
      if (has(59)) {
        if (motion !== null) fail(ln, 'G59 darf nicht mit einer Wegbedingung im selben Satz stehen.');
        if (st.zp === 'G53') msg('warn', ln, 'G59 ohne einstellbaren Nullpunkt (G54–G57) bezieht sich auf den Maschinennullpunkt.');
        const inc = { x: W.XI || 0, y: W.YI || 0 };
        if (W.X !== undefined || W.Y !== undefined) { inc.x += W.X || 0; inc.y += W.Y || 0; msg('info', ln, 'Hinweis PAL 2020: Nullpunktverschiebung mit XI/YI/ZI (inkrementell) oder XA/YA/ZA (absolut) programmieren.', 'g59old'); }
        const v = rotV({ x: inc.x * st.mx, y: inc.y * st.my }, st.phi);
        const v3 = [v.x, v.y, (W.ZI || 0) + (W.Z || 0)];
        st.sh.x += v3[0]; st.sh.y += v3[1]; st.sh.z += v3[2];
        if (W.XA !== undefined) st.sh.x = W.XA;
        if (W.YA !== undefined) st.sh.y = W.YA;
        if (W.ZA !== undefined) st.sh.z = W.ZA;
        if (W.WA !== undefined) st.phi = W.WA;
        if (W.WI !== undefined) st.phi += W.WI;
        if (W.AR !== undefined) { st.phi += W.AR; msg('info', ln, 'Hinweis PAL 2020: Drehung mit WI (inkrementell) oder WA (absolut) programmieren.', 'g59ar'); }
        ['X', 'Y', 'Z', 'XA', 'YA', 'ZA', 'XI', 'YI', 'ZI'].forEach(k => delete W[k]);
      }
      if (has(58)) {
        if (motion !== null) fail(ln, 'G58 darf nicht mit einer Wegbedingung im selben Satz stehen.');
        const rp = W.RP || 0, ap = (W.AP || 0);
        const v = rotV({ x: rp * Math.cos(ap * RAD) * st.mx, y: rp * Math.sin(ap * RAD) * st.my }, st.phi);
        st.sh.x += v.x; st.sh.y += v.y;
        if (W.ZI !== undefined) st.sh.z += W.ZI;
        if (W.ZA !== undefined) st.sh.z = W.ZA;
        if (W.WA !== undefined) st.phi = W.WA;
        if (W.WI !== undefined) st.phi += W.WI;
        ['RP', 'AP', 'ZA', 'ZI'].forEach(k => delete W[k]);
      }
      if (has(66)) {
        const words = tk.words.filter(w => w.a === 'X' || w.a === 'Y');
        st.mx = words.some(w => w.a === 'X') ? -1 : 1; st.my = words.some(w => w.a === 'Y') ? -1 : 1;
        delete W.X; delete W.Y;
      }
      if (has(92)) { if (W.S > 0) { st.maxRpm = W.S; } delete W.S; }

      // ---- Radiuskorrektur
      if (has(40)) st.comp = 40;
      if (has(41) || has(42)) {
        const nc = has(41) ? 41 : 42;
        if (st.comp !== 40 && st.comp !== nc) fail(ln, 'Wechsel zwischen G41 und G42 ist nur über G40 möglich.');
        if (st.plane !== 17) fail(ln, 'Die Fräserradiuskorrektur wird nur in der Ebene G17 unterstützt.');
        { const tl = toolObj(); if (tl && (HOLE.includes(tl.type) || baseType(tl) === 'center') && st.comp === 40) msg('warn', ln, `T${tl.nr} ist ein ${TOOLNAME[tl.type]} – Konturen fräst man mit einem Fräser, nicht mit einem Bohrwerkzeug.`, 'cmpt' + ln); }
        st.comp = nc;
      }
      const compSide = st.comp === 40 ? 40 : (mirrored() ? 83 - st.comp : st.comp);

      // ---- Technologie
      if (cycDef === undefined || cycDef !== 84) {
        if (W.F !== undefined) { if (W.F < 0) fail(ln, 'Negativer Vorschub F ist nicht zulässig.'); st.F = W.F; }
      }
      if (W.T !== undefined) {
        if (!Number.isInteger(W.T) || W.T < 0) fail(ln, `T${fmt(W.T)} ist keine gültige Werkzeugnummer.`);
        st.preT = W.T; st.preTR = W.TR; st.preTL = W.TL;
        if (!ms.includes(6)) msg('warn', ln, `T${W.T} ohne M6: Das Werkzeug ist nur vorgewählt. Nach PAL 2020 wird es erst mit M6 eingewechselt (T${W.T} M6).`, 'tnom6' + ln);
      }
      if (W.TC !== undefined) msg('info', ln, `TC${fmt(W.TC)}: Im Simulator hat jedes Werkzeug genau einen Korrekturspeicher – es gelten die Werte aus der Werkzeugtabelle.`, 'tc');
      // TR/TL im Satz mit T (ohne M6) gehören zum vorgewählten Werkzeug; mit TC (ohne M6) gilt: neu setzen, sonst Voreinstellung 0
      if (!ms.includes(6)) {
        if (W.TC !== undefined) { st.TR = W.TR !== undefined ? W.TR : 0; st.TL = W.TL !== undefined ? W.TL : 0; }
        else if (W.T === undefined) { if (W.TR !== undefined) st.TR = W.TR; if (W.TL !== undefined) st.TL = W.TL; }
      }
      if (W.S !== undefined) { if (W.S < 0) fail(ln, 'Negative Drehzahl S ist nicht zulässig.'); st.S = W.S; }

      // ---- M-Funktionen vor der Bewegung
      for (const m of ms) if (!Number.isInteger(m) || ![0, 1, 2, 3, 4, 5, 6, 8, 9, 13, 14, 15, 17, 30, 60].includes(m)) fail(ln, `M${fmt(m)} wird in dieser Version nicht unterstützt.`);
      if (ms.includes(6)) {
        forceFlush(ln, 'Ein Werkzeugwechsel');
        if (st.preT === null) fail(ln, 'M6 ohne Werkzeugvorwahl – programmiere z. B. T1 M6.');
        let idx = -1;
        if (st.preT !== 0) {
          idx = cfg.tools.findIndex(tl => tl.nr === st.preT);
          if (idx < 0) fail(ln, `Werkzeug T${st.preT} steht nicht in der Werkzeugtabelle.`);
        }
        if (st.spindle !== 'M5') msg('info', ln, 'Beim Werkzeugwechsel M6 wird die Spindel angehalten. Danach Drehrichtung neu programmieren (M3/M4).', 'm6sp');
        st.spindle = 'M5';
        const up = { x: st.pos.x, y: st.pos.y, z: Math.max(st.pos.z, cfg.tcp.z) };
        addMove('WZW', [{ ...st.pos }, up], cfg.rapid, ln, { label: 'Anfahrt Wechselposition' });
        st.pos = up;
        addMove('WZW', [{ ...up }, { ...up }], 0, ln, { dwell: 2, tool: idx, label: 'Werkzeugwechsel' });
        st.tool = idx; st.TR = W.TR !== undefined ? W.TR : st.preTR !== undefined ? st.preTR : 0; st.TL = W.TL !== undefined ? W.TL : st.preTL !== undefined ? st.preTL : 0;
        st.preTR = st.preTL = undefined;
      }
      if (ms.includes(60)) msg('info', ln, 'M60: konstanter Vorschub – das ist auch die Grundeinstellung des Simulators.', 'm60');
      for (const m of ms) {
        if (m === 3) st.spindle = 'M3';
        if (m === 4 && cycDef !== 84) st.spindle = 'M4';
        if (m === 13) { st.spindle = 'M3'; st.coolant = true; }
        if (m === 14) { st.spindle = 'M4'; st.coolant = true; }
        if (m === 8) st.coolant = true;
      }
      if (st.spMode === 96 && rpm() >= st.maxRpm - 1e-6 && st.S > 0) msg('warn', ln, `G96: Die Drehzahl wird auf die Höchstdrehzahl ${st.maxRpm} 1/min begrenzt.`, 'maxrpm');

      // ---- Sonderfunktionen
      if (has(4)) {
        if (!(W.U > 0)) fail(ln, 'G4: Verweilzeit U (in Sekunden) fehlt.');
        if (buf.length) buf[buf.length - 1].dwell = (buf[buf.length - 1].dwell || 0) + W.U;
        else addMove('G1', [{ ...st.pos }, { ...st.pos }], 0, ln, { dwell: W.U, label: 'Verweilzeit' });
      }
      if (has(14)) {
        forceFlush(ln, 'G14');
        if (st.sw) fail(ln, 'G14 bei geschwenkter Ebene: Vorher mit G15 (ohne Winkel) zurückschwenken.');
        const tc = cfg.tcp, pos = st.pos, H = W.H;
        let seq;
        if (H === 0) seq = [{ ...tc }];
        else if (H === 2) seq = [{ x: tc.x, y: tc.y, z: pos.z }, { ...tc }];
        else seq = [{ ...pos, z: tc.z }, { ...tc }];
        let p0 = { ...pos };
        for (const q of seq) { addMove('G0', [p0, q], cfg.rapid, ln, { label: 'Werkzeugwechselpunkt' }); p0 = q; }
        st.pos = { ...tc };
      }
      if (cycDef !== undefined) {
        forceFlush(ln, 'Eine Zyklusdefinition');
        st.cycle = { g: cycDef, W: { ...W, M: ms.find(m => m === 3 || m === 4) }, line: ln };
        if (cycDef === 84 && W.F !== undefined && !(W.F > 0)) fail(ln, 'G84: Gewindesteigung F muss positiv sein.');
        if (cycDef === 84 && !ms.some(m => m === 3 || m === 4)) msg('err', ln, 'G84: Drehrichtung M3 (Rechtsgewinde) bzw. M4 (Linksgewinde) fehlt im Zyklussatz – Pflichtangabe nach PAL.', 'g84m' + ln);
      }
      if (has(80)) st.cycle = null;

      // ---- Bewegung
      if (motion !== null) { st.motion = motion; st.implicitG1 = false; }
      const axisKeys = ['X', 'Y', 'Z', 'XA', 'YA', 'ZA', 'XI', 'YI', 'ZI'];
      const hasAxis = axisKeys.some(a => W[a] !== undefined);
      const hasArcW = ['I', 'J', 'K', 'IA', 'JA', 'KA', 'R', 'AO'].some(a => W[a] !== undefined);
      const hasPolar = ['RP', 'AP', 'AI'].some(a => W[a] !== undefined);
      const hasDAS = (W.D !== undefined || W.AS !== undefined) && cycDef === undefined && cycCall === undefined;
      const off = () => fromM(st.pos);

      if (cycCall !== undefined) {
        if (motion !== null) fail(ln, 'Zyklusaufruf und Wegbedingung dürfen nicht im selben Satz stehen.');
        const cur = off();
        const resolve = (U, curV) => (W[U + 'A'] !== undefined ? W[U + 'A'] : W[U + 'I'] !== undefined ? curV + W[U + 'I'] : W[U] !== undefined ? (st.abs ? W[U] : curV + W[U]) : undefined);
        let zS0 = resolve('Z', cur.z);
        if (zS0 === undefined) {
          zS0 = cur.z;
          if (cycCall === 77) msg('err', ln, 'G77: Z (Materialoberfläche) fehlt – Pflichtangabe nach PAL. Die Simulation nimmt die aktuelle Z-Position.', 'g77z' + ln);
          else msg('info', ln, `G${cycCall}: Ohne Z gilt die aktuelle Z-Position (Z${fmt(cur.z)}) als Materialoberfläche.`, 'cz' + ln);
        }
        const zS = zS0;
        const calls = [];
        const ar = W.AR || 0;
        if (cycCall === 79) {
          const x = resolve('X', cur.x), y = resolve('Y', cur.y);
          calls.push({ x: x !== undefined ? x : cur.x, y: y !== undefined ? y : cur.y, z: zS, ar });
        } else if (cycCall === 78) {
          const pc = { x: W.IA !== undefined ? W.IA : cur.x + (W.I || 0), y: W.JA !== undefined ? W.JA : cur.y + (W.J || 0) };
          if (W.RP === undefined || W.AP === undefined) fail(ln, 'G78: Polarradius RP und Polarwinkel AP angeben.');
          if ((W.IA === undefined && W.I === undefined) || (W.JA === undefined && W.J === undefined)) msg('err', ln, 'G78: Pol I/IA und J/JA fehlt – Pflichtangabe nach PAL. Die Simulation nimmt die aktuelle Position als Pol.', 'g78p' + ln);
          calls.push({ x: pc.x + W.RP * Math.cos(W.AP * RAD), y: pc.y + W.RP * Math.sin(W.AP * RAD), z: zS, ar });
        } else if (cycCall === 77) {
          const pc = { x: W.IA !== undefined ? W.IA : cur.x + (W.I || 0), y: W.JA !== undefined ? W.JA : cur.y + (W.J || 0) };
          if (!(W.R > 0)) fail(ln, 'G77: Lochkreisradius R fehlt.');
          {
            const miss = [];
            if (W.IA === undefined && W.I === undefined) miss.push('I/IA');
            if (W.JA === undefined && W.J === undefined) miss.push('J/JA');
            if (W.AN === undefined) miss.push('AN');
            if (W.AI === undefined && W.AP === undefined) miss.push('AI oder AP');
            if (W.O === undefined) miss.push('O');
            if (miss.length) msg('err', ln, `G77: ${miss.join(', ')} fehlt – Pflichtangabe nach PAL. Die Simulation nimmt Standardwerte (aktuelle Position, 0°, gleichmäßige Teilung).`, 'g77m' + ln);
          }
          const AN = W.AN || 0;
          let angs = [];
          const O = W.O;
          if (O > 0 && W.AI !== undefined) for (let k = 0; k < O; k++) angs.push(AN + k * W.AI);
          else if (O > 0 && W.AP !== undefined) for (let k = 0; k < O; k++) angs.push(O === 1 ? AN : AN + k * (W.AP - AN) / (O - 1));
          else if (O > 0) for (let k = 0; k < O; k++) angs.push(AN + k * 360 / O);
          else if (W.AI && W.AP !== undefined) { for (let a = AN; (W.AI > 0 ? a <= W.AP + 1e-9 : a >= W.AP - 1e-9); a += W.AI) angs.push(a); }
          else fail(ln, 'G77: Anzahl O oder Inkrementwinkel AI mit Endwinkel AP angeben.');
          const rings = W.OI > 0 ? W.OI : 1;
          if (W.FP !== undefined && W.H !== 3) msg('warn', ln, 'FP (Positioniervorschub) wirkt nur mit H3.', 'g77fp' + ln);
          if (W.FP !== undefined && !(W.FP > 0)) fail(ln, 'FP muss ein positiver Vorschub sein.');
          for (let j = 0; j < rings; j++) {
            const R = W.R + j * (W.RI || 0);
            for (const a of angs) calls.push({ x: pc.x + R * Math.cos(a * RAD), y: pc.y + R * Math.sin(a * RAD), z: zS, ar: ar + (W.Q === 1 ? a : 0), betweenRet: W.H === 2, h3: W.H === 3 ? { cx: pc.x, cy: pc.y, R, a, ring: j, fp: W.FP } : null });
          }
        } else if (cycCall === 76) {
          const x0 = resolve('X', cur.x), y0 = resolve('Y', cur.y);
          const P0 = { x: x0 !== undefined ? x0 : cur.x, y: y0 !== undefined ? y0 : cur.y };
          if (!(W.O > 0)) fail(ln, 'G76: Anzahl O der Zyklusaufrufe fehlt.');
          if (W.AS === undefined) msg('err', ln, 'G76: Winkel AS der Geraden fehlt – Pflichtangabe nach PAL. Die Simulation nimmt 0°.', 'g76as' + ln);
          if (W.D === undefined) msg('err', ln, 'G76: Abstand D fehlt – Pflichtangabe nach PAL.', 'g76d' + ln);
          const AS = (W.AS || 0) * RAD, Dd = W.D || 0, Q = W.Q || 0;
          const AI2 = AS + (W.AI !== undefined ? W.AI : 90) * RAD, DI = W.DI || 0, OI = Q ? (W.OI > 0 ? W.OI : 1) : 1;
          if ((W.O > 1 && !Dd) || (Q && OI > 1 && !DI)) fail(ln, 'G76: Abstand D bzw. DI fehlt.');
          for (let j = 0; j < OI; j++) for (let k = 0; k < W.O; k++) {
            if (Q === 1 && !(j === 0 || j === OI - 1 || k === 0 || k === W.O - 1)) continue;
            const kk = Q === 2 && j % 2 ? W.O - 1 - k : k;
            calls.push({ x: P0.x + kk * Dd * Math.cos(AS) + j * DI * Math.cos(AI2), y: P0.y + kk * Dd * Math.sin(AS) + j * DI * Math.sin(AI2), z: zS, ar, betweenRet: W.H === 2 });
          }
        }
        cycleRun(ln, calls);
      } else if (cycDef !== undefined) {
        /* Zyklusdefinition: keine Bewegung */
      } else if (hasAxis || hasPolar || hasDAS || apdep !== undefined || (hasArcW && [2, 3].includes(st.motion))) {
        if (st.motion === null) fail(ln, 'Keine Wegbedingung aktiv – programmiere G0, G1, G2 oder G3.');
        if (st.implicitG1) { msg('info', ln, 'Keine Wegbedingung programmiert: Nach PAL gilt beim Programmstart G1 (Einschaltzustand). Eilgang nur mit G0.', 'implG1'); st.implicitG1 = false; }
        if (st.zp === 'G53') msg('warn', ln, 'Keine Nullpunktverschiebung aktiv (G54–G57 fehlt). Die Koordinaten beziehen sich auf den Maschinennullpunkt M.', 'nozp');
        const cur = off();
        const tgt = { ...cur };
        for (const ax of ['x', 'y', 'z']) {
          const U = ax.toUpperCase();
          const n = [U, U + 'A', U + 'I'].filter(k => W[k] !== undefined);
          if (n.length > 1) fail(ln, `${n.join(' und ')} widersprechen sich – nur eine Angabe pro Achse.`);
          if (W[U + 'A'] !== undefined) tgt[ax] = W[U + 'A'];
          else if (W[U + 'I'] !== undefined) tgt[ax] = cur[ax] + W[U + 'I'];
          else if (W[U] !== undefined) tgt[ax] = st.abs ? W[U] : cur[ax] + W[U];
        }
        const PL = PLANES[st.plane], [A, B] = PL.ax;
        const endGiven = [A, B].some(ax => ['', 'A', 'I'].some(s => W[ax.toUpperCase() + s] !== undefined));
        let mot = st.motion;
        // Polarkoordinaten
        if (mot >= 10) {
          if (W.IA !== undefined || W.JA !== undefined || W.I !== undefined || W.J !== undefined) {
            st.pole = { x: W.IA !== undefined ? W.IA : cur.x + (W.I || 0), y: W.JA !== undefined ? W.JA : cur.y + (W.J || 0) };
          }
          if (st.plane !== 17) fail(ln, 'Polarkoordinaten werden nur in der Ebene G17 unterstützt.');
          if (endGiven) fail(ln, `Bei G${mot} wird der Endpunkt mit RP/AP (bzw. AI) angegeben, nicht mit X/Y.`);
          const pole = st.pole || { x: cur.x, y: cur.y };
          const r0 = Math.hypot(cur.x - pole.x, cur.y - pole.y), a0 = Math.atan2(cur.y - pole.y, cur.x - pole.x) / RAD;
          if (W.AP !== undefined && W.AI !== undefined) fail(ln, 'AP und AI widersprechen sich.');
          if (W.AI !== undefined && r0 < 1e-9) fail(ln, 'AI ist nur erlaubt, wenn der Pol nicht auf der aktuellen Werkzeugposition liegt.');
          const ang = W.AP !== undefined ? W.AP : a0 + (W.AI || 0);
          if (mot <= 11) {
            const rp = W.RP !== undefined ? W.RP : r0;
            tgt.x = pole.x + rp * Math.cos(ang * RAD); tgt.y = pole.y + rp * Math.sin(ang * RAD);
          } else {
            if (r0 < 1e-6) fail(ln, `G${mot}: Der Pol (Kreismittelpunkt) liegt auf der Werkzeugposition – Pol mit I/J bzw. IA/JA festlegen.`);
            if (W.RP !== undefined && Math.abs(W.RP - r0) > 0.01) msg('warn', ln, `RP${fmt(W.RP)} weicht vom Abstand zum Pol (${fmt(r0)} mm) ab – verwendet wird der Abstand.`);
            tgt.x = pole.x + r0 * Math.cos(ang * RAD); tgt.y = pole.y + r0 * Math.sin(ang * RAD);
            W.IA = pole.x; W.JA = pole.y; delete W.I; delete W.J; delete W.R;
            if (Math.hypot(tgt.x - cur.x, tgt.y - cur.y) < 1e-6 && W.AI === undefined && W.AP !== undefined) W.__full = true;
          }
          mot = mot - 10;
        } else if (hasDAS && (mot === 0 || mot === 1)) {
          // Länge D und Anstiegswinkel AS
          const ca = W.AS !== undefined ? Math.cos(W.AS * RAD) : null, sa = W.AS !== undefined ? Math.sin(W.AS * RAD) : null;
          const gx = ['X', 'XA', 'XI'].some(k => W[k] !== undefined), gy = ['Y', 'YA', 'YI'].some(k => W[k] !== undefined);
          if (W.D !== undefined && W.AS !== undefined && !gx && !gy) { tgt[A] = cur[A] + W.D * ca; tgt[B] = cur[B] + W.D * sa; }
          else if (W.AS !== undefined && gx && !gy) { if (Math.abs(ca) < 1e-9) fail(ln, 'AS 90° mit X-Angabe ist nicht eindeutig.'); tgt[B] = cur[B] + (tgt[A] - cur[A]) * sa / ca; }
          else if (W.AS !== undefined && gy && !gx) { if (Math.abs(sa) < 1e-9) fail(ln, 'AS 0° mit Y-Angabe ist nicht eindeutig.'); tgt[A] = cur[A] + (tgt[B] - cur[B]) * ca / sa; }
          else if (W.D !== undefined && W.AS === undefined) fail(ln, 'Länge D ist nur zusammen mit dem Anstiegswinkel AS eindeutig.');
          else if (W.AS !== undefined && gx && gy) fail(ln, 'AS zusätzlich zu X und Y ist überbestimmt.');
        }
        // Element bauen
        const sn = snap();
        sn.TR = st.TR; sn.comp = st.comp;
        const vf = mot === 0 ? cfg.rapid : feedRate();
        if (mot !== 0) {
          if (st.feedMode === 95 && rpm() <= 0) fail(ln, 'G95 (Vorschub in mm/U) benötigt eine Drehzahl S.');
          if (vf <= 0 && !(apdep && st.comp === 40)) fail(ln, `G${st.motion} ohne Vorschub – programmiere F (z. B. F300).`);
          if (st.tool < 0) msg('warn', ln, 'Kein Werkzeug eingewechselt (T… M6) – es wird nicht zerspant.', 'notool');
        }
        const rn = W.RN;
        if (rn !== undefined && st.plane !== 17) msg('warn', ln, 'RN wird nur in der Ebene G17 ausgeführt.');
        const ap = apdep !== undefined ? { g: apdep, DL: W.DL, RR: W.RR, WV: W.WV !== undefined ? frame().oz + W.WV : undefined, O: W.O || 1 } : null;
        if (ap && st.comp === 40 && buf.every(e => e.comp === 40)) fail(ln, `G${apdep} (tangentiales An-/Abfahren) braucht eine Radiuskorrektur: Anfahren mit G41/G42, Abfahren mit G40.`);
        const s0 = toM(cur);
        let el;
        if (mot === 2 || mot === 3) {
          let gg;
          try { gg = arcGeom(cur, tgt, st.plane, mot, W, endGiven); } catch (e) { fail(ln, String(e)); }
          if (W.__full) gg.full = true;
          const pc = {}; pc[A] = gg.ca; pc[B] = gg.cb; pc[PL.ax[2]] = 0;
          const endW = { ...tgt }; endW[A] = gg.ea; endW[B] = gg.eb;
          const machDir = mirrored() ? 5 - mot : mot;
          if (st.plane === 17) {
            const cM = toM({ x: pc.x, y: pc.y, z: 0 });
            el = { type: 'arc', kind: 'G' + machDir, s: s0, e: toM(endW), c: { x: cM.x, y: cM.y }, R: gg.r, dir: machDir, full: gg.full };
          } else {
            forceFlush(ln, 'Ein Kreisbogen in G18/G19');
            const pts = arcPtsPlane(cur, endW, st.plane, mot, gg).map(toM);
            addMove('G' + machDir, pts, vf, ln, {}, sn);
            st.pos = pts[pts.length - 1];
            el = null;
          }
          tgt.x = endW.x; tgt.y = endW.y; tgt.z = endW.z;
        } else {
          if (hasArcW && mot === 0 && !hasPolar) msg('warn', ln, 'I/J/K/R werden bei G0 ignoriert.');
          if (hasArcW && mot === 1 && !hasPolar) msg('warn', ln, 'I/J/K/R werden bei G1 ignoriert.');
          el = { type: 'line', kind: 'G' + mot, s: s0, e: toM(tgt) };
          if (st.plane !== 17) {
            forceFlush(ln, 'Eine Bewegung in G18/G19');
            addMove('G' + mot, [el.s, el.e], vf, ln, {}, sn);
            st.pos = el.e; el = null;
          }
        }
        if (el) {
          Object.assign(el, { feed: vf, line: ln, snap: sn, comp: compSide, plane: st.plane, rn: rn || 0, stops: [], dwell: 0, E: W.E, zGiven: ['Z', 'ZA', 'ZI'].some(k => W[k] !== undefined) });
          if (ap) { if (st.comp === 40) el.depart = ap; else el.approach = ap; }
          st.pos = el.e;
          pushEl(el);
        }
      } else if (hasArcW) {
        msg('warn', ln, 'I/J/K/R ohne G2/G3 werden ignoriert.');
      }

      // ---- M-Funktionen nach der Bewegung
      for (const m of ms) {
        if (m === 5) st.spindle = 'M5';
        if (m === 9) st.coolant = false;
        if (m === 15) { st.spindle = 'M5'; st.coolant = false; }
        if (m === 0) { if (buf.length) buf[buf.length - 1].stops.push(ln); else stops.push({ t, line: ln }); }
        if (m === 1) msg('info', ln, 'M1 (wahlweiser Halt) wird im Simulator übergangen.', 'm1');
      }

      // ---- Programmsteuerung
      if (has(22)) {
        if (!(W.L >= 0)) fail(ln, 'G22: Unterprogrammnummer L fehlt.');
        if (subs[W.L] === undefined) fail(ln, `Unterprogramm L${W.L} nicht gefunden. Lege es unterhalb des Hauptprogramms mit einer Kopfzeile %L${W.L} an und beende es mit M17.`);
        const H = W.H > 0 ? W.H : 1;
        for (let k = 0; k < H; k++) { const r = exec(subs[W.L], sectionEnd(subs[W.L]), 'sub', ln); if (r === 'end') return 'end'; }
      }
      if (has(23)) {
        const rng = Ns.filter(n => n.i > gIdx).map(n => n.v);
        if (rng.length !== 2) fail(ln, 'G23: Start- und Endsatznummer angeben, z. B. G23 N20 N50.');
        const s0 = sectionStart(ln), s1 = sectionEnd(s0);
        let la = -1, lb = -1;
        for (let k = s0; k < s1; k++) { const n = nOf(k); if (n === rng[0] && la < 0) la = k; if (n === rng[1] && lb < 0) lb = k; }
        if (la < 0 || lb < 0) fail(ln, `G23: Satznummer N${la < 0 ? rng[0] : rng[1]} nicht gefunden.`);
        if (lb < la) fail(ln, 'G23: Die Endsatznummer liegt vor der Startsatznummer.');
        if (ln >= la && ln <= lb) fail(ln, 'G23 darf sich nicht selbst wiederholen.');
        const H = W.H > 0 ? W.H : 1;
        for (let k = 0; k < H; k++) { const r = exec(la, lb + 1, 'rep', ln); if (r === 'end') return 'end'; }
      }
      if (ms.includes(17)) return 'ret';
      if (ms.includes(30) || ms.includes(2)) return 'end';
      return undefined;
    }

    let depth = 0;
    function exec(from, to, kind, callLn) {
      if (++depth > 12) fail(callLn, 'Zu tiefe Verschachtelung von Unterprogrammen/Wiederholungen.');
      try {
        for (let ln = from; ln < to; ln++) {
          const r = block(ln);
          if (r === 'end') { ended = true; return 'end'; }
          if (r === 'ret') {
            if (kind === 'sub') return 'ret';
            if (kind === 'main') { msg('warn', ln, 'M17 (Unterprogrammende) im Hauptprogramm.'); }
          }
        }
        if (kind === 'sub') msg('warn', callLn, 'Unterprogramm endet ohne M17.', 'nom17' + callLn);
        return undefined;
      } finally { depth--; }
    }

    let aborted = false;
    try {
      exec(0, headers.length ? headers[0] : lines.length, 'main', 0);
      if (!ended && executed.size > 0) msg('warn', null, 'Programmende M30 fehlt.');
      if (st.comp !== 40) msg('warn', null, 'Radiuskorrektur am Programmende nicht mit G40 abgewählt.');
      st.comp = 40;
      flush();
    } catch (e) {
      if (e !== ABORT) { msg('err', null, 'Interner Fehler: ' + (e && e.message ? e.message : e)); }
      aborted = true;
      try { buf = buf.filter(x => x.comp === 40); st.comp = 40; flush(); } catch (e2) { /* Rest verwerfen */ }
      msg('info', null, 'Die Simulation läuft bis zum fehlerhaften Satz.');
    }
    return { moves, msgs, stops: stops.sort((a, b) => a.t - b.t), total: t, aborted, blocks: executed.size, lastLine, threads, contours };
  }

  function toWks(f, p) {
    if (!f) return { ...p };
    const c = Math.cos(f.phi * RAD), s = Math.sin(f.phi * RAD);
    const [dx, dy, dz] = m3tv(f.R, [p.x - f.ox, p.y - f.oy, p.z - f.oz]);
    return { x: (c * dx + s * dy) * f.mx, y: (-s * dx + c * dy) * f.my, z: dz };
  }
  /* 3×3-Drehmatrizen (zeilenweise); ohne Schwenken bleibt R = null */
  function m3v(R, v) { return R ? [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]] : v; }
  function m3tv(R, v) { return R ? [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]] : v; }
  function m3m(A, B) { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]); return o; }
  function rotAx(ax, deg) {
    const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
    if (ax === 'x') return [1, 0, 0, 0, c, -s, 0, s, c];
    if (ax === 'y') return [c, 0, s, 0, 1, 0, -s, 0, c];
    return [c, -s, 0, s, c, 0, 0, 0, 1];
  }
  const isId = R => !R || R.every((v, i) => Math.abs(v - (i % 4 === 0 ? 1 : 0)) < 1e-12);

  /* ---------- Werkzeugprofil (r, z ab Spitze) ---------- */
  // Stufenwerkzeuge (Zentrierbohrer, Stufenbohrer): Bohrerspitze 118°, Stufe mit Senkwinkel angle
  const stepGeo = tl => {
    const R = tl.D / 2, rp = Math.max(0.3, Math.min((tl.dn > 0 ? tl.dn : tl.D * 0.4) / 2, R - 0.3));
    const k1 = 1 / Math.tan(59 * Math.PI / 180), k2 = 1 / Math.tan(Math.max(20, Math.min(179, tl.angle || 90)) / 2 * Math.PI / 180);
    const zp = Math.max(tl.ln > 0 ? tl.ln : rp * 3, rp * k1 + 0.2);
    return { R, rp, k1, k2, zp, zs: zp + (R - rp) * k2 };
  };
  // Planfräser: Einstellwinkel κ (45° = Schneide läuft unter 45° nach außen; 90° oder keine Angabe = Eckfräser/zylindrisch)
  const faceK = tl => (tl.type === 'face' && tl.angle > 0 && tl.angle < 89.9 ? Math.max(10, tl.angle) * Math.PI / 180 : 0);
  const taperA = tl => Math.max(0.5, Math.min(30, tl.angle > 0 && tl.angle <= 30 ? tl.angle : 3)) * Math.PI / 180;
  /* größter Schneidenradius – bei Viertelkreis- und konischem Fräser größer als D/2 (D ist dort der Ø an der Spitze) */
  function cutR(tl) {
    const R = tl.D / 2;
    if (tl.type === 'qround') return R + Math.max(0.2, tl.rc || 0);
    if (tl.type === 'taper') return R + Math.max(tl.lc, 0.1) * Math.tan(taperA(tl));
    if (faceK(tl)) return R + Math.max(tl.lc, 0.1) / Math.tan(faceK(tl));
    return R;
  }
  function cutProfile(tl) {
    const R = tl.D / 2;
    const k = 1 / Math.tan(Math.max(10, Math.min(179, tl.angle || 118)) / 2 * Math.PI / 180);
    switch (tl.type) {
      case 'cbore': { const rp = Math.min((tl.dn > 0 ? tl.dn : tl.D * 0.5) / 2, R - 0.3), zp = Math.max(tl.ln || 0, 0.5); return d => (d <= rp ? 0 : zp); }
      case 'cdrill': case 'sdrill': { const g = stepGeo(tl); return d => (d <= g.rp ? d * g.k1 : g.zp + (d - g.rp) * g.k2); }
      case 'qround': { const rc = Math.max(0.2, tl.rc || 0); return d => (d <= R ? 0 : Math.sqrt(Math.max(0, rc * rc - (R + rc - d) ** 2))); }
      case 'taper': { const t = Math.tan(taperA(tl)); return d => (d <= R ? 0 : (d - R) / t); }
      case 'face': if (faceK(tl)) { const t = Math.tan(faceK(tl)); return d => (d <= R ? 0 : (d - R) * t); } break;
    }
    switch (baseType(tl)) {
      case 'ball': return d => R - Math.sqrt(Math.max(0, R * R - d * d));
      case 'torus': {
        const rc = Math.min(Math.max(tl.rc || 0, 0), R), ri = R - rc;
        return d => (d <= ri ? 0 : rc - Math.sqrt(Math.max(0, rc * rc - (d - ri) ** 2)));
      }
      case 'drill': case 'center': return d => d * k;
      case 'chamfer': {
        const r0 = Math.min(Math.max(tl.tipD || 0, 0) / 2, R);
        return d => (d <= r0 ? 0 : (d - r0) * k);
      }
      case 'tap': { const c = Math.min(R * 0.25, 1.5); return d => Math.max(0, d - (R - c)); }
      case 'reamer': { const c = Math.min(R * 0.12, 0.6); return d => Math.max(0, d - (R - c)); }
      default: return () => 0;
    }
  }

  function threadPitch(tl) {
    if (tl.P > 0) return tl.P;
    const m = /P\s*([0-9]+(?:[.,][0-9]+)?)/i.exec(tl.name || ''); return m ? parseFloat(m[1].replace(',', '.')) : 1.5;
  }
  const neckR = tl => Math.max(0.5, Math.min((tl.dn > 0 ? tl.dn : tl.D * 0.45) / 2, tl.D / 2 - 0.5));
  /* Werkzeuge mit Hals über der Schneide: Angaben für die seitliche Nut im Höhenfeld (siehe Stock.stamp) */
  function undercut(tl) {
    const ty = baseType(tl); if (ty !== 'tslot' && ty !== 'dovetail') return null;
    const R = tl.D / 2, lc = Math.max(tl.lc, 0.1), rn = neckR(tl);
    if (ty === 'tslot') return { rn, hc: () => lc };
    const a = Math.max(30, Math.min(89, tl.angle || 60)) * Math.PI / 180;
    return { rn, hc: d => Math.max(0.05, Math.min(lc, (R - d) * Math.tan(a) + 0.05)) };
  }
  function toolOutline(tl) {
    const R = tl.D / 2;
    const lc = Math.max(tl.lc, 0.1);
    const L = Math.max(tl.L, lc + 1);
    const k = 1 / Math.tan(Math.max(10, Math.min(179, tl.angle || 118)) / 2 * Math.PI / 180);
    const P = [];
    const add = (r, z, part = 'cut') => P.push({ r, z, part });
    add(0, 0);
    const ty = baseType(tl);
    switch (['cbore', 'cdrill', 'sdrill', 'qround', 'taper', 'bore', 'face'].includes(tl.type) ? tl.type : ty) {
      case 'cbore': {
        const rp = Math.min((tl.dn > 0 ? tl.dn : tl.D * 0.5) / 2, R - 0.3), zp = Math.max(tl.ln || 0, 0.5);
        add(rp, 0); add(rp, zp); add(R, zp); add(R, Math.max(lc, zp + 1)); break;
      }
      case 'cdrill': case 'sdrill': {
        const g = stepGeo(tl);
        add(g.rp, g.rp * g.k1); add(g.rp, g.zp); add(R, g.zs); add(R, Math.max(lc, g.zs)); break;
      }
      case 'qround': {
        const rc = Math.max(0.2, tl.rc || 0);
        add(R, 0);
        for (let a = 1; a <= 10; a++) { const th = a / 10 * Math.PI / 2; add(R + rc - rc * Math.cos(th), rc * Math.sin(th)); }
        add(R + rc, Math.max(lc, rc + 0.5)); break;
      }
      case 'taper':
        add(R, 0); add(cutR(tl), lc); break;
      case 'face': {
        // Wendeplatten an der Unterkante (Ø D an der Schneidenecke), bei κ < 90° schräg nach außen; darüber der Fräskörper
        add(R, 0); const Rt = cutR(tl); add(Rt, lc);
        if (faceK(tl)) {
          const Rb = Math.max(Rt * 0.92, R), hb = Math.max(lc + 4, Math.min(R * 1.3, Math.max(tl.L || 0, lc + 8) - 6));
          add(Rb, lc, 'shank'); add(Rb, hb, 'shank');
        }
        break;
      }
      case 'bore': {
        // Ausdrehkopf: kurzer Kopf mit Schneide (Eckenradius r), darüber die schlanke Bohrstange
        const rc = Math.min(Math.max(tl.rc || 0, 0), R * 0.5), hH = Math.min(lc, Math.max(4, R * 0.5));
        add(R - rc, 0);
        for (let a = 1; a <= 6; a++) { const th = -Math.PI / 2 + a / 6 * Math.PI / 2; add(R - rc + rc * Math.cos(th), rc + rc * Math.sin(th)); }
        add(R, hH); break;
      }
      case 'ball':
        for (let a = 1; a <= 10; a++) { const th = -Math.PI / 2 + a / 10 * Math.PI / 2; add(R * Math.cos(th), R + R * Math.sin(th)); }
        add(R, Math.max(lc, R)); break;
      case 'torus': {
        const rc = Math.min(Math.max(tl.rc || 0, 0), R);
        add(R - rc, 0);
        for (let a = 1; a <= 8; a++) { const th = -Math.PI / 2 + a / 8 * Math.PI / 2; add(R - rc + rc * Math.cos(th), rc + rc * Math.sin(th)); }
        add(R, Math.max(lc, rc)); break;
      }
      case 'drill': case 'center':
        add(R, R * k); add(R, Math.max(lc, R * k)); break;
      case 'chamfer': {
        const r0 = Math.min(Math.max(tl.tipD || 0, 0) / 2, R);
        if (r0 > 0) add(r0, 0);
        add(R, (R - r0) * k); add(R, Math.max(lc, (R - r0) * k)); break;
      }
      case 'tap': {
        const c = Math.min(R * 0.25, 1.5);
        add(R - c, 0); add(R, c); add(R, lc); break;
      }
      case 'reamer': {
        const c = Math.min(R * 0.12, 0.6);
        add(R - c, 0); add(R, c); add(R, lc); break;
      }
      case 'thread': {
        // Gewindekamm: Zähne mit 60°-Flanken, Steigung P, kleine Abflachung an Spitze und Grund
        const Pt = threadPitch(tl), dep = Math.min(0.5413 * Pt, R * 0.4), n = Math.max(1, Math.floor(lc / Pt + 1e-9));
        const fl = Pt / 16, sl = dep / Math.tan(60 * Math.PI / 180);   // halbe Spitzenbreite, axiale Länge einer Flanke
        add(R - dep, 0);
        for (let i = 0; i < n; i++) {
          const zp = (i + 0.5) * Pt;
          add(R - dep, zp - fl - sl); add(R, zp - fl); add(R, zp + fl); add(R - dep, zp + fl + sl);
        }
        add(R - dep, n * Pt); break;
      }
      case 'tslot':
        add(R, 0); add(R, lc); break;
      case 'dovetail': {
        const a = Math.max(30, Math.min(89, tl.angle || 60)) * Math.PI / 180, rn = neckR(tl);
        add(R, 0); add(Math.max(rn + 0.5, R - lc / Math.tan(a)), lc); break;
      }
      default:
        add(R, 0); add(R, lc);
    }
    if (ty === 'tslot' || ty === 'dovetail') {   // dünner Hals über der Schneide
      const rn = neckR(tl), zc0 = P[P.length - 1].z, ln = Math.max(tl.ln || 0, 1);
      add(rn, zc0, 'shank'); add(rn, zc0 + ln, 'shank');
    }
    const zc = P[P.length - 1].z;
    const Rs = tl.type === 'bore' ? Math.max(R * 0.4, 2) : tl.type === 'qround' || tl.type === 'taper' ? Math.max(cutR(tl), 3) : tl.type === 'cbore' ? Math.max(R * 0.7, 3) :
      tl.type === 'engrave' ? Math.max(Math.min(R, 3), R * 0.8) : tl.type === 'disc' ? Math.max(neckR(tl) + 2, Math.min(R * 0.35, 10)) :
      ty === 'face' ? Math.min(R * 0.45, 12) : ty === 'chamfer' ? Math.max(Math.min(R * 0.8, R), 2) : ty === 'tap' ? R * 0.8 :
      ty === 'reamer' ? R * 0.9 : (ty === 'tslot' || ty === 'dovetail') ? Math.max(neckR(tl) + 1.5, Math.min(R * 0.6, 10)) : ty === 'thread' ? Math.min(R, Math.max(R * 0.8, 3)) : R;
    const Lt = Math.max(L, zc + 1);
    add(Rs, zc, 'shank'); add(Rs, Lt, 'shank');
    // Werkzeughalter (Spannzangenfutter): Spannmutter, Körper, Bund mit Greiferrille
    const Rh = Math.max(Rs + 5, 15);
    add(Rs + 3, Lt, 'holder'); add(Rh, Lt + 9, 'holder'); add(Rh, Lt + 18, 'holder');
    add(Rh + 4, Lt + 18, 'holder'); add(Rh + 4, Lt + 22, 'holder'); add(Rh + 1.5, Lt + 23, 'holder'); add(Rh + 1.5, Lt + 26, 'holder');
    add(Rh + 4, Lt + 27, 'holder'); add(Rh + 4, Lt + 32, 'holder'); add(0, Lt + 32, 'holder');
    return P;
  }

  /* ---------- Rohteil als Höhenfeld ---------- */
  /* Rohteilform: Quader (Standard), Rund (Durchmesser D) oder Vieleck (gerade Eckenzahl n, Schlüsselweite SW,
     zwei Flächen liegen parallel zu X – vorn und hinten, wie im Schraubstock gespannt).
     Liefert Maße des umschließenden Rechtecks (L, B) und den Abstand zur Mantelfläche in der XY-Ebene
     (sd > 0 innen) in Koordinaten ab der linken vorderen Ecke dieses Rechtecks; Quader: null. */
  function stockShape(st) {
    const form = st && st.form;
    if (form === 'rund') {
      const D = Math.max(0.5, +st.D || 50), r = D / 2;
      return { form, L: D, B: D, r, sd: (x, y) => r - Math.hypot(x - r, y - r),
        outline: (n = 96) => Array.from({ length: n }, (_, k) => [r + r * Math.cos(2 * Math.PI * k / n), r + r * Math.sin(2 * Math.PI * k / n)]) };
    }
    if (form === 'eck') {
      const n = Math.max(4, Math.round((+st.n || 6) / 2) * 2), a = Math.max(0.5, +st.SW || 40) / 2, R = a / Math.cos(Math.PI / n);
      const nrm = Array.from({ length: n }, (_, k) => { const t = Math.PI / 2 + 2 * Math.PI * k / n; return [Math.cos(t), Math.sin(t)]; });
      const ver = Array.from({ length: n }, (_, k) => { const t = Math.PI / 2 + Math.PI / n + 2 * Math.PI * k / n; return [R * Math.cos(t), R * Math.sin(t)]; });
      const hx = Math.max(...ver.map(v => Math.abs(v[0]))), L = 2 * hx, B = 2 * a;
      return { form, n, SW: 2 * a, L, B, R, sd: (x, y) => { const px = x - hx, py = y - a; let m = -Infinity; for (const q of nrm) m = Math.max(m, px * q[0] + py * q[1]); return a - m; },
        outline: () => ver.map(v => [v[0] + hx, v[1] + a]) };
    }
    return null;
  }
  class Stock {
    constructor(L, B, H, x0, y0, N, shape = null) {
      this.L = L; this.B = B; this.H = H; this.x0 = x0; this.y0 = y0; this.shape = shape;
      const c = Math.max(L, B) / N;
      this.nx = Math.max(2, Math.round(L / c)); this.ny = Math.max(2, Math.round(B / c));
      this.cx = L / this.nx; this.cy = B / this.ny;
      this.h = new Float32Array(this.nx * this.ny * 2);
      // Kantenverschiebung je Zelle: Eckpunkt wird auf die exakte Schnittkante gelegt (glatte, senkrechte Wände)
      this.o = new Float32Array(this.nx * this.ny * 2);
      this.m = new Float32Array(this.nx * this.ny);   // >0: Abstand innen zur Kante, <0: Abstand außen, 0: frei
      this.reset();
    }
    reset() {
      const h = this.h;
      for (let k = 0; k < h.length; k += 2) { h[k] = this.H; h[k + 1] = 0; }
      if (this.shape) {   // Rund oder Vieleck: Zellen außerhalb der Mantelfläche sind leer
        for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) if (this.shape.sd((i + 0.5) * this.cx, (j + 0.5) * this.cy) < 0) h[(j * this.nx + i) * 2] = 0;
      }
      this.o.fill(0); this.m.fill(0); if (this.gap) this.gap.fill(0);
      this.removed = 0;
      this.dirty = { i0: 0, j0: 0, i1: this.nx - 1, j1: this.ny - 1 };
    }
    markDirty(i0, j0, i1, j1) {
      const d = this.dirty;
      if (!d) this.dirty = { i0, j0, i1, j1 };
      else { d.i0 = Math.min(d.i0, i0); d.j0 = Math.min(d.j0, j0); d.i1 = Math.max(d.i1, i1); d.j1 = Math.max(d.j1, j1); }
    }
    /* uc (optional): Werkzeug mit dünnem Hals (T-Nut-, Scheiben-, Schwalbenschwanzfräser): { rn: Hals-Radius, hc: d => Höhe der
       Schneide über der Spitze beim Abstand d }. Außerhalb des Halses schneidet nur die Scheibe – liegt darüber noch Material,
       entsteht eine seitliche Nut (Hohlraum [g0, g1] je Zelle), die Oberfläche bleibt stehen. */
    stamp(x, y, z, R, prof, lc, toolId, uc = null) {
      if (z >= this.H) return 0;
      if (uc && !this.gap) this.gap = new Float32Array(this.nx * this.ny * 2);
      const G = this.gap;
      const cs = Math.min(this.cx, this.cy), band = cs * 1.6, lim = cs * 1.5;
      const Re = Math.max(R, 0.5 * cs * 1.05), Ro = Re + band;
      const i0 = Math.max(0, Math.floor((x - Ro - this.x0) / this.cx));
      const i1 = Math.min(this.nx - 1, Math.floor((x + Ro - this.x0) / this.cx));
      const j0 = Math.max(0, Math.floor((y - Ro - this.y0) / this.cy));
      const j1 = Math.min(this.ny - 1, Math.floor((y + Ro - this.y0) / this.cy));
      if (i0 > i1 || j0 > j1) return 0;
      const h = this.h, o = this.o, M = this.m, nx = this.nx, R2 = Re * Re, Ro2 = Ro * Ro, cell = this.cx * this.cy;
      const inv = invProfile(prof, R), p0 = prof(0);
      // Radius, bis zu dem das Werkzeug unter die Höhe hc reicht (Schnittkante auf dieser Höhe)
      let lastH = NaN, lastR = 0;
      const rEdge = hc => {
        if (hc === lastH) return lastR;
        const dz = hc - z; lastH = hc;
        return (lastR = dz <= p0 ? -1 : Math.max(inv(dz), Re === R ? 0 : Re));
      };
      const rTop = rEdge(this.H);
      let flags = 0, removed = 0, touched = false;
      for (let j = j0; j <= j1; j++) {
        const dy = this.y0 + (j + 0.5) * this.cy - y, dy2 = dy * dy;
        if (dy2 > Ro2) continue;
        const base = j * nx;
        for (let i = i0; i <= i1; i++) {
          const dx = this.x0 + (i + 0.5) * this.cx - x, d2 = dx * dx + dy2;
          if (d2 > Ro2) continue;
          const q = base + i, k = q * 2, d = Math.sqrt(d2);
          const old = h[k];
          let hz = d2 <= R2 ? z + prof(Math.min(d, R)) : Infinity;
          if (hz < 0) hz = 0;
          if (uc && d > uc.rn && d2 <= R2) {
            const zh = z + uc.hc(d);
            if (zh < old - 1e-5 && hz < zh) {
              // Scheibe liegt ganz unter der Oberfläche: Hohlraum merken, von oben unsichtbar
              const g0 = G[k], g1 = G[k + 1], hasGap = g1 > g0;
              let mat = zh - hz;
              if (hasGap) mat -= Math.max(0, Math.min(zh, g1) - Math.max(hz, g0));
              if (mat > 1e-4) {
                flags |= 1; removed += mat; touched = true;
                if (!hasGap) { G[k] = hz; G[k + 1] = zh; }
                else if (zh >= g0 - 1e-4 && hz <= g1 + 1e-4) { G[k] = Math.min(g0, hz); G[k + 1] = Math.max(g1, zh); }
                else if (zh - hz > g1 - g0) { G[k] = hz; G[k + 1] = zh; }
              }
              continue;
            }
          }
          // reicht der Schnitt in einen vorhandenen Hohlraum, ist die Spalte bis zu dessen Unterkante offen
          if (G && G[k + 1] > G[k] && hz <= G[k + 1] + 1e-4 && old - hz > 1e-5) { hz = Math.min(hz, G[k]); G[k] = 0; G[k + 1] = 0; }
          if (old - hz > 1e-5) {
            removed += old - hz;
            h[k] = hz; h[k + 1] = toolId;
            flags |= 1;
            if (old > z + lc + 0.02) flags |= 2;
            const inside = Math.max(0, rEdge(old) - d);
            M[q] = inside || 1e-6; touched = true;
            if (inside < lim && d > 1e-9) { o[k] = dx / d * inside; o[k + 1] = dy / d * inside; } else { o[k] = 0; o[k + 1] = 0; }
          } else if (Math.abs(old - hz) <= 1e-4) {
            const inside = Math.max(0, rTop - d);
            if (M[q] >= 0 && inside > M[q] && M[q] < lim) {
              // gleiche Tiefe, Zelle liegt weiter innen: Kante neu bestimmen (seitlicher Rand einer Bahn)
              M[q] = inside; touched = true;
              if (inside < lim && d > 1e-9) { o[k] = dx / d * inside; o[k + 1] = dy / d * inside; } else { o[k] = 0; o[k + 1] = 0; }
            }
          } else {
            // Zelle nicht geschnitten: liegt sie knapp außerhalb der Schnittkante, Oberkante auf die Kante ziehen
            const rb = rEdge(old);
            if (rb >= 0 && d > rb) {
              const out = d - rb;
              if (out < lim && (M[q] === 0 || (M[q] < 0 && out < -M[q]) || M[q] > lim)) {
                M[q] = -out; o[k] = -dx / d * out; o[k + 1] = -dy / d * out; touched = true;
              }
            }
          }
        }
      }
      if (flags) this.removed += removed * cell;
      if (flags || touched) this.markDirty(i0, j0, i1, j1);
      return flags;
    }
  }

  /* Geschwenktes Werkzeug (G15/G16): Achse n (Einheitsvektor, n.z > 0). Für jede Zelle wird die tiefste Stelle des
     Werkzeugkörpers über dieser Zelle bestimmt (Höhenfeld = Ansicht von oben). Hinterschneidungen kann ein Höhenfeld
     nicht darstellen – dort wird von oben aus abgetragen (Näherung). L: Auskraglänge, lc: Schneidenlänge. */
  Stock.prototype.stampTilted = function (x, y, z, n, R, prof, lc, L, toolId) {
    const nx_ = n[0], ny_ = n[1], nz = n[2];
    if (nz < 0.05) return 0;
    const top = { x: x + nx_ * L, y: y + ny_ * L, z: z + nz * L };
    if (Math.min(z, top.z) - R >= this.H) return 0;
    const cs = Math.min(this.cx, this.cy), Re = Math.max(R, 0.5 * cs * 1.05);
    const i0 = Math.max(0, Math.floor((Math.min(x, top.x) - Re - this.x0) / this.cx)), i1 = Math.min(this.nx - 1, Math.floor((Math.max(x, top.x) + Re - this.x0) / this.cx));
    const j0 = Math.max(0, Math.floor((Math.min(y, top.y) - Re - this.y0) / this.cy)), j1 = Math.min(this.ny - 1, Math.floor((Math.max(y, top.y) + Re - this.y0) / this.cy));
    if (i0 > i1 || j0 > j1) return 0;
    if (!this.gap) this.gap = new Float32Array(this.nx * this.ny * 2);
    const h = this.h, o = this.o, M = this.m, G = this.gap, NX = this.nx, cell = this.cx * this.cy, R2 = Re * Re;
    const flat = prof(R * 0.999) < 1e-6, pR = prof(R) + 1e-6;
    const a = 1 - nz * nz, EPS = 1e-4;
    let flags = 0, removed = 0, dirty = false;
    let tLow = 0, tHigh = 0;
    // Senkrechte durch die Zelle ∩ Werkzeugkörper = Intervall [tLow, tHigh] (Höhe relativ zur Spitze); false: kein Schnitt
    const span = (dx, dy) => {
      const dn = dx * nx_ + dy * ny_;
      const b = -2 * dn * nz, c = dx * dx + dy * dy - dn * dn - R2;
      let t1, t2;
      if (a < 1e-12) { if (c > 0) return false; t1 = -Infinity; t2 = Infinity; }
      else { const D = b * b - 4 * a * c; if (D < 0) return false; const sq = Math.sqrt(D); t1 = (-b - sq) / (2 * a); t2 = (-b + sq) / (2 * a); }
      const hAt = t => dn + t * nz;
      const lo = Math.max(t1, -dn / nz), hi = Math.min(t2, (L - dn) / nz);
      if (lo > hi + 1e-9) return false;
      tHigh = hi;
      if (flat) { tLow = lo; return true; }
      const rho = t => { const hh = hAt(t), w2 = dx * dx + dy * dy + t * t - hh * hh; return Math.sqrt(Math.max(0, w2)); };
      const g = t => hAt(t) - prof(Math.min(R, rho(t)));
      if (g(lo) >= 0) { tLow = lo; return true; }
      let r = Math.min(hi, Math.max(lo, (pR - dn) / nz));
      if (g(r) < 0) {
        let tin = NaN;
        for (let k = 1; k <= 16; k++) { const t = lo + (r - lo) * k / 16; if (g(t) >= 0) { tin = t; break; } }
        if (isNaN(tin)) return false;
        r = tin;
      }
      let l = lo;
      for (let k = 0; k < 40 && r - l > 1e-7; k++) { const m = (l + r) / 2; if (g(m) >= 0) r = m; else l = m; }
      tLow = r; return true;
    };
    for (let j = j0; j <= j1; j++) {
      const dy = this.y0 + (j + 0.5) * this.cy - y, base = j * NX;
      for (let i = i0; i <= i1; i++) {
        const dx = this.x0 + (i + 0.5) * this.cx - x, q = base + i, k = q * 2;
        if (!span(dx, dy)) continue;
        const old = h[k];
        const zl = Math.max(0, z + tLow), zh = z + tHigh;
        if (zl >= old - EPS) continue;
        // Material der Spalte: [0, old] ohne den verdeckten Hohlraum [g0, g1]
        const g0 = G[k], g1 = G[k + 1], hasGap = g1 > g0;
        const top = Math.min(zh, old);
        let mat = top - zl;
        if (hasGap) mat -= Math.max(0, Math.min(top, g1) - Math.max(zl, g0));
        if (mat > EPS) {
          flags |= 1; removed += mat;
          // Schneidenlänge: Material oberhalb der Schneide (entlang der Achse gemessen)
          if (dx * nx_ + dy * ny_ + (top - z) * nz > lc + 0.02) flags |= 2;
        }
        if (zh >= old - EPS) {
          // Werkzeug reicht bis an die Oberfläche: von oben offen bis zur Unterkante des Werkzeugs
          let nt = zl;
          if (hasGap && zl <= g1 + EPS) { nt = Math.min(zl, g0); G[k] = 0; G[k + 1] = 0; }
          if (old - nt > 1e-5) { h[k] = nt; h[k + 1] = toolId; M[q] = 1e-6; o[k] = 0; o[k + 1] = 0; dirty = true; }
        } else if (mat > EPS || hasGap) {
          // verdeckt unter Material (Hinterschneidung): als Hohlraum merken, von oben unsichtbar
          if (!hasGap) { G[k] = zl; G[k + 1] = zh; }
          else if (zh >= g0 - EPS && zl <= g1 + EPS) { G[k] = Math.min(g0, zl); G[k + 1] = Math.max(g1, zh); }
          else if (zh - zl > g1 - g0) { G[k] = zl; G[k + 1] = zh; }
          dirty = true;
        }
      }
    }
    if (flags) this.removed += removed * cell;
    if (dirty) this.markDirty(i0, j0, i1, j1);
    return flags;
  };

  /* ---------- 3D-Materialmodell (für Programme mit geschwenkter Ebene G15/G16) ----------
     Abstandsfeld D auf einem Würfelraster (Kantenlänge c): D > 0 im Material, D < 0 außerhalb, nur in einem
     schmalen Band um die Oberfläche genau (±2c). Zerspanen: D = min(D, Abstand zum Werkzeugkörper).
     Die Oberfläche (D = 0) wird mit „Surface Nets“ in Blöcken trianguliert – so werden auch Hinterschneidungen exakt. */
  function toolSDF(t) {
    let R = t.D / 2;
    const Lt = Math.max(t.L || 0, (t.lc || 0) + 5, 10);
    // 2D-Rechteck [0..r] × [h0..h1] in (ρ, h). Bewusst max(dx, dy) statt euklidischem Abstand: das Feld bleibt an
    // Kanten eben (keine Rundung um die Werkzeugecke) – so werden Kanten im Werkstück scharf dargestellt.
    const box = (rho, h, r, h0, h1) => Math.max(rho - r, Math.abs(h - (h0 + h1) / 2) - (h1 - h0) / 2);
    let f;
    const ty = baseType(t);
    if (['cbore', 'cdrill', 'sdrill', 'qround', 'taper', 'disc'].includes(t.type) || faceK(t)) {
      // Profil aus der Werkzeugkontur: Radius als Funktion der Höhe
      const P = toolOutline(t).filter(p => p.part !== 'holder');
      R = Math.max(R, ...P.map(p => p.r));   // Suchradius im 3D-Modell = größter Konturradius (sonst nur bis D/2 geschnitten)
      const rAt = h => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (h >= a.z && h <= b.z) return b.z - a.z < 1e-9 ? Math.max(a.r, b.r) : a.r + (b.r - a.r) * (h - a.z) / (b.z - a.z); } return 0; };
      const st = 0.02, N = Math.ceil(Lt / st) + 2, LUT = new Float32Array(N);
      for (let i = 0; i < N; i++) LUT[i] = rAt(Math.min(Lt, i * st));
      const rL = h => { const u = h / st, i = Math.max(0, Math.min(N - 2, Math.floor(u))), w = Math.max(0, Math.min(1, u - i)); return LUT[i] + (LUT[i + 1] - LUT[i]) * w; };
      f = (rho, h) => Math.max(-h, h - Lt, rho - rL(h));
    } else if (ty === 'ball') f = (rho, h) => Math.min(Math.hypot(rho, h - R) - R, box(rho, h, R, R, Lt));
    else if (ty === 'torus' && t.rc > 0) { const rc = Math.min(t.rc, R); f = (rho, h) => Math.min(box(rho, h, R - rc, 0, Lt), box(rho, h, R, rc, Lt), Math.hypot(rho - (R - rc), h - rc) - rc); }
    else if (['drill', 'center', 'chamfer'].includes(ty)) {
      const k = 1 / Math.tan(Math.max(10, Math.min(179, t.angle || 118)) / 2 * Math.PI / 180), r0 = ty === 'chamfer' ? Math.min(R, (t.tipD || 0) / 2) : 0, q = Math.sqrt(1 + k * k);
      f = (rho, h) => Math.max(box(rho, h, R, 0, Lt), (k * (rho - r0) - h) / q);
    } else if (ty === 'tslot' || ty === 'dovetail' || ty === 'thread') {
      // Profil aus der Werkzeugkontur: Radius als Funktion der Höhe (Hinterschnitt, Gewindekamm)
      const P = toolOutline(t).filter(p => p.part !== 'holder');
      R = Math.max(R, ...P.map(p => p.r));   // Suchradius im 3D-Modell = größter Konturradius (sonst nur bis D/2 geschnitten)
      const rAt = h => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (h >= a.z && h <= b.z) return b.z - a.z < 1e-9 ? Math.max(a.r, b.r) : a.r + (b.r - a.r) * (h - a.z) / (b.z - a.z); } return 0; };
      const lc = t.lc || Lt, kq = t.type === 'thread' ? 1.6 : 1, st = 0.02, N = Math.ceil(Lt / st) + 2, LUT = new Float32Array(N);
      for (let i = 0; i < N; i++) LUT[i] = rAt(Math.min(Lt, i * st));
      const rL = h => { const u = h / st, i = Math.max(0, Math.min(N - 2, Math.floor(u))), w = Math.max(0, Math.min(1, u - i)); return LUT[i] + (LUT[i + 1] - LUT[i]) * w; };
      f = (rho, h) => Math.max(-h, h - Lt, h <= lc + 2 ? (rho - rL(h)) / kq : rho - rL(h));
    } else f = (rho, h) => box(rho, h, R, 0, Lt);
    return { f, R, L: Lt, lc: t.lc || Lt };
  }
  class VoxStock {
    constructor(L, B, H, x0, y0, c, shape = null) {
      this.L = L; this.B = B; this.H = H; this.x0 = x0; this.y0 = y0; this.c = c; this.band = 2 * c; this.shape = shape;
      const pad = 2;
      this.gx = x0 - pad * c; this.gy = y0 - pad * c; this.gz = -pad * c;
      this.nx = Math.ceil(L / c) + 2 * pad + 1; this.ny = Math.ceil(B / c) + 2 * pad + 1; this.nz = Math.ceil(H / c) + 2 * pad + 1;
      const n = this.nx * this.ny * this.nz;
      this.D = new Int8Array(n); this.T = new Uint8Array(n);   // Abstand in Stufen von band/127 (1 Byte je Rasterpunkt)
      this.ks = 127 / this.band;
      this.top = new Int16Array(this.nx * this.ny);   // je Spalte: höchster Rasterpunkt, der nicht reine Luft ist (schnelles Überspringen)
      this.S = 24; this.cnx = Math.ceil((this.nx - 1) / this.S); this.cny = Math.ceil((this.ny - 1) / this.S); this.cnz = Math.ceil((this.nz - 1) / this.S);
      this.dirty = new Set();
      this.reset();
    }
    reset() {
      const { nx, ny, nz, c, band, D } = this;
      // Abstand zur Mantelfläche je Spalte (Rund/Vieleck), sonst zum Rechteck
      const sh = this.shape, dxy = new Float32Array(nx * ny);
      for (let j = 0; j < ny; j++) {
        const y = this.gy + j * c, dy = Math.min(y - this.y0, this.y0 + this.B - y);
        for (let i = 0; i < nx; i++) {
          const x = this.gx + i * c;
          dxy[j * nx + i] = sh ? sh.sd(x - this.x0, y - this.y0) : Math.min(dy, x - this.x0, this.x0 + this.L - x);
        }
      }
      for (let k = 0; k < nz; k++) {
        const z = this.gz + k * c, dz = Math.min(z, this.H - z);
        for (let j = 0; j < ny; j++) {
          let q = nx * (j + ny * k);
          for (let i = 0; i < nx; i++, q++) {
            const d = Math.min(dxy[j * nx + i], dz);   // ebenes Feld auch außerhalb (scharfe Rohteilkanten)
            D[q] = Math.round(Math.max(-band, Math.min(band, d)) * this.ks);
          }
        }
      }
      this.T.fill(0); this.removed = 0;
      { const sk = nx * ny; for (let q = 0; q < sk; q++) { let k = nz - 1; while (k >= 0 && D[q + sk * k] <= -127) k--; this.top[q] = k; } }
      this.dirty.clear();
      for (let a = 0; a < this.cnx; a++) for (let b = 0; b < this.cny; b++) for (let e = 0; e < this.cnz; e++) this.dirty.add(a + this.cnx * (b + this.cny * e));
      this.version = (this.version || 0) + 1;
    }
    /* Abstand der Einzelschnitte entlang einer Bahn: Bogenhöhe der Kreisbahn-Überlappung ≤ c/4 */
    stepFor(tool, sharp) { return sharp ? this.c : Math.max(this.c, Math.sqrt(8 * tool.R * this.c / 4)); }
    /* Werkzeug mit Spitze (x, y, z) und Achse n abziehen; tool: toolSDF(...). Rückgabe: 1 = Material zerspant, 2 = über der Schneidenlänge */
    cut(x, y, z, n, tool, toolId) {
      const { nx, ny, nz, c, band, D, T } = this, R = tool.R, Lt = tool.L, Rb = R + band, f = tool.f;
      const n0 = n[0], n1 = n[1], n2 = n[2];
      if (n2 < 0.05) return 0;
      const tx = x + n0 * Lt, ty = y + n1 * Lt, tz = z + n2 * Lt;
      if (Math.min(z, tz) - Rb > this.H + band) return 0;
      const i0 = Math.max(0, Math.floor((Math.min(x, tx) - Rb - this.gx) / c)), i1 = Math.min(nx - 1, Math.ceil((Math.max(x, tx) + Rb - this.gx) / c));
      const j0 = Math.max(0, Math.floor((Math.min(y, ty) - Rb - this.gy) / c)), j1 = Math.min(ny - 1, Math.ceil((Math.max(y, ty) + Rb - this.gy) / c));
      if (i0 > i1 || j0 > j1) return 0;
      const a = 1 - n2 * n2, Rb2 = Rb * Rb, zTop = this.gz + (nz - 1) * c;
      let flags = 0, removed = 0, mi0 = 1e9, mi1 = -1, mj0 = 1e9, mj1 = -1, mk0 = 1e9, mk1 = -1;
      const tH0 = -band, tH1 = Lt + band;
      for (let j = j0; j <= j1; j++) {
        const dy = this.gy + j * c - y;
        for (let i = i0; i <= i1; i++) {
          const dx = this.gx + i * c - x, dn = dx * n0 + dy * n1;
          let t1, t2;
          const cc = dx * dx + dy * dy - dn * dn - Rb2;
          if (a < 1e-12) { if (cc > 0) continue; t1 = -1e9; t2 = 1e9; }
          else { const b = -2 * dn * n2, Dd = b * b - 4 * a * cc; if (Dd < 0) continue; const sq = Math.sqrt(Dd); t1 = (-b - sq) / (2 * a); t2 = (-b + sq) / (2 * a); }
          const lo = Math.max(t1, (tH0 - dn) / n2), hi = Math.min(t2, (tH1 - dn) / n2);
          if (lo > hi) continue;
          const za = Math.max(z + lo, this.gz), zb = Math.min(z + hi, zTop);
          if (za > zb) continue;
          const base = i + nx * j, sk = nx * ny, colTop = this.top[base];
          const k0 = Math.max(0, Math.floor((za - this.gz) / c)), k1 = Math.min(nz - 1, Math.ceil((zb - this.gz) / c), colTop);
          if (k0 > k1) continue;
          let chg = false;
          for (let k = k0; k <= k1; k++) {
            const q = base + sk * k, old = D[q] / this.ks;
            if (D[q] <= -127) continue;
            const ddz = this.gz + k * c - z, h = dn + ddz * n2;
            const rho = Math.sqrt(Math.max(0, dx * dx + dy * dy + ddz * ddz - h * h));
            const sd = f(rho, h);
            if (sd >= old) continue;
            const fo = Math.min(1, Math.max(0, old / c + 0.5)), fn = Math.min(1, Math.max(0, sd / c + 0.5));
            if (fo - fn > 0.02) { flags |= 1; removed += fo - fn; if (h > tool.lc + 0.02 && fo - fn > 0.2) flags |= 2; }
            D[q] = Math.round(Math.max(sd, -band) * this.ks); chg = true;
            if (old > 0) T[q] = toolId;     // nur Punkte, die vorher im Material lagen (sonst Farbsäume an unbearbeiteten Flächen)
            if (i < mi0) mi0 = i; if (i > mi1) mi1 = i; if (j < mj0) mj0 = j; if (j > mj1) mj1 = j; if (k < mk0) mk0 = k; if (k > mk1) mk1 = k;
          }
          if (chg) { let t = colTop; while (t >= 0 && D[base + sk * t] <= -127) t--; this.top[base] = t; }
        }
      }
      if (mi1 >= 0) {
        const S = this.S;
        for (let a2 = Math.max(0, Math.floor((mi0 - 1) / S)); a2 <= Math.min(this.cnx - 1, Math.floor((mi1 + 1) / S)); a2++)
          for (let b2 = Math.max(0, Math.floor((mj0 - 1) / S)); b2 <= Math.min(this.cny - 1, Math.floor((mj1 + 1) / S)); b2++)
            for (let e2 = Math.max(0, Math.floor((mk0 - 1) / S)); e2 <= Math.min(this.cnz - 1, Math.floor((mk1 + 1) / S)); e2++) this.dirty.add(a2 + this.cnx * (b2 + this.cny * e2));
      }
      this.removed += removed * c * c * c;
      return flags;
    }
    /* Senkrechtes Werkzeug, waagerechte Strecke p0 → p1 (gleiche Höhe): überstrichenes Volumen in einem Durchgang.
       Abstand je Spalte = Abstand zur Strecke in XY – exakt für jedes Schneidenprofil. */
    cutLineH(p0, p1, tool, toolId) {
      const { nx, ny, nz, c, band, D, T } = this, R = tool.R, Lt = tool.L, Rb = R + band, f = tool.f, z = p0.z;
      if (z - band > this.H + band) return 0;
      const ex = p1.x - p0.x, ey = p1.y - p0.y, el2 = ex * ex + ey * ey;
      const i0 = Math.max(0, Math.floor((Math.min(p0.x, p1.x) - Rb - this.gx) / c)), i1 = Math.min(nx - 1, Math.ceil((Math.max(p0.x, p1.x) + Rb - this.gx) / c));
      const j0 = Math.max(0, Math.floor((Math.min(p0.y, p1.y) - Rb - this.gy) / c)), j1 = Math.min(ny - 1, Math.ceil((Math.max(p0.y, p1.y) + Rb - this.gy) / c));
      if (i0 > i1 || j0 > j1) return 0;
      const sk = nx * ny, kA = Math.max(0, Math.floor((z - band - this.gz) / c)), kB = Math.min(nz - 1, Math.ceil((z + Lt + band - this.gz) / c));
      let flags = 0, removed = 0, mi0 = 1e9, mi1 = -1, mj0 = 1e9, mj1 = -1, mk0 = 1e9, mk1 = -1;
      for (let j = j0; j <= j1; j++) {
        const py = this.gy + j * c;
        for (let i = i0; i <= i1; i++) {
          const px = this.gx + i * c;
          let t = el2 > 0 ? ((px - p0.x) * ex + (py - p0.y) * ey) / el2 : 0; if (t < 0) t = 0; else if (t > 1) t = 1;
          const rho = Math.hypot(px - p0.x - t * ex, py - p0.y - t * ey);
          if (rho > Rb) continue;
          const base = i + nx * j, colTop = this.top[base], k1 = Math.min(kB, colTop);
          if (kA > k1) continue;
          let chg = false;
          for (let k = kA; k <= k1; k++) {
            const q = base + sk * k;
            if (D[q] <= -127) continue;
            const old = D[q] / this.ks, h = this.gz + k * c - z, sd = f(rho, h);
            if (sd >= old) continue;
            const fo = Math.min(1, Math.max(0, old / c + 0.5)), fn = Math.min(1, Math.max(0, sd / c + 0.5));
            if (fo - fn > 0.02) { flags |= 1; removed += fo - fn; if (h > tool.lc + 0.02 && fo - fn > 0.2) flags |= 2; }
            D[q] = Math.round(Math.max(sd, -band) * this.ks); chg = true;
            if (old > 0) T[q] = toolId;
            if (i < mi0) mi0 = i; if (i > mi1) mi1 = i; if (j < mj0) mj0 = j; if (j > mj1) mj1 = j; if (k < mk0) mk0 = k; if (k > mk1) mk1 = k;
          }
          if (chg) { let tt = colTop; while (tt >= 0 && D[base + sk * tt] <= -127) tt--; this.top[base] = tt; }
        }
      }
      if (mi1 >= 0) {
        const S = this.S;
        for (let a2 = Math.max(0, Math.floor((mi0 - 1) / S)); a2 <= Math.min(this.cnx - 1, Math.floor((mi1 + 1) / S)); a2++)
          for (let b2 = Math.max(0, Math.floor((mj0 - 1) / S)); b2 <= Math.min(this.cny - 1, Math.floor((mj1 + 1) / S)); b2++)
            for (let e2 = Math.max(0, Math.floor((mk0 - 1) / S)); e2 <= Math.min(this.cnz - 1, Math.floor((mk1 + 1) / S)); e2++) this.dirty.add(a2 + this.cnx * (b2 + this.cny * e2));
      }
      this.removed += removed * c * c * c;
      return flags;
    }
    /* Bahn (Punktliste der Werkzeugspitze) abziehen. Senkrechtes Werkzeug auf gleicher Höhe: überstrichene Strecken
       (Kreisbögen in Sehnen mit Pfeilhöhe ≤ c/8); sonst Einzelschnitte entlang der Bahn im Abstand stepFor. */
    sweep(pts, n, tool, toolId, sharp) {
      const vert = !n || n[2] > 1 - 1e-9, axv = n || [0, 0, 1], vs = this.stepFor(tool, sharp), tol = this.c / 8;
      let flags = 0;
      if (pts.length === 1) return this.cut(pts[0].x, pts[0].y, pts[0].z, axv, tool, toolId);
      const flatSeg = (a, b) => vert && Math.abs(a.z - b.z) < 1e-6;
      const chordOK = (i, j) => {
        const A = pts[i], B = pts[j], ex = B.x - A.x, ey = B.y - A.y, el = Math.hypot(ex, ey);
        for (let k = i + 1; k < j; k++) { const d = el > 1e-9 ? Math.abs((pts[k].x - A.x) * ey - (pts[k].y - A.y) * ex) / el : Math.hypot(pts[k].x - A.x, pts[k].y - A.y); if (d > tol) return false; }
        return true;
      };
      let i = 0;
      while (i < pts.length - 1) {
        if (flatSeg(pts[i], pts[i + 1])) {
          let j = i + 1;
          while (j + 1 < pts.length && flatSeg(pts[j], pts[j + 1]) && chordOK(i, j + 1)) j++;
          flags |= this.cutLineH(pts[i], pts[j], tool, toolId);
          i = j;
        } else {
          // zusammenhängendes Stück ohne waagerechte Strecken: nach Bogenlänge abtasten, Knicke immer mitnehmen
          let j = i + 1;
          while (j < pts.length - 1 && !flatSeg(pts[j], pts[j + 1])) j++;
          let acc = vs;   // Start immer schneiden
          for (let k = i; k < j; k++) {
            const A = pts[k], B = pts[k + 1], L = Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z);
            let knick = k === i;
            if (k > i) { const P = pts[k - 1], d1 = [A.x - P.x, A.y - P.y, A.z - P.z], d2 = [B.x - A.x, B.y - A.y, B.z - A.z], l1 = Math.hypot(...d1); knick = l1 < 1e-9 || L < 1e-9 || (d1[0] * d2[0] + d1[1] * d2[1] + d1[2] * d2[2]) / (l1 * L) < 0.996; }
            if (knick && acc > 1e-9) { flags |= this.cut(A.x, A.y, A.z, axv, tool, toolId); acc = 0; }
            let u = vs - acc;
            while (u < L - 1e-9) { const f = u / L; flags |= this.cut(A.x + (B.x - A.x) * f, A.y + (B.y - A.y) * f, A.z + (B.z - A.z) * f, axv, tool, toolId); u += vs; }
            acc = L - (u - vs);
          }
          const E = pts[j]; flags |= this.cut(E.x, E.y, E.z, axv, tool, toolId);
          i = j;
        }
      }
      return flags;
    }
    /* Oberfläche eines Blocks (Surface Nets): Rückgabe { pos, nor, tid, idx } */
    meshChunk(ch) {
      const { nx, ny, nz, c, D, T, S } = this, sk = nx * ny;
      const a = ch % this.cnx, b = Math.floor(ch / this.cnx) % this.cny, e = Math.floor(ch / (this.cnx * this.cny));
      return this.meshRange(a * S, Math.min((a + 1) * S, nx - 1), b * S, Math.min((b + 1) * S, ny - 1), e * S, Math.min((e + 1) * S, nz - 1));
    }
    /* Oberfläche eines Quaders aus Rasterzellen [ci0, ci1) × [cj0, cj1) × [ck0, ck1) – auch für Ausschnitte in den Hintergrund-Threads */
    meshRange(ci0, ci1, cj0, cj1, ck0, ck1) {
      const { nx, ny, nz, c, D, T } = this, sk = nx * ny;
      // Zellen [lo-1, hi) für Eckpunkte, Kanten an Punkten [lo, hi)
      const li0 = Math.max(0, ci0 - 1), lj0 = Math.max(0, cj0 - 1), lk0 = Math.max(0, ck0 - 1);
      const wx = ci1 - li0, wy = cj1 - lj0, wz = ck1 - lk0;
      const vid = new Int32Array(wx * wy * wz).fill(-1);
      const pos = [], nor = [], tid = [], idx = [], ftid = [];
      const cid = (i, j, k) => (i - li0) + wx * ((j - lj0) + wy * (k - lk0));
      const EDG = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
      const v = new Float32Array(8);
      // Gradient je Achse als „minmod" der einseitigen Differenzen: an einer Kante (Knick im Abstandsfeld)
      // mischt sich so nicht die Nachbarfläche hinein → keine schrägen Normalen, keine Fasenstreifen
      const mm1 = (q, st, lo, hi) => {
        const f = hi ? D[q + st] - D[q] : null, b = lo ? D[q] - D[q - st] : null;
        if (f === null) return b === null ? 0 : b;
        if (b === null) return f;
        if (f * b <= 0) return Math.abs(f) < Math.abs(b) ? f : (Math.abs(b) < Math.abs(f) ? b : 0);
        return Math.abs(f) < Math.abs(b) ? f : b;
      };
      const grad = (i, j, k) => {
        const q = i + nx * j + sk * k;
        return [mm1(q, 1, i > 0, i < nx - 1), mm1(q, nx, j > 0, j < ny - 1), mm1(q, sk, k > 0, k < nz - 1)];
      };
      for (let k = lk0; k < ck1; k++) for (let j = lj0; j < cj1; j++) for (let i = li0; i < ci1; i++) {
        const q = i + nx * j + sk * k;
        v[0] = D[q]; v[1] = D[q + 1]; v[2] = D[q + nx]; v[3] = D[q + nx + 1];
        v[4] = D[q + sk]; v[5] = D[q + sk + 1]; v[6] = D[q + sk + nx]; v[7] = D[q + sk + nx + 1];
        let m = 0; for (let u = 0; u < 8; u++) if (v[u] > 0) m |= 1 << u;
        if (m === 0 || m === 255) continue;
        // Dual Contouring: Eckpunkt, der am besten auf allen Tangentialebenen der Schnittpunkte liegt → scharfe Kanten
        let sx = 0, sy = 0, sz = 0, cnt = 0;
        let a00 = 0, a01 = 0, a02 = 0, a11 = 0, a12 = 0, a22 = 0, b0 = 0, b1 = 0, b2 = 0;
        for (const [p0, p1] of EDG) {
          const A = v[p0], Bv = v[p1]; if ((A > 0) === (Bv > 0)) continue;
          const t = A / (A - Bv);
          const x0 = p0 & 1, y0 = (p0 >> 1) & 1, z0 = (p0 >> 2) & 1, x1 = p1 & 1, y1 = (p1 >> 1) & 1, z1 = (p1 >> 2) & 1;
          const px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t, pz = z0 + (z1 - z0) * t;
          sx += px; sy += py; sz += pz; cnt++;
          const g0 = grad(i + x0, j + y0, k + z0), g1 = grad(i + x1, j + y1, k + z1);
          let nx_ = g0[0] + (g1[0] - g0[0]) * t, ny_ = g0[1] + (g1[1] - g0[1]) * t, nz_ = g0[2] + (g1[2] - g0[2]) * t;
          const nl = Math.hypot(nx_, ny_, nz_); if (nl < 1e-9) continue; nx_ /= nl; ny_ /= nl; nz_ /= nl;
          const d = nx_ * px + ny_ * py + nz_ * pz;
          a00 += nx_ * nx_; a01 += nx_ * ny_; a02 += nx_ * nz_; a11 += ny_ * ny_; a12 += ny_ * nz_; a22 += nz_ * nz_;
          b0 += nx_ * d; b1 += ny_ * d; b2 += nz_ * d;
        }
        sx /= cnt; sy /= cnt; sz /= cnt;
        {
          const L = 0.05;   // leichte Bindung an den Mittelpunkt der Schnittpunkte (stabil bei ebenen Flächen)
          const m00 = a00 + L, m11 = a11 + L, m22 = a22 + L, r0 = b0 + L * sx, r1 = b1 + L * sy, r2 = b2 + L * sz;
          const det = m00 * (m11 * m22 - a12 * a12) - a01 * (a01 * m22 - a12 * a02) + a02 * (a01 * a12 - m11 * a02);
          if (Math.abs(det) > 1e-12) {
            const X = (r0 * (m11 * m22 - a12 * a12) - a01 * (r1 * m22 - a12 * r2) + a02 * (r1 * a12 - m11 * r2)) / det;
            const Y = (m00 * (r1 * m22 - a12 * r2) - r0 * (a01 * m22 - a12 * a02) + a02 * (a01 * r2 - r1 * a02)) / det;
            const Z = (m00 * (m11 * r2 - r1 * a12) - a01 * (a01 * r2 - r1 * a02) + r0 * (a01 * a12 - m11 * a02)) / det;
            const cl = q2 => Math.min(1, Math.max(0, q2));
            sx = cl(X); sy = cl(Y); sz = cl(Z);
          }
        }
        const gx = (v[1] - v[0]) * (1 - sy) * (1 - sz) + (v[3] - v[2]) * sy * (1 - sz) + (v[5] - v[4]) * (1 - sy) * sz + (v[7] - v[6]) * sy * sz;
        const gy = (v[2] - v[0]) * (1 - sx) * (1 - sz) + (v[3] - v[1]) * sx * (1 - sz) + (v[6] - v[4]) * (1 - sx) * sz + (v[7] - v[5]) * sx * sz;
        const gz = (v[4] - v[0]) * (1 - sx) * (1 - sy) + (v[5] - v[1]) * sx * (1 - sy) + (v[6] - v[2]) * (1 - sx) * sy + (v[7] - v[3]) * sx * sy;
        const gl = Math.hypot(gx, gy, gz) || 1;
        // Farbe vom Eckpunkt in Richtung der Normalen (außerhalb des Materials) – keine Farbsäume an Kanten
        const tt = T[q + (gx < 0 ? 1 : 0) + (gy < 0 ? nx : 0) + (gz < 0 ? sk : 0)];
        vid[cid(i, j, k)] = pos.length / 3;
        pos.push(this.gx + (i + sx) * c, this.gy + (j + sy) * c, this.gz + (k + sz) * c);
        nor.push(-gx / gl, -gy / gl, -gz / gl); tid.push(tt);
      }
      // Farbe je Viereck: Werkzeug des Rasterpunkts außerhalb des Materials an der geschnittenen Kante
      // Abstandsfeld trilinear an einem beliebigen Punkt (Rasterkoordinaten)
      const Dat = (x, y, z) => {
        const i = Math.min(nx - 2, Math.max(0, Math.floor(x))), j = Math.min(ny - 2, Math.max(0, Math.floor(y))), k = Math.min(nz - 2, Math.max(0, Math.floor(z)));
        const fx = x - i, fy = y - j, fz = z - k, q = i + nx * j + sk * k;
        const l = (A, B, t) => A + (B - A) * t;
        return l(l(l(D[q], D[q + 1], fx), l(D[q + nx], D[q + nx + 1], fx), fy), l(l(D[q + sk], D[q + sk + 1], fx), l(D[q + sk + nx], D[q + sk + nx + 1], fx), fy), fz);
      };
      const gp = a => [(pos[a * 3] - this.gx) / c, (pos[a * 3 + 1] - this.gy) / c, (pos[a * 3 + 2] - this.gz) / c];
      const midD = (a, b) => { const A = gp(a), B = gp(b); return Math.abs(Dat((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2)); };
      const quad = (a1, a2, a3, a4, qo) => {
        if (a1 < 0 || a2 < 0 || a3 < 0 || a4 < 0) return;
        // Diagonale wählen, die näher an der Oberfläche liegt (verhindert Zacken an scharfen Kanten)
        if (midD(a1, a3) <= midD(a2, a4)) idx.push(a1, a2, a3, a1, a3, a4); else idx.push(a1, a2, a4, a2, a3, a4);
        const t = T[qo]; ftid.push(t, t);
      };
      for (let k = ck0; k < ck1; k++) for (let j = cj0; j < cj1; j++) for (let i = ci0; i < ci1; i++) {
        const q = i + nx * j + sk * k, s0 = D[q] > 0;
        if (j > 0 && k > 0 && i + 1 < nx && s0 !== (D[q + 1] > 0)) quad(vid[cid(i, j - 1, k - 1)], vid[cid(i, j, k - 1)], vid[cid(i, j, k)], vid[cid(i, j - 1, k)], s0 ? q + 1 : q);
        if (i > 0 && k > 0 && j + 1 < ny && s0 !== (D[q + nx] > 0)) quad(vid[cid(i - 1, j, k - 1)], vid[cid(i, j, k - 1)], vid[cid(i, j, k)], vid[cid(i - 1, j, k)], s0 ? q + nx : q);
        if (i > 0 && j > 0 && k + 1 < nz && s0 !== (D[q + sk] > 0)) quad(vid[cid(i - 1, j - 1, k)], vid[cid(i, j - 1, k)], vid[cid(i, j, k)], vid[cid(i - 1, j, k)], s0 ? q + sk : q);
      }
      // Knickkanten: weicht die (glatte) Eckpunktnormale stark von der Dreiecksnormalen ab, bekommt das Dreieck
      // eine eigene Ecke mit der gemittelten Normale seiner Fläche → scharfe Kanten ohne Schattierungsverlauf
      const nV0 = pos.length / 3, split = new Map(), acc = [];
      for (let t = 0; t < idx.length; t += 3) {
        const A = idx[t], B = idx[t + 1], C = idx[t + 2];
        const ux = pos[B * 3] - pos[A * 3], uy = pos[B * 3 + 1] - pos[A * 3 + 1], uz = pos[B * 3 + 2] - pos[A * 3 + 2];
        const vx = pos[C * 3] - pos[A * 3], vy = pos[C * 3 + 1] - pos[A * 3 + 1], vz = pos[C * 3 + 2] - pos[A * 3 + 2];
        let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
        const fl = Math.hypot(fx, fy, fz); if (fl < 1e-12) continue;
        // Ausrichtung an der Eckpunktnormalen (Wicklung der Vierecke ist nicht einheitlich)
        const sg = (fx * (nor[A * 3] + nor[B * 3] + nor[C * 3]) + fy * (nor[A * 3 + 1] + nor[B * 3 + 1] + nor[C * 3 + 1]) + fz * (nor[A * 3 + 2] + nor[B * 3 + 2] + nor[C * 3 + 2])) < 0 ? -1 : 1;
        const nfx = sg * fx / fl, nfy = sg * fy / fl, nfz = sg * fz / fl;
        for (let u = 0; u < 3; u++) {
          const w = idx[t + u];
          if (w >= nV0) continue;
          const d = nor[w * 3] * nfx + nor[w * 3 + 1] * nfy + nor[w * 3 + 2] * nfz;
          if (d > 0.9) continue;   // < ~25°: glatt lassen (Rundungen)
          const key = w * 64 + (nfx > 0.5 ? 1 : nfx < -0.5 ? 2 : 0) + (nfy > 0.5 ? 4 : nfy < -0.5 ? 8 : 0) + (nfz > 0.5 ? 16 : nfz < -0.5 ? 32 : 0);
          let nw = split.get(key);
          if (nw === undefined) {
            nw = pos.length / 3; split.set(key, nw);
            pos.push(pos[w * 3], pos[w * 3 + 1], pos[w * 3 + 2]); nor.push(0, 0, 0); tid.push(ftid[t / 3] || tid[w]); acc.push(nw);
          }
          nor[nw * 3] += nfx * fl; nor[nw * 3 + 1] += nfy * fl; nor[nw * 3 + 2] += nfz * fl;
          idx[t + u] = nw;
        }
      }
      for (const w of acc) { const l = Math.hypot(nor[w * 3], nor[w * 3 + 1], nor[w * 3 + 2]) || 1; nor[w * 3] /= l; nor[w * 3 + 1] /= l; nor[w * 3 + 2] /= l; }
      return { pos, nor, tid, idx, ftid };
    }
  }

  /* Umkehrfunktion des Schneidenprofils: zu welchem Radius gehört eine Höhe über der Spitze? (Tabelle je Werkzeug) */
  function invProfile(prof, R) {
    if (prof._inv && prof._invR === R) return prof._inv;
    const N = 96, rs = new Float64Array(N + 1), ps = new Float64Array(N + 1);
    let mx = -Infinity;
    for (let n = 0; n <= N; n++) { rs[n] = R * n / N; mx = Math.max(mx, prof(rs[n])); ps[n] = mx; }
    const f = dz => {
      if (dz >= ps[N]) return R;
      let lo = 0, hi = N;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ps[mid] <= dz) lo = mid; else hi = mid; }
      const a = ps[lo], b = ps[hi];
      return rs[lo] + (b > a ? (dz - a) / (b - a) : 0) * (rs[hi] - rs[lo]);
    };
    prof._inv = f; prof._invR = R;
    return f;
  }

  return { run, tokenize, stripComment, cutProfile, cutR, baseType, undercut, TOOLNAME, toolOutline, threadPitch, Stock, VoxStock, stockShape, toolSDF, fmt, toWks, ADDR };
};
const PAL = PAL_FACTORY();
if (typeof module !== 'undefined') module.exports = PAL;

