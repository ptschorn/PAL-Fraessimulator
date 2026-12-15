/* ===== Zeichnungen der generierten Befehlsübungen (Draufsicht als SVG) =====
   Stil wie die Grafiken der Befehlsübersicht. Bemaßung je nach Stufe:
   none = Punkte + Tabelle, ord = steigende Bemaßung ab W, chain = Kettenmaße. */
const ZEICH = (() => {
  const C = {
    ink: '#1c232b', dim: '#33404d', par: '#04797a', mat: '#e4e8ec', edge: '#69737e', part: '#c9d3dc',
    cont: '#1d5fb4', feed: '#169c52', rapid: '#d64545', faint: '#a3acb6', note: '#5d6873', slot: '#ffffff'
  };
  const SC = 5, ML = 96, MT = 72, MR = 72, MB = 96;
  const L = 100, B = 80, W = ML + L * SC + MR, H = MT + B * SC + MB;
  const X = x => ML + x * SC, Y = y => MT + (B - y) * SC;
  const r1 = v => Math.round(v * 10) / 10;
  const nd = v => (Math.round(v * 100) / 100).toString().replace('.', ',');
  let uid = 0;

  const txt = (x, y, s, o = {}) => `<text x="${r1(x)}" y="${r1(y)}" font-size="${r1((o.size || 14) * 1.25)}" fill="${o.c || C.par}" text-anchor="${o.a || 'middle'}" font-weight="${o.w || 700}"${o.rot ? ` transform="rotate(${o.rot} ${r1(x)} ${r1(y)})"` : ''}${o.mono === false ? '' : ' font-family="IBM Plex Mono, Consolas, monospace"'}${o.halo ? ' paint-order="stroke" stroke="#fff" stroke-width="4" stroke-linejoin="round"' : ''}>${s}</text>`;
  const line = (x1, y1, x2, y2, c = C.ink, w = 1.5, extra = '') => `<path d="M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}" stroke="${c}" stroke-width="${w}" fill="none"${extra}/>`;
  const cross = (x, y, s = 9, c = C.ink) => line(x - s, y, x + s, y, c, 1, ' stroke-dasharray="6 2 1.5 2"') + line(x, y - s, x, y + s, c, 1, ' stroke-dasharray="6 2 1.5 2"');

  /* Kontur als SVG-Pfad (mathematisch gegen den Uhrzeigersinn = G3; y ist im Bild gespiegelt) */
  function pathD(segs, close = true) {
    let d = `M${r1(X(segs[0].a[0]))} ${r1(Y(segs[0].a[1]))}`;
    for (const s of segs) {
      if (!s.arc) { d += `L${r1(X(s.b[0]))} ${r1(Y(s.b[1]))}`; continue; }
      const r = Math.hypot(s.a[0] - s.arc.c[0], s.a[1] - s.arc.c[1]) * SC;
      d += `A${r1(r)} ${r1(r)} 0 0 ${s.arc.cw ? 1 : 0} ${r1(X(s.b[0]))} ${r1(Y(s.b[1]))}`;
    }
    return d + (close ? 'Z' : '');
  }

  /* Werkstücknullpunkt */
  const wMark = (x, y) => `<circle cx="${x}" cy="${y}" r="8" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/><path d="M${x} ${y - 8}A8 8 0 0 1 ${x + 8} ${y}L${x} ${y}Z M${x} ${y + 8}A8 8 0 0 1 ${x - 8} ${y}L${x} ${y}Z" fill="${C.ink}"/>` + txt(x - 12, y + 22, 'W', { c: C.ink, a: 'end', mono: false });

  /* Maßpfeile */
  function defs(id) {
    const mk = (n, c, s = 1) => `<marker id="${id}${n}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="${7 * s}" markerHeight="${7 * s}" orient="auto-start-reverse"><path d="M0 1.2L10 5L0 8.8z" fill="${c}"/></marker>`;
    return `<defs><pattern id="${id}h" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${C.part}"/><path d="M0 0V8" stroke="#aeb9c4" stroke-width="1.2"/></pattern>${mk('d', C.dim)}${mk('g', C.feed, 1.3)}${mk('r', C.rapid, 1.2)}</defs>`;
  }
  const dimLine = (x1, y1, x2, y2) => `<path d="M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}" stroke="${C.dim}" stroke-width="1.1" marker-start="url(#MD)" marker-end="url(#MD)"/>`;
  const ext = (x1, y1, x2, y2) => line(x1, y1, x2, y2, C.faint, 0.9);

  /* Achsbemaßung: refs = [{x, y}] Bezugspunkte (mm). mode ord | chain */
  function axisDims(refs, mode) {
    let s = '';
    const xs = [...new Map(refs.map(p => [Math.round(p.x * 1000), p])).values()].sort((a, b) => a.x - b.x);
    const ys = [...new Map(refs.map(p => [Math.round(p.y * 1000), p])).values()].sort((a, b) => a.y - b.y);
    // für jede Koordinate der Punkt, der der Achse am nächsten liegt
    const lowX = v => refs.filter(p => Math.abs(p.x - v) < 1e-6).reduce((a, b) => (b.y < a.y ? b : a));
    const lowY = v => refs.filter(p => Math.abs(p.y - v) < 1e-6).reduce((a, b) => (b.x < a.x ? b : a));
    if (mode === 'ord') {
      const by = Y(0) + 14;
      s += txt(X(0), by + 12, '0', { rot: -90, a: 'end', size: 13 });
      for (const q of xs) { if (Math.abs(q.x) < 1e-6) continue; const p = lowX(q.x); s += ext(X(p.x), Y(p.y) + 6, X(p.x), by + 4) + txt(X(p.x) + 5, by + 8, nd(p.x), { rot: -90, a: 'end', size: 13 }); }
      const bx = X(0) - 14;
      s += txt(bx - 4, Y(0) + 5, '0', { a: 'end', size: 13 });
      for (const q of ys) { if (Math.abs(q.y) < 1e-6) continue; const p = lowY(q.y); s += ext(X(p.x) - 6, Y(p.y), bx - 2, Y(p.y)) + txt(bx - 4, Y(p.y) + 5, nd(p.y), { a: 'end', size: 13 }); }
      return s;
    }
    // Kettenmaße
    const row = (vals, horiz) => {
      let out = '', prev = 0, alt = 0;
      const base = horiz ? Y(0) + 34 : X(0) - 34;
      for (const v of vals) {
        const p = horiz ? lowX(v) : lowY(v);
        if (horiz) out += ext(X(p.x), Y(p.y) + 6, X(p.x), base + 6);
        else out += ext(X(p.x) - 6, Y(p.y), base - 6, Y(p.y));
        const d = v - prev; if (d < 1e-6) { prev = v; continue; }
        const small = d * SC < 26; alt = small ? alt + 1 : 0;
        if (horiz) {
          out += dimLine(X(prev), base, X(v), base);
          const lx = (X(prev) + X(v)) / 2 + (small ? (alt % 2 ? -1 : 1) * 0 : 0), ly = small && alt % 2 ? base + 20 : base - 6;
          out += txt(lx, ly, nd(d), { size: 13, halo: true });
        } else {
          out += dimLine(base, Y(prev), base, Y(v));
          const ly = (Y(prev) + Y(v)) / 2 + 5, lx = small && alt % 2 ? base + 6 : base - 6;
          out += txt(lx, ly, nd(d), { size: 13, a: small && alt % 2 ? 'start' : 'end', halo: true });
        }
        prev = v;
      }
      return out;
    };
    s += ext(X(0), Y(0), X(0), Y(0) + 40) + ext(X(0), Y(0), X(0) - 40, Y(0));
    s += row(xs.map(q => q.x).filter(v => v > 1e-6), true) + row(ys.map(q => q.y).filter(v => v > 1e-6), false);
    return s;
  }

  /* Radien beschriften */
  function radii(segs, off) {
    let s = '';
    for (const sg of segs) if (sg.arc) {
      const c = sg.arc.c, r = Math.hypot(sg.a[0] - c[0], sg.a[1] - c[1]);
      // Mitte des Bogens
      const a0 = Math.atan2(sg.a[1] - c[1], sg.a[0] - c[0]);
      let da = Math.atan2(sg.b[1] - c[1], sg.b[0] - c[0]) - a0;
      if (sg.arc.cw) { while (da >= -1e-9) da -= 2 * Math.PI; } else { while (da <= 1e-9) da += 2 * Math.PI; }
      const am = a0 + da / 2, ux = Math.cos(am), uy = Math.sin(am);
      const px = X(c[0] + ux * r), py = Y(c[1] + uy * r);
      const tx = px + ux * (off + 12), ty = py - uy * (off + 12) + 5;
      s += line(px + ux * off * 0.3, py - uy * off * 0.3, px + ux * (off + 2), py - uy * (off + 2), C.dim, 0.9) + txt(tx, ty, 'R' + nd(r), { size: 13, a: ux > 0.3 ? 'start' : ux < -0.3 ? 'end' : 'middle', halo: true });
    }
    return s;
  }
  const ptLabel = (p, name, dx = 8, dy = -8) => `<circle cx="${r1(X(p[0]))}" cy="${r1(Y(p[1]))}" r="3.6" fill="${C.ink}"/>` + txt(X(p[0]) + dx, Y(p[1]) + dy, name, { c: C.ink, size: 13, a: dx < 0 ? 'end' : 'start', halo: true, mono: false });

  /* Punktname außerhalb der Kontur platzieren (weg vom Schwerpunkt) */
  function labelsOut(pts, ctr) {
    return pts.map(q => {
      let ux = q.p[0] - ctr[0], uy = q.p[1] - ctr[1]; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
      return ptLabel(q.p, q.n, ux >= 0 ? 7 : -7, uy >= 0 ? -7 : 17);
    }).join('');
  }
  const centroid = segs => { let x = 0, y = 0; for (const s of segs) { x += s.a[0]; y += s.a[1]; } return [x / segs.length, y / segs.length]; };

  function stock() { return `<rect x="${X(0)}" y="${Y(B)}" width="${L * SC}" height="${B * SC}" fill="${C.mat}" stroke="${C.edge}" stroke-width="1.6"/>`; }

  /* ---------- Nut ---------- */
  function slot(d) {
    const p = pathD(d.segs), w = d.slotW * SC;
    let s = stock();
    s += `<path d="${p}" fill="none" stroke="${C.edge}" stroke-width="${w + 3}" stroke-linejoin="round"/>`;
    s += `<path d="${p}" fill="none" stroke="${C.slot}" stroke-width="${w}" stroke-linejoin="round"/>`;
    s += `<path d="${p}" fill="none" stroke="${C.cont}" stroke-width="1.3" stroke-dasharray="14 3 2 3"/>`;
    const ctr = centroid(d.segs);
    if (d.dim !== 'none') s += axisDims(d.segs.map(q => ({ x: q.a[0], y: q.a[1] })), d.dim);
    s += radii(d.segs, w / 2 + 2);
    for (const c of d.centers) s += cross(X(c.p[0]), Y(c.p[1]), 6, C.dim) + txt(X(c.p[0]) + 5, Y(c.p[1]) + 15, c.n, { c: C.note, size: 12, a: 'start', mono: false });
    if (d.pts.length > 1) s += labelsOut(d.pts, ctr);
    else s += labelsOut([{ n: 'P1', p: d.start.p }], ctr);
    // Richtung am Start
    const sg = d.segs[0], dx = sg.b[0] - sg.a[0], dy = sg.b[1] - sg.a[1], l = Math.hypot(dx, dy), k = Math.min(14, l * 0.45);
    s += `<path d="M${r1(X(sg.a[0]) + dx / l * 9)} ${r1(Y(sg.a[1]) - dy / l * 9)}L${r1(X(sg.a[0] + dx / l * k))} ${r1(Y(sg.a[1] + dy / l * k))}" stroke="${C.feed}" stroke-width="3" fill="none" marker-end="url(#MG)"/>`;
    s += txt(X(L) - 4, Y(B) - 10, `Nut 10 breit, ${d.depth} tief`, { c: C.note, size: 13, a: 'end', mono: false, w: 600 });
    return s;
  }

  /* ---------- Außen- / Innenkontur ---------- */
  function contour(d) {
    const p = pathD(d.segs);
    let s = stock();
    if (d.kind === 'outer') s += `<path d="${p}" fill="url(#HH)" stroke="${C.cont}" stroke-width="2.6" stroke-linejoin="round"/>`;
    else s += `<path d="${p}" fill="#fff" stroke="${C.cont}" stroke-width="2.6" stroke-linejoin="round"/>`;
    const ctr = centroid(d.segs);
    if (d.dim !== 'none') s += axisDims(d.segs.map(q => ({ x: q.a[0], y: q.a[1] })), d.dim);
    s += radii(d.segs, 2);
    for (const c of d.centers) s += cross(X(c.p[0]), Y(c.p[1]), 6, C.dim) + txt(X(c.p[0]) + 5, Y(c.p[1]) + 15, c.n, { c: C.note, size: 12, a: 'start', mono: false });
    if (d.pts.length) s += labelsOut(d.pts, ctr);
    // Anfahren
    const { A, M } = d.approach;
    s += `<path d="M${r1(X(A[0]))} ${r1(Y(A[1]))}L${r1(X(M[0]))} ${r1(Y(M[1]))}" stroke="${C.feed}" stroke-width="2.2" stroke-dasharray="7 5" fill="none" marker-end="url(#MG)"/>`;
    s += `<circle cx="${r1(X(A[0]))}" cy="${r1(Y(A[1]))}" r="5" fill="#fff" stroke="${C.feed}" stroke-width="2"/>`;
    const ax = X(A[0]), ay = Y(A[1]), inStock = A[0] > 0 && A[0] < L && A[1] > 0 && A[1] < B;
    s += txt(ax + (A[0] > 70 ? -9 : 9), ay + (inStock ? -8 : A[1] < 0 ? 20 : -10), `A (X${nd(A[0])} Y${nd(A[1])})`, { c: C.feed, size: 12.5, a: A[0] > 70 ? 'end' : 'start', halo: true });
    s += txt(X(L) - 4, Y(B) - 10, `${d.kind === 'outer' ? 'Zapfen' : 'Innenkontur'}, ${d.depth} tief`, { c: C.note, size: 13, a: 'end', mono: false, w: 600 });
    return s;
  }

  /* ---------- Zyklen ---------- */
  function cyc(d) {
    let s = stock(), refs = [], ann = '';
    const P = (x, y) => [X(x), Y(y)];
    const angArc = (c, a0, a1, rpx, lbl) => {
      const [cx, cy] = P(c[0], c[1]), p0 = [cx + rpx * Math.cos(a0 * Math.PI / 180), cy - rpx * Math.sin(a0 * Math.PI / 180)], p1 = [cx + rpx * Math.cos(a1 * Math.PI / 180), cy - rpx * Math.sin(a1 * Math.PI / 180)];
      const big = Math.abs(a1 - a0) > 180 ? 1 : 0, sw = a1 > a0 ? 0 : 1, am = (a0 + a1) / 2 * Math.PI / 180;
      return line(cx, cy, cx + (rpx + 10) * Math.cos(a0 * Math.PI / 180), cy - (rpx + 10) * Math.sin(a0 * Math.PI / 180), C.faint, 1, ' stroke-dasharray="5 3"')
        + `<path d="M${r1(p0[0])} ${r1(p0[1])}A${rpx} ${rpx} 0 ${big} ${sw} ${r1(p1[0])} ${r1(p1[1])}" stroke="${C.dim}" stroke-width="1.1" fill="none" marker-end="url(#MD)"/>`
        + txt(cx + (rpx + 14) * Math.cos(am), cy - (rpx + 14) * Math.sin(am) + 5, lbl, { size: 13, halo: true, a: Math.cos(am) > 0.3 ? 'start' : Math.cos(am) < -0.3 ? 'end' : 'middle' });
    };
    for (const f of d.plan) {
      const def = f.def;
      for (const r of f.res) {
        for (const p of r.pts) {
          const [x, y] = P(p[0], p[1]);
          if (def.shape && def.shape.t === 'c') s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${def.shape.r * SC}" fill="#fff" stroke="${C.cont}" stroke-width="2.2"/>`;
          else if (def.shape) { const w = def.shape.L * SC, h = def.shape.B * SC; s += `<rect x="${r1(x - w / 2)}" y="${r1(y - h / 2)}" width="${w}" height="${h}" rx="${def.shape.rn * SC}" fill="#fff" stroke="${C.cont}" stroke-width="2.2"/>`; }
          else s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${4 * SC}" fill="#fff" stroke="${C.cont}" stroke-width="2"/>`;
          s += cross(x, y, def.shape ? 10 : 26, C.dim);
        }
        // Bezugspunkte + Zusatzbemaßung je Aufruf
        if (r.kind === 'G79') refs.push(...r.pts.map(p => ({ x: p[0], y: p[1] })));
        if (r.kind === 'G76') {
          const { p0, as, d: dd, o } = r.row; refs.push({ x: p0[0], y: p0[1] });
          const p1 = r.pts[1], ux = Math.cos(as * Math.PI / 180), uy = Math.sin(as * Math.PI / 180), nx = -uy, ny = ux, off = 7;
          ann += dimLine(X(p0[0] + nx * off), Y(p0[1] + ny * off), X(p1[0] + nx * off), Y(p1[1] + ny * off));
          ann += ext(X(p0[0] + nx * 2), Y(p0[1] + ny * 2), X(p0[0] + nx * (off + 1.5)), Y(p0[1] + ny * (off + 1.5))) + ext(X(p1[0] + nx * 2), Y(p1[1] + ny * 2), X(p1[0] + nx * (off + 1.5)), Y(p1[1] + ny * (off + 1.5)));
          ann += txt(X((p0[0] + p1[0]) / 2 + nx * (off + 3.5)), Y((p0[1] + p1[1]) / 2 + ny * (off + 3.5)) + 5, nd(dd), { size: 13, halo: true });
          const pl = r.pts[o - 1];
          ann += txt(X(pl[0] + ux * 6), Y(pl[1] + uy * 6) + 5, `${o}×`, { size: 14, halo: true, a: ux < -0.3 ? 'end' : ux > 0.3 ? 'start' : 'middle' });
          if (as % 90 !== 0) ann += angArc(p0, 0, as, 46, `${nd(as)}°`);
          ann += line(X(p0[0]), Y(p0[1]), X(pl[0]), Y(pl[1]), C.dim, 0.9, ' stroke-dasharray="10 3 2 3"');
        }
        if (r.kind === 'G77') {
          const { c, r: rr, an, o } = r.circle; refs.push({ x: c[0], y: c[1] });
          ann += `<circle cx="${r1(X(c[0]))}" cy="${r1(Y(c[1]))}" r="${rr * SC}" fill="none" stroke="${C.dim}" stroke-width="0.9" stroke-dasharray="10 3 2 3"/>` + cross(X(c[0]), Y(c[1]), 8, C.dim);
          const p0 = r.pts[0];
          ann += line(X(c[0]), Y(c[1]), X(p0[0]), Y(p0[1]), C.dim, 1.1, ' marker-end="url(#MD)"');
          const am = an * Math.PI / 180;
          ann += txt(X(c[0] + Math.cos(am) * rr * 0.55) - Math.sin(am) * 12, Y(c[1] + Math.sin(am) * rr * 0.55) - Math.cos(am) * 12 + 5, 'R' + nd(rr), { size: 13, halo: true });
          if (an) ann += angArc(c, 0, an, 30, `${nd(an)}°`);
          ann += txt(X(c[0]), Y(c[1] - rr) + 28 + (an ? 0 : 0), `${o}× gleich verteilt`, { size: 12.5, halo: true, mono: false, c: C.note, w: 600 });
        }
        if (r.kind === 'G78') {
          const { c, rp, ap } = r.polar; refs.push({ x: c[0], y: c[1] });
          ann += cross(X(c[0]), Y(c[1]), 8, C.ink) + txt(X(c[0]) - 8, Y(c[1]) + 18, 'Pol', { size: 12.5, a: 'end', c: C.ink, mono: false, halo: true });
          const p = r.pts[0], ux = Math.cos(ap * Math.PI / 180), uy = Math.sin(ap * Math.PI / 180);
          ann += line(X(c[0]), Y(c[1]), X(p[0]), Y(p[1]), C.dim, 1.1, ' marker-end="url(#MD)"');
          ann += txt(X(c[0] + ux * rp * 0.5) - uy * 12, Y(c[1] + uy * rp * 0.5) - ux * 12 + 5, nd(rp), { size: 13, halo: true });
          ann += angArc(c, 0, ap, 28, `${nd(ap)}°`);
        }
      }
      // Größenangabe am ersten Element
      const p = f.res[0].pts[0], sh = def.shape;
      const lab = sh ? (sh.t === 'c' ? `Ø${nd(2 * sh.r)}` : `${sh.L}×${sh.B} R${sh.rn}`) : 'Ø8';
      const ro = sh ? (sh.t === 'c' ? sh.r : sh.B / 2) : 4;
      ann += txt(X(p[0]), Y(p[1] - ro) + 22, lab + ` · ${def.depth} tief`, { size: 12.5, halo: true, c: C.cont });
    }
    s += axisDims(refs, 'ord') + ann;
    return s;
  }

  function svg(task) {
    const d = task.draw, id = 'zz' + (++uid);
    let body = d.kind === 'slot' ? slot(d) : d.kind === 'cyc' ? cyc(d) : contour(d);
    body += wMark(X(0), Y(0));
    body = body.replace(/url\(#MD\)/g, `url(#${id}d)`).replace(/url\(#MG\)/g, `url(#${id}g)`).replace(/url\(#HH\)/g, `url(#${id}h)`);
    return `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Zeichnung der Aufgabe" font-family="IBM Plex Sans, Segoe UI, sans-serif">${defs(id)}${body}</svg>`;
  }
  /* Punkttabelle (Stufe leicht) */
  function table(task) {
    const t = task.draw.table; if (!t) return '';
    return `<table class="gtab"><thead><tr><th>Punkt</th><th>X</th><th>Y</th></tr></thead><tbody>${t.map(r => `<tr><td>${r[0]}</td><td>${nd(r[1])}</td><td>${nd(r[2])}</td></tr>`).join('')}</tbody></table>`;
  }
  return { svg, table };
})();
if (typeof module !== 'undefined') module.exports = ZEICH;
