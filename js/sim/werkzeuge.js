/* ===== Werkzeugtabelle =====
   Teil der Simulator-Oberfläche (oberflaeche.js). Gemeinsame Werte und Funktionen kommen über UI;
   „UI.name“ wird erst beim Zugriff gelesen (Werte, die sich ändern oder später entstehen). */
(globalThis.PALUI = globalThis.PALUI || {}).werkzeuge = UI => {
  const { $, ICON_INFO, ICON_WARN, S, SWATCHES, armed, clone, esc, fmt, interpret, keyBtn, saveState, show,
    toolColor, updateSetupKeys } = UI;
  /* ---------------- Werkzeugtabelle ---------------- */
  const FIELD = {
    D: ['Ø D', 'mm'], rc: ['Eckenradius r', 'mm'], angle: ['Spitzenwinkel', '°'], tipD: ['Spitzen-Ø', 'mm'],
    lc: ['Schneidenlänge', 'mm'], L: ['Auskraglänge', 'mm'], z: ['Schneiden z', ''],
    P: ['Steigung P', 'mm'], dn: ['Hals-Ø', 'mm'], ln: ['Halslänge', 'mm']
  };
  // Feldbezeichnungen, die je Werkzeugart anders heißen
  const FIELD_T = {
    dovetail: { angle: ['Flankenwinkel', '°'], lc: ['Schneidenbreite', 'mm'] },
    tslot: { lc: ['Schneidenbreite', 'mm'] },
    disc: { lc: ['Schneidenbreite', 'mm'] },
    taper: { D: ['Ø D an der Spitze', 'mm'], angle: ['Konuswinkel je Seite', '°'] },
    qround: { D: ['Ø D unten (Korrektur)', 'mm'], rc: ['Radius r', 'mm'] },
    engrave: { angle: ['Spitzenwinkel', '°'] },
    csink: { angle: ['Senkwinkel', '°'] },
    cbore: { D: ['Senk-Ø D', 'mm'], dn: ['Zapfen-Ø', 'mm'], ln: ['Zapfenlänge', 'mm'] },
    cdrill: { D: ['Senk-Ø D', 'mm'], dn: ['Bohrer-Ø d1', 'mm'], ln: ['Bohrerlänge', 'mm'], angle: ['Senkwinkel', '°'] },
    sdrill: { D: ['Ø D (Stufe)', 'mm'], dn: ['Ø vorne', 'mm'], ln: ['Länge vordere Stufe', 'mm'], angle: ['Stufenwinkel', '°'] },
    bore: { D: ['Ausdreh-Ø D', 'mm'], rc: ['Schneidenradius r', 'mm'] }
  };
  const fieldLbl = (t, f) => (FIELD_T[t.type] && FIELD_T[t.type][f]) || FIELD[f];
  const TYPE_ICON = {
    flat: '<rect x="8" y="2" width="10" height="26" fill="currentColor"/>',
    face: '<rect x="3" y="14" width="20" height="8" fill="currentColor"/><rect x="9" y="2" width="8" height="12" fill="currentColor"/>',
    ball: '<path d="M8 2h10v21a5 5 0 0 1-10 0z" fill="currentColor"/>',
    torus: '<path d="M6 2h14v20a4 4 0 0 1-4 4h-6a4 4 0 0 1-4-4z" fill="currentColor"/>',
    drill: '<path d="M8 2h10v19l-5 7-5-7z" fill="currentColor"/>',
    center: '<path d="M7 2h12v14l-6 11-6-11z" fill="currentColor"/>',
    chamfer: '<path d="M10 2h6v13h5l-6 10h-4L5 15h5z" fill="currentColor"/>',
    tap: '<path d="M9 2h8v24H9z" fill="currentColor"/><path d="M8 10h10M8 14h10M8 18h10M8 22h10" stroke="#fff" stroke-width="1.2"/>',
    thread: '<path d="M10 2h6v12h-6z" fill="currentColor"/><path d="M7 14h12l2 2-2 2 2 2-2 2 2 2-2 2H7l-2-2 2-2-2-2 2-2-2-2z" fill="currentColor"/>',
    reamer: '<path d="M9 2h8v23l-1 2h-6l-1-2z" fill="currentColor"/><path d="M11 9v16M15 9v16" stroke="#fff" stroke-width="1"/>',
    tslot: '<path d="M10 2h6v16h-6z" fill="currentColor"/><path d="M11 18h4v3h-4z" fill="currentColor"/><path d="M3 21h20v6H3z" fill="currentColor"/>',
    dovetail: '<path d="M10 2h6v16h-6z" fill="currentColor"/><path d="M11 18h4v3h-4z" fill="currentColor"/><path d="M8 21h10l5 6H3z" fill="currentColor"/>',
    slotdrill: '<rect x="9" y="2" width="8" height="26" fill="currentColor"/><path d="M13 12v16" stroke="#fff" stroke-width="1.2"/>',
    taper: '<path d="M6 2h14l-4 26h-6z" fill="currentColor"/>',
    qround: '<path d="M10 2h6v14h5v4a6 6 0 0 0-6 6v2h-4v-2a6 6 0 0 0-6-6v-4h5z" fill="currentColor"/>',
    engrave: '<path d="M10 2h6v16l-2.5 10h-1L10 18z" fill="currentColor"/>',
    disc: '<path d="M11 2h4v18h-4z" fill="currentColor"/><path d="M2 20h22v4H2z" fill="currentColor"/>',
    csink: '<path d="M10 2h6v12h5l-8 13-8-13h5z" fill="currentColor"/>',
    cbore: '<path d="M8 2h10v20H8z" fill="currentColor"/><path d="M11 22h4v6h-4z" fill="currentColor"/>',
    cdrill: '<path d="M8 2h10v14l-3 5v4l-2 3-2-3v-4l-3-5z" fill="currentColor"/>',
    sdrill: '<path d="M7 2h12v14l-3 2v6l-3 4-3-4v-6l-3-2z" fill="currentColor"/>',
    bore: '<path d="M10 2h6v20h-6z" fill="currentColor"/><path d="M16 20h5v4h-5z" fill="currentColor"/>'
  };
  // Gruppen im Auswahlfeld „Werkzeugart“
  const TYPE_GROUPS = [
    ['Schaft- und Planfräser', ['flat', 'slotdrill', 'face', 'ball', 'torus', 'taper']],
    ['Fasen, Kanten, Gravur', ['chamfer', 'qround', 'engrave']],
    ['Nutenfräser', ['tslot', 'disc', 'dovetail']],
    ['Bohren, Zentrieren, Senken', ['drill', 'sdrill', 'center', 'cdrill', 'csink', 'cbore']],
    ['Reiben, Ausdrehen', ['reamer', 'bore']],
    ['Gewinde', ['tap', 'thread']]
  ];
  const TYPE_SHORT = { flat: 'Schaft', face: 'Plan', ball: 'Radius', torus: 'Torus', drill: 'Bohrer', center: 'Anbohrer', chamfer: 'Fase', tap: 'Gewinde', thread: 'Gew.-Fräs.', reamer: 'Reibahle', tslot: 'T-Nut', dovetail: 'Schwalbe',
    slotdrill: 'Bohrnut', taper: 'Konisch', qround: 'Viertelkr.', engrave: 'Gravur', disc: 'Scheibe', csink: 'Senker', cbore: 'Flachsenk.', cdrill: 'Zentrier', sdrill: 'Stufe', bore: 'Ausdreh.' };
  function rAngle(t) {
    if (t.type === 'ball') return 'R' + fmt(t.D / 2, 1).replace(',0', '');
    if (t.type === 'torus' || t.type === 'qround' || t.type === 'bore') return 'r' + fmt(t.rc, 1).replace(',0', '');
    if (['drill', 'center', 'chamfer', 'dovetail', 'engrave', 'csink', 'cdrill', 'sdrill', 'taper'].includes(t.type)) return fmt(t.angle, t.type === 'taper' ? 1 : 0).replace(',0', '') + '°';
    if (t.type === 'thread') return 'P' + fmt(PAL.threadPitch(t), 2).replace(/,?0+$/, '');
    return '–';
  }
  /* Nur für die Skizze in der Werkzeugtabelle: Spannuten, Schneidplatten, Zähne (die Simulation bleibt unverändert).
     Rückgabe: cut = im Schneidteil abgeschnitten, over = darüber (z. B. Schneidplatte am Ausdrehkopf). */
  function toolDetail(t, P, X, Y, s) {
    const cut = P.filter(p => p.part === 'cut'), lc = cut[cut.length - 1].z, R0 = t.D / 2;
    const rAt = z => { for (let i = 1; i < cut.length; i++) { const a = cut[i - 1], b = cut[i]; if (z >= a.z - 1e-9 && z <= b.z + 1e-9) return b.z - a.z < 1e-9 ? Math.max(a.r, b.r) : a.r + (b.r - a.r) * (z - a.z) / (b.z - a.z); } return cut[cut.length - 1].r; };
    const rMx = Math.max(...cut.map(p => p.r)), nf = Math.max(1, Math.min(6, Math.round(t.z || 2)));
    const ty = PAL.baseType(t);
    let o = '', over = '';
    const line = (pts, w, c, op = 1) => { if (pts.length < 2) return ''; return `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('')}" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`; };
    // Spannut als Kurve auf der Mantelfläche: Winkel θ(z) = φ + z·k; sichtbar ist die Vorderseite (cos θ > 0)
    const flute = (phi, k, z0, z1) => {
      const segs = []; let cur = [];
      const n = Math.max(24, Math.ceil((z1 - z0) * s / 2));
      for (let i = 0; i <= n; i++) {
        const z = z0 + (z1 - z0) * i / n, th = phi + z * k;
        if (Math.cos(th) > 0.05) cur.push([X(rAt(z) * Math.sin(th)), Y(z)]); else if (cur.length) { segs.push(cur); cur = []; }
      }
      if (cur.length) segs.push(cur);
      for (const g of segs) { const w = Math.max(3, Math.min(9, 0.22 * R0 * s)); o += line(g, w, '#000', 0.38) + line(g.map(([x, y]) => [x - w * 0.35, y]), Math.max(1, w * 0.3), '#000', 0.35) + line(g.map(([x, y]) => [x + w * 0.55 + 0.6, y]), 1.3, '#fff', 0.7); }
    };
    const helix = ['flat', 'slotdrill', 'ball', 'torus', 'taper', 'drill', 'sdrill', 'cdrill'].includes(t.type) || ty === 'flat';
    const straight = ['reamer', 'tap', 'center', 'csink', 'chamfer', 'engrave', 'qround', 'thread', 'cbore', 'dovetail'].includes(t.type);
    const z0 = t.type === 'cbore' ? Math.max(t.ln || 0, 0.5) : 0;
    if (helix) {
      const k = Math.tan(30 * Math.PI / 180) / Math.max(rMx, 0.5);   // Drall 30°
      for (let f = 0; f < nf; f++) flute(2 * Math.PI * f / nf + 0.3, k, z0, lc);
      // Spitze beim Bohrer: Querschneide und Hauptschneiden
      if (['drill', 'sdrill', 'cdrill'].includes(t.type)) {
        const zt = cut[1] ? cut[1].z : 0, rt = cut[1] ? cut[1].r : R0;
        o += line([[X(-rt * 0.9), Y(zt * 0.9)], [X(0), Y(0)], [X(rt * 0.9), Y(zt * 0.9)]], 1.2, '#000', 0.35);
      }
    } else if (straight) {
      for (let f = 0; f < nf; f++) flute(2 * Math.PI * f / nf + 0.45, 0, z0, lc);
    }
    if (t.type === 'face') {
      // Wendeschneidplatten am Umfang
      const h = Math.min(lc * 0.85, 6), w = Math.min(R0 * 0.22, 6);
      for (let f = 0; f < Math.max(3, nf); f++) {
        const th = 2 * Math.PI * f / Math.max(3, nf) + 0.25; if (Math.cos(th) <= 0.1) continue;
        const xc = R0 * Math.sin(th), ww = w * Math.cos(th) * 0.9 + 1.5 / s;
        o += `<path d="M${X(xc - ww / 2)} ${Y(0.2)}L${X(xc + ww / 2)} ${Y(0.2)}L${X(xc + ww / 2 + 0.4)} ${Y(h)}L${X(xc - ww / 2 + 0.4)} ${Y(h)}Z" fill="#c9a227" stroke="#7a5f12" stroke-width=".8"/>`;
      }
    }
    if (t.type === 'tslot' || t.type === 'disc') {
      // Zähne am Umfang der Scheibe (am Rand dichter, weil schräg gesehen)
      const nz = Math.max(6, Math.round(t.z || 6) * 2);
      for (let f = 0; f < nz; f++) {
        const th = Math.PI * (f + 0.5) / nz - Math.PI / 2, x = R0 * Math.sin(th);
        o += line([[X(x), Y(0)], [X(x + Math.min(1.2, R0 * 0.05)), Y(lc)]], 1.1, '#000', 0.4);
      }
    }
    if (t.type === 'bore') {
      // Schneidplatte am Ausdrehkopf (rechts)
      const hH = cut[cut.length - 1].z, a = Math.min(hH * 0.8, 5);
      over += `<path d="M${X(R0)} ${Y(0.3)}L${X(R0 - a)} ${Y(0.3)}L${X(R0 - a * 0.4)} ${Y(Math.min(hH, a))}Z" fill="#c9a227" stroke="#7a5f12" stroke-width=".8"/>`;
      over += `<circle cx="${X(R0 - a * 0.55)}" cy="${Y(a * 0.35)}" r="1.4" fill="#5b4a12"/>`;
    }
    return { cut: o, over };
  }
  function toolSketch(t) {
    const P = PAL.toolOutline(t);
    const zH = P.find(p => p.part === 'holder').z, zTop = zH + 14;
    const rMax = Math.max(...P.filter(p => p.z <= zTop).map(p => p.r));
    const W = 240, H = 300, padT = 14, padB = 56;
    const s = Math.min((W / 2 - 46) / Math.max(rMax, 1), (H - padT - padB) / zTop);
    const cx = 92, X = r => cx + r * s, Y = z => H - padB - z * s;
    let pts = P.filter(p => p.z <= zTop + 1e-9).map(p => ({ ...p }));
    if (pts[pts.length - 1].z < zTop) pts.push({ r: pts[pts.length - 1].r, z: zTop, part: 'holder' });
    // nur in der Skizze: Gewindezähne am Gewindebohrer (Steigung nach Regelgewinde, mindestens 3 px je Zahn)
    if (t.type === 'tap') {
      const R0 = t.D / 2, c = Math.min(R0 * 0.25, 1.5), lcT = Math.max(t.lc, c + 1);
      const MP = [[3, 0.5], [4, 0.7], [5, 0.8], [6, 1], [8, 1.25], [10, 1.5], [12, 1.75], [16, 2], [20, 2.5], [24, 3], [30, 3.5]];
      let pitch = (MP.find(m => t.D <= m[0] + 0.01) || [0, 4])[1]; pitch = Math.max(pitch, 3 / s);
      const dep = Math.min(pitch * 0.55, R0 * 0.2), teeth = [];
      for (let z = c; z + pitch <= lcT + 1e-9; z += pitch) teeth.push({ r: R0 - dep, z, part: 'cut' }, { r: R0, z: z + pitch / 2, part: 'cut' });
      const iEnd = pts.findIndex(p => p.part === 'cut' && p.z >= lcT - 1e-9);
      const iStart = pts.findIndex(p => p.part === 'cut' && Math.abs(p.r - R0) < 1e-6);
      if (iStart > 0 && iEnd > iStart) pts = [...pts.slice(0, iStart), ...teeth, ...pts.slice(iEnd)];
    }
    let d = '';
    pts.forEach((p, i) => { d += (i ? 'L' : 'M') + X(p.r).toFixed(1) + ' ' + Y(Math.min(p.z, zTop)).toFixed(1); });
    for (let i = pts.length - 1; i >= 0; i--) d += 'L' + X(-pts[i].r).toFixed(1) + ' ' + Y(Math.min(pts[i].z, zTop)).toFixed(1);
    const zc = P.find(p => p.part === 'shank').z;
    const cutD = (() => { const c = pts.filter(p => p.part === 'cut'); let q = ''; c.forEach((p, i) => { q += (i ? 'L' : 'M') + X(p.r).toFixed(1) + ' ' + Y(p.z).toFixed(1); }); for (let i = c.length - 1; i >= 0; i--) q += 'L' + X(-c[i].r).toFixed(1) + ' ' + Y(c[i].z).toFixed(1); return q + 'Z'; })();
    const detail = toolDetail(t, P, X, Y, s);
    const rD = t.D / 2, lab = (x, y, s2, c, a = 'start') => `<text x="${x}" y="${y}" text-anchor="${a}" font-family="IBM Plex Mono" font-size="13" font-weight="600" fill="${c}">${s2}</text>`;
    const yDim = Y(0) + 22;
    const xr1 = X(rMax) + 16, xr2 = xr1 + 34;
    let ang = '';
    if (['drill', 'center', 'chamfer', 'engrave', 'csink', 'cdrill', 'sdrill'].includes(t.type)) ang = lab(X(-rD) - 6, Y(0) - 2, fmt(t.angle, 0) + '°', '#1d4f86', 'end');
    if (t.type === 'taper') ang = lab(X(-rD) - 6, Y(t.lc / 2), fmt(t.angle, 1).replace(',0', '') + '°', '#1d4f86', 'end');
    if (t.type === 'qround' || t.type === 'bore') ang = lab(X(-rD) - 6, Y(0) - 2, 'r' + fmt(t.rc, 1), '#1d4f86', 'end');
    if (t.type === 'torus') ang = lab(X(-rD) - 6, Y(0) - 2, 'r' + fmt(t.rc, 1), '#1d4f86', 'end');
    if (t.type === 'dovetail') ang = lab(X(-rD) - 6, Y(0) - 2, fmt(t.angle, 0) + '°', '#1d4f86', 'end');
    if (t.type === 'thread') ang = lab(X(-rD) - 6, Y(t.lc / 2), 'P' + fmt(PAL.threadPitch(t), 2).replace(/,?0+$/, ''), '#1d4f86', 'end');
    return `<svg role="img" aria-label="Skizze ${esc(t.name)}: Durchmesser ${fmt(t.D, 1)} mm, Schneidenlänge ${fmt(t.lc, 1)} mm, Auskraglänge ${fmt(t.L, 1)} mm" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <defs><linearGradient id="tsShade" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".32" stop-color="#fff" stop-opacity=".3"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
      <clipPath id="tsClip"><rect x="0" y="${Y(zc)}" width="${W}" height="${H}"/></clipPath><clipPath id="tsHold"><rect x="0" y="0" width="${W}" height="${Y(zH)}"/></clipPath></defs>
      <path d="${d}Z" fill="#c7ccd3" stroke="#6f7a86"/>
      <path d="${d}Z" fill="#4d5560" clip-path="url(#tsHold)"/>
      <path d="${d}Z" fill="${toolColor(t)}" stroke="#5b4a3a" stroke-width=".8" clip-path="url(#tsClip)"/>
      <clipPath id="tsCut"><path d="${cutD}"/></clipPath>
      <g clip-path="url(#tsCut)">${detail.cut}</g>${detail.over}
      <path d="${d}Z" fill="url(#tsShade)" stroke="none" pointer-events="none"/>
      <path d="${d}Z" fill="none" stroke="#3d454f" stroke-width=".9"/>
      <path d="M${cx} ${padT - 6}V${Y(0) + 8}" stroke="#1c232b" stroke-width=".8" stroke-dasharray="5 3"/>
      <path d="M${X(-rD)} ${yDim}H${X(rD)}M${X(-rD)} ${yDim - 6}v12M${X(rD)} ${yDim - 6}v12" stroke="#058b8c" stroke-width="2"/>
      ${lab(cx, yDim + 22, 'Ø ' + fmt(t.D, 1).replace(',0', ''), '#046b6c', 'middle')}
      <path d="M${xr1} ${Y(0)}V${Y(t.lc)}M${xr1 - 6} ${Y(0)}h12M${xr1 - 6} ${Y(t.lc)}h12" stroke="#1d4f86" stroke-width="1.5"/>
      ${lab(xr1 + 5, (Y(0) + Y(t.lc)) / 2 + 4, fmt(t.lc, 1).replace(',0', ''), '#1d4f86')}
      <path d="M${xr2} ${Y(0)}V${Y(zH)}M${xr2 - 6} ${Y(0)}h12M${xr2 - 6} ${Y(zH)}h12" stroke="#1d4f86" stroke-width="1.5"/>
      ${lab(xr2 + 5, (Y(0) + Y(zH)) / 2 + 4, fmt(t.L, 1).replace(',0', ''), '#1d4f86')}
      ${ang}
    </svg>`;
  }
  const TOOLED = {
    D: null, sel: 0, dirty: false, lastField: null,
    enter() { if (!this.dirty) this.D = clone(S.tools); this.sel = Math.min(this.sel, Math.max(0, this.D.length - 1)); this.render(); },
    render() { this.table(); this.detail(); updateSetupKeys(); },
    table() {
      const tb = $('toolTable').tBodies[0];
      tb.innerHTML = this.D.map((t, i) => `<tr class="${i === this.sel ? 'sel' : ''}" data-i="${i}" tabindex="0" aria-selected="${i === this.sel}">
        <td class="l tart"><svg width="16" height="19" viewBox="0 0 26 30" aria-hidden="true" style="color:${toolColor(t)}">${TYPE_ICON[t.type] || ''}</svg>${esc((TOOL_TYPES[t.type] || {}).label || t.type).replace(' (Kugel)', '')}</td>
        <td class="l tn"><span class="tsw" style="background:${toolColor(t)}"></span>T${t.nr}</td><td class="l ui">${esc(t.name)}</td>
        <td>${fmt(t.D, 1)}</td><td>${rAngle(t)}</td><td>${fmt(t.lc, 0)}</td><td>${fmt(t.L, 0)}</td><td>${fmt(t.z, 0)}</td></tr>`).join('') ||
        '<tr><td colspan="8" class="l ui" style="color:var(--muted)">Keine Werkzeuge – mit „Neues Werkzeug“ anlegen.</td></tr>';
      $('toolCount').textContent = `${this.D.length} Werkzeug${this.D.length === 1 ? '' : 'e'}`;
    },
    detail() {
      const t = this.D[this.sel];
      if (!t) { $('tdTitle').textContent = 'Kein Werkzeug'; $('tdSketch').innerHTML = ''; $('tdColor').innerHTML = ''; $('tdTypes').innerHTML = ''; $('tdFields').innerHTML = ''; $('tdHint').innerHTML = ''; return; }
      $('tdTitle').textContent = `T${t.nr} · ${t.name}`;
      $('tdState').textContent = this.dirty ? 'geändert – noch nicht übernommen' : 'wird bearbeitet';
      $('tdSketch').innerHTML = toolSketch(t);
      const opt = k => `<option value="${k}"${k === t.type ? ' selected' : ''}>${esc(TOOL_TYPES[k].label)}</option>`;
      const inGrp = new Set(TYPE_GROUPS.flatMap(g => g[1]));
      const rest = Object.keys(TOOL_TYPES).filter(k => !inGrp.has(k));
      $('tdTypes').innerHTML = `<select id="tdTypeSel" aria-label="Werkzeugart">` +
        TYPE_GROUPS.map(([lbl, ks]) => `<optgroup label="${esc(lbl)}">${ks.filter(k => TOOL_TYPES[k]).map(opt).join('')}</optgroup>`).join('') +
        (rest.length ? `<optgroup label="Weitere">${rest.map(opt).join('')}</optgroup>` : '') + `</select>`;
      const fld = (k, lbl, unit, val, type = 'number', extra = '') => `<label class="fld"${extra}><span class="lbl">${lbl}</span><span class="field"><input data-k="${k}" type="${type}" ${type === 'number' ? `step="any" min="0" inputmode="${S.ui.keysTools === false ? 'decimal' : 'none'}"` : ''} value="${esc(val)}">${unit ? `<em>${unit}</em>` : ''}</span></label>`;
      $('tdFields').innerHTML = fld('nr', 'T-Nummer', '', t.nr) + fld('name', 'Name', '', t.name, 'text') +
        TOOL_TYPES[t.type].fields.map(f => fld(f, fieldLbl(t, f)[0], fieldLbl(t, f)[1], t[f] ?? '')).join('');
      $('tdColor').innerHTML = `<div class="fld"><span class="lbl">Farbe in der Simulation</span><div class="colrow">` +
        SWATCHES.map(c => `<button type="button" class="csw" data-col="${c}" style="background:${c}" aria-label="Farbe ${c}" aria-pressed="${toolColor(t).toLowerCase() === c}"></button>`).join('') +
        `</div></div>`;
      this.hint();
    },
    hint(msg) {
      const t = this.D[this.sel]; if (!t) return;
      let txt = '', warn = false;
      if (msg) { const h = $('tdHint'); h.className = 'hintbox warn'; h.innerHTML = ICON_WARN + `<span>${msg}</span>`; return; }
      const dup = this.D.filter(x => x.nr === t.nr).length > 1;
      if (dup) { txt = `<b>T${t.nr}</b> ist doppelt vergeben – im Programm wird das erste Werkzeug mit dieser Nummer verwendet.`; warn = true; }
      else if (t.type === 'chamfer') {
        const need = (t.D - t.tipD) / 2 / Math.tan((t.angle / 2) * Math.PI / 180);
        txt = `<b>Ø D</b> ist der größte Durchmesser der Fase. Die Schneidenlänge muss mindestens ${fmt(need, 1)} mm betragen.`;
        warn = t.lc < need - 1e-6;
      } else if (t.type === 'torus') { txt = `Der Eckenradius r muss kleiner als D/2 = ${fmt(t.D / 2, 1)} mm sein.`; warn = !(t.rc < t.D / 2); }
      else if (t.type === 'ball') txt = `Kugelradius = D/2 = ${fmt(t.D / 2, 2)} mm. Die Werkzeugspitze ist der unterste Punkt der Kugel.`;
      else if (t.type === 'drill') txt = 'Spitzenwinkel meist 118°. Die Bohrtiefe im Zyklus bezieht sich auf die Bohrerspitze.';
      else if (t.type === 'center') txt = 'NC-Anbohrer mit 90° Spitzenwinkel zentriert und fast zugleich an (Bohrungsdurchmesser + Fase).';
      else if (t.type === 'tap') txt = 'Gewindebohren mit G84; F ist dort die Steigung in mm/U (M8: F1.25). Vorher mit Ø6,8 vorbohren.';
      else if (t.type === 'thread') txt = `Gewindefräsen mit G88: Die Steigung D im Zyklus muss zur Steigung P des Fräsers (${fmt(PAL.threadPitch(t), 2)} mm) passen. Ø D des Fräsers muss kleiner als das Kernloch sein.`;
      else if (t.type === 'reamer') txt = 'Reiben mit G81 nach dem Vorbohren (z. B. Ø7,8 für H7 Ø8). Geringe Drehzahl, großer Vorschub, Aufmaß etwa 0,2 mm.';
      else if (t.type === 'tslot') { txt = `T-Nutenfräser: erst die Nut mit dem Schaftfräser (Breite ≥ Hals-Ø ${fmt(t.dn || 0, 1)}), dann seitlich in Nuttiefe einfahren – nicht senkrecht eintauchen.`; warn = !(t.dn < t.D); }
      else if (t.type === 'dovetail') { txt = 'Schwalbenschwanzfräser: Nut vorher mit dem Schaftfräser vorarbeiten, dann in Tiefe seitlich einfahren. Der Flankenwinkel ist meist 45° oder 60°.'; warn = !(t.dn < t.D); }
      else if (t.type === 'slotdrill') txt = 'Bohrnutenfräser (Zweischneider) schneiden über die Mitte und dürfen senkrecht eintauchen – gut für Nuten und Langlöcher aus dem Vollen.';
      else if (t.type === 'taper') { txt = `Konischer Schaftfräser für Formschrägen: Ø D ist der Durchmesser an der Spitze (gilt für die Radiuskorrektur), nach oben wird er je Seite um den Konuswinkel breiter (oben Ø ${fmt(PAL.cutR(t) * 2, 1)} mm).`; warn = !(t.angle > 0 && t.angle <= 30); }
      else if (t.type === 'qround') { txt = `Viertelkreisfräser zum Verrunden von Außenkanten: Ø D ist der untere Durchmesser (für G41/G42). Für eine Rundung r ${fmt(t.rc, 1)} die Spitze auf Z−${fmt(t.rc, 1)} unter die Kante stellen. Außen-Ø ${fmt(PAL.cutR(t) * 2, 1)} mm.`; warn = !(t.rc > 0 && t.lc >= t.rc); }
      else if (t.type === 'engrave') { txt = 'Gravierfräser mit kleiner Spitze für Schriften und feine Linien. Die Linienbreite ergibt sich aus Spitzen-Ø, Winkel und Tiefe.'; warn = !(t.tipD < t.D); }
      else if (t.type === 'disc') { txt = `Scheibenfräser für schmale seitliche Nuten: seitlich in Nuttiefe einfahren. Die Schneidenbreite ist die Nutbreite, Hals-Ø ${fmt(t.dn || 0, 1)} mm.`; warn = !(t.dn < t.D); }
      else if (t.type === 'csink') txt = 'Kegelsenker für Senkschrauben (meist 90°): nach dem Bohren mit G81 so tief senken, bis der Senk-Ø an der Oberfläche erreicht ist.';
      else if (t.type === 'cbore') { txt = `Flachsenker für Zylinderschrauben: Der Zapfen (Ø ${fmt(t.dn || 0, 1)} mm) führt im vorgebohrten Loch – Loch-Ø etwas größer als der Zapfen. Senken mit G81.`; warn = !(t.dn < t.D); }
      else if (t.type === 'cdrill') { txt = 'Zentrierbohrer DIN 333: kleiner Bohrer (d1) mit 60°-Senkung – zum Zentrieren vor dem Bohren, mit G81 und geringer Tiefe.'; warn = !(t.dn < t.D); }
      else if (t.type === 'sdrill') { txt = 'Stufenbohrer: bohrt den kleinen Ø und den großen Ø in einem Arbeitsgang (z. B. Kernloch und Senkung). Bohren mit G81.'; warn = !(t.dn < t.D); }
      else if (t.type === 'bore') txt = 'Ausdrehwerkzeug (Bohrstange / Feinbohrkopf) für genaue Bohrungen mit G86 nach dem Vorbohren. Ø D auf das Fertigmaß einstellen.';
      else txt = 'Die Schneidenlänge begrenzt die Zustelltiefe. Taucht der Schaft ins Material, meldet die Simulation eine Kollision.';
      const h = $('tdHint');
      h.className = 'hintbox' + (warn ? ' warn' : '');
      h.innerHTML = (warn ? ICON_WARN : ICON_INFO) + `<span>${txt}</span>`;
    },
    change() { this.dirty = true; $('tdState').textContent = 'geändert – noch nicht übernommen'; updateSetupKeys(); },
    apply() {
      if (!this.dirty) return false;
      const dup = this.D.findIndex((x, i) => this.D.some((y, j) => j < i && y.nr === x.nr));
      if (dup >= 0) {
        if (UI.screen !== 'tools') show('tools');
        this.sel = dup; this.render();
        this.hint(`T${this.D[dup].nr} ist doppelt vergeben. Bitte eine andere Nummer eintragen, z. B. T${this.nextNr()} – erst dann kann übernommen werden.`);
        return false;
      }
      S.tools = clone(this.D); this.dirty = false; saveState(); interpret(); this.render();
      return true;
    },
    cancel() { this.D = clone(S.tools); this.dirty = false; this.sel = Math.min(this.sel, Math.max(0, this.D.length - 1)); this.render(); },
    nextNr() { return Math.max(0, ...this.D.map(t => t.nr)) + 1; }
  };
  $('toolTable').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-i]'); if (!tr) return;
    TOOLED.sel = +tr.dataset.i; TOOLED.table(); TOOLED.detail();
  });
  $('toolTable').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); TOOLED.sel = Math.max(0, Math.min(TOOLED.D.length - 1, TOOLED.sel + (e.key === 'ArrowDown' ? 1 : -1)));
      TOOLED.table(); TOOLED.detail(); $('toolTable').querySelector(`tr[data-i="${TOOLED.sel}"]`).focus();
    }
  });
  $('tdTypes').addEventListener('change', e => {
    if (e.target.id !== 'tdTypeSel') return;
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    const old = t.type; t.type = e.target.value;
    if (t.name === TOOL_TYPES[old].label || t.name.startsWith(TOOL_TYPES[old].label.split(' ')[0])) t.name = TOOL_TYPES[t.type].label.replace(' (Kugel)', '');
    if (t.type === 'chamfer' && !(t.angle > 0 && t.angle < 180)) t.angle = 90;
    if (t.type === 'center') t.angle = 90;
    if (t.type === 'drill' && !(t.angle > 0)) t.angle = 118;
    if (t.type === 'drill' && old !== 'drill') t.angle = 118;
    if (t.type === 'chamfer' && t.lc < (t.D / 2 - t.tipD / 2)) t.lc = Math.ceil(t.D / 2);
    if (t.type === 'ball') t.rc = t.D / 2;
    if (t.type === 'torus' && !(t.rc > 0 && t.rc < t.D / 2)) t.rc = Math.min(2, t.D / 4);
    if (t.type === 'thread' && !(t.P > 0)) t.P = PAL.threadPitch(t);
    if ((t.type === 'tslot' || t.type === 'dovetail') && !(t.dn > 0 && t.dn < t.D)) t.dn = Math.round(t.D * 0.4 * 10) / 10;
    if ((t.type === 'tslot' || t.type === 'dovetail') && !(t.ln > 0)) t.ln = t.type === 'tslot' ? 12 : 8;
    if (t.type === 'dovetail' && old !== 'dovetail') t.angle = 60;
    if ((t.type === 'tslot' || t.type === 'dovetail') && old !== t.type) t.lc = Math.min(t.lc, Math.max(4, Math.round(t.D * 0.3)));
    if (t.type === 'reamer' && old !== 'reamer') t.z = 6;
    // Startwerte der neuen Werkzeugarten
    if (old !== t.type) {
      const STARTW = {
        slotdrill: { z: 2 }, taper: { D: 6, angle: 3, lc: 20, z: 3 }, qround: { D: 8, rc: 3, lc: 6, z: 3 },
        engrave: { D: 6, tipD: 0.2, angle: 60, lc: 6, z: 1 }, disc: { D: 40, lc: 3, dn: 16, ln: 15, z: 12 },
        csink: { D: 16, angle: 90, lc: 10, z: 3 }, cbore: { D: 11, dn: 6.6, ln: 4, lc: 8, z: 3 },
        cdrill: { D: 6.3, dn: 2.5, ln: 3, angle: 60, lc: 10, z: 2 }, sdrill: { D: 10, dn: 6.8, ln: 12, angle: 90, lc: 40, z: 2 },
        bore: { D: 20, rc: 0.4, lc: 30, z: 1 }
      }[t.type];
      if (STARTW) Object.assign(t, STARTW);
    }
    TOOLED.change(); TOOLED.table(); TOOLED.detail();
  });
  $('tdFields').addEventListener('focusin', e => { if (e.target.dataset.k) TOOLED.lastField = e.target; });
  $('tdFields').addEventListener('focusout', e => {
    if (e.target.dataset.k !== 'nr') return;
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    e.target.value = t.nr; e.target.closest('.field').classList.remove('bad'); TOOLED.hint();
  });
  $('tdColor').addEventListener('click', e => {
    const b = e.target.closest('[data-col]'); if (!b) return;
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    t.color = b.dataset.col; TOOLED.change(); TOOLED.table(); TOOLED.render();
  });
  $('tdFields').addEventListener('input', e => {
    const k = e.target.dataset.k; if (!k) return;
    const t = TOOLED.D[TOOLED.sel];
    if (k === 'name') t.name = e.target.value;
    else {
      const v = parseFloat(String(e.target.value).replace(',', '.'));
      if (!Number.isFinite(v)) return;
      if (k === 'nr') {
        const nr = Math.max(1, Math.round(v));
        const other = TOOLED.D.find((x, i) => i !== TOOLED.sel && x.nr === nr);
        e.target.closest('.field').classList.toggle('bad', !!other);
        if (other) { TOOLED.hint(`T${nr} ist schon vergeben (${esc(other.name)}). Jede Werkzeugnummer darf nur einmal vorkommen – nächste freie Nummer: T${TOOLED.nextNr()}.`); return; }
        t.nr = nr;
      }
      else t[k] = Math.max(k === 'D' ? 0.1 : 0, v);
      if (k === 'D' && t.type === 'ball') t.rc = t.D / 2;
    }
    TOOLED.change(); TOOLED.table();
    $('tdTitle').textContent = `T${t.nr} · ${t.name}`;
    $('tdSketch').innerHTML = toolSketch(t); TOOLED.hint();
  });
  $('btnToolNew').addEventListener('click', () => {
    TOOLED.D.push({ nr: TOOLED.nextNr(), name: 'Schaftfräser', type: 'flat', D: 8, rc: 0, angle: 118, tipD: 0, lc: 20, L: 55, z: 3 });
    TOOLED.sel = TOOLED.D.length - 1; TOOLED.change(); TOOLED.render();
  });
  $('btnToolCopy').addEventListener('click', () => {
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    TOOLED.D.splice(TOOLED.sel + 1, 0, { ...clone(t), nr: TOOLED.nextNr() });
    TOOLED.sel++; TOOLED.change(); TOOLED.render();
  });
  $('btnToolDel').addEventListener('click', e => {
    const t = TOOLED.D[TOOLED.sel]; if (!t) return;
    armed(e.currentTarget, `T${t.nr} löschen?`, () => {
      TOOLED.D.splice(TOOLED.sel, 1); TOOLED.sel = Math.max(0, Math.min(TOOLED.sel, TOOLED.D.length - 1)); TOOLED.change(); TOOLED.render();
    });
  });
  $('btnFactory').addEventListener('click', e => armed(e.currentTarget, 'Alles zurücksetzen?', () => {
    const d = clone(DEFAULTS); S.stock = d.stock; S.zero = d.zero; S.machine = d.machine; S.tools = d.tools;
    TOOLED.dirty = false; UI.STOCKED.dirty = false; saveState(); UI.applyMat(); interpret(true); UI.GFX.fit(true); TOOLED.enter();
  }));
  const KP = ['7', '8', '9', '⌫', '4', '5', '6', '−', '1', '2', '3', '.', '0', 'C'];
  $('kpTools').innerHTML = KP.map(k => keyBtn(k, 'kn')).join('') + '<button class="key kgo wide" type="button" data-key="next">Wert übernehmen</button>';
  $('kpTools').addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.target.closest('.key')) e.preventDefault(); });   // nur Maus: Fokus halten; Touch darf scrollen
  $('kpTools').addEventListener('click', e => {
    const b = e.target.closest('[data-key]'); if (!b) return;
    const el = TOOLED.lastField && document.body.contains(TOOLED.lastField) ? TOOLED.lastField : $('tdFields').querySelector('input[data-k="D"]') || $('tdFields').querySelector('input');
    if (!el) return;
    const k = b.dataset.key;
    if (k === 'next') {
      const all = [...$('tdFields').querySelectorAll('input')], i = all.indexOf(el);
      const nx = all[(i + 1) % all.length]; nx.focus(); nx.select && nx.select(); TOOLED.lastField = nx; return;
    }
    el.focus();
    let v = String(el.value);
    if (k === 'C') v = '';
    else if (k === '⌫') v = v.slice(0, -1);
    else if (k === '−') v = v.startsWith('-') ? v.slice(1) : '-' + v;
    else v += k;
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });

  return { TOOLED };
};
