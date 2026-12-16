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
  const fieldLbl = (t, f) => t.type === 'dovetail' && f === 'angle' ? ['Flankenwinkel', '°'] : (t.type === 'tslot' || t.type === 'dovetail') && f === 'lc' ? ['Schneidenbreite', 'mm'] : FIELD[f];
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
    dovetail: '<path d="M10 2h6v16h-6z" fill="currentColor"/><path d="M11 18h4v3h-4z" fill="currentColor"/><path d="M8 21h10l5 6H3z" fill="currentColor"/>'
  };
  const TYPE_SHORT = { flat: 'Schaft', face: 'Plan', ball: 'Radius', torus: 'Torus', drill: 'Bohrer', center: 'Anbohrer', chamfer: 'Fase', tap: 'Gewinde', thread: 'Gew.-Fräs.', reamer: 'Reibahle', tslot: 'T-Nut', dovetail: 'Schwalbe' };
  function rAngle(t) {
    if (t.type === 'ball') return 'R' + fmt(t.D / 2, 1).replace(',0', '');
    if (t.type === 'torus') return 'r' + fmt(t.rc, 1).replace(',0', '');
    if (t.type === 'drill' || t.type === 'center' || t.type === 'chamfer' || t.type === 'dovetail') return fmt(t.angle, 0) + '°';
    if (t.type === 'thread') return 'P' + fmt(PAL.threadPitch(t), 2).replace(/,?0+$/, '');
    return '–';
  }
  function toolSketch(t) {
    const P = PAL.toolOutline(t);
    const zH = P.find(p => p.part === 'holder').z, zTop = zH + 14;
    const rMax = Math.max(...P.filter(p => p.z <= zTop).map(p => p.r));
    const W = 240, H = 300, padT = 14, padB = 56;
    const s = Math.min((W / 2 - 46) / Math.max(rMax, 1), (H - padT - padB) / zTop);
    const cx = 92, X = r => cx + r * s, Y = z => H - padB - z * s;
    const pts = P.filter(p => p.z <= zTop + 1e-9).map(p => ({ ...p }));
    if (pts[pts.length - 1].z < zTop) pts.push({ r: pts[pts.length - 1].r, z: zTop, part: 'holder' });
    let d = '';
    pts.forEach((p, i) => { d += (i ? 'L' : 'M') + X(p.r).toFixed(1) + ' ' + Y(Math.min(p.z, zTop)).toFixed(1); });
    for (let i = pts.length - 1; i >= 0; i--) d += 'L' + X(-pts[i].r).toFixed(1) + ' ' + Y(Math.min(pts[i].z, zTop)).toFixed(1);
    const zc = P.find(p => p.part === 'shank').z;
    const rD = t.D / 2, lab = (x, y, s2, c, a = 'start') => `<text x="${x}" y="${y}" text-anchor="${a}" font-family="IBM Plex Mono" font-size="13" font-weight="600" fill="${c}">${s2}</text>`;
    const yDim = Y(0) + 22;
    const xr1 = X(rMax) + 16, xr2 = xr1 + 34;
    let ang = '';
    if (t.type === 'drill' || t.type === 'center' || t.type === 'chamfer') ang = lab(X(-rD) - 6, Y(0) - 2, fmt(t.angle, 0) + '°', '#1d4f86', 'end');
    if (t.type === 'torus') ang = lab(X(-rD) - 6, Y(0) - 2, 'r' + fmt(t.rc, 1), '#1d4f86', 'end');
    if (t.type === 'dovetail') ang = lab(X(-rD) - 6, Y(0) - 2, fmt(t.angle, 0) + '°', '#1d4f86', 'end');
    if (t.type === 'thread') ang = lab(X(-rD) - 6, Y(t.lc / 2), 'P' + fmt(PAL.threadPitch(t), 2).replace(/,?0+$/, ''), '#1d4f86', 'end');
    return `<svg role="img" aria-label="Skizze ${esc(t.name)}: Durchmesser ${fmt(t.D, 1)} mm, Schneidenlänge ${fmt(t.lc, 1)} mm, Auskraglänge ${fmt(t.L, 1)} mm" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <defs><clipPath id="tsClip"><rect x="0" y="${Y(zc)}" width="${W}" height="${H}"/></clipPath><clipPath id="tsHold"><rect x="0" y="0" width="${W}" height="${Y(zH)}"/></clipPath></defs>
      <path d="${d}Z" fill="#c7ccd3" stroke="#6f7a86"/>
      <path d="${d}Z" fill="#4d5560" clip-path="url(#tsHold)"/>
      <path d="${d}Z" fill="${toolColor(t)}" stroke="#5b4a3a" stroke-width=".8" clip-path="url(#tsClip)"/>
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
      $('tdTypes').innerHTML = `<select id="tdTypeSel" aria-label="Werkzeugart">` + Object.keys(TOOL_TYPES).map(k => `<option value="${k}"${k === t.type ? ' selected' : ''}>${esc(TOOL_TYPES[k].label)}</option>`).join('') + `</select>`;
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
