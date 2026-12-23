/* ===== Werkzeugtabelle: gemeinsam für Fräsen (js/sim/werkzeuge.js) und Drehen (js/dreh/werkzeuge.js) =====
   Tabelle, Detailfeld, Farbe, Anlegen, Kopieren, Löschen, Übernehmen. Änderungen wirken erst mit „Übernehmen“.
   Der Bereich beschreibt seine Werkzeuge mit art:
     laden() / sichern(D)   Werkzeuge als Liste mit nr, name, color … lesen bzw. übernehmen
     symbol(t), kurzart(t), werte(t)   Symbol, Bezeichnung und Zahlenspalten der Tabellenzeile
     titel(t), skizze(t), farbe(t), hinweis(t) → { text, warn }
     typ                    Name der Eigenschaft mit der Werkzeugart
     auswahl() → [[Gruppe, [[Schlüssel, Bezeichnung], …]], …], wechsel(t, neu)   Werkzeugart umstellen
     felder(t) → [[Schlüssel, Bezeichnung, Einheit, Wert], …], grenze(t, k, v)    Eingabefelder
     neu() → neues Werkzeug, werk()    Werkseinstellungen (Werkzeuge, Rohteil …) */
(globalThis.PALUI = globalThis.PALUI || {}).werkzeugtabelle = (UI, art) => {
  const { $, S } = UI, { esc, clone, SWATCHES, zahl } = PALUI.grund, spalten = $('toolTable').tHead.rows[0].cells.length;
  const TOOLED = {
    D: null, sel: 0, dirty: false,
    get t() { return this.D[this.sel]; },
    enter() { if (!this.dirty) this.D = art.laden(); this.sel = Math.min(this.sel, Math.max(0, this.D.length - 1)); this.render(); },
    render() { this.table(); this.detail(); UI.updateSetupKeys(); },
    table() {
      $('toolTable').tBodies[0].innerHTML = this.D.map((t, i) => `<tr class="${i === this.sel ? 'sel' : ''}" data-i="${i}" tabindex="0" aria-selected="${i === this.sel}">
        <td class="l tart"><svg width="16" height="19" viewBox="0 0 28 30" aria-hidden="true" style="color:${art.farbe(t)}">${art.symbol(t)}</svg>${esc(art.kurzart(t))}</td>
        <td class="l tn"><span class="tsw" style="background:${art.farbe(t)}"></span>T${t.nr}</td><td class="l ui">${esc(t.name || '')}</td>${art.werte(t).map(v => `<td>${v}</td>`).join('')}</tr>`).join('') ||
        `<tr><td colspan="${spalten}" class="l ui" style="color:var(--muted)">Keine Werkzeuge – mit „Neues Werkzeug“ anlegen.</td></tr>`;
      $('toolCount').textContent = `${this.D.length} Werkzeug${this.D.length === 1 ? '' : 'e'}`;
    },
    detail() {
      const t = this.t;
      if (!t) { for (const id of ['tdSketch', 'tdColor', 'tdTypes', 'tdFields', 'tdHint', 'tdState']) $(id).innerHTML = ''; $('tdTitle').textContent = 'Kein Werkzeug'; return; }
      this.kopf();
      $('tdState').textContent = this.dirty ? 'geändert – noch nicht übernommen' : 'wird bearbeitet';
      $('tdTypes').innerHTML = `<select id="tdTypeSel" aria-label="Werkzeugart">${art.auswahl().map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(([k, n]) => `<option value="${k}"${k === t[art.typ] ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}</select>`;
      const feld = ([k, lbl, unit, v], type = 'number') => `<label class="fld"><span class="lbl">${lbl}</span><span class="field"><input data-k="${k}" type="${type}" ${type === 'number' ? `step="any" min="0" inputmode="${S.ui.keysTools === false ? 'decimal' : 'none'}"` : 'maxlength="40"'} value="${esc(v ?? '')}">${unit ? `<em>${unit}</em>` : ''}</span></label>`;
      $('tdFields').innerHTML = feld(['nr', 'T-Nummer', '', t.nr]) + feld(['name', 'Name', '', t.name], 'text') + art.felder(t).map(f => feld(f)).join('');
      $('tdColor').innerHTML = `<div class="fld"><span class="lbl">Farbe in der Simulation</span><div class="colrow">${SWATCHES.map(c => `<button type="button" class="csw" data-col="${c}" style="background:${c}" aria-label="Farbe ${c}" aria-pressed="${art.farbe(t).toLowerCase() === c}"></button>`).join('')}</div></div>`;
      this.hint();
    },
    kopf() { const t = this.t; $('tdTitle').textContent = `T${t.nr} · ${art.titel(t)}`; $('tdSketch').innerHTML = art.skizze(t); },
    hint(msg) {
      const t = this.t; if (!t) return;
      const doppelt = this.D.filter(x => x.nr === t.nr).length > 1;
      const h = msg ? { text: msg, warn: true } : doppelt ? { text: `<b>T${t.nr}</b> ist doppelt vergeben – bitte eine andere Nummer eintragen, z. B. T${this.nextNr()}.`, warn: true } : art.hinweis(t);
      $('tdHint').className = 'hintbox tdhint' + (h.warn ? ' warn' : '');
      $('tdHint').innerHTML = (h.warn ? UI.ICON_WARN : UI.ICON_INFO) + `<span>${h.text}</span>`;
    },
    change() { this.dirty = true; $('tdState').textContent = 'geändert – noch nicht übernommen'; UI.updateSetupKeys(); },
    geaendert() { this.change(); this.table(); this.detail(); },
    apply() {
      if (!this.dirty) return true;
      const k = this.D.findIndex((x, i) => this.D.some((y, j) => j < i && y.nr === x.nr));
      if (k >= 0) {
        if (UI.screen !== 'tools') UI.show('tools');
        this.sel = k; this.render();
        this.hint(`T${this.D[k].nr} ist doppelt vergeben. Bitte eine andere Nummer eintragen, z. B. T${this.nextNr()} – erst dann kann übernommen werden.`);
        return false;
      }
      art.sichern(clone(this.D)); this.dirty = false; UI.saveState(); UI.interpret(); this.render();
      return true;
    },
    cancel() { this.dirty = false; this.enter(); },
    nextNr() { let n = 1; while (this.D.some(t => t.nr === n)) n++; return n; }
  };
  const waehle = i => { TOOLED.sel = i; TOOLED.table(); TOOLED.detail(); };
  $('toolTable').addEventListener('click', e => { const tr = e.target.closest('tr[data-i]'); if (tr) waehle(+tr.dataset.i); });
  $('toolTable').addEventListener('keydown', e => {
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || !TOOLED.D.length) return;
    e.preventDefault(); waehle(Math.max(0, Math.min(TOOLED.D.length - 1, TOOLED.sel + (e.key === 'ArrowDown' ? 1 : -1))));
    $('toolTable').querySelector(`tr[data-i="${TOOLED.sel}"]`).focus();
  });
  $('tdTypes').addEventListener('change', e => {
    const t = TOOLED.t; if (e.target.id !== 'tdTypeSel' || !t || t[art.typ] === e.target.value) return;
    art.wechsel(t, e.target.value); TOOLED.geaendert();
  });
  $('tdColor').addEventListener('click', e => { const b = e.target.closest('[data-col]'), t = TOOLED.t; if (!b || !t) return; t.color = b.dataset.col; TOOLED.geaendert(); });
  $('tdFields').addEventListener('input', e => {
    const k = e.target.dataset.k, t = TOOLED.t; if (!k || !t) return;
    if (k === 'name') t.name = e.target.value;
    else {
      const v = zahl(e.target.value); if (!Number.isFinite(v)) return;
      if (k === 'nr') {
        const nr = Math.max(1, Math.round(v)), anderes = TOOLED.D.find((x, i) => i !== TOOLED.sel && x.nr === nr);
        e.target.closest('.field').classList.toggle('bad', !!anderes);
        if (anderes) { TOOLED.hint(`T${nr} ist schon vergeben (${esc(anderes.name || '')}). Jede Werkzeugnummer darf nur einmal vorkommen – nächste freie Nummer: T${TOOLED.nextNr()}.`); return; }
        t.nr = nr;
      } else t[k] = art.grenze(t, k, v);
    }
    TOOLED.change(); TOOLED.table(); TOOLED.kopf(); TOOLED.hint();
  });
  $('tdFields').addEventListener('focusout', e => {
    const t = TOOLED.t; if (e.target.dataset.k !== 'nr' || !t) return;
    e.target.value = t.nr; e.target.closest('.field').classList.remove('bad'); TOOLED.hint();
  });
  const einfuegen = (t, i) => { TOOLED.D.splice(i, 0, { ...t, nr: TOOLED.nextNr() }); TOOLED.sel = i; TOOLED.geaendert(); };
  $('btnToolNew').addEventListener('click', () => einfuegen(art.neu(), TOOLED.D.length));
  $('btnToolCopy').addEventListener('click', () => { if (TOOLED.t) einfuegen(clone(TOOLED.t), TOOLED.sel + 1); });
  $('btnToolDel').addEventListener('click', e => {
    const t = TOOLED.t; if (!t) return;
    UI.armed(e.currentTarget, `T${t.nr} löschen?`, () => { TOOLED.D.splice(TOOLED.D.indexOf(t), 1); TOOLED.sel = Math.max(0, Math.min(TOOLED.sel, TOOLED.D.length - 1)); TOOLED.geaendert(); });
  });
  $('btnFactory').addEventListener('click', e => UI.armed(e.currentTarget, 'Alles zurücksetzen?', () => {
    TOOLED.dirty = false; UI.STOCKED.dirty = false; art.werk(); UI.saveState(); TOOLED.enter();
  }));
  return { TOOLED };
};
