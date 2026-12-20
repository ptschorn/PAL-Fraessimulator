/* ===== 3D-Darstellung (WebGPU) und Umschalten 3D/2D =====
   Teil der Simulator-Oberfläche (oberflaeche.js). Gemeinsame Werte und Funktionen kommen über UI;
   „UI.name“ wird erst beim Zugriff gelesen (Werte, die sich ändern oder später entstehen). */
(globalThis.PALUI = globalThis.PALUI || {}).ansicht3d = UI => {
  const { $, COOL_NOZ, COOL_TIP, G3, GFX, GPUHINT, MO, PAL_COLORS, S, SIM, ST, VISE_H, CHUCK_H, cam, hex, init2D,
    make2D, saveState, swivelAngles, swivelPivot, ta, toInt, toolColor } = UI;
  /* ---------- Umschalten 3D / 2D ---------- */
  let VIEW2D = false;
  let R2 = null;
  // 3D nicht möglich (nachträglich): bei 2D bleiben, Umschalter ausblenden
  function fallback2D(reason) {
    $('noGLWhy').textContent = (reason ? `Grund: ${reason}. ` : '') + GPUHINT;
    $('noGL').hidden = false;
    $('noGLClose').onclick = () => { $('noGL').hidden = true; };
    setDim('2d'); $('dimSw').hidden = true;
  }
  if (!navigator.gpu) init2D('Dieser Browser stellt kein WebGPU bereit');
  else {
    R2 = make2D($('gl2d'));
    GFX.buildStock = () => { G3.buildStock(); R2.buildStock(); };
    GFX.fit = whole => { G3.fit(whole); R2.fit(); };
    GFX.draw = cs => (VIEW2D ? R2.draw(cs) : G3.draw(cs));
    GFX.fit2D = R2.fit;
    document.querySelectorAll('[data-view="top"]').forEach(b => b.addEventListener('click', () => { if (VIEW2D) R2.fit(); }));
    (async () => {
      try {
        const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
        if (!adapter) throw new Error('kein passender Grafikadapter gefunden');
        const device = await adapter.requestDevice();
        const gctx = UI.canvas.getContext('webgpu');
        if (!gctx) throw new Error('WebGPU-Zeichenfläche nicht verfügbar');
        device.lost.then(info => { if (info.reason !== 'destroyed') fallback2D('Der Grafikkontext ist abgestürzt'); });
        device.addEventListener('uncapturederror', ev => console.error('WebGPU:', ev.error && ev.error.message));
        setup3D(device, gctx);
        if (UI.stock) GFX.buildFixture();
        if (SIM.res) GFX.buildPath();
        G3.fit(true); GFX.dirty = true;
      } catch (e) { console.error(e); fallback2D('3D konnte nicht gestartet werden (' + String(e.message || e).slice(0, 120) + ')'); }
    })();
  }
  const ONLY3D = '#btnEdges,#btnCabin,[data-view="iso"],[data-view="front"],[data-view="right"],#btnOrtho,#btnMachine,#btnTable,#btnChips,#btnCool,#vsecFx';
  const hid3 = new Map();
  function setDim(d) {
    if (!R2) return;
    const two = d === '2d';
    if (two === VIEW2D) { syncDim(); return; }
    VIEW2D = two;
    UI.canvas.hidden = two; $('gl2d').hidden = !two;
    for (const b of document.querySelectorAll(ONLY3D)) {
      if (two) { hid3.set(b, b.hidden); b.hidden = true; } else if (hid3.has(b)) b.hidden = hid3.get(b);
    }
    $('btnSides').hidden = !two;
    if (two) { if (G3.measOff) G3.measOff(); ['lblW', 'lblM', 'lblWX', 'lblWY', 'lblWZ'].forEach(id => { if ($(id)) $(id).hidden = true; }); R2.invalidate(); R2.fit(); }
    else if (UI.stock) UI.stock.dirty = { i0: 0, j0: 0, i1: UI.stock.nx - 1, j1: UI.stock.ny - 1 };
    syncDim(); GFX.dirty = true;
  }
  function syncDim() { for (const b of document.querySelectorAll('#dimSw [data-dim]')) b.setAttribute('aria-pressed', String((b.dataset.dim === '2d') === VIEW2D)); }
  $('dimSw').addEventListener('click', e => { const b = e.target.closest('[data-dim]'); if (b) setDim(b.dataset.dim); });
  syncDim();
  function setup3D(device, gctx) {
    const format = navigator.gpu.getPreferredCanvasFormat();
    // Testbetrieb (window.PAL_OFFSCREEN): nur in eine eigene Textur zeichnen und per GFX.capture auslesen
    const OFF = !!window.PAL_OFFSCREEN;
    if (!OFF) gctx.configure({ device, format, alphaMode: 'opaque' });
    const SAMPLES = 4;
    const BU = GPUBufferUsage;

    /* --- Render-Ziele (Kantenglättung 4×, Tiefenpuffer) --- */
    let msTex = null, depthTex = null, msView = null, depthView = null, texW = 0, texH = 0, sceneTex = null, sceneView = null, fxaaBG = null;
    function targets() {
      if (UI.canvas.width === texW && UI.canvas.height === texH && msTex) return;
      if (msTex) msTex.destroy(); if (depthTex) depthTex.destroy();
      texW = UI.canvas.width; texH = UI.canvas.height;
      msTex = device.createTexture({ size: [texW, texH], sampleCount: SAMPLES, format, usage: GPUTextureUsage.RENDER_ATTACHMENT });
      depthTex = device.createTexture({ size: [texW, texH], sampleCount: SAMPLES, format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT });
      msView = msTex.createView(); depthView = depthTex.createView();
      if (sceneTex) sceneTex.destroy();
      // Zwischenbild für Kantenlinien + Nachglättung (FXAA)
      sceneTex = device.createTexture({ size: [texW, texH], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      sceneView = sceneTex.createView(); fxaaBG = null;
      edgeTargets(true);
    }

    /* --- Uniform-Ringpuffer: je Zeichenaufruf ein Block (dynamischer Offset) --- */
    const UB_SIZE = 512 * 1024, SLOT = 256, BIG = 1024;
    const ubuf = device.createBuffer({ size: UB_SIZE, usage: BU.UNIFORM | BU.COPY_DST });
    const ustage = new Float32Array(UB_SIZE / 4); let uoff = 0;
    function uput(arr, size = SLOT) {
      if (uoff + size > UB_SIZE) return UB_SIZE - BIG;   // (praktisch nie: über 2000 Zeichenaufrufe)
      const o = uoff; ustage.set(arr, o / 4); uoff += size; return o;
    }
    const bgl = (size) => device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: size } }] });
    const layS = bgl(SLOT), layB = bgl(BIG);
    const bgS = device.createBindGroup({ layout: layS, entries: [{ binding: 0, resource: { buffer: ubuf, size: SLOT } }] });
    const bgB = device.createBindGroup({ layout: layB, entries: [{ binding: 0, resource: { buffer: ubuf, size: BIG } }] });
    const plS = device.createPipelineLayout({ bindGroupLayouts: [layS] }), plB = device.createPipelineLayout({ bindGroupLayouts: [layB] });

    const LIGHT = `
      fn shade(n: vec3f, V: vec3f, c: vec3f, amb0: f32, dk: f32, spw: f32, spk: f32) -> vec3f {
        let L1 = normalize(vec3f(0.35, -0.55, 0.9)); let L2 = normalize(vec3f(-0.6, 0.45, 0.35));
        let d = max(dot(n, L1), 0.0) * dk + max(dot(n, L2), 0.0) * 0.24;
        let H = normalize(L1 + V); let sp = pow(max(dot(n, H), 0.0), spw) * spk;
        return c * (amb0 + d) + vec3f(sp);
      }`;
    const blendA = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
    const mkPipe = (layout, code, buffers, o = {}) => device.createRenderPipeline({
      layout,
      vertex: { module: device.createShaderModule({ code }), entryPoint: 'vs', buffers },
      fragment: { module: device.createShaderModule({ code }), entryPoint: 'fs', targets: [o.blend ? { format, blend: blendA } : { format }] },
      primitive: { topology: o.topology || 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: o.depthWrite !== false, depthCompare: o.depthCompare || 'less' },
      multisample: { count: SAMPLES }
    });
    const V3 = loc => ({ arrayStride: 12, attributes: [{ shaderLocation: loc, offset: 0, format: 'float32x3' }] });

    /* --- Netze (Maschine, Werkzeug, Achsenpfeile) --- */
    const MESH = `
      struct U { vp: mat4x4f, eye: vec4f, off: vec4f, p0: vec4f, m0: vec4f, m1: vec4f, m2: vec4f };
      @group(0) @binding(0) var<uniform> u: U;
      fn mp(p: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, p) + u.m0.w, dot(u.m1.xyz, p) + u.m1.w, dot(u.m2.xyz, p) + u.m2.w); }
      fn mn(n: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, n), dot(u.m1.xyz, n), dot(u.m2.xyz, n)); }
      struct VO { @builtin(position) pos: vec4f, @location(0) n: vec3f, @location(1) c: vec3f, @location(2) w: vec3f };
      @vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f) -> VO {
        var o: VO; o.w = mp(p) + u.off.xyz; o.pos = u.vp * vec4f(o.w, 1.0); o.n = mn(n); o.c = c; return o;
      }
      ${LIGHT}
      @fragment fn fs(i: VO) -> @location(0) vec4f {
        let n = normalize(i.n); let V = normalize(u.eye.xyz - i.w);
        return vec4f(shade(n, V, i.c, 0.3, 0.7, 32.0, 0.4), u.off.w);
      }`;
    const meshBufs = [V3(0), V3(1), V3(2)];
    const meshPipe = mkPipe(plS, MESH, meshBufs);
    const meshPipeT = mkPipe(plS, MESH, meshBufs, { blend: true, depthWrite: false, depthCompare: 'always' });
    const meshPipeG = mkPipe(plS, MESH, meshBufs, { blend: true, depthWrite: false, depthCompare: 'less' });   // Glas, durchsichtige Kabine
    const gbuf = (arr, usage = BU.VERTEX) => {
      const size = Math.ceil(arr.byteLength / 4) * 4;
      const b = device.createBuffer({ size: Math.max(16, size), usage: usage | BU.COPY_DST });
      if (size) {
        let src = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
        if (size !== arr.byteLength) { const t = new Uint8Array(size); t.set(src); src = t; }
        device.queue.writeBuffer(b, 0, src);
      }
      return b;
    };
    function makeMesh(pos, nor, col) {
      return { bufs: [gbuf(new Float32Array(pos)), gbuf(new Float32Array(nor)), gbuf(new Float32Array(col))], count: pos.length / 3 };
    }
    const freeMesh = m => { if (m) for (const b of m.bufs) b.destroy(); };

    /* --- 3D-Materialmodell: Oberfläche aus dem Volumenmodell, mit Gewindegängen --- */
    const VOX = `
      struct U { vp: mat4x4f, eye: vec4f, off: vec4f, p0: vec4f, m0: vec4f, m1: vec4f, m2: vec4f, hole: array<vec4f, 24>, hz: array<vec4f, 24> };
      @group(0) @binding(0) var<uniform> u: U;
      fn mp(p: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, p) + u.m0.w, dot(u.m1.xyz, p) + u.m1.w, dot(u.m2.xyz, p) + u.m2.w); }
      fn mn(n: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, n), dot(u.m1.xyz, n), dot(u.m2.xyz, n)); }
      struct VO { @builtin(position) pos: vec4f, @location(0) n: vec3f, @location(1) c: vec3f, @location(2) w: vec3f, @location(3) l: vec3f };
      @vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec4f) -> VO {
        var o: VO; o.w = mp(p) + u.off.xyz; o.pos = u.vp * vec4f(o.w, 1.0); o.n = mn(n); o.c = c.rgb; o.l = p; return o;
      }
      ${LIGHT}
      @fragment fn fs(i: VO) -> @location(0) vec4f {
        var base = i.c; var spk = 1.0;
        let q = i.l;
        let hn = i32(u.p0.x);
        for (var k = 0; k < 24; k++) {
          if (k >= hn) { break; }
          let h = u.hole[k]; let hz = u.hz[k].xy;
          let dv = q.xy - h.xy; let rr = length(dv);
          if (rr > h.z * 0.7 && rr < h.z * 1.18 && q.z >= hz.x - 0.05 && q.z <= min(hz.y, u.p0.y) + 0.02) {
            let ph = (q.z - atan2(dv.y, dv.x) / 6.2831853 * h.w) / abs(h.w);
            let ridge = smoothstep(0.15, 0.85, abs(fract(ph) - 0.5) * 2.0);
            base = base * mix(0.55, 1.18, ridge); spk = spk * ridge;
          }
        }
        let vn = normalize(i.n);
        var fn0 = normalize(cross(dpdx(i.w), dpdy(i.w)));
        if (dot(fn0, vn) < 0.0) { fn0 = -fn0; }
        let n = select(vn, fn0, dot(fn0, vn) < 0.88);
        let V = normalize(u.eye.xyz - i.w);
        return vec4f(shade(n, V, base, 0.26 + 0.1 * n.z, 0.72, 48.0, 0.25 * spk), 1.0);
      }`;
    const voxBufs = [V3(0), V3(1), { arrayStride: 4, attributes: [{ shaderLocation: 2, offset: 0, format: 'unorm8x4' }] }];
    const voxPipe = mkPipe(plB, VOX, voxBufs);

    /* --- Kanten hervorheben (Ansicht → Kanten): Werkstück zusätzlich in Normalen-/Lagepuffer zeichnen,
           dann im Bild dort schwarze Linien, wo die Fläche knickt, springt oder an den Hintergrund grenzt --- */
    const GB = VOX.replace(/@fragment fn fs[\s\S]*$/, `
      struct GO { @location(0) n: vec4f, @location(1) p: vec4f };
      @fragment fn fs(i: VO) -> GO {
        let vn = normalize(i.n);
        var fn0 = normalize(cross(dpdx(i.w), dpdy(i.w)));
        if (dot(fn0, vn) < 0.0) { fn0 = -fn0; }
        // Volumenmodell: an senkrechten Wänden die Flächennormale des Dreiecks, damit Fasen und Ecken der Kontur
        // als Knick erhalten bleiben; sonst die geglättete Normale (Kegel und Rundungen sind dort stufig).
        // Fertigteil: dessen Normalen sind schon an Knickkanten getrennt.
        let wall = abs(fn0.z) < 0.35 && abs(vn.z) < 0.35;
        var o: GO; o.n = vec4f(select(vn, fn0, wall && u.p0.z < 0.5), 1.0); o.p = vec4f(i.w, i.pos.z); return o;
      }`);
    // Verdeckende Teile (Werkzeug, Maschine, Spannmittel) nur als „kein Werkstück“ in die Puffer
    const GBM = MESH.replace(/@fragment fn fs[\s\S]*$/, `
      struct GO { @location(0) n: vec4f, @location(1) p: vec4f };
      @fragment fn fs(i: VO) -> GO { var o: GO; o.n = vec4f(0.0); o.p = vec4f(i.w, i.pos.z); return o; }`);
    const gbMeshPipe = device.createRenderPipeline({
      layout: plS,
      vertex: { module: device.createShaderModule({ code: GBM }), entryPoint: 'vs', buffers: meshBufs },
      fragment: { module: device.createShaderModule({ code: GBM }), entryPoint: 'fs', targets: [{ format: 'rgba16float' }, { format: 'rgba32float' }] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }
    });
    const gbPipe = device.createRenderPipeline({
      layout: plB,
      vertex: { module: device.createShaderModule({ code: GB }), entryPoint: 'vs', buffers: voxBufs },
      fragment: { module: device.createShaderModule({ code: GB }), entryPoint: 'fs', targets: [{ format: 'rgba16float' }, { format: 'rgba32float' }] },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }
    });
    const EDGE = `
      @group(0) @binding(0) var nT: texture_2d<f32>;
      @group(0) @binding(1) var pT: texture_2d<f32>;
      struct E { eye: vec4f, k: vec4f };
      @group(0) @binding(3) var<uniform> e: E;
      @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
        let x = f32(i32(i) / 2) * 4.0 - 1.0; let y = f32(i32(i) % 2) * 4.0 - 1.0; return vec4f(x, y, 0.0, 1.0);
      }
      fn hit(c: vec2i, o: vec2i, n0: vec3f, p0: vec3f, thr: f32) -> bool {
        let dim = vec2i(textureDimensions(nT));
        let q = clamp(c + o, vec2i(0), dim - 1);
        let nn = textureLoad(nT, q, 0);
        if (nn.w < 0.5) { return true; }
        // Knick (auch Fase 45°): auch der nächste Bildpunkt dahinter muss abweichen – einzelne schräge
        // Dreieckchen des Volumenmodells (Rauschen an Kegeln und Rundungen) ergeben so keine Linie
        if (dot(n0, nn.xyz) < 0.8) {
          let n2 = textureLoad(nT, clamp(q + sign(o), vec2i(0), dim - 1), 0);
          if (n2.w < 0.5 || dot(n0, n2.xyz) < 0.8) { return true; }
        }
        let pn = textureLoad(pT, q, 0).xyz;
        return abs(dot(pn - p0, n0)) > thr * length(vec2f(o));
      }
      @fragment fn fs(@builtin(position) fp: vec4f) -> @location(0) vec4f {
        let c = vec2i(fp.xy);
        let n0 = textureLoad(nT, c, 0);
        if (n0.w < 0.5) { discard; }
        let p0 = textureLoad(pT, c, 0);

        let foot = select(length(p0.xyz - e.eye.xyz), 1.0, e.k.w > 0.5) * e.k.y;   // mm je Bildpunkt
        let thr = foot * 2.2;
        let R = i32(e.k.x);
        var a = 0.0;
        for (var r = 1; r <= R; r++) {
          let w = select(1.0, 0.55, r == R && R > 1);
          if (hit(c, vec2i(r, 0), n0.xyz, p0.xyz, thr) || hit(c, vec2i(-r, 0), n0.xyz, p0.xyz, thr) ||
              hit(c, vec2i(0, r), n0.xyz, p0.xyz, thr) || hit(c, vec2i(0, -r), n0.xyz, p0.xyz, thr)) { a = max(a, w); }
        }
        if (a <= 0.0) { discard; }
        return vec4f(0.0, 0.0, 0.0, 0.9 * a);
      }`;
    const edgeMod = device.createShaderModule({ code: EDGE });
    const edgeLay = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } },
      { binding: 3, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } }] });
    const edgePipe = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [edgeLay] }),
      vertex: { module: edgeMod, entryPoint: 'vs' },
      fragment: { module: edgeMod, entryPoint: 'fs', targets: [{ format, blend: blendA }] },
      primitive: { topology: 'triangle-list' }
    });
    const edgeU = device.createBuffer({ size: 32, usage: BU.UNIFORM | BU.COPY_DST });
    /* Flächenrichtungen vor der Kantensuche glätten (nur Volumenmodell): über ca. 1,2 Rasterzellen mitteln,
       damit die kleinen, leicht schiefen Dreiecke an Fasen und Senkungen nicht um die Schwelle rauschen.
       Eigener Durchgang, damit der Kanten-Shader einfach bleibt. */
    const NBLUR = `
      @group(0) @binding(0) var nT: texture_2d<f32>;
      @group(0) @binding(1) var pT: texture_2d<f32>;
      struct E { eye: vec4f, k: vec4f };
      @group(0) @binding(3) var<uniform> e: E;
      @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
        let x = f32(i32(i) / 2) * 4.0 - 1.0; let y = f32(i32(i) % 2) * 4.0 - 1.0; return vec4f(x, y, 0.0, 1.0);
      }
      @fragment fn fs(@builtin(position) fp: vec4f) -> @location(0) vec4f {
        let c = vec2i(fp.xy);
        let n0 = textureLoad(nT, c, 0);
        if (n0.w < 0.5 || e.k.z <= 0.0) { return n0; }
        let p0 = textureLoad(pT, c, 0).xyz;
        let foot = select(length(p0 - e.eye.xyz), 1.0, e.k.w > 0.5) * e.k.y;
        let s = clamp(i32(round(1.0 * e.k.z / foot)), 1, 5);
        let dim = vec2i(textureDimensions(nT));
        var acc = vec3f(0.0);
        for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
          let q = clamp(c + vec2i(x, y) * s, vec2i(0), dim - 1);
          let nn = textureLoad(nT, q, 0);
          // nur Nachbarn auf derselben Fläche bzw. dicht daneben (kein Mitteln über Sprünge hinweg)
          // nur Nachbarn derselben Fläche: ähnliche Richtung und kein Höhensprung – echte Knicke bleiben scharf
          if (nn.w > 0.5 && dot(nn.xyz, n0.xyz) > 0.9 && abs(dot(textureLoad(pT, q, 0).xyz - p0, n0.xyz)) < 2.0 * e.k.z) { acc = acc + nn.xyz; }
        } }
        let l = length(acc);
        return vec4f(select(n0.xyz, acc / max(l, 1e-6), l > 1e-4), 1.0);
      }`;
    const nblurMod = device.createShaderModule({ code: NBLUR });
    const nblurPipe = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [edgeLay] }),
      vertex: { module: nblurMod, entryPoint: 'vs' },
      fragment: { module: nblurMod, entryPoint: 'fs', targets: [{ format: 'rgba16float' }] },
      primitive: { topology: 'triangle-list' }
    });
    /* Nachglättung (FXAA) für die Kantenlinien: die werden pixelgenau ohne Mehrfachabtastung gezeichnet */
    const FXAA = `
      @group(0) @binding(0) var tx: texture_2d<f32>;
      @group(0) @binding(1) var sm: sampler;
      @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
        let x = f32(i32(i) / 2) * 4.0 - 1.0; let y = f32(i32(i) % 2) * 4.0 - 1.0; return vec4f(x, y, 0.0, 1.0);
      }
      fn S(p: vec2f) -> vec3f { return textureSampleLevel(tx, sm, p, 0.0).rgb; }
      fn lu(c: vec3f) -> f32 { return dot(c, vec3f(0.299, 0.587, 0.114)); }
      @fragment fn fs(@builtin(position) fp: vec4f) -> @location(0) vec4f {
        let px = 1.0 / vec2f(textureDimensions(tx)); let uv = fp.xy * px;
        let cM = S(uv); let lM = lu(cM);
        let lNW = lu(S(uv + vec2f(-1.0, -1.0) * px)); let lNE = lu(S(uv + vec2f(1.0, -1.0) * px));
        let lSW = lu(S(uv + vec2f(-1.0, 1.0) * px)); let lSE = lu(S(uv + vec2f(1.0, 1.0) * px));
        let lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))); let lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
        if (lMax - lMin < max(0.0312, lMax * 0.125)) { return vec4f(cM, 1.0); }
        var d = vec2f(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
        let red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
        let rcp = 1.0 / (min(abs(d.x), abs(d.y)) + red);
        d = clamp(d * rcp, vec2f(-8.0), vec2f(8.0)) * px;
        let cA = 0.5 * (S(uv + d * (1.0 / 3.0 - 0.5)) + S(uv + d * (2.0 / 3.0 - 0.5)));
        let cB = cA * 0.5 + 0.25 * (S(uv - d * 0.5) + S(uv + d * 0.5));
        let lB = lu(cB);
        if (lB < lMin || lB > lMax) { return vec4f(cA, 1.0); }
        return vec4f(cB, 1.0);
      }`;
    const fxaaMod = device.createShaderModule({ code: FXAA });
    const fxaaLay = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } }] });
    const fxaaPipe = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [fxaaLay] }),
      vertex: { module: fxaaMod, entryPoint: 'vs' },
      fragment: { module: fxaaMod, entryPoint: 'fs', targets: [{ format }] },
      primitive: { topology: 'triangle-list' }
    });
    const fxaaSmp = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    let eN = null, eP = null, eD = null, eNB = null, edgeBG = null, nblurBG = null;
    function edgeTargets(force) {
      if (!force && eN) return;
      for (const t of [eN, eP, eD, eNB]) if (t) t.destroy();
      eN = eP = eD = eNB = edgeBG = nblurBG = null;
      if (!GFX.showEdges || !texW) return;
      const U = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
      eN = device.createTexture({ size: [texW, texH], format: 'rgba16float', usage: U });
      eP = device.createTexture({ size: [texW, texH], format: 'rgba32float', usage: U });
      eD = device.createTexture({ size: [texW, texH], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT });
      eNB = device.createTexture({ size: [texW, texH], format: 'rgba16float', usage: U });
      nblurBG = device.createBindGroup({ layout: edgeLay, entries: [
        { binding: 0, resource: eN.createView() }, { binding: 1, resource: eP.createView() },
        { binding: 3, resource: { buffer: edgeU } }] });
      // Kantensuche liest die geglätteten Richtungen
      edgeBG = device.createBindGroup({ layout: edgeLay, entries: [
        { binding: 0, resource: eNB.createView() }, { binding: 1, resource: eP.createView() },
        { binding: 3, resource: { buffer: edgeU } }] });
    }
    GFX.showEdges = S.showEdges === true;
    $('btnEdges').hidden = false; $('btnEdges').setAttribute('aria-pressed', String(GFX.showEdges));
    $('btnEdges').addEventListener('click', e => {
      GFX.showEdges = !GFX.showEdges; S.showEdges = GFX.showEdges; saveState();
      e.currentTarget.setAttribute('aria-pressed', String(GFX.showEdges)); edgeTargets(true); GFX.dirty = true;
    });

    /* --- Linien (Werkzeugbahn, Kontur, Maschinenachsen) --- */
    const LINE = `
      struct U { vp: mat4x4f, eye: vec4f, off: vec4f, p0: vec4f, m0: vec4f, m1: vec4f, m2: vec4f };
      @group(0) @binding(0) var<uniform> u: U;
      fn mp(p: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, p) + u.m0.w, dot(u.m1.xyz, p) + u.m1.w, dot(u.m2.xyz, p) + u.m2.w); }
      fn mn(n: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, n), dot(u.m1.xyz, n), dot(u.m2.xyz, n)); }
      struct VO { @builtin(position) pos: vec4f, @location(0) c: vec4f };
      @vertex fn vs(@location(0) p: vec3f, @location(1) c: vec4f, @location(2) t: f32) -> VO {
        var o: VO; o.pos = u.vp * vec4f(mp(p) + u.off.xyz, 1.0);
        o.pos.z = o.pos.z - 0.0004 * o.pos.w;
        let done = t <= u.p0.x + 1e-4;
        let a = select(select(0.45, 1.0, done), 0.16, u.p0.y > 0.5);
        o.c = vec4f(c.rgb, c.a * a); return o;
      }
      @fragment fn fs(i: VO) -> @location(0) vec4f { return i.c; }`;
    const lineBufs = [{ arrayStride: 32, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x4' }, { shaderLocation: 2, offset: 28, format: 'float32' }] }];
    const linePipeA = mkPipe(plS, LINE, lineBufs, { topology: 'line-list', blend: true, depthWrite: false, depthCompare: 'always' });
    const linePipeD = mkPipe(plS, LINE, lineBufs, { topology: 'line-list', blend: true, depthWrite: false, depthCompare: 'less' });
    const lineBuf = data => (data.length ? { buf: gbuf(new Float32Array(data)), count: data.length / 8 } : null);

    /* --- Punkte (Späne, Kühlmittel) als kleine Scheiben --- */
    const PTS = `
      struct U { vp: mat4x4f, eye: vec4f, off: vec4f, p0: vec4f, m0: vec4f, m1: vec4f, m2: vec4f };
      @group(0) @binding(0) var<uniform> u: U;
      fn mp(p: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, p) + u.m0.w, dot(u.m1.xyz, p) + u.m1.w, dot(u.m2.xyz, p) + u.m2.w); }
      fn mn(n: vec3f) -> vec3f { return vec3f(dot(u.m0.xyz, n), dot(u.m1.xyz, n), dot(u.m2.xyz, n)); }
      struct VO { @builtin(position) pos: vec4f, @location(0) c: vec4f, @location(1) q: vec2f };
      @vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) p: vec3f, @location(1) c: vec4f, @location(2) s: f32) -> VO {
        var o: VO;
        let corner = vec2f(select(-1.0, 1.0, (vi & 1u) == 1u), select(-1.0, 1.0, (vi & 2u) == 2u));
        var cp = u.vp * vec4f(mp(p) + u.off.xyz, 1.0);
        let px = clamp(s * u.p0.x / cp.w, 1.5, 16.0);
        cp = vec4f(cp.xy + corner * px / vec2f(u.p0.y, u.p0.z) * cp.w, cp.z, cp.w);
        o.pos = cp; o.c = c; o.q = corner; return o;
      }
      @fragment fn fs(i: VO) -> @location(0) vec4f {
        let r = dot(i.q, i.q); if (r > 1.0) { discard; }
        return vec4f(i.c.rgb * (1.05 - 0.35 * r), i.c.a);
      }`;
    const ptBufs = [{ arrayStride: 32, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x4' }, { shaderLocation: 2, offset: 28, format: 'float32' }] }];
    const ptPipe = mkPipe(plS, PTS, ptBufs, { topology: 'triangle-strip' });
    const ptPipeT = mkPipe(plS, PTS, ptBufs, { topology: 'triangle-strip', blend: true, depthWrite: false });

    /* --- Kamera-Matrizen (GL-Konvention, für WebGPU auf Tiefe 0…1 umgerechnet) --- */
    let VP = null, VPg = null;
    const ZFIX = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.5, 0, 0, 0, 0.5, 1]);
    // Uniform-Block für einen Zeichenaufruf: vp, eye, off(xyz, w), p0
    // Lage eines Bauteils (3×4: Drehung + Verschiebung), z. B. Schwenktisch oder Schwenkkopf
    const M_ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    let MODEL = M_ID;
    const ublock = (off, w = 1, p0 = [0, 0, 0, 0], extra = null, size = SLOT) => {
      const a = new Float32Array(size / 4);
      a.set(VPg, 0); a.set(eyeV, 16); a[20] = off[0]; a[21] = off[1]; a[22] = off[2]; a[23] = w; a.set(p0, 24); a.set(MODEL, 28);
      if (extra) a.set(extra, 40);
      return uput(a, size);
    };
    // Hilfen für 3×4-Lagen: Drehung um eine Achse durch einen Punkt, Verkettung, Punkt abbilden
    const rotM = (axis, ang, piv) => {
      const c = Math.cos(ang), s = Math.sin(ang);
      const r = axis === 'x' ? [1, 0, 0, 0, c, -s, 0, s, c] : axis === 'y' ? [c, 0, s, 0, 1, 0, -s, 0, c] : [c, -s, 0, s, c, 0, 0, 0, 1];
      const t = [0, 1, 2].map(i => piv[i] - (r[i * 3] * piv[0] + r[i * 3 + 1] * piv[1] + r[i * 3 + 2] * piv[2]));
      return new Float32Array([r[0], r[1], r[2], t[0], r[3], r[4], r[5], t[1], r[6], r[7], r[8], t[2]]);
    };
    const mulM = (A, B) => {   // A ∘ B
      const o = new Float32Array(12);
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) o[i * 4 + j] = A[i * 4] * B[j] + A[i * 4 + 1] * B[4 + j] + A[i * 4 + 2] * B[8 + j];
        o[i * 4 + 3] = A[i * 4] * B[3] + A[i * 4 + 1] * B[7] + A[i * 4 + 2] * B[11] + A[i * 4 + 3];
      }
      return o;
    };
    const apM = (A, p) => [A[0] * p[0] + A[1] * p[1] + A[2] * p[2] + A[3], A[4] * p[0] + A[5] * p[1] + A[6] * p[2] + A[7], A[8] * p[0] + A[9] * p[1] + A[10] * p[2] + A[11]];
    let eyeV = [0, 0, 0, 0];

    /* --- Rohteil --- */
    G3.buildStock = () => { GFX.dirty = true; };
    const voxMeshes = new Map(); let voxColKey = '', voxVer = -1;
    const voxFree = m => { for (const b of m.bufs) b.destroy(); };
    GFX.voxReset = () => { for (const m of voxMeshes.values()) voxFree(m); voxMeshes.clear(); voxColKey = ''; };

    /* --- Berechnetes Fertigteil (exakt mit Manifold, nach Programmende auf Knopfdruck) --- */
    let partGpu = null, partColKey = '', partBusy = false;
    const PART = { mesh: null, shaded: null, res: null, T: 0 };
    const pb = $('partBar'), bCalc = $('btnPartCalc'), bStl = $('btnPartStl'), bBack = $('btnPartBack');
    function partExit() {
      if (G3.measOff) G3.measOff();
      if (PART.cam) { Object.assign(cam, PART.cam); PART.cam = null; }
      PART.mesh = PART.shaded = PART.res = null; GFX.part = null;
      if (partGpu) { voxFree(partGpu); partGpu = null; }
      GFX.dirty = true;
    }
    function partUI() {
      if (!pb) return;
      const r = SIM.res;
      if (PART.shaded && (PART.res !== r || Math.abs(SIM.T - PART.T) > 1e-9)) partExit();
      const atEnd = !!(r && r.total > 0 && SIM.T >= r.total - 1e-9 && !SIM.playing && r.moves.some(m => m.tool >= 0));
      const on = !!PART.shaded, show = atEnd || on || partBusy;   // auch in der 2D-Ansicht
      const lg = $('pathLegend'); if (lg && lg.style.visibility !== (on ? 'hidden' : '')) lg.style.visibility = on ? 'hidden' : '';
      if (pb.hidden === show) pb.hidden = !show;
      if (bCalc.hidden !== on) bCalc.hidden = on;
      for (const el of [bStl, bBack]) if (el.hidden === on) el.hidden = !on;
      const bm = $('btnMeasure'), mOn = on && !UI.canvas.hidden;   // Messen nur am herausgenommenen Bauteil in 3D
      if (bm && bm.hidden === mOn) bm.hidden = !mOn;
      if (!mOn && G3.measOff) G3.measOff();
    }
    function loadManifold() {
      if (!loadManifold.p) {
        loadManifold.p = new Promise((res, rej) => {
          if (self.ManifoldModule) return res();
          const sc = document.createElement('script');
          sc.src = 'js/lib/manifold.js'; sc.onload = () => res(); sc.onerror = () => rej(new Error('Die Datei js/lib/manifold.js wurde nicht gefunden.'));
          document.head.appendChild(sc);
        }).then(async () => {
          const b = atob(self.MANIFOLD_WASM_B64), u = new Uint8Array(b.length);
          for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
          const w = await self.ManifoldModule({ wasmBinary: u });
          w.setup();
          return w;
        });
        loadManifold.p.catch(() => { loadManifold.p = null; });
      }
      return loadManifold.p;
    }
    if (bCalc) bCalc.addEventListener('click', async () => {
      if (partBusy) return;
      partBusy = true; bCalc.disabled = true; const sp = bCalc.querySelector('span') || bCalc, lbl = sp.textContent; sp.textContent = 'Wird berechnet …';
      try {
        // noch nicht am Programmende: erst bis zum Ende rechnen
        const r = SIM.res, T = SIM.T;
        const wasm = await loadManifold();
        await new Promise(res => requestAnimationFrame(() => setTimeout(res, 20)));   // Hinweis zuerst anzeigen
        const st = ST();
        const mesh = PAL_FT.build(wasm, { moves: r.moves.filter(m => m.t0 < T + 1e-9), tools: S.tools, stock: st, outline: PAL.toolOutline });
        if (SIM.res !== r) return;
        PART.mesh = mesh; PART.shaded = PAL_FT.shade(mesh); PART.res = r; PART.T = SIM.T; partColKey = '';
        GFX.part = { shaded: PART.shaded, res: r, T: SIM.T };   // auch für die 2D-Draufsicht (scharf statt Raster)
        // Kamera auf das Bauteil (alte Einstellung merken)
        PART.cam = { target: cam.target.slice(), dist: cam.dist, yaw: cam.yaw, pitch: cam.pitch };
        const st2 = ST(); cam.target = [st2.x0 + st2.L / 2, st2.y0 + st2.B / 2, st2.H * 0.5]; cam.dist = Math.max(st2.L, st2.B, st2.H * 3) * 1.9;
        GFX.dirty = true;
      } catch (e) {
        console.error(e);
        alert('Das Fertigteil konnte nicht berechnet werden: ' + (e && e.message ? e.message : e));
      } finally {
        partBusy = false; bCalc.disabled = false; sp.textContent = lbl; partUI();
      }
    });
    if (bBack) bBack.addEventListener('click', partExit);
    setInterval(partUI, 400);   // Knopf auch ohne neues Bild aktuell halten
    if (bStl) bStl.addEventListener('click', () => {
      if (!PART.mesh) return;
      const st = ST(), m = PART.mesh, pos = new Float32Array(m.pos);
      for (let i = 0; i < pos.length; i += 3) { pos[i] -= st.x0; pos[i + 1] -= st.y0; }   // Rohteilecke links vorn unten = Ursprung
      const name = ((ta.value.match(/^\s*%\s*(\S+)/m) || [])[1] || 'Fertigteil').replace(/[^\w\-]+/g, '_');
      const blob = new Blob([PAL_FT.stl({ pos, tri: m.tri }, name)], { type: 'model/stl' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'Fertigteil_' + name + '.stl';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
    function voxUpload(mm) {
      const nV = mm.pos.length / 3, Cc = new Uint8Array(nV * 4), cache = new Map();
      const colOf = t => {
        let c = rawCol;
        if (t > 0) { if (GFX.showColors === false) c = rawCol.map(x => x * 0.9); else { const pc = palFlat.subarray((t - 1) % 24 * 3, (t - 1) % 24 * 3 + 3); c = [0, 1, 2].map(i => rawCol[i] + (pc[i] - rawCol[i]) * 0.5); } }
        return c.map(x => Math.round(Math.min(1, Math.max(0, x)) * 255));
      };
      for (let v = 0; v < nV; v++) { const t = mm.tid[v]; let c = cache.get(t); if (!c) { c = colOf(t); cache.set(t, c); } Cc[v * 4] = c[0]; Cc[v * 4 + 1] = c[1]; Cc[v * 4 + 2] = c[2]; Cc[v * 4 + 3] = 255; }
      const idx = new Uint32Array(mm.idx);
      return { bufs: [gbuf(new Float32Array(mm.pos)), gbuf(new Float32Array(mm.nor)), gbuf(Cc), gbuf(idx, BU.INDEX)], count: idx.length };
    }
    function voxPrepare() {
      const V = SIM.vox;
      updPal();
      const ck = (GFX.showColors === false ? 'n' : 'c') + rawCol.join(',') + Array.from(palFlat).join(',');
      if (ck !== voxColKey) { voxColKey = ck; for (let i = 0; i < V.cnx * V.cny * V.cnz; i++) V.dirty.add(i); }
      if (V.isProxy && !voxMeshes.size) for (const ch of V.cache.keys()) V.dirty.add(ch);   // Netze aus den Threads neu hochladen
      const t0 = performance.now(), full = voxMeshes.size === 0 || V.dirty.size > V.cnx * V.cny * V.cnz / 2;
      for (const ch of [...V.dirty]) {
        V.dirty.delete(ch);
        const old = voxMeshes.get(ch); if (old) { voxFree(old); voxMeshes.delete(ch); }
        const mm = V.meshChunk(ch);
        if (mm.idx.length) voxMeshes.set(ch, voxUpload(mm));
        if (!full && performance.now() - t0 > 45) break;
      }
      if (V.dirty.size > 0) GFX.again = true;
    }
    function tapUniforms() {
      const ex = new Float32Array(24 * 4 * 2);
      let n = 0;
      for (const tp of SIM.taps || []) {
        if (SIM.T <= tp.t0 || n >= 24) continue;
        const f = Math.min(1, (SIM.T - tp.t0) / Math.max(1e-9, tp.t1 - tp.t0));
        ex.set([tp.x, tp.y, tp.r, tp.p], n * 4);
        ex.set(tp.up ? [tp.zb, tp.zb + (tp.za - tp.zb) * f] : [tp.za + (tp.zb - tp.za) * f, tp.za], 96 + n * 4);
        n++;
      }
      return { n, ex };
    }

    /* --- Geometrie-Bausteine --- */
    function boxGeo(g, x0, y0, z0, x1, y1, z1, c) {
      const F = [
        [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]],
        [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1]],
        [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]],
        [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]],
        [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]],
        [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]]
      ];
      for (const [a, b, cc, d, n] of F) for (const v of [a, b, cc, a, cc, d]) { g.p.push(...v); g.n.push(...n); g.c.push(...c); }
    }
    // Quader mit gerundeten Kanten parallel zur Achse axis ('z': senkrechte Kanten rund)
    function rboxGeo(g, x0, y0, z0, x1, y1, z1, r, c, axis = 'z', seg = 8) {
      // Querschnitt (u, v), Länge w
      const map = axis === 'z' ? (u, v, w) => [u, v, w] : axis === 'x' ? (u, v, w) => [w, u, v] : (u, v, w) => [u, w, v];
      const [u0, u1, v0, v1, w0, w1] = axis === 'z' ? [x0, x1, y0, y1, z0, z1] : axis === 'x' ? [y0, y1, z0, z1, x0, x1] : [x0, x1, z0, z1, y0, y1];
      r = Math.max(0, Math.min(r, (u1 - u0) / 2 - 0.01, (v1 - v0) / 2 - 0.01));
      const ring = [];
      for (const [cu, cv, a0] of [[u1 - r, v0 + r, -90], [u1 - r, v1 - r, 0], [u0 + r, v1 - r, 90], [u0 + r, v0 + r, 180]]) {
        for (let k = 0; k <= seg; k++) { const a = (a0 + 90 * k / seg) * Math.PI / 180; ring.push([cu + r * Math.cos(a), cv + r * Math.sin(a), Math.cos(a), Math.sin(a)]); }
      }
      const put = (v, n) => { g.p.push(...v); g.n.push(...n); g.c.push(...c); };
      const nA = map(0, 0, -1), nB = map(0, 0, 1), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        const A0 = map(a[0], a[1], w0), A1 = map(a[0], a[1], w1), B0 = map(b[0], b[1], w0), B1 = map(b[0], b[1], w1);
        const na = map(a[2], a[3], 0), nb = map(b[2], b[3], 0);
        put(A0, na); put(B0, nb); put(B1, nb); put(A0, na); put(B1, nb); put(A1, na);
        put(map(cu, cv, w0), nA); put(B0, nA); put(A0, nA);
        put(map(cu, cv, w1), nB); put(A1, nB); put(B1, nB);
      }
    }
    // Prisma entlang x mit konvexem Querschnitt [[y,z],...] gegen den Uhrzeigersinn (von +x gesehen)
    function prismX(g, x0, x1, poly, c) {
      const put = (v, n) => { g.p.push(...v); g.n.push(...n); g.c.push(...c); };
      const n = poly.length;
      for (let i = 1; i < n - 1; i++) {
        const a = poly[0], b = poly[i], d = poly[i + 1];
        put([x1, a[0], a[1]], [1, 0, 0]); put([x1, b[0], b[1]], [1, 0, 0]); put([x1, d[0], d[1]], [1, 0, 0]);
        put([x0, a[0], a[1]], [-1, 0, 0]); put([x0, d[0], d[1]], [-1, 0, 0]); put([x0, b[0], b[1]], [-1, 0, 0]);
      }
      for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n], dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz), nn = [0, dz / l, -dy / l];
        put([x0, a[0], a[1]], nn); put([x0, b[0], b[1]], nn); put([x1, b[0], b[1]], nn);
        put([x0, a[0], a[1]], nn); put([x1, b[0], b[1]], nn); put([x1, a[0], a[1]], nn);
      }
    }
    // Prisma entlang y, Querschnitt [[x,z],...] gegen den Uhrzeigersinn (von +y gesehen)
    function prismY(g, y0, y1, poly, c) {
      const put = (v, n) => { g.p.push(...v); g.n.push(...n); g.c.push(...c); };
      const n = poly.length;
      for (let i = 1; i < n - 1; i++) {
        const a = poly[0], b = poly[i], d = poly[i + 1];
        put([a[0], y0, a[1]], [0, -1, 0]); put([b[0], y0, b[1]], [0, -1, 0]); put([d[0], y0, d[1]], [0, -1, 0]);
        put([a[0], y1, a[1]], [0, 1, 0]); put([d[0], y1, d[1]], [0, 1, 0]); put([b[0], y1, b[1]], [0, 1, 0]);
      }
      for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nn = [dz / l, 0, -dx / l];
        put([a[0], y0, a[1]], nn); put([b[0], y1, b[1]], nn); put([b[0], y0, b[1]], nn);
        put([a[0], y0, a[1]], nn); put([a[0], y1, a[1]], nn); put([b[0], y1, b[1]], nn);
      }
    }
    // Querschnitt Kopf: Rechteck mit abgeschrägten oberen Kanten
    const headSec = (cx, cz, w, h, ch) => [[cx - w, cz - h], [cx + w, cz - h], [cx + w, cz + h - ch], [cx + w - ch, cz + h], [cx - w + ch, cz + h], [cx - w, cz + h - ch]];
    // Wellschlauch entlang einer kubischen Bézierkurve
    function hoseGeo(g, P, r, c, n = 40, seg = 14) {
      const B = t => { const u = 1 - t; return [0, 1, 2].map(i => u * u * u * P[0][i] + 3 * u * u * t * P[1][i] + 3 * u * t * t * P[2][i] + t * t * t * P[3][i]); };
      const pts = []; for (let i = 0; i <= n; i++) pts.push(B(i / n));
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[i + 1];
        let T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const L = Math.hypot(...T); T = T.map(v => v / L);
        const U = Math.abs(T[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
        let X = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]]; const xl = Math.hypot(...X); X = X.map(v => v / xl);
        const Y = [T[1] * X[2] - T[2] * X[1], T[2] * X[0] - T[0] * X[2], T[0] * X[1] - T[1] * X[0]];
        const rr = i % 2 ? r : r * 1.1, col = i % 2 ? c : c.map(v => v * 0.85);
        for (let j = 0; j < seg; j++) {
          const w0 = j / seg * 2 * Math.PI, w1 = (j + 1) / seg * 2 * Math.PI;
          const nv = w => [X[0] * Math.cos(w) + Y[0] * Math.sin(w), X[1] * Math.cos(w) + Y[1] * Math.sin(w), X[2] * Math.cos(w) + Y[2] * Math.sin(w)];
          const n0 = nv(w0), n1 = nv(w1), q = (p, nn) => [p[0] + nn[0] * rr, p[1] + nn[1] * rr, p[2] + nn[2] * rr];
          for (const [v, nn] of [[q(a, n0), n0], [q(b, n0), n0], [q(b, n1), n1], [q(a, n0), n0], [q(b, n1), n1], [q(a, n1), n1]]) { g.p.push(...v); g.n.push(...nn); g.c.push(...col); }
        }
      }
    }
    let fixture = null, clamps = null;   // fixture: Tischplatte (schwenkt um A), clamps: Rundtisch, Schraubstock, Unterlagen (A und C)
    function cylGeo(g, cx, cy, z0, z1, r, c, seg = 36, axis = 'z') {
      for (let k = 0; k < seg; k++) {
        const t0 = k / seg * 2 * Math.PI, t1 = (k + 1) / seg * 2 * Math.PI;
        const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
        const P = (cc, ss, z) => axis === 'z' ? [cx + r * cc, cy + r * ss, z] : axis === 'x' ? [z, cx + r * cc, cy + r * ss] : [cx + r * cc, z, cy + r * ss];
        const N = (cc, ss, nz) => axis === 'z' ? [cc, ss, nz] : axis === 'x' ? [nz, cc, ss] : [cc, nz, ss];
        const A0 = P(c0, s0, z0), A1 = P(c1, s1, z0), B0 = P(c0, s0, z1), B1 = P(c1, s1, z1);
        for (const [v, n] of [[A0, N(c0, s0, 0)], [B0, N(c0, s0, 0)], [B1, N(c1, s1, 0)], [A0, N(c0, s0, 0)], [B1, N(c1, s1, 0)], [A1, N(c1, s1, 0)]]) { g.p.push(...v); g.n.push(...n); g.c.push(...c); }
        const C0 = axis === 'z' ? [cx, cy, z0] : axis === 'x' ? [z0, cx, cy] : [cx, z0, cy], C1 = axis === 'z' ? [cx, cy, z1] : axis === 'x' ? [z1, cx, cy] : [cx, z1, cy];
        const d = axis === 'z' ? [0, 0, -1] : axis === 'x' ? [-1, 0, 0] : [0, -1, 0], u = axis === 'z' ? [0, 0, 1] : axis === 'x' ? [1, 0, 0] : [0, 1, 0];
        for (const v of [C0, A1, A0]) { g.p.push(...v); g.n.push(...d); g.c.push(...c); }
        for (const v of [C1, B0, B1]) { g.p.push(...v); g.n.push(...u); g.c.push(...c); }
      }
    }
    GFX.mach = null;
    GFX.buildFixture = () => {
      const s = ST(), g = { p: [], n: [], c: [] };
      // Tisch fest: linke vordere Ecke der Oberfläche = Maschinennullpunkt M; wächst nur bei großen Rohteilen mit
      const tx0 = MO.x, ty0 = MO.y, tx1 = Math.max(MO.x + 420, s.x0 + s.L + 40), ty1 = Math.max(MO.y + 230, s.y0 + s.B + 35);
      GFX.tableRect = { x0: tx0, y0: ty0, x1: tx1, y1: ty1, z: MO.z };
      const tW = tx1 - tx0, tD = ty1 - ty0, sx = (tx0 + tx1) / 2, sy = (ty0 + ty1) / 2;
      const tz = MO.z, TABLE = [0.36, 0.39, 0.43], SLOT_ = [0.2, 0.22, 0.25], PAR = [0.55, 0.58, 0.62];
      boxGeo(g, tx0, ty0, tz - 44, tx1, ty1, tz, TABLE);
      for (let k = 1; k <= 4; k++) { const y = ty0 + tD * k / 5; boxGeo(g, tx0, y - 4, tz - 0.4, tx1, y + 4, tz + 0.02, SLOT_); }
      // Schwenkachse A (parallel zu X) mit Zapfen an beiden Tischenden
      const zA = tz - 22, yA = sy;
      // Wiege: runde Flansche an beiden Tischenden, Wellen in die Bettwände
      for (const [a0, a1, sg] of [[tx0 - 26, tx0, -1], [tx1, tx1 + 26, 1]]) {
        cylGeo(g, yA, zA, a0, a1, Math.min(92, tD * 0.42), [0.8, 0.81, 0.83], 56, 'x');
        cylGeo(g, yA, zA, sg < 0 ? a0 - 2 : a1, sg < 0 ? a0 : a1 + 2, Math.min(70, tD * 0.32), [0.62, 0.64, 0.67], 48, 'x');
        cylGeo(g, yA, zA, sg < 0 ? a0 - 75 : a1, sg < 0 ? a0 : a1 + 75, 34, [0.7, 0.73, 0.77], 32, 'x');   // Welle bis in die Bettwand
      }
      const gT = g; const gC = { p: [], n: [], c: [] };
      // Rundtisch (Achse C) unter der Spannung: Drehpunkt Mitte Rohteil
      const xc = s.x0 + s.L / 2, yc = s.y0 + s.B / 2, rC = Math.min(Math.max(s.L, s.B) / 2 + 48, Math.min(tW, tD) / 2 - 4);
      cylGeo(gC, xc, yc, tz + 0.03, tz + 0.6, rC, [0.27, 0.29, 0.33], 72);
      cylGeo(gC, xc, yc, tz + 0.6, tz + 0.8, rC - 5, [0.36, 0.39, 0.43], 72);
      boxGeo(gC, xc - 2.5, yc - rC + 1, tz + 0.6, xc + 2.5, yc - rC + 14, tz + 1.1, [0.86, 0.42, 0.16]);
      GFX.swivel = swivelPivot();
      { const g = gC;
      const vise = !!S.machine.vise && !S.machine.chuck, chuck = !!S.machine.chuck;
      const VZ = vise ? tz + VISE_H : tz, VC = [0.24, 0.37, 0.52], STEEL = [0.68, 0.71, 0.75], BLK = [0.16, 0.17, 0.19];
      // Oberkante der Backen: Rohteil steht „over“ mm darüber (Standard: halbe Höhe)
      const ov = +S.machine.over, over = Number.isFinite(ov) && ov > 0 ? Math.min(ov, s.H - 0.5) : s.H / 2;
      const jzTop = s.H - over;
      if (vise) {
        const jz = jzTop;
        const jx0 = s.x0 - 8, jx1 = s.x0 + s.L + 8, bx0 = jx0 - 10, bx1 = jx1 + 10, cxv = (s.x0 + s.x0 + s.L) / 2;
        const yf = s.y0, yb = s.y0 + s.B, yFront = yf - 60, yBack = yb + 34;
        boxGeo(g, bx0, yFront, tz, bx1, yBack, VZ - 4, VC);
        boxGeo(g, bx0 + 3, yFront, VZ - 4, bx1 - 3, yBack, VZ, STEEL);
        boxGeo(g, bx0, yb + 6, VZ, bx1, yBack, jz, VC);
        boxGeo(g, jx0, yb, VZ, jx1, yb + 6, jz, STEEL);
        boxGeo(g, bx0, yf - 34, VZ, bx1, yf - 6, jz, VC);
        boxGeo(g, jx0, yf - 6, VZ, jx1, yf, jz, STEEL);
        const zc = (tz + VZ) / 2 + 4, yk = yFront - 30;
        cylGeo(g, cxv, zc, yFront - 22, yFront, 9, STEEL, 20, 'y');
        boxGeo(g, cxv - 12, yFront - 34, zc - 12, cxv + 12, yFront - 22, zc + 12, BLK);
        const overTable = yk > GFX.tableRect.y0 - 2;
        const down = overTable ? Math.max(8, zc - tz - 6) : 75;
        boxGeo(g, cxv - 6, yk - 4, zc - down, cxv + 6, yk + 4, zc + 8, BLK);
        cylGeo(g, cxv, zc - down + 4, yk - 30, yk - 4, 7, BLK, 16, 'y');
        GFX.viseTops = [[bx0, yFront, bx1, yBack, VZ], [bx0, yb, bx1, yBack, jz], [bx0, yf - 34, bx1, yf, jz]];
      }
      if (chuck) {
        // Dreibackenfutter: Futterkörper auf dem Tisch, drei Stufenbacken (eine hinten), Rohteil liegt auf den Stufen
        const r = s.L / 2, cxk = s.x0 + r, cyk = s.y0 + s.B / 2, Rk = Math.max(55, r * 1.35 + 22), zF = tz + CHUCK_H - 6;
        cylGeo(g, cxk, cyk, tz, tz + 8, Rk + 4, BLK, 72);
        cylGeo(g, cxk, cyk, tz + 8, zF, Rk, STEEL, 72);
        cylGeo(g, cxk, cyk, zF - 0.5, zF + 0.02, Math.max(10, r * 0.35), BLK, 36);
        const jaw = (ang, r0, r1, hw, z0, z1, col) => {   // gedrehter Quader in radialer Richtung
          const c = Math.cos(ang), sn = Math.sin(ang), Q = (u, v, z) => [cxk + u * c - v * sn, cyk + u * sn + v * c, z];
          const F = [
            [[r0, -hw, z1], [r1, -hw, z1], [r1, hw, z1], [r0, hw, z1], [0, 0, 1]],
            [[r0, -hw, z0], [r0, hw, z0], [r1, hw, z0], [r1, -hw, z0], [0, 0, -1]],
            [[r0, -hw, z0], [r1, -hw, z0], [r1, -hw, z1], [r0, -hw, z1], [sn, -c, 0]],
            [[r0, hw, z0], [r0, hw, z1], [r1, hw, z1], [r1, hw, z0], [-sn, c, 0]],
            [[r0, -hw, z0], [r0, -hw, z1], [r0, hw, z1], [r0, hw, z0], [-c, -sn, 0]],
            [[r1, -hw, z0], [r1, hw, z0], [r1, hw, z1], [r1, -hw, z1], [c, sn, 0]]];
          for (const f of F) { const q = f.slice(0, 4).map(v => Q(...v)); for (const i of [0, 1, 2, 0, 2, 3]) { g.p.push(...q[i]); g.n.push(...f[4]); g.c.push(...col); } }
        };
        const hw = Math.max(7, Math.min(14, r * 0.3)), jr = Math.max(16, Math.min(28, r * 0.5));
        for (const a of [Math.PI / 2, Math.PI / 2 + 2 * Math.PI / 3, Math.PI / 2 + 4 * Math.PI / 3]) {
          jaw(a, Math.max(2, r - 6), r, hw, zF, 0, STEEL);             // Stufe, auf der das Rohteil liegt
          jaw(a, r, r + jr, hw, zF, jzTop, STEEL);                     // Spannfläche bis zur Backenoberkante
          jaw(a, r + jr, Math.min(Rk - 2, r + jr + 10), hw + 1, zF, Math.min(jzTop, zF + 14), VC);   // Grundbacke
        }
        GFX.viseTops = [[cxk - Rk, cyk - Rk, cxk + Rk, cyk + Rk, zF]];
      } else {
        // Parallelunterlagen unter dem Rohteil (bei Rund/Vieleck nur so lang, wie das Rohteil aufliegt)
        const pw = Math.min(10, s.B / 6), sh = s.shape;
        const bar = (ya, yb) => {
          let xa = s.x0 + 2, xb = s.x0 + s.L - 2;
          if (sh) {   // Sehne des Umrisses auf Höhe beider Kanten der Unterlage
            const inner = x => sh.sd(x - s.x0, ya - s.y0) > 1 && sh.sd(x - s.x0, yb - s.y0) > 1;
            let a = null, b = null;
            for (let k = 0; k <= 400; k++) { const x = s.x0 + s.L * k / 400; if (inner(x)) { if (a === null) a = x; b = x; } }
            if (a === null) return; xa = a; xb = b;
          }
          boxGeo(g, xa, ya, VZ, xb, yb, -0.02, PAR);
        };
        const yo = sh ? s.B * 0.22 : 1;
        bar(s.y0 + yo, s.y0 + yo + pw);
        bar(s.y0 + s.B - yo - pw, s.y0 + s.B - yo);
      }
      GFX.viseTops = vise || chuck ? GFX.viseTops : [];
      }
      freeMesh(fixture); fixture = makeMesh(gT.p, gT.n, gT.c);
      freeMesh(clamps); clamps = makeMesh(gC.p, gC.n, gC.c);

      // ---- moderne 5-Achs-Maschine: Monoblock-Bett mit eingebauter Schwenkwiege, Werkzeug fährt X, Y, Z ----
      const PAINT = [0.9, 0.91, 0.92], DARK = [0.2, 0.22, 0.25], CAST = [0.55, 0.58, 0.62], ACC = [0.86, 0.42, 0.16], RAIL = [0.72, 0.75, 0.79];
      const GREY = [0.36, 0.39, 0.43], STEEL = [0.66, 0.69, 0.73];
      const BEDC = [0.42, 0.44, 0.47], MOVC = [0.52, 0.54, 0.57], GRN = [0.18, 0.72, 0.5];
      const WT = 250, gap = 50;                                  // Wandstärke (breit, damit der geschwenkte Kopf im Ständer bleibt), Luft zwischen Wiege und Wand
      const wx0 = tx0 - gap - 26 - WT, wx1 = tx1 + gap + 26 + WT;   // Bett außen in X
      // Kopf-Kinematik: Ständer hinten fährt X, Z-Schlitten fährt am Ständer hoch/runter, Y-Pinole fährt waagerecht rein/raus
      const Ytr = tD / 2 + 70, PV0 = 230, HR = 95;                          // PV0: B-Achse = Achse der Y-Pinole über der Spindelnase
      const rz0 = PV0 - HR, rz1 = PV0 + HR;                                 // Kopf/Y-Pinole: Höhenband relativ zur Spindelnase
      const Lr = 2 * Ytr + 60;                                              // Länge der Y-Pinole hinter dem Kopf
      const yC0 = sy + 110 + Ytr, yC1 = Math.max(yC0 + 260, sy + 100 + Lr + Ytr + 10);   // Ständer vorn/hinten
      const yb0 = ty0 - 70, yb1 = yC1 + 20;                                 // Bett vorn / hinten
      const zBT0 = tz + 150, zB0 = tz - 400, zFloor = tz - 250;    // Bezugshöhe für Kabine und Bedienpult, Unterkante, Wannenboden
      const ib0 = tx0 - gap - 26, ib1 = tx1 + gap + 26;            // Wanne innen
      const gb = { p: [], n: [], c: [] };
      rboxGeo(gb, wx0, yb0, zB0, wx1, yb1, zFloor, 30, GREY);                       // Bettfuß
      // Seitenwände durchgehend niedrig, nur der hintere Block trägt den Ständer
      const zLow = zA + 105;
      const zBT = zLow;   // Oberkante des hinteren Bettblocks = Oberkante der Seitenwände: keine Stufe am Sockel, Ständer steht bündig darauf
      for (const [x0, x1] of [[wx0, ib0], [ib1, wx1]]) {
        const C = 110;
        prismX(gb, x0, x1, [[yb0, zFloor], [yC0 - 10, zFloor], [yC0 - 10, zLow], [yb0 + C, zLow], [yb0, zLow - C]], BEDC);   // endet im hinteren Block
      }
            rboxGeo(gb, ib0 - 2, yb0, zFloor, ib1 + 2, yb0 + 40, tz - 175, 10, BEDC);  // niedrige Vorderwand
      boxGeo(gb, ib0, yb0 + 40, zFloor, ib1, ty1 + 60, zFloor + 4, [0.3, 0.32, 0.35]); // Wannenboden
      // Lagergehäuse der A-Achse außen an den Wänden, Motor links
      for (const [x, sg] of [[wx0, -1], [wx1, 1]]) {
        cylGeo(gb, sy, zA, sg < 0 ? x - 26 : x, sg < 0 ? x : x + 26, 86, STEEL, 56, 'x');
        cylGeo(gb, sy, zA, sg < 0 ? x - 34 : x + 26, sg < 0 ? x - 26 : x + 34, 60, CAST, 48, 'x');
        cylGeo(gb, sy, zA, sg < 0 ? x - 36 : x + 34, sg < 0 ? x - 34 : x + 36, 20, DARK, 24, 'x');
      }
      cylGeo(gb, sy, zA - 150, wx0 - 66, wx0 - 2, 46, DARK, 40, 'x');   // Motor (kurz)
      rboxGeo(gb, wx0 - 40, sy - 40, zA - 170, wx0 - 2, sy + 40, zA - 60, 8, DARK);
      // hinterer Bettblock, trägt den feststehenden Ständer
      const yk0 = yC0 - 40;
      rboxGeo(gb, wx0, yk0, zFloor, wx1, yb1, zBT, 24, BEDC);
      // Ständer steht fest; die Y-Pinole fährt in X und Z hinter der Lamellenabdeckung
      const hzMin = tz - 40, hzMax = tz + Math.max(S.machine.tcp.z, 100) + 120;   // Lagen der Spindelnase
      // Ständer niedriger: Fenster und Oberkante um dz tiefer, Rand unter und über dem Fenster gleich (60 mm)
      const dz = zBT0 - zBT, colTop = hzMax + rz1 + 120 - dz;
      const bri = { p: [], n: [], c: [] }, car = { p: [], n: [], c: [] }, WHITE0 = [0.94, 0.95, 0.96];
      // feststehender Ständer über die ganze Maschinenbreite, vorn eingelassene Lamellenabdeckung
      const fw = 60, lz0 = zBT + 60, lz1 = colTop - 60, COLC = [0.84, 0.85, 0.86];
      const cx0 = wx0 + 3, cx1 = wx1 - 3;                                                          // nicht bündig mit dem Bett (kein Flimmern)
      rboxGeo(bri, cx0, yC0 + 18, zBT + 1, cx1, yC1 - 3, colTop, 24, COLC, 'z');                   // Ständerkörper
      rboxGeo(bri, cx0, yC0, zBT + 1, cx0 + fw, yC0 + 40, colTop, 12, COLC, 'z');                  // Pfosten links
      rboxGeo(bri, cx1 - fw, yC0, zBT + 1, cx1, yC0 + 40, colTop, 12, COLC, 'z');                  // Pfosten rechts
      boxGeo(bri, cx0 + fw - 2, yC0, lz1, cx1 - fw + 2, yC0 + 20, colTop, COLC);                   // Sturz
      boxGeo(bri, cx0 + fw - 2, yC0, zBT + 1, cx1 - fw + 2, yC0 + 20, lz0, COLC);                  // Brüstung
      // Lamellenabdeckungen wandern mit: senkrechte Lamellen mit X, waagerechte mit Z (Raster 18 mm, Muster wiederholt sich nach 36 mm).
      // Sie reichen 36 mm über das Fenster hinaus – die Enden stecken in Pfosten, Sturz und Brüstung.
      const LA = [0.62, 0.64, 0.67], LB = [0.74, 0.76, 0.79];
      const vst = { p: [], n: [], c: [] };
      // senkrechte Lamellen wie die waagerechten: helle Kante (wie die beleuchtete Oberseite dort) und dunkle Fuge dahinter
      const LH = [0.86, 0.88, 0.9], LD = [0.4, 0.42, 0.45];
      boxGeo(vst, cx0 + fw - 36, yC0 + 18, lz0, cx1 - fw + 36, yC0 + 19, lz1, LD);
      for (let x = cx0 + fw - 36, k = 0; x < cx1 - fw + 36; x += 18, k++) {
        boxGeo(vst, x, yC0 + 12, lz0, x + 14.5, yC0 + 18, lz1, k % 2 ? LA : LB);
        boxGeo(vst, x + 14.5, yC0 + 12.5, lz0, x + 16, yC0 + 18, lz1, LH);
      }
      // Z-Abdeckung: Streifen mit Querlamellen über und unter der Pinole (fährt in X mit)
      const zst = { p: [], n: [], c: [] };
      // ruhiger Hintergrund in den Fugen der waagerechten Lamellen (sonst scheinen die senkrechten Lamellen kariert durch)
      boxGeo(zst, sx - 110, yC0 + 11, lz0 - 36, sx + 110, yC0 + 12, lz1 + 36, [0.6, 0.62, 0.65]);
      for (let z = lz0 - 36, k = 0; z < lz1 + 20; z += 18, k++) boxGeo(zst, sx - 110, yC0 + 7, z, sx + 110, yC0 + 12, z + 16, k % 2 ? LA : LB);
      for (const x of [sx - 116, sx + 110]) boxGeo(zst, x, yC0 + 6, lz0 - 36, x + 6, yC0 + 12, lz1 + 36, [0.3, 0.31, 0.33]);
      // Abstreifer, wo die Y-Pinole in den Ständer fährt (fährt X und Z mit)
      const fr = [0.16, 0.17, 0.19];
      rboxGeo(car, sx - 110, yC0, rz0 - 10, sx + 110, yC0 + 6.5, rz1 + 10, 40, fr, 'y');   // so breit wie die Lamellen der Z-Abdeckung
      // ---- Kabine (geschlossener Arbeitsraum) wie bei modernen Bearbeitungszentren ----
      const xe0 = wx0 - 110, xe1 = wx1 + 110, ye0 = yb0 - 150, ye1 = yb1 + 30;   // Rückwand der Kabine liegt an der Maschinenrückseite an
      const ze0 = zB0 - 20, zRoof = Math.max(zBT0 + 760, S.machine.tcp.z + MO.z + 700, colTop + 120);
      const cab = { p: [], n: [], c: [] }, gls = { p: [], n: [], c: [] };
      const WHITE = [0.94, 0.95, 0.96], ANTH = [0.24, 0.26, 0.29], BLACK = [0.08, 0.085, 0.09], GLASS = [0.55, 0.68, 0.78], SILV = [0.78, 0.8, 0.83];
      const W = xe1 - xe0, zP = ze0 + 90;
      // Sockel (schwarz, zurückgesetzt) und Korpus (anthrazit)
      rboxGeo(cab, xe0 + 30, ye0 + 40, ze0, xe1 - 30, ye1 - 10, zP, 10, BLACK);
      boxGeo(cab, xe0, ye1 - 30, zP, xe1, ye1, zRoof - 30, ANTH);                                         // Rückwand (an der Maschine)
      boxGeo(cab, xe1 - 24, ye0 + 60, zP, xe1, ye1 - 30, zRoof - 30, ANTH);                              // Seite rechts
      const sw0 = ye0 + 220, sw1 = ye0 + 380, sz0 = zBT0 - 80, sz1 = zRoof - 260;                        // kleines Seitenfenster links
      boxGeo(cab, xe0, ye0 + 60, zP, xe0 + 24, ye1 - 30, sz0, ANTH);
      boxGeo(cab, xe0, ye0 + 60, sz1, xe0 + 24, ye1 - 30, zRoof - 30, ANTH);
      boxGeo(cab, xe0, ye0 + 60, sz0, xe0 + 24, sw0, sz1, ANTH);
      boxGeo(cab, xe0, sw1, sz0, xe0 + 24, ye1 - 30, sz1, ANTH);
      boxGeo(gls, xe0 + 8, sw0, sz0, xe0 + 14, sw1, sz1, [0.15, 0.2, 0.25]);
      rboxGeo(cab, xe0, ye0, zRoof - 34, xe1, ye1, zRoof, 10, ANTH, 'x');                               // Dach
      // Front: zwei schmale weiße Säulen gerade bis zum Dach, dazwischen die Tür, sonst anthrazit
      const pwd = 56, X0 = xe0 + W * 0.12, I0 = X0 + pwd, I1 = xe1 - W * 0.2, ZI = zRoof - 30;
      boxGeo(cab, xe0, ye0 + 50, zP, X0, ye0 + 80, zRoof - 30, ANTH);                                     // Feld links
      boxGeo(cab, I1 + pwd, ye0 + 50, zP, xe1, ye0 + 80, zRoof - 30, ANTH);                               // Feld rechts
      rboxGeo(cab, X0, ye0 - 10, zP, I0, ye0 + 90, zRoof + 3, 14, WHITE, 'z');                                // weiße Säule links
      rboxGeo(cab, I1, ye0 - 10, zP, I1 + pwd, ye0 + 90, zRoof + 3, 14, WHITE, 'z');                          // weiße Säule rechts
      // Tür: schwarzer Rahmen um große, durchsichtige Fenster
      const t0 = I0 + 6, t1 = I1 - 6, dy0 = ye0 - 30, dy1 = ye0 + 50;
      const g0 = t0 + 50, g1 = t0 + (t1 - t0) * 0.68, h0 = g1 + 36, h1 = t1 - 46, gz0 = zBT0 - 170, gz1 = ZI - 90;
      boxGeo(cab, t0, dy0, zP, t1, dy1, gz0, BLACK);                                                       // unter den Fenstern
      boxGeo(cab, t0, dy0, gz1, t1, dy1, ZI, BLACK);                                                       // über den Fenstern
      boxGeo(cab, t0, dy0, gz0, g0, dy1, gz1, BLACK);                                                      // links
      boxGeo(cab, g1, dy0, gz0, h0, dy1, gz1, BLACK);                                                      // Mittelsteg
      boxGeo(cab, h1, dy0, gz0, t1, dy1, gz1, BLACK);                                                      // rechts
      boxGeo(gls, g0, ye0 - 12, gz0, g1, ye0 - 8, gz1, GLASS);
      boxGeo(gls, h0, ye0 - 12, gz0, h1, ye0 - 8, gz1, GLASS);
      boxGeo(cab, g0, dy0 - 1, gz1 + 25, g0 + 150, dy0, gz1 + 39, [0.85, 0.86, 0.88]);                    // Schriftzug
      boxGeo(cab, g0, dy0 - 1, gz1 + 47, g0 + 90, dy0, gz1 + 55, [0.6, 0.62, 0.65]);
      rboxGeo(cab, g1 + 6, dy0 - 15, (gz0 + gz1) / 2 - 120, g1 + 20, dy0, (gz0 + gz1) / 2 + 120, 6, SILV);  // Griff
      // Signalleuchte vorn links auf dem Dach
      const lx = xe0 + 70, ly = ye0 + 140;
      cylGeo(cab, lx, ly, zRoof, zRoof + 30, 18, ANTH);
      cylGeo(cab, lx, ly, zRoof + 30, zRoof + 150, 15, [0.82, 0.88, 0.86]);
      cylGeo(cab, lx, ly, zRoof + 110, zRoof + 145, 15.5, [0.2, 0.75, 0.4]);
      cylGeo(cab, lx, ly, zRoof + 150, zRoof + 160, 16, ANTH);
      // Bedienpult vor dem rechten weißen Feld, an kurzem Arm (nur mit Kabine)
      const gp = { p: [], n: [], c: [] };
      const pw = 190, pcx = xe1 + 200, py = ye0 - 190, pz = zBT0 - 20, ARM = [0.25, 0.27, 0.3];
      rboxGeo(gp, xe1 - 6, ye0 + 40, pz + 120, pcx + 30, ye0 + 100, pz + 180, 14, ARM, 'x');                // Arm aus der Seitenwand
      rboxGeo(gp, pcx - 30, py + 20, pz + 120, pcx + 30, ye0 + 100, pz + 180, 14, ARM, 'y');               // Arm nach vorn zum Pult
      // Pult wie in der ersten Version: ein dunkles Gehäuse, oben Bildschirm, unten links Tastatur, rechts gelbes Not-Halt-Feld
      const PDARK = [0.2, 0.22, 0.25];
      rboxGeo(gp, pcx - pw, py - 40, pz - 20, pcx + pw, py + 30, pz + 430, 16, PDARK, 'y');                // Pultgehäuse
      boxGeo(gp, pcx - pw + 22, py - 42, pz + 175, pcx + pw - 22, py - 38, pz + 405, [0.05, 0.09, 0.14]);   // Bildschirm
      const kx1 = pcx + pw * 0.38;
      boxGeo(gp, pcx - pw + 22, py - 42, pz + 10, kx1, py - 38, pz + 150, [0.55, 0.58, 0.62]);              // Tastatur
      boxGeo(gp, kx1 + 18, py - 42, pz + 10, pcx + pw - 22, py - 38, pz + 150, [0.85, 0.75, 0.15]);         // Not-Halt-Feld
      cylGeo(gp, (kx1 + 18 + pcx + pw - 22) / 2, pz + 80, py - 64, py - 42, 26, [0.85, 0.1, 0.12], 28, 'y'); // Not-Halt
      // Spindelkopf: fester Teil (Z-Schlitten mit Gabel) und Schwenkteil (Achse B, parallel zu Y) mit Drehpunkt PV über der Spindelnase
      const PV = PV0, D = PV + 14;
      const gh = { p: [], n: [], c: [] }, gw = { p: [], n: [], c: [] };
      cylGeo(gw, sx, sy, 0, 38, 32, RAIL, 48);
      // drehender Kopf (B-Achse um die Achse der Y-Pinole): Kopfblock + Spindelgehäuse in einem Stück
      const HG = [0.8, 0.81, 0.82];
      prismY(gw, sy - 100, sy + 96, headSec(sx, PV, 95, HR, 38), HG);
      for (const yy of [sy - 101, sy + 96.5]) boxGeo(gw, sx - 70, yy, PV - 40, sx - 66, yy + 0.5, PV + 40, [0.6, 0.61, 0.63]);   // Deckelfugen
      boxGeo(gw, sx - 95, sy - 100, PV - HR - 26, sx + 95, sy + 96, PV - HR, [0.1, 0.1, 0.11]);             // schwarze Spindelplatte
      cylGeo(gw, sx, sy, 50, PV - HR - 26, 58, [0.74, 0.76, 0.79], 64);
      cylGeo(gw, sx, sy, 38, 50, 50, DARK, 48);
      for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * Math.PI; cylGeo(gw, sx + 80 * Math.cos(a) * 0.95, sy + 80 * Math.sin(a) * 0.95, PV - HR - 30, PV - HR - 26, 4, [0.85, 0.7, 0.2], 12); }
      boxGeo(gw, sx - 3, sy - 101, PV - HR + 8, sx + 3, sy - 100, PV - HR + 40, ACC);                     // Zeiger für den Schwenkwinkel
      // Kühlmittel wie an echten Spindeln: fester Flansch am Spindelgehäuse mit vier Düsenblöcken, Düsen zeigen auf die Werkzeugspitze
      cylGeo(gw, sx, sy, 38, 50, 64, [0.8, 0.82, 0.85], 64);
      cylGeo(gw, sx, sy, 37, 38, 58, [0.6, 0.62, 0.66], 64);
      {
        const NOZ = [0.78, 0.2, 0.14], NOZ2 = [0.9, 0.4, 0.25], BLK = [0.86, 0.87, 0.89];
        // schräger Zylinder von a nach b
        const rod = (a, b, r, col, seg = 14) => {
          let T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const L = Math.hypot(...T); T = T.map(v => v / L);
          const U = Math.abs(T[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
          let X = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]]; const xl = Math.hypot(...X); X = X.map(v => v / xl);
          const Y = [T[1] * X[2] - T[2] * X[1], T[2] * X[0] - T[0] * X[2], T[0] * X[1] - T[1] * X[0]];
          const P = (q, w) => { const c = Math.cos(w), sn = Math.sin(w); return [[q[0] + (X[0] * c + Y[0] * sn) * r, q[1] + (X[1] * c + Y[1] * sn) * r, q[2] + (X[2] * c + Y[2] * sn) * r], [X[0] * c + Y[0] * sn, X[1] * c + Y[1] * sn, X[2] * c + Y[2] * sn]]; };
          for (let j = 0; j < seg; j++) {
            const w0 = j / seg * 2 * Math.PI, w1 = (j + 1) / seg * 2 * Math.PI;
            const [a0, n0] = P(a, w0), [a1, n1] = P(a, w1), [b0] = P(b, w0), [b1] = P(b, w1);
            for (const [v, n] of [[a0, n0], [b0, n0], [b1, n1], [a0, n0], [b1, n1], [a1, n1]]) { gw.p.push(...v); gw.n.push(...n); gw.c.push(...col); }
            for (const [v, n] of [[b, T], [b0, T], [b1, T]]) { gw.p.push(...v); gw.n.push(...n); gw.c.push(...col); }
          }
        };
        for (const ang of COOL_NOZ) {
          const ca = Math.cos(ang), sa = Math.sin(ang), bx = sx + 50 * ca, by = sy + 50 * sa;
          cylGeo(gw, bx, by, 26, 37, 7.5, BLK, 28);
          // Düse: vom Block schräg nach innen-unten auf die Werkzeugachse
          const a = [bx, by, 27], tipL = COOL_TIP(ang), b = [sx + tipL[0], sy + tipL[1], tipL[2]];
          const m = [a[0] + (b[0] - a[0]) * 0.35, a[1] + (b[1] - a[1]) * 0.35, a[2] + (b[2] - a[2]) * 0.35];
          rod(a, m, 3.4, NOZ); rod(m, [m[0] + (b[0] - m[0]) * 0.12, m[1] + (b[1] - m[1]) * 0.12, m[2] + (b[2] - m[2]) * 0.12], 4.2, NOZ2); rod(m, b, 2.6, NOZ);
        }
      }
      // feste Y-Pinole hinter dem Kopf, dazwischen der Schlitz der B-Achse
      prismY(gh, sy + 104, sy + 100 + Lr, headSec(sx, PV, 95, HR, 38), [0.88, 0.88, 0.86]);
      for (const [dx, dz] of [[-55, 60], [55, 60], [-55, -60], [55, -60]]) cylGeo(gh, sx + dx, PV + dz, sy + 103, sy + 104, 4, [0.4, 0.42, 0.45], 12, 'y');
      prismY(gh, sy + 95, sy + 105, headSec(sx, PV, 87, HR - 8, 34), [0.12, 0.13, 0.15]);
      if (GFX.mach) { for (const k of ['bed', 'bridge', 'carriage', 'head', 'swing', 'cab', 'glass', 'panel', 'zstrip', 'vstrip']) freeMesh(GFX.mach[k]); }
      GFX.mach = {
        sx, sy, PV, zA,
        xWin: [cx0 + fw + 116, cx1 - fw - 116],   // Lage der Spindel in X, bei der die Z-Abdeckung ganz im Fenster des Ständers bleibt
        noseMin: lz0 - rz0 + 13,                  // tiefste Lage der Spindelnase, bei der der Abstreifer noch ganz auf dem Gitter liegt
        noseMax: lz1 - rz1 - 15,                  // höchste Lage: Abstreifer endet 5 mm unter der Oberkante des Gitters
        bed: makeMesh(gb.p, gb.n, gb.c), zstrip: makeMesh(zst.p, zst.n, zst.c), vstrip: makeMesh(vst.p, vst.n, vst.c), bridge: makeMesh(bri.p, bri.n, bri.c), carriage: makeMesh(car.p, car.n, car.c), head: makeMesh(gh.p, gh.n, gh.c),
        swing: makeMesh(gw.p, gw.n, gw.c), cab: makeMesh(cab.p, cab.n, cab.c), glass: makeMesh(gls.p, gls.n, gls.c), panel: makeMesh(gp.p, gp.n, gp.c),
        span: Math.max(pcx + pw - xe0 + 200, (zRoof - ze0) * 0.9), zc: (ze0 + zRoof) / 2, yc: (ye0 + ye1) / 2 - 60, cx: (xe0 + pcx + pw) / 2
      };
      GFX.dirty = true;
    };
    // Werkzeug als Drehkörper mit angedeuteten Spannuten (gewendelt bzw. gerade) und Werkzeughalter
    const FLUTE = { flat: [30, 0.2], ball: [30, 0.2], torus: [30, 0.2], drill: [30, 0.28], reamer: [6, 0.12], tap: [0, 0.22], thread: [0, 0.25],
      chamfer: [0, 0.22], center: [0, 0.25], face: [0, 0.18], tslot: [12, 0.14], dovetail: [0, 0.14],
      slotdrill: [30, 0.22], taper: [25, 0.2], qround: [0, 0.2], cbore: [0, 0.22], cdrill: [0, 0.22], sdrill: [30, 0.26], disc: [0, 0.1], engrave: [0, 0.2], csink: [0, 0.22], bore: [0, 0] };
    function toolMesh(idx, Rm, spin) {
      const t = S.tools[idx]; if (!t) return null;
      const key = idx + JSON.stringify(t) + (GFX.showColors === false ? 'n' : 'c') + (spin ? 's' : '') + (Rm ? Rm.map(v => v.toFixed(5)).join(':') : '');
      const rot = v => Rm ? [Rm[0] * v[0] + Rm[1] * v[1] + Rm[2] * v[2], Rm[3] * v[0] + Rm[4] * v[1] + Rm[5] * v[2], Rm[6] * v[0] + Rm[7] * v[1] + Rm[8] * v[2]] : v;
      if (GFX.toolMeshes[key]) return GFX.toolMeshes[key];
      const P = PAL.toolOutline(t), seg = 64, pos = [], nor = [], col = [];
      const steel = [0.72, 0.75, 0.79], holder = [0.25, 0.27, 0.3], nut = [0.55, 0.58, 0.62], cc = GFX.showColors === false ? [0.6, 0.63, 0.67] : hex(toolColor(t));
      // dreht die Spindel, verschwimmen die Spannuten: dann glatter Drehkörper
      const R = t.D / 2, nf = Math.max(1, Math.min(12, Math.round(t.z || 2))), [hel, fdep] = spin ? [0, 0] : (FLUTE[t.type] || [0, 0]);
      const kH = Math.tan(hel * Math.PI / 180) / Math.max(R, 0.5);           // Drall: Winkelversatz je mm Höhe
      // Spannut: schmale Rille je Schneide; w in [0, 1] (1 = Nutgrund)
      const flute = (th, z) => { if (!fdep) return 0; const u = Math.cos(nf * (th - z * kH)); return u > 0.55 ? Math.pow((u - 0.55) / 0.45, 1.5) : 0; };
      const tri = (A, B, C, ca, cb, cc2, ref) => {
        const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); if (l < 1e-12) return;
        n = n.map(q => q / l); if (n[0] * ref[0] + n[1] * ref[1] + n[2] * ref[2] < 0) n = n.map(q => -q);
        for (const [p, c] of [[A, ca], [B, cb], [C, cc2]]) { pos.push(...rot(p)); nor.push(...rot(n)); col.push(...c); }
      };
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i], b = P[i + 1];
        const dr = b.r - a.r, dz = b.z - a.z, l = Math.hypot(dr, dz); if (l < 1e-9) continue;
        const nr = dz / l, nz = -dr / l, isCut = b.part === 'cut';
        const base = isCut ? cc : b.part === 'shank' ? steel : (b.z - P.find(p => p.part === 'holder').z < 9.5 && b.part === 'holder' ? nut : holder);
        // Schneidteil fein unterteilen, damit der Drall sichtbar wird
        const ns = isCut && fdep ? Math.max(1, Math.ceil(Math.abs(dz) / 0.5)) : 1;
        for (let k = 0; k < ns; k++) {
          const z0 = a.z + dz * k / ns, z1 = a.z + dz * (k + 1) / ns, r0 = a.r + dr * k / ns, r1 = a.r + dr * (k + 1) / ns;
          for (let sI = 0; sI < seg; sI++) {
            const t0 = sI / seg * 2 * Math.PI, t1 = (sI + 1) / seg * 2 * Math.PI;
            const V = (r, z, th) => { const w = isCut ? flute(th, z) : 0, rr = r * (1 - fdep * w); return [[rr * Math.cos(th), rr * Math.sin(th), z], w]; };
            const [A0, wA0] = V(r0, z0, t0), [A1, wA1] = V(r0, z0, t1), [B0, wB0] = V(r1, z1, t0), [B1, wB1] = V(r1, z1, t1);
            const sh = w => isCut ? base.map(q => q * (1 - 0.45 * w)) : base;
            const tm = (t0 + t1) / 2, ref = [nr * Math.cos(tm), nr * Math.sin(tm), nz];
            tri(A0, B0, B1, sh(wA0), sh(wB0), sh(wB1), ref); tri(A0, B1, A1, sh(wA0), sh(wB1), sh(wA1), ref);
          }
        }
      }
      return (GFX.toolMeshes[key] = makeMesh(pos, nor, col));
    }

    /* --- Späne und Kühlmittel (Partikel im Tisch-/Rohteilkoordinatensystem) --- */
    const FX = (() => {
      const MAXC = 5000, MAXW = 900;
      const C = { p: new Float32Array(MAXC * 3), v: new Float32Array(MAXC * 3), col: new Float32Array(MAXC * 3), s: new Float32Array(MAXC), live: new Uint8Array(MAXC), n: 0, next: 0 };
      const Wd = { p: new Float32Array(MAXW * 3), v: new Float32Array(MAXW * 3), life: new Float32Array(MAXW), s: new Float32Array(MAXW), next: 0 };
      let lastRemoved = 0, flying = 0, emitAcc = 0, wAcc = 0, active = false;
      const data = new Float32Array((MAXC + MAXW) * 8);
      const pbuf = device.createBuffer({ size: data.byteLength, usage: BU.VERTEX | BU.COPY_DST });
      function clear() { C.live.fill(0); C.n = 0; Wd.life.fill(0); flying = 0; }
      const onStock = (x, y) => UI.stock && x >= UI.stock.x0 && y >= UI.stock.y0 && x < UI.stock.x0 + UI.stock.L && y < UI.stock.y0 + UI.stock.B;
      function ground(x, y) {
        if (UI.stock && x >= UI.stock.x0 && y >= UI.stock.y0 && x < UI.stock.x0 + UI.stock.L && y < UI.stock.y0 + UI.stock.B) {
          const i = Math.min(UI.stock.nx - 1, Math.floor((x - UI.stock.x0) / UI.stock.cx)), j = Math.min(UI.stock.ny - 1, Math.floor((y - UI.stock.y0) / UI.stock.cy));
          return UI.stock.h[(j * UI.stock.nx + i) * 2];
        }
        let top = -Infinity;
        for (const b of GFX.viseTops || []) if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && b[4] > top) top = b[4];
        if (top > -Infinity) return top;
        const T = GFX.tableRect;
        if (T && x >= T.x0 && x <= T.x1 && y >= T.y0 && y <= T.y1) return T.z;
        return -Infinity;
      }
      function spawnChip(cs, tl, depth) {
        const k = C.next; C.next = (C.next + 1) % MAXC; if (!C.live[k]) C.n++;
        const R = tl.D / 2, a = Math.random() * Math.PI * 2, dir = cs.m && cs.m.spindle === 'M4' ? -1 : 1;
        const h = Math.random() * Math.max(0.3, Math.min(depth, tl.lc || depth));
        C.p[k * 3] = cs.pos.x + R * Math.cos(a); C.p[k * 3 + 1] = cs.pos.y + R * Math.sin(a); C.p[k * 3 + 2] = cs.pos.z + h;
        const sp = 90 + Math.random() * 220, tx = Math.sin(a) * dir, ty = -Math.cos(a) * dir;
        C.v[k * 3] = (tx * 0.8 + Math.cos(a) * 0.5) * sp; C.v[k * 3 + 1] = (ty * 0.8 + Math.sin(a) * 0.5) * sp; C.v[k * 3 + 2] = (0.4 + Math.random() * 0.9) * sp;
        const f = 0.85 + Math.random() * 0.35;
        C.col[k * 3] = Math.min(1, rawCol[0] * f); C.col[k * 3 + 1] = Math.min(1, rawCol[1] * f); C.col[k * 3 + 2] = Math.min(1, rawCol[2] * f);
        C.s[k] = Math.max(0.6, Math.min(2.2, tl.D * 0.09)) * (0.7 + Math.random() * 0.6);
        C.live[k] = 2;
      }
      function spawnDrop(x, y, z, vx, vy, vz, life, s) {
        const k = Wd.next; Wd.next = (Wd.next + 1) % MAXW;
        Wd.p[k * 3] = x; Wd.p[k * 3 + 1] = y; Wd.p[k * 3 + 2] = z; Wd.v[k * 3] = vx; Wd.v[k * 3 + 1] = vy; Wd.v[k * 3 + 2] = vz; Wd.life[k] = life; Wd.s[k] = s;
      }
      function step(dt, cs) {
        if (!UI.stock) return;
        if (UI.stock.removed < lastRemoved - 1e-6) clear();
        const dRem = Math.max(0, UI.stock.removed - lastRemoved); lastRemoved = UI.stock.removed;
        const tl = cs.tool >= 0 ? S.tools[cs.tool] : null;
        const run = SIM.playing && cs.m && cs.m.spindle !== 'M5';
        if (GFX.showChips && tl && dRem > 0 && SIM.playing) {
          emitAcc += Math.min(60, 2 + Math.sqrt(dRem) * 2.2);
          const depth = Math.max(0.2, UI.stock.H - cs.pos.z);
          while (emitAcc >= 1) { spawnChip(cs, tl, depth); emitAcc -= 1; }
        }
        if (GFX.showCoolant && run && cs.m.coolant && tl) {
          const P = PAL.toolOutline(tl), Lt = P[P.length - 1].z;
          // Düsen sitzen am (ggf. geschwenkten) Kopf: Lage über Kopfwinkel B und Tischlage zurück ins Werkstück rechnen
          const bt = GFX.lastBeta || 0, TMl = GFX.lastTM;
          const toReal = v => {
            const w = [Math.cos(bt) * v[0] + Math.sin(bt) * v[2], v[1], -Math.sin(bt) * v[0] + Math.cos(bt) * v[2]];
            return TMl ? [TMl[0] * w[0] + TMl[4] * w[1] + TMl[8] * w[2], TMl[1] * w[0] + TMl[5] * w[1] + TMl[9] * w[2], TMl[2] * w[0] + TMl[6] * w[1] + TMl[10] * w[2]] : w;
          };
          const ct = COOL_TIP(COOL_NOZ[(Math.random() * 4) | 0]), no = toReal([ct[0], ct[1], Lt + ct[2]]), to = toReal([0, 0, Math.min(4, tl.lc * 0.3)]);
          const nx = cs.pos.x + no[0], ny = cs.pos.y + no[1], nz = cs.pos.z + no[2];
          const tx = cs.pos.x + to[0], ty = cs.pos.y + to[1], tz = cs.pos.z + to[2];
          let dx = tx - nx, dy = ty - ny, dz = tz - nz; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
          wAcc += dt * 900;
          while (wAcc >= 1) {
            wAcc -= 1;
            const sp = 650 + Math.random() * 150, j = 0.04;
            const u0 = Math.random() * dt * sp;
            spawnDrop(nx + dx * u0, ny + dy * u0, nz + dz * u0, (dx + (Math.random() - 0.5) * j) * sp, (dy + (Math.random() - 0.5) * j) * sp, (dz + (Math.random() - 0.5) * j) * sp, L / sp * 1.6, 1.4 + Math.random() * 1.0);
          }
        } else wAcc = 0;
        const g = 3500;
        flying = 0;
        for (let k = 0; k < MAXC; k++) {
          if (C.live[k] !== 2) continue;
          flying++;
          C.v[k * 3 + 2] -= g * dt;
          const x = C.p[k * 3] + C.v[k * 3] * dt, y = C.p[k * 3 + 1] + C.v[k * 3 + 1] * dt, z = C.p[k * 3 + 2] + C.v[k * 3 + 2] * dt;
          const gz = ground(x, y);
          if (z <= gz && C.v[k * 3 + 2] < 0) {
            if (onStock(x, y)) {
              if (C.s[k] < 0) { C.live[k] = 0; C.n--; continue; }
              C.s[k] = -C.s[k];
              C.p[k * 3] = x; C.p[k * 3 + 1] = y; C.p[k * 3 + 2] = gz + 0.2;
              C.v[k * 3 + 2] = -C.v[k * 3 + 2] * 0.35; C.v[k * 3] *= 0.6; C.v[k * 3 + 1] *= 0.6;
            } else { C.p[k * 3] = x; C.p[k * 3 + 1] = y; C.p[k * 3 + 2] = gz + 0.15; C.live[k] = 1; }
          }
          else if (z < -400) { C.live[k] = 0; C.n--; }
          else { C.p[k * 3] = x; C.p[k * 3 + 1] = y; C.p[k * 3 + 2] = z; }
        }
        let drops = 0;
        for (let k = 0; k < MAXW; k++) {
          if (Wd.life[k] <= 0) continue;
          Wd.life[k] -= dt; drops++;
          Wd.v[k * 3 + 2] -= g * dt * 0.5;
          const x = Wd.p[k * 3] + Wd.v[k * 3] * dt, y = Wd.p[k * 3 + 1] + Wd.v[k * 3 + 1] * dt, z = Wd.p[k * 3 + 2] + Wd.v[k * 3 + 2] * dt;
          const gz = ground(x, y);
          if (z <= gz) {
            Wd.life[k] = 0;
            if (Math.random() < 0.35) { const a = Math.random() * 6.283, sp = 60 + Math.random() * 90; spawnDrop(x, y, gz + 0.2, Math.cos(a) * sp, Math.sin(a) * sp, 40 + Math.random() * 80, 0.25, 0.5); }
          } else { Wd.p[k * 3] = x; Wd.p[k * 3 + 1] = y; Wd.p[k * 3 + 2] = z; }
        }
        active = flying > 0 || drops > 0;
        return active;
      }
      // füllt den Punktpuffer und gibt die Zeichenaufrufe zurück
      function draw(pass, sh) {
        let n = 0;
        if (GFX.showChips) for (let k = 0; k < MAXC; k++) {
          if (!C.live[k]) continue;
          const o = n * 8;
          data[o] = C.p[k * 3]; data[o + 1] = C.p[k * 3 + 1]; data[o + 2] = C.p[k * 3 + 2];
          data[o + 3] = C.col[k * 3]; data[o + 4] = C.col[k * 3 + 1]; data[o + 5] = C.col[k * 3 + 2]; data[o + 6] = 1; data[o + 7] = Math.abs(C.s[k]); n++;
        }
        const nc = n;
        if (GFX.showCoolant) for (let k = 0; k < MAXW; k++) {
          if (Wd.life[k] <= 0) continue;
          const o = n * 8;
          data[o] = Wd.p[k * 3]; data[o + 1] = Wd.p[k * 3 + 1]; data[o + 2] = Wd.p[k * 3 + 2];
          data[o + 3] = 0.45; data[o + 4] = 0.72; data[o + 5] = 0.95; data[o + 6] = 0.55; data[o + 7] = Wd.s[k]; n++;
        }
        if (!n) return;
        device.queue.writeBuffer(pbuf, 0, data.buffer, 0, n * 32);
        const uo = ublock(sh, 1, [GFX.pxScale || 500, UI.canvas.width, UI.canvas.height, 0]);
        pass.setVertexBuffer(0, pbuf);
        if (nc) { pass.setPipeline(ptPipe); pass.setBindGroup(0, bgS, [uo]); pass.draw(4, nc, 0, 0); }
        if (n > nc) { pass.setPipeline(ptPipeT); pass.setBindGroup(0, bgS, [uo]); pass.draw(4, n - nc, 0, nc); }
      }
      return { step, draw, clear, get active() { return active; } };
    })();
    GFX.fx = FX;

    /* --- Bahnen --- */
    let pathL = null, axisL = null, contL = null;
    const PATHCOL = { G0: [0.9, 0.28, 0.3, 1], G1: [0.07, 0.72, 0.53, 1], G2: [0.3, 0.67, 0.97, 1], G3: [0.55, 0.5, 0.98, 1], WZW: [0.6, 0.62, 0.66, 1] };
    const freeL = l => { if (l) l.buf.destroy(); };
    GFX.buildPath = () => {
      const d = [];
      for (const m of SIM.res.moves) {
        if (m.len < 1e-9) continue;
        const c = PATHCOL[m.kind] || PATHCOL.G1;
        const dashed = m.kind === 'G0' || m.kind === 'WZW';
        for (let k = 1; k < m.pts.length; k++) {
          const a = m.pts[k - 1], b = m.pts[k];
          const tEnd = m.t0 + (m.cl[k] / m.len) * m.dur;
          if (dashed) {
            const L = m.cl[k] - m.cl[k - 1], dash = 2.5, n = Math.max(1, Math.round(L / dash));
            for (let q = 0; q < n; q += 2) {
              const f0 = q / n, f1 = Math.min(1, (q + 1) / n);
              const tq = m.t0 + ((m.cl[k - 1] + L * f1) / m.len) * m.dur;
              d.push(a.x + (b.x - a.x) * f0, a.y + (b.y - a.y) * f0, a.z + (b.z - a.z) * f0, ...c, tq);
              d.push(a.x + (b.x - a.x) * f1, a.y + (b.y - a.y) * f1, a.z + (b.z - a.z) * f1, ...c, tq);
            }
          } else d.push(a.x, a.y, a.z, ...c, tEnd, b.x, b.y, b.z, ...c, tEnd);
        }
      }
      freeL(pathL); pathL = lineBuf(d);
      // programmierte Kontur (G41/G42) – gelb, auf Frästiefe und auf der Rohteiloberseite
      const cd = [], CC = [0.96, 0.72, 0, 1], top = ST().H + 0.05;
      for (const c of SIM.res.contours || []) for (const e of c.els) for (let k = 1; k < e.pts.length; k++) {
        const a = e.pts[k - 1], b = e.pts[k];
        cd.push(a.x, a.y, a.z + 0.05, ...CC, -1, b.x, b.y, b.z + 0.05, ...CC, -1);
        if (Math.min(a.z, b.z) < top - 0.1) cd.push(a.x, a.y, top, ...CC, -1, b.x, b.y, top, ...CC, -1);
      }
      freeL(contL); contL = lineBuf(cd);
      GFX.dirty = true;
    };
    function buildAxes() {
      const d = [], L = 18, put = (o, v, c) => { d.push(o[0], o[1], o[2], ...c, -1, o[0] + v[0], o[1] + v[1], o[2] + v[2], ...c, -1); };
      const cols = [[0.92, 0.3, 0.3, 1], [0.25, 0.78, 0.4, 1], [0.35, 0.6, 1, 1]];
      const m0 = [MO.x, MO.y, MO.z];
      put(m0, [L, 0, 0], cols[0]); put(m0, [0, L, 0], cols[1]); put(m0, [0, 0, L], cols[2]);
      freeL(axisL); axisL = lineBuf(d);
    }
    buildAxes();
    /* Werkstückkoordinatensystem als 3D-Pfeile */
    function arrowGeo(g, o, u, len, r, col) {
      const n = Math.hypot(u[0], u[1], u[2]); u = u.map(v => v / n);
      const a = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      let v1 = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
      const l1 = Math.hypot(...v1); v1 = v1.map(x => x / l1);
      const v2 = [u[1] * v1[2] - u[2] * v1[1], u[2] * v1[0] - u[0] * v1[2], u[0] * v1[1] - u[1] * v1[0]];
      const P = (t, rr, ang) => [0, 1, 2].map(k => o[k] + u[k] * t + (v1[k] * Math.cos(ang) + v2[k] * Math.sin(ang)) * rr);
      const N = ang => [0, 1, 2].map(k => v1[k] * Math.cos(ang) + v2[k] * Math.sin(ang));
      const seg = 12, sh = len * 0.84, rc = r * 2.4;
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * 2 * Math.PI, a1 = (i + 1) / seg * 2 * Math.PI;
        const quad = [[P(0, r, a0), N(a0)], [P(sh, r, a0), N(a0)], [P(sh, r, a1), N(a1)], [P(0, r, a0), N(a0)], [P(sh, r, a1), N(a1)], [P(0, r, a1), N(a1)]];
        const cone = [[P(sh, rc, a0), N(a0)], [P(len, 0, a0), u], [P(sh, rc, a1), N(a1)]];
        const base = [[P(sh, 0, 0), u.map(x => -x)], [P(sh, rc, a1), u.map(x => -x)], [P(sh, rc, a0), u.map(x => -x)]];
        for (const [p, nn] of [...quad, ...cone, ...base]) { g.p.push(...p); g.n.push(...nn); g.c.push(...col); }
      }
    }
    let wksMesh = null, wksKey = '', wksTips = null;
    function buildWks(f) {
      const s = ST(), L = Math.max(14, Math.min(40, 0.22 * Math.max(s.L, s.B))), r = L * 0.016;
      const c = Math.cos(f.phi * Math.PI / 180), sn = Math.sin(f.phi * Math.PI / 180);
      const o = [f.ox, f.oy, f.oz];
      const R = f.R, rot = v => (R ? [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]] : v);
      const dirs = [[c * f.mx, sn * f.mx, 0], [-sn * f.my, c * f.my, 0], [0, 0, 1]].map(rot);
      const cols = [[0.82, 0.36, 0.36], [0.32, 0.64, 0.4], [0.34, 0.5, 0.84]];
      const g = { p: [], n: [], c: [] };
      dirs.forEach((d, i) => arrowGeo(g, o, d, L, r, cols[i]));
      freeMesh(wksMesh); wksMesh = g.p.length ? makeMesh(g.p, g.n, g.c) : null;
      wksTips = dirs.map(d => [o[0] + d[0] * (L + 4), o[1] + d[1] * (L + 4), o[2] + d[2] * (L + 4)]);
    }

    /* --- Kamera --- */
    const M4 = {
      mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
      persp(f, asp, n, fa) { const t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (fa + n) / (n - fa); o[11] = -1; o[14] = 2 * fa * n / (n - fa); return o; },
      ortho(w, h, n, fa) { const o = new Float32Array(16); o[0] = 2 / w; o[5] = 2 / h; o[10] = -2 / (fa - n); o[14] = -(fa + n) / (fa - n); o[15] = 1; return o; },
      look(e, t, u) {
        const z = norm(sub(e, t)), x = norm(cross(u, z)), y = cross(z, x);
        return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
      }
    };
    function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
    function eye() {
      const cp = Math.cos(cam.pitch);
      return [cam.target[0] + cam.dist * cp * Math.cos(cam.yaw), cam.target[1] + cam.dist * cp * Math.sin(cam.yaw), cam.target[2] + cam.dist * Math.sin(cam.pitch)];
    }
    function matrices() {
      const w = UI.canvas.width, h = UI.canvas.height, asp = w / h, e = eye();
      const up = Math.abs(cam.pitch) > 1.55 ? [-Math.cos(cam.yaw), -Math.sin(cam.yaw), 0] : [0, 0, 1];
      const V = M4.look(e, cam.target, up);
      const n = cam.dist * 0.01, f = cam.dist * 40;
      let P;
      if (cam.ortho) { const hh = 2 * cam.dist * Math.tan(cam.fov / 2); P = M4.ortho(hh * asp, hh, -cam.dist * 10, cam.dist * 30); }
      else P = M4.persp(cam.fov, asp, n, f);
      VP = M4.mul(P, V);
      VPg = M4.mul(ZFIX, VP);
      GFX.pxScale = P[5] * h / 2;
      eyeV = [e[0], e[1], e[2], 0];
      return e;
    }
    window.PAL_ST = () => ST();
    /* Sanfte Kamerafahrt: Ansichtswechsel und Einpassen gleiten in ca. 0,3 s zum Ziel (bei „weniger Bewegung“ sofort) */
    let camAnim = null;
    const easeIO = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    function camTo(goal, ms = 320) {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce || !UI.canvas.width) { camAnim = null; Object.assign(cam, { ...goal, target: goal.target.slice() }); GFX.dirty = true; return; }
      const from = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, target: cam.target.slice() };
      let dy = goal.yaw - from.yaw; dy = ((dy + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;   // kürzester Weg
      camAnim = { from, to: { ...goal, yaw: from.yaw + dy, target: goal.target.slice() }, t0: performance.now(), ms };
      GFX.dirty = true;
    }
    function camStep() {
      if (!camAnim) return;
      const k = Math.min(1, (performance.now() - camAnim.t0) / camAnim.ms), e = easeIO(k), a = camAnim.from, b = camAnim.to;
      cam.yaw = a.yaw + (b.yaw - a.yaw) * e; cam.pitch = a.pitch + (b.pitch - a.pitch) * e;
      cam.dist = Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * e);   // Zoom gleichmäßig empfunden
      for (let i = 0; i < 3; i++) cam.target[i] = a.target[i] + (b.target[i] - a.target[i]) * e;
      if (k >= 1) camAnim = null; else requestAnimationFrame(() => { GFX.dirty = true; });
    }
    const camStop = () => { if (camAnim) { camAnim = null; } };
    G3.fit = (whole, view) => {
      const s = ST(), cur = camAnim ? camAnim.to : cam;
      const goal = { yaw: view ? view[0] : cur.yaw, pitch: view ? view[1] : cur.pitch, dist: cur.dist, target: cur.target.slice() };
      if (GFX.showMachine && whole && GFX.mach && !PART.shaded) {
        const M = GFX.mach;
        goal.target = [GFX.cabin === 'aus' ? M.sx : M.cx, M.yc, M.zc];
        goal.dist = M.span * 2.4;
      } else {
        goal.target = [s.x0 + s.L / 2, s.y0 + s.B / 2, s.H * 0.4];
        goal.dist = Math.max(s.L, s.B, s.H * 3) * 2.1;
      }
      camTo(goal);
    };
    const VIEWS = { iso: [-2.2, 0.62], top: [-Math.PI / 2, Math.PI / 2 - 0.0001], front: [-Math.PI / 2, 0.03], right: [0, 0.03] };
    document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => {
      if (VIEW2D) return;
      const v = VIEWS[b.dataset.view];
      if (b.dataset.view === 'top') { cam.ortho = true; $('btnOrtho').setAttribute('aria-pressed', 'true'); }
      G3.fit(b.dataset.view === 'iso', v); if (R2) R2.fit();
    }));
    $('btnOrtho').addEventListener('click', e => { cam.ortho = !cam.ortho; e.currentTarget.setAttribute('aria-pressed', String(cam.ortho)); GFX.dirty = true; });
    GFX.showMachine = S.showMachine !== false;
    $('btnMachine').hidden = false;
    // Kabine: aus · durchsichtig · geschlossen (mit Fenstern)
    {
      const CAB = { aus: 'Kabine: aus', glas: 'Kabine: durchsichtig', zu: 'Kabine: geschlossen' }, ORDER = ['glas', 'zu', 'aus'];
      GFX.cabin = CAB[S.ui.cabinStart] ? S.ui.cabinStart : CAB[S.cabin] ? S.cabin : 'glas';
      const b = $('btnCabin');
      const sync = () => { b.textContent = CAB[GFX.cabin]; b.setAttribute('aria-pressed', String(GFX.cabin !== 'aus')); };
      b.hidden = false; sync();
      b.addEventListener('click', () => { GFX.cabin = ORDER[(ORDER.indexOf(GFX.cabin) + 1) % 3]; S.cabin = GFX.cabin; saveState(); sync(); GFX.dirty = true; });
    }
    GFX.showWks = S.showWks !== false;
    $('btnWks').hidden = false;
    $('btnWks').setAttribute('aria-pressed', String(GFX.showWks));
    $('btnWks').addEventListener('click', e => {
      GFX.showWks = !GFX.showWks; S.showWks = GFX.showWks; saveState();
      e.currentTarget.setAttribute('aria-pressed', String(GFX.showWks)); GFX.dirty = true;
    });
    GFX.showTable = S.showTable !== false;
    $('btnTable').hidden = false;
    $('btnTable').setAttribute('aria-pressed', String(GFX.showTable));
    $('btnTable').addEventListener('click', e => {
      GFX.showTable = !GFX.showTable; S.showTable = GFX.showTable; saveState();
      e.currentTarget.setAttribute('aria-pressed', String(GFX.showTable)); GFX.dirty = true;
    });
    $('btnMachine').setAttribute('aria-pressed', String(GFX.showMachine));
    GFX.showColors = S.showColors !== false;
    $('btnCols').hidden = false; $('btnCols').setAttribute('aria-pressed', String(GFX.showColors));
    $('btnCols').addEventListener('click', e => { GFX.showColors = !GFX.showColors; S.showColors = GFX.showColors; saveState(); e.currentTarget.setAttribute('aria-pressed', String(GFX.showColors)); GFX.dirty = true; });
    GFX.showChips = S.showChips === true; GFX.showCoolant = S.showCoolant !== false;   // Späne standardmäßig aus
    $('btnChips').hidden = false; $('btnCool').hidden = false; if (!VIEW2D) $('vsecFx').hidden = false; else hid3.set($('vsecFx'), false);
    $('btnChips').setAttribute('aria-pressed', String(GFX.showChips));
    $('btnCool').setAttribute('aria-pressed', String(GFX.showCoolant));
    $('btnChips').addEventListener('click', e => { GFX.showChips = !GFX.showChips; S.showChips = GFX.showChips; saveState(); e.currentTarget.setAttribute('aria-pressed', String(GFX.showChips)); GFX.dirty = true; });
    $('btnCool').addEventListener('click', e => { GFX.showCoolant = !GFX.showCoolant; S.showCoolant = GFX.showCoolant; saveState(); e.currentTarget.setAttribute('aria-pressed', String(GFX.showCoolant)); GFX.dirty = true; });
    $('btnMachine').addEventListener('click', e => {
      GFX.showMachine = !GFX.showMachine; S.showMachine = GFX.showMachine; saveState();
      e.currentTarget.setAttribute('aria-pressed', String(GFX.showMachine)); GFX.fit(true);
    });

    /* --- Maus/Touch --- */
    const ptrs = new Map(); let mode = 'rot', pinch0 = 0, cen0 = null;
    const panBy = (dx, dy) => {
      const e0 = eye(), f = norm(sub(cam.target, e0));
      const up = Math.abs(cam.pitch) > 1.55 ? [-Math.cos(cam.yaw), -Math.sin(cam.yaw), 0] : [0, 0, 1];
      const r = norm(cross(f, up)), u = cross(r, f);
      const sc = 2 * cam.dist * Math.tan(cam.fov / 2) / UI.canvas.clientHeight;
      for (let i = 0; i < 3; i++) cam.target[i] += (-r[i] * dx + u[i] * dy) * sc;
    };
    UI.canvas.addEventListener('contextmenu', e => e.preventDefault());
    UI.canvas.addEventListener('pointerdown', e => {
      camStop();
      try { UI.canvas.setPointerCapture(e.pointerId); } catch (er) { /* ohne Capture */ }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      mode = e.button === 2 || e.button === 1 || e.shiftKey ? 'pan' : 'rot';
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); cen0 = [(a.x + b.x) / 2, (a.y + b.y) / 2]; }
    });
    UI.canvas.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return;
      const p = ptrs.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch0 > 0 && d > 0) cam.dist = Math.max(5, Math.min(5000, cam.dist * pinch0 / d)); pinch0 = d;
        const c = [(a.x + b.x) / 2, (a.y + b.y) / 2];
        if (cen0) panBy(c[0] - cen0[0], c[1] - cen0[1]);
        cen0 = c;
      } else if (mode === 'rot') {
        cam.yaw -= dx * 0.008; cam.pitch = Math.max(-1.45, Math.min(Math.PI / 2 - 0.0001, cam.pitch + dy * 0.008));
      } else panBy(dx, dy);
      GFX.dirty = true;
    });
    const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) { pinch0 = 0; cen0 = null; } };
    UI.canvas.addEventListener('pointerup', up); UI.canvas.addEventListener('pointercancel', up);
    UI.canvas.addEventListener('wheel', e => { e.preventDefault(); camStop(); cam.dist *= Math.exp(e.deltaY * 0.0012); cam.dist = Math.max(5, Math.min(5000, cam.dist)); GFX.dirty = true; }, { passive: false });

    /* --- Theme --- */
    let bg = [0.8, 0.83, 0.86], rawCol = [0.72, 0.75, 0.78];
    function readTheme() {
      const cs = getComputedStyle(document.documentElement);
      const v = cs.getPropertyValue('--view-bg').trim();
      if (/^#[0-9a-f]{6}$/i.test(v)) bg = hex(v);
      const r = cs.getPropertyValue('--stock').trim();
      if (/^#[0-9a-f]{6}$/i.test(r)) rawCol = hex(r);
      GFX.dirty = true;
    }
    readTheme(); GFX.readTheme = readTheme;
    new MutationObserver(readTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });
    try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readTheme); } catch (e) { /* alt */ }
    const palFlat = new Float32Array(72);
    const updPal = () => { for (let i = 0; i < 24; i++) { const c = hex(S.tools[i] ? toolColor(S.tools[i]) : PAL_COLORS[i % 8]); palFlat.set(c, i * 3); } };

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(UI.canvas.clientWidth * dpr)), h = Math.max(1, Math.round(UI.canvas.clientHeight * dpr));
      if (UI.canvas.width !== w || UI.canvas.height !== h) { UI.canvas.width = w; UI.canvas.height = h; GFX.dirty = true; }
    }
    new ResizeObserver(resize).observe(UI.canvas);

    function project(p) {
      const x = p[0], y = p[1], z = p[2], m = VP;
      const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (cw <= 0) return null;
      return [(cx / cw * 0.5 + 0.5) * UI.canvas.clientWidth, (1 - (cy / cw * 0.5 + 0.5)) * UI.canvas.clientHeight];
    }
    function placeLabel(el, p) {
      const q = project(p);
      if (!q) { el.hidden = true; return; }
      el.hidden = false; el.style.transform = `translate(${q[0] + 4}px, ${q[1] - 18}px)`;
    }

    // Bildschirmfoto der 3D-Ansicht (für Tests; die Zeichenfläche selbst lässt sich nicht zuverlässig auslesen)
    let capReq = null;
    GFX.capture = () => new Promise(res => { capReq = res; GFX.dirty = true; });
    /* --- Messen: zwei Punkte am Werkstück antippen → Abstand und ΔX ΔY ΔZ ---
       Getroffen wird das Höhenmodell des Rohteils (Oberseiten und Wände); Punkte liegen in Rohteil-Koordinaten. */
    const MEAS = { on: false, pts: [], down: null };
    const mBox = $('measBox'), mSvg = $('measSvg');
    function rayAt(cx, cy) {
      const w = UI.canvas.clientWidth, h = UI.canvas.clientHeight, x = (cx / w) * 2 - 1, y = 1 - (cy / h) * 2;
      const e0 = eye(), f = norm(sub(cam.target, e0));
      const upv = Math.abs(cam.pitch) > 1.55 ? [-Math.cos(cam.yaw), -Math.sin(cam.yaw), 0] : [0, 0, 1];
      const r = norm(cross(f, upv)), u = cross(r, f), th = Math.tan(cam.fov / 2), asp = w / h;
      if (cam.ortho) { const hh = cam.dist * th; return { o: [0, 1, 2].map(i => e0[i] + r[i] * x * hh * asp + u[i] * y * hh), d: f }; }
      return { o: e0, d: norm([0, 1, 2].map(i => f[i] + r[i] * x * th * asp + u[i] * y * th)) };
    }
    // Welt → Rohteil (Lage des Tisches TM und Verschiebung sh aus dem letzten Bild umkehren)
    function toLocal(p) {
      const A = GFX.lastTM || M_ID, sh = GFX.lastSh || [0, 0, 0];
      const q = [p[0] - sh[0] - A[3], p[1] - sh[1] - A[7], p[2] - A[11]];
      return [A[0] * q[0] + A[4] * q[1] + A[8] * q[2], A[1] * q[0] + A[5] * q[1] + A[9] * q[2], A[2] * q[0] + A[6] * q[1] + A[10] * q[2]];
    }
    function dirLocal(d) { const A = GFX.lastTM || M_ID; return [A[0] * d[0] + A[4] * d[1] + A[8] * d[2], A[1] * d[0] + A[5] * d[1] + A[9] * d[2], A[2] * d[0] + A[6] * d[1] + A[10] * d[2]]; }
    // Strahl gegen das Dreiecksnetz des Fertigteils (genau, auch Hinterschnitte und Bohrungen)
    function pickMesh(o, d) {
      const m = PART.mesh; if (!m || !m.tri) return null;
      const P = m.pos, T = m.tri; let best = Infinity;
      for (let k = 0; k < T.length; k += 3) {
        const a = T[k] * 3, b = T[k + 1] * 3, c = T[k + 2] * 3;
        const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2];
        const e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
        const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x;
        const det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
        const inv = 1 / det, tx = o[0] - P[a], ty = o[1] - P[a + 1], tz = o[2] - P[a + 2];
        const u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
        const v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv; if (v < 0 || u + v > 1) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (t > 1e-6 && t < best) best = t;
      }
      return best < Infinity ? [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best] : null;
    }
    function pick(cx, cy) {
      const st = UI.stock; if (!st) return null;
      const ray = rayAt(cx, cy), o = toLocal(ray.o), d = dirLocal(ray.d);
      if (PART.mesh) return pickMesh(o, d);
      const solid = (x, y, z) => {
        if (z < 0) return false;
        const i = Math.floor((x - st.x0) / st.cx), j = Math.floor((y - st.y0) / st.cy);
        if (i < 0 || j < 0 || i >= st.nx || j >= st.ny) return false;
        return z < st.h[(j * st.nx + i) * 2];
      };
      // Strahl mit dem Quader des Rohteils schneiden, dann in kleinen Schritten abtasten und genau eingrenzen
      const lo = [st.x0, st.y0, 0], hi = [st.x0 + st.L, st.y0 + st.B, st.H + 0.01];
      let t0 = 0, t1 = 1e9;
      for (let k = 0; k < 3; k++) {
        if (Math.abs(d[k]) < 1e-12) { if (o[k] < lo[k] || o[k] > hi[k]) return null; continue; }
        let a = (lo[k] - o[k]) / d[k], b = (hi[k] - o[k]) / d[k]; if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      }
      if (t0 > t1) return null;
      const step = Math.min(st.cx, st.cy) * 0.35, P = t => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
      let prev = t0;
      for (let t = t0; t <= t1 + step; t += step) {
        const q = P(Math.min(t, t1));
        if (solid(q[0], q[1], q[2])) {
          let a = prev, b = Math.min(t, t1);
          for (let n = 0; n < 24; n++) { const m = (a + b) / 2, r = P(m); if (solid(r[0], r[1], r[2])) b = m; else a = m; }
          const hp = P(b);
          // auf Kante/Fläche einrasten: sehr nahe an der Oberseite → genau auf deren Höhe
          const i = Math.floor((hp[0] - st.x0) / st.cx), j = Math.floor((hp[1] - st.y0) / st.cy), top = st.h[(Math.min(st.ny - 1, Math.max(0, j)) * st.nx + Math.min(st.nx - 1, Math.max(0, i))) * 2];
          if (Math.abs(hp[2] - top) < step) hp[2] = top;
          return hp;
        }
        prev = t;
      }
      return null;
    }
    const f3 = v => (Math.abs(v) < 0.0005 ? 0 : v).toFixed(3).replace('.', UI.S && UI.S.dec === ',' ? ',' : '.');
    function measRender() {
      if (!MEAS.on) { mSvg.innerHTML = ''; mBox.hidden = true; return; }
      const A = GFX.lastTM || M_ID, sh = GFX.lastSh || [0, 0, 0];
      const W = p => { const q = apM(A, p); return [q[0] + sh[0], q[1] + sh[1], q[2]]; };
      const sp = MEAS.pts.map(p => project(W(p)));
      let h = '';
      if (sp.length === 2 && sp[0] && sp[1]) h += `<line x1="${sp[0][0]}" y1="${sp[0][1]}" x2="${sp[1][0]}" y2="${sp[1][1]}" class="ml"/>`;
      sp.forEach((q, i) => { if (q) h += `<circle cx="${q[0]}" cy="${q[1]}" r="5" class="mp"/><text x="${q[0] + 8}" y="${q[1] - 8}" class="mt">${i + 1}</text>`; });
      mSvg.innerHTML = h;
      mBox.hidden = false;
      const z = GFX.lastOff || { x: 0, y: 0, z: 0 }, P = MEAS.pts;
      const row = (k, v) => `<span>${k}</span><b>${v}</b>`;
      if (!P.length) { mBox.innerHTML = `<div class="mh">Messen</div><div class="mi">Punkt 1 am Werkstück antippen</div><button type="button" class="mx" data-m="off" aria-label="Messen beenden">✕</button>`; return; }
      const c1 = `X${f3(P[0][0] - z.x)} Y${f3(P[0][1] - z.y)} Z${f3(P[0][2] - z.z)}`;
      if (P.length === 1) { mBox.innerHTML = `<div class="mh">Messen</div><div class="mi">1: ${c1}</div><div class="mi">Punkt 2 antippen</div><button type="button" class="mx" data-m="off" aria-label="Messen beenden">✕</button>`; return; }
      const dx = P[1][0] - P[0][0], dy = P[1][1] - P[0][1], dz = P[1][2] - P[0][2];
      mBox.innerHTML = `<div class="mh">Messen</div><div class="mg">${row('Abstand', f3(Math.hypot(dx, dy, dz)) + ' mm')}${row('ΔX', f3(dx))}${row('ΔY', f3(dy))}${row('ΔZ', f3(dz))}${row('in XY', f3(Math.hypot(dx, dy)))}</div>` +
        `<div class="mi">1: ${c1}<br>2: X${f3(P[1][0] - z.x)} Y${f3(P[1][1] - z.y)} Z${f3(P[1][2] - z.z)}</div><div class="mi dim">Werkstückkoordinaten · neuer Punkt beginnt neu</div><button type="button" class="mx" data-m="off" aria-label="Messen beenden">✕</button>`;
    }
    function measSet(on) {
      MEAS.on = on; MEAS.pts = [];
      $('btnMeasure').setAttribute('aria-pressed', String(on));
      UI.canvas.classList.toggle('measuring', on);
      measRender(); GFX.dirty = true;
    }
    $('btnMeasure').addEventListener('click', () => measSet(!MEAS.on));
    mBox.addEventListener('click', e => { if (e.target.closest('[data-m="off"]')) measSet(false); });
    UI.canvas.addEventListener('pointerdown', e => { if (MEAS.on && e.button === 0) MEAS.down = { x: e.clientX, y: e.clientY, n: ptrs.size }; });
    UI.canvas.addEventListener('pointerup', e => {
      if (!MEAS.on || !MEAS.down) return;
      const d = MEAS.down; MEAS.down = null;
      if (d.n > 1 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;   // war Drehen/Verschieben
      const r = UI.canvas.getBoundingClientRect(), hp = pick(e.clientX - r.left, e.clientY - r.top);
      if (!hp) return;
      if (MEAS.pts.length >= 2) MEAS.pts = [];
      MEAS.pts.push(hp); measRender(); GFX.dirty = true;
    });
    G3.measOff = () => { if (MEAS.on) measSet(false); };
    GFX.measPick = pick;   // für Tests
    G3.draw = (cs) => {
      resize();
      camStep();
      if (!UI.canvas.width || !UI.canvas.height || UI.canvas.hidden) return;
      if (OFF && !capReq) return;
      targets();
      const e = matrices();
      uoff = 0;
      if (SIM.voxOn && SIM.vox) voxPrepare();
      const enc = device.createCommandEncoder();
      const cap = capReq ? device.createTexture({ size: [texW, texH], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }) : null;
      const outView = cap ? cap.createView() : gctx.getCurrentTexture().createView();
      const pass = enc.beginRenderPass({
        colorAttachments: [{ view: msView, resolveTarget: GFX.showEdges ? sceneView : outView, clearValue: { r: bg[0], g: bg[1], b: bg[2], a: 1 }, loadOp: 'clear', storeOp: 'discard' }],
        depthStencilAttachment: { view: depthView, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' }
      });
      let edgeDraw = null;   // Werkstück-Zeichenaufrufe für die Kanten (nach dem Hauptbild)
      const occ = [];   // undurchsichtige Teile, die das Werkstück verdecken können (für die Kanten)
      const drawMesh = (mm, o, pipe = meshPipe, w = 1) => {
        if (!mm) return;
        const ub = ublock(o, w);
        if (pipe === meshPipe && GFX.showEdges) occ.push([mm, ub]);
        pass.setPipeline(pipe); pass.setBindGroup(0, bgS, [ub]);
        pass.setVertexBuffer(0, mm.bufs[0]); pass.setVertexBuffer(1, mm.bufs[1]); pass.setVertexBuffer(2, mm.bufs[2]);
        pass.draw(mm.count);
      };

      // herausgenommenes Bauteil: alles andere ausblenden
      partUI();
      const partOn = !!PART.shaded;
      // Maschine: Tisch fährt X/Y, Spindelkopf fährt Z
      const M = GFX.showMachine && !partOn ? GFX.mach : null;
      // Geschwenkte Bearbeitungsebene (G15/G16): mit Maschine wird die Lage aufgeteilt in
      // Schwenktisch A (um X) + Rundtisch C (um Z) für das Werkstück und Schwenkkopf B (um Y) für das Werkzeug.
      // Zerlegung R = Rz(c)·Rx(x)·Ry(y)  →  Tisch T = Rx(−x)·Rz(−c), Kopf B = y; dann gilt T·R = Ry(B).
      const Rf = cs.m && cs.m.frame && cs.m.frame.R ? cs.m.frame.R : null;
      const hasTool = cs.tool >= 0 && S.tools[cs.tool];
      const LtT = hasTool ? (P => P[P.length - 1].z)(PAL.toolOutline(S.tools[cs.tool])) : 0;
      let TM = M_ID, TA = M_ID, TM0 = M_ID, beta = 0;
      if (M && GFX.swivel) {
        const [ax0, b0, cz0] = swivelAngles(cs);
        const sw = GFX.swivel, tabM = (ax, cz) => {
          const A = Math.abs(ax) > 1e-9 ? rotM('x', -ax, [0, sw.yA, sw.zA]) : M_ID;
          return [A, mulM(A, Math.abs(cz) > 1e-9 ? rotM('z', -cz, [sw.xc, sw.yc, 0]) : M_ID)];
        };
        TM0 = tabM(ax0, cz0)[1];   // Lage aus dem Programm: dort steht das Werkzeug
        // Handbetrieb der Drehachsen (Grad): Tisch bzw. Kopf drehen weiter, die Werkzeugspitze bleibt stehen
        const J = UI.SIM ? UI.SIM.jog : null, r = Math.PI / 180;
        [TA, TM] = tabM(ax0 + (J ? J.a * r : 0), cz0 + (J ? J.c * r : 0));
        beta = b0 + (J ? J.b * r : 0);
      }
      const tipT = M ? apM(TM0, [cs.pos.x, cs.pos.y, cs.pos.z]) : [cs.pos.x, cs.pos.y, cs.pos.z];
      const hv = [Math.sin(beta), 0, Math.cos(beta)];
      // Werkzeugachse ohne Maschine: wie programmiert (Werkstück bleibt liegen)
      const piv = M ? [tipT[0] + hv[0] * (LtT + M.PV), tipT[1] + hv[1] * (LtT + M.PV), tipT[2] + hv[2] * (LtT + M.PV)] : null;
      const sh = [0, 0, 0];   // der Tisch fährt nicht mehr: X, Y, Z macht der Kopf
      GFX.lastSh = sh; GFX.lastTM = TM; GFX.lastBeta = M ? beta : 0; GFX.lastTip = [tipT[0] + sh[0], tipT[1] + sh[1], tipT[2]];
      const tipX = tipT[0] + sh[0], tipY = tipT[1] + sh[1];
      if (GFX.showTable && !partOn) { MODEL = TA; drawMesh(fixture, sh); MODEL = TM; drawMesh(clamps, sh); MODEL = M_ID; }
      if (M) {
        const fromAbove = cam.pitch > 1.2;
        drawMesh(M.bed, [0, 0, 0]);
        if (GFX.cabin !== 'aus' && cam.pitch <= 1.2) drawMesh(M.panel, [0, 0, 0]);
        if (!fromAbove) {
          const hd = [piv[0] - M.sx, piv[1] - M.sy, piv[2] - M.PV];
          drawMesh(M.bridge, [0, 0, 0]);
          const wrap = v => ((v % 36) + 36) % 36 - 18;   // Lamellen um höchstens eine Musterlänge versetzen
          drawMesh(M.vstrip, [wrap(hd[0]), 0, 0]);
          drawMesh(M.zstrip, [hd[0], 0, wrap(hd[2])]);
          drawMesh(M.carriage, [hd[0], 0, hd[2]]);
          drawMesh(M.head, hd);
          MODEL = Math.abs(beta) > 1e-9 ? rotM('y', beta, [M.sx, M.sy, M.PV]) : M_ID;
          drawMesh(M.swing, hd);
          MODEL = M_ID;
        }
      }

      // Rohteil (Volumenmodell) bzw. berechnetes Fertigteil
      if (partOn) {
        updPal();
        const ck = (GFX.showColors === false ? 'n' : 'c') + rawCol.join(',') + Array.from(palFlat).join(',');
        if (!partGpu || ck !== partColKey) {
          if (partGpu) voxFree(partGpu);
          const ps = PART.shaded, tid = new Uint8Array(ps.tool.length);
          for (let i = 0; i < tid.length; i++) tid[i] = ps.tool[i] + 1;
          partGpu = voxUpload({ pos: ps.pos, nor: ps.nor, tid, idx: ps.idx }); partColKey = ck;
        }
      }
      if (partOn || (SIM.voxOn && SIM.vox && voxMeshes.size)) {
        const tu = tapUniforms(), ex = new Float32Array(BIG / 4 - 40);
        ex.set(tu.ex.subarray(0, 96), 0); ex.set(tu.ex.subarray(96), 96);
        MODEL = TM; const uo = ublock(sh, 1, [tu.n, ST().H, partOn ? 1 : 0, 0], ex, BIG); MODEL = M_ID;
        pass.setPipeline(voxPipe); pass.setBindGroup(0, bgB, [uo]);
        const list = partOn ? [partGpu] : [...voxMeshes.values()];
        for (const m of list) {
          pass.setVertexBuffer(0, m.bufs[0]); pass.setVertexBuffer(1, m.bufs[1]); pass.setVertexBuffer(2, m.bufs[2]);
          pass.setIndexBuffer(m.bufs[3], 'uint32'); pass.drawIndexed(m.count);
        }
        if (GFX.showEdges) edgeDraw = { uo, list };
      }

      // Werkzeug
      if (partOn) { /* Fertigteilansicht: ohne Werkzeug */ }
      else if (cs.tool >= 0) drawMesh(toolMesh(cs.tool, M ? (Math.abs(beta) > 1e-9 ? [Math.cos(beta), 0, Math.sin(beta), 0, 1, 0, -Math.sin(beta), 0, Math.cos(beta)] : null) : Rf, !!(cs.m && cs.m.spindle && cs.m.spindle !== 'M5' && !(SIM.res && SIM.T >= SIM.res.total - 1e-9))), [tipX, tipY, tipT[2]]);   // am Programmende (M5/M30) steht die Spindel
      else if (!M) {
        if (!GFX.nose) { const g = { p: [], n: [], c: [] }; boxGeo(g, -10, -10, 0, 10, 10, 30, [0.3, 0.32, 0.35]); GFX.nose = makeMesh(g.p, g.n, g.c); }
        drawMesh(GFX.nose, [cs.pos.x, cs.pos.y, cs.pos.z]);
      }

      // Späne und Kühlmittel
      if (!partOn) { MODEL = TM; FX.draw(pass, sh); MODEL = M_ID; }

      // Kabine zuletzt (durchsichtig bzw. mit Glasfenstern)
      if (M && GFX.cabin !== 'aus' && cam.pitch <= 1.2) {
        if (GFX.cabin === 'zu') { drawMesh(M.cab, [0, 0, 0]); drawMesh(M.glass, [0, 0, 0], meshPipeG, 0.22); }
        else { drawMesh(M.cab, [0, 0, 0], meshPipeG, 0.12); drawMesh(M.glass, [0, 0, 0], meshPipeG, 0.08); }
      }

      // Werkstückkoordinatensystem
      let fr = cs.m && cs.m.frame ? cs.m.frame : null;
      if (!fr) { const z = toInt(S.zero.G54); fr = { ox: z.x, oy: z.y, oz: z.z, phi: 0, mx: 1, my: 1 }; }
      const wOn = !partOn && GFX.showWks && !(cs.m && cs.m.zp === 'G53' && !(cs.m.frame && cs.m.frame.shifted));
      if (wOn) {
        const wk = [fr.ox, fr.oy, fr.oz, fr.phi, fr.mx, fr.my, S.stock.L, S.stock.B, fr.R ? fr.R.join(':') : ''].join(',');
        if (wk !== wksKey) { buildWks(fr); wksKey = wk; }
        MODEL = TM; drawMesh(wksMesh, sh, meshPipeT, 0.7); MODEL = M_ID;
      }
      const off = { x: fr.ox, y: fr.oy, z: fr.oz };
      // Linien
      const drawLine = (L, pipe, ghost, Mm = TM) => { if (!L) return; MODEL = Mm; pass.setPipeline(pipe); pass.setBindGroup(0, bgS, [ublock(sh, 1, [SIM.T, ghost, 0, 0])]); MODEL = M_ID; pass.setVertexBuffer(0, L.buf); pass.draw(L.count); };
      if (GFX.showWks && !partOn) drawLine(axisL, linePipeA, 0, TA);
      if (partOn) { /* nur das Bauteil */ }
      else if (GFX.showPath && pathL) { drawLine(pathL, linePipeA, 1); drawLine(pathL, linePipeD, 0); }
      if (GFX.showContour && contL && !partOn) { drawLine(contL, linePipeA, 1); drawLine(contL, linePipeD, 0); }
      pass.end();
      if (edgeDraw) {
        edgeTargets(false);
        const gp = enc.beginRenderPass({
          colorAttachments: [{ view: eN.createView(), clearValue: { r: 0, g: 0, b: 0, a: 0 }, loadOp: 'clear', storeOp: 'store' },
            { view: eP.createView(), clearValue: { r: 0, g: 0, b: 0, a: 1 }, loadOp: 'clear', storeOp: 'store' }],
          depthStencilAttachment: { view: eD.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' }
        });
        gp.setPipeline(gbMeshPipe);
        for (const [mm, ub] of occ) {
          gp.setBindGroup(0, bgS, [ub]);
          gp.setVertexBuffer(0, mm.bufs[0]); gp.setVertexBuffer(1, mm.bufs[1]); gp.setVertexBuffer(2, mm.bufs[2]);
          gp.draw(mm.count);
        }
        gp.setPipeline(gbPipe); gp.setBindGroup(0, bgB, [edgeDraw.uo]);
        for (const m of edgeDraw.list) {
          gp.setVertexBuffer(0, m.bufs[0]); gp.setVertexBuffer(1, m.bufs[1]); gp.setVertexBuffer(2, m.bufs[2]);
          gp.setIndexBuffer(m.bufs[3], 'uint32'); gp.drawIndexed(m.count);
        }
        gp.end();
        const dpr = window.devicePixelRatio || 1;
        device.queue.writeBuffer(edgeU, 0, new Float32Array([eyeV[0], eyeV[1], eyeV[2], 0, Math.max(1, Math.round(1.25 * dpr)), 1 / GFX.pxScale, (!PART.shaded && SIM.vox && SIM.vox.c) || 0, cam.ortho ? 1 : 0]));
        const bp = enc.beginRenderPass({ colorAttachments: [{ view: eNB.createView(), clearValue: { r: 0, g: 0, b: 0, a: 0 }, loadOp: 'clear', storeOp: 'store' }] });
        bp.setPipeline(nblurPipe); bp.setBindGroup(0, nblurBG); bp.draw(3); bp.end();
        const ep = enc.beginRenderPass({ colorAttachments: [{ view: sceneView, loadOp: 'load', storeOp: 'store' }] });
        ep.setPipeline(edgePipe); ep.setBindGroup(0, edgeBG); ep.draw(3); ep.end();
      }
      if (GFX.showEdges) {
        if (!fxaaBG) fxaaBG = device.createBindGroup({ layout: fxaaLay, entries: [{ binding: 0, resource: sceneView }, { binding: 1, resource: fxaaSmp }] });
        const fp = enc.beginRenderPass({ colorAttachments: [{ view: outView, clearValue: { r: 0, g: 0, b: 0, a: 1 }, loadOp: 'clear', storeOp: 'store' }] });
        fp.setPipeline(fxaaPipe); fp.setBindGroup(0, fxaaBG); fp.draw(3); fp.end();
      }
      device.queue.writeBuffer(ubuf, 0, ustage.buffer, 0, Math.max(uoff, SLOT));
      let rb = null, bpr = 0;
      if (cap) { bpr = Math.ceil(texW * 4 / 256) * 256; rb = device.createBuffer({ size: bpr * texH, usage: BU.COPY_DST | BU.MAP_READ }); enc.copyTextureToBuffer({ texture: cap }, { buffer: rb, bytesPerRow: bpr }, [texW, texH]); }
      device.queue.submit([enc.finish()]);
      if (cap) {
        const res = capReq; capReq = null; const W = texW, H = texH, bgr = format.startsWith('bgra');
        rb.mapAsync(GPUMapMode.READ).then(() => {
          const src = new Uint8Array(rb.getMappedRange()), img = new ImageData(W, H);
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = y * bpr + x * 4, b = (y * W + x) * 4; img.data[b] = src[a + (bgr ? 2 : 0)]; img.data[b + 1] = src[a + 1]; img.data[b + 2] = src[a + (bgr ? 0 : 2)]; img.data[b + 3] = 255; }
          rb.unmap(); rb.destroy(); cap.destroy();
          const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; c2.getContext('2d').putImageData(img, 0, 0); res(c2.toDataURL('image/png'));
        });
      }
      if (GFX.again) { GFX.again = false; GFX.dirty = true; requestAnimationFrame(() => { GFX.dirty = true; }); }

      const onT = (A, p) => { const q = apM(A, p); return [q[0] + sh[0], q[1] + sh[1], q[2]]; };
      // Nullpunkt-Symbole mit dem Zoom kleiner werden lassen (etwa 3 mm Radius, höchstens 10,5 px, mindestens 4 px)
      { const pxmm = GFX.pxScale / (window.devicePixelRatio || 1) / (cam.ortho ? 1 : cam.dist), f = Math.max(0.38, Math.min(1, 3 * pxmm / 10.5)).toFixed(3);
        for (const id of ['lblW', 'lblM']) if ($(id).style.getPropertyValue('--zs') !== f) $(id).style.setProperty('--zs', f); }
      placeLabel($('lblW'), onT(TM, [off.x, off.y, off.z]));
      $('lblW').hidden = $('lblW').hidden || !wOn;
      ['lblWX', 'lblWY', 'lblWZ'].forEach((id, i) => {
        if (wOn && wksTips) placeLabel($(id), onT(TM, wksTips[i]));
        else $(id).hidden = true;
      });
      if (GFX.showWks && !partOn) placeLabel($('lblM'), onT(TA, [MO.x, MO.y, MO.z])); else $('lblM').hidden = true;
      GFX.lastOff = off;
      if (MEAS.on) measRender();
    };
  }

  return { get VIEW2D() { return VIEW2D; }, set VIEW2D(v) { VIEW2D = v; }, setDim };
};
