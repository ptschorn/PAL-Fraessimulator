/* ===== PAL-Kern: Parser, Interpreter, Rohteil-Modell ===== */
const PAL = (() => {
  const ADDR = new Set([
    'N', 'G', 'M', 'X', 'Y', 'Z', 'XA', 'YA', 'ZA', 'XI', 'YI', 'ZI', 'I', 'J', 'K', 'IA', 'JA', 'KA', 'R', 'F', 'S', 'T', 'TC', 'TR', 'TL',
    'D', 'DL', 'AS', 'AO', 'O', 'RN', 'RP', 'AP', 'AI', 'L', 'H', 'U', 'WV', 'RR', 'WA', 'WI', 'AR', 'V', 'W', 'LP', 'BP', 'E',
    'AK', 'AL', 'EP', 'LZ', 'BZ', 'RZ', 'HA', 'HI', 'QM', 'RM', 'BA', 'Q', 'DI', 'OI', 'AN', 'RI', 'DA', 'DR', 'DM', 'VB',
    'CB', 'CM', 'AM', 'BM', 'BR', 'CR', 'DN', 'BG'
  ]);
  const TOOLNAME = { drill: 'Spiralbohrer', center: 'NC-Anbohrer', tap: 'Gewindebohrer', chamfer: 'Fasenfräser' };
  const fmt = (v, d = 3) => (Math.round(v * 10 ** d) / 10 ** d).toString().replace('.', ',');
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
      pos: { ...cfg.tcp }, motion: null, plane: 17, abs: true, zp: 'G53',
      sh: { x: 0, y: 0, z: 0 }, phi: 0, mx: 1, my: 1, R: null,
      feedMode: 94, spMode: 97, F: 0, S: 0, spindle: 'M5', coolant: false, tool: -1, preT: null,
      TR: 0, TL: 0, comp: 40, N: null, pole: null, cycle: null, maxRpm: cfg.maxRpm
    };
    let t = 0, ended = false;
    const executed = new Set(); let lastLine = null; const threads = [];

    /* ---- Koordinatensysteme ---- */
    const base = () => (st.zp === 'G53' ? (cfg.mo || { x: 0, y: 0, z: 0 }) : cfg.zero[st.zp]);
    const frame = () => {
      const b = base();
      return { ox: b.x + st.sh.x, oy: b.y + st.sh.y, oz: b.z + st.sh.z, phi: st.phi, mx: st.mx, my: st.my, zp: st.zp, R: st.R, moved: !!(st.sh.x || st.sh.y || st.sh.z || st.phi), shifted: !!(st.sh.x || st.sh.y || st.sh.z || st.phi || st.R) };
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
      plane: st.plane, abs: st.abs, zp: st.zp, frame: frame(), comp: st.comp, N: st.N, gmot: st.motion
    });

    function addMove(kind, pts, feed, line, extra = {}, sn = snap()) {
      const cl = [0];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        cl.push(cl[i - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
      }
      const L = cl[cl.length - 1];
      let dur = feed > 0 ? L / feed * 60 : 0;
      if (extra.dwell) dur += extra.dwell;
      if (L < 1e-9 && !extra.dwell) return;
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
        // Positionieren
        const zTravel = Math.max(cur.z, zSafe);
        if (cur.z < zTravel - 1e-9) go('G0', { ...cur, z: zTravel });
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
          if (W.DA > 0) { go('G1', at(Math.max(zBot, zS - W.DA)), E); z = Math.max(zBot, zS - W.DA); first = false; }
          while (z > zBot + 1e-9) {
            const zn = Math.max(zBot, Math.min(z, zS) - step);
            go('G1', at(zn), first ? E : vf); first = false;
            z = zn;
            if (z <= zBot + 1e-9) break;
            if (g === 82) go('G0', at(z + VB));
            else { go('G0', at(zSafe)); go('G0', at(z + VB)); }
            step = Math.max(DM, step - DR);
          }
          if (W.U > 0) addMove('G1', [{ ...st.pos }, { ...st.pos }], 0, cx.ln, { dwell: W.U, label: 'Verweilzeit' });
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
      const rt = tl.D / 2;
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
      threads.push({ x: top.x, y: top.y, r: W.DN / 2, p: right ? P : -P, za: top.z, zb: bot.z, up: upw, t0, t1: t, line: cl });
      msg('info', cl, `G88: ${right ? 'Rechts' : 'Links'}gewinde M${fmt(W.DN)}×${fmt(P)}, ${passes} ${passes > 1 ? 'Umläufe' : 'Umlauf'} mit Q${Q}.`, 'g88i' + cl + '_' + cx.ln + '_' + p.x + p.y);
    }

    /* Taschen, Nuten, Kreistaschen – mit Zapfen, Stufen und Fasen */
    function pocket(g, W, cx) {
      const { p, zS, zSafe, zBot, vf, tl, cl, go } = cx;
      if (!tl) fail(cx.ln, 'Taschenzyklus ohne Werkzeug.');
      const rt = tl.D / 2, step = Math.max(0.2, 0.7 * tl.D);
      if (['drill', 'center', 'tap'].includes(tl.type) || (tl.type === 'chamfer' && W.QM !== -1))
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
        shape = (ak, grow) => {
          const wf = W.BP / 2 + grow - ak - rt;
          if (wf < -1e-6) tooBig('die Nut');
          return (z, pl) => cutArcSlot(W.RP, a0s, a1s, Math.max(wf, 0), z, pl);
        };
      }
      const up = () => { const s = fromM(st.pos); if (s.z < zSafe - 1e-9) go('G0', { ...s, z: zSafe }); };

      /* QM-1: Fasen an den Oberkanten mit einem Fas- bzw. Zentrierwerkzeug */
      if (QM === -1) {
        if (!['chamfer', 'center', 'drill'].includes(tl.type)) fail(cl, `QM-1 (Fasen) braucht ein Fas- oder Zentrierwerkzeug – T${tl.nr} ist ein ${tl.name || 'Fräser'} ohne Spitzenwinkel.`);
        if (!(W.CB > 0)) fail(cl, 'QM-1: Fasenbreite CB angeben.');
        const CB = W.CB, k = 1 / Math.tan(Math.max(10, Math.min(179, tl.angle || 90)) / 2 * RAD);
        const r0 = tl.type === 'chamfer' ? Math.min(Math.max(tl.tipD || 0, 0) / 2, rt) : 0;
        const CM = W.CM === undefined ? 50 : W.CM;
        if (!(CM >= 0 && CM <= 100)) fail(cl, 'CM muss zwischen 0 und 100 % liegen.');
        const rc = r0 + CM / 100 * (rt - r0);
        if (rc - CB / 2 < r0 - 1e-6 || rc + CB / 2 > rt + 1e-6) msg('warn', cl, `Die Fase CB${fmt(CB)} passt bei CM${fmt(CM)} nicht vollständig auf die Schneide von T${tl.nr}.`, 'cbw' + cl);
        const tip = zTop => zTop - CB * k / 2 - (rc - r0) * k;
        const dIn = rc - CB / 2;          // Abstand Bahn ↔ Kante (positiv: Bahn liegt in der Tasche)
        const zTopP = zS;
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
          case 15: case 16: fail(ln, `G${g} (Schwenken der Bearbeitungsebene) ist in dieser Simulationssoftware nicht möglich – die simulierte Maschine hat keinen Schwenkkopf.`); break;
          case 34: case 35: case 36: case 37: case 38: case 39: fail(ln, `G${g} (Konturtaschenzyklus) wird in dieser Version noch nicht unterstützt.`); break;
          case 87: case 88: special.push(g); break;
          case 89: fail(ln, 'G89 (Außengewindefräszyklus) wird in dieser Version noch nicht unterstützt.'); break;
          case 51: msg('info', ln, 'G51 (Nullpunkte setzen) wird übergangen – Nullpunkte bitte in der Nullpunkttabelle eintragen.'); break;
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

      // Nullpunkte / Koordinatentransformation (nicht während der Radiuskorrektur)
      const frameChange = zp !== null || has(50) || has(58) || has(59) || has(66);
      if (frameChange) forceFlush(ln, 'Eine Nullpunktverschiebung');
      if (zp !== null) { st.zp = zp === 53 ? 'G53' : 'G' + zp; st.sh = { x: 0, y: 0, z: 0 }; st.phi = 0; }
      if (has(50)) { st.sh = { x: 0, y: 0, z: 0 }; st.phi = 0; }
      const rotV = (v, deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return { x: c * v.x - s * v.y, y: s * v.x + c * v.y }; };
      if (has(59)) {
        if (motion !== null) fail(ln, 'G59 darf nicht mit einer Wegbedingung im selben Satz stehen.');
        if (st.zp === 'G53') msg('warn', ln, 'G59 ohne einstellbaren Nullpunkt (G54–G57) bezieht sich auf den Maschinennullpunkt.');
        const inc = { x: W.XI || 0, y: W.YI || 0 };
        if (W.X !== undefined || W.Y !== undefined) { inc.x += W.X || 0; inc.y += W.Y || 0; msg('info', ln, 'Hinweis PAL 2020: Nullpunktverschiebung mit XI/YI/ZI (inkrementell) oder XA/YA/ZA (absolut) programmieren.', 'g59old'); }
        const v = rotV({ x: inc.x * st.mx, y: inc.y * st.my }, st.phi);
        const v3 = m3v(st.R, [v.x, v.y, (W.ZI || 0) + (W.Z || 0)]);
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
        { const tl = toolObj(); if (tl && ['drill', 'center', 'tap'].includes(tl.type) && st.comp === 40) msg('warn', ln, `T${tl.nr} ist ein ${TOOLNAME[tl.type]} – Konturen fräst man mit einem Fräser, nicht mit einem Bohrwerkzeug.`, 'cmpt' + ln); }
        st.comp = nc;
      }
      const compSide = st.comp === 40 ? 40 : (mirrored() ? 83 - st.comp : st.comp);

      // ---- Technologie
      if (cycDef === undefined || cycDef !== 84) {
        if (W.F !== undefined) { if (W.F < 0) fail(ln, 'Negativer Vorschub F ist nicht zulässig.'); st.F = W.F; }
      }
      if (W.T !== undefined) {
        if (!Number.isInteger(W.T) || W.T < 0) fail(ln, `T${fmt(W.T)} ist keine gültige Werkzeugnummer.`);
        st.preT = W.T;
        if (!ms.includes(6)) msg('info', ln, `T${W.T} ist vorgewählt. Eingewechselt wird es erst mit M6.`);
      }
      if (W.TR !== undefined) st.TR = W.TR;
      if (W.TL !== undefined) st.TL = W.TL;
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
        st.tool = idx; st.TR = W.TR !== undefined ? W.TR : 0; st.TL = W.TL !== undefined ? W.TL : 0;
      }
      for (const m of ms) {
        if (m === 3) st.spindle = 'M3';
        if (m === 4 && cycDef !== 84) st.spindle = 'M4';
        if (m === 13) { st.spindle = 'M3'; st.coolant = true; }
        if (m === 14) { st.spindle = 'M4'; st.coolant = true; }
        if (m === 8) st.coolant = true;
      }
      if (st.spindle !== 'M5' && rpm() <= 0 && ms.some(m => [3, 4, 13, 14].includes(m))) msg('warn', ln, 'Spindel eingeschaltet, aber keine Drehzahl S programmiert.');
      if (st.spMode === 96 && rpm() >= st.maxRpm - 1e-6 && st.S > 0) msg('warn', ln, `G96: Die Drehzahl wird auf die Höchstdrehzahl ${st.maxRpm} 1/min begrenzt.`, 'maxrpm');

      // ---- Sonderfunktionen
      if (has(4)) {
        if (!(W.U > 0)) fail(ln, 'G4: Verweilzeit U (in Sekunden) fehlt.');
        if (buf.length) buf[buf.length - 1].dwell = (buf[buf.length - 1].dwell || 0) + W.U;
        else addMove('G1', [{ ...st.pos }, { ...st.pos }], 0, ln, { dwell: W.U, label: 'Verweilzeit' });
      }
      if (has(14)) {
        forceFlush(ln, 'G14');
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
      if (motion !== null) st.motion = motion;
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
          if (W.H === 3) msg('info', ln, 'G77 H3: Zwischen den Positionen wird geradlinig verfahren.', 'g77h3');
          for (let j = 0; j < rings; j++) {
            const R = W.R + j * (W.RI || 0);
            for (const a of angs) calls.push({ x: pc.x + R * Math.cos(a * RAD), y: pc.y + R * Math.sin(a * RAD), z: zS, ar: ar + (W.Q === 1 ? a : 0), betweenRet: W.H === 2 });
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
  function cutProfile(tl) {
    const R = tl.D / 2;
    const k = 1 / Math.tan(Math.max(10, Math.min(179, tl.angle || 118)) / 2 * Math.PI / 180);
    switch (tl.type) {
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
      default: return () => 0;
    }
  }

  function toolOutline(tl) {
    const R = tl.D / 2;
    const lc = Math.max(tl.lc, 0.1);
    const L = Math.max(tl.L, lc + 1);
    const k = 1 / Math.tan(Math.max(10, Math.min(179, tl.angle || 118)) / 2 * Math.PI / 180);
    const P = [];
    const add = (r, z, part = 'cut') => P.push({ r, z, part });
    add(0, 0);
    switch (tl.type) {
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
      default:
        add(R, 0); add(R, lc);
    }
    const zc = P[P.length - 1].z;
    const Rs = tl.type === 'face' ? Math.min(R * 0.45, 12) : tl.type === 'chamfer' ? Math.max(Math.min(R * 0.8, R), 2) : tl.type === 'tap' ? R * 0.8 : R;
    const Lt = Math.max(L, zc + 1);
    add(Rs, zc, 'shank'); add(Rs, Lt, 'shank');
    const Rh = Math.max(Rs + 5, 15);
    add(Rh, Lt, 'holder'); add(Rh, Lt + 32, 'holder'); add(0, Lt + 32, 'holder');
    return P;
  }

  /* ---------- Rohteil als Höhenfeld ---------- */
  class Stock {
    constructor(L, B, H, x0, y0, N) {
      this.L = L; this.B = B; this.H = H; this.x0 = x0; this.y0 = y0;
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
      this.o.fill(0); this.m.fill(0);
      this.removed = 0;
      this.dirty = { i0: 0, j0: 0, i1: this.nx - 1, j1: this.ny - 1 };
    }
    markDirty(i0, j0, i1, j1) {
      const d = this.dirty;
      if (!d) this.dirty = { i0, j0, i1, j1 };
      else { d.i0 = Math.min(d.i0, i0); d.j0 = Math.min(d.j0, j0); d.i1 = Math.max(d.i1, i1); d.j1 = Math.max(d.j1, j1); }
    }
    stamp(x, y, z, R, prof, lc, toolId) {
      if (z >= this.H) return 0;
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

  return { run, tokenize, stripComment, cutProfile, toolOutline, Stock, fmt, toWks, ADDR };
})();
if (typeof module !== 'undefined') module.exports = PAL;

