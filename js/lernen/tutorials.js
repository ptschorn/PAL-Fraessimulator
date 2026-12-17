/* ===== Tutorials aus dem Ordner „tutorials“ =====
   Tutorialdateien (*.json, erstellt mit editor.html) liegen im Ordner „tutorials“ neben index.html.
   Gefunden werden sie so:
     1. auf github.io: der Ordner wird über die GitHub-Schnittstelle gelesen – Datei ablegen genügt
     2. sonst (und wenn 1 nicht klappt): die Liste tutorials/liste.json (vom Editor erzeugt)
     3. nichts gefunden oder Datei direkt vom Rechner geöffnet: der eingebaute Grundkurs
   Eine Datei → wird direkt verwendet. Mehrere → die Schülerin/der Schüler wählt (Auswahl wird gemerkt). */
const TUTLIB = (() => {
  const $ = id => document.getElementById(id);
  const esc = LERN.esc;
  const DIR = 'tutorials/';
  const CHOICE = 'pal-tutorial-wahl', CACHE = 'pal-tutorial-cache';
<<<<<<< Updated upstream
  const BUILTIN = { format: 'pal-tutorial', ...KURS_META, kapitel: KURS, eingebaut: true };
=======
  const BUILTIN = { format: 'pal-tutorial', id: 'grundkurs', titel: 'Grundkurs PAL-Fräsen', beschreibung: 'Vom ersten Satz bis zum kompletten Programm nach Zeichnung.', kapitel: KURS, eingebaut: true };
>>>>>>> Stashed changes
  let list = [BUILTIN], ready = false, source = 'eingebaut';
  const listeners = [];

  const valid = k => k && k.format === 'pal-tutorial' && Array.isArray(k.kapitel) && k.id;
  const slug = s => String(s || '').toLowerCase().replace(/\.json$/, '').replace(/[^a-z0-9äöüß_-]+/g, '-').replace(/^-+|-+$/g, '') || 'tutorial';
  async function getJSON(url, opt) {
    const r = await fetch(url, { cache: 'no-cache', ...opt });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }

  /* 1. GitHub Pages: owner.github.io/repo/… → Ordnerinhalt über die GitHub-Schnittstelle */
  async function fromGitHub() {
    const h = location.hostname;
    if (!h.endsWith('.github.io')) return null;
    const owner = h.split('.')[0];
    const parts = location.pathname.split('/').filter(Boolean);
    if (parts.length && /\.[a-z]+$/i.test(parts[parts.length - 1])) parts.pop();
    const isUserSite = !parts.length;
    const repo = isUserSite ? h : parts[0];
    const sub = (isUserSite ? parts : parts.slice(1)).concat('tutorials').join('/');
    // Zwischenspeicher (10 min), damit eine ganze Klasse die Zugriffsgrenze von GitHub nicht erreicht
    try {
      const c = JSON.parse(sessionStorage.getItem(CACHE) || 'null');
      if (c && Date.now() - c.t < 10 * 60 * 1000) return c.files;
    } catch (e) { /* ohne Speicher */ }
    const items = await getJSON(`https://api.github.com/repos/${owner}/${repo}/contents/${sub}`, { cache: 'default' });
    if (!Array.isArray(items)) return null;
    const files = items.filter(f => f.type === 'file' && /\.json$/i.test(f.name) && f.name !== 'liste.json').map(f => f.name);
    try { sessionStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), files })); } catch (e) { /* ohne Speicher */ }
    return files;
  }
  /* 2. Liste im Ordner */
  async function fromList() {
    const l = await getJSON(DIR + 'liste.json');
    const files = Array.isArray(l) ? l : (l && (l.dateien || l.files)) || [];
    return files.filter(f => typeof f === 'string' && /\.json$/i.test(f));
  }

  async function discover() {
    await null;   // erst nach dem Aufbau aller Module weitermachen
    if (location.protocol === 'file:') { finish([], 'eingebaut'); return; }   // Browser verbieten das Nachladen von Dateien
    let files = null, src = '';
    try { files = await fromGitHub(); if (files) src = 'GitHub'; } catch (e) { files = null; }
    if (!files) { try { files = await fromList(); src = 'liste.json'; } catch (e) { files = null; } }
    const found = [];
    for (const f of files || []) {
      try {
        const k = await getJSON(DIR + encodeURIComponent(f));
        if (!valid(k)) continue;
        k.datei = f;
        if (!found.some(x => x.id === k.id)) found.push(k);
      } catch (e) { /* Datei fehlerhaft oder nicht erreichbar */ }
    }
    finish(found, src);
  }
  function finish(found, src) {
    list = found.length ? found : [BUILTIN];
    source = found.length ? src : 'eingebaut';
    ready = true;
    const pick = current();
    if (pick) TUT.setKurs(pick);
    else TUT.setKurs(list[0]);       // vorläufig, bis gewählt ist
    for (const f of listeners) f();
  }
  /* gewähltes Tutorial (oder das einzige) */
  function current() {
    if (list.length === 1) return list[0];
    const id = LERN.store.get(CHOICE, null);
    return list.find(k => k.id === id) || null;
  }
  const needChoice = () => ready && list.length > 1 && !list.find(k => k.id === LERN.store.get(CHOICE, null));

  /* ---------- Auswahl ---------- */
  const back = $('tutChooseBack');
  function choose() {
    const act = LERN.store.get(CHOICE, null);
    $('tutChooseList').innerHTML = list.map(k => {
      const p = TUT.progressOf(k), nCh = k.kapitel.length;
      const st = p.total && p.n >= p.total ? 'abgeschlossen ✓' : p.n ? `${p.n} von ${p.total} Schritten erledigt` : 'noch nicht begonnen';
      return `<button class="tchoice" type="button" data-id="${esc(k.id)}" aria-current="${k.id === act}">
        <b>${esc(k.titel || k.id)}</b>${k.beschreibung ? `<span class="tcd">${esc(k.beschreibung)}</span>` : ''}
        <span class="tcm">${nCh} Kapitel · ${p.total} Schritte${k.autor ? ' · ' + esc(k.autor) : ''}</span><span class="tcs">${st}</span></button>`;
    }).join('');
    $('tutChooseClose').hidden = needChoice();
    back.hidden = false;
    const f = $('tutChooseList').querySelector('[aria-current="true"]') || $('tutChooseList').firstElementChild; if (f) f.focus();
  }
  $('tutChooseList').addEventListener('click', e => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    const k = list.find(x => x.id === b.dataset.id); if (!k) return;
    LERN.store.set(CHOICE, k.id);
    back.hidden = true;
    TUT.setKurs(k);
    for (const f of listeners) f();
  });
  const close = () => { if (needChoice()) { back.hidden = true; SIMAPP.show('start'); } else back.hidden = true; };
  $('tutChooseClose').addEventListener('click', close);
  back.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  $('kSwitch').addEventListener('click', choose);

  // im Vorschaumodus des Editors keine Suche
  if (!/[?&]vorschau\b/.test(location.search)) discover();
  return {
    get list() { return list; }, get ready() { return ready; }, get source() { return source; },
    needChoice, choose, current, slug,
    onChange(f) { listeners.push(f); }
  };
})();
