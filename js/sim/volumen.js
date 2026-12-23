/* ===== 3D-Materialmodell in Hintergrund-Threads =====
   Ein Thread zerspant (VoxStock aus pal-kern.js), mehrere Threads bauen daraus parallel die Oberfläche (Dreiecksnetz je Block).
   Der Hauptthread zeichnet nur noch – die Bedienung bleibt flüssig, auch wenn viel Material abgetragen wird.
   Gehen Threads nicht (sehr alter Browser, Sicherheitsrichtlinie), rechnet alles wie bisher im Hauptthread (PAL.VoxStock). */
const PAL_VOX = (() => {
  /* ---------- Zerspan-Thread ---------- */
  function CUT() {
    let V = null, tools = [], ver = 0;
    const ports = [], load = [], pending = new Set(), inflight = new Set(), seq = new Map();
    const take = () => { for (const ch of V.dirty) pending.add(ch); V.dirty.clear(); };
    // Ausschnitt eines Blocks mit 3 Rasterpunkten Rand (für Normalen und Kanten); null = Block ohne Oberfläche
    function slab(ch) {
      const { nx, ny, nz, S, D, T } = V, sk = nx * ny;
      const a = ch % V.cnx, b = Math.floor(ch / V.cnx) % V.cny, e = Math.floor(ch / (V.cnx * V.cny));
      const ci0 = a * S, ci1 = Math.min((a + 1) * S, nx - 1), cj0 = b * S, cj1 = Math.min((b + 1) * S, ny - 1), ck0 = e * S, ck1 = Math.min((e + 1) * S, nz - 1);
      // Vorzeichen im Block (Eckpunkte der Zellen) einheitlich → keine Fläche
      let pos = false, neg = false;
      scan: for (let k = Math.max(0, ck0 - 1); k <= ck1; k++) for (let j = Math.max(0, cj0 - 1); j <= cj1; j++) {
        let q = Math.max(0, ci0 - 1) + nx * j + sk * k;
        for (let i = Math.max(0, ci0 - 1); i <= ci1; i++, q++) { if (D[q] > 0) pos = true; else neg = true; if (pos && neg) break scan; }
      }
      if (!(pos && neg)) return null;
      const oi = Math.max(0, ci0 - 3), oj = Math.max(0, cj0 - 3), ok = Math.max(0, ck0 - 3);
      const wx = Math.min(nx - 1, ci1 + 3) - oi + 1, wy = Math.min(ny - 1, cj1 + 3) - oj + 1, wz = Math.min(nz - 1, ck1 + 3) - ok + 1;
      const d = new Int8Array(wx * wy * wz), t = new Uint8Array(wx * wy * wz);
      for (let k = 0; k < wz; k++) for (let j = 0; j < wy; j++) {
        const src = oi + nx * (oj + j) + sk * (ok + k), dst = wx * (j + wy * k);
        d.set(D.subarray(src, src + wx), dst); t.set(T.subarray(src, src + wx), dst);
      }
      return { D: d, T: t, wx, wy, wz, c: V.c, gx: V.gx + oi * V.c, gy: V.gy + oj * V.c, gz: V.gz + ok * V.c,
        r: [ci0 - oi, ci1 - oi, cj0 - oj, cj1 - oj, ck0 - ok, ck1 - ok] };
    }
    function dispatch() {
      if (!V) return;
      const cap = Math.max(2, ports.length * 2);
      for (const ch of pending) {
        if (inflight.has(ch)) continue;
        if (ports.length && inflight.size >= cap) break;
        pending.delete(ch);
        const s = (seq.get(ch) || 0) + 1; seq.set(ch, s);
        const job = slab(ch);
        if (!job) { postMessage({ t: 'mesh', ver, ch, seq: s, empty: true }); continue; }
        if (!ports.length) {   // keine Oberflächen-Threads: hier selbst rechnen
          const mm = V.meshChunk(ch);
          const pos = new Float32Array(mm.pos), nor = new Float32Array(mm.nor), tid = new Uint8Array(mm.tid), idx = new Uint32Array(mm.idx);
          postMessage({ t: 'mesh', ver, ch, seq: s, pos, nor, tid, idx }, [pos.buffer, nor.buffer, tid.buffer, idx.buffer]);
          continue;
        }
        let w = 0; for (let u = 1; u < load.length; u++) if (load[u] < load[w]) w = u;
        load[w]++; inflight.add(ch);
        ports[w].postMessage({ ...job, ch, seq: s, ver, w }, [job.D.buffer, job.T.buffer]);
      }
    }
    // Bei vielen offenen Blöcken nicht alles in einem Zug: Zerspanaufträge sollen dazwischenkommen
    let tick = null;
    const later = () => { if (!tick) tick = setTimeout(() => { tick = null; dispatch(); if (pending.size && !ports.length) later(); }, 0); };
    self.onmessage = e => {
      const m = e.data;
      if (m.t === 'ping') postMessage({ t: 'pong' });
      else if (m.t === 'port') {
        ports.push(m.port); load.push(0);
        m.port.onmessage = ev => { inflight.delete(ev.data.ch); load[ev.data.w] = Math.max(0, load[ev.data.w] - 1); dispatch(); };
      } else if (m.t === 'init') {
        V = new PAL.VoxStock(m.L, m.B, m.H, m.x0, m.y0, m.c, PAL.stockShape(m.stock));
        ver = m.ver; pending.clear(); take(); later();
      } else if (m.t === 'tools') tools = m.tools.map(t => (t ? PAL.toolSDF(t) : null));
      else if (m.t === 'reset') { if (!V) return; V.reset(); ver = m.ver; take(); later(); }
      else if (m.t === 'sweep') {
        if (!V || m.ver !== ver) return;
        const res = [];
        for (const op of m.ops) { const tl = tools[op.ti]; res.push(tl ? V.sweep(op.pts, op.n, tl, op.id, op.sharp) : 0); }
        postMessage({ t: 'cut', ver, removed: V.removed, res, tags: m.tags });
        take(); dispatch(); if (!ports.length && pending.size) later();
      }
    };
  }
  /* ---------- Oberflächen-Thread ---------- */
  function MESH() {
    self.onmessage = e => {
      const m = e.data;
      if (m.t === 'ping') { postMessage({ t: 'pong' }); return; }
      if (m.t !== 'port') return;
      const port = m.port;
      port.onmessage = ev => {
        const j = ev.data;
        const mini = Object.create(PAL.VoxStock.prototype);
        Object.assign(mini, { nx: j.wx, ny: j.wy, nz: j.wz, c: j.c, D: j.D, T: j.T, gx: j.gx, gy: j.gy, gz: j.gz });
        const mm = mini.meshRange(...j.r);
        const pos = new Float32Array(mm.pos), nor = new Float32Array(mm.nor), tid = new Uint8Array(mm.tid), idx = new Uint32Array(mm.idx);
        postMessage({ t: 'mesh', ver: j.ver, ch: j.ch, seq: j.seq, pos, nor, tid, idx }, [pos.buffer, nor.buffer, tid.buffer, idx.buffer]);
        port.postMessage({ ch: j.ch, w: j.w });
      };
    };
  }

  /* ---------- Hauptthread ---------- */
  const API = { failed: false, ready: false, threads: 0, onFail: null, onDirty: null };
  let cutW = null, meshW = [], cur = null, verCount = 0;
  function fail(why) {
    if (API.failed) return;
    API.failed = true; API.ready = false;
    try { cutW && cutW.terminate(); for (const w of meshW) w.terminate(); } catch (e) { /* egal */ }
    cutW = null; meshW = [];
    if (typeof console !== 'undefined') console.warn('3D-Materialmodell: Hintergrund-Threads nicht verfügbar – rechne im Hauptthread.', why || '');
    if (API.onFail) API.onFail();
  }
  function onMsg(e) {
    const m = e.data, P = cur;
    if (m.t === 'pong') { API.ready = true; return; }
    if (!P || m.ver !== P.ver) return;
    if (m.t === 'cut') {
      P.removed = m.removed;
      if (P.onCut) for (let i = 0; i < m.res.length; i++) if (m.res[i]) P.onCut(m.tags[i], m.res[i]);
    } else if (m.t === 'mesh') {
      if ((P.seq.get(m.ch) || 0) > m.seq) return;
      P.seq.set(m.ch, m.seq);
      if (m.empty || !m.idx.length) P.cache.delete(m.ch); else P.cache.set(m.ch, { pos: m.pos, nor: m.nor, tid: m.tid, idx: m.idx });
      P.dirty.add(m.ch);
      if (API.onDirty) API.onDirty();
    }
  }
  function start() {
    if (cutW || API.failed) return !API.failed;
    try {
      if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof PAL_FACTORY !== 'function' || typeof NC_FACTORY !== 'function') throw new Error('keine Worker');
      const kern = `const NC = (${NC_FACTORY.toString()})();\nconst PAL = (${PAL_FACTORY.toString()})();\n`;
      const url = f => URL.createObjectURL(new Blob([kern, `(${f.toString()})();`], { type: 'text/javascript' }));
      const uC = url(CUT), uM = url(MESH);
      cutW = new Worker(uC);
      cutW.onmessage = onMsg; cutW.onerror = ev => { ev.preventDefault && ev.preventDefault(); fail(ev.message); };
      // Kerne: einer für die Bedienung, einer zum Zerspanen, der Rest (höchstens 6) für die Oberfläche
      const n = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 2));
      for (let i = 0; i < n; i++) {
        const w = new Worker(uM);
        w.onmessage = onMsg; w.onerror = ev => { ev.preventDefault && ev.preventDefault(); fail(ev.message); };
        const ch = new MessageChannel();
        cutW.postMessage({ t: 'port', port: ch.port1 }, [ch.port1]); w.postMessage({ t: 'port', port: ch.port2 }, [ch.port2]);
        meshW.push(w);
      }
      API.threads = n + 1;
      cutW.postMessage({ t: 'ping' });
      return true;
    } catch (e) { fail(e && e.message); return false; }
  }
  class Proxy {
    constructor(st, stock, c) {
      const pad = 2;
      this.isProxy = true; this.L = st.L; this.B = st.B; this.H = st.H; this.x0 = st.x0; this.y0 = st.y0; this.c = c;
      this.nx = Math.ceil(st.L / c) + 2 * pad + 1; this.ny = Math.ceil(st.B / c) + 2 * pad + 1; this.nz = Math.ceil(st.H / c) + 2 * pad + 1;
      this.S = 24; this.cnx = Math.ceil((this.nx - 1) / this.S); this.cny = Math.ceil((this.ny - 1) / this.S); this.cnz = Math.ceil((this.nz - 1) / this.S);
      this.dirty = new Set(); this.cache = new Map(); this.seq = new Map(); this.removed = 0; this.onCut = null;
      this.ops = []; this.tags = []; this.flushQ = false;
      this.ver = ++verCount;
      cutW.postMessage({ t: 'init', ver: this.ver, L: st.L, B: st.B, H: st.H, x0: st.x0, y0: st.y0, c, stock });
    }
    setTools(tools) { cutW && cutW.postMessage({ t: 'tools', tools: JSON.parse(JSON.stringify(tools)) }); }
    reset() {
      this.ops = []; this.tags = []; this.removed = 0;
      this.ver = ++verCount;
      cutW && cutW.postMessage({ t: 'reset', ver: this.ver });
    }
    // Bahnstück zerspanen (asynchron); das Ergebnis (Kollisionen) kommt über onCut(tag, flags)
    sweepAsync(pts, n, ti, id, sharp, tag) {
      this.ops.push({ pts: pts.map(p => ({ x: p.x, y: p.y, z: p.z })), n, ti, id, sharp }); this.tags.push(tag);
      if (!this.flushQ) { this.flushQ = true; queueMicrotask(() => this.flush()); }
      return 0;
    }
    flush() {
      this.flushQ = false;
      if (!this.ops.length || !cutW) return;
      cutW.postMessage({ t: 'sweep', ver: this.ver, ops: this.ops, tags: this.tags });
      this.ops = []; this.tags = [];
    }
    meshChunk(ch) { return this.cache.get(ch) || { pos: [], nor: [], tid: [], idx: [] }; }
  }
  API.make = (st, stock, c) => {
    if (API.failed || !start()) return null;
    try { cur = new Proxy(st, stock, c); return cur; } catch (e) { fail(e && e.message); return null; }
  };
  return API;
})();
