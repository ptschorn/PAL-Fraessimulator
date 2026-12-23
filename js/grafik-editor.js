/* ===== Grafiken bearbeiten (Editor, Ansicht „Grafiken“) =====
   Zeichnet die Grafiken der Befehlsübersicht: befehle/bilder/<bereich>/<kennung>.svg.
   Eine Grafik hat eine oder mehrere Ansichten (z. B. Draufsicht und Seitenansicht). Jede Ansicht besteht aus Elementen:
   – Bausteine (Werkstück, Fräser, Bahn, Maß, Adresse …) mit Einstellungen, die sich später wieder ändern lassen
   – einfache SVG-Elemente (Typ „el“) – so werden vorhandene Grafiken ohne Bausteine geöffnet; alles bleibt bearbeitbar.
   Das Modell wird in der Datei als <metadata id="cnclab-grafik"> mitgespeichert; der Simulator ignoriert es.
   Gespeichert wird über den lokalen Server (Lokal starten). */
const GKED = (() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { esc, clone, msgDlg, confirmDlg, download } = window.EDAPI;
  const NS = 'http://www.w3.org/2000/svg';

  /* ---------- Farben, Linienarten, Füllungen (wie die bisherigen Zeichnungen) ---------- */
  const C = {
    ink: '#1c232b', dim: '#33404d', par: '#04797a', mat: '#e4e8ec', hatch: '#b3bcc5', edge: '#69737e',
    cont: '#1d5fb4', feed: '#169c52', rapid: '#d64545', faint: '#a3acb6', note: '#5d6873', point: '#1c232b',
    tool: '#c9d0d7', shank: '#e9ecef', white: '#fff', warn: '#d9480f'
  };
  const FARBEN = [['ink', 'Schwarz (Kante)'], ['dim', 'Maßlinie'], ['par', 'Adresse (petrol)'], ['cont', 'Kontur (blau)'], ['feed', 'Vorschub (grün)'],
    ['rapid', 'Eilgang (rot)'], ['note', 'Text (grau)'], ['faint', 'Hilfslinie (hellgrau)'], ['edge', 'Werkstückkante'], ['mat', 'Material'], ['tool', 'Werkzeug'],
    ['shank', 'Schaft'], ['white', 'Weiß'], ['warn', 'Orange']];
  const col = v => C[v] || v || 'none';
  const ARTEN = {
    vorschub: { n: 'Vorschub (grün)', c: 'feed', w: 2.6, m: 'g' },
    eilgang: { n: 'Eilgang (rot, gestrichelt)', c: 'rapid', w: 2.6, m: 'r', dash: '7 5' },
    kontur: { n: 'Kontur (blau)', c: 'cont', w: 2.4, m: 'b' },
    kante: { n: 'Kante (schwarz)', c: 'ink', w: 1.5, m: 'k' },
    adresse: { n: 'Adressfarbe', c: 'par', w: 2, m: 't' },
    mass: { n: 'Maßlinie', c: 'dim', w: 1.1, m: 'd' },
    hilfslinie: { n: 'Hilfslinie (gestrichelt)', c: 'faint', w: 1.2, m: 'k', dash: '5 4' },
    mittellinie: { n: 'Mittellinie (Strichpunkt)', c: 'dim', w: 1, m: 'd', dash: '22 4 3 4' }
  };
  const STRICH = { '': 'wie Linienart', voll: 'durchgezogen', gestr: 'gestrichelt', fein: 'fein gestrichelt', punkt: 'gepunktet', strichpunkt: 'Strichpunkt' };
  const DASH = { voll: '', gestr: '7 5', fein: '5 4', punkt: '2 4', strichpunkt: '22 4 3 4' };
  const FUELL = { keine: 'keine', weiss: 'weiß (Aussparung)', material: 'Material (Draufsicht)', schnitt: 'Schnitt (schraffiert)', werkzeug: 'Werkzeug', schaft: 'Schaft' };
  const FILL = { keine: 'none', weiss: '#fff', material: C.mat, schnitt: 'url(#gfh)', werkzeug: C.tool, schaft: C.shank };
  const fillOf = v => FILL[v] || v || 'none';
  const PFEIL = { keine: 'ohne Pfeil', ende: 'Pfeil am Ende', anfang: 'Pfeil am Anfang', beide: 'Pfeil an beiden Enden' };
  const MARK = { d: C.dim, g: C.feed, r: C.rapid, b: C.cont, k: C.ink, t: C.par };
  const DEFS = '<defs>\n<pattern id="gfh" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">\n<rect width="8" height="8" fill="#e4e8ec"/>\n<path d="M0 0V8" stroke="#b3bcc5" stroke-width="1.2"/>\n</pattern>\n'
    + Object.entries(MARK).map(([k, c]) => { const s = { d: 7, g: 9.1, r: 9.1, b: 9.1, k: 8.4, t: 8.4 }[k]; return `<marker id="gf${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="${s}" markerHeight="${s}" orient="auto-start-reverse">\n<path d="M0 1.2L10 5L0 8.8z" fill="${c}"/>\n</marker>\n`; }).join('') + '</defs>';
  const FONT = 'IBM Plex Sans, Segoe UI, sans-serif', MONO = 'IBM Plex Mono, Consolas, monospace';

  const r1 = n => Math.round(n * 10) / 10;
  const rad = a => a * Math.PI / 180;
  const deg = a => a * 180 / Math.PI;
  const P = (x, y) => `${r1(x)} ${r1(y)}`;
  const att = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => ` ${k}="${esc(String(v))}"`).join('');
  const dashOf = (it, a) => (it.strich ? DASH[it.strich] : (a && a.dash) || '');
  const marks = (pfeil, m) => ({ 'marker-start': pfeil === 'anfang' || pfeil === 'beide' ? `url(#gf${m})` : '', 'marker-end': pfeil === 'ende' || pfeil === 'beide' ? `url(#gf${m})` : '' });

  /* ---------- Textbausteine ---------- */
  const txt = (x, y, s, o = {}) => `<text${att({ x: r1(x), y: r1(y), 'font-size': o.size || 13, fill: col(o.c || 'note'), 'text-anchor': o.a || 'start', 'font-weight': o.w && o.w !== 'normal' ? o.w : '', 'font-style': o.i ? 'italic' : '', 'font-family': o.mono ? MONO : '', 'letter-spacing': o.ls || '' })}>${esc(s)}</text>`;
  const par = (x, y, s, o = {}) => `<text${att({ class: 'gp', 'data-p': o.p || s, x: r1(x), y: r1(y), 'font-size': o.size || 15, 'font-weight': 700, fill: col(o.c || 'par'), 'text-anchor': o.a || 'middle', 'font-family': MONO })}>${esc(s)}</text>`;
  const ln = (x1, y1, x2, y2, c, w, extra = {}) => `<path${att({ d: `M${P(x1, y1)}L${P(x2, y2)}`, stroke: col(c), 'stroke-width': w, fill: 'none', ...extra })}/>`;
  const origin = (x, y, r = 7) => `<circle${att({ cx: r1(x), cy: r1(y), r, fill: '#fff', stroke: C.ink, 'stroke-width': 1.4 })}/><path d="M${P(x, y)}V${r1(y - r)}A${r} ${r} 0 0 1 ${P(x + r, y)}z M${P(x, y)}V${r1(y + r)}A${r} ${r} 0 0 1 ${P(x - r, y)}z" fill="${C.ink}"/>`;

  /* ---------- Pfade der einfachen Elemente: lesen, verschieben, schreiben ---------- */
  function parsePath(d) {
    const tok = String(d || '').match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/g) || [];
    const out = []; let i = 0, cmd = 'M', x = 0, y = 0, sx = 0, sy = 0;
    const spiegel = (c, k) => { const l = out[out.length - 1]; return l && l.c === c ? [2 * x - l[k][0], 2 * y - l[k][1]] : [x, y]; };   // für S und T
    const num = () => +tok[i++];
    const flag = () => { const t = tok[i]; if (/^[01]./.test(t)) { tok[i] = t.slice(1); return +t[0]; } return num(); };      // „a5 5 0 0110 10“: Schalter ohne Trennzeichen
    while (i < tok.length) {
      if (/^[a-zA-Z]$/.test(tok[i])) cmd = tok[i++];
      const rel = cmd !== cmd.toUpperCase(), K = cmd.toUpperCase();
      const ax = v => (rel ? v + x : v), ay = v => (rel ? v + y : v);
      if (K === 'Z') { out.push({ c: 'Z' }); x = sx; y = sy; continue; }
      if (i >= tok.length || /^[a-zA-Z]$/.test(tok[i])) break;
      if (K === 'M') { x = ax(num()); y = ay(num()); out.push({ c: 'M', p: [x, y] }); sx = x; sy = y; cmd = rel ? 'l' : 'L'; }
      else if (K === 'T') { const a = spiegel('Q', 'a'); x = ax(num()); y = ay(num()); out.push({ c: 'Q', a, p: [x, y] }); }
      else if (K === 'L') { x = ax(num()); y = ay(num()); out.push({ c: 'L', p: [x, y] }); }
      else if (K === 'H') { x = rel ? x + num() : num(); out.push({ c: 'L', p: [x, y] }); }
      else if (K === 'V') { y = rel ? y + num() : num(); out.push({ c: 'L', p: [x, y] }); }
      else if (K === 'C') { const a = [ax(num()), ay(num())], b = [ax(num()), ay(num())]; x = ax(num()); y = ay(num()); out.push({ c: 'C', a, b, p: [x, y] }); }
      else if (K === 'S') { const a = spiegel('C', 'b'), b = [ax(num()), ay(num())]; x = ax(num()); y = ay(num()); out.push({ c: 'C', a, b, p: [x, y] }); }
      else if (K === 'Q') { const a = [ax(num()), ay(num())]; x = ax(num()); y = ay(num()); out.push({ c: 'Q', a, p: [x, y] }); }
      else if (K === 'A') { const rx = num(), ry = num(), rot = num(), la = flag(), sw = flag(); x = ax(num()); y = ay(num()); out.push({ c: 'A', rx, ry, rot, la, sw, p: [x, y] }); }
      else i++;
    }
    return out;
  }
  const pathStr = cmds => cmds.map(s => s.c === 'Z' ? 'Z' : s.c === 'C' ? `C${P(...s.a)} ${P(...s.b)} ${P(...s.p)}` : s.c === 'Q' ? `Q${P(...s.a)} ${P(...s.p)}` : s.c === 'A' ? `A${r1(s.rx)} ${r1(s.ry)} ${s.rot} ${s.la} ${s.sw} ${P(...s.p)}` : s.c + P(...s.p)).join('');
  const mapPath = (d, f, sx = 1, sy = 1) => pathStr(parsePath(d).map(s => { for (const k of ['a', 'b', 'p']) if (s[k]) s[k] = f(...s[k]); if (s.c === 'A') { s.rx *= sx; s.ry *= sy; } return s; }));
  /* Transformation eines SVG-Elements als Matrix [a b c d e f] */
  function matrixOf(t) {
    const g = document.createElementNS(NS, 'g'); g.setAttribute('transform', t || '');
    const c = g.transform.baseVal.consolidate(), m = c ? c.matrix : { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    return [m.a, m.b, m.c, m.d, m.e, m.f];
  }

  /* ---------- Bausteine ---------- */
  const F = (k, n, kind, o = {}) => ({ k, n, kind, ...o });   // Feld der Eigenschaften
  const NUM = (k, n, o) => F(k, n, 'num', o);
  const MIN = { w: 1, h: 1, r: 1, d: 2, tiefe: 2, len: 14, size: 1, sw: 0, rx: 0, b: 1, sl: 1, sh: 0, senkung: 0, gt: 0 };   // kleinste erlaubte Werte
  const XY = [NUM('x', 'X'), NUM('y', 'Y')];
  const SEL = (k, n, opts) => F(k, n, 'sel', { opts });
  const shift = keys => (it, dx, dy) => { for (const [a, b] of keys) { it[a] = r1(it[a] + dx); it[b] = r1(it[b] + dy); } };
  const pt = (x, y, set) => ({ x, y, set });
  const polar = (it, w, r = it.r) => [it.cx + r * Math.cos(rad(w)), it.cy - r * Math.sin(rad(w))];
  const winkelZu = (o, x, y) => (deg(Math.atan2(o.cy - y, x - o.cx)) + 360) % 360;
  const abstand = (o, x, y) => r1(Math.max(2, Math.hypot(x - o.cx, y - o.cy)));
  const lab = it => it.text || (it.p === '-' ? '' : it.p) || '';      // Beschriftung: leer = wie Adresse
  const bounds = pts => { const X = pts.map(p => p[0]), Y = pts.map(p => p[1]), x = Math.min(...X), y = Math.min(...Y); return { x, y, width: Math.max(...X) - x, height: Math.max(...Y) - y }; };
  const ecken = b => [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]];

  /* Radius eines Symbols ändern; der Name daneben rückt um dasselbe Stück mit */
  function radius(it, std, u, name) {
    const alt = it.r || std; it.r = r1(Math.max(1, alt * u));
    if (name) { const [kx, ky, dx, dy] = name, f = v => r1(v + Math.sign(v) * (it.r - alt)); it[kx] = f(it[kx] ?? dx); it[ky] = f(it[ky] ?? dy); }
  }

  /* Jeder Baustein: render(it), handles(it) = runde Griffe für einzelne Punkte und Maße, move, fields und fürs Ändern der Größe
     groesse(it): 'frei' (Breite und Höhe einzeln), 'prop' (nur gleichmäßig) oder null (die runden Griffe genügen),
     fest(it): 'xy' = Mitte bleibt beim Ziehen stehen (Kreise, Punkte), 'x' = nur die Achse (Fräser, Bohrung),
     scale(it, k): k = { x(v), y(v) Lage umrechnen, sx, sy Faktoren in X und Y, u Faktor für Radien und Schrift },
     box(it): Umriss ohne Beschriftung (fehlt er, zählt die gezeichnete Fläche), fang(it): Fangpunkte, der erste ist der Bezugspunkt */

  const T = {
    linie: {
      n: 'Linie / Bahn',
      render(it) {
        const a = ARTEN[it.art] || ARTEN.kante, pts = it.pts || [];
        if (pts.length < 2) return '';
        const d = pts.map((p, i) => (i ? 'L' : 'M') + P(p[0], p[1])).join('') + (it.zu ? 'Z' : '');
        return `<path${att({ d, fill: it.zu ? fillOf(it.fuell) : 'none', stroke: it.ohneRand ? 'none' : col(it.farbe || a.c), 'stroke-width': it.w || a.w, 'stroke-dasharray': dashOf(it, a), 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...(it.zu ? {} : marks(it.pfeil, a.m)) })}/>`;
      },
      handles: it => it.pts.map((p, i) => pt(p[0], p[1], (o, x, y) => { o.pts[i] = [x, y]; })),
      move: (it, dx, dy) => { it.pts = it.pts.map(p => [r1(p[0] + dx), r1(p[1] + dy)]); },
      groesse: it => (it.pts.length > 2 ? 'frei' : null), box: it => bounds(it.pts), fang: it => it.pts,
      scale: (it, k) => { it.pts = it.pts.map(p => [k.x(p[0]), k.y(p[1])]); },
      fields: [SEL('art', 'Linienart', Object.fromEntries(Object.entries(ARTEN).map(([k, v]) => [k, v.n]))), SEL('pfeil', 'Pfeil', PFEIL), SEL('strich', 'Strich', STRICH),
        NUM('w', 'Linienstärke', { ph: 'Standard' }), F('farbe', 'Farbe', 'farbe', { leer: 'wie Linienart' }), F('zu', 'Geschlossen (Fläche)', 'bool'), SEL('fuell', 'Füllung', FUELL), F('ohneRand', 'Ohne Rand', 'bool'), F('pts', 'Punkte', 'pts')]
    },
    bogen: {
      n: 'Kreisbogen',
      sweep: it => ((it.cw ? it.a1 - it.a2 : it.a2 - it.a1) % 360 + 360) % 360 || 360,      // gleicher Start- und Endwinkel = Vollkreis
      mitteW: it => it.a1 + (it.cw ? -1 : 1) * T.bogen.sweep(it) / 2,
      render(it) {
        const a = ARTEN[it.art] || ARTEN.vorschub, sweep = T.bogen.sweep(it), arc = (gross, w) => `A${r1(it.r)} ${r1(it.r)} 0 ${gross} ${it.cw ? 1 : 0} ${P(...polar(it, w))}`;
        const d = `M${P(...polar(it, it.a1))}` + (sweep > 359.9 ? arc(0, it.a1 + 180) + arc(0, it.a1) : arc(sweep > 180 ? 1 : 0, it.a2));   // Vollkreis aus zwei Hälften
        return `<path${att({ d, fill: 'none', stroke: col(it.farbe || a.c), 'stroke-width': it.w || a.w, 'stroke-dasharray': dashOf(it, a), 'stroke-linecap': 'round', ...marks(it.pfeil, a.m) })}/>`
          + (it.mitte ? ln(it.cx - 6, it.cy, it.cx + 6, it.cy, 'ink', 1.2) + ln(it.cx, it.cy - 6, it.cx, it.cy + 6, 'ink', 1.2) : '');
      },
      handles: it => {
        const ende = k => pt(...polar(it, it[k]), (o, x, y) => { o[k] = r1(winkelZu(o, x, y)); o.r = abstand(o, x, y); });
        return [pt(it.cx, it.cy, (o, x, y) => { o.cx = x; o.cy = y; }), ende('a1'), ende('a2'), pt(...polar(it, T.bogen.mitteW(it)), (o, x, y) => { o.r = abstand(o, x, y); })];
      },
      groesse: () => null, scale: (it, k) => { it.cx = k.x(it.cx); it.cy = k.y(it.cy); it.r = r1(it.r * k.u); },
      fang: it => [[it.cx, it.cy], polar(it, it.a1), polar(it, it.a2)],
      move: shift([['cx', 'cy']]),
      fields: [SEL('art', 'Linienart', Object.fromEntries(Object.entries(ARTEN).map(([k, v]) => [k, v.n]))), SEL('pfeil', 'Pfeil', PFEIL), F('cw', 'Im Uhrzeigersinn (G2)', 'bool'),
        NUM('cx', 'Mittelpunkt X'), NUM('cy', 'Mittelpunkt Y'), NUM('r', 'Radius'), NUM('a1', 'Startwinkel °'), NUM('a2', 'Endwinkel °'), F('mitte', 'Mittelpunkt zeigen', 'bool'),
        SEL('strich', 'Strich', STRICH), NUM('w', 'Linienstärke', { ph: 'Standard' }), F('farbe', 'Farbe', 'farbe', { leer: 'wie Linienart' })]
    },
    mass: {
      n: 'Maß',
      geo(it) {
        const A = [it.x1, it.y1], B = [it.x2, it.y2];
        let a, b;
        if (it.richtung === 'v') { const xl = it.x1 + it.off; a = [xl, it.y1]; b = [xl, it.y2]; }
        else if (it.richtung === 'p') {
          const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, n = [-(B[1] - A[1]) / L, (B[0] - A[0]) / L];
          a = [A[0] + n[0] * it.off, A[1] + n[1] * it.off]; b = [B[0] + n[0] * it.off, B[1] + n[1] * it.off];
        } else { const yl = it.y1 + it.off; a = [it.x1, yl]; b = [it.x2, yl]; }
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        return { A, B, a, b, m, l: [m[0] + (it.lx || 0), m[1] + (it.ly || 0)] };
      },
      render(it) {
        const g = T.mass.geo(it); let s = '';
        if (it.hilfs !== false) for (const [Q, q] of [[g.A, g.a], [g.B, g.b]]) {
          const L = Math.hypot(q[0] - Q[0], q[1] - Q[1]); if (L < 4) continue;
          const u = [(q[0] - Q[0]) / L, (q[1] - Q[1]) / L];
          s += ln(Q[0] + u[0] * 3, Q[1] + u[1] * 3, q[0] + u[0] * 5, q[1] + u[1] * 5, 'faint', 1);
        }
        s += `<path${att({ d: `M${P(...g.a)}L${P(...g.b)}`, stroke: C.dim, 'stroke-width': 1.1, fill: 'none', 'marker-start': it.pfeile === 'innen' ? '' : 'url(#gfd)', 'marker-end': it.pfeile === 'innen' ? '' : 'url(#gfd)' })}/>`;
        return s + (lab(it) ? par(g.l[0], g.l[1], lab(it), { p: it.p || it.text, a: it.a || 'middle', size: it.size }) : '');
      },
      handles(it) {
        const g = T.mass.geo(it);
        return [pt(it.x1, it.y1, (o, x, y) => { o.x1 = x; o.y1 = y; }), pt(it.x2, it.y2, (o, x, y) => { o.x2 = x; o.y2 = y; }),
          pt(g.m[0], g.m[1], (o, x, y) => {
            if (o.richtung === 'v') o.off = r1(x - o.x1); else if (o.richtung === 'p') { const L = Math.hypot(o.x2 - o.x1, o.y2 - o.y1) || 1; o.off = r1((x - o.x1) * -(o.y2 - o.y1) / L + (y - o.y1) * (o.x2 - o.x1) / L); } else o.off = r1(y - o.y1);
          }),
          pt(g.l[0], g.l[1] - 5, (o, x, y) => { const h = T.mass.geo({ ...o, lx: 0, ly: 0 }); o.lx = r1(x - h.m[0]); o.ly = r1(y + 5 - h.m[1]); })];
      },
      move: shift([['x1', 'y1'], ['x2', 'y2']]),
      groesse: () => null, box: it => { const g = T.mass.geo(it); return bounds([g.A, g.B, g.a, g.b]); }, fang: it => { const g = T.mass.geo(it); return [g.A, g.B, g.a, g.b]; },
      scale(it, k) {
        it.x1 = k.x(it.x1); it.x2 = k.x(it.x2); it.y1 = k.y(it.y1); it.y2 = k.y(it.y2);
        it.off = r1(it.off * (it.richtung === 'v' ? k.sx : it.richtung === 'p' ? k.u : k.sy)); it.lx = r1((it.lx || 0) * k.u); it.ly = r1((it.ly || 0) * k.u); if (k.u !== 1) it.size = r1((it.size || 15) * k.u);
      },
      fields: [F('p', 'Adresse', 'p'), F('text', 'Beschriftung', 'text', { hint: 'leer = wie Adresse' }), SEL('richtung', 'Richtung', { h: 'waagerecht', v: 'senkrecht', p: 'parallel zur Strecke' }),
        NUM('off', 'Abstand der Maßlinie'), F('hilfs', 'Maßhilfslinien', 'bool', { def: true }), SEL('pfeile', 'Pfeile', { '': 'außen an der Maßlinie', innen: 'ohne Pfeile' }),
        SEL('a', 'Textausrichtung', { middle: 'mittig', start: 'links bündig', end: 'rechts bündig' }), NUM('lx', 'Text verschieben X'), NUM('ly', 'Text verschieben Y'), NUM('size', 'Schriftgröße', { ph: '15' }),
        NUM('x1', 'Punkt 1 X'), NUM('y1', 'Punkt 1 Y'), NUM('x2', 'Punkt 2 X'), NUM('y2', 'Punkt 2 Y')]
    },
    winkel: {
      n: 'Winkelmaß',
      render(it) {
        const [x1, y1] = polar(it, it.a1), [x2, y2] = polar(it, it.a2), big = Math.abs(it.a2 - it.a1) > 180 ? 1 : 0, sw = it.a2 > it.a1 ? 0 : 1;
        const mid = (it.a1 + it.a2) / 2, lr = it.r + (it.lr || 16);
        let s = '';
        const leg = w => ln(it.cx, it.cy, it.cx + (it.r + 8) * Math.cos(rad(w)), it.cy - (it.r + 8) * Math.sin(rad(w)), 'faint', 1);
        if (it.schenkel !== false) s += leg(it.a1) + leg(it.a2);
        s += `<path${att({ d: `M${P(x1, y1)}A${r1(it.r)} ${r1(it.r)} 0 ${big} ${sw} ${P(x2, y2)}`, stroke: C.dim, 'stroke-width': 1.1, fill: 'none', 'marker-end': 'url(#gfd)', 'marker-start': it.beide ? 'url(#gfd)' : '' })}/>`;
        const [lx, ly] = polar(it, mid, lr);
        return s + (lab(it) ? par(lx, ly + 5, lab(it), { p: it.p || it.text }) : '');
      },
      handles(it) {
        // Winkel stetig weiterzählen, damit der Bogen über 0° hinweg nicht auf die andere Seite springt
        const ende = k => pt(...polar(it, it[k]), (o, x, y) => { const w = winkelZu(o, x, y); o[k] = r1(w + 360 * Math.round((o[k] - w) / 360)); o.r = abstand(o, x, y); });
        const mid = (it.a1 + it.a2) / 2, hs = [pt(it.cx, it.cy, (o, x, y) => { o.cx = x; o.cy = y; }), ende('a1'), ende('a2'), pt(...polar(it, mid), (o, x, y) => { o.r = abstand(o, x, y); })];
        if (lab(it)) hs.push(pt(...polar(it, mid, it.r + (it.lr || 16)), (o, x, y) => { o.lr = r1(Math.hypot(x - o.cx, y - o.cy) - o.r) || 1; }));
        return hs;
      },
      groesse: () => null, scale: (it, k) => { it.cx = k.x(it.cx); it.cy = k.y(it.cy); it.r = r1(it.r * k.u); if (it.lr) it.lr = r1(it.lr * k.u); },
      box: it => bounds([[it.cx, it.cy], polar(it, it.a1), polar(it, it.a2), polar(it, (it.a1 + it.a2) / 2)]), fang: it => [[it.cx, it.cy], polar(it, it.a1), polar(it, it.a2)],
      move: shift([['cx', 'cy']]),
      fields: [F('p', 'Adresse', 'p'), F('text', 'Beschriftung', 'text', { hint: 'leer = wie Adresse' }), NUM('cx', 'Scheitel X'), NUM('cy', 'Scheitel Y'), NUM('r', 'Radius'), NUM('a1', 'Startwinkel °'), NUM('a2', 'Endwinkel °'),
        NUM('lr', 'Textabstand', { ph: '16' }), F('beide', 'Pfeile an beiden Enden', 'bool'), F('schenkel', 'Schenkel zeigen', 'bool', { def: true })]
    },
    hinweis: {
      n: 'Hinweislinie',
      render(it) {
        const a = it.x2 < it.x1 ? 'end' : 'start';
        return ln(it.x1, it.y1, it.x2, it.y2, 'dim', 1) + `<circle${att({ cx: r1(it.x1), cy: r1(it.y1), r: 2, fill: C.dim })}/>`
          + (lab(it) ? (it.p !== '-' ? par(it.x2 + (a === 'end' ? -4 : 4), it.y2 + 5, lab(it), { p: it.p || it.text, a }) : txt(it.x2 + (a === 'end' ? -4 : 4), it.y2 + 5, it.text, { a, c: 'ink' })) : '');
      },
      handles: it => [pt(it.x1, it.y1, (o, x, y) => { o.x1 = x; o.y1 = y; }), pt(it.x2, it.y2, (o, x, y) => { o.x2 = x; o.y2 = y; })],
      move: shift([['x1', 'y1'], ['x2', 'y2']]),
      groesse: () => null, scale: (it, k) => { it.x1 = k.x(it.x1); it.x2 = k.x(it.x2); it.y1 = k.y(it.y1); it.y2 = k.y(it.y2); },
      box: it => bounds([[it.x1, it.y1], [it.x2, it.y2]]), fang: it => [[it.x1, it.y1], [it.x2, it.y2]],
      fields: [F('p', 'Adresse', 'p', { hint: '„-“ = normaler Text statt Adresse' }), F('text', 'Beschriftung', 'text'), NUM('x1', 'Spitze X'), NUM('y1', 'Spitze Y'), NUM('x2', 'Text X'), NUM('y2', 'Text Y')]
    },
    adresse: {
      n: 'Adresse',
      render: it => par(it.x, it.y, it.text || it.p || '?', { p: it.p || it.text, a: it.a, size: it.size, c: it.farbe }),
      handles: () => [], move: shift([['x', 'y']]),
      groesse: () => 'prop', scale: (it, k) => { it.x = k.x(it.x); it.y = k.y(it.y); it.size = r1((it.size || 15) * k.u); }, fang: () => [],
      fields: [F('p', 'Adresse', 'p'), F('text', 'Beschriftung', 'text', { hint: 'leer = wie Adresse' }), ...XY, SEL('a', 'Ausrichtung', { middle: 'mittig', start: 'links bündig', end: 'rechts bündig' }), NUM('size', 'Schriftgröße', { ph: '15' }), F('farbe', 'Farbe', 'farbe', { leer: 'Adressfarbe' })]
    },
    text: {
      n: 'Text',
      render: it => it.titel ? txt(it.x, it.y, String(it.text || '').toUpperCase(), { c: it.farbe || 'note', size: it.size || 11.5, w: '600', ls: 1.2, a: it.a })
        : txt(it.x, it.y, it.text || '', { c: it.farbe, size: it.size, w: it.gewicht, a: it.a, mono: it.mono, i: it.kursiv }),
      handles: () => [], move: shift([['x', 'y']]),
      groesse: () => 'prop', scale: (it, k) => { it.x = k.x(it.x); it.y = k.y(it.y); it.size = r1((it.size || (it.titel ? 11.5 : 13)) * k.u); }, fang: () => [],
      fields: [F('text', 'Text', 'text'), ...XY, NUM('size', 'Schriftgröße', { ph: '13' }), F('farbe', 'Farbe', 'farbe', { leer: 'Text (grau)' }), F('gewicht', 'Schriftstärke', 'sel', { opts: { normal: 'normal', 600: 'halbfett', 700: 'fett' }, def: 'normal' }),
        SEL('a', 'Ausrichtung', { start: 'links bündig', middle: 'mittig', end: 'rechts bündig' }), F('mono', 'Programmschrift (Code)', 'bool'), F('kursiv', 'Kursiv', 'bool'), F('titel', 'Als Abschnittstitel (GROSS, gesperrt)', 'bool')]
    },
    punkt: {
      n: 'Punkt',
      render(it) {
        const c = col(it.farbe || 'point'), r = it.r || 4;
        let s = it.stil === 'ring' ? `<circle${att({ cx: r1(it.x), cy: r1(it.y), r, fill: '#fff', stroke: c, 'stroke-width': 1.6 })}/>`
          : it.stil === 'kreuz' ? ln(it.x - r - 3, it.y, it.x + r + 3, it.y, it.farbe || 'ink', 1.3) + ln(it.x, it.y - r - 3, it.x, it.y + r + 3, it.farbe || 'ink', 1.3)
            : `<circle${att({ cx: r1(it.x), cy: r1(it.y), r, fill: c })}/>`;
        if (it.text) s += txt(it.x + (it.tx ?? 8), it.y + (it.ty ?? -8), it.text, { c: 'ink', w: '700', a: (it.tx ?? 8) < 0 ? 'end' : 'start' });
        return s;
      },
      handles: it => (it.text ? [pt(it.x + (it.tx ?? 8), it.y + (it.ty ?? -8) - 4, (o, x, y) => { o.tx = r1(x - o.x); o.ty = r1(y + 4 - o.y); })] : []),
      move: shift([['x', 'y']]),
      fest: () => 'xy', groesse: () => 'prop', scale: (it, k) => { it.x = k.x(it.x); it.y = k.y(it.y); radius(it, 4, k.u, it.text && ['tx', 'ty', 8, -8]); },
      box: it => { const r = (it.r || 4) + (it.stil === 'kreuz' ? 3 : 0); return { x: it.x - r, y: it.y - r, width: 2 * r, height: 2 * r }; }, fang: it => [[it.x, it.y]],
      fields: [SEL('stil', 'Darstellung', { voll: 'Punkt', ring: 'Ring', kreuz: 'Mittelpunkt (Kreuz)' }), ...XY, NUM('r', 'Größe', { ph: '4' }), F('farbe', 'Farbe', 'farbe', { leer: 'Schwarz' }),
        F('text', 'Name (z. B. P1)', 'text'), NUM('tx', 'Name verschieben X', { ph: '8' }), NUM('ty', 'Name verschieben Y', { ph: '-8' })]
    },
    nullpunkt: {
      n: 'Nullpunkt',
      render: it => origin(it.x, it.y, it.r || 7) + (it.name ? txt(it.x + (it.nx ?? 10), it.y + (it.ny ?? 19), it.name, { c: 'ink', w: '700', a: (it.nx ?? 10) < 0 ? 'end' : 'start' }) : ''),
      handles: it => (it.name ? [pt(it.x + (it.nx ?? 10), it.y + (it.ny ?? 19) - 4, (o, x, y) => { o.nx = r1(x - o.x); o.ny = r1(y + 4 - o.y); })] : []),
      move: shift([['x', 'y']]),
      fest: () => 'xy', groesse: () => 'prop', scale: (it, k) => { it.x = k.x(it.x); it.y = k.y(it.y); radius(it, 7, k.u, it.name && ['nx', 'ny', 10, 19]); },
      box: it => { const r = it.r || 7; return { x: it.x - r, y: it.y - r, width: 2 * r, height: 2 * r }; }, fang: it => [[it.x, it.y]],
      fields: [F('name', 'Name (W, M, R …)', 'text'), ...XY, NUM('r', 'Größe', { ph: '7' }), NUM('nx', 'Name verschieben X', { ph: '10' }), NUM('ny', 'Name verschieben Y', { ph: '19' })]
    },
    achsen: {
      n: 'Achsenkreuz',
      render(it) {
        const L = it.len || 34, hx = it.hr === -1 ? -1 : 1, vy = it.vr === -1 ? 1 : -1;
        let s = '';
        if (it.h) s += `<path${att({ d: `M${P(it.x + 8 * hx, it.y)}H${r1(it.x + L * hx)}`, stroke: C.edge, 'stroke-width': 1.6, 'marker-end': 'url(#gfk)' })}/>` + txt(it.x + (L + 4) * hx, it.y + 5, it.h, { c: 'edge', w: '700', a: hx < 0 ? 'end' : 'start' });
        if (it.v) s += `<path${att({ d: `M${P(it.x, it.y + 8 * vy)}V${r1(it.y + L * vy)}`, stroke: C.edge, 'stroke-width': 1.6, 'marker-end': 'url(#gfk)' })}/>` + txt(it.x - 6, it.y + (L + 4) * vy + (vy > 0 ? 12 : 0), it.v, { c: 'edge', w: '700', a: 'end' });
        return s + (it.null !== false ? origin(it.x, it.y) : '') + (it.name ? txt(it.x - 10, it.y + 20, it.name, { c: 'ink', w: '700', a: 'end' }) : '');
      },
      // Griffe an den Pfeilspitzen ändern die Länge
      handles: it => {
        const L = it.len || 34, hx = it.hr === -1 ? -1 : 1, vy = it.vr === -1 ? 1 : -1, hs = [];
        if (it.h) hs.push(pt(it.x + L * hx, it.y, (o, x) => { o.len = r1(Math.max(14, (x - o.x) * hx)); }));
        if (it.v) hs.push(pt(it.x, it.y + L * vy, (o, x, y) => { o.len = r1(Math.max(14, (y - o.y) * vy)); }));
        return hs;
      },
      move: shift([['x', 'y']]),
      groesse: () => null, scale: (it, k) => { it.x = k.x(it.x); it.y = k.y(it.y); it.len = r1(Math.max(14, (it.len || 34) * k.u)); }, fang: it => [[it.x, it.y]],
      fields: [F('h', 'Waagerechte Achse', 'text', { hint: 'z. B. +X oder +Z, leer = keine' }), SEL('hr', 'Richtung waagerecht', { 1: 'nach rechts', '-1': 'nach links' }), F('v', 'Senkrechte Achse', 'text', { hint: 'z. B. +Y, +Z oder +X' }),
        SEL('vr', 'Richtung senkrecht', { 1: 'nach oben', '-1': 'nach unten' }), ...XY, NUM('len', 'Länge', { ph: '34' }), F('null', 'Nullpunktsymbol', 'bool', { def: true }), F('name', 'Name unten links', 'text')]
    },
    rechteck: {
      n: 'Rechteck',
      render: it => `<rect${att({ x: r1(Math.min(it.x, it.x + it.w)), y: r1(Math.min(it.y, it.y + it.h)), width: r1(Math.abs(it.w)), height: r1(Math.abs(it.h)), rx: it.rx || '', fill: fillOf(it.fuell), stroke: it.rand === 'keine' ? 'none' : col(it.rand || 'edge'), 'stroke-width': it.sw || 1.4, 'stroke-dasharray': it.strich ? DASH[it.strich] : '' })}/>`,
      handles: () => [],
      groesse: () => 'frei', box: it => bounds([[it.x, it.y], [it.x + it.w, it.y + it.h]]), fang: it => ecken(T.rechteck.box(it)),
      scale: (it, k) => { const b = T.rechteck.box(it), x = k.x(b.x), y = k.y(b.y); it.w = r1(k.x(b.x + b.width) - x); it.h = r1(k.y(b.y + b.height) - y); it.x = x; it.y = y; },
      move: shift([['x', 'y']]),
      fields: [SEL('fuell', 'Füllung', FUELL), F('rand', 'Rand', 'farbe', { leer: 'Werkstückkante', keine: true }), NUM('sw', 'Randstärke', { ph: '1.4' }), SEL('strich', 'Strich', STRICH), ...XY, NUM('w', 'Breite'), NUM('h', 'Höhe'), NUM('rx', 'Eckenradius')]
    },
    kreis: {
      n: 'Kreis',
      render: it => `<circle${att({ cx: r1(it.cx), cy: r1(it.cy), r: r1(Math.abs(it.r)), fill: fillOf(it.fuell), stroke: it.rand === 'keine' ? 'none' : col(it.rand || 'edge'), 'stroke-width': it.sw || 1.4, 'stroke-dasharray': it.strich ? DASH[it.strich] : '' })}/>`
        + (it.mitte ? ln(it.cx - it.r - 6, it.cy, it.cx + it.r + 6, it.cy, 'dim', 1, { 'stroke-dasharray': '12 3 2 3' }) + ln(it.cx, it.cy - it.r - 6, it.cx, it.cy + it.r + 6, 'dim', 1, { 'stroke-dasharray': '12 3 2 3' }) : ''),
      handles: () => [],
      fest: () => 'xy', groesse: () => 'prop', scale: (it, k) => { it.cx = k.x(it.cx); it.cy = k.y(it.cy); it.r = r1(Math.max(1, Math.abs(it.r) * k.u)); },
      box: it => ({ x: it.cx - it.r, y: it.cy - it.r, width: 2 * it.r, height: 2 * it.r }), fang: it => [[it.cx, it.cy], [it.cx + it.r, it.cy], [it.cx - it.r, it.cy], [it.cx, it.cy + it.r], [it.cx, it.cy - it.r]],
      move: shift([['cx', 'cy']]),
      fields: [SEL('fuell', 'Füllung', FUELL), F('rand', 'Rand', 'farbe', { leer: 'Werkstückkante', keine: true }), NUM('sw', 'Randstärke', { ph: '1.4' }), SEL('strich', 'Strich', STRICH), NUM('cx', 'Mitte X'), NUM('cy', 'Mitte Y'), NUM('r', 'Radius'), F('mitte', 'Mittellinien', 'bool')]
    },
    fraeser: {
      n: 'Werkzeug (Seitenansicht)',
      masse(it) { const d = Math.max(4, it.d); return { d, fl: it.sl || Math.max(36, d * 2.2), sh: it.sh ?? 46 }; },     // Durchmesser, Schneiden- und Schaftlänge
      render(it) {
        const { d, fl, sh } = T.fraeser.masse(it), x = it.x, yt = it.y, hw = d / 2, sw = Math.min(hw, Math.max(hw * 0.78, 5)), top = yt - fl;
        let s = '';
        const body = dd => `<path${att({ d: dd, fill: C.tool, stroke: C.edge, 'stroke-width': 1.2 })}/>`;
        if (it.art === 'bohrer' || it.art === 'zentrier') {
          const tip = hw * (it.art === 'zentrier' ? 1 : 0.6);
          s += body(`M${P(x - hw, top)}V${r1(yt - tip)}L${P(x, yt)}L${P(x + hw, yt - tip)}V${r1(top)}z`);
          if (it.art === 'bohrer') for (let k = 0; k < 4; k++) s += ln(x - hw, top + 6 + k * (fl - tip) / 4, x + hw, top + 6 + k * (fl - tip) / 4 + hw * 0.7, 'edge', 1);
        } else if (it.art === 'gewinde') {
          s += body(`M${P(x - hw, top)}V${r1(yt - 4)}L${P(x - hw + 4, yt)}H${r1(x + hw - 4)}L${P(x + hw, yt - 4)}V${r1(top)}z`);
          for (let k = 4; k < fl - 4; k += 5) s += ln(x - hw, yt - k, x + hw, yt - k - 3, 'edge', 0.9);
        } else if (it.art === 'radius') {
          s += body(`M${P(x - hw, top)}V${r1(yt - hw)}A${r1(hw)} ${r1(hw)} 0 0 0 ${P(x + hw, yt - hw)}V${r1(top)}z`);
          for (let k = 0; k < 3; k++) s += `<path${att({ d: `M${P(x - hw, top + 4 + k * (fl - hw) / 3)}Q${P(x, top + 10 + k * (fl - hw) / 3)} ${P(x + hw, top + 4 + k * (fl - hw) / 3 + (fl - hw) / 4)}`, stroke: C.edge, 'stroke-width': 1, fill: 'none' })}/>`;
        } else if (it.art === 'senker') {
          s += body(`M${P(x - hw, top)}V${r1(yt - hw)}L${P(x, yt)}L${P(x + hw, yt - hw)}V${r1(top)}z`);
        } else {
          s += body(`M${P(x - hw, top)}V${r1(yt)}H${r1(x + hw)}V${r1(top)}z`);
          for (let k = 0; k < 3; k++) s += `<path${att({ d: `M${P(x - hw, top + 4 + k * fl / 3)}Q${P(x, top + 4 + k * fl / 3 + 6)} ${P(x + hw, top + 4 + k * fl / 3 + fl / 4)}`, stroke: C.edge, 'stroke-width': 1, fill: 'none' })}/>`;
        }
        if (sh > 0) s += `<rect${att({ x: r1(x - sw), y: r1(top - sh), width: r1(2 * sw), height: r1(sh), rx: 2, fill: C.shank, stroke: C.edge, 'stroke-width': 1.2 })}/>`;
        if (it.mitte) s += ln(x, top - sh - 8, x, yt + 10, 'dim', 1, { 'stroke-dasharray': '12 3 2 3' });
        if (it.punkt) s += `<circle${att({ cx: r1(x), cy: r1(yt), r: 3.2, fill: C.rapid })}/>`;
        return s;
      },
      handles: it => [pt(it.x, it.y - T.fraeser.masse(it).fl, (o, x, y) => { o.sl = r1(Math.max(8, o.y - y)); })],      // Übergang Schneide – Schaft
      fest: () => 'x', groesse: () => 'frei', box: it => { const { d, fl, sh } = T.fraeser.masse(it); return { x: it.x - d / 2, y: it.y - fl - sh, width: d, height: fl + sh }; },
      scale: (it, k) => { const { d, fl, sh } = T.fraeser.masse(it); it.x = k.x(it.x); it.y = k.y(it.y); it.d = r1(Math.max(4, d * k.sx)); it.sl = r1(Math.max(8, fl * k.sy)); it.sh = r1(sh * k.sy); },
      fang: it => { const h = Math.max(4, it.d) / 2; return [[it.x, it.y], [it.x - h, it.y], [it.x + h, it.y]]; },
      move: shift([['x', 'y']]),
      fields: [SEL('art', 'Werkzeug', { schaft: 'Schaftfräser', radius: 'Radiusfräser', bohrer: 'Spiralbohrer', zentrier: 'Zentrierbohrer', senker: 'Kegelsenker', gewinde: 'Gewindebohrer' }),
        F('x', 'Spitze X', 'num'), F('y', 'Spitze Y', 'num'), NUM('d', 'Durchmesser'), NUM('sl', 'Schneidenlänge', { ph: 'automatisch' }), NUM('sh', 'Schaftlänge', { ph: '46' }), F('mitte', 'Mittellinie', 'bool'), F('punkt', 'Werkzeugspitze markieren', 'bool')]
    },
    fraeserOben: {
      n: 'Werkzeug (Draufsicht)',
      render: it => `<circle${att({ cx: r1(it.cx), cy: r1(it.cy), r: r1(it.r), fill: C.shank, stroke: C.edge, 'stroke-width': 1.4 })}/><circle${att({ cx: r1(it.cx), cy: r1(it.cy), r: r1(Math.max(2, it.r * 0.3)), fill: 'none', stroke: C.edge, 'stroke-width': 1.2 })}/>`
        + (it.dreh ? `<path${att({ d: `M${P(it.cx + it.r * 0.7 * Math.cos(rad(200)), it.cy - it.r * 0.7 * Math.sin(rad(200)))}A${r1(it.r * 0.7)} ${r1(it.r * 0.7)} 0 0 ${it.dreh === 'cw' ? 1 : 0} ${P(it.cx + it.r * 0.7 * Math.cos(rad(it.dreh === 'cw' ? 70 : 330)), it.cy - it.r * 0.7 * Math.sin(rad(it.dreh === 'cw' ? 70 : 330)))}`, stroke: C.ink, 'stroke-width': 1.2, fill: 'none', 'marker-end': 'url(#gfk)' })}/>` : ''),
      handles: () => [],
      fest: () => 'xy', groesse: () => 'prop', scale: (it, k) => { it.cx = k.x(it.cx); it.cy = k.y(it.cy); it.r = r1(Math.max(1, Math.abs(it.r) * k.u)); },
      box: it => ({ x: it.cx - it.r, y: it.cy - it.r, width: 2 * it.r, height: 2 * it.r }), fang: it => [[it.cx, it.cy], [it.cx + it.r, it.cy], [it.cx - it.r, it.cy], [it.cx, it.cy + it.r], [it.cx, it.cy - it.r]],
      move: shift([['cx', 'cy']]),
      fields: [NUM('cx', 'Mitte X'), NUM('cy', 'Mitte Y'), NUM('r', 'Radius'), SEL('dreh', 'Drehrichtung', { '': 'ohne', cw: 'im Uhrzeigersinn (M3)', ccw: 'gegen den Uhrzeigersinn (M4)' })]
    },
    bohrung: {
      n: 'Bohrung (Schnitt)',
      gew: it => ({ g: it.d / 2 * 1.18, tl: it.gt || it.tiefe * 0.8 }),
      render(it) {
        const hw = it.d / 2, x = it.x, y = it.y, t = it.tiefe, tip = it.spitze === false ? 0 : hw * 0.6;
        let s = `<path${att({ d: `M${P(x - hw, y)}V${r1(y + t - tip)}${tip ? `L${P(x, y + t)}L${P(x + hw, y + t - tip)}` : `H${r1(x + hw)}`}V${r1(y)}`, fill: '#fff', stroke: col(it.farbe || 'cont'), 'stroke-width': 2.2, 'stroke-linejoin': 'round' })}/>`;
        if (it.gewinde) { const { g, tl } = T.bohrung.gew(it); s += ln(x - g, y, x - g, y + tl, it.farbe || 'cont', 1) + ln(x + g, y, x + g, y + tl, it.farbe || 'cont', 1); }
        if (it.senkung) s = `<path${att({ d: `M${P(x - hw - it.senkung, y)}L${P(x - hw, y + it.senkung)}H${r1(x + hw)}L${P(x + hw + it.senkung, y)}Z`, fill: '#fff', stroke: col(it.farbe || 'cont'), 'stroke-width': 2.2, 'stroke-linejoin': 'round' })}/>` + s;
        if (it.mitte !== false) s += ln(x, y - 14, x, y + t + 12, 'dim', 1, { 'stroke-dasharray': '12 3 2 3' });
        return s;
      },
      handles(it) {
        const hs = [], { g, tl } = T.bohrung.gew(it);
        if (it.gewinde) hs.push(pt(it.x + g, it.y + tl, (o, x, y) => { o.gt = r1(Math.max(2, Math.min(o.tiefe, y - o.y))); }));
        if (it.senkung) hs.push(pt(it.x + it.d / 2 + it.senkung, it.y, (o, x) => { o.senkung = r1(Math.max(1, x - o.x - o.d / 2)); }));
        return hs;
      },
      fest: () => 'x', groesse: () => 'frei', box: it => ({ x: it.x - it.d / 2, y: it.y, width: it.d, height: it.tiefe }), fang: it => [[it.x, it.y], [it.x - it.d / 2, it.y], [it.x + it.d / 2, it.y], [it.x, it.y + it.tiefe]],
      scale: (it, k) => { it.x = k.x(it.x); it.y = k.y(it.y); it.d = r1(Math.max(2, it.d * k.sx)); it.tiefe = r1(Math.max(2, it.tiefe * k.sy)); if (it.gt) it.gt = r1(it.gt * k.sy); if (it.senkung) it.senkung = r1(it.senkung * k.sx); },
      move: shift([['x', 'y']]),
      fields: [NUM('x', 'Mitte X'), NUM('y', 'Oberkante Y'), NUM('d', 'Durchmesser'), NUM('tiefe', 'Tiefe'), F('spitze', 'Bohrspitze (118°)', 'bool', { def: true }), F('gewinde', 'Gewinde', 'bool'), NUM('gt', 'Gewindelänge', { ph: 'automatisch' }),
        NUM('senkung', 'Senkung (Breite)', { ph: '0' }), F('mitte', 'Mittellinie', 'bool', { def: true }), F('farbe', 'Konturfarbe', 'farbe', { leer: 'Kontur (blau)' })]
    },
    spanner: {
      n: 'Schraubstock',
      render(it) {
        const b = it.b || 22, h = it.h || 34, y = it.y;
        return `<rect${att({ x: r1(it.x - b), y: r1(y - h), width: b, height: h + 14, fill: C.tool, stroke: C.edge, 'stroke-width': 1.2 })}/><rect${att({ x: r1(it.x + it.w), y: r1(y - h), width: b, height: h + 14, fill: C.tool, stroke: C.edge, 'stroke-width': 1.2 })}/>`
          + `<rect${att({ x: r1(it.x - b - 10), y: r1(y + 14), width: r1(it.w + 2 * b + 20), height: 14, fill: C.shank, stroke: C.edge, 'stroke-width': 1.2 })}/>`;
      },
      handles: it => [pt(it.x, it.y, (o, x) => { o.w = r1(Math.max(10, o.w + o.x - x)); o.x = x; }), pt(it.x + it.w, it.y, (o, x) => { o.w = r1(Math.max(10, x - o.x)); })],      // Innenkanten der Backen
      groesse: () => 'frei', box: it => { const b = it.b || 22, h = it.h || 34; return { x: it.x - b, y: it.y - h, width: it.w + 2 * b, height: h + 28 }; }, fang: it => [[it.x, it.y], [it.x + it.w, it.y]],
      scale(it, k) {        // der Fuß bleibt 28 hoch, nur die Backen wachsen
        const b = T.spanner.box(it), unten = k.y(b.y + b.height), x = k.x(it.x);
        it.w = r1(k.x(it.x + it.w) - x); it.b = r1((it.b || 22) * k.sx); it.h = r1(Math.max(6, unten - k.y(b.y) - 28)); it.x = x; it.y = r1(unten - 28);
      },
      move: shift([['x', 'y']]),
      fields: [NUM('x', 'Innenkante links X'), NUM('y', 'Unterkante Werkstück Y'), NUM('w', 'Spannweite'), NUM('h', 'Backenhöhe', { ph: '34' }), NUM('b', 'Backenbreite', { ph: '22' })]
    },
    /* einfaches SVG-Element (aus vorhandenen Grafiken) */
    el: {
      n: 'SVG-Element',
      render: it => `<${it.tag}${att(it.a)}${it.inner ? `>${it.inner}</${it.tag}>` : '/>'}`,
      eigen: it => !it.a.transform && ['rect', 'circle', 'text', 'path'].includes(it.tag),       // Maße stehen direkt in den Attributen
      punkte: it => (it.tag === 'path' && !it.a.transform ? parsePath(it.a.d).flatMap((s, i) => ['p', 'a', 'b'].filter(k => s[k]).map(k => ({ i, k, xy: s[k] }))) : []),
      handles(it) {
        const P0 = T.el.punkte(it);
        return P0.length > 80 ? [] : P0.map(({ i, k, xy }) => pt(xy[0], xy[1], (o, x, y) => { const c = parsePath(o.a.d); c[i][k] = [x, y]; o.a.d = pathStr(c); }));
      },
      fest: it => (it.tag === 'circle' && !it.a.transform ? 'xy' : ''),
      groesse(it) {
        if (!T.el.eigen(it)) { const m = matrixOf(it.a.transform); return it.tag === 'text' || /<text\b/.test(it.inner || '') || Math.abs(m[1]) + Math.abs(m[2]) > 1e-6 ? 'prop' : 'frei'; }     // Schrift und Gedrehtes nicht verzerren
        return it.tag === 'rect' ? 'frei' : it.tag !== 'path' ? 'prop' : T.el.punkte(it).length > 2 ? 'frei' : null;
      },
      fang(it) {
        const a = it.a, n = v => +v || 0;
        if (a.transform) return [];
        if (it.tag === 'rect') return ecken({ x: n(a.x), y: n(a.y), width: n(a.width), height: n(a.height) });
        if (it.tag === 'circle') { const x = n(a.cx), y = n(a.cy), r = n(a.r); return [[x, y], [x + r, y], [x - r, y], [x, y + r], [x, y - r]]; }
        if (it.tag === 'text') return [];
        return T.el.punkte(it).filter(q => q.k === 'p').map(q => q.xy);
      },
      scale(it, k) {
        const a = it.a, n = v => +v || 0;
        if (!T.el.eigen(it)) {     // Gruppen und gedrehte Elemente: Vergrößerung vor die vorhandene Transformation setzen
          const m = matrixOf(a.transform), z = v => Math.round(v * 1e4) / 1e4, ox = k.x0(0), oy = k.y0(0);
          a.transform = `matrix(${[k.sx * m[0], k.sy * m[1], k.sx * m[2], k.sy * m[3], k.sx * m[4] + ox, k.sy * m[5] + oy].map(z).join(' ')})`;
        } else if (it.tag === 'rect') { const x = k.x(n(a.x)), y = k.y(n(a.y)); a.width = r1(k.x(n(a.x) + n(a.width)) - x); a.height = r1(k.y(n(a.y) + n(a.height)) - y); a.x = x; a.y = y; }
        else if (it.tag === 'circle') { a.cx = k.x(n(a.cx)); a.cy = k.y(n(a.cy)); a.r = r1(Math.max(0.5, n(a.r) * k.u)); }
        else if (it.tag === 'path') a.d = mapPath(a.d, (x, y) => [k.x(x), k.y(y)], k.sx, k.sy);
        else {
          a.x = k.x(n(a.x)); a.y = k.y(n(a.y)); a['font-size'] = r1((n(a['font-size']) || 16) * k.u);
          if (it.inner) it.inner = it.inner.replace(/<tspan\b[^>]*>/g, t => t.replace(/\s(x|y|dx|dy|font-size)="([-\d.]+)"/g, (m, w, v) => ` ${w}="${w === 'x' ? k.x(+v) : w === 'y' ? k.y(+v) : r1(v * k.u)}"`));
        }
      },
      move(it, dx, dy) {
        const a = it.a, add = (k, d) => { if (a[k] != null && a[k] !== '') a[k] = r1(+a[k] + d); };
        if (!T.el.eigen(it)) {
          const m = /^translate\(([-\d.]+)[ ,]+([-\d.]+)\)\s*/.exec(a.transform || '');
          a.transform = m ? `translate(${r1(+m[1] + dx)} ${r1(+m[2] + dy)}) ${(a.transform || '').slice(m[0].length)}`.trim() : `translate(${r1(dx)} ${r1(dy)}) ${a.transform || ''}`.trim();
          return;
        }
        if (it.tag === 'rect' || it.tag === 'text') { add('x', dx); add('y', dy); }
        if (it.tag === 'circle') { add('cx', dx); add('cy', dy); }
        if (it.tag === 'path') a.d = mapPath(a.d, (x, y) => [x + dx, y + dy]);
        if (it.tag === 'text' && it.inner) it.inner = it.inner.replace(/<tspan\b[^>]*>/g, t => t.replace(/\s(x|y)="([-\d.]+)"/g, (m0, k, v) => ` ${k}="${r1(+v + (k === 'x' ? dx : dy))}"`));
      },
      fields: [F('el', '', 'el')]
    }
  };

  /* ---------- Palette: Bausteine mit Startwerten (x, y = Mitte der sichtbaren Fläche) ---------- */
  const PAL = [
    ['Werkstück', [
      ['Werkstück (Schnitt)', (x, y) => ({ t: 'rechteck', x: x - 160, y: y - 20, w: 320, h: 90, fuell: 'schnitt' })],
      ['Platte (Draufsicht)', (x, y) => ({ t: 'rechteck', x: x - 160, y: y - 70, w: 320, h: 140, fuell: 'material' })],
      ['Tasche / Nut (Schnitt)', (x, y) => ({ t: 'linie', art: 'kontur', zu: true, fuell: 'weiss', pts: [[x - 60, y - 20], [x - 60, y + 15], [x + 60, y + 15], [x + 60, y - 20]] })],
      ['Tasche (Draufsicht)', (x, y) => ({ t: 'rechteck', x: x - 60, y: y - 35, w: 120, h: 70, rx: 10, fuell: 'weiss', rand: 'cont', sw: 2.2 })],
      ['Bohrung (Schnitt)', (x, y) => ({ t: 'bohrung', x, y: y - 20, d: 24, tiefe: 60 })],
      ['Gewindebohrung (Schnitt)', (x, y) => ({ t: 'bohrung', x, y: y - 20, d: 20, tiefe: 60, gewinde: true })],
      ['Bohrung (Draufsicht)', (x, y) => ({ t: 'kreis', cx: x, cy: y, r: 14, fuell: 'weiss', rand: 'cont', sw: 2.2, mitte: true })],
      ['Schraubstock', (x, y) => ({ t: 'spanner', x: x - 160, y: y + 70, w: 320 })]
    ]],
    ['Werkzeuge', [
      ['Schaftfräser', (x, y) => ({ t: 'fraeser', art: 'schaft', x, y, d: 36 })],
      ['Radiusfräser', (x, y) => ({ t: 'fraeser', art: 'radius', x, y, d: 36 })],
      ['Spiralbohrer', (x, y) => ({ t: 'fraeser', art: 'bohrer', x, y, d: 24, sl: 70 })],
      ['Zentrierbohrer', (x, y) => ({ t: 'fraeser', art: 'zentrier', x, y, d: 16, sl: 40 })],
      ['Kegelsenker', (x, y) => ({ t: 'fraeser', art: 'senker', x, y, d: 40, sl: 44 })],
      ['Gewindebohrer', (x, y) => ({ t: 'fraeser', art: 'gewinde', x, y, d: 20, sl: 60 })],
      ['Fräser (Draufsicht)', (x, y) => ({ t: 'fraeserOben', cx: x, cy: y, r: 18 })]
    ]],
    ['Bahnen', [
      ['Vorschub', (x, y) => ({ t: 'linie', art: 'vorschub', pfeil: 'ende', pts: [[x - 60, y], [x + 60, y]] })],
      ['Eilgang', (x, y) => ({ t: 'linie', art: 'eilgang', pfeil: 'ende', pts: [[x - 60, y], [x + 60, y]] })],
      ['Kontur', (x, y) => ({ t: 'linie', art: 'kontur', pts: [[x - 80, y + 30], [x - 80, y - 30], [x + 80, y - 30]] })],
      ['Kreisbogen G2', (x, y) => ({ t: 'bogen', art: 'vorschub', pfeil: 'ende', cw: true, cx: x, cy: y, r: 50, a1: 180, a2: 0 })],
      ['Kreisbogen G3', (x, y) => ({ t: 'bogen', art: 'vorschub', pfeil: 'ende', cw: false, cx: x, cy: y, r: 50, a1: 0, a2: 180 })],
      ['Kante', (x, y) => ({ t: 'linie', art: 'kante', pts: [[x - 60, y], [x + 60, y]] })],
      ['Hilfslinie', (x, y) => ({ t: 'linie', art: 'hilfslinie', pts: [[x - 60, y], [x + 60, y]] })],
      ['Mittellinie', (x, y) => ({ t: 'linie', art: 'mittellinie', pts: [[x, y - 80], [x, y + 80]] })]
    ]],
    ['Maße', [
      ['Maß waagerecht', (x, y) => ({ t: 'mass', richtung: 'h', x1: x - 60, y1: y, x2: x + 60, y2: y, off: -24, p: '', text: 'L', lx: 0, ly: -6 })],
      ['Maß senkrecht', (x, y) => ({ t: 'mass', richtung: 'v', x1: x, y1: y - 40, x2: x, y2: y + 40, off: 30, p: '', text: 'ZI', a: 'start', lx: 7, ly: 5 })],
      ['Maß schräg', (x, y) => ({ t: 'mass', richtung: 'p', x1: x - 50, y1: y + 30, x2: x + 50, y2: y - 30, off: 16, p: '', text: 'D', lx: 10, ly: 10 })],
      ['Winkel', (x, y) => ({ t: 'winkel', cx: x, cy: y, r: 50, a1: 0, a2: 40, p: '', text: 'AS' })],
      ['Hinweislinie', (x, y) => ({ t: 'hinweis', x1: x, y1: y, x2: x + 50, y2: y - 30, p: '', text: 'R' })]
    ]],
    ['Beschriftung', [
      ['Adresse', (x, y) => ({ t: 'adresse', x, y, p: '', text: 'X' })],
      ['Text', (x, y) => ({ t: 'text', x, y, text: 'Text' })],
      ['Abschnittstitel', (x, y) => ({ t: 'text', x, y, text: 'Draufsicht', titel: true })],
      ['Programmzeile', (x, y) => ({ t: 'text', x, y, text: 'G1 X50 Y20', mono: true, farbe: 'ink', gewicht: '600' })]
    ]],
    ['Symbole', [
      ['Punkt mit Namen', (x, y) => ({ t: 'punkt', x, y, stil: 'voll', text: 'P1' })],
      ['Punkt', (x, y) => ({ t: 'punkt', x, y, stil: 'voll' })],
      ['Ring', (x, y) => ({ t: 'punkt', x, y, stil: 'ring', r: 5 })],
      ['Mittelpunkt', (x, y) => ({ t: 'punkt', x, y, stil: 'kreuz' })],
      ['Startpunkt (rot)', (x, y) => ({ t: 'punkt', x, y, stil: 'voll', r: 3.2, farbe: 'rapid' })],
      ['Nullpunkt W', (x, y) => ({ t: 'nullpunkt', x, y, name: 'W' })],
      ['Achsenkreuz X/Y', (x, y) => ({ t: 'achsen', x, y, h: '+X', v: '+Y' })],
      ['Achsenkreuz X/Z', (x, y) => ({ t: 'achsen', x, y, h: '+X', v: '+Z' })]
    ]],
    ['Formen', [
      ['Rechteck', (x, y) => ({ t: 'rechteck', x: x - 50, y: y - 30, w: 100, h: 60, fuell: 'keine', rand: 'ink' })],
      ['Kreis', (x, y) => ({ t: 'kreis', cx: x, cy: y, r: 30, fuell: 'keine', rand: 'ink' })],
      ['Linie', (x, y) => ({ t: 'linie', art: 'kante', pts: [[x - 50, y], [x + 50, y]] })]
    ]]
  ];

  /* ---------- Datei: schreiben und lesen ---------- */
  const PRE = 'cnclab-grafik';
  /* Linien, Vielecke und Ellipsen fremder Dateien als Pfad übernehmen – dann haben auch sie Griffe */
  function alsPfad(tag, a) {
    const n = k => { const v = parseFloat(a[k]) || 0; return v; }, weg = (...ks) => ks.forEach(k => delete a[k]);
    if (tag === 'line') { a.d = `M${P(n('x1'), n('y1'))}L${P(n('x2'), n('y2'))}`; weg('x1', 'y1', 'x2', 'y2'); return 'path'; }
    if (tag === 'polyline' || tag === 'polygon') {
      const z = (a.points || '').match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) || [], pts = [];
      for (let i = 0; i + 1 < z.length; i += 2) pts.push(P(+z[i], +z[i + 1]));
      a.d = pts.length ? 'M' + pts.join('L') + (tag === 'polygon' ? 'Z' : '') : ''; weg('points'); return 'path';
    }
    if (tag === 'ellipse') { const x = n('cx'), y = n('cy'), rx = n('rx'), ry = n('ry'), h = s => `A${r1(rx)} ${r1(ry)} 0 0 1 ${P(x + s * rx, y)}`; a.d = `M${P(x - rx, y)}${h(1)}${h(-1)}Z`; weg('cx', 'cy', 'rx', 'ry'); return 'path'; }
    return tag;
  }
  function viewSvg(v, extra = '') {
    const body = v.items.map(it => T[it.t] ? T[it.t].render(it) : '').filter(Boolean).join('\n');
    return `<svg${extra} class="graf" viewBox="0 0 ${r1(v.w)} ${r1(v.h)}" role="img" aria-label="${esc(v.label || '')}" font-family="${FONT}">\n${DEFS}\n${body}\n</svg>`;
  }
  function fileText(M) {
    const meta = `<metadata id="${PRE}">${JSON.stringify({ version: 1, views: M.views }).replace(/&/g, '\\u0026').replace(/</g, '\\u003c').replace(/>/g, '\\u003e')}</metadata>`;
    if (M.views.length === 1) return viewSvg(M.views[0], ` xmlns="${NS}"`).replace(/\n<\/svg>$/, `\n${meta}\n</svg>`) + '\n';
    const GAP = 24; let y = 0;
    const parts = M.views.map(v => { const s = viewSvg(v, ` x="0" y="${r1(y)}" width="${r1(v.w)}" height="${r1(v.h)}"`); y += v.h + GAP; return s; });
    const W = Math.max(...M.views.map(v => v.w)), H = y - GAP;
    return `<svg xmlns="${NS}" class="graf-ansichten" viewBox="0 0 ${r1(W)} ${r1(H)}" width="${r1(W)}" height="${r1(H)}">\n${meta}\n${parts.join('\n')}\n</svg>\n`;
  }
  function parseFile(text) {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), root = doc.documentElement;
    if (!root || root.nodeName !== 'svg' || doc.querySelector('parsererror')) throw new Error('keine gültige SVG-Datei');
    const meta = root.querySelector(`metadata#${PRE}`) || [...root.querySelectorAll('metadata')].find(m => m.id === PRE);
    if (meta) { const d = JSON.parse(meta.textContent); if (Array.isArray(d.views) && d.views.length) return { views: d.views.map(v => ({ ...v, items: (v.items || []).filter(it => T[it.t]) })) }; }
    const list = root.classList.contains('graf-ansichten') ? [...root.children].filter(e => e.nodeName === 'svg') : [root];
    return {
      views: list.map(v => {
        const vb = (v.getAttribute('viewBox') || `0 0 ${parseFloat(v.getAttribute('width')) || 640} ${parseFloat(v.getAttribute('height')) || 320}`).trim().split(/[\s,]+/).map(Number);
        const items = [];
        for (const e of v.children) {
          if (['defs', 'metadata', 'title', 'desc', 'style', 'script'].includes(e.nodeName)) continue;
          const a = {}; for (const at of e.attributes) if (at.name !== 'xmlns') a[at.name] = at.value;
          const inner = e.children.length || e.nodeName === 'text' ? e.innerHTML.replace(/ xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '') : '';
          items.push({ t: 'el', tag: alsPfad(e.nodeName, a), a, inner });
        }
        if (vb[0] || vb[1]) for (const it of items) T.el.move(it, -vb[0], -vb[1]);      // Ursprung immer links oben
        return { w: vb[2] || 640, h: vb[3] || 320, label: v.getAttribute('aria-label') || '', items };
      })
    };
  }
  const emptyModel = l => ({ views: [{ w: 640, h: 320, label: l ? l.t : '', items: [] }] });

  /* ---------- Zustand ---------- */
  const AREAS = { fraesen: { n: 'Fräsen', list: () => LESSONS }, drehen: { n: 'Drehen', list: () => DBEF } };
  let bereich = 'fraesen', cmd = null, M = null, vi = 0, sel = [], dirty = false, undo = [], redo = [], q = '', has = {}, savedText = '';
  let zoom = 1, vx = -20, vy = -20, gridOn = true, snapOn = true, GRID = 5, drawArt = null, drawPts = null, drawHover = null, clip = null, nudgeT = 0;
  const V = () => M.views[vi];
  const items = () => V().items;
  const lesson = () => AREAS[bereich].list().find(l => l.id === cmd);
  const fileUrl = (b = bereich, id = cmd) => `befehle/bilder/${b}/${encodeURIComponent(id)}.svg`;

  const state = () => JSON.stringify({ M, vi, sel });
  function merken(s) { undo.push(s); if (undo.length > 150) undo.shift(); redo = []; nudgeT = 0; }
  const snapshot = () => merken(state());
  function restore(s) { const o = JSON.parse(s); M = o.M; vi = Math.min(o.vi, M.views.length - 1); sel = o.sel.filter(i => i < items().length); }
  function changed() { dirty = fileText(M) !== savedText; render(); }

  /* ---------- Zeichenfläche ---------- */
  const svg = () => $('gkSvg');
  function toPt(e) { const p = svg().createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const m = svg().getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 }; }
  function setViewBox() {
    const el = svg(), w = el.clientWidth || 800, h = el.clientHeight || 600;
    el.setAttribute('viewBox', `${vx} ${vy} ${w / zoom} ${h / zoom}`);
    $('gkZoom').textContent = Math.round(zoom * 100) + ' %';
  }
  function fit() {
    if (!M) return;
    const el = svg(), w = el.clientWidth || 800, h = el.clientHeight || 600, v = V();
    zoom = Math.min((w - 40) / v.w, (h - 40) / v.h); zoom = Math.max(0.2, Math.min(4, zoom));
    vx = v.w / 2 - w / zoom / 2; vy = v.h / 2 - h / zoom / 2; setViewBox(); renderOverlay();
  }
  function zeichnen() {
    const v = V();
    for (const id of ['gkPaper', 'gkGrid']) { $(id).setAttribute('width', v.w); $(id).setAttribute('height', v.h); }
    $('gkGrid').style.display = gridOn ? '' : 'none';
    $('gkItems').innerHTML = v.items.map((it, i) => `<g data-i="${i}">${T[it.t] ? T[it.t].render(it) : ''}</g>`).join('');
    // dünne Linien und Umrisse leichter treffen: unsichtbare Kopie, am Bildschirm immer 11 Pixel breit
    for (const p of $('gkItems').querySelectorAll('path, line, polyline, polygon, rect, circle, ellipse')) {
      const c = p.cloneNode(); for (const k of ['marker-start', 'marker-end', 'stroke-dasharray', 'style', 'class', 'opacity']) c.removeAttribute(k);
      c.setAttribute('stroke', 'transparent'); c.setAttribute('stroke-width', 11); c.setAttribute('fill', 'none'); c.setAttribute('vector-effect', 'non-scaling-stroke'); c.classList.add('gk-hit'); p.after(c);
    }
    renderOverlay(); dirtyUI();
  }
  function render() { if (!M) return; zeichnen(); renderTabs(); renderProps(); }
  function bbox(i) { const g = $('gkItems').querySelector(`[data-i="${i}"]`); try { return g ? g.getBBox() : null; } catch (e) { return null; } }
  const umriss = i => { const it = items()[i], t = T[it.t]; return t.box ? t.box(it) : bbox(i); };

  /* ---------- Größenrahmen: eckige Griffe um die Auswahl ---------- */
  function rahmen() {
    if (!sel.length || drawArt) return null;
    const it = items()[sel[0]], t = T[it.t], mehr = sel.length > 1, art = mehr ? 'prop' : t.groesse(it);
    const bs = sel.map(umriss).filter(Boolean); if (!art || !bs.length) return null;
    const box = mehr ? bounds(bs.flatMap(ecken)) : bs[0], fest = (!mehr && t.fest && t.fest(it)) || '';
    // Abstand zum Element: kleine Elemente und solche mit runden Griffen brauchen mehr Platz
    const hat = !mehr && t.handles(it).length, luft = g => Math.max(hat ? 11 : 4, (30 - g * zoom) / 2) / zoom, mx = luft(box.width), my = luft(box.height);
    const wahl = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]].filter(([hx, hy]) => {
      const seite = !hx || !hy;
      if (art === 'prop') return fest === 'xy' ? seite : !seite;                      // Kreise an den Seiten, Schrift an den Ecken
      return !(hx && box.width < 0.5) && !(hy && box.height < 0.5);                   // flache Elemente haben nur eine Richtung
    });
    return { art, fest, box, mx, my, wahl };
  }
  /* Umrechnung für scale(): Griff [hx, hy] liegt jetzt bei (x, y); gleich = Seitenverhältnis halten */
  function faktoren(R, [hx, hy], x, y, gleich) {
    const b = R.box, mitteX = R.fest.includes('x'), mitteY = R.fest.includes('y');
    const ax = mitteX || !hx ? b.x + b.width / 2 : hx > 0 ? b.x : b.x + b.width, ay = mitteY || !hy ? b.y + b.height / 2 : hy > 0 ? b.y : b.y + b.height;
    const gx = hx > 0 ? b.x + b.width : b.x, gy = hy > 0 ? b.y + b.height : b.y, klein = d => Math.min(1, 2 / Math.max(0.1, d));
    let sx = hx ? Math.max(klein(b.width), (x - ax) / (gx - ax)) : 1, sy = hy ? Math.max(klein(b.height), (y - ay) / (gy - ay)) : 1;
    if (gleich || R.art === 'prop') {
      const u = hx && hy ? Math.max(klein(Math.min(b.width || 1e3, b.height || 1e3)), ((x - ax) * (gx - ax) + (y - ay) * (gy - ay)) / ((gx - ax) ** 2 + (gy - ay) ** 2)) : hx ? sx : sy;
      sx = sy = u;
    }
    const u = Math.sqrt(sx * sy), x0 = v => ax + (v - ax) * sx, y0 = v => ay + (v - ay) * sy;
    return { x0, y0, x: v => r1(x0(v)), y: v => r1(y0(v)), sx, sy, u };
  }
  const CUR = { '-1-1': 'nwse', 11: 'nwse', '1-1': 'nesw', '-11': 'nesw', '0-1': 'ns', '01': 'ns', '10': 'ew', '-10': 'ew' };
  function renderOverlay() {
    if (!M) return;
    const s = 1 / zoom, R = rahmen(); let h = '';
    const kasten = (b, mx, my) => `<rect class="gk-sel" x="${b.x - mx}" y="${b.y - my}" width="${b.width + 2 * mx}" height="${b.height + 2 * my}" stroke-width="${1.2 * s}" stroke-dasharray="${4 * s} ${3 * s}"/>`;
    if (sel.length > 1 || !R) for (const i of sel) { const b = bbox(i); if (b) h += kasten(b, 3 * s, 3 * s); }
    if (R) {
      const { box: b, mx, my } = R; h += kasten(b, mx, my);
      R.wahl.forEach(([hx, hy], k) => {
        const x = b.x + b.width / 2 + hx * (b.width / 2 + mx), y = b.y + b.height / 2 + hy * (b.height / 2 + my), g = 9 * s;
        h += `<rect class="gk-r" data-r="${k}" style="cursor:${CUR['' + hx + hy]}-resize" x="${x - g / 2}" y="${y - g / 2}" width="${g}" height="${g}" rx="${1.5 * s}" stroke-width="${1.5 * s}"/>`;
      });
    }
    if (sel.length === 1) { const it = items()[sel[0]]; T[it.t].handles(it).forEach((p, k) => { h += `<circle class="gk-h" data-h="${k}" cx="${p.x}" cy="${p.y}" r="${5 * s}" stroke-width="${1.5 * s}"/>`; }); }
    if (drawPts && drawPts.length) h += `<path class="gk-draw" d="M${[...drawPts, ...(drawHover ? [drawHover] : [])].map(p => p.join(' ')).join('L')}" stroke-width="${2 * s}"/>` + drawPts.map(p => `<circle class="gk-h" cx="${p[0]}" cy="${p[1]}" r="${3.5 * s}" stroke-width="${s}"/>`).join('');
    $('gkOver').innerHTML = h;
  }

  /* Fang: Raster oder Punkte anderer Elemente */
  let snapPts = [];
  const fangPkt = it => T[it.t].fang(it).map(p => [r1(p[0]), r1(p[1])]);
  const collectSnap = excl => { snapPts = items().flatMap((it, i) => (excl.includes(i) ? [] : fangPkt(it))); };
  const naechster = (x, y, max) => { let best = null; for (const p of snapPts) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < max) { max = d; best = p; } } return best && { p: best, d: max }; };
  function snap(x, y, free) {
    if (free || !snapOn) return [r1(x), r1(y)];
    const n = naechster(x, y, 7 / zoom); if (n) return [...n.p];
    return gridOn ? [Math.round(x / GRID) * GRID, Math.round(y / GRID) * GRID] : [r1(x), r1(y)];
  }
  /* Verschieben: der Punkt des Elements, der einem Fangpunkt am nächsten kommt, rastet ein; sonst der Bezugspunkt im Raster */
  function snapMove(refs, dx, dy) {
    if (snapOn) {
      let b = null;
      for (const q of refs) { const n = naechster(q[0] + dx, q[1] + dy, b ? b.d : 7 / zoom); if (n) b = { d: n.d, v: [n.p[0] - q[0], n.p[1] - q[1]] }; }
      if (b) return b.v;
      if (gridOn) { const [x, y] = refs[0] || [0, 0]; return [Math.round((x + dx) / GRID) * GRID - x, Math.round((y + dy) / GRID) * GRID - y]; }
    }
    return [dx, dy];
  }

  let drag = null, space = false;
  function onDown(e) {
    if (!M || drag || e.button === 2) return;
    svg().setPointerCapture(e.pointerId);
    const p = toPt(e);
    if (e.button === 1 || space) { drag = { k: 'pan', sx: e.clientX, sy: e.clientY, vx, vy }; return; }
    if (drawArt) {
      collectSnap([]); const q2 = snap(p.x, p.y, e.altKey);
      (drawPts = drawPts || []).push(q2); renderOverlay(); return;
    }
    const h = e.target.closest('.gk-h[data-h]');
    if (h && sel.length === 1) {
      const it = items()[sel[0]];
      collectSnap(sel);
      drag = { k: 'h', h: +h.dataset.h, orig: clone(it), snap0: state() }; return;
    }
    const r = e.target.closest('.gk-r');
    if (r) {
      const R = rahmen(), H = R.wahl[+r.dataset.r], b = R.box;
      collectSnap(sel);
      drag = { k: 'r', R, H, sx: p.x, sy: p.y, gx: b.x + b.width / 2 * (1 + H[0]), gy: b.y + b.height / 2 * (1 + H[1]), orig: sel.map(j => clone(items()[j])), snap0: state() }; return;
    }
    // Element unter dem Zeiger; Strg/⌘ nimmt das nächste darunter (verdeckte Elemente)
    const stapel = [...new Set(document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest('#gkItems [data-i]')).filter(Boolean).map(x => +x.dataset.i))];
    if (stapel.length) {
      const i = e.ctrlKey || e.metaKey ? stapel[(stapel.indexOf(sel[0]) + 1) % stapel.length] : stapel[0];
      if (e.shiftKey) { sel = sel.includes(i) ? sel.filter(x => x !== i) : [...sel, i]; renderOverlay(); renderProps(); return; }
      if (!sel.includes(i) || e.ctrlKey || e.metaKey) sel = [i];
      collectSnap(sel);
      drag = { k: 'move', sx: p.x, sy: p.y, orig: sel.map(j => clone(items()[j])), refs: sel.length === 1 ? fangPkt(items()[i]) : fangPkt(items()[i]).slice(0, 1), snap0: state(), moved: false };
      renderOverlay(); renderProps(); return;
    }
    if (!e.shiftKey) sel = [];
    drag = { k: 'box', sx: p.x, sy: p.y }; renderOverlay(); renderProps();
  }
  function onMove(e) {
    if (!drag && drawPts && drawPts.length) { const p = toPt(e); drawHover = snap(p.x, p.y, e.altKey); renderOverlay(); return; }
    if (!drag) return;
    if (drag.k === 'pan') { vx = drag.vx - (e.clientX - drag.sx) / zoom; vy = drag.vy - (e.clientY - drag.sy) / zoom; setViewBox(); return; }
    const p = toPt(e);
    if (drag.k === 'h') {
      const it = clone(drag.orig), hs = T[it.t].handles(it), q2 = snap(p.x, p.y, e.altKey);
      hs[drag.h].set(it, q2[0], q2[1]); items()[sel[0]] = it; drag.moved = true; render(); return;
    }
    if (drag.k === 'r') {
      const dx = p.x - drag.sx, dy = p.y - drag.sy, { R, H } = drag;
      if (Math.hypot(dx, dy) * zoom < 2 && !drag.moved) return;
      // Kanten rasten ein; Schrift und mehrere Elemente gemeinsam wachsen stufenlos. Shift hält das Seitenverhältnis
      const frei = e.altKey || (R.art === 'prop' && !R.fest), [x, y] = frei ? [drag.gx + dx, drag.gy + dy] : snap(drag.gx + dx, drag.gy + dy), k = faktoren(R, H, x, y, e.shiftKey);
      sel.forEach((j, n) => { const it = clone(drag.orig[n]); T[it.t].scale(it, k); items()[j] = it; });
      drag.moved = true; render(); return;
    }
    if (drag.k === 'move') {
      let dx = p.x - drag.sx, dy = p.y - drag.sy;
      if (Math.hypot(dx, dy) * zoom < 3 && !drag.moved) return;
      if (!e.altKey) [dx, dy] = snapMove(drag.refs, dx, dy);
      sel.forEach((j, k) => { const it = clone(drag.orig[k]); T[it.t].move(it, dx, dy); items()[j] = it; });
      drag.moved = true; render(); return;
    }
    if (drag.k === 'box') {
      const x = Math.min(drag.sx, p.x), y = Math.min(drag.sy, p.y), w = Math.abs(p.x - drag.sx), h = Math.abs(p.y - drag.sy);
      drag.r = { x, y, w, h };
      renderOverlay(); $('gkOver').insertAdjacentHTML('beforeend', `<rect class="gk-box" x="${x}" y="${y}" width="${w}" height="${h}" stroke-width="${1 / zoom}"/>`);
    }
  }
  function onUp() {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.snap0) { if (d.moved) { merken(d.snap0); changed(); } return; }
    if (d.k === 'box' && d.r && Math.max(d.r.w, d.r.h) * zoom > 3) {
      items().forEach((it, i) => { const b = bbox(i); if (b && b.x >= d.r.x && b.y >= d.r.y && b.x + b.width <= d.r.x + d.r.w && b.y + b.height <= d.r.y + d.r.h && !sel.includes(i)) sel.push(i); });
    }
    renderOverlay(); renderProps();
  }
  function abbrechen() { const d = drag; drag = null; if (d && d.moved) { restore(d.snap0); render(); } else renderOverlay(); }     // Esc beim Ziehen
  function onWheel(e) {
    if (!M) return;
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const p = toPt(e), f = Math.exp(-e.deltaY * 0.0022), z = Math.max(0.2, Math.min(8, zoom * f));
      vx = p.x - (p.x - vx) * zoom / z; vy = p.y - (p.y - vy) * zoom / z; zoom = z;
    } else { vx += e.deltaX / zoom; vy += e.deltaY / zoom; }
    setViewBox(); renderOverlay();
  }
  const zoomBy = f => { const el = svg(), cx = vx + el.clientWidth / zoom / 2, cy = vy + el.clientHeight / zoom / 2, z = Math.max(0.2, Math.min(8, zoom * f)); vx = cx - el.clientWidth / z / 2; vy = cy - el.clientHeight / z / 2; zoom = z; setViewBox(); renderOverlay(); };

  /* Bahn zeichnen: Punkte klicken, Doppelklick oder Enter beendet, Esc bricht ab */
  function drawUI(art) { drawArt = art; drawPts = art ? [] : null; drawHover = null; $('gkCanvasWrap').classList.toggle('drawing', !!art); $('gkDrawHint').hidden = !art; }
  function startDraw(art) { drawUI(art); sel = []; renderOverlay(); renderProps(); }
  function finishDraw() {
    const pts = (drawPts || []).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) * zoom > 2), art = drawArt;
    drawUI(null);
    if (pts.length >= 2) { snapshot(); items().push({ t: 'linie', art, pfeil: art === 'vorschub' || art === 'eilgang' ? 'ende' : 'keine', pts }); sel = [items().length - 1]; changed(); }
    else renderOverlay();
  }
  function drawBack() { drawPts.pop(); drawHover = null; renderOverlay(); }

  // beim Doppelklick meldet der Browser wegen setPointerCapture immer die Zeichenfläche als Ziel
  const unter = e => document.elementFromPoint(e.clientX, e.clientY) || svg();
  /* Doppelklick bei einer Linie: auf einen Punkt = entfernen, auf die Linie = Punkt einfügen */
  function punktDbl(e) {
    const it = items()[sel[0]], ziel = unter(e), h = ziel.closest('.gk-h[data-h]');
    if (h) { if (it.pts.length > 2) { snapshot(); it.pts.splice(+h.dataset.h, 1); changed(); } return true; }
    if (!ziel.closest(`#gkItems [data-i="${sel[0]}"]`)) return false;
    const p = toPt(e), n = it.pts.length; let best = null;
    for (let i = 0; i < (it.zu ? n : n - 1); i++) {
      const [ax, ay] = it.pts[i], [bx, by] = it.pts[(i + 1) % n], L = (bx - ax) ** 2 + (by - ay) ** 2 || 1, t = Math.max(0, Math.min(1, ((p.x - ax) * (bx - ax) + (p.y - ay) * (by - ay)) / L));
      const q2 = [ax + t * (bx - ax), ay + t * (by - ay)], d = Math.hypot(q2[0] - p.x, q2[1] - p.y);
      if (!best || d < best.d) best = { d, i, q: q2 };
    }
    if (!best || best.d * zoom > 8) return false;
    snapshot(); it.pts.splice(best.i + 1, 0, best.q.map(r1)); changed(); return true;
  }

  /* ---------- Hinzufügen, Bearbeiten ---------- */
  function center() { const el = svg(); return snap(vx + el.clientWidth / zoom / 2, vy + el.clientHeight / zoom / 2); }
  function add(make) {
    if (!M) return;
    drawUI(null); snapPts = [];
    const [x, y] = center(), it = make(x, y), ort = o => JSON.stringify([o.t, o.x ?? o.cx ?? o.x1 ?? o.pts, o.y ?? o.cy ?? o.y1]);
    while (items().some(o => ort(o) === ort(it))) T[it.t].move(it, 10, 10);       // nicht genau aufeinander legen
    snapshot();
    if (['adresse', 'mass', 'winkel', 'hinweis'].includes(it.t)) { const a = addrList(); if (a.length && !it.p) { const free = a.find(t => !usedTokens().has(t)) || a[0]; it.p = free; it.text = free; } }
    items().push(it); sel = [items().length - 1]; changed();
  }
  function del() { if (!sel.length) return; snapshot(); const s = new Set(sel); V().items = items().filter((_, i) => !s.has(i)); sel = []; changed(); }
  function dup() { if (!sel.length) return; snapshot(); const n = sel.map(i => { const c = clone(items()[i]); T[c.t].move(c, 10, 10); return c; }); items().push(...n); sel = n.map((_, k) => items().length - n.length + k); changed(); }
  function order(d) {
    if (sel.length !== 1) return;
    const i = sel[0], L = items(), j = d === 'top' ? L.length - 1 : d === 'bottom' ? 0 : Math.max(0, Math.min(L.length - 1, i + d));
    if (i === j) return; snapshot();
    const [it] = L.splice(i, 1); L.splice(j, 0, it); sel = [j]; changed();
  }
  function nudge(dx, dy) { if (!sel.length) return; const t = Date.now(); if (t - nudgeT > 800) snapshot(); nudgeT = t; for (const i of sel) T[items()[i].t].move(items()[i], dx, dy); changed(); }
  function align(k) {
    if (sel.length < 2) return;
    const bs = sel.map(i => bbox(i)); if (bs.some(b => !b)) return;
    const L = Math.min(...bs.map(b => b.x)), R = Math.max(...bs.map(b => b.x + b.width)), Tp = Math.min(...bs.map(b => b.y)), B = Math.max(...bs.map(b => b.y + b.height));
    snapshot();
    sel.forEach((i, n) => {
      const b = bs[n]; let dx = 0, dy = 0;
      if (k === 'l') dx = L - b.x; if (k === 'r') dx = R - b.x - b.width; if (k === 'c') dx = (L + R) / 2 - b.x - b.width / 2;
      if (k === 't') dy = Tp - b.y; if (k === 'b') dy = B - b.y - b.height; if (k === 'm') dy = (Tp + B) / 2 - b.y - b.height / 2;
      T[items()[i].t].move(items()[i], r1(dx), r1(dy));
    });
    changed();
  }

  /* ---------- Adressen des Befehls ---------- */
  // wie in der Befehlsübersicht (Hervorheben); was dabei leer bleibt, z. B. „( )“, zählt als Ganzes
  const toks = t => { const a = String(t || '').toUpperCase().replace(/[…+\-−()]/g, ' ').split(/[\s/,]+/).filter(Boolean); return a.length ? a : (String(t || '').trim() ? [String(t).trim()] : []); };
  const addrRows = () => { const l = lesson(); return l ? (l.p || []).map(p => p[0]) : []; };
  const addrList = () => [...new Set(addrRows().flatMap(toks))];
  function labels() {
    const out = [];
    for (const v of M.views) for (const it of v.items) {
      if (['adresse', 'mass', 'winkel'].includes(it.t) && (it.p || it.text)) out.push(it.p || it.text);
      if (it.t === 'hinweis' && it.p !== '-' && (it.p || it.text)) out.push(it.p || it.text);
      if (it.t === 'el') {
        if (/\bgp\b/.test(it.a.class || '')) out.push(it.a['data-p'] || '');
        for (const m of (it.inner || '').matchAll(/class="gp"[^>]*data-p="([^"]*)"/g)) out.push(m[1]);
      }
    }
    return out;
  }
  const usedTokens = () => new Set(labels().flatMap(toks));

  /* ---------- Eigenschaften (rechts) ---------- */
  const fv = (it, f) => (it[f.k] === undefined ? (f.def !== undefined ? f.def : '') : it[f.k]);
  function fieldHtml(it, f) {
    const v = fv(it, f), id = `gkf_${f.k}`;
    const lab = `<label class="ef-l" for="${id}">${esc(f.n)}</label>`;
    if (f.kind === 'num') return `<div class="ef gk-f">${lab}<input class="ef-i" id="${id}" data-k="${f.k}" data-kind="num" type="number" step="any" value="${esc(v)}" placeholder="${esc(f.ph || '')}"></div>`;
    if (f.kind === 'text') return `<div class="ef gk-f gk-wide">${lab}<input class="ef-i" id="${id}" data-k="${f.k}" value="${esc(v)}">${f.hint ? `<div class="ef-h">${esc(f.hint)}</div>` : ''}</div>`;
    if (f.kind === 'bool') return `<div class="ef gk-f gk-wide gk-bool"><label><input type="checkbox" data-k="${f.k}" data-kind="bool" ${v === true || (v === '' && f.def) ? 'checked' : ''}> ${esc(f.n)}</label></div>`;
    if (f.kind === 'sel') return `<div class="ef gk-f">${lab}<select class="ef-sel" id="${id}" data-k="${f.k}">${Object.entries(f.opts).map(([k, n]) => `<option value="${esc(k)}" ${String(v) === String(k) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
    if (f.kind === 'farbe') {
      const opts = [['', f.leer || 'Standard'], ...(f.keine ? [['keine', 'kein Rand']] : []), ...FARBEN];
      const custom = v && !C[v] && v !== 'keine';
      return `<div class="ef gk-f">${lab}<div class="gk-col"><select class="ef-sel" id="${id}" data-k="${f.k}">${opts.map(([k, n]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}${custom ? `<option value="${esc(v)}" selected>${esc(v)}</option>` : ''}</select><span class="gk-sw" style="background:${esc(col(v) === 'none' ? 'transparent' : col(v))}"></span></div></div>`;
    }
    if (f.kind === 'p') {
      const a = addrList();
      return `<div class="ef gk-f gk-wide">${lab}<input class="ef-i ef-mono" id="${id}" data-k="p" value="${esc(v)}" list="gkAddr" placeholder="z. B. ZI">${a.length ? `<div class="gk-chips">${a.map(t => `<button type="button" class="gk-chip${toks(v).includes(t) ? ' on' : ''}" data-chip="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}${f.hint ? `<div class="ef-h">${esc(f.hint)}</div>` : ''}</div>`;
    }
    if (f.kind === 'pts') return `<div class="ef gk-f gk-wide"><label class="ef-l">Punkte (${it.pts.length})</label><div class="gk-pts">${it.pts.map((p, i) => `<span class="gk-pt">P${i + 1} <input class="ef-i" type="number" step="any" data-pt="${i}" data-c="0" value="${p[0]}"><input class="ef-i" type="number" step="any" data-pt="${i}" data-c="1" value="${p[1]}"><button type="button" class="btn" data-ptdel="${i}" title="Punkt entfernen" ${it.pts.length <= 2 ? 'disabled' : ''}>✕</button></span>`).join('')}</div><button type="button" class="btn ef-add" data-act="ptadd">+ Punkt anhängen</button> <button type="button" class="btn ef-add" data-act="ptrev">Richtung umkehren</button></div>`;
    if (f.kind === 'el') return elFields(it);
    return '';
  }
  function elFields(it) {
    const a = it.a, row = (k, n, kind = 'text') => `<div class="ef gk-f${kind === 'wide' ? ' gk-wide' : ''}"><label class="ef-l">${esc(n)}</label><input class="ef-i" data-a="${k}" value="${esc(a[k] ?? '')}"></div>`;
    let h = `<div class="ef gk-f gk-wide"><div class="ef-h">Einfaches SVG-Element <code>&lt;${esc(it.tag)}&gt;</code> aus der vorhandenen Grafik. Ziehen verschiebt es, die Griffe ändern Größe und Punkte. Die Werte lassen sich auch hier eintragen.</div></div>`;
    const colorSel = (k, n) => {
      const v = a[k] || '', key = Object.keys(C).find(c => C[c].toLowerCase() === v.toLowerCase());
      const opts = [['', '–'], ['none', 'keine'], ...FARBEN.map(([c, nn]) => [C[c], nn]), ['url(#gfh)', 'Schnitt (schraffiert)']];
      if (v && !opts.some(o => o[0] === v) && !key) opts.push([v, v]);
      return `<div class="ef gk-f"><label class="ef-l">${esc(n)}</label><div class="gk-col"><select class="ef-sel" data-a="${k}">${opts.map(([c, nn]) => `<option value="${esc(c)}" ${(key ? C[key] : v) === c ? 'selected' : ''}>${esc(nn)}</option>`).join('')}</select><span class="gk-sw" style="background:${esc(v && v !== 'none' && !v.startsWith('url') ? v : 'transparent')}"></span></div></div>`;
    };
    if (it.tag === 'text') {
      const plain = !/<[a-z]/i.test(it.inner || '');
      const isP = /\bgp\b/.test(a.class || '');
      h += `<div class="ef gk-f gk-wide"><label class="ef-l">${plain ? 'Text' : 'Inhalt (SVG mit tspan)'}</label>${plain ? `<input class="ef-i" data-inner="1" value="${esc(new DOMParser().parseFromString(`<x>${it.inner || ''}</x>`, 'text/xml').documentElement.textContent)}">` : `<textarea class="ef-a ef-code" rows="4" data-inner="raw">${esc(it.inner || '')}</textarea>`}</div>`;
      h += `<div class="ef gk-f gk-wide gk-bool"><label><input type="checkbox" data-gp="1" ${isP ? 'checked' : ''}> Adresse (wird beim Überfahren der Adresse hervorgehoben)</label></div>`;
      if (isP) h += `<div class="ef gk-f gk-wide"><label class="ef-l">Adresse (data-p)</label><input class="ef-i ef-mono" data-a="data-p" value="${esc(a['data-p'] || '')}" list="gkAddr">${addrList().length ? `<div class="gk-chips">${addrList().map(t => `<button type="button" class="gk-chip${toks(a['data-p']).includes(t) ? ' on' : ''}" data-elchip="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}</div>`;
      h += row('x', 'X') + row('y', 'Y') + row('font-size', 'Schriftgröße') + colorSel('fill', 'Farbe');
      h += `<div class="ef gk-f"><label class="ef-l">Ausrichtung</label><select class="ef-sel" data-a="text-anchor">${[['', 'links bündig'], ['start', 'links bündig'], ['middle', 'mittig'], ['end', 'rechts bündig']].map(([k, n]) => `<option value="${k}" ${(a['text-anchor'] || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
      h += `<div class="ef gk-f"><label class="ef-l">Schriftstärke</label><select class="ef-sel" data-a="font-weight">${[['', 'normal'], ['600', 'halbfett'], ['700', 'fett']].map(([k, n]) => `<option value="${k}" ${(a['font-weight'] || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
    } else if (it.tag === 'g') {
      h += `<div class="ef gk-f gk-wide"><label class="ef-l">Inhalt der Gruppe (SVG)</label><textarea class="ef-a ef-code" rows="8" data-inner="raw">${esc(it.inner || '')}</textarea></div>` + row('transform', 'Transformation', 'wide') + row('opacity', 'Deckkraft');
    } else {
      if (it.tag === 'rect') h += row('x', 'X') + row('y', 'Y') + row('width', 'Breite') + row('height', 'Höhe') + row('rx', 'Eckenradius');
      if (it.tag === 'circle') h += row('cx', 'Mitte X') + row('cy', 'Mitte Y') + row('r', 'Radius');
      if (it.tag === 'path') h += `<div class="ef gk-f gk-wide"><label class="ef-l">Pfad (d)</label><textarea class="ef-a ef-code" rows="3" data-a="d">${esc(a.d || '')}</textarea></div>`;
      h += colorSel('fill', 'Füllung') + colorSel('stroke', 'Linienfarbe') + row('stroke-width', 'Linienstärke') + row('stroke-dasharray', 'Strichmuster');
      if (it.tag === 'path') {
        const mk = k => `<div class="ef gk-f"><label class="ef-l">${k === 'marker-start' ? 'Pfeil am Anfang' : 'Pfeil am Ende'}</label><select class="ef-sel" data-a="${k}">${[['', 'keiner'], ...Object.entries({ d: 'Maßpfeil', g: 'grün', r: 'rot', b: 'blau', k: 'schwarz', t: 'Adressfarbe' }).map(([m, n]) => [`url(#gf${m})`, n])].map(([v, n]) => `<option value="${v}" ${(a[k] || '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
        h += mk('marker-start') + mk('marker-end');
      }
    }
    return h;
  }
  function renderProps() {
    const box = $('gkProps'); if (!box) return;
    if (!M) { box.innerHTML = '<div class="gk-empty">Links einen Befehl wählen.</div>'; return; }
    let h = '';
    if (sel.length === 1) {
      const it = items()[sel[0]], t = T[it.t];
      $('gkPropH').textContent = t.n;
      h += `<div class="gk-acts"><button type="button" class="btn" data-act="top" title="Ganz nach vorn">⤒ Vorn</button><button type="button" class="btn" data-act="up" title="Eine Ebene nach vorn">↑</button><button type="button" class="btn" data-act="down" title="Eine Ebene nach hinten">↓</button><button type="button" class="btn" data-act="bottom" title="Ganz nach hinten">⤓ Hinten</button><button type="button" class="btn" data-act="dup" title="Duplizieren (Strg+D)">Duplizieren</button><button type="button" class="btn stop" data-act="del" title="Löschen (Entf)">Löschen</button></div>`;
      h += `<div class="gk-grid">${t.fields.map(f => fieldHtml(it, f)).join('')}</div>`;
      if (it.t !== 'el') h += `<details class="gk-code"><summary>SVG-Code dieses Bausteins</summary><pre>${esc(t.render(it))}</pre></details>`;
    } else if (sel.length > 1) {
      $('gkPropH').textContent = `${sel.length} Elemente`;
      h += `<div class="gk-acts"><button type="button" class="btn" data-act="dup">Duplizieren</button><button type="button" class="btn stop" data-act="del">Löschen</button></div>
        <div class="ef-l">Ausrichten</div><div class="gk-acts">${[['l', 'links'], ['c', 'Mitte'], ['r', 'rechts'], ['t', 'oben'], ['m', 'Mitte (senkrecht)'], ['b', 'unten']].map(([k, n]) => `<button type="button" class="btn" data-align="${k}">${n}</button>`).join('')}</div>`;
    } else {
      const v = V();
      $('gkPropH').textContent = 'Ansicht';
      h += `<div class="gk-grid"><div class="ef gk-f"><label class="ef-l">Breite</label><input class="ef-i" type="number" data-view="w" value="${v.w}"></div><div class="ef gk-f"><label class="ef-l">Höhe</label><input class="ef-i" type="number" data-view="h" value="${v.h}"></div>
        <div class="ef gk-f gk-wide"><label class="ef-l">Beschreibung (für Bildschirmleser)</label><input class="ef-i" data-view="label" value="${esc(v.label || '')}"></div></div>`;
      h += addrCheckHtml();
      h += `<div class="gk-acts"><button type="button" class="btn" id="gkCodeBtn">SVG-Code der Datei anzeigen</button></div>`;
      h += `<div class="ef-h gk-tips"><b>Bedienung:</b> Bausteine links anklicken. Ziehen verschiebt. Die <b>eckigen Griffe</b> am Rahmen ändern die Größe (Shift = Seitenverhältnis halten), die <b>runden Griffe</b> einzelne Punkte und Maße. Doppelklick auf eine Linie fügt einen Punkt ein, auf einen Punkt entfernt ihn. Shift+Klick wählt mehrere, Rahmen aufziehen wählt alles darin, Strg/⌘+Klick wählt das Element darunter. Pfeiltasten verschieben (Shift = 10). Alt beim Ziehen = ohne Fang. Strg+Mausrad zoomt, Mausrad oder Leertaste+Ziehen verschiebt die Ansicht.</div>`;
    }
    box.innerHTML = h;
  }
  function addrCheckHtml() {
    const used = usedTokens(), rows = addrRows();
    if (!rows.length) return '<div class="ef-h">Der Befehl hat keine Adressen.</div>';
    const known = new Set(rows.flatMap(toks));
    const extra = [...new Set(labels().filter(l => !toks(l).some(t => known.has(t))))];
    return `<div class="ef-l gk-ch">Adressen des Befehls in der Grafik</div><ul class="gk-check">${rows.map(r => { const ok = toks(r).some(t => used.has(t)); return `<li class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '–'} <code>${esc(r)}</code></li>`; }).join('')}</ul>`
      + (extra.length ? `<div class="ef-bad gk-extra">In der Grafik, aber keine Adresse des Befehls: ${extra.map(x => `<code>${esc(x)}</code>`).join(', ')}</div>` : '');
  }
  let pendingSnap = null;
  function onPropFocus(e) { if (e.target.matches('input, select, textarea') && M) pendingSnap = state(); }
  function onPropInput(e) {
    const el = e.target; if (!M) return;
    // Zahlenfeld beim Tippen kurz leer oder unvollständig: letzten Wert behalten
    const it0 = sel.length === 1 ? items()[sel[0]] : null, feld = it0 && el.dataset.k && T[it0.t].fields.find(f => f.k === el.dataset.k);
    const ZAHL = ['x', 'y', 'width', 'height', 'rx', 'cx', 'cy', 'r', 'font-size', 'stroke-width', 'opacity'];
    let wert = el.value;
    if (it0 && ZAHL.includes(el.dataset.a)) {
      wert = wert.trim().replace(',', '.');
      const muss = ['x', 'y', 'width', 'height', 'cx', 'cy', 'r'].includes(el.dataset.a);
      if (wert === '' ? muss : !isFinite(+wert) || (!['x', 'y', 'cx', 'cy'].includes(el.dataset.a) && +wert < 0)) return;
    }
    if (wert === '' && (el.dataset.pt !== undefined || ['w', 'h'].includes(el.dataset.view) || (feld && feld.kind === 'num' && feld.ph === undefined))) return;
    if (pendingSnap) { merken(pendingSnap); pendingSnap = null; }
    if (el.dataset.view) { const v = V(); v[el.dataset.view] = el.dataset.view === 'label' ? el.value : Math.max(40, +el.value || 0); dirty = true; return soft(); }
    if (sel.length !== 1) return;
    const it = items()[sel[0]];
    if (el.dataset.pt !== undefined) { it.pts[+el.dataset.pt][+el.dataset.c] = +el.value || 0; return soft(); }
    if (el.dataset.a) { if (wert === '') delete it.a[el.dataset.a]; else it.a[el.dataset.a] = wert; return soft(); }
    if (el.dataset.inner) { it.inner = el.dataset.inner === 'raw' ? el.value : esc(el.value); return soft(); }
    if (el.dataset.gp) { const c = (it.a.class || '').split(/\s+/).filter(x => x && x !== 'gp'); if (el.checked) c.unshift('gp'); if (c.length) it.a.class = c.join(' '); else delete it.a.class; if (el.checked && !it.a['data-p']) it.a['data-p'] = el.closest('#gkProps').querySelector('[data-inner]')?.value || ''; soft(); return renderProps(); }
    const k = el.dataset.k, was = it.p; if (!k) return;
    if (el.dataset.kind === 'bool') it[k] = el.checked;
    else if (el.dataset.kind === 'num' || el.type === 'number') { if (wert === '') delete it[k]; else it[k] = Math.max(MIN[k] ?? -Infinity, +wert); }
    else if (el.tagName === 'SELECT' && ['hr', 'vr'].includes(k)) it[k] = +el.value;
    else if (el.value === '' && el.tagName === 'SELECT') delete it[k];
    else it[k] = el.value;
    if (k === 'p' && it.text && it.text === was) { it.text = el.value; const t = $('gkProps').querySelector('[data-k="text"]'); if (t) t.value = el.value; }
    if (el.tagName === 'SELECT' || el.dataset.kind === 'bool') { soft(); return renderProps(); }
    soft();
  }
  function werteZeigen(t) {
    if (!M || !t.isConnected) return;
    const it = sel.length === 1 ? items()[sel[0]] : null;
    if (['w', 'h'].includes(t.dataset.view)) t.value = V()[t.dataset.view];
    else if (it && t.dataset.pt !== undefined) t.value = it.pts[+t.dataset.pt][+t.dataset.c];
    else if (it && t.dataset.a) t.value = it.a[t.dataset.a] ?? '';
    else if (it && t.dataset.kind === 'num') t.value = it[t.dataset.k] ?? '';
  }
  // Zeichenfläche neu, ohne das Formular neu aufzubauen (Fokus bleibt)
  function soft() {
    dirty = fileText(M) !== savedText;
    zeichnen();
    const sw = document.activeElement && document.activeElement.parentElement && document.activeElement.parentElement.querySelector('.gk-sw');
    if (sw) sw.style.background = col(document.activeElement.value) === 'none' ? 'transparent' : col(document.activeElement.value);
  }
  function onPropClick(e) {
    const b = e.target.closest('button'); if (!b || !M) return;
    if (b.dataset.align) return align(b.dataset.align);
    const act = b.dataset.act;
    if (act === 'del') return del();
    if (act === 'dup') return dup();
    if (act === 'up') return order(1);
    if (act === 'down') return order(-1);
    if (act === 'top') return order('top');
    if (act === 'bottom') return order('bottom');
    if (sel.length !== 1) return;
    const it = items()[sel[0]];
    if (act === 'ptadd') { snapshot(); const a = it.pts[it.pts.length - 1], b2 = it.pts[it.pts.length - 2] || [a[0] - 40, a[1]]; it.pts.push([r1(a[0] + (a[0] - b2[0] || 40)), r1(a[1] + (a[1] - b2[1]))]); return changed(); }
    if (act === 'ptrev') { snapshot(); it.pts.reverse(); return changed(); }
    if (b.dataset.ptdel !== undefined) { snapshot(); it.pts.splice(+b.dataset.ptdel, 1); return changed(); }
    if (b.dataset.chip) {
      snapshot(); const cur = toks(it.p), t = b.dataset.chip;
      const was = it.p; it.p = cur.includes(t) ? cur.filter(x => x !== t).join(' ') : [...cur, t].join(' ');
      if (!it.text || it.text === was || toks(it.text).join(' ') === cur.join(' ')) it.text = it.p;
      return changed();
    }
    if (b.dataset.elchip) { snapshot(); const cur = toks(it.a['data-p']), t = b.dataset.elchip; it.a['data-p'] = cur.includes(t) ? cur.filter(x => x !== t).join(' ') : [...cur, t].join(' '); return changed(); }
  }

  /* ---------- Ansichten (Reiter) ---------- */
  function renderTabs() {
    $('gkTabs').innerHTML = M.views.map((v, i) => `<button type="button" class="gk-tab" data-v="${i}" aria-pressed="${i === vi}" title="${esc(v.label || '')}">Ansicht ${i + 1}</button>`).join('')
      + `<button type="button" class="gk-tab gk-tabadd" data-vadd="1" title="Weitere Ansicht (z. B. Seitenansicht unter der Draufsicht)">+</button>`
      + (M.views.length > 1 ? `<button type="button" class="gk-tab gk-tabdel" data-vdel="1" title="Diese Ansicht löschen">✕</button>` : '');
  }
  async function onTabs(e) {
    const b = e.target.closest('button'); if (!b || !M) return;
    if (b.dataset.v) { vi = +b.dataset.v; sel = []; render(); fit(); }
    if (b.dataset.vadd) { snapshot(); M.views.splice(vi + 1, 0, { w: V().w, h: 280, label: '', items: [] }); vi++; sel = []; changed(); fit(); }
    if (b.dataset.vdel) { if (!await confirmDlg('Ansicht löschen', `Ansicht ${vi + 1} mit ${items().length} Elementen wird entfernt.`, 'Löschen')) return; snapshot(); M.views.splice(vi, 1); vi = Math.max(0, vi - 1); sel = []; changed(); fit(); }
  }

  /* ---------- Befehlsliste (links) ---------- */
  const shortT = l => (l.t.includes(' – ') ? l.t.split(' – ').slice(1).join(' – ') : l.t);
  function renderList() {
    const L = AREAS[bereich].list(), qq = q.trim().toUpperCase();
    const hit = l => !qq || qq.split(/\s+/).every(w => [l.k, l.t, l.id].join(' ').toUpperCase().includes(w));
    let h = '', g = '';
    for (const l of L.filter(hit)) {
      if (l.g !== g) { g = l.g; h += `<div class="et et-ch be-grp">${esc(g)}</div>`; }
      const st = has[bereich + '/' + l.id];
      h += `<button class="et et-st be-it" type="button" data-id="${esc(l.id)}" aria-current="${l.id === cmd}"><span class="be-k">${esc(l.k)}</span><span class="et-t">${esc(shortT(l))}</span><span class="et-r ${st ? 'ok' : ''}" title="${st ? 'Grafik vorhanden' : 'noch keine Grafik'}">${st === undefined ? '' : st ? '✓' : '–'}</span></button>`;
    }
    $('gkList').innerHTML = h || '<div class="be-none">Kein Befehl gefunden.</div>';
  }
  async function scanFiles() {
    const L = AREAS[bereich].list();
    await Promise.all(L.map(async l => {
      const k = bereich + '/' + l.id; if (k in has) return;
      try { const r = await fetch(fileUrl(bereich, l.id), { method: 'HEAD', cache: 'no-cache' }); has[k] = r.ok; } catch (e) { has[k] = false; }
    }));
    renderList();
  }

  /* ---------- Öffnen, Speichern ---------- */
  async function open(b, id, force) {
    if (!force && dirty && !await confirmDlg('Ungespeicherte Änderungen', `Die Änderungen an der Grafik „${esc(cmd)}“ gehen verloren.`, 'Verwerfen')) return false;
    bereich = b; cmd = id; sel = []; undo = []; redo = []; vi = 0; drag = null; drawUI(null);
    for (const x of $('gkArea').querySelectorAll('[data-area]')) x.setAttribute('aria-pressed', String(x.dataset.area === b));
    const l = lesson();
    $('gkTitle').textContent = l ? `${l.k} – ${shortT(l)}` : id;
    $('gkFile').textContent = `befehle/bilder/${b}/${id}.svg`;
    $('gkAddr').innerHTML = addrList().map(t => `<option value="${esc(t)}">`).join('');
    try {
      const r = await fetch(fileUrl(b, id), { cache: 'no-cache' });
      if (r.ok) { const t = await r.text(); M = parseFile(t); savedText = fileText(M); has[b + '/' + id] = true; }
      else { M = emptyModel(l); savedText = fileText(M); has[b + '/' + id] = false; }
    } catch (e) { M = emptyModel(l); savedText = fileText(M); msgDlg('Grafik konnte nicht geladen werden', `<p>${esc(e.message || e)}</p>`); }
    dirty = false;
    renderList(); render(); requestAnimationFrame(fit);
    return true;
  }
  let serverOk = null;
  async function hasServer() {
    serverOk = false;
    if (/^https?:$/.test(location.protocol)) try { const r = await fetch('__pal/ping', { cache: 'no-store' }); serverOk = r.ok && !!(await r.json()).pal; } catch (e) { /* kein Server */ }
    $('gkWarn').hidden = serverOk; return serverOk;
  }
  async function save() {
    if (!M) return;
    if (!await hasServer()) return msgDlg('Speichern nicht möglich', '<p>Der lokale Server läuft nicht. Grafiken lassen sich nur speichern, wenn der Editor über <b>Lokal starten</b> geöffnet wurde. Mit „SVG herunterladen“ kannst du die Grafik als Datei sichern.</p>');
    const text = fileText(M);
    try { parseFile(text); } catch (e) { return msgDlg('Speichern nicht möglich', '<p>Die Grafik enthält ungültigen SVG-Code. Bitte die von Hand bearbeiteten Inhalte (Gruppe, Text mit tspan) prüfen: Jedes Element muss geschlossen sein.</p>'); }
    try {
      const r = await fetch(fileUrl(), { method: 'PUT', headers: { 'Content-Type': 'image/svg+xml' }, body: text });
      if (!r.ok) throw new Error(`Der lokale Server antwortet ${r.status} ${r.statusText}`);
      savedText = text; dirty = false; has[bereich + '/' + cmd] = true; renderList(); dirtyUI();
      msgDlg('Gespeichert', `<p>Gespeichert in <code>befehle/bilder/${bereich}/${esc(cmd)}.svg</code>.</p><p>Die Befehlsübersicht zeigt die Grafik nach dem Neuladen der Seite.</p>`);
    } catch (e) { msgDlg('Speichern nicht möglich', `<p>${esc(e.message || e)}</p>`); }
  }
  function dirtyUI() { $('gkSave').classList.toggle('dirty', dirty); $('gkUndo').disabled = !undo.length; $('gkRedo').disabled = !redo.length; }

  /* ---------- Bedienelemente verdrahten ---------- */
  function initPalette() {
    $('gkPal').innerHTML = PAL.map(([g, list], gi) => `<div class="gk-pg">${esc(g)}</div>${list.map(([n], i) => `<button type="button" class="gk-pb" data-pal="${gi}:${i}">${esc(n)}</button>`).join('')}`).join('')
      + `<div class="gk-pg">Zeichnen</div>${['vorschub', 'eilgang', 'kontur', 'kante'].map(a => `<button type="button" class="gk-pb" data-draw="${a}">✎ ${esc(ARTEN[a].n.replace(/ \(.*\)/, ''))} zeichnen</button>`).join('')}`;
    $('gkPal').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !M) return;
      if (b.dataset.pal) { const [gi, i] = b.dataset.pal.split(':').map(Number); add(PAL[gi][1][i][1]); }
      if (b.dataset.draw) startDraw(b.dataset.draw);
    });
  }
  let inited = false;
  function init() {
    if (inited) return; inited = true;
    $('gkDefs').insertAdjacentHTML('beforeend', DEFS.replace(/^<defs>\n?|<\/defs>$/g, ''));
    initPalette();
    const s = svg();
    s.addEventListener('pointerdown', onDown); s.addEventListener('pointermove', onMove); s.addEventListener('pointerup', onUp); s.addEventListener('pointercancel', onUp);
    s.addEventListener('wheel', onWheel, { passive: false });
    s.addEventListener('dblclick', e => {
      if (drawArt) return finishDraw();
      if (sel.length === 1 && items()[sel[0]].t === 'linie' && punktDbl(e)) return;
      const g = unter(e).closest('#gkItems [data-i]'); if (g) { const f = $('gkProps').querySelector('[data-k="text"], [data-k="p"], [data-inner]'); if (f) { f.focus(); f.select && f.select(); } }
    });
    new ResizeObserver(() => { setViewBox(); renderOverlay(); }).observe(s);
    $('gkProps').addEventListener('focusin', onPropFocus);
    $('gkProps').addEventListener('input', onPropInput);
    // nach dem Verlassen eines Feldes den gültigen Wert zeigen – erst danach, damit ein Klick auf einen Knopf noch ankommt
    $('gkProps').addEventListener('change', e => { const t = e.target; if (t.tagName === 'INPUT' && t.type !== 'checkbox') setTimeout(() => werteZeigen(t)); });
    $('gkProps').addEventListener('click', onPropClick);
    $('gkTabs').addEventListener('click', onTabs);
    $('gkList').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) open(bereich, b.dataset.id); });
    $('gkSearch').addEventListener('input', e => { q = e.target.value; renderList(); });
    $('gkArea').addEventListener('click', e => { const b = e.target.closest('[data-area]'); if (!b || b.dataset.area === bereich) return; bereich = b.dataset.area; for (const x of $('gkArea').querySelectorAll('[data-area]')) x.setAttribute('aria-pressed', String(x.dataset.area === bereich)); renderList(); scanFiles(); });
    $('gkZoomIn').addEventListener('click', () => zoomBy(1.25)); $('gkZoomOut').addEventListener('click', () => zoomBy(0.8)); $('gkFit').addEventListener('click', fit);
    $('gkGridOn').addEventListener('change', e => { gridOn = e.target.checked; render(); });
    $('gkSnapOn').addEventListener('change', e => { snapOn = e.target.checked; });
    $('gkGridSize').addEventListener('change', e => { GRID = Math.max(1, +e.target.value || 5); $('gkGridPat').setAttribute('width', GRID * 2); $('gkGridPat').setAttribute('height', GRID * 2); });
    $('gkUndo').addEventListener('click', doUndo); $('gkRedo').addEventListener('click', doRedo);
    $('gkSave').addEventListener('click', save);
    $('gkDownload').addEventListener('click', () => { if (M) download(`${cmd}.svg`, fileText(M)); });
    $('gkUpload').addEventListener('click', () => $('gkFileIn').click());
    $('gkFileIn').addEventListener('change', async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f || !M) return;
      try {
        const t = await f.text(), m = parseFile(t); drawUI(null); snapshot(); M = m; vi = 0; sel = []; changed(); fit();
        if (/<style[\s>]|<(linear|radial)Gradient/.test(t)) msgDlg('SVG geöffnet', '<p>Die Datei enthält CSS-Stile oder Farbverläufe. Diese übernimmt der Editor nicht. Farben bitte beim Element rechts neu einstellen.</p>');
      }
      catch (er) { msgDlg('Öffnen nicht möglich', `<p>„${esc(f.name)}“: ${esc(er.message)}</p>`); }
    });
    $('gkRevert').addEventListener('click', async () => { if (!cmd) return; if (dirty && !await confirmDlg('Änderungen verwerfen', 'Die Grafik wird neu aus der Datei geladen.', 'Verwerfen')) return; open(bereich, cmd, true); });
    $('gkNew').addEventListener('click', async () => { if (!M) return; if (items().length && !await confirmDlg('Leere Grafik', 'Alle Ansichten und Elemente dieser Grafik werden entfernt (rückgängig machbar).', 'Leeren')) return; snapshot(); M = emptyModel(lesson()); vi = 0; sel = []; changed(); fit(); });
    $('gkToCmd').addEventListener('click', () => { if (typeof BEDIT !== 'undefined' && cmd) BEDIT.show(bereich, cmd); });
    $('gkProps').addEventListener('click', e => { if (e.target.closest('#gkCodeBtn') && M) msgDlg('SVG-Datei', `<pre class="gk-pre">${esc(fileText(M))}</pre>`); });
    $('edInfo').addEventListener('click', () => {
      if (document.body.dataset.view !== 'grafik') return;
      msgDlg('Grafiken bearbeiten – so funktioniert es', `
        <p><b>Links</b> wählst du den Befehl (Fräsen oder Drehen). ✓ = es gibt schon eine Grafik, – = noch keine.</p>
        <p><b>Bausteine</b> (Spalte neben der Zeichenfläche) fügen fertige Teile ein: Werkstück im Schnitt, Tasche, Bohrung, Werkzeuge, Bahnen für Vorschub und Eilgang, Maße, Adressen, Punkte, Nullpunkt, Achsenkreuz. Mit „✎ … zeichnen“ klickst du eine Bahn Punkt für Punkt.</p>
        <p><b>Zeichenfläche:</b> anklicken wählt aus, Ziehen verschiebt. Die <b>eckigen Griffe</b> am Rahmen ändern die Größe jedes Elements, auch von Text, Symbolen und mehreren Elementen zusammen; Shift hält das Seitenverhältnis. Die <b>runden Griffe</b> ändern einzelne Punkte und Maße. Doppelklick auf eine Linie fügt einen Punkt ein, Doppelklick auf einen Punkt entfernt ihn. Shift+Klick oder Rahmen aufziehen wählt mehrere, Strg/⌘+Klick wählt das Element darunter. Raster und Fangen (an Punkten anderer Elemente) helfen beim genauen Zeichnen; Alt beim Ziehen schaltet das Fangen aus.</p>
        <p><b>Rechts</b> stehen die Einstellungen des gewählten Elements. Ohne Auswahl: Größe der Ansicht und die Prüfung, welche <b>Adressen</b> des Befehls in der Grafik vorkommen. Beschriftungen mit Adresse leuchten in der Befehlsübersicht auf, wenn man über die Adresse fährt.</p>
        <p><b>Ansichten:</b> Eine Grafik kann mehrere Ansichten untereinander haben, z. B. Draufsicht und Seitenansicht (Reiter oben, + fügt eine hinzu).</p>
        <p><b>Vorhandene Grafiken</b> öffnen sich als einzelne SVG-Elemente – alles lässt sich verschieben und ändern. Neu eingefügte Bausteine behalten ihre Einstellungen auch nach dem Speichern.</p>
        <p><b>Tasten:</b> Entf löscht, Strg+Z/Y rückgängig/wiederholen, Strg+D dupliziert, Strg+C/V kopieren/einfügen, Pfeiltasten verschieben (Shift = 10), Esc bricht das Ziehen ab, Strg+Mausrad zoomt, Leertaste+Ziehen verschiebt die Ansicht, Strg+S speichert.</p>
        <p><b>Speichern</b> schreibt <code>befehle/bilder/&lt;bereich&gt;/&lt;kennung&gt;.svg</code> über den lokalen Server (Lokal starten).</p>`);
    });
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', e => { if (e.code === 'Space') { space = false; $('gkCanvasWrap').classList.remove('pan'); } });
  }
  function zurueck(von, nach) { if (!von.length || drag) return; nach.push(state()); restore(von.pop()); nudgeT = 0; changed(); }
  const doUndo = () => (drawArt && drawPts.length ? drawBack() : zurueck(undo, redo)), doRedo = () => zurueck(redo, undo);
  function onKey(e) {
    if (document.body.dataset.view !== 'grafik' || !M) return;
    if (!$('edDlgBack').hidden) return;
    const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (mod && k === 's') { e.preventDefault(); save(); return; }
    if (typing) return;
    if (drag) { if (k === 'escape') abbrechen(); e.preventDefault(); return; }
    if (e.code === 'Space') { space = true; $('gkCanvasWrap').classList.add('pan'); e.preventDefault(); return; }
    if (mod && k === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); return; }
    if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); doRedo(); return; }
    if (mod && k === 'd') { e.preventDefault(); dup(); return; }
    if (mod && k === 'a') { e.preventDefault(); sel = items().map((_, i) => i); renderOverlay(); renderProps(); return; }
    if (mod && k === 'c') { if (sel.length) clip = sel.map(i => clone(items()[i])); return; }
    if (mod && k === 'v') { if (!clip) return; e.preventDefault(); snapshot(); const n = clip.map(c => { const o = clone(c); T[o.t].move(o, 10, 10); return o; }); items().push(...n); sel = n.map((_, j) => items().length - n.length + j); clip = n.map(clone); changed(); return; }
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); if (drawArt) { if (drawPts.length) drawBack(); } else del(); return; }
    if (k === 'escape') { if (drawArt) { drawUI(null); renderOverlay(); } else { sel = []; renderOverlay(); renderProps(); } return; }
    if (k === 'enter' && drawArt) { e.preventDefault(); finishDraw(); return; }
    const st = e.shiftKey ? 10 : 1;
    const mv = { arrowleft: [-st, 0], arrowright: [st, 0], arrowup: [0, -st], arrowdown: [0, st] }[k];
    if (mv && sel.length) { e.preventDefault(); nudge(...mv); }
  }

  /* ---------- Ansicht betreten ---------- */
  async function enter(b, id) {
    init();
    hasServer();
    if (b && id) await open(b, id);
    else if (!M) { renderList(); renderProps(); }
    renderList(); scanFiles();
    requestAnimationFrame(() => { setViewBox(); if (M) fit(); });
  }
  const summary = () => `Grafiken der Befehlsübersicht${dirty ? ' · nicht gespeichert' : ''}`;
  return { enter, open, summary, dirty: () => dirty, fileText: m => fileText(m), parseFile, T, PAL, faktoren };
})();
