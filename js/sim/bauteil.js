/* ===== Fertiges Bauteil: Leiste „Bauteil herausnehmen“, STL speichern, Messen – gemeinsam für Fräsen und Drehen =====
   Die Ansicht des Bereichs (js/sim/ansicht3d.js, js/dreh/app.js) nimmt das Bauteil heraus und meldet angetippte Punkte.
   o.project(p)   Bildschirmlage eines Messpunkts [x, y] oder null
   o.werte(P)     Inhalt des Messfensters zu den Punkten P (1 oder 2): { zeilen: [[Name, Wert]], punkte: [Text je Punkt] }
   o.flaeche      Element, das beim Messen den Fadenkreuz-Zeiger bekommt, o.umschalten(an) – optional */
(globalThis.PALUI = globalThis.PALUI || {}).bauteil = (UI, o) => {
  const { $, SIM } = UI, box = $('measBox'), svg = $('measSvg');
  const M = { an: false, pts: [] };
  const setze = (el, h) => { if (el._h !== h) { el.innerHTML = h; el._h = h; } };
  function zeichnen() {
    if (!M.an) { setze(svg, ''); box.hidden = true; return; }
    const P = M.pts, sp = P.map(o.project);
    setze(svg, (sp.length === 2 && sp[0] && sp[1] ? `<line x1="${sp[0][0]}" y1="${sp[0][1]}" x2="${sp[1][0]}" y2="${sp[1][1]}" class="ml"/>` : '') +
      sp.map((q, i) => (q ? `<circle cx="${q[0]}" cy="${q[1]}" r="5" class="mp"/><text x="${q[0] + 8}" y="${q[1] - 8}" class="mt">${i + 1}</text>` : '')).join(''));
    const w = P.length ? o.werte(P) : null;
    setze(box, '<div class="mh">Messen</div>' + (!w ? '<div class="mi">Punkt 1 am Werkstück antippen</div>'
      : (w.zeilen.length ? `<div class="mg">${w.zeilen.map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div>` : '') +
        `<div class="mi">${w.punkte.map((t, i) => `${i + 1}: ${t}`).join('<br>')}</div><div class="mi${P.length > 1 ? ' dim' : ''}">${P.length > 1 ? 'Werkstückkoordinaten · neuer Punkt beginnt neu' : 'Punkt 2 antippen'}</div>`) +
      '<button type="button" class="mx" data-m="off" aria-label="Messen beenden">✕</button>');
    box.hidden = false;
  }
  function messen(an) {
    if (an === M.an && !an) return;
    M.an = an; M.pts = [];
    $('btnMeasure').setAttribute('aria-pressed', String(an));
    o.flaeche().classList.toggle('measuring', an);
    if (o.umschalten) o.umschalten(an);
    zeichnen(); UI.GFX.dirty = true;
  }
  function punkt(p) {
    if (!M.an || !p) return;
    if (M.pts.length >= 2) M.pts = [];
    M.pts.push(p); zeichnen(); UI.GFX.dirty = true;
  }
  $('btnMeasure').addEventListener('click', () => messen(!M.an));
  box.addEventListener('click', e => { if (e.target.closest('[data-m="off"]')) messen(false); });

  /* Leiste: sichtbar am Programmende, solange das Bauteil herausgenommen ist und während der Berechnung */
  const amEnde = () => { const r = SIM.res; return !!(r && r.total > 0 && SIM.T >= r.total - 1e-9 && !SIM.playing && r.moves.some(m => o.schneidet(m))); };
  function leiste({ draussen, messbar = draussen, rechnet = false }) {
    const zeig = (id, an) => { const el = $(id); if (el.hidden === an) el.hidden = !an; };
    zeig('partBar', amEnde() || draussen || rechnet);
    zeig('btnPartCalc', !draussen); zeig('btnPartBack', draussen); zeig('btnPartStl', draussen); zeig('btnMeasure', messbar);
    $('pathLegend').style.visibility = draussen ? 'hidden' : '';
    if (!messbar) messen(false);
  }
  return { messen, punkt, zeichnen, leiste, get an() { return M.an; } };
};
