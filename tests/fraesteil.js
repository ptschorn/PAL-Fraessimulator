/* Hilfe für die Tests: Fräsprogramm rechnen und das Werkstück als Höhenfeld liefern.
   const T = require('./fraesteil'); const t = T.mill(code [, { N, tools }]); t.z(x, y) → Höhe über der Rohteiloberkante (≤ 0) */
const path = require('path');
const js = f => path.join(__dirname, '..', 'js', f);
const PAL = global.PAL = global.PAL || require(js('pal-kern.js'));
const { EXAMPLES } = require(js('beispiele.js'));
const MO = { x: -110, y: -45, z: -12 };
const ti = p => ({ x: p.x + MO.x, y: p.y + MO.y, z: p.z + MO.z });
const setup = EXAMPLES.find(e => e.id === 'vorlage').setup;
const zero = {}; for (const k in setup.zero) zero[k] = ti(setup.zero[k]);
const cfg = { tools: setup.tools, zero, rapid: setup.machine.rapid, tcp: ti(setup.machine.tcp), maxRpm: setup.machine.maxRpm, mo: MO };
const run = (c, o = {}) => PAL.run(c, { ...cfg, ...o });
function mill(code, o = {}) {
  const tools = o.tools || cfg.tools, r = run(code, { tools }), S0 = o.stock || setup.stock;
  const st = new PAL.Stock(S0.L, S0.B, S0.H, 0, 0, o.N || 400), W = zero.G54, flags = new Set();
  const step = Math.min(st.cx, st.cy) * 0.5, prof = tools.map(t => PAL.cutProfile(t));
  for (const m of r.moves) {
    const tl = tools[m.tool]; if (!tl) continue;
    const R = PAL.cutR(tl), uc = PAL.undercut(tl);
    let f = 0;
    for (let k = 1; k < m.pts.length; k++) {
      const a = m.pts[k - 1], b = m.pts[k], L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(L / step));
      for (let i = 0; i <= n; i++) f |= st.stamp(a.x + (b.x - a.x) * i / n - W.x, a.y + (b.y - a.y) * i / n - W.y, a.z + (b.z - a.z) * i / n - W.z + S0.H, R, prof[m.tool], tl.lc, m.tool + 1, uc);
    }
    if (f & 1 && (m.kind === 'G0' || m.kind === 'WZW')) flags.add('Eilgang im Material, Zeile ' + (m.line + 1));
    if (f & 1 && m.spindle === 'M5') flags.add('Spindel steht, Zeile ' + (m.line + 1));
  }
  const z = (x, y) => { const i = Math.min(st.nx - 1, Math.max(0, Math.floor(x / st.cx))), j = Math.min(st.ny - 1, Math.max(0, Math.floor(y / st.cy))); return st.h[(j * st.nx + i) * 2] - S0.H; };
  return { r, st, z, flags: [...flags], L: S0.L, B: S0.B, H: S0.H, bad: r.msgs.filter(m => m.lvl === 'err' || m.lvl === 'warn') };
}
/* Sollgeometrie f(x, y) → Höhe; Stellen dichter als rand an einer Kante der Sollgeometrie bleiben unberücksichtigt */
function compare(t, f, { rand = 0.35, tol = 0.03, step = 0.5 } = {}) {
  let n = 0, bad = 0, worst = null;
  for (let y = step / 2; y < t.B; y += step) for (let x = step / 2; x < t.L; x += step) {
    const e = f(x, y);
    let edge = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) if (Math.abs(f(x + dx * rand, y + dy * rand) - e) > 0.3) { edge = true; break; }
    if (edge) continue;
    n++;
    const z = t.z(x, y), d = z - e;
    if (Math.abs(d) > tol) { bad++; if (!worst || Math.abs(d) > Math.abs(worst.d)) worst = { x, y, ist: +z.toFixed(3), soll: +e.toFixed(3), d }; }
  }
  return { n, bad, worst };
}
/* Fertigteil wie „Bauteil berechnen“ (js/fertigteil.js mit Manifold): t aus mill() → { z(x, y), volumen } von oben gesehen */
const FT = require(js('fertigteil.js'));
let wasm = null;
async function fertigteil(t, tools = cfg.tools) {
  if (!wasm) {
    globalThis.self = globalThis;
    const M = require(js('lib/manifold.js'));
    wasm = await (globalThis.ManifoldModule || M)({ wasmBinary: Buffer.from(globalThis.MANIFOLD_WASM_B64, 'base64') });
    wasm.setup();
  }
  const W = zero.G54, stock = { x0: W.x, y0: W.y, L: t.L, B: t.B, H: t.H };
  const moves = t.r.moves.map(m => ({ ...m, pts: m.pts.map(p => ({ x: p.x, y: p.y, z: p.z - W.z + t.H })) }));
  const m = FT.build(wasm, { moves, tools, stock, outline: PAL.toolOutline }), P = m.pos, c = 0.25, nx = Math.round(t.L / c), ny = Math.round(t.B / c), h = new Float32Array(nx * ny).fill(-t.H);
  for (let k = 0; k < m.tri.length; k += 3) {
    const [a, b, d] = [0, 1, 2].map(q => { const v = m.tri[k + q] * 3; return [(P[v] - W.x) / c - 0.5, (P[v + 1] - W.y) / c - 0.5, P[v + 2] - t.H]; });
    const D = (b[1] - d[1]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[1] - d[1]); if (Math.abs(D) < 1e-9) continue;
    const i0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], d[0]))), i1 = Math.min(nx - 1, Math.floor(Math.max(a[0], b[0], d[0]))), j0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], d[1]))), j1 = Math.min(ny - 1, Math.floor(Math.max(a[1], b[1], d[1])));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const u = ((b[1] - d[1]) * (i - d[0]) + (d[0] - b[0]) * (j - d[1])) / D, v = ((d[1] - a[1]) * (i - d[0]) + (a[0] - d[0]) * (j - d[1])) / D;
      if (u < -1e-7 || v < -1e-7 || u + v > 1 + 1e-7) continue;
      const z = u * a[2] + v * b[2] + (1 - u - v) * d[2]; if (z > h[j * nx + i]) h[j * nx + i] = z;
    }
  }
  return { ...t, volumen: m.volume, z: (x, y) => h[Math.min(ny - 1, Math.max(0, Math.floor(y / c))) * nx + Math.min(nx - 1, Math.max(0, Math.floor(x / c)))] };
}
module.exports = { PAL, cfg, run, mill, compare, fertigteil, setup, W0: zero.G54 };
