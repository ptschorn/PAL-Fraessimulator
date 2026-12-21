/* ===== Startseite: die vier Bereiche mit ihrem Stand ===== */
const START = (() => {
  const $ = id => document.getElementById(id);
  /* Klick auf eine Karte: die Karte wächst fließend zum neuen Bildschirm (View Transitions),
     ohne Unterstützung oder bei „weniger Bewegung“ geht es direkt weiter */
  for (const b of document.querySelectorAll('[data-start]')) b.addEventListener('click', () => {
    const go = () => SIMAPP.show(b.dataset.start);
    const card = b.closest('.st-card');
    if (!card || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { go(); return; }
    card.style.viewTransitionName = 'stzoom'; document.documentElement.classList.add('vt-start');
    let vt;
    try {
      vt = document.startViewTransition(() => {
        card.style.viewTransitionName = '';
        go();
        const sc = document.querySelector('.screen:not([hidden])');
        if (sc && sc.id !== 'scr-start') sc.style.viewTransitionName = 'stzoom';
      });
    } catch (e) { card.style.viewTransitionName = ''; document.documentElement.classList.remove('vt-start'); go(); return; }
    vt.finished.finally(() => { for (const el of document.querySelectorAll('.screen')) el.style.viewTransitionName = ''; card.style.viewTransitionName = ''; document.documentElement.classList.remove('vt-start'); });
  });
  /* Reihen Fräsen und Drehen: an der Linie aufklappen, immer nur eine offen – beim Start ist Fräsen offen */
  const rows = [...document.querySelectorAll('button.st-row-h')];
  const openRow = btn => {
    for (const b of rows) {
      const on = b === btn;
      b.setAttribute('aria-expanded', String(on));
      const box = document.getElementById(b.getAttribute('aria-controls'));
      if (box) box.hidden = !on;
    }
  };
  // immer genau eine Reihe offen: Klick auf die offene klappt sie zu und die andere auf
  for (const b of rows) b.addEventListener('click', () => openRow(b.getAttribute('aria-expanded') === 'true' ? rows.find(x => x !== b) : b));
  // Text im Kartenbild auf die Breite kürzen (hinten mit …)
  function fitText(el, maxW) {
    if (!el || !el.getComputedTextLength) return;
    let t = el.textContent;
    if (!(el.getComputedTextLength() > maxW)) return;
    let lo = 0, hi = t.length;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; el.textContent = t.slice(0, m).trimEnd() + '…'; if (el.getComputedTextLength() <= maxW) lo = m; else hi = m - 1; }
    el.textContent = t.slice(0, lo).trimEnd() + '…';
  }
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cut = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
  /* Bild der Tutorial-Karte: aktueller Stand im Kapitel */
  function tutPic(r) {
    const L = r.list, n = L.length, x0 = 34, x1 = 226, cur = r.done ? -1 : r.step - 1;
    const X = i => (n > 1 ? x0 + (x1 - x0) * i / (n - 1) : (x0 + x1) / 2), y = 62;
    const rad = n > 7 ? 9 : 11;
    const multi = typeof TUTLIB !== 'undefined' && TUTLIB.list.length > 1;
    if (multi && TUTLIB.needChoice()) { $('stTutPic').innerHTML = `<text x="130" y="58" text-anchor="middle" class="pl" style="font-size:12px;fill:#c7ced6">${TUTLIB.list.length} Tutorials zur Auswahl</text><text x="130" y="78" text-anchor="middle" class="pl" style="font-size:10.5px">${esc(cut(TUTLIB.list.map(k => k.titel).join(' · '), 44))}</text>`; return; }
    if (!L.length) { $('stTutPic').innerHTML = `<text x="130" y="64" text-anchor="middle" class="pl" style="font-size:12px">${esc(TUT.title)}</text>`; return; }
    let h = `<text x="22" y="28" class="pl" style="font-size:10.5px">${esc(r.done ? 'Alle Kapitel abgeschlossen' : (multi ? cut(TUT.title, 18) + ' · ' : '') + `Kapitel ${r.ci + 1}/${r.nCh} · ${r.chap}`)}</text>`;
    const lastDone = L.reduce((a, q, i) => (q.done ? i : a), -1), fill = Math.max(lastDone, cur);
    h += `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="#3a424b" stroke-width="3" stroke-linecap="round"/>`;
    if (fill > 0) h += `<line x1="${x0}" y1="${y}" x2="${X(fill)}" y2="${y}" stroke="#058b8c" stroke-width="3" stroke-linecap="round"/>`;
    L.forEach((q, i) => {
      const x = X(i);
      if (q.done && i !== cur) h += `<circle cx="${x}" cy="${y}" r="${rad}" fill="#2f7d3b"/><path d="M${x - rad * .45} ${y}l${rad * .33} ${rad * .33} ${rad * .58} ${-rad * .64}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
      else if (i === cur) h += `<circle cx="${x}" cy="${y}" r="${rad + 6}" fill="#058b8c" opacity=".2"/><circle cx="${x}" cy="${y}" r="${rad}" fill="#058b8c"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" class="pn">${i + 1}</text>`;
      else if (q.type === 'projekt') h += `<circle cx="${x}" cy="${y}" r="${rad}" fill="#262c32" stroke="#5b6570" stroke-width="1.5"/><path d="M${x} ${y - 6.5}l1.9 4 4.4.5-3.3 3 .9 4.4-3.9-2.2-3.9 2.2.9-4.4-3.3-3 4.4-.5z" fill="#c7ced6"/>`;
      else h += `<circle cx="${x}" cy="${y}" r="${rad}" fill="#262c32" stroke="#5b6570" stroke-width="1.5"/><text x="${x}" y="${y + 4}" text-anchor="middle" class="pl" style="font-size:10.5px">${i + 1}</text>`;
    });
    const lab = r.done ? 'Glückwunsch – alles geschafft ✓' : `${r.type} ${r.step}: ${cut(r.title, 34)}`;
    h += `<text x="130" y="102" text-anchor="middle" class="pl" style="font-size:11px;fill:#c7ced6">${esc(lab)}</text>`;
    $('stTutPic').innerHTML = h;
    const tx = $('stTutPic').querySelectorAll('text');
    fitText(tx[0], 238 - 22);                  // Kopfzeile (Tutorial · Kapitel · Name)
    fitText(tx[tx.length - 1], 236);           // Schritt unten
  }
  /* Freies Drehen: aktuelles Projekt aus dem gespeicherten Zustand (wie curName in sim/dateien.js) */
  function drehProjekt() {
    let d = null; try { d = JSON.parse(localStorage.getItem('cnclab-drehen') || 'null'); } catch (e) { /* leer */ }
    const n = ((d && d.cur && d.cur.name) || '').trim(); if (n) return n;
    const code = String((d && d.code) || '').trim(); if (!code) return 'Neues Programm';
    const l = code.split(/\r?\n/).find(x => x.trim().startsWith('%')) || ''; return !l.trim() || /NEUES PROGRAMM/i.test(l) ? 'Neues Programm' : l.trim();   // unveränderte Vorlage = wie beim Fräsen
  }
  function enter() {
    const r = TUT.resume, p = SIMAPP.projectName, hasProj = p && p !== 'Kein Projekt geladen';
    tutPic(r);
    // Einstiegspunkt nur bei Tutorial und Freiem Fräsen
    $('stTut').textContent = (typeof TUTLIB !== 'undefined' && TUTLIB.needChoice()) ? 'Tutorial auswählen' : !r.total ? '' : r.done ? 'Abgeschlossen ✓' : `Weiter: Kapitel ${r.ci + 1} · ${r.type} ${r.step}`;
    $('stProj').textContent = hasProj ? p : 'Neues Programm';
    $('stDreh').textContent = drehProjekt();
    $('stCmds').textContent = ''; $('stUeb').textContent = '';
  }
  if (typeof TUTLIB !== 'undefined') TUTLIB.onChange(() => { if (!$('scr-start').hidden) enter(); });
  if (!$('scr-start').hidden) enter();
  return { enter };
})();
