/* ===== CNC-Lab Drehen: Ansichten =====
   2D: Halbschnitt in der (z, r)-Ebene (Canvas 2D), oben das Werkstück mit Werkzeug, unten gespiegelt.
   3D: Rotationskörper im Futter (WebGL2), wahlweise im Halbschnitt.
   Die App übergibt die Szene in DVIEW.scene und ruft DVIEW.draw(). */
const DVIEW = (() => {
  'use strict';
  const COL = { G0: '#e6474d', G1: '#12b887', G2: '#4dabf7', G3: '#8c80fa', G33: '#f08c3a', contour: '#f5b700' };
  const scene = {
    grid: null, stock: null, tools: {}, tool: 0, P: { z: 0, r: 0 }, moves: [], upto: 0, contours: [], wz: 0, spin: 0, sp: 0,
    fr: null, lage: null,          // angetriebenes Werkzeug: Bearbeitungsebene und Punkt [x, y, z] darin (js/dreh/kern.js, m.fr)
    opt: { path: true, contour: true, mirror: true, chuck: true, holder: true, cut: false, part: false, measure: false, machine: true, cabin: 'auto' },
    home: { z: 219, r: 80 }        // Werkzeugwechselpunkt (Maschine)
  };
  let mode = '2d', c2, c3, dpr = 1;
  const v2 = { s: 4, ox: 100, oy: 200, fitted: false };

  /* =================== 2D =================== */
  let masse = '';
  /* Halbschnitte als Bild: [0] oben (Drehlage 0°), [1] unten (180°) – nur mit Fräsungen verschieden */
  let bilder = null, imgVer = -1, imgGrid = null, gefraest = 0, spaeter = false;
  const neuBild = g => { const c = document.createElement('canvas'); c.width = g.nz; c.height = g.nr; const x = c.getContext('2d'); return { c, x, d: x.createImageData(g.nz, g.nr) }; };
  /* Gefrästes nachzurechnen kostet Zeit: beim Ablauf höchstens alle ms Millisekunden */
  const warten = (seit, ms) => { if (scene.laeuft && performance.now() - seit < ms) { spaeter = true; return true; } return false; };
  function updImg() {
    const g = scene.grid;
    if (!g) return;
    if (imgGrid !== g || !bilder) { bilder = [neuBild(g)]; imgGrid = g; imgVer = -1; g.dirty = { j0: 0, j1: g.nr - 1, i0: 0, i1: g.nz - 1 }; }
    if (g.fr && !bilder[1]) { bilder[1] = neuBild(g); g.dirty = { j0: 0, j1: g.nr - 1, i0: 0, i1: g.nz - 1 }; gefraest = 0; }
    if (imgVer === g.ver && !g.dirty) return;
    if (g.fr && warten(gefraest, 140)) return;
    const d = g.dirty || { j0: 0, j1: g.nr - 1, i0: 0, i1: g.nz - 1 };
    const light = document.documentElement.dataset.theme === 'light';
    const base = light ? [150, 160, 171] : [176, 185, 195];
    bilder.forEach((b, s) => {
      const u32 = new Uint32Array(b.d.data.buffer), sg = s ? -1 : 1;
      const roh = g.fr && Array.from({ length: d.i1 - d.i0 + 1 }, (_, i) => { const k = Math.floor((d.i0 + i + 0.5) * g.h / g.fr.H); return g.fr.lagen.has(k) || g.fr.lagen.has(k + 1); });
      for (let j = d.j0; j <= d.j1; j++) {
        // Bildzeile: oben = großer Radius
        const y = g.nr - 1 - j, row = j * g.nz, f = 0.86 + 0.14 * (j / g.nr), r = (j + 0.5) * g.h;
        const c = (255 << 24) | (Math.round(base[2] * f) << 16) | (Math.round(base[1] * f) << 8) | Math.round(base[0] * f);
        for (let i = d.i0; i <= d.i1; i++) u32[y * g.nz + i] = g.cells[row + i] && !(roh && roh[i - d.i0] && DFR.wert(g, sg * r, 0, g.z0 + (i + 0.5) * g.h) <= 0) ? c : 0;
      }
      b.x.putImageData(b.d, 0, 0, d.i0, g.nr - 1 - d.j1, d.i1 - d.i0 + 1, d.j1 - d.j0 + 1);
    });
    g.dirty = null; imgVer = g.ver; if (g.fr) gefraest = performance.now();
  }
  const X = z => v2.ox + z * v2.s, Y = r => v2.oy - r * v2.s, Ym = r => v2.oy + r * v2.s;
  function fit2D() {
    const g = scene.grid; if (!g || !c2) return;
    const W = c2.width / dpr, H = c2.height / dpr;
    const ch = g.chuck, z0 = ch.jaw.z0 - 8, z1 = g.z0 + g.L + 18;
    const rmax = Math.max(g.R + 8, ch.jaw.r1 + 4);
    const h = scene.opt.mirror ? 2 * rmax : rmax + 6;
    v2.s = Math.min((W - 40) / (z1 - z0), (H - 50) / h);
    v2.ox = 20 + (W - 40 - (z1 - z0) * v2.s) / 2 - z0 * v2.s;
    v2.oy = scene.opt.mirror ? H / 2 + 6 : H - 30;
    v2.fitted = true;
  }
  function poly2(ctx, pts, P, mirror) {
    ctx.beginPath();
    pts.forEach((q, k) => { const x = X(q.z + P.z), y = mirror ? Ym(q.r + P.r) : Y(q.r + P.r); if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.closePath();
  }
  function draw2D() {
    const ctx = c2.getContext('2d');
    const W = c2.width / dpr, H = c2.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const g = scene.grid; if (!g) return;
    if (!v2.fitted) fit2D();
    const light = document.documentElement.dataset.theme === 'light';
    const ink = light ? 'rgba(20,30,40,' : 'rgba(255,255,255,';
    // Futter
    const ch = g.chuck;
    if (scene.opt.chuck && !scene.opt.part) {
      ctx.fillStyle = light ? '#7d8791' : '#4a525b';
      ctx.fillRect(X(ch.body.z0), Y(ch.body.r1), (ch.body.z1 - ch.body.z0) * v2.s, (ch.body.r1) * v2.s * (scene.opt.mirror ? 2 : 1));
      ctx.fillStyle = light ? '#5d6670' : '#5f6871';
      for (const m of scene.opt.mirror ? [false, true] : [false]) {
        const y0 = m ? Ym(ch.jaw.r0) : Y(ch.jaw.r1);
        ctx.fillRect(X(ch.jaw.z0), y0, (ch.jaw.z1 - ch.jaw.z0) * v2.s, (ch.jaw.r1 - ch.jaw.r0) * v2.s);
        // Stufen der Backen
        ctx.strokeStyle = ink + '.25)'; ctx.lineWidth = 1;
        for (let k = 1; k < 3; k++) { const z = ch.jaw.z0 + (ch.jaw.z1 - ch.jaw.z0) * k / 3; ctx.beginPath(); ctx.moveTo(X(z), y0); ctx.lineTo(X(z), y0 + (ch.jaw.r1 - ch.jaw.r0) * v2.s); ctx.stroke(); }
      }
    }
    // Werkstoff
    updImg();
    ctx.imageSmoothingEnabled = v2.s * g.h < 1.5;
    ctx.imageSmoothingQuality = 'high';
    const zx = X(g.z0), zw = g.nz * g.h * v2.s, hh = g.nr * g.h * v2.s;
    ctx.drawImage(bilder[0].c, zx, Y(g.nr * g.h), zw, hh);
    if (scene.opt.mirror) { ctx.save(); ctx.translate(0, Ym(0) * 2); ctx.scale(1, -1); ctx.drawImage((bilder[1] || bilder[0]).c, zx, Y(g.nr * g.h), zw, hh); ctx.restore(); }
    // Reitstockpinole
    if (g.pin && !scene.opt.part) {
      ctx.fillStyle = light ? '#8b95a0' : '#6a747e'; ctx.strokeStyle = ink + '.35)'; ctx.lineWidth = 1;
      for (const p of g.pin.teile) for (const m of scene.opt.mirror ? [false, true] : [false]) { poly2(ctx, p, { z: 0, r: 0 }, m); ctx.fill(); ctx.stroke(); }
    }
    // Drehachse
    ctx.strokeStyle = ink + '.45)'; ctx.lineWidth = 1; ctx.setLineDash([14, 4, 3, 4]);
    ctx.beginPath(); ctx.moveTo(0, Y(0)); ctx.lineTo(W, Y(0)); ctx.stroke(); ctx.setLineDash([]);
    // Kontur der Zyklen
    if (scene.opt.contour) {
      ctx.strokeStyle = COL.contour; ctx.lineWidth = 2;
      for (const c of scene.contours) if (!c.fr && (c.sp || 0) === scene.sp) for (const el of c.els) { ctx.beginPath(); el.pts.forEach((p, k) => { if (k) ctx.lineTo(X(p.z), Y(p.r)); else ctx.moveTo(X(p.z), Y(p.r)); }); ctx.stroke(); }
    }
    // Werkzeugbahn
    if (scene.opt.path && scene.moves.length) {
      ctx.lineWidth = 1.4;
      const N = scene.moves.length;
      for (const kind of BAHNEN) {
        ctx.strokeStyle = COL[kind]; ctx.setLineDash(kind === 'G0' ? [5, 4] : []);
        ctx.beginPath();
        for (let i = 0; i < N; i++) {
          const m = scene.moves[i];
          if (m.kind !== kind && !(kind === 'G1' && m.kind === 'G4')) continue;
          if (i > scene.upto) break;
          if ((m.sp || 0) !== scene.sp) continue;
          ctx.moveTo(X(m.a.z), Y(m.a.r)); ctx.lineTo(X(m.b.z), Y(m.b.r));
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    // Nullpunkte
    zeroSym(ctx, X(scene.wz), Y(0), 'W', light);
    if (!scene.opt.part) zeroSym(ctx, X(0), Y(0), 'M', light);
    // Werkzeug
    const t = scene.tools[scene.tool];
    if (t && !scene.opt.part) {
      const P = scene.P, quer = scene.fr && scene.fr.e === 19 ? p => p.map(q => ({ z: q.r, r: q.z })) : p => p;      // auf der Mantelfläche steht das Werkzeug senkrecht
      if (scene.opt.holder) { ctx.fillStyle = light ? 'rgba(60,68,77,.85)' : 'rgba(70,78,88,.92)'; for (const hp of holderOf(t)) { poly2(ctx, quer(hp.poly), P); ctx.fill(); } }
      ctx.fillStyle = toolColor(t); poly2(ctx, quer(formOf(t)), P); ctx.fill();
      ctx.strokeStyle = ink + '.7)'; ctx.lineWidth = 1; ctx.stroke();
      // Bezugspunkt P
      ctx.fillStyle = '#e6474d'; ctx.beginPath(); ctx.arc(X(P.z), Y(P.r), 3, 0, Math.PI * 2); ctx.fill();
    }
    if (t && scene.fr && !scene.opt.part) drawEbene(ctx, scene, 10, 54, Math.min(W * 0.46, 380), Math.min(H * 0.5, 330), light);
  }
  /* ---------- Draufsicht der Bearbeitungsebene (G17: X/Y von vorn, G19: Y/Z auf den Mantel) ---------- */
  function ebeneMass(fr, g) {
    const R = g.R, um = fr.R ? Math.PI * fr.R : R;
    return fr.e === 17 ? { u0: -R - 4, u1: R + 4, v0: -R - 4, v1: R + 4, n: ['X', 'Y'] } : { u0: -um - 4, u1: um + 4, v0: Math.max(g.z0, -6) - 2, v1: g.z0 + g.L + 4, n: ['Y', 'Z'] };
  }
  function ebeneBild(sc) {
    const fr = sc.fr, g = sc.grid, eb = sc.eb || (sc.eb = { key: '', ver: -1, zeit: 0, c: null, M: null }), key = [fr.e, fr.R, fr.c, sc.sp, document.documentElement.dataset.theme].join(), M = ebeneMass(fr, g);
    if (eb.key === key && eb.g === g && (eb.ver === g.ver || (sc.laeuft && warten(eb.zeit, 300)))) return eb;
    const s = Math.max((M.u1 - M.u0), (M.v1 - M.v0)) / 170, w = Math.ceil((M.u1 - M.u0) / s), h = Math.ceil((M.v1 - M.v0) / s), c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), I = x.createImageData(w, h), hell = document.documentElement.dataset.theme === 'light' ? [168, 178, 188] : [186, 195, 205];
    const oben = fr.e === 17 ? g.z0 + g.L : g.R, tief = Math.min(fr.e === 17 ? 45 : g.R, 45), st = 0.6;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = M.u0 + (i + 0.5) * s, v = M.v1 - (j + 0.5) * s; let t = 0, da = false;
      if (fr.e === 17 && u * u + v * v > g.R * g.R) continue;
      for (; t < tief; t += st) { const q = DFR.welt(fr, fr.e === 17 ? [u, v, oben - 0.05 - t] : [oben - 0.05 - t, u, v]); if (DFR.fest(g, q[0], q[1], q[2])) { da = true; break; } }
      if (!da) continue;
      const f = 1 - 0.62 * Math.pow(t / tief, 0.55), o = 4 * (j * w + i); for (let k = 0; k < 3; k++) I.data[o + k] = hell[k] * f; I.data[o + 3] = 255;
    }
    x.putImageData(I, 0, 0); return Object.assign(eb, { key, g, ver: g.ver, zeit: performance.now(), c, M });
  }
  /* scene: Szene der Simulation oder der Vorschau in der Befehlsübersicht; Kasten bei (x0, y0), höchstens bw × bh groß */
  function drawEbene(ctx, scene, x0, y0, bw, bh, light) {
    const ink = light ? 'rgba(20,30,40,' : 'rgba(255,255,255,', fr = scene.fr, eb = ebeneBild(scene), M = eb.M, s = Math.min((bw - 26) / (M.u1 - M.u0), (bh - 40) / (M.v1 - M.v0));
    const w = (M.u1 - M.u0) * s + 26, h = (M.v1 - M.v0) * s + 40, U = u => x0 + 13 + (u - M.u0) * s, V = v => y0 + 27 + (M.v1 - v) * s;
    ctx.fillStyle = light ? 'rgba(244,246,248,.95)' : 'rgba(22,26,30,.93)'; ctx.strokeStyle = ink + '.28)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ink + '.85)'; ctx.font = '600 12px "IBM Plex Sans", sans-serif'; ctx.fillText(fr.e === 17 ? 'Stirnfläche (G17)' : fr.R ? 'Mantelfläche abgewickelt (G19)' : 'Sehnenfläche (G19)', x0 + 12, y0 + 18);
    ctx.save(); ctx.beginPath(); ctx.rect(x0 + 1, y0 + 24, w - 2, h - 25); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.drawImage(eb.c, U(M.u0), V(M.v1), (M.u1 - M.u0) * s, (M.v1 - M.v0) * s);
    const uv = p => (fr.e === 17 ? [U(p[0]), V(p[1])] : [U(p[1]), V(p[2])]);
    // Achsen
    const nz = fr.e === 17 ? 0 : scene.wz; ctx.strokeStyle = ink + '.4)'; ctx.setLineDash([10, 3, 2, 3]); ctx.beginPath(); ctx.moveTo(U(M.u0), V(nz)); ctx.lineTo(U(M.u1), V(nz)); ctx.moveTo(U(0), V(M.v0)); ctx.lineTo(U(0), V(M.v1)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = ink + '.75)'; ctx.fillText('+' + M.n[0], U(M.u1) - 20, V(nz) - 5); ctx.fillText('+' + M.n[1], U(0) + 5, V(M.v1) + 12);
    const gleich = m => m.fr && m.fr.e === fr.e && m.fr.R === fr.R && m.fr.c === fr.c && (m.sp || 0) === scene.sp;
    if (scene.opt.contour) { ctx.strokeStyle = COL.contour; ctx.lineWidth = 2; for (const c of scene.contours) if (gleich(c)) for (const el of c.els) { ctx.beginPath(); el.pts.forEach((p, k) => ctx[k ? 'lineTo' : 'moveTo'](...uv(p))); ctx.stroke(); } }
    if (scene.opt.path) for (const kind of BAHNEN) {
      ctx.strokeStyle = COL[kind]; ctx.lineWidth = 1.3; ctx.setLineDash(kind === 'G0' ? [5, 4] : []); ctx.beginPath();
      for (let i = 0; i <= scene.upto && i < scene.moves.length; i++) { const m = scene.moves[i]; if (m.kind === kind && gleich(m)) { ctx.moveTo(...uv(m.fr.p)); ctx.lineTo(...uv(m.fr.q)); } }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const t = scene.tools[scene.tool];
    if (t && scene.lage) { const [x, y] = uv(scene.lage), r = DREH.antrieb(t).R * s; ctx.fillStyle = 'rgba(77,171,247,.35)'; ctx.strokeStyle = '#4dabf7'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e6474d'; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function toolColor(t) {
    if (t.color) return t.color;
    const T = DREH.TOOLTYPES[t.typ] || {};
    if (T.antr) return /drill|center/.test(T.antr) ? '#d9a23e' : T.antr === 'tap' ? '#8c80fa' : '#e08a3c';
    if (T.bohr) return '#d9a23e';
    if (T.gew) return '#8c80fa';
    if (T.stech) return '#4dabf7';
    return '#3cc0bf';
  }
  function zeroSym(ctx, x, y, label, light) {
    const r = 7;
    ctx.save();
    ctx.fillStyle = light ? '#fff' : '#1c2126'; ctx.strokeStyle = label === 'W' ? '#e6474d' : '#4dabf7'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, -Math.PI / 2, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, Math.PI / 2, Math.PI); ctx.closePath(); ctx.fill();
    ctx.font = '600 12px "IBM Plex Sans", sans-serif'; ctx.fillText(label, x + 9, y - 9);
    ctx.restore();
  }

  /* ---------- Messen ---------- */
  function snap(z, r) {
    // auf den Rand des Werkstoffs ziehen (nächste Kante in r-Richtung, sonst in z-Richtung)
    const g = scene.grid; if (!g) return null;
    const solid = (zz, rr) => DFR.fest(g, rr, 0, zz);
    const st = g.h;
    const inside = solid(z, r);
    let best = null;
    for (let k = 1; k < 400; k++) {
      for (const [dz, dr] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const zz = z + dz * k * st, rr = r + dr * k * st;
        if (rr < 0) continue;
        if (solid(zz, rr) !== inside) { best = { z: z + dz * (k - 0.5) * st, r: Math.max(0, r + dr * (k - 0.5) * st) }; break; }
      }
      if (best || k * st * v2.s > 14) break;
    }
    return best;
  }

  /* =================== 3D (WebGL2) =================== */
  let gl = null, prog = null, progL = null, progM = null, uf = null, ul = null, um = null;
  const cam = { yaw: -0.45, pitch: 0.32, dist: 300, tx: 0, ty: 0, tz: 0 };
  const buf = {};
  let chunkGrid = null, chunkOpt = '', nChunks = 0, spinA = 0;
  const toolMeshes = new Map();
  const holderCache = new Map();
  const formOf = (() => { let k = '', f = null; return t => { const n = JSON.stringify(t); if (n !== k) { k = n; f = DREH.toolShape(t); } return f; }; })();
  function holderOf(t) { const k = JSON.stringify(t); let h = holderCache.get(k); if (!h) { h = DREH.holderParts(t); holderCache.set(k, h); } return h; }
  function initGL() {
    gl = c3.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) return false;
    const vs = `#version 300 es
      layout(location=0) in vec3 p; layout(location=1) in vec3 n;
      uniform mat4 uP, uV, uM; out vec3 vN; out vec3 vW;
      void main(){ vec4 w = uM * vec4(p,1.0); vW = w.xyz; vN = mat3(uM) * n; gl_Position = uP * uV * w; }`;
    const fs = `#version 300 es
      precision highp float; in vec3 vN; in vec3 vW; uniform vec3 uC; uniform vec3 uEye; uniform float uSpec; uniform float uA; out vec4 o;
      void main(){ vec3 N = normalize(vN); vec3 V = normalize(uEye - vW); if (dot(N,V) < 0.0) N = -N;
        vec3 L1 = normalize(vec3(0.35, 0.8, 0.55)), L2 = normalize(vec3(-0.6, 0.2, 0.4));
        float d = max(dot(N,L1),0.0)*0.62 + max(dot(N,L2),0.0)*0.22 + 0.28 + 0.08*N.y;
        float s = pow(max(dot(N, normalize(L1+V)),0.0), 48.0) * uSpec;
        o = vec4(uC*d + vec3(s), uA); }`;
    // Maschine: gleiche Beleuchtung, Farbe je Punkt, wahlweise durchsichtig
    const vsm = `#version 300 es
      layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c;
      uniform mat4 uP, uV, uM; out vec3 vN; out vec3 vW; out vec3 vC;
      void main(){ vec4 w = uM * vec4(p,1.0); vW = w.xyz; vN = mat3(uM) * n; vC = c; gl_Position = uP * uV * w; }`;
    const fsm = `#version 300 es
      precision highp float; in vec3 vN; in vec3 vW; in vec3 vC; uniform vec3 uEye; uniform float uA; out vec4 o;
      void main(){ vec3 N = normalize(vN); vec3 V = normalize(uEye - vW); if (dot(N,V) < 0.0) N = -N;
        vec3 L1 = normalize(vec3(0.35, 0.8, 0.55)), L2 = normalize(vec3(-0.6, 0.2, 0.4));
        float d = max(dot(N,L1),0.0)*0.5 + max(dot(N,L2),0.0)*0.2 + 0.3 + 0.08*N.y;
        o = vec4(vC*d + vec3(pow(max(dot(N, normalize(L1+V)),0.0), 40.0) * 0.1), uA); }`;
    const vsl = `#version 300 es
      layout(location=0) in vec3 p; uniform mat4 uP, uV; void main(){ gl_Position = uP * uV * vec4(p,1.0); }`;
    const fsl = `#version 300 es
      precision highp float; uniform vec3 uC; out vec4 o; void main(){ o = vec4(uC,1.0); }`;
    const mk = (a, b) => {
      const P = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(P, s); }
      gl.linkProgram(P); return P;
    };
    const orte = (P, ...n) => Object.fromEntries(n.map(x => [x, gl.getUniformLocation(P, x)]));
    try { prog = mk(vs, fs); progL = mk(vsl, fsl); progM = mk(vsm, fsm); um = orte(progM, 'uP', 'uV', 'uM', 'uEye', 'uA'); uf = orte(prog, 'uP', 'uV', 'uM', 'uC', 'uEye', 'uSpec', 'uA'); ul = orte(progL, 'uP', 'uV', 'uC'); } catch (e) { console.error(e); gl = null; return false; }
    return true;
  }
  function mkBuf(name, pos, nor) {
    let b = buf[name];
    if (!b) { b = buf[name] = { vao: gl.createVertexArray(), p: gl.createBuffer(), n: gl.createBuffer(), count: 0 }; }
    gl.bindVertexArray(b.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.p); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    if (nor) { gl.bindBuffer(gl.ARRAY_BUFFER, b.n); gl.bufferData(gl.ARRAY_BUFFER, nor, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); }
    else gl.disableVertexAttribArray(1);
    gl.bindVertexArray(null);
    b.count = pos.length / 3;
    return b;
  }
  function mkFarb(name, g) {
    const b = mkBuf(name, new Float32Array(g.p), new Float32Array(g.n));
    if (!b.c) b.c = gl.createBuffer();
    gl.bindVertexArray(b.vao); gl.bindBuffer(gl.ARRAY_BUFFER, b.c); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.c), gl.STATIC_DRAW); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    return b;
  }
  /* ---------- Maschine (js/dreh/maschine.js) ---------- */
  let masch = null, revN = 0, revW = null, reitX = null, bewegt = false, tuerX = null, fitD = 700;
  const halterNetze = new Map();
  function halterNetz(t, quer) {
    const k = JSON.stringify(t) + quer; let h = halterNetze.get(k);
    if (!h) { const x = DMASCH.halter(t, quer); h = { dx: x.dx, b: mkFarb('hb' + halterNetze.size, x.g) }; halterNetze.set(k, h); }
    return h;
  }
  const T3 = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  /* Lage des Revolvers: Mitte der Scheibe zur Werkzeugspitze [x, y, z]; Scheibe und Reitstock bewegen sich weich */
  function maschLage(g, spitze, dt) {
    const N = DMASCH.plaetze(scene.tools), t = scene.tools[scene.tool], quer = !!(scene.fr && scene.fr.e === 19), k = 1 - Math.exp(-(dt || 16) / 110);
    if (!masch || masch.g !== g.chuck || masch.home !== scene.home.z + '/' + scene.home.r) {
      const M = DMASCH.bauen(g, scene.home); for (const n of ['fest', 'bett', 'schlitten', 'quer', 'reit', 'kabine', 'tuer', 'glas', 'pult']) mkFarb('m_' + n, M[n]);
      masch = { M, g: g.chuck, home: scene.home.z + '/' + scene.home.r }; reitX = tuerX = null;
    }
    if (revN !== N) { mkFarb('m_scheibe', DMASCH.scheibe(N)); revN = N; }
    // Revolver schwenkt auf dem kürzesten Weg zum Platz des Werkzeugs
    const ziel = -DMASCH.winkel(scene.tool || 1, N); if (revW === null) revW = ziel;
    let d = (ziel - revW) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    revW = Math.abs(d) < 0.004 ? ziel : revW + d * k;
    const rz = g.pin ? g.pin.z + 118 : masch.M.park; if (reitX === null) reitX = rz; const e = rz - reitX; reitX = Math.abs(e) < 0.3 ? rz : reitX + e * k;
    const tz = scene.opt.cabin === 'auto' ? masch.M.tuerweg : 0; if (tuerX === null) tuerX = tz; const f = tz - tuerX; tuerX = Math.abs(f) < 0.5 ? tz : tuerX + f * k * 0.5;
    bewegt = Math.abs(d) >= 0.004 || Math.abs(e) >= 0.3 || Math.abs(f) >= 0.5;
    const dx = t ? halterNetz(t, quer).dx : 20;
    return { N, quer, x: spitze[0] + dx, y: spitze[1] + DMASCH.REV.y, z: spitze[2] };
  }
  // Prisma aus einem Polygon in der (z, r)-Ebene, quer dazu von w0 bis w1
  function extrude(poly, w0, w1) {
    const pos = [], nor = [];
    const n = poly.length;
    const push = (a, b, c, N) => { pos.push(...a, ...b, ...c); nor.push(...N, ...N, ...N); };
    for (const [w, sg] of [[w1, 1], [w0, -1]]) for (let k = 1; k < n - 1; k++) push([poly[0].z, poly[0].r, w], [poly[k].z, poly[k].r, w], [poly[k + 1].z, poly[k + 1].r, w], [0, 0, sg]);
    for (let k = 0; k < n; k++) {
      const a = poly[k], b = poly[(k + 1) % n], dz = b.z - a.z, dr = b.r - a.r, l = Math.hypot(dz, dr) || 1, N = [dr / l, -dz / l, 0];
      push([a.z, a.r, w1], [b.z, b.r, w1], [b.z, b.r, w0], N);
      push([a.z, a.r, w1], [b.z, b.r, w0], [a.z, a.r, w0], N);
    }
    return { pos, nor };
  }
  // Zylinder (Bohrstange, Bohrer) längs z, Mitte bei r = rc in der Schnittebene
  function cylinder(z0, z1, rc, R, tipL) {
    const loop = tipL ? [{ z: z0, r: 0 }, { z: z1, r: 0 }, { z: z1, r: R }, { z: z0 + tipL, r: R }] : [{ z: z0, r: 0 }, { z: z1, r: 0 }, { z: z1, r: R }, { z: z0, r: R }];
    const m = DMAT.revolve([loop], { seg: 32 }), pos = Array.from(m.pos);
    for (let i = 1; i < pos.length; i += 3) pos[i] += rc;
    return { pos, nor: Array.from(m.nor) };
  }
  // Werkzeug als Netz relativ zum Bezugspunkt P (wird mit einer Verschiebung gezeichnet)
  function toolMesh(t, holder) {
    const key = JSON.stringify(t) + holder;
    let m = toolMeshes.get(key);
    if (m) return m;
    const T = DREH.TOOLTYPES[t.typ] || {};
    let ins;
    if (T.antr) { const a = DREH.antrieb(t), u = DREH.toolShape(t).filter(p => p.r >= 0).sort((p, q) => p.z - q.z || p.r - q.r), l = [{ z: u[0].z, r: 0 }, { z: u[u.length - 1].z, r: 0 }, ...u.slice().reverse()].filter((p, i, L) => !i || Math.hypot(p.z - L[i - 1].z, p.r - L[i - 1].r) > 1e-6); const m = DMAT.revolve([l], { seg: 32 }); ins = { pos: Array.from(m.pos), nor: Array.from(m.nor), a }; }
    else if (T.bohr) { const R = Math.max(0.5, (+t.d || 10) / 2), tipL = R / Math.tan(DREH.drillHalf(t)), Lf = Math.max(20, +t.L || Math.max(40, R * 6)); ins = cylinder(0, tipL + Lf, 0, R, tipL); }
    else ins = extrude(DREH.toolShape(t), T.srk ? -4.8 : -3.2, 0);
    const hp = { pos: [], nor: [] };
    if (holder) for (const p of DREH.holderParts(t)) {
      let q;
      if (p.bar) { const zs = p.poly.map(v => v.z); q = cylinder(Math.min(...zs), Math.max(...zs), p.bar.rc, p.bar.R); }
      else q = extrude(p.poly, p.w0, p.w1);
      hp.pos.push(...q.pos); hp.nor.push(...q.nor);
    }
    const id = 't' + toolMeshes.size;
    m = { ins: mkBuf(id + 'i', new Float32Array(ins.pos), new Float32Array(ins.nor)), hol: hp.pos.length ? mkBuf(id + 'h', new Float32Array(hp.pos), new Float32Array(hp.nor)) : null };
    toolMeshes.set(key, m);
    return m;
  }
  function box(z0, z1, y0, y1, w0, w1) {
    const p = [], nn = [];
    const F = (a, b, c, d, N) => { p.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) nn.push(...N); };
    F([z0, y0, w1], [z1, y0, w1], [z1, y1, w1], [z0, y1, w1], [0, 0, 1]);
    F([z1, y0, w0], [z0, y0, w0], [z0, y1, w0], [z1, y1, w0], [0, 0, -1]);
    F([z0, y1, w1], [z1, y1, w1], [z1, y1, w0], [z0, y1, w0], [0, 1, 0]);
    F([z0, y0, w0], [z1, y0, w0], [z1, y0, w1], [z0, y0, w1], [0, -1, 0]);
    F([z1, y0, w1], [z1, y0, w0], [z1, y1, w0], [z1, y1, w1], [1, 0, 0]);
    F([z0, y0, w0], [z0, y0, w1], [z0, y1, w1], [z0, y1, w0], [-1, 0, 0]);
    return { pos: p, nor: nn };
  }
  function chuckMesh() {
    const g = scene.grid, ch = g.chuck;
    // Körper: Rotationskörper aus Rechteck
    const loop = [{ z: ch.body.z0, r: 0 }, { z: ch.body.z1, r: 0 }, { z: ch.body.z1, r: ch.body.r1 }, { z: ch.body.z0, r: ch.body.r1 }];
    const body = DMAT.revolve([loop], { seg: 64 });
    const pos = Array.from(body.pos), nor = Array.from(body.nor);
    // drei Backen (Stufenbacken)
    const J = { pos: [], nor: [] };
    for (let k = 0; k < 3; k++) {
      const a = k * 2 * Math.PI / 3 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
      const w = Math.min(16, ch.Rs * 0.7 + 6);
      const parts = [box(ch.jaw.z0, ch.jaw.z1, ch.jaw.r0, ch.jaw.r1, -w / 2, w / 2), box(ch.jaw.z0, ch.jaw.z0 + (ch.jaw.z1 - ch.jaw.z0) * 0.45, ch.jaw.r1, ch.jaw.r1 + 7, -w / 2, w / 2)];
      for (const b of parts) {
        for (let i = 0; i < b.pos.length; i += 3) {
          const x = b.pos[i], y = b.pos[i + 1], zz = b.pos[i + 2];
          J.pos.push(x, y * c - zz * s, y * s + zz * c);
          const nx = b.nor[i], ny = b.nor[i + 1], nz = b.nor[i + 2];
          J.nor.push(nx, ny * c - nz * s, ny * s + nz * c);
        }
      }
    }
    mkBuf('chuck', new Float32Array(pos), new Float32Array(nor));
    mkBuf('jaws', new Float32Array(J.pos), new Float32Array(J.nor));
  }
  let teil = null;             // exakt berechnetes Bauteil (js/dreh/fertigteil.js): { netz, ganz, halb } – ersetzt in „Bauteil herausnehmen“ das Simulationsmodell
  let chuckFor = null, linienFuer = null, pinFuer = null, netzZeit = 0, netzDauer = 0;
  const BAHNEN = ['G0', 'G1', 'G2', 'G3', 'G33'], bahn = { moves: null, upto: -2, contours: null };
  // Werkstück in Abschnitten: neu gerechnet werden nur Abschnitte, in denen sich der Werkstoff geändert hat
  function updPart() {
    const g = scene.grid; if (!g) return;
    const opt = scene.opt.cut ? 'c' : 'f';
    if (chunkGrid !== g || chunkOpt !== opt) { chunkGrid = g; chunkOpt = opt; g.cd.fill(1); for (let c = g.nc; c < nChunks; c++) if (buf['part' + c]) buf['part' + c].count = 0; nChunks = g.nc; }
    const halt = g.raum && warten(netzZeit, Math.max(120, 3 * netzDauer)), t0 = performance.now(); let raum = false;
    for (let c = 0; c < g.nc; c++) {
      if (!g.cd[c] || (halt && g.raum[c])) continue;
      g.cd[c] = 0;
      if (g.raum && g.raum[c]) { const m = DFR.netz(g, c, scene.opt.cut); mkBuf('part' + c, m.pos, m.nor); raum = true; continue; }
      const lines = DMAT.chunkLines(g, c);
      const m = scene.opt.cut ? DMAT.revolve(lines, { seg: 64, th0: Math.PI, th1: 2 * Math.PI }) : DMAT.revolve(lines, { seg: 96 });
      let pos = m.pos, nor = m.nor;
      if (scene.opt.cut) {
        // Schnittfläche in der Ebene z3 = 0 (Richtung Betrachter)
        const rects = DMAT.chunkSection(g, c);
        const p2 = new Float32Array(pos.length + rects.length * 36), n2 = new Float32Array(nor.length + rects.length * 36);
        p2.set(pos); n2.set(nor);
        let o = pos.length;
        for (const [z0, r0, z1, r1] of rects) {
          for (const sg of [1, -1]) {
            const q = [[z0, sg * r0], [z1, sg * r0], [z1, sg * r1], [z0, sg * r0], [z1, sg * r1], [z0, sg * r1]];
            for (const [z, y] of q) { p2[o] = z; p2[o + 1] = y; p2[o + 2] = 0; n2[o] = 0; n2[o + 1] = 0; n2[o + 2] = 1; o += 3; }
          }
        }
        pos = p2.subarray(0, o); nor = n2.subarray(0, o);
      }
      mkBuf('part' + c, pos, nor);
    }
    if (raum) { netzZeit = performance.now(); netzDauer = netzZeit - t0; }
  }
  function persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; }
  function lookAt(e, c, u) {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
    const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const zA = nrm(sub(e, c)), xA = nrm(crs(u, zA)), yA = crs(zA, xA);
    const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return [xA[0], yA[0], zA[0], 0, xA[1], yA[1], zA[1], 0, xA[2], yA[2], zA[2], 0, -d(xA, e), -d(yA, e), -d(zA, e), 1];
  }
  function eye() {
    const cp = Math.cos(cam.pitch);
    return [cam.tx + cam.dist * cp * Math.sin(cam.yaw), cam.ty + cam.dist * Math.sin(cam.pitch), cam.tz + cam.dist * cp * Math.cos(cam.yaw)];
  }
  const mitMaschine = () => scene.opt.machine && !scene.opt.part;
  /* Schrägbett: mit Maschine liegt die Werkzeugebene (X nach oben) um die Drehachse nach hinten gekippt; ein: Umrechnung zurück in die Werkzeugebene */
  const kippen = (ein = false) => (mitMaschine() && scene.home ? RX(ein ? DMASCH.NEIGUNG : -DMASCH.NEIGUNG) : I4);
  const dreh3 = (A, v) => [v[0], A[5] * v[1] + A[9] * v[2], A[6] * v[1] + A[10] * v[2]];
  /* ganz: ganze Maschine statt Arbeitsraum */
  function fit3D(ganz) {
    const g = scene.grid; if (!g) return;
    if (ganz && mitMaschine()) {
      if (!masch) maschLage(g, [scene.home.z, scene.home.r, 0], 16);
      const M = masch.M, a = c3 && c3.height ? c3.width / c3.height : 1.4; [cam.tx, cam.ty, cam.tz] = M.mitte;
      cam.yaw = -0.3; cam.pitch = 0.17; cam.dist = 1.06 * Math.max(M.breite / a, M.hoehe) / (2 * Math.tan(0.3)) + 350; return;
    }
    const ch = g.chuck;
    const z0 = scene.opt.part ? g.z0 : ch.body.z0, z1 = g.z0 + g.L + (scene.opt.part ? 0 : 25);
    cam.tx = (z0 + z1) / 2; cam.ty = 0; cam.tz = 0;
    const asp = c3 && c3.height ? c3.width / c3.height : 1.4;
    const lz = z1 - z0, dr = 2 * (scene.opt.part ? g.R : ch.body.r1);
    // passend für Länge (waagerecht) und Durchmesser (senkrecht), Öffnungswinkel 0,6 rad
    cam.dist = 1.2 * Math.max(lz / asp, dr) / (2 * Math.tan(0.3)) + 10;
    if (mitMaschine()) { cam.dist *= 1.4; cam.tx += 38; cam.ty = 34; }          // Revolver im Bild
    fitD = cam.dist;
  }
  const RX = a => [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1];
  const mal = (A, B) => { const o = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += A[k * 4 + r] * B[c * 4 + k]; o.push(s); } return o; };
  const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  function draw3D(dt) {
    if (!gl) return;
    const W = c3.width, H = c3.height;
    gl.viewport(0, 0, W, H);
    const light = document.documentElement.dataset.theme === 'light';
    const bg = light ? [0.91, 0.93, 0.945] : document.documentElement.dataset.theme === 'grey' ? [0.294, 0.322, 0.35] : [0.102, 0.122, 0.141];
    gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    const g = scene.grid; if (!g) return;
    if (chuckFor !== g) { chuckMesh(); chuckFor = g; }
    if (!scene.opt.part || !teil) updPart();
    const P = persp(0.6, W / H, Math.max(1, cam.dist * 0.02), cam.dist * 6 + 1000);
    const E = eye(), V = lookAt(E, [cam.tx, cam.ty, cam.tz], [0, 1, 0]), K = kippen(), Ew = dreh3(kippen(true), E), VK = mal(V, K);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(uf.uP, false, P); gl.uniformMatrix4fv(uf.uV, false, V); gl.uniform3fv(uf.uEye, E); gl.uniform1f(uf.uA, 1);
    if (scene.spin && !scene.opt.part) spinA += Math.min(0.08, (dt || 16) / 1000 * Math.min(scene.spinN || 300, 900) / 60 * 2 * Math.PI * 0.08);
    const draw = (b, col, M, spec = 0.35) => { if (!b || !b.count) return; gl.uniformMatrix4fv(uf.uM, false, M ? mal(K, M) : K); gl.uniform3fv(uf.uC, col); gl.uniform1f(uf.uSpec, spec); gl.bindVertexArray(b.vao); gl.drawArrays(gl.TRIANGLES, 0, b.count); };
    if (scene.fr) spinA = -(DFR.winkel(scene.fr, scene.lage)) * Math.PI / 180;        // C-Achse: die Spindel dreht die Bearbeitungsstelle zum Werkzeug
    const R = RX(spinA);
    if (!scene.opt.part && scene.opt.chuck) { draw(buf.chuck, [0.33, 0.36, 0.4], R, 0.2); draw(buf.jaws, [0.45, 0.49, 0.53], R, 0.3); }
    if (scene.opt.part && teil) draw(buf[scene.opt.cut ? 'teilH' : 'teilG'], light ? [0.66, 0.7, 0.75] : [0.72, 0.76, 0.8], scene.opt.cut ? I4 : R, 0.45);
    else { const hell = scene.opt.cut && mitMaschine(); for (let c = 0; c < g.nc; c++) draw(buf['part' + c], hell ? [0.56, 0.59, 0.63] : light ? [0.66, 0.7, 0.75] : [0.72, 0.76, 0.8], scene.opt.cut ? I4 : R, hell ? 0.08 : 0.45); }   // gekippte Schnittfläche liegt voll im Licht
    const t = scene.tools[scene.tool];
    if (g.pin && !scene.opt.part) {
      if (pinFuer !== g.pin) { const m = DMAT.revolve(g.pin.teile, { seg: 48 }); mkBuf('pin', m.pos, m.nor); pinFuer = g.pin; }
      draw(buf.pin, [0.5, 0.54, 0.58], I4, 0.4);
    }
    let spitze = [scene.P.z, scene.P.r, 0];
    if (t && !scene.opt.part) {
      const tm = toolMesh(t, !!scene.opt.holder || mitMaschine()); let TM = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, scene.P.z, scene.P.r, 0, 1];
      if (scene.fr) {
        // Lage im Werkstück, mit dem Werkstück gedreht (im Halbschnitt steht das Werkstück still)
        const q = DFR.welt(scene.fr, scene.lage), a = scene.opt.cut ? 0 : spinA, w = a + DFR.winkel(scene.fr, scene.lage) * Math.PI / 180, y = q[0] * Math.cos(a) - q[1] * Math.sin(a), z = q[0] * Math.sin(a) + q[1] * Math.cos(a);
        TM = scene.fr.e === 17 ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, q[2], y, z, 1] : [0, Math.cos(w), Math.sin(w), 0, 1, 0, 0, 0, 0, Math.sin(w), -Math.cos(w), 0, q[2], y, z, 1];
        spitze = [q[2], y, z];
      }
      if (tm.hol) draw(tm.hol, [0.27, 0.3, 0.34], TM, 0.25);
      draw(tm.ins, hexRgb(toolColor(t)), TM, 0.5);
    }
    // Maschine
    const mm = mitMaschine() && scene.home;
    if (mm) {
      const m = maschLage(g, spitze, dt), { M } = masch, zS = t && !scene.fr ? 0 : m.z;
      if (bewegt) spaeter = true;
      const teil3 = (b, A, a = 1) => { if (!b || !b.count) return; gl.uniformMatrix4fv(um.uM, false, A ? mal(K, A) : I4); gl.uniform1f(um.uA, a); gl.bindVertexArray(b.vao); gl.drawArrays(gl.TRIANGLES, 0, b.count); };
      gl.useProgram(progM); gl.uniformMatrix4fv(um.uP, false, P); gl.uniformMatrix4fv(um.uV, false, V); gl.uniform3fv(um.uEye, E);
      teil3(buf.m_fest); teil3(buf.m_bett, I4); teil3(buf.m_schlitten, T3(m.x, 0, 0)); teil3(buf.m_quer, T3(m.x, m.y, zS)); teil3(buf.m_reit, T3(reitX, 0, 0));
      const D = mal(T3(m.x, m.y, m.z), RX(revW)); teil3(buf.m_scheibe, D);
      const platz = (n, w) => { const h = halterNetz(scene.tools[n], w); return mal(D, mal(RX(DMASCH.winkel(n, m.N)), T3(-h.dx, -DMASCH.REV.y, 0))); };
      const nr = Object.keys(scene.tools).map(Number).filter(n => n >= 1 && n <= m.N && scene.tools[n]);
      if (nr.includes(scene.tool)) teil3(halterNetz(t, m.quer).b, T3(...spitze));
      // übrige Plätze (Ew: Auge in der Werkzeugebene); was zwischen Betrachter und Werkstück hängt, wird unten durchsichtig gezeichnet
      const uebrig = nr.filter(n => n !== scene.tool).map(n => { const w = revW + DMASCH.winkel(n, m.N), A = platz(n, false), klar = [1, 0.8, 0.6].some(k => { const y = m.y - Math.cos(w) * DMASCH.REV.y * k, z = m.z - Math.sin(w) * DMASCH.REV.y * k, l = Math.hypot(Ew[1], Ew[2]) || 1; return (y * Ew[1] + z * Ew[2]) / l > 0 && Math.abs(y * Ew[2] - z * Ew[1]) / l < g.R + 34; }); return { n, A, klar: klar && scene.tool > 0 }; });
      const platzZeichnen = (u, al) => {
        const x = toolMesh(scene.tools[u.n], true); gl.useProgram(progM); teil3(halterNetz(scene.tools[u.n], false).b, u.A, al);
        gl.useProgram(prog); gl.uniform1f(uf.uA, al); if (x.hol) draw(x.hol, [0.27, 0.3, 0.34], u.A, 0.25); draw(x.ins, hexRgb(toolColor(scene.tools[u.n])), u.A, 0.5); gl.uniform1f(uf.uA, 1);
      };
      for (const u of uebrig) if (!u.klar) platzZeichnen(u, 1);
      gl.useProgram(progM);
      if (!g.pin) { gl.useProgram(prog); const R0 = Math.max(5, Math.min(11, g.R * 0.45)); if (pinFuer !== 'park' + R0) { const p = DMAT.pinole(g), z = p.z; const l = DMAT.revolve(p.teile.map(q => q.map(v => ({ z: v.z - z - 118, r: v.r }))), { seg: 48 }); mkBuf('pin', l.pos, l.nor); pinFuer = 'park' + R0; } draw(buf.pin, [0.5, 0.54, 0.58], T3(reitX, 0, 0), 0.4); }
      masch.teil3 = teil3; masch.klar = () => { for (const u of uebrig) if (u.klar) platzZeichnen(u, 0.16); };
    }
    // Achse und Bahn als Linien
    gl.useProgram(progL);
    gl.uniformMatrix4fv(ul.uP, false, P); gl.uniformMatrix4fv(ul.uV, false, VK);
    const linien = (name, col) => { const b = buf[name]; if (!b || !b.count) return; gl.uniform3fv(ul.uC, col); gl.bindVertexArray(b.vao); gl.drawArrays(gl.LINES, 0, b.count); };
    if (linienFuer !== g) { mkBuf('axis', new Float32Array([g.z0 - 20, 0, 0, g.z0 + g.L + 30, 0, 0])); linienFuer = g; }
    linien('axis', light ? [0.4, 0.45, 0.5] : [0.55, 0.6, 0.65]);
    if (scene.opt.path && !scene.opt.part) {
      if (bahn.moves !== scene.moves || bahn.upto !== scene.upto) {
        bahn.moves = scene.moves; bahn.upto = scene.upto;
        const by = Object.fromEntries(BAHNEN.map(k => [k, []]));
        for (let i = 0; i <= Math.min(scene.upto, scene.moves.length - 1); i++) { const m = scene.moves[i]; if (m.fr || (m.sp || 0) !== scene.sp) continue; (by[m.kind] || by.G1).push(m.a.z, m.a.r, 0.05, m.b.z, m.b.r, 0.05); }
        for (const k of BAHNEN) mkBuf('path' + k, new Float32Array(by[k]));
        const fb = Object.fromEntries(BAHNEN.map(k => [k, []]));
        for (let i = 0; i <= Math.min(scene.upto, scene.moves.length - 1); i++) { const m = scene.moves[i]; if (m.fr && (m.sp || 0) === scene.sp) for (const p of [m.fr.p, m.fr.q]) { const q = DFR.welt(m.fr, p); (fb[m.kind] || fb.G1).push(q[2], q[0], q[1]); } }
        for (const k of BAHNEN) mkBuf('fpath' + k, new Float32Array(fb[k]));
      }
      if (!scene.opt.cut) gl.uniformMatrix4fv(ul.uV, false, mal(VK, R));          // Fräsbahnen liegen auf dem Werkstück und drehen mit
      for (const k of BAHNEN) linien('fpath' + k, hexRgb(COL[k]));
      gl.uniformMatrix4fv(ul.uV, false, VK);
      for (const k of BAHNEN) linien('path' + k, hexRgb(COL[k]));
    }
    if (scene.opt.contour && !scene.opt.part) {
      if (bahn.contours !== scene.contours || bahn.sp !== scene.sp) {
        bahn.contours = scene.contours; bahn.sp = scene.sp; const q = [];
        for (const c of scene.contours) if (!c.fr && (c.sp || 0) === scene.sp) for (const el of c.els) for (let i = 1; i < el.pts.length; i++) q.push(el.pts[i - 1].z, el.pts[i - 1].r, 0.1, el.pts[i].z, el.pts[i].r, 0.1);
        mkBuf('kontur', new Float32Array(q));
      }
      linien('kontur', hexRgb(COL.contour));
    }
    /* Verkleidung zuletzt. auto: von außen mit offener Tür, beim Heranzoomen blendet sie aus; zu: geschlossen; klar: durchsichtig */
    if (mm) {
      const { teil3 } = masch, art = scene.opt.cabin, an = art !== 'aus', nah0 = Math.max(900, fitD * 1.25), nah = art === 'zu' ? 1 : Math.max(0, Math.min(1, (cam.dist - nah0) / 500)), TX = mal(kippen(true), T3(tuerX, 0, 0));
      const huelle = a => { teil3(buf.m_kabine, null, a); teil3(buf.m_tuer, TX, a); teil3(buf.m_pult, null, a); };
      gl.useProgram(progM); if (an && nah === 1 && art !== 'klar') huelle(1);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); gl.depthMask(false);
      masch.klar(); gl.useProgram(progM);
      if (an && art === 'klar') { if (nah) huelle(0.16 * nah); } else if (an && nah && nah < 1) {                              // Übergang: erst nur die Tiefe, dann die vorderste Fläche
        gl.depthMask(true); gl.colorMask(false, false, false, false); huelle(1); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL); huelle(nah); gl.depthFunc(gl.LESS); gl.depthMask(false);
      }
      if (an && nah) teil3(buf.m_glas, TX, (art === 'zu' ? 0.42 : art === 'auto' ? 0.5 : 0.16) * nah);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }
  const hexRgb = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

  // Strahl durch den Bildpunkt → erster Treffer auf dem Werkstück (für Messen in 3D)
  function pick3D(px, py) {
    const g = scene.grid; if (!g) return null;
    const W = c3.width / dpr, H = c3.height / dpr;
    let E = eye(); const T = [cam.tx, cam.ty, cam.tz];
    const f = [T[0] - E[0], T[1] - E[1], T[2] - E[2]], fl = Math.hypot(...f); const F = f.map(x => x / fl);
    const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let Rr = crs(F, [0, 1, 0]); const rl = Math.hypot(...Rr); Rr = Rr.map(x => x / rl); const U = crs(Rr, F);
    const t = Math.tan(0.3), x = (2 * px / W - 1) * t * W / H, y = (1 - 2 * py / H) * t;
    let d = [F[0] + Rr[0] * x + U[0] * y, F[1] + Rr[1] * x + U[1] * y, F[2] + Rr[2] * x + U[2] * y];
    const dl = Math.hypot(...d); d = d.map(q => q / dl);
    E = dreh3(kippen(true), E); d = dreh3(kippen(true), d);                      // ab hier in der Werkzeugebene (auch der Treffer w)
    const M = scene.opt.cut ? null : RX(-spinA);
    if (scene.opt.part && teil) {                 // exaktes Bauteil: Strahl gegen die Dreiecke
      const dr = q => (M ? [q[0], q[1] * M[5] + q[2] * M[9], q[1] * M[6] + q[2] * M[10]] : q), t2 = DFT.treffer((scene.opt.cut ? teil.halb : teil.ganz).pos, dr(E), dr(d)); if (t2 === null) return null;
      const w = [E[0] + d[0] * t2, E[1] + d[1] * t2, E[2] + d[2] * t2], q = dr(w); return { z: q[0], r: Math.hypot(q[1], q[2]), w };
    }
    const st = g.h * 0.5;
    for (let s = 0; s < cam.dist * 3; s += st) {
      const w = [E[0] + d[0] * s, E[1] + d[1] * s, E[2] + d[2] * s];
      let p = w;
      if (M) p = [p[0], p[1] * M[5] + p[2] * M[9], p[1] * M[6] + p[2] * M[10]];
      if (scene.opt.cut && p[2] > 0) continue;
      const r = Math.hypot(p[1], p[2]);
      if (r > g.R + 1) continue;
      if (DFR.fest(g, p[1], p[2], p[0])) {
        // genauer: zwischen letztem freien und erstem Werkstoffpunkt eingrenzen
        let a = s - st, b = s;
        for (let n = 0; n < 16; n++) {
          const m = (a + b) / 2; let q = [E[0] + d[0] * m, E[1] + d[1] * m, E[2] + d[2] * m];
          if (M) q = [q[0], q[1] * M[5] + q[2] * M[9], q[1] * M[6] + q[2] * M[10]];
          if (DFR.fest(g, q[1], q[2], q[0])) b = m; else a = m;
        }
        const W = [E[0] + d[0] * b, E[1] + d[1] * b, E[2] + d[2] * b];
        let q = W; if (M) q = [q[0], q[1] * M[5] + q[2] * M[9], q[1] * M[6] + q[2] * M[10]];
        return { z: q[0], r: Math.hypot(q[1], q[2]), w: W };
      }
    }
    return null;
  }

  /* =================== Bedienung =================== */
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [c2, c3]) {
      const r = c.parentElement.getBoundingClientRect();
      const w = Math.max(10, Math.round(r.width * dpr)), h = Math.max(10, Math.round(r.height * dpr));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; if (c === c2) v2.fitted = false; }
    }
  }
  let onPick = null;
  function bind(c, is3d) {
    const ptrs = new Map();
    let last = null, moved = 0, pinch = 0;
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = { x: e.clientX, y: e.clientY, b: e.button }; moved = 0; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
    c.addEventListener('pointermove', e => {
      const rc = c.getBoundingClientRect();
      if (ptrs.has(e.pointerId)) {
        ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (ptrs.size === 2) {
          const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinch > 0) zoom(d / pinch, (a.x + b.x) / 2 - rc.left, (a.y + b.y) / 2 - rc.top, is3d);
          pinch = d; moved = 99; last = null; DVIEW.dirty = true; return;
        }
        if (last) {
          const dx = e.clientX - last.x, dy = e.clientY - last.y;
          moved += Math.abs(dx) + Math.abs(dy);
          if (is3d && last.b !== 2 && !e.shiftKey) { cam.yaw -= dx * 0.008; cam.pitch = Math.max(-1.45, Math.min(1.45, cam.pitch + dy * 0.008)); }
          else if (is3d) {
            const s = cam.dist * 0.0016;
            const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
            cam.tx -= dx * s * cy; cam.tz += dx * s * sy; cam.ty += dy * s;
          } else { v2.ox += dx; v2.oy += dy; }
          last.x = e.clientX; last.y = e.clientY;
          DVIEW.dirty = true;
        }
      }
    });
    const up = e => {
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = 0;
      if (last && moved < 6 && onPick) { const rc = c.getBoundingClientRect(), px = e.clientX - rc.left, py = e.clientY - rc.top; onPick(is3d ? pick3D(px, py) : toWorld(px, py)); }
      last = null;
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); const rc = c.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - rc.left, e.clientY - rc.top, is3d); DVIEW.dirty = true; }, { passive: false });
    c.addEventListener('dblclick', () => { DVIEW.fit(); });
    c.addEventListener('contextmenu', e => e.preventDefault());
  }
  function zoom(f, px, py, is3d) {
    if (is3d) { cam.dist = Math.max(10, Math.min(9000, cam.dist / f)); return; }
    const z = (px - v2.ox) / v2.s, r = (v2.oy - py) / v2.s;
    v2.s = Math.max(0.3, Math.min(400, v2.s * f));
    v2.ox = px - z * v2.s; v2.oy = py + r * v2.s;
  }
  function toWorld(px, py) {
    const z = (px - v2.ox) / v2.s, ry = (v2.oy - py) / v2.s;
    const r = Math.abs(ry);
    if (!scene.opt.measure) return { z, r, raw: true };
    return snap(z, r) || { z, r, raw: true };
  }

  return {
    scene, COL, toolColor, drawEbene,
    dirty: true, has3D: false,
    init(canvas2d, canvas3d) {
      c2 = canvas2d; c3 = canvas3d;
      this.has3D = initGL();
      bind(c2, false); bind(c3, true);
      new ResizeObserver(() => { resize(); this.dirty = true; }).observe(c2.parentElement);
      resize();
    },
    setMode(m) { mode = m === '3d' && this.has3D ? '3d' : '2d'; c2.hidden = mode !== '2d'; c3.hidden = mode !== '3d'; resize(); this.dirty = true; return mode; },
    get mode() { return mode; },
    fit(ganz) { if (mode === '2d') fit2D(); else fit3D(ganz); this.dirty = true; },
    front() { cam.yaw = 0; cam.pitch = 0; this.dirty = true; },
    // neues Werkstück (scene.grid): eingepasst wird nur bei geänderten Rohteilmaßen, sonst bleibt der Ausschnitt stehen
    resetGrid() {
      const g = scene.grid, k = [g.R, g.L, g.E].join();
      bilder = null; chunkGrid = null; chuckFor = null; spaeter = false;
      if (k !== masse) { masse = k; v2.fitted = false; fit3D(); }
      this.dirty = true;
    },
    draw(dt) { resize(); if (mode === '2d') draw2D(); else draw3D(dt); this.dirty = spaeter; spaeter = false; },
    onPick(f) { onPick = f; },
    // Bildschirmlage eines Messpunkts (CSS-Pixel)
    project(p) {
      if (mode === '2d' || !p.w) return [X(p.z), Y(p.r)];
      const W = c3.width / dpr, H = c3.height / dpr;
      const P = persp(0.6, W / H, Math.max(1, cam.dist * 0.02), cam.dist * 6 + 1000), V = mal(lookAt(eye(), [cam.tx, cam.ty, cam.tz], [0, 1, 0]), kippen());
      const m = (A, v) => [0, 1, 2, 3].map(i => A[i] * v[0] + A[4 + i] * v[1] + A[8 + i] * v[2] + A[12 + i] * v[3]);
      const c = m(P, m(V, [p.w[0], p.w[1], p.w[2], 1]));
      if (c[3] <= 0) return null;
      return [(c[0] / c[3] * 0.5 + 0.5) * W, (0.5 - c[1] / c[3] * 0.5) * H];
    },
    camState(v) { if (v) { Object.assign(cam, v); this.dirty = true; return; } return { ...cam }; },
    /* Bauteil setzen (Ergebnis von DFT.build) oder mit null wieder weglassen */
    bauteil(n) {
      teil = n && gl ? { netz: n, ganz: DFT.dreiecke(n), halb: DFT.dreiecke(n.halb) } : null;
      if (teil) { mkBuf('teilG', teil.ganz.pos, teil.ganz.nor); mkBuf('teilH', teil.halb.pos, teil.halb.nor); }
      this.dirty = true;
    },
    stl(name) {
      const g = scene.grid; if (!g) return null;
      if (teil) { const pos = new Float32Array(teil.netz.pos); for (let i = 2; i < pos.length; i += 3) pos[i] -= scene.wz; return PAL_FT.stl({ pos, tri: teil.netz.tri }, 'Drehteil ' + (name || '')); }
      const m = g.fr ? DFR.netz(g, null) : DMAT.revolve(DMAT.loops(g, 2), { seg: 120 });
      const pos = new Float32Array(m.pos); for (let i = 0; i < pos.length; i += 3) pos[i] -= scene.wz;
      return DMAT.stl({ pos, nor: m.nor });
    },
    get spinning() { return scene.spin && mode === '3d' && !scene.opt.part; }
  };
})();
