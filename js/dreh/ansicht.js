/* ===== CNC-Lab Drehen: Ansichten =====
   2D: Halbschnitt in der (z, r)-Ebene (Canvas 2D), oben das Werkstück mit Werkzeug, unten gespiegelt.
   3D: Rotationskörper im Futter (WebGL2), wahlweise im Halbschnitt.
   Die App übergibt die Szene in DVIEW.scene und ruft DVIEW.draw(). */
const DVIEW = (() => {
  'use strict';
  const COL = { G0: '#e6474d', G1: '#12b887', G2: '#4dabf7', G3: '#8c80fa', G33: '#f08c3a', contour: '#f5b700' };
  const scene = {
    grid: null, stock: null, tools: {}, tool: 0, P: { z: 0, r: 0 }, moves: [], upto: 0, contours: [], wz: 0, spin: 0,
    opt: { path: true, contour: true, mirror: true, chuck: true, holder: true, cut: false, part: false, measure: false }
  };
  let mode = '2d', c2, c3, dpr = 1;
  const v2 = { s: 4, ox: 100, oy: 200, fitted: false };

  /* =================== 2D =================== */
  let masse = '';
  let img = null, imgCtx = null, imgData = null, imgVer = -1, imgGrid = null;
  function buildImg() {
    const g = scene.grid;
    img = document.createElement('canvas'); img.width = g.nz; img.height = g.nr;
    imgCtx = img.getContext('2d');
    imgData = imgCtx.createImageData(g.nz, g.nr);
    imgGrid = g; imgVer = -1;
    g.dirty = { j0: 0, j1: g.nr - 1, i0: 0, i1: g.nz - 1 };
  }
  function updImg() {
    const g = scene.grid;
    if (!g) return;
    if (imgGrid !== g || !img) buildImg();
    if (imgVer === g.ver && !g.dirty) return;
    const d = g.dirty || { j0: 0, j1: g.nr - 1, i0: 0, i1: g.nz - 1 };
    const u32 = new Uint32Array(imgData.data.buffer);
    const light = document.documentElement.dataset.theme === 'light';
    const base = light ? [150, 160, 171] : [176, 185, 195];
    for (let j = d.j0; j <= d.j1; j++) {
      // Bildzeile: oben = großer Radius
      const y = g.nr - 1 - j, row = j * g.nz, f = 0.86 + 0.14 * (j / g.nr);
      const c = (255 << 24) | (Math.round(base[2] * f) << 16) | (Math.round(base[1] * f) << 8) | Math.round(base[0] * f);
      for (let i = d.i0; i <= d.i1; i++) u32[y * g.nz + i] = g.cells[row + i] ? c : 0;
    }
    imgCtx.putImageData(imgData, 0, 0, d.i0, g.nr - 1 - d.j1, d.i1 - d.i0 + 1, d.j1 - d.j0 + 1);
    g.dirty = null; imgVer = g.ver;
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
    ctx.drawImage(img, zx, Y(g.nr * g.h), zw, hh);
    if (scene.opt.mirror) { ctx.save(); ctx.translate(0, Ym(0) * 2); ctx.scale(1, -1); ctx.drawImage(img, zx, Y(g.nr * g.h), zw, hh); ctx.restore(); }
    // Drehachse
    ctx.strokeStyle = ink + '.45)'; ctx.lineWidth = 1; ctx.setLineDash([14, 4, 3, 4]);
    ctx.beginPath(); ctx.moveTo(0, Y(0)); ctx.lineTo(W, Y(0)); ctx.stroke(); ctx.setLineDash([]);
    // Kontur der Zyklen
    if (scene.opt.contour) {
      ctx.strokeStyle = COL.contour; ctx.lineWidth = 2;
      for (const c of scene.contours) for (const el of c.els) { ctx.beginPath(); el.pts.forEach((p, k) => { if (k) ctx.lineTo(X(p.z), Y(p.r)); else ctx.moveTo(X(p.z), Y(p.r)); }); ctx.stroke(); }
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
      const P = scene.P;
      if (scene.opt.holder) { ctx.fillStyle = light ? 'rgba(60,68,77,.85)' : 'rgba(70,78,88,.92)'; for (const hp of holderOf(t)) { poly2(ctx, hp.poly, P); ctx.fill(); } }
      ctx.fillStyle = toolColor(t); poly2(ctx, formOf(t), P); ctx.fill();
      ctx.strokeStyle = ink + '.7)'; ctx.lineWidth = 1; ctx.stroke();
      // Bezugspunkt P
      ctx.fillStyle = '#e6474d'; ctx.beginPath(); ctx.arc(X(P.z), Y(P.r), 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  function toolColor(t) {
    if (t.color) return t.color;
    const T = DREH.TOOLTYPES[t.typ] || {};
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
    const solid = (zz, rr) => DMAT.solidAt(g, zz, rr);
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
  let gl = null, prog = null, progL = null, uf = null, ul = null;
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
      precision highp float; in vec3 vN; in vec3 vW; uniform vec3 uC; uniform vec3 uEye; uniform float uSpec; out vec4 o;
      void main(){ vec3 N = normalize(vN); vec3 V = normalize(uEye - vW); if (dot(N,V) < 0.0) N = -N;
        vec3 L1 = normalize(vec3(0.35, 0.8, 0.55)), L2 = normalize(vec3(-0.6, 0.2, 0.4));
        float d = max(dot(N,L1),0.0)*0.62 + max(dot(N,L2),0.0)*0.22 + 0.28 + 0.08*N.y;
        float s = pow(max(dot(N, normalize(L1+V)),0.0), 48.0) * uSpec;
        o = vec4(uC*d + vec3(s), 1.0); }`;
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
    try { prog = mk(vs, fs); progL = mk(vsl, fsl); uf = orte(prog, 'uP', 'uV', 'uM', 'uC', 'uEye', 'uSpec'); ul = orte(progL, 'uP', 'uV', 'uC'); } catch (e) { console.error(e); gl = null; return false; }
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
    if (T.bohr) { const R = Math.max(0.5, (+t.d || 10) / 2), tipL = R / Math.tan(DREH.drillHalf(t)), Lf = Math.max(20, +t.L || Math.max(40, R * 6)); ins = cylinder(0, tipL + Lf, 0, R, tipL); }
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
  let chuckFor = null, linienFuer = null;
  const BAHNEN = ['G0', 'G1', 'G2', 'G3', 'G33'], bahn = { moves: null, upto: -2, contours: null };
  // Werkstück in Abschnitten: neu gerechnet werden nur Abschnitte, in denen sich der Werkstoff geändert hat
  function updPart() {
    const g = scene.grid; if (!g) return;
    const opt = scene.opt.cut ? 'c' : 'f';
    if (chunkGrid !== g || chunkOpt !== opt) { chunkGrid = g; chunkOpt = opt; g.cd.fill(1); for (let c = g.nc; c < nChunks; c++) if (buf['part' + c]) buf['part' + c].count = 0; nChunks = g.nc; }
    for (let c = 0; c < g.nc; c++) {
      if (!g.cd[c]) continue;
      g.cd[c] = 0;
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
  function fit3D() {
    const g = scene.grid; if (!g) return;
    const ch = g.chuck;
    const z0 = scene.opt.part ? g.z0 : ch.body.z0, z1 = g.z0 + g.L + (scene.opt.part ? 0 : 25);
    cam.tx = (z0 + z1) / 2; cam.ty = 0; cam.tz = 0;
    const asp = c3 && c3.height ? c3.width / c3.height : 1.4;
    const lz = z1 - z0, dr = 2 * (scene.opt.part ? g.R : ch.body.r1);
    // passend für Länge (waagerecht) und Durchmesser (senkrecht), Öffnungswinkel 0,6 rad
    cam.dist = 1.2 * Math.max(lz / asp, dr) / (2 * Math.tan(0.3)) + 10;
  }
  const RX = a => [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1];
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
    updPart();
    const P = persp(0.6, W / H, Math.max(1, cam.dist * 0.02), cam.dist * 6 + 1000);
    const E = eye(), V = lookAt(E, [cam.tx, cam.ty, cam.tz], [0, 1, 0]);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(uf.uP, false, P); gl.uniformMatrix4fv(uf.uV, false, V); gl.uniform3fv(uf.uEye, E);
    if (scene.spin && !scene.opt.part) spinA += Math.min(0.08, (dt || 16) / 1000 * Math.min(scene.spinN || 300, 900) / 60 * 2 * Math.PI * 0.08);
    const draw = (b, col, M, spec = 0.35) => { if (!b || !b.count) return; gl.uniformMatrix4fv(uf.uM, false, M || I4); gl.uniform3fv(uf.uC, col); gl.uniform1f(uf.uSpec, spec); gl.bindVertexArray(b.vao); gl.drawArrays(gl.TRIANGLES, 0, b.count); };
    const R = RX(spinA);
    if (!scene.opt.part && scene.opt.chuck) { draw(buf.chuck, [0.33, 0.36, 0.4], R, 0.2); draw(buf.jaws, [0.45, 0.49, 0.53], R, 0.3); }
    for (let c = 0; c < g.nc; c++) draw(buf['part' + c], light ? [0.66, 0.7, 0.75] : [0.72, 0.76, 0.8], scene.opt.cut ? I4 : R, 0.45);
    const t = scene.tools[scene.tool];
    if (t && !scene.opt.part) {
      const tm = toolMesh(t, !!scene.opt.holder), TM = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, scene.P.z, scene.P.r, 0, 1];
      if (tm.hol) draw(tm.hol, [0.27, 0.3, 0.34], TM, 0.25);
      draw(tm.ins, hexRgb(toolColor(t)), TM, 0.5);
    }
    // Achse und Bahn als Linien
    gl.useProgram(progL);
    gl.uniformMatrix4fv(ul.uP, false, P); gl.uniformMatrix4fv(ul.uV, false, V);
    const linien = (name, col) => { const b = buf[name]; if (!b || !b.count) return; gl.uniform3fv(ul.uC, col); gl.bindVertexArray(b.vao); gl.drawArrays(gl.LINES, 0, b.count); };
    if (linienFuer !== g) { mkBuf('axis', new Float32Array([g.z0 - 20, 0, 0, g.z0 + g.L + 30, 0, 0])); linienFuer = g; }
    linien('axis', light ? [0.4, 0.45, 0.5] : [0.55, 0.6, 0.65]);
    if (scene.opt.path && !scene.opt.part) {
      if (bahn.moves !== scene.moves || bahn.upto !== scene.upto) {
        bahn.moves = scene.moves; bahn.upto = scene.upto;
        const by = Object.fromEntries(BAHNEN.map(k => [k, []]));
        for (let i = 0; i <= Math.min(scene.upto, scene.moves.length - 1); i++) { const m = scene.moves[i]; (by[m.kind] || by.G1).push(m.a.z, m.a.r, 0.05, m.b.z, m.b.r, 0.05); }
        for (const k of BAHNEN) mkBuf('path' + k, new Float32Array(by[k]));
      }
      for (const k of BAHNEN) linien('path' + k, hexRgb(COL[k]));
    }
    if (scene.opt.contour && !scene.opt.part) {
      if (bahn.contours !== scene.contours) {
        bahn.contours = scene.contours; const q = [];
        for (const c of scene.contours) for (const el of c.els) for (let i = 1; i < el.pts.length; i++) q.push(el.pts[i - 1].z, el.pts[i - 1].r, 0.1, el.pts[i].z, el.pts[i].r, 0.1);
        mkBuf('kontur', new Float32Array(q));
      }
      linien('kontur', hexRgb(COL.contour));
    }
    gl.bindVertexArray(null);
  }
  const hexRgb = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

  // Strahl durch den Bildpunkt → erster Treffer auf dem Werkstück (für Messen in 3D)
  function pick3D(px, py) {
    const g = scene.grid; if (!g) return null;
    const W = c3.width / dpr, H = c3.height / dpr;
    const E = eye(), T = [cam.tx, cam.ty, cam.tz];
    const f = [T[0] - E[0], T[1] - E[1], T[2] - E[2]], fl = Math.hypot(...f); const F = f.map(x => x / fl);
    const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let Rr = crs(F, [0, 1, 0]); const rl = Math.hypot(...Rr); Rr = Rr.map(x => x / rl); const U = crs(Rr, F);
    const t = Math.tan(0.3), x = (2 * px / W - 1) * t * W / H, y = (1 - 2 * py / H) * t;
    let d = [F[0] + Rr[0] * x + U[0] * y, F[1] + Rr[1] * x + U[1] * y, F[2] + Rr[2] * x + U[2] * y];
    const dl = Math.hypot(...d); d = d.map(q => q / dl);
    const M = scene.opt.cut ? null : RX(-spinA);
    const st = g.h * 0.5;
    for (let s = 0; s < cam.dist * 3; s += st) {
      const w = [E[0] + d[0] * s, E[1] + d[1] * s, E[2] + d[2] * s];
      let p = w;
      if (M) p = [p[0], p[1] * M[5] + p[2] * M[9], p[1] * M[6] + p[2] * M[10]];
      if (scene.opt.cut && p[2] > 0) continue;
      const r = Math.hypot(p[1], p[2]);
      if (r > g.R + 1) continue;
      if (DMAT.solidAt(g, p[0], r)) {
        // genauer: zwischen letztem freien und erstem Werkstoffpunkt eingrenzen
        let a = s - st, b = s;
        for (let n = 0; n < 16; n++) {
          const m = (a + b) / 2; let q = [E[0] + d[0] * m, E[1] + d[1] * m, E[2] + d[2] * m];
          if (M) q = [q[0], q[1] * M[5] + q[2] * M[9], q[1] * M[6] + q[2] * M[10]];
          if (DMAT.solidAt(g, q[0], Math.hypot(q[1], q[2]))) b = m; else a = m;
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
    if (is3d) { cam.dist = Math.max(10, Math.min(4000, cam.dist / f)); return; }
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
    scene, COL, toolColor,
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
    fit() { if (mode === '2d') fit2D(); else fit3D(); this.dirty = true; },
    front() { cam.yaw = 0; cam.pitch = 0; this.dirty = true; },
    // neues Werkstück (scene.grid): eingepasst wird nur bei geänderten Rohteilmaßen, sonst bleibt der Ausschnitt stehen
    resetGrid() {
      const g = scene.grid, k = [g.R, g.L, g.E].join();
      img = null; chunkGrid = null; chuckFor = null;
      if (k !== masse) { masse = k; v2.fitted = false; fit3D(); }
      this.dirty = true;
    },
    draw(dt) { resize(); if (mode === '2d') draw2D(); else draw3D(dt); this.dirty = false; },
    onPick(f) { onPick = f; },
    // Bildschirmlage eines Messpunkts (CSS-Pixel)
    project(p) {
      if (mode === '2d' || !p.w) return [X(p.z), Y(p.r)];
      const W = c3.width / dpr, H = c3.height / dpr;
      const P = persp(0.6, W / H, Math.max(1, cam.dist * 0.02), cam.dist * 6 + 1000), V = lookAt(eye(), [cam.tx, cam.ty, cam.tz], [0, 1, 0]);
      const m = (A, v) => [0, 1, 2, 3].map(i => A[i] * v[0] + A[4 + i] * v[1] + A[8 + i] * v[2] + A[12 + i] * v[3]);
      const c = m(P, m(V, [p.w[0], p.w[1], p.w[2], 1]));
      if (c[3] <= 0) return null;
      return [(c[0] / c[3] * 0.5 + 0.5) * W, (0.5 - c[1] / c[3] * 0.5) * H];
    },
    camState(v) { if (v) { Object.assign(cam, v); this.dirty = true; return; } return { ...cam }; },
    stl() {
      const g = scene.grid; if (!g) return null;
      const lps = DMAT.loops(g, 2), m = DMAT.revolve(lps, { seg: 120 });
      const pos = new Float32Array(m.pos); for (let i = 0; i < pos.length; i += 3) pos[i] -= scene.wz;
      return DMAT.stl({ pos, nor: m.nor });
    },
    get spinning() { return scene.spin && mode === '3d' && !scene.opt.part; }
  };
})();
