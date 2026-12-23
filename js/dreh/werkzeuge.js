/* ===== CNC-Lab Drehen: Werkzeuge für die Werkzeugtabelle =====
   Felder, Symbole, Skizzen und Hinweise je Werkzeugart (Arten: DREH.TOOLTYPES in js/dreh/kern.js).
   Tabelle und Bedienung: js/sim/werkzeugtabelle.js (gemeinsam mit dem Fräsen). */
(globalThis.PALUI = globalThis.PALUI || {}).drehwerkzeuge = UI => {
  const { S, clone, esc, kurz } = UI, farbe = DVIEW.toolColor;
  const TT = t => DREH.TOOLTYPES[t.typ] || DREH.TOOLTYPES.cnmg;
  const ICONS = {
    ins: '<path d="M6 26L10 8l14-4-4 18z" fill="currentColor"/>',
    inner: '<path d="M2 14h16v6H2z" fill="currentColor" opacity=".6"/><path d="M18 22l2-12 6-2-2 12z" fill="currentColor"/>',
    groove: '<path d="M10 2h8v14h-8z" fill="currentColor" opacity=".6"/><path d="M11 16h6v12h-6z" fill="currentColor"/>',
    thread: '<path d="M6 4h16v12H6z" fill="currentColor" opacity=".6"/><path d="M8 16h12l-6 11z" fill="currentColor"/>',
    mill: '<path d="M2 9h9v12H2z" fill="currentColor" opacity=".6"/><path d="M11 10h15v10H11z" fill="currentColor"/><path d="M13 10l4 10M18 10l4 10" stroke="#fff" stroke-width="1.2"/>',
    drill: '<path d="M2 11h18v8H2z" fill="currentColor"/><path d="M20 11l6 4-6 4z" fill="currentColor"/><path d="M5 11l4 8M10 11l4 8M15 11l4 8" stroke="#fff" stroke-width="1"/>'
  };
  const iconOf = T => T.antr ? (T.w ? ICONS.drill : ICONS.mill) : T.bohr ? ICONS.drill : T.gew ? ICONS.thread : T.stech ? ICONS.groove : T.srk === 'innen' ? ICONS.inner : ICONS.ins;
  // Felder je Werkzeugart: [Schlüssel, Bezeichnung, Einheit, Vorgabe]
  function fieldsOf(t) {
    const T = TT(t);
    if (T.srk) return [['r', 'Eckenradius r', 'mm', T.r], ['k', 'Einstellwinkel κr', '°', T.k], ['ic', 'Plattengröße (Inkreis-Ø)', 'mm', T.ic]];
    if (T.stech) return [['b', 'Schneidenbreite b', 'mm', 3], ['r', 'Eckenradius r', 'mm', 0.2], ['H', 'max. Stechtiefe', 'mm', 14]];
    if (T.gew) return [['fl', 'Flankenwinkel', '°', 60]];
    if (T.antr) return [['d', 'Ø D', 'mm', T.d], ...(T.w ? [['angle', 'Spitzenwinkel', '°', T.w]] : []), ['L', 'Schneidenlänge', 'mm', Math.max(25, 3 * (+t.d || T.d))]];
    return [['d', 'Ø D', 'mm', 10], ['angle', 'Spitzenwinkel', '°', 118], ['L', 'Auskraglänge', 'mm', 60]];
  }
  function rAngle(t) {
    const T = TT(t);
    if (T.srk) return 'κ' + kurz(+t.k || T.k, 0) + '°';
    if (T.antr) return T.w ? kurz(+t.angle || T.w, 0) + '°' : '–';
    if (T.bohr) return kurz(+t.angle || 118, 0) + '°';
    if (T.gew) return kurz(+t.fl || 60, 0) + '°';
    return '–';
  }
  function toolSketch(t) {
    const T = TT(t), sh = DREH.toolShape(t), parts = DREH.holderParts(t), col = farbe(t);
    const near = parts.flatMap(p => p.poly).filter(p => Math.hypot(p.z, p.r) < (T.bohr || T.antr ? 80 : 40));
    const all = sh.concat(near, [{ z: 0, r: 0 }]);
    const z0 = Math.min(...all.map(p => p.z)) - 4, z1 = Math.max(...all.map(p => p.z)) + 4, r0 = Math.min(...all.map(p => p.r)) - 10, r1 = Math.max(...all.map(p => p.r)) + 4;
    const Wd = 214, Hd = 240, sc = Math.min(Wd / (z1 - z0), Hd / (r1 - r0)), ox = (Wd - (z1 - z0) * sc) / 2;
    const X = z => ox + (z - z0) * sc, Y = r => (r1 - r) * sc + (Hd - (r1 - r0) * sc) / 2;
    const pts = p => p.map(q => `${X(q.z).toFixed(1)},${Y(q.r).toFixed(1)}`).join(' ');
    const lab = (x, y, s2, a = 'start') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" font-family="IBM Plex Mono, Consolas, monospace" font-size="13" font-weight="600" fill="#1d4f86">${s2}</text>`;
    let o = `<svg role="img" aria-label="Skizze ${esc(t.name || T.name)}" width="${Wd}" height="${Hd}" viewBox="0 0 ${Wd} ${Hd}">
      <defs><clipPath id="tdClip"><rect width="${Wd}" height="${Hd}"/></clipPath></defs><g clip-path="url(#tdClip)">`;
    for (const p of parts) o += `<polygon points="${pts(p.poly)}" fill="${p.shank || p.bar ? '#4d5560' : '#6f7a86'}" stroke="#3d454f" stroke-width=".8"/>`;
    o += `<polygon points="${pts(sh)}" fill="${col}" stroke="#5b4a3a" stroke-width=".9"/></g>`;
    o += `<path d="M0 ${Y(0).toFixed(1)}H${Wd}M${X(0).toFixed(1)} 0V${Hd}" stroke="#1c232b" stroke-width=".7" stroke-dasharray="5 3"/>`;
    o += `<circle cx="${X(0).toFixed(1)}" cy="${Y(0).toFixed(1)}" r="3.5" fill="#e6474d"/>` + `<text x="${(X(0) - 6).toFixed(1)}" y="${(Y(0) + 15).toFixed(1)}" text-anchor="end" font-family="IBM Plex Sans, sans-serif" font-size="12" font-weight="700" fill="#e6474d">P</text>`;
    if (T.srk) o += lab(Wd - 6, Hd - 8, `κr ${kurz(+t.k || T.k, 0)}° · ε ${T.w}° · r${kurz(+t.r || 0, 1)}`, 'end');
    else if (T.stech) o += lab(Wd - 6, Hd - 8, `b ${kurz(+t.b || 3, 1)} · r${kurz(+t.r || 0, 1)}`, 'end');
    else if (T.gew) o += lab(Wd - 6, Hd - 8, `${kurz(+t.fl || 60, 0)}°`, 'end');
    else if (T.antr) o += lab(Wd - 6, Hd - 8, `Ø ${kurz(+t.d || T.d, 1)}`, 'end');
    else o += lab(Wd - 6, Hd - 8, `Ø ${kurz(+t.d || 10, 1)} · ${kurz(+t.angle || 118, 0)}°`, 'end');
    return o + '</svg>';
  }
  function hinweis(t) {
    const T = TT(t);
    if (T.srk) return `${T.name}. P ist die theoretische Schneidenspitze. Der Eckenradius r wird mit G41/G42 ausgeglichen; die letzten zwei Ziffern der Plattenbezeichnung nennen ihn in Zehntelmillimetern (…08 = r 0,8). Der Einstellwinkel κr ist durch den Halter festgelegt – über 90° kann das Werkzeug an Planschultern hochfahren.`;
    if (T.stech) return `${T.name}. P ist die Schneidenecke auf der Seite zum Futter${T.stech === 'axial' ? ' (unten)' : ''}. Die Schneidenbreite b muss zum Einstich passen; tiefer als die Stechtiefe kann die Klinge nicht eintauchen.`;
    if (T.gew) return `${T.name}. P ist die Spitze des Profils. Metrische Gewinde haben 60°, Whitworth-Rohrgewinde 55°. Drehzahl beim Gewinden mit G97 festhalten.`;
    if (T.antr) return `${T.name}. P ist die Werkzeugspitze auf der Achse. Das Werkzeug dreht sich selbst und arbeitet nur in den Ebenen G15 G17 (Stirnfläche) und G15 G19 (Mantelfläche); die Drehzahl S gilt dann für das Werkzeug.`;
    return 'Bohren auf der Drehmitte mit G84 (vorher G0 X0). Spitzenwinkel meist 118°; die Bohrtiefe bezieht sich auf die Bohrerspitze.';
  }
  const { TOOLED } = PALUI.werkzeugtabelle(UI, {
    typ: 'typ',
    laden: () => Object.entries(clone(S.tools)).map(([nr, t]) => ({ ...t, nr: +nr })).sort((a, b) => a.nr - b.nr),
    sichern(D) { S.tools = {}; for (const { nr, ...t } of D) S.tools[nr] = t; },
    symbol: t => iconOf(TT(t)),
    kurzart: t => TT(t).short,
    werte(t) { const T = TT(t); return [T.srk || T.stech ? kurz(+t.r || 0, 1) : '–', rAngle(t), T.stech ? kurz(+t.b || 3, 1) : T.bohr || T.antr ? 'Ø' + kurz(+t.d || T.d || 10, 1) : '–']; },
    titel: t => t.name || TT(t).def, skizze: toolSketch, farbe, hinweis: t => ({ text: esc(hinweis(t)), warn: false }),
    auswahl() { const g = new Map(); for (const [k, v] of Object.entries(DREH.TOOLTYPES)) { if (!g.has(v.grp)) g.set(v.grp, []); g.get(v.grp).push([k, v.name]); } return [...g]; },
    wechsel(t, neu) {
      const alt = TT(t), eigen = t.name && !t.name.startsWith(alt.def);
      t.typ = neu; const T = TT(t);
      for (const k of ['r', 'k', 'ic', 'b', 'H', 'fl', 'd', 'angle', 'L']) delete t[k];
      t.r = T.r; if (T.stech) t.b = 3; if (T.bohr) { t.d = 10; t.angle = 118; } if (T.antr) t.d = T.d;
      if (!eigen) t.name = T.def + (T.stech ? ' 3 mm' : T.bohr ? ' Ø10' : T.antr ? ` Ø${T.d}` : '');
    },
    felder: t => fieldsOf(t).map(f => [f[0], f[1], f[2], t[f[0]] !== undefined && t[f[0]] !== '' ? +t[f[0]] : f[3]]),
    grenze: (t, k, v) => Math.max(['b', 'd'].includes(k) ? 0.5 : 0, v),
    neu: () => ({ typ: 'cnmg', r: 0.8, name: 'CNMG 120408' }),
    werk() { Object.assign(S, clone({ tools: DREH.DEFAULT_TOOLS, stock: DVORGABE.stock, zero: DVORGABE.zero, wwp: DVORGABE.wwp })); UI.interpret(); }
  });
  return { TOOLED };
};
