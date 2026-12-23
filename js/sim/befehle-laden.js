/* ===== Befehle laden (Fräsen und Drehen) =====
   Die Befehle stehen nur in befehle/fraesen.json und befehle/drehen.json (bearbeiten im Editor unter „Befehle“).
   Dieses Skript lädt die Datei(en) und startet danach die übrigen Skripte der Seite. Diese stehen im HTML als
   <script data-src="…"> und werden in derselben Reihenfolge geladen.
   Aufruf im HTML:  <script src="js/sim/befehle-laden.js" data-befehle="LESSONS=befehle/fraesen.json"></script>
   (mehrere Dateien mit Komma trennen). Jede Datei wird zur globalen Liste mit dem Namen vor dem „=“.
   Sind alle Skripte gelaufen, kommt das Ereignis „pal-geladen“ (statt DOMContentLoaded).
   Grafiken: zu jedem Befehl wird befehle/bilder/<bereich>/<kennung>.svg geladen (fehlt die Datei, gibt es keine Grafik).
   Die Dateien entstehen im Editor unter „Grafiken“.
   Abruf mit BILD.get('fraesen' | 'drehen', kennung) – liefert den SVG-Text, eingesetzt direkt in die Seite
   (damit Farbschema und das Hervorheben der Adressen über data-p funktionieren). data-bilder="0" lädt keine Grafiken.
   Klappt das Laden nicht – meist, weil die Seite per Doppelklick statt über „Lokal starten“ geöffnet wurde –,
   erscheint eine Fehlermeldung und die Seite startet nicht. */
(() => {
  const me = document.currentScript;
  const pairs = String(me.dataset.befehle || '').split(',').map(s => s.trim().split('=')).filter(p => p.length === 2);

  /* Grafiken je Befehl. IDs im SVG (gf…) werden bei jedem Einsetzen eindeutig gemacht, falls eine Grafik mehrfach
     auf einer Seite steht (z. B. im Tutorial). */
  const BILDER = {};
  let uid = 0;
  window.BILD = {
    get(bereich, id) {
      const v = BILDER[bereich] && BILDER[bereich][id];
      if (!v) return '';
      return v.map(s => { const n = ++uid; return s.replace(/(id="|url\(#|href="#)gf/g, `$1gf${n}_`); }).join('');
    },
    has: (bereich, id) => !!(BILDER[bereich] && BILDER[bereich][id])
  };
  /* Eine Datei enthält eine Ansicht (<svg class="graf">) oder mehrere: <svg class="graf-ansichten"> mit
     verschachtelten <svg class="graf">. Eingesetzt wird jede Ansicht einzeln; <metadata> (Modell des
     Grafik-Editors) wird weggelassen. */
  function views(text) {
    if (!text.startsWith('<svg')) return [];
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), root = doc.documentElement;
    if (!root || root.nodeName !== 'svg') return [];
    const list = root.classList.contains('graf-ansichten') ? [...root.children].filter(e => e.nodeName === 'svg') : [root];
    const ser = new XMLSerializer();
    return list.map(v => {
      for (const m of v.querySelectorAll('metadata')) m.remove();
      for (const a of ['x', 'y', 'width', 'height']) v.removeAttribute(a);
      v.removeAttribute('xmlns');
      return ser.serializeToString(v).replace(/ xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
    });
  }
  async function loadPics(bereich, list) {
    const box = BILDER[bereich] = {};
    await Promise.all(list.map(async l => {
      try {
        const r = await fetch(`befehle/bilder/${bereich}/${encodeURIComponent(l.id)}.svg`, { cache: 'no-cache' });
        if (r.ok) { const v = views((await r.text()).trim()); if (v.length) box[l.id] = v; }
      } catch (e) { /* ohne Grafik */ }
    }));
  }

  async function load(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${url}: ${r.status} ${r.statusText}`);
    const d = await r.json();
    if (!d || d.format !== 'pal-befehle' || !Array.isArray(d.befehle)) throw new Error(`${url} ist keine Befehlsdatei`);
    for (const l of d.befehle) { if (l.exs && l.exs.length) l.ex = l.exs[0].code; l.p = l.p || []; }   // erstes Beispiel = Standardbeispiel
    return d.befehle;
  }

  function fail(err) {
    const local = location.protocol === 'file:';
    const box = document.createElement('div');
    box.className = 'ladefehler';
    box.setAttribute('role', 'alert');
    box.innerHTML = `<div class="lf-box"><h2>CNC-Lab kann nicht starten</h2>
      <p>Die Befehle (Ordner <code>befehle</code>) konnten nicht geladen werden.</p>
      ${local ? '<p>Die Seite wurde direkt als Datei geöffnet. Starte CNC-Lab bitte mit <b>Lokal starten</b> (Lokal-starten.command bzw. Lokal-starten.bat) und öffne es im Browser über die angezeigte Adresse.</p>'
        : '<p>Läuft der lokale Server noch? Starte ihn mit <b>Lokal starten</b> neu und lade die Seite dann erneut.</p>'}
      <p class="lf-det"></p></div>`;
    box.querySelector('.lf-det').textContent = String(err && err.message || err);
    const css = document.createElement('style');
    css.textContent = `.ladefehler{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:24px;background:#16191d;color:#e9ecef;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
      .ladefehler .lf-box{max-width:560px;padding:26px 28px;border:1px solid #c0392b;border-radius:12px;background:#1f2328}
      .ladefehler h2{margin:0 0 10px;font-size:20px;color:#ff8a7a}.ladefehler p{margin:8px 0}.ladefehler code{font-family:ui-monospace,Menlo,monospace}
      .ladefehler .lf-det{font:12px ui-monospace,Menlo,monospace;color:#8a939d}`;
    document.head.appendChild(css);
    (document.body || document.documentElement).appendChild(box);
  }

  function startScripts() {
    const all = [...document.querySelectorAll('script[data-src]')];
    all.forEach((s, i) => {
      const n = document.createElement('script');
      n.src = s.dataset.src; n.async = false;   // Reihenfolge wie im HTML
      if (i === all.length - 1) n.onload = () => document.dispatchEvent(new Event('pal-geladen'));   // alle Skripte sind gelaufen
      s.replaceWith(n);
    });
  }

  const go = async () => {
    try {
      const lists = await Promise.all(pairs.map(([, url]) => load(url)));
      pairs.forEach(([name], i) => { window[name] = lists[i]; });
      if (me.dataset.bilder !== '0') await Promise.all(pairs.map(([, url], i) => loadPics(url.split('/').pop().replace(/\.json$/, ''), lists[i])));
    } catch (e) { fail(e); return; }
    startScripts();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
