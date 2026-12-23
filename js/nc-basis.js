/* ===== NC-Basis: gemeinsame Grundlage der beiden Interpreter =====
   Fräsen (js/pal-kern.js) und Drehen (js/dreh/kern.js) lesen Programme auf dieselbe Weise und rechnen mit derselben
   Kontur-Geometrie. Änderungen hier wirken in beiden Bereichen.
     fmt, stripComment, zerleger, satz   Text eines Satzes zerlegen und die Wörter ordnen
     MFUNK                               Wirkung der M-Funktionen
     ablauf                              Hauptprogramm, Unterprogramme (G22), Wiederholungen (G23), M17, M30
     geo(A, B, C)                        Geometrie in einer Ebene (Fräsen: x, y mit Zustellachse z – Drehen: z, r)
   Als Funktion abgelegt, damit die Hintergrund-Threads (js/sim/volumen.js) dieselbe Basis laden können. */
const NC_FACTORY = () => {
  const RAD = Math.PI / 180;
  const ABORT = { abort: true };           // Abbruch der Berechnung nach einem Fehler im Programm
  /* Zahl für Meldungen und Anzeigen, Dezimalzeichen nach Einstellung */
  const fmt = (v, d = 3) => (Math.round(v * 10 ** d) / 10 ** d).toString().replace('.', (typeof globalThis !== 'undefined' && globalThis.PAL_DEC) || ',');

  /* ---------- Text eines Satzes ---------- */
  function stripComment(line) {
    let out = '', depth = 0;
    for (const ch of line) {
      if (ch === '(') { depth++; continue; }
      if (ch === ')') { if (depth > 0) depth--; continue; }
      if (depth === 0) { if (ch === ';') break; out += ch; }
    }
    return { code: out, unclosed: depth > 0 };
  }
  /* Zerleger für einen Adressvorrat addr; beispiel und wo erscheinen in den Fehlermeldungen,
     woerter: Schlüsselwörter ohne Zahl (z. B. TURN) */
  function zerleger({ addr, beispiel = 'X10', wo = 'in dieser Version', woerter = [] }) {
    const kw = woerter.length ? new RegExp(`(${woerter.join('|')})(?![A-Z0-9])`, 'y') : null;
    const re = /([A-Z]{1,2})\s*=?\s*([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))?/y;
    return code => {
      const s = code.toUpperCase().replace(/[–−]/g, '-'), words = [];
      let i = 0;
      for (;;) {
        while (i < s.length && /\s/.test(s[i])) i++;
        if (i >= s.length) return { words };
        if (kw) { kw.lastIndex = i; const k = kw.exec(s); if (k) { words.push({ a: k[1], v: 1, wort: true }); i = kw.lastIndex; continue; } }
        re.lastIndex = i;
        const m = re.exec(s);
        if (!m) return { error: `Unverständliches Wort „${s.slice(i).trim().split(/\s+/)[0]}“ – erwartet wird Adressbuchstabe + Zahl, z. B. ${beispiel}.` };
        if (!addr.has(m[1])) return { error: `Unbekannte Adresse „${m[1]}“ – wird ${wo} nicht unterstützt.` };
        words.push({ a: m[1], v: m[2] === undefined ? NaN : parseFloat(m[2].replace(',', '.')), bare: m[2] === undefined });
        i = re.lastIndex;
      }
    };
  }
  /* Wörter eines Satzes ordnen: W = Adressen mit Wert, gs/ms = G- und M-Funktionen, Ns = N-Wörter mit ihrer Stelle.
     nackt(gs, a): Adresse a darf ohne Zahl stehen (z. B. G66 X), mehrM: weitere erlaubte M-Funktionen */
  function satz(words, nackt = () => false, mehrM = []) {
    const W = {}, gs = [], ms = [], Ns = [];
    let gIdx = -1;
    words.forEach((w, i) => {
      if (w.a === 'G') { gs.push(w.v); if (gIdx < 0) gIdx = i; }
      else if (w.a === 'M') ms.push(w.v);
      else if (w.a === 'N') Ns.push({ v: w.v, i });
      else if (W[w.a] !== undefined) throw `Adresse ${w.a} ist im Satz doppelt programmiert.`;
      else W[w.a] = w.v;
    });
    for (const w of words) if (w.bare && !nackt(gs, w.a)) throw `Bei Adresse ${w.a} fehlt der Zahlenwert.`;
    if (Ns.length > 1 && !gs.includes(23) && !gs.includes(22)) throw 'Adresse N ist im Satz doppelt programmiert.';
    for (const g of gs) if (!Number.isInteger(g) || g < 0) throw `G${fmt(g)} ist keine gültige G-Funktion.`;
    for (const m of ms) if (!MFUNK.alle.includes(m) && !mehrM.includes(m)) throw `M${fmt(m)} wird in dieser Version nicht unterstützt.`;
    return { W, gs, ms, Ns, gIdx };
  }

  /* ---------- M-Funktionen ----------
     vor: wirkt vor der Bewegung des Satzes, nach: wirkt am Satzende. spin 3/4/0 (rechts, links, aus), cool ein/aus */
  const MFUNK = {
    vor: { 3: { spin: 3 }, 4: { spin: 4 }, 8: { cool: true }, 13: { spin: 3, cool: true }, 14: { spin: 4, cool: true } },
    nach: { 5: { spin: 0 }, 9: { cool: false }, 15: { spin: 0, cool: false } },
    alle: [0, 1, 2, 3, 4, 5, 6, 8, 9, 13, 14, 15, 17, 30, 60]
  };

  /* Verweilzeit G4 in Sekunden: U mit O1 in Sekunden (Einschaltzustand), mit O2 in Umdrehungen bei der Drehzahl n */
  function verweilzeit(W, n) {
    if (!(W.U > 0)) throw 'G4: Verweilzeit U (in Sekunden) fehlt.';
    if (W.O !== 2) return W.U;
    if (!(n > 0)) throw 'G4 O2: Verweilzeit in Umdrehungen braucht eine Drehzahl S.';
    return W.U * 60 / n;
  }

  /* ---------- Meldungen ----------
     lvl: 'err' | 'warn' | 'info', line: Zeile ab 0 oder null. Gleiche Meldungen (bzw. gleicher key) erscheinen nur einmal. */
  function meldungen() {
    const msgs = [], seen = new Set();
    const msg = (lvl, line, text, key) => {
      const k = key || (lvl + '|' + line + '|' + text);
      if (seen.has(k)) return; seen.add(k);
      msgs.push({ lvl, line, text });
    };
    return { msgs, msg, fail: (line, text) => { msg('err', line, text); throw ABORT; } };
  }

  /* ---------- Programmablauf ----------
     o.satz(ln) führt einen Satz aus und liefert 'end' (M30/M2), 'ret' (M17) oder nichts; o.msg / o.fail melden. */
  function ablauf(lines, o) {
    const subs = {}, headers = [];
    lines.forEach((l, i) => {
      const m = /^\s*%?\s*L\s*(\d+)\s*$/i.exec(stripComment(l).code);
      if (m) { subs[+m[1]] = i + 1; headers.push(i); }
    });
    const ende = from => { const h = headers.find(x => x >= from); return h === undefined ? lines.length : h; };
    const anfang = ln => { let s = 0; for (const h of headers) if (h < ln) s = h + 1; return s; };
    const nr = ln => { const m = /^\s*N\s*(\d+)/i.exec(lines[ln]); return m ? +m[1] : null; };
    let tiefe = 0;
    function lauf(from, to, art, ruf) {
      if (++tiefe > 12) o.fail(ruf, 'Zu tiefe Verschachtelung von Unterprogrammen/Wiederholungen.');
      for (let ln = from; ln < to; ln++) {
        const r = o.satz(ln);
        if (r === 'end') return 'end';
        if (r && r.weiter !== undefined) { ln = r.weiter - 1; continue; }      // Satz hat mehrere Zeilen selbst abgearbeitet
        if (r === 'ret') {
          if (art === 'sub') { tiefe--; return 'ret'; }
          if (art === 'main') o.msg('warn', ln, 'M17 (Unterprogrammende) im Hauptprogramm.');
        }
      }
      if (art === 'sub') o.msg('warn', ruf, 'Unterprogramm endet ohne M17.', 'nom17' + ruf);
      tiefe--;
      return undefined;
    }
    const mal = (n, fn) => { for (let k = 0; k < (n > 0 ? n : 1); k++) if (fn() === 'end') return 'end'; return undefined; };
    /* Zeilen la … lb zu zwei Satznummern im Programmteil s0 … s1 */
    function bereich(ln, rng, s0, s1, was) {
      let la = -1, lb = -1;
      for (let k = s0; k < s1; k++) { const n = nr(k); if (n === rng[0] && la < 0) la = k; if (n === rng[1] && lb < 0) lb = k; }
      if (la < 0 || lb < 0) o.fail(ln, `${was}: Satznummer N${la < 0 ? rng[0] : rng[1]} nicht gefunden.`);
      if (lb < la) o.fail(ln, `${was}: Die Endsatznummer liegt vor der Startsatznummer.`);
      return [la, lb];
    }
    return {
      teilEnde: ln => ende(anfang(ln)),            // erste Zeile hinter dem Programmteil, in dem ln steht
      haupt: () => lauf(0, headers.length ? headers[0] : lines.length, 'main', 0),
      /* G22 L… H…, wahlweise N… N… (nur diese Sätze des Unterprogramms) */
      unterprogramm(ln, W, S) {
        if (!(W.L >= 0)) o.fail(ln, 'G22: Unterprogrammnummer L fehlt.');
        const von = subs[W.L];
        if (von === undefined) o.fail(ln, `Unterprogramm L${W.L} nicht gefunden. Lege es unterhalb des Hauptprogramms mit einer Kopfzeile %L${W.L} an und beende es mit M17.`);
        const rng = S ? S.Ns.filter(n => n.i > S.gIdx).map(n => n.v) : [];
        if (rng.length === 1) o.fail(ln, 'G22: Start- und Endsatznummer angeben, z. B. G22 L10 N20 N50.');
        if (rng.length === 2) { const [la, lb] = bereich(ln, rng, von, ende(von), 'G22'); return mal(W.H, () => lauf(la, lb + 1, 'teil', ln)); }
        return mal(W.H, () => lauf(von, ende(von), 'sub', ln));
      },
      /* G23 N… N… H… – die Satznummern gelten im selben Programmteil (Hauptprogramm bzw. Unterprogramm) */
      wiederholung(ln, S) {
        const rng = S.Ns.filter(n => n.i > S.gIdx).map(n => n.v);
        if (rng.length !== 2) o.fail(ln, 'G23: Start- und Endsatznummer angeben, z. B. G23 N20 N50.');
        const s0 = anfang(ln), [la, lb] = bereich(ln, rng, s0, ende(s0), 'G23');
        if (ln >= la && ln <= lb) o.fail(ln, 'G23 darf sich nicht selbst wiederholen.');
        return mal(S.W.H, () => lauf(la, lb + 1, 'rep', ln));
      }
    };
  }

  /* ---------- Geometrie einer Bearbeitungsebene ----------
     A, B: Achsnamen der Punkte (A nach rechts, B nach oben), C: Zustellachse oder null.
     Konturelement: { type: 'line' | 'arc', s, e, c, R, dir: 2 | 3, full } – Drehsinn G2 im, G3 gegen den Uhrzeigersinn. */
  function geo(A, B, C = null) {
    const P = (a, b) => ({ [A]: a, [B]: b });
    const mitC = (p, h) => { const q = P(p[A], p[B]); if (C) q[C] = h; return q; };
    const sub = (p, q) => P(p[A] - q[A], p[B] - q[B]);
    const add = (p, q) => P(p[A] + q[A], p[B] + q[B]);
    const mul = (p, k) => P(p[A] * k, p[B] * k);
    const len = p => Math.hypot(p[A], p[B]);
    const unit = p => { const l = len(p) || 1; return P(p[A] / l, p[B] / l); };
    const cross = (p, q) => p[A] * q[B] - p[B] * q[A];
    const dot = (p, q) => p[A] * q[A] + p[B] * q[B];
    const dist = (p, q) => Math.hypot(p[A] - q[A], p[B] - q[B]);
    const winkel = (c, p) => Math.atan2(p[B] - c[B], p[A] - c[A]);

    /* Bogenwinkel von a0 nach a1 im Drehsinn dir, 0 < w ≤ 2π */
    function arcSweep(a0, a1, dir) {
      let sw = dir === 2 ? a0 - a1 : a1 - a0;
      while (sw <= 1e-9) sw += 2 * Math.PI;
      while (sw > 2 * Math.PI + 1e-9) sw -= 2 * Math.PI;
      return sw;
    }
    function arcSteps(r, sweep, tol = 0.004) {
      const step = Math.min(Math.PI / 36, r > tol ? 2 * Math.acos(1 - tol / r) : Math.PI / 36);
      return Math.min(3000, Math.max(2, Math.ceil(sweep / step)));
    }
    function geoSweep(g) {
      const a0 = winkel(g.c, g.s), sw = arcSweep(a0, winkel(g.c, g.e), g.dir);
      return { a0, sw: g.full && (sw < 1e-6 || sw > 2 * Math.PI - 1e-6) ? 2 * Math.PI : sw };
    }
    /* Element als Punktfolge */
    function geoPts(g) {
      if (g.type === 'line') return [{ ...g.s }, { ...g.e }];
      const { a0, sw } = geoSweep(g), R = g.R, n = arcSteps(R, sw), sg = g.dir === 2 ? -1 : 1, pts = [];
      for (let k = 0; k <= n; k++) {
        const f = k / n, a = a0 + sg * sw * f, p = P(g.c[A] + R * Math.cos(a), g.c[B] + R * Math.sin(a));
        if (C) p[C] = g.s[C] + (g.e[C] - g.s[C]) * f;
        pts.push(p);
      }
      pts[n] = { ...g.e };
      return pts;
    }
    function tanAt(g, atEnd) {
      if (g.type === 'line') return unit(sub(g.e, g.s));
      const u = unit(sub(atEnd ? g.e : g.s, g.c));
      return g.dir === 3 ? P(-u[B], u[A]) : P(u[B], -u[A]);
    }
    const sideN = (t, side) => (side === 41 ? P(-t[B], t[A]) : P(t[B], -t[A]));   // 41 links, 42 rechts der Bewegung
    const elLen = g => (g.type === 'line' ? dist(g.s, g.e) : g.R * geoSweep(g).sw);

    /* Äquidistante (Versatz) eines Elements */
    function offsetGeo(g, r, side, what) {
      if (g.type === 'line') {
        const n = mul(sideN(tanAt(g), side), r);
        return { ...g, s: { ...g.s, ...add(g.s, n) }, e: { ...g.e, ...add(g.e, n) }, src: g };
      }
      const R2 = g.R + ((side === 41) === (g.dir === 3) ? -r : r);
      if (R2 <= 1e-6) throw `${what}: Der Radius ${fmt(r)} mm ist größer als der Innenradius R${fmt(g.R)} des Kreisbogens.`;
      return { ...g, R: R2, s: { ...g.s, ...add(g.c, mul(unit(sub(g.s, g.c)), R2)) }, e: { ...g.e, ...add(g.c, mul(unit(sub(g.e, g.c)), R2)) }, src: g };
    }
    /* Schnittpunkt zweier Elemente (unendliche Gerade bzw. voller Kreis), der X am nächsten liegt */
    function intersect(o1, o2, X) {
      const cands = [], L = o => ({ p: o.s, d: unit(sub(o.e, o.s)) });
      if (o1.type === 'line' && o2.type === 'line') {
        const a = L(o1), b = L(o2), den = cross(a.d, b.d);
        if (Math.abs(den) < 1e-12) return null;
        cands.push(add(a.p, mul(a.d, cross(sub(b.p, a.p), b.d) / den)));
      } else if (o1.type === 'line' || o2.type === 'line') {
        const l = L(o1.type === 'line' ? o1 : o2), k = o1.type === 'line' ? o2 : o1;
        const f = sub(l.p, k.c), b = dot(f, l.d), disc = b * b - dot(f, f) + k.R * k.R;
        if (disc < -1e-9) return null;
        const sq = Math.sqrt(Math.max(0, disc));
        cands.push(add(l.p, mul(l.d, -b - sq)), add(l.p, mul(l.d, -b + sq)));
      } else {
        const d = dist(o1.c, o2.c);
        if (d < 1e-9 || d > o1.R + o2.R + 1e-9 || d < Math.abs(o1.R - o2.R) - 1e-9) return null;
        const a = (o1.R * o1.R - o2.R * o2.R + d * d) / (2 * d), h = Math.sqrt(Math.max(0, o1.R * o1.R - a * a));
        const u = unit(sub(o2.c, o1.c)), m = add(o1.c, mul(u, a)), n = P(-u[B], u[A]);
        cands.push(add(m, mul(n, h)), add(m, mul(n, -h)));
      }
      return cands.length > 1 && dist(cands[1], X) < dist(cands[0], X) ? cands[1] : cands[0];
    }
    function footOn(g, X) {
      if (g.type === 'line') { const t = tanAt(g); return add(g.s, mul(t, dot(sub(X, g.s), t))); }
      return add(g.c, mul(unit(sub(X, g.c)), g.R));
    }
    function pointAlong(g, fromEnd, w) {
      if (g.type === 'line') { const t = tanAt(g); return fromEnd ? sub(g.e, mul(t, w)) : add(g.s, mul(t, w)); }
      const a = winkel(g.c, fromEnd ? g.e : g.s) + (fromEnd ? -1 : 1) * (g.dir === 3 ? 1 : -1) * w / g.R;
      return P(g.c[A] + g.R * Math.cos(a), g.c[B] + g.R * Math.sin(a));
    }
    /* Ist vom gekürzten Element g noch etwas übrig (gleiche Richtung wie orig)? */
    const gekuerztOk = (g, orig) => (g.type === 'line' ? dot(sub(g.e, g.s), sub(orig.e, orig.s)) > 1e-9 : geoSweep(g).sw <= geoSweep(orig).sw + 1e-6);

    /* Kreisbogen aus den programmierten Angaben.
       s, e: Start- und Endpunkt als [a, b]; W: { c: [a, b] Mittelpunkt, R, O, AO, AS }; geg: [ist a, ist b des Endpunkts angegeben];
       ic: Namen der Mittelpunktadressen für Meldungen. Liefert { ca, cb, r, ea, eb, full } */
    function kreis(s, e, dir, W, geg, ic) {
      const [sa, sb] = s;
      let [ea, eb] = e, ca, cb, R = W.R;
      const hasR = R !== undefined, hasC = !!W.c, n = geg.filter(Boolean).length, name = ic.join('/'), nameA = ic.map(x => x + 'A').join('/');
      if (hasR && hasC) throw `R und ${name} dürfen nicht gemeinsam programmiert werden.`;
      if (hasR && Math.abs(R) < 1e-9) throw 'Radius R0 ist nicht zulässig.';
      if (W.AO !== undefined && !(W.AO > 0 && W.AO <= 360)) throw 'Der Öffnungswinkel AO muss zwischen 0° und 360° liegen.';
      if (W.AO !== undefined && n) throw 'AO und Endpunkt dürfen nicht gemeinsam programmiert werden.';
      if (W.AO !== undefined && !hasC && !(hasR && W.AS !== undefined)) throw `AO (Öffnungswinkel) ist nur zusammen mit dem Mittelpunkt ${name} bzw. ${nameA} oder mit R und AS möglich.`;
      if (W.AS !== undefined) {
        // Anstiegswinkel der Verfahrstrecke: Richtung der Sehne vom Start- zum Endpunkt
        const da = Math.cos(W.AS * RAD), db = Math.sin(W.AS * RAD);
        if (n === 2 || (hasC && n)) throw 'AS (Anstiegswinkel) ist zusätzlich zum Endpunkt überbestimmt.';
        if (n === 1) {
          const k = geg[0] ? (Math.abs(da) < 1e-9 ? NaN : (ea - sa) / da) : (Math.abs(db) < 1e-9 ? NaN : (eb - sb) / db);
          if (!(k > 1e-9)) throw 'AS (Anstiegswinkel) passt nicht zum angegebenen Endpunkt.';
          ea = sa + k * da; eb = sb + k * db;
        } else if (hasC && W.AO === undefined) {
          const k = 2 * ((W.c[0] - sa) * da + (W.c[1] - sb) * db);
          if (!(k > 1e-9)) throw 'AS (Anstiegswinkel) zeigt vom Kreis weg.';
          ea = sa + k * da; eb = sb + k * db;
        } else if (hasR && W.AO !== undefined) {
          const k = 2 * Math.abs(R) * Math.sin(W.AO / 2 * RAD);
          if (!(k > 1e-9)) throw 'Vollkreis mit R ist nicht eindeutig – programmiere den Mittelpunkt mit ' + name + '.';
          ea = sa + k * da; eb = sb + k * db;
          R = W.AO > 180 ? -Math.abs(R) : Math.abs(R);
        } else throw 'AS (Anstiegswinkel) braucht genau eine weitere Angabe: eine Endkoordinate, den Mittelpunkt oder AO mit R.';
      }
      if (hasR) {
        if (W.O === 2) R = -Math.abs(R);                 // O2 bzw. R−: Bogen über 180°
        const chord = Math.hypot(ea - sa, eb - sb);
        if (chord < 1e-6) throw 'Vollkreis mit R ist nicht eindeutig – programmiere den Mittelpunkt mit ' + name + '.';
        if (chord > 2 * Math.abs(R) + 1e-4) throw `Radius R${fmt(Math.abs(R))} ist zu klein: Der Abstand Start–Endpunkt beträgt ${fmt(chord)} mm (mindestens R${fmt(chord / 2)} nötig).`;
        const h = Math.sqrt(Math.max(0, R * R - chord * chord / 4)) * (dir === 2 ? 1 : -1) * (R > 0 ? 1 : -1);
        ca = (sa + ea) / 2 + h * (eb - sb) / chord; cb = (sb + eb) / 2 - h * (ea - sa) / chord;
      } else if (hasC) [ca, cb] = W.c;
      else throw `Kreismittelpunkt fehlt: ${name} (inkremental vom Startpunkt), ${nameA} (absolut) oder R programmieren.`;
      const r = Math.hypot(sa - ca, sb - cb);
      if (r < 1e-6) throw 'Kreisradius ist 0 – Mittelpunkt liegt auf dem Startpunkt.';
      if (W.AO !== undefined && hasC) {
        const a1 = Math.atan2(sb - cb, sa - ca) + (dir === 2 ? -1 : 1) * W.AO * RAD;
        ea = ca + r * Math.cos(a1); eb = cb + r * Math.sin(a1);
      }
      const r1 = Math.hypot(ea - ca, eb - cb);
      if (Math.abs(r - r1) > 0.01) throw `Endpunkt liegt nicht auf dem Kreis: Radius am Start ${fmt(r)} mm, am Ende ${fmt(r1)} mm. ${name} prüfen (inkremental vom Startpunkt).`;
      return { ca, cb, r, ea, eb, full: Math.hypot(ea - sa, eb - sb) < 1e-6 };
    }
    /* Endpunkt einer Geraden aus Länge D und/oder Anstiegswinkel AS; geg wie bei kreis(), namen: Achsnamen für Meldungen */
    function strecke(s, e, D, AS, geg, namen) {
      const n = geg.filter(Boolean).length;
      if (AS === undefined) throw 'Länge D ist nur zusammen mit dem Anstiegswinkel AS eindeutig.';
      if (n === 2) throw `AS zusätzlich zu ${namen.join(' und ')} ist überbestimmt.`;
      const ca = Math.cos(AS * RAD), sa = Math.sin(AS * RAD);
      if (D !== undefined) {
        if (n) throw `D und AS zusätzlich zu ${namen[geg[0] ? 0 : 1]} sind überbestimmt.`;
        return [s[0] + D * ca, s[1] + D * sa];
      }
      if (!n) throw `Beim Anstiegswinkel AS fehlt die Länge D oder eine Endkoordinate (${namen.join(' oder ')}).`;
      if (geg[0]) { if (Math.abs(ca) < 1e-9) throw `AS${fmt(AS)} mit ${namen[0]}-Angabe ist nicht eindeutig – ${namen[1]} angeben.`; return [e[0], s[1] + (e[0] - s[0]) * sa / ca]; }
      if (Math.abs(sa) < 1e-9) throw `AS${fmt(AS)} mit ${namen[1]}-Angabe ist nicht eindeutig – ${namen[0]} angeben.`;
      return [s[0] + (e[1] - s[1]) * ca / sa, e[1]];
    }

    /* RN: Verrundung (+) bzw. Fase (−) zwischen e1 und e2. Kürzt beide Elemente und liefert das Übergangselement */
    function uebergang(e1, e2) {
      const rn = e1.rn, t1 = tanAt(e1, true), t2 = tanAt(e2, false), cr = cross(t1, t2), h = C ? e1.e[C] : 0;
      const neu = { ...e1, s: null, e: null, rn: 0, stops: [], dwell: 0, uebergang: true };
      if (rn > 0) {
        const side = cr > 0 ? 41 : 42, X = intersect(offsetGeo(e1, rn, side, 'RN'), offsetGeo(e2, rn, side, 'RN'), e1.e);
        if (!X) throw `Verrundung RN${fmt(rn)} ist nicht möglich.`;
        const T1 = mitC(footOn(e1, X), h), T2 = mitC(footOn(e2, X), h);
        if (!gekuerztOk({ ...e1, e: T1 }, e1)) throw `Verrundung RN${fmt(rn)} ist zu groß für das Element.`;
        if (!gekuerztOk({ ...e2, s: T2 }, e2)) throw `Verrundung RN${fmt(rn)} ist zu groß für das folgende Element.`;
        e1.e = T1; e2.s = T2;
        Object.assign(neu, { type: 'arc', kind: cr > 0 ? 'G3' : 'G2', c: X, R: rn, dir: cr > 0 ? 3 : 2, full: false });
      } else {
        const w = -rn;
        if (w >= elLen(e1) - 1e-6 || w >= elLen(e2) - 1e-6) throw `Fase RN-${fmt(w)} ist länger als ein angrenzendes Element.`;
        const T1 = mitC(pointAlong(e1, true, w), h), T2 = mitC(pointAlong(e2, false, w), h);
        e1.e = T1; e2.s = T2;
        Object.assign(neu, { type: 'line', kind: 'G1' });
      }
      neu.s = { ...e1.e }; neu.e = { ...e2.s };
      return neu;
    }
    /* Fasen und Rundungen eines Konturzugs ausführen. zu: geschlossene Kontur (Ecke zwischen letztem und erstem Element) */
    function uebergaenge(list, { zu = false, msg, fail, sperre = () => false }) {
      const out = [], n = list.length;
      list.forEach((e1, i) => {
        out.push(e1);
        if (!e1.rn) return;
        const e2 = zu && n > 1 ? list[(i + 1) % n] : list[i + 1];
        if (!e2 || elLen(e2) < 1e-9 || elLen(e1) < 1e-9 || e1.kind === 'G0' || e2.kind === 'G0') { msg('warn', e1.line, 'RN wird ignoriert: Es folgt kein passendes Konturelement.'); return; }
        if (sperre(e1, i)) { msg('warn', e1.line, 'RN im Anfahrsatz wird ignoriert.'); return; }
        if (Math.abs(cross(tanAt(e1, true), tanAt(e2, false))) < 1e-7) { msg('warn', e1.line, 'RN wird ignoriert: Die Elemente gehen tangential ineinander über.'); return; }
        try { out.push(uebergang(e1, e2)); } catch (er) { if (typeof er !== 'string') throw er; fail(e1.line, er); }
      });
      return out;
    }

    /* ---------- Konturpuffer: Übergänge (RN), Radiuskorrektur G41/G42, tangentiales An- und Abfahren G45–G47 ----------
       Elemente tragen: kind, line, snap (Zustand), feed, comp (40/41/42), rn, stops, dwell, approach / depart { g, DL, RR, WV, O }.
       o.emit(g, off)   Element verfahren; off = Lage des korrigierten Punkts zum Bezugspunkt (Drehen: Schneidenmittelpunkt)
       o.radius(act)    Korrekturradius, o.versatz(act) Verschiebung dazu, o.kontur(k) programmierte Kontur (für die Anzeige)
       o.setPos(p)      Position nach dem Abfahren, o.halt(ln) programmierter Halt, o.pruefe(e) weitere Prüfungen
       o.name           Name der Korrektur in Meldungen, o.warten: letztes Element zurückhalten (Drehen: G85 ändert es noch) */
    function kontur(o) {
      const NULL = P(0, 0), { msg, fail } = o;
      let buf = [];
      const verschieben = (p, v) => (v === NULL ? { ...p } : { ...p, ...add(p, v) });
      function push(el, comp) {
        const p = buf[buf.length - 1];
        if (comp === 40 && o.warten && p && p.comp === 40 && !p.rn) flush();
        const nachKorrektur = buf.some(e => e.comp !== 40);
        buf.push(el);
        if (comp === 40 && !el.rn && (!o.warten || nachKorrektur)) flush();
      }
      let abgewaehlt = false;
      function flush() {
        if (!buf.length) return;
        const list = buf; buf = [];
        const sperre = (e, i) => e.approach || (e.comp !== 40 && (i === 0 ? !e.contour : list[i - 1].comp === 40));
        const out = uebergaenge(list, { msg, fail, sperre });
        for (let i = 0; i < out.length;) {
          if (out[i].comp === 40) { o.emit(out[i], NULL); i++; continue; }
          let j = i; while (j < out.length && out[j].comp !== 40) j++;
          compRegion(out.slice(i, j), out[j] || null);
          i = j + 1;
        }
      }
      function compRegion(reg, dep) {
        const act = reg[0], side = act.comp, r = o.radius(act), off = (o.versatz && o.versatz(act)) || NULL;
        const emit = g => o.emit(g, off), start = verschieben(act.s, off);
        for (const e of reg) {
          if (e.comp !== side) fail(e.line, 'Wechsel zwischen G41 und G42 ist nur über G40 möglich.');
          if (o.pruefe) o.pruefe(e);
        }
        const contour = reg.slice(1), els = contour.filter(e => elLen(e) > 1e-9);
        o.kontur({ side, r, line: act.line, els: els.map(e => ({ line: e.line, pts: geoPts(e), frei: e.frei })) });
        const offs = new Map(), corners = new Map();
        for (const e of els) { try { offs.set(e, offsetGeo(e, r, side, 'Radiuskorrektur')); } catch (er) { fail(e.line, String(er)); } }
        for (let k = 0; k < els.length - 1; k++) {
          const e1 = els[k], e2 = els[k + 1], o1 = offs.get(e1), o2 = offs.get(e2);
          if (dist(o1.e, o2.s) < 1e-6) continue;
          const cr = cross(tanAt(e1, true), tanAt(e2, false));
          if (side === 41 ? cr < 1e-9 : cr > -1e-9) {   // Außenecke: Kreisbogen um den Eckpunkt
            const dir = side === 41 ? 2 : 3;
            corners.set(e1, { type: 'arc', kind: 'G' + dir, s: { ...o1.e }, e: mitC(o2.s, C && o1.e[C]), c: P(e1.e[A], e1.e[B]), R: r, dir, full: false, feed: e2.feed, line: e2.line, snap: e2.snap, stops: [] });
          } else {
            const X = intersect(o1, o2, e1.e);
            if (!X) fail(e2.line, `Konturverletzung: Der ${o.radiusName} ${fmt(r)} mm passt nicht in den Übergang (Zeile ${e1.line + 1} → ${e2.line + 1}).`);
            o1.e = { ...o1.e, ...X }; o2.s = { ...o2.s, ...X };
          }
        }
        for (const e of els) if (r > 0 && !gekuerztOk(offs.get(e), e)) fail(e.line, `Konturverletzung: Element ist für den ${o.radiusName} ${fmt(r)} mm zu kurz – das Werkzeug würde die Kontur beschädigen.`);
        // Anfahren: auf den Anfang der korrigierten Bahn, ohne Kontur senkrecht zur Anfahrrichtung versetzt
        const first = els[0], h0 = C && act.e[C];
        let cur;
        if (first) {
          const Q = offs.get(first).s, t = tanAt(first, false);
          if (act.approach) approachPath(act, Q, t, sideN(t, side), side, start, h0, emit);
          else emit({ ...act, type: 'line', s: start, e: mitC(Q, h0) });
          cur = mitC(Q, h0);
        } else {
          const n = elLen(act) > 1e-9 ? mul(sideN(tanAt(act), side), r) : NULL;
          cur = verschieben(act.e, n);
          emit({ ...act, type: 'line', s: start, e: { ...cur } });
        }
        for (const e of contour) {
          if (elLen(e) <= 1e-9) {                        // nur Zustellung
            if (C) { const q = mitC(cur, e.e[C]); emit({ ...e, type: 'line', s: { ...cur }, e: q }); cur = q; }
            continue;
          }
          const k = offs.get(e), g = C ? { ...k, s: mitC(k.s, e.s[C]), e: mitC(k.e, e.e[C]) } : k;
          if (dist(cur, g.s) > 1e-6) emit({ ...e, type: 'line', kind: 'G1', s: { ...cur }, e: { ...g.s } });
          emit(g); cur = { ...g.e };
          const c = corners.get(e);
          if (c) { c.s = { ...cur }; c.e = mitC(c.e, C && cur[C]); emit(c); cur = { ...c.e }; }
        }
        // Abfahren
        if (!dep) { if (!abgewaehlt) msg('warn', reg[reg.length - 1].line, `Die ${o.name} wird nicht mit G40 abgewählt.`, 'noG40'); o.setPos(sub2(cur, off)); return; }
        const last = els[els.length - 1];
        if (dep.depart && last) { const t = tanAt(last, true); departPath(dep, cur, t, sideN(t, side), side, emit, off); }
        else emit({ ...dep, type: 'line', s: { ...cur }, e: verschieben(dep.e, off) });   // o.setPos nicht nötig: programmierter Punkt
      }
      const sub2 = (p, v) => (v === NULL ? { ...p } : { ...p, ...sub(p, v) });

      const tangential = (a, was, ln) => {
        if (a.g === 45 ? !(a.DL > 0) : !(a.RR > 0)) fail(ln, a.g === 45 ? `G45: Länge DL der ${was}bewegung fehlt.` : `G${a.g}: Radius RR fehlt.`);
      };
      function approachPath(act, Q, t, n, side, p0, hT, emit) {
        const a = act.approach, feed = act.feed, ln = act.line;
        tangential(a, 'Anfahr', ln);
        let S, g = { type: 'line', kind: 'G1' };
        if (a.g === 45) S = sub(Q, mul(t, a.DL));
        else {
          const M = add(Q, mul(n, a.RR));
          S = a.g === 46 ? sub(M, mul(t, a.RR)) : add(Q, mul(n, 2 * a.RR));
          g = { type: 'arc', kind: side === 41 ? 'G3' : 'G2', c: M, R: a.RR, dir: side === 41 ? 3 : 2, full: false };
        }
        const base = { line: ln, snap: act.snap, feed, comp: act.comp, stops: [] };
        let cur = { ...p0 };
        const go = (kind, to, f) => { emit({ ...base, type: 'line', kind, s: { ...cur }, e: { ...to }, feed: f }); cur = { ...to }; };
        if (C) {
          const hWV = a.WV !== undefined ? a.WV : null, hV = hWV !== null ? Math.max(p0[C], hWV) : p0[C];
          if (cur[C] < hV - 1e-9) go('G0', mitC(cur, hV));
          go(act.kind === 'G1' && a.WV === undefined && Math.abs(cur[C] - hT) < 1e-9 ? 'G1' : 'G0', mitC(S, hV));      // steht der Fräser schon auf Tiefe: im Vorschub
          if (hWV !== null && hV > hWV + 1e-9) go('G0', mitC(S, hWV));
          if (a.O !== 2 && Math.abs(cur[C] - hT) > 1e-9) go('G1', mitC(S, hT), act.E || feed);
        } else go('G0', S);
        emit({ ...base, ...g, s: { ...cur }, e: mitC(Q, hT) });
        for (const s of act.stops || []) o.halt(s);
      }
      function departPath(dep, E, t, n, side, emit, off) {
        const a = dep.depart, ln = dep.line;
        tangential(a, 'Abfahr', ln);
        let F, g = { type: 'line', kind: 'G1' };
        if (a.g === 45) F = add(E, mul(t, a.DL));
        else {
          const M = add(E, mul(n, a.RR));
          F = a.g === 46 ? add(M, mul(t, a.RR)) : add(E, mul(n, 2 * a.RR));
          g = { type: 'arc', kind: side === 41 ? 'G3' : 'G2', c: M, R: a.RR, dir: side === 41 ? 3 : 2, full: false };
        }
        const base = { line: ln, snap: dep.snap, feed: dep.feed, comp: 40, stops: [] };
        const hUp = C ? (a.WV !== undefined ? a.WV : (dep.zGiven ? dep.e[C] : null)) : null, schraeg = a.O === 2 && hUp !== null;
        let end = mitC(F, schraeg ? hUp : C && E[C]);
        emit({ ...base, ...g, s: { ...E }, e: { ...end } });
        if (!schraeg && hUp !== null && hUp > E[C] + 1e-9) { const q = mitC(F, hUp); emit({ ...base, type: 'line', kind: 'G0', s: end, e: { ...q } }); end = q; }
        o.setPos(sub2(end, off));
        for (const s of dep.stops || []) o.halt(s);
      }
      return {
        push, flush,
        leer: () => !buf.length,
        letztes: () => buf[buf.length - 1],
        korrigiert: () => buf.some(e => e.comp !== 40),
        /* vor Befehlen, die keine offene Korrektur erlauben */
        abschliessen(comp, ln, what) {
          if (comp !== 40) fail(ln, `${what} ist bei aktiver ${o.name} nicht erlaubt – vorher G40 programmieren.`);
          abgewaehlt = true; try { flush(); } finally { abgewaehlt = false; }      // G40 stand ohne Weg im Satz davor
        },
        /* nach einem Fehler: so viel wie möglich der bis dahin programmierten Bahn zeigen */
        rest() {
          const list = buf;
          try { flush(); } catch (e) {
            buf = list.filter(x => x.comp === 40 && !x.rn);
            try { flush(); } catch (e2) { buf = []; }
          }
        }
      };
    }
    return { P, mitC, sub, add, mul, len, unit, cross, dot, dist, arcSweep, arcSteps, geoSweep, geoPts, tanAt, sideN, elLen, offsetGeo, intersect, footOn, pointAlong, gekuerztOk, kreis, strecke, uebergang, uebergaenge, kontur };
  }

  return { RAD, ABORT, fmt, stripComment, zerleger, satz, MFUNK, verweilzeit, meldungen, ablauf, geo };
};
const NC = NC_FACTORY();
if (typeof module !== 'undefined') { globalThis.NC = NC; module.exports = NC; }
