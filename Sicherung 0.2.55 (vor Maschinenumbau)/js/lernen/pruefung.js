/* ===== Lernmodus: Übungen auswerten ===== */
const LCHECK = (() => {
  const clean = s => s.split('\n').map(l => l.replace(/\(.*?\)/g, '').replace(/;.*$/, '')).join('\n').toUpperCase();
  const trimNl = s => (s || '').replace(/^\n+|\n+$/g, '');
  const assemble = (task, ans) => [trimNl(task.ctx), ans.trim(), trimNl(task.post)].filter(s => s !== '').join('\n');
  const ansRange = (task, ans) => {
    const a = trimNl(task.ctx) ? trimNl(task.ctx).split('\n').length : 0, n = ans.trim() ? ans.trim().split('\n').length : 0;
    return [a, a + n - 1];
  };
  /* Bahn als Punktfolge (ohne Werkzeugwechsel), gleichmäßig über die Länge abgetastet */
  function sample(res, N) {
    const pts = [], kinds = [];
    for (const m of res.moves) {
      if (m.kind === 'WZW') continue;
      const k = m.kind === 'G0' ? 'r' : 'f';
      for (const p of m.pts) { pts.push(p); kinds.push(k); }
    }
    if (pts.length < 2) return { L: 0, s: pts.map((p, i) => ({ p, k: kinds[i] })) };
    const cl = [0];
    for (let i = 1; i < pts.length; i++) cl.push(cl[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z));
    const L = cl[cl.length - 1], s = [];
    let j = 1;
    for (let i = 0; i <= N; i++) {
      const u = L * i / N;
      while (j < pts.length - 1 && cl[j] < u) j++;
      const a = pts[j - 1], b = pts[j], d = cl[j] - cl[j - 1], f = d > 1e-12 ? (u - cl[j - 1]) / d : 1;
      s.push({ p: { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f }, k: kinds[j] });
    }
    return { L, s };
  }
  const dwell = res => res.moves.filter(m => m.label === 'Verweilzeit').reduce((a, m) => a + m.dur, 0);
  const lastMove = res => { const mv = res.moves.filter(m => m.kind !== 'WZW'); return mv[mv.length - 1]; };
  const STATE = {
    F: m => m.F, n: m => Math.round(m.n), tool: m => m.tool, spindle: m => m.spindle, coolant: m => !!m.coolant,
    feedMode: m => m.feedMode, spMode: m => m.spMode
  };
  const STATE_TXT = { F: 'Vorschub F', n: 'Drehzahl', tool: 'Werkzeug', spindle: 'Spindel', coolant: 'Kühlmittel', feedMode: 'Vorschubart (G94/G95)', spMode: 'Drehzahlart (G96/G97)' };

  /* fmtP: Punkt im aktuellen Werkstückkoordinatensystem als Text */
  function compare(task, ans, run, fmtP) {
    const out = { ok: false, errs: [], hint: null };
    const a = ans.trim();
    if (!a) { out.errs.push('Noch keine Eingabe.'); return out; }
    const code = assemble(task, ans), sol = assemble(task, task.sol);
    const rS = run(code), rL = run(sol);
    out.res = rS; out.solRes = rL;
    const [l0, l1] = ansRange(task, ans);
    const errs = rS.msgs.filter(m => m.lvl === 'err');
    if (errs.length) {
      const e = errs[0], inAns = e.line >= l0 && e.line <= l1;
      out.errs.push((inAns ? 'Fehler in deiner Eingabe: ' : `Fehler in Zeile ${e.line + 1}: `) + e.text);
      return out;
    }
    const txt = clean(a);
    for (const [re, msg] of task.need || []) if (!new RegExp(re).test(txt)) out.errs.push(msg);
    // Bahn vergleichen
    const A = sample(rS, 400), B = sample(rL, 400);
    let pathOk = Math.abs(A.L - B.L) < 0.05 + B.L * 1e-4;
    if (pathOk) {
      let bad = 0;
      for (let i = 0; i < B.s.length && pathOk; i++) {
        const p = A.s[i], q = B.s[i];
        if (!p || Math.hypot(p.p.x - q.p.x, p.p.y - q.p.y, p.p.z - q.p.z) > 0.05) pathOk = false;
        else if (p.k !== q.k) bad++;
      }
      if (bad > B.s.length * 0.03) { pathOk = false; out.kindErr = true; }
    }
    if (!pathOk) {
      // erste abweichende Endposition eines Satzes aus der Eingabe suchen
      const ends = (r, task2) => r.moves.filter(m => m.kind !== 'WZW').map(m => ({ line: m.line, kind: m.kind, p: m.pts[m.pts.length - 1], m }));
      const eS = ends(rS), eL = ends(rL);
      let msg = out.kindErr ? 'Die Bahn stimmt, aber die Bewegungsart nicht (Eilgang G0 statt Vorschub oder umgekehrt).' : 'Die Werkzeugbahn weicht von der Lösung ab.';
      for (let i = 0; i < Math.max(eS.length, eL.length); i++) {
        const s = eS[i], l = eL[i];
        if (!s || !l) { msg += s ? ' Dein Programm fährt mehr Bewegungen als nötig.' : ' Deinem Programm fehlen Bewegungen.'; break; }
        if (Math.hypot(s.p.x - l.p.x, s.p.y - l.p.y, s.p.z - l.p.z) > 0.05 || (s.kind === 'G0') !== (l.kind === 'G0')) {
          msg += ` Dein Programm fährt nach ${fmtP(s.m, s.p)}${s.kind === 'G0' ? ' (Eilgang)' : ''}, erwartet wird ${fmtP(l.m, l.p)}${l.kind === 'G0' ? ' (Eilgang)' : ''}.`;
          break;
        }
      }
      out.errs.push(msg);
    }
    // Zustände
    for (const f of task.state || []) {
      if (f === 'dwell') { if (Math.abs(dwell(rS) - dwell(rL)) > 0.01) out.errs.push(`Verweilzeit: ${dwell(rS).toFixed(2).replace('.', ',')} s statt ${dwell(rL).toFixed(2).replace('.', ',')} s.`); continue; }
      if (f === 'stops') { if (rS.stops.length !== rL.stops.length) out.errs.push(rS.stops.length ? 'Zu viele programmierte Halte.' : 'Das Programm hält nicht an. M1 wird übergangen – gefragt ist ein Halt, der immer wirkt.'); continue; }
      const ms = lastMove(rS), ml = lastMove(rL);
      if (!ms || !ml) continue;
      const vs = STATE[f](ms), vl = STATE[f](ml);
      if (vs !== vl) out.errs.push(`${STATE_TXT[f]} stimmt nicht.`);
    }
    out.ok = !out.errs.length;
    return out;
  }

  /* ---------- Werkstückvergleich für Projektaufgaben ----------
     Das fertige Werkstück wird als Tiefenkarte (Raster 0,5 mm) berechnet. Verglichen wird das Ergebnis,
     nicht der Weg: andere Anfahrwege, Zustellungen oder Reihenfolgen sind erlaubt. */
  function depthMap(res, o) {
    const cell = o.cell || 0.5, nx = Math.round(o.L / cell), ny = Math.round(o.B / cell);
    const z = new Float32Array(nx * ny);
    const stamps = {};
    const stampOf = r => {
      const k = r.toFixed(3); if (stamps[k]) return stamps[k];
      const R = Math.ceil(r / cell) + 1, out = [];
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (Math.hypot(i * cell, j * cell) <= r + 1e-9) out.push([i, j]);
      return (stamps[k] = out);
    };
    const rapid = [], idle = [];
    for (const m of res.moves) {
      if (m.kind === 'WZW' || m.tool < 0) continue;
      const tl = o.tools[m.tool]; if (!tl) continue;
      const st = stampOf(tl.D / 2);
      for (let k = 1; k < m.pts.length; k++) {
        const a = o.toW(m.pts[k - 1]), b = o.toW(m.pts[k]);
        if (a.z >= -1e-3 && b.z >= -1e-3) continue;
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 0.25));
        for (let s = 0; s <= n; s++) {
          const f = s / n, px = a.x + (b.x - a.x) * f, py = a.y + (b.y - a.y) * f, pz = Math.max(a.z + (b.z - a.z) * f, -o.H);
          if (pz >= -1e-3) continue;
          const ci = Math.round(px / cell - 0.5), cj = Math.round(py / cell - 0.5);
          let hit = false;
          for (const [i, j] of st) {
            const x = ci + i, y = cj + j;
            if (x < 0 || y < 0 || x >= nx || y >= ny) continue;
            const c = y * nx + x;
            if (z[c] > pz + 0.05) { hit = true; z[c] = pz; }
          }
          if (hit && m.kind === 'G0') rapid.push(m.line);
          if (hit && m.spindle === 'M5') idle.push(m.line);
        }
      }
    }
    return { z, nx, ny, cell, rapid: [...new Set(rapid)], idle: [...new Set(idle)] };
  }
  function compareCut(task, ans, run, o) {
    const out = { ok: false, errs: [] };
    const a = ans.trim();
    if (!a) { out.errs.push('Noch keine Eingabe.'); return out; }
    const code = assemble(task, ans), sol = assemble(task, task.sol);
    const rS = run(code), rL = run(sol);
    out.res = rS; out.solRes = rL;
    const [l0, l1] = ansRange(task, ans);
    const e = rS.msgs.find(m => m.lvl === 'err');
    if (e) { out.errs.push((e.line >= l0 && e.line <= l1 ? `Fehler in Zeile ${e.line + 1} (deine Eingabe): ` : `Fehler in Zeile ${e.line + 1}: `) + e.text); return out; }
    const txt = clean(a);
    for (const [re, msg] of task.need || []) if (!new RegExp(re).test(txt)) out.errs.push(msg);
    const A = depthMap(rS, o), B = o.solMap || depthMap(rL, o);
    out.map = A; out.solMap = B;
    if (A.rapid.length) out.errs.push(`Eilgang im Material in Zeile ${A.rapid.map(l => l + 1).join(', ')} – zerspant wird nur mit G1, G2, G3 oder in Zyklen.`);
    if (A.idle.length) out.errs.push(`Zerspanen bei stehender Spindel in Zeile ${A.idle.map(l => l + 1).join(', ')} – vorher M3 programmieren.`);
    const over = [], under = [];
    let cut = 0;
    for (let c = 0; c < B.z.length; c++) {
      if (B.z[c] < -0.01) cut++;
      const d = A.z[c] - B.z[c];
      if (d < -0.05) over.push([c, -d]); else if (d > 0.05) under.push([c, d]);
    }
    const tol = Math.max(10, cut * 0.0012);
    out.diff = { over: over.length, under: under.length, cut, tol };
    const box = list => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, dm = 0;
      for (const [c, d] of list) { const x = (c % A.nx + 0.5) * A.cell, y = (Math.floor(c / A.nx) + 0.5) * A.cell; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); dm = Math.max(dm, d); }
      const r = v => Math.round(v).toString();
      return { t: `X ${r(x0)}–${r(x1)}, Y ${r(y0)}–${r(y1)}`, d: dm.toFixed(1).replace('.', ',') };
    };
    if (over.length > tol) { const b = box(over); out.errs.push(`Zu viel Material abgetragen im Bereich ${b.t} (bis ${b.d} mm zu tief).`); }
    if (under.length > tol) { const b = box(under); out.errs.push(`Hier fehlt noch Bearbeitung: Bereich ${b.t} (bis ${b.d} mm zu flach oder gar nicht gefräst).`); }
    out.ok = !out.errs.length;
    return out;
  }
  return { compare, compareCut, depthMap, assemble, ansRange, sample, trimNl };
})();
if (typeof module !== 'undefined') module.exports = LCHECK;
