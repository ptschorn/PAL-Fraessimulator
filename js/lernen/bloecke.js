/* ===== Seitenblöcke für Tutorialseiten =====
   Eine Tutorialseite besteht aus einer Folge von Blöcken (step.blocks), die der Editor nacheinander einfügt:
     ueberschrift  { text, stil: 'titel' | 'abschnitt' }
     text          { html }
     merke         { text }            (HTML erlaubt)
     formel        { text }            (HTML erlaubt)
     tabelle       { rows: [[a, b], …] }
     bild          { src, alt, unter, breite: 'voll' | 'halb' | 'drittel' }  src = eingebettetes Bild (data:image/…)
     erklaerung    { id, titel, html }  eigene, bearbeitbare Kopie der ausführlichen Erklärung eines Befehls
     befehl        { id }              Befehl genau wie in der Befehlsübersicht (wird immer aktuell eingebunden)
     programm      { titel, code, zeigen, auto }  Programmbeispiel: zeigen = Code auf der Seite mit „Abspielen“,
                                       auto = beim Öffnen einer Info-Seite in der Vorschau abspielen
   Ältere Schritte (d + cmds) werden mit fromLegacy() in Blöcke umgewandelt. */
const BLOCKS = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TYPES = {
    ueberschrift: 'Überschrift',
    text: 'Text',
    merke: 'Merke',
    formel: 'Formel',
    tabelle: 'Tabelle',
    bild: 'Bild',
    erklaerung: 'Ausführliche Erklärung',
    befehl: 'Befehl aus der Befehlsübersicht',
    programm: 'Programmbeispiel'
  };
  const lesson = id => LESSONS.find(l => l.id === id);
  const shortT = l => (l.t.includes(' – ') ? l.t.split(' – ').slice(1).join(' – ') : l.t);
  const titleOf = l => `${l.k} – ${shortT(l)}`;
  /* ausführliche Erklärung ohne den Querverweis-Absatz für Zyklen (stand im Tutorial nie) */
  const detailOf = l => (l.d || '').replace(/<p class="zk">[\s\S]*?<\/p>/g, '').trim();

  function make(type, id) {
    const l = id ? lesson(id) : null;
    switch (type) {
      case 'ueberschrift': return { type, text: 'Überschrift', stil: 'titel' };
      case 'text': return { type, html: '<p>Text</p>' };
      case 'merke': return { type, text: '' };
      case 'formel': return { type, text: '' };
      case 'tabelle': return { type, rows: [['', ''], ['', '']] };
      case 'bild': return { type, src: '', alt: '', unter: '', breite: 'voll' };
      case 'erklaerung': return { type, id: id || '', titel: l ? titleOf(l) : '', html: l ? detailOf(l) : '' };
      case 'befehl': return { type, id: id || '' };
      case 'programm': return { type, titel: 'Programmbeispiel', code: '', zeigen: true, auto: true };
    }
    return null;
  }

  function fromLegacy(s) {
    const out = [];
    const parts = String(s.d || '').split(/<h4 class="kdet-h">/);
    if (parts[0].trim()) out.push({ type: 'text', html: parts[0].trim() });
    for (const p of parts.slice(1)) {
      const i = p.indexOf('</h4>');
      const titel = p.slice(0, i).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
      const l = LESSONS.find(x => titleOf(x) === titel);
      out.push({ type: 'erklaerung', id: l ? l.id : '', titel, html: p.slice(i + 5).trim() });
    }
    const cmds = (s.cmds || []).filter(lesson);
    if (cmds.length) {
      out.push({ type: 'ueberschrift', stil: 'abschnitt', text: cmds.length > 1 ? 'Die Befehle im Einzelnen' : 'Der Befehl im Einzelnen' });
      for (const id of cmds) out.push({ type: 'befehl', id });
    }
    if (s.demo && String(s.demo).trim()) out.push({ type: 'programm', titel: 'Programmbeispiel', code: s.demo, zeigen: false, auto: true });
    return out;
  }
  const of = s => (Array.isArray(s.blocks) ? s.blocks : fromLegacy(s));
  /* Programm, das beim Öffnen einer Info-Seite in der Vorschau läuft */
  const autoProg = s => { const b = of(s).find(x => x.type === 'programm' && x.auto && String(x.code || '').trim()); return b ? b : null; };

  /* HTML für die Seite im Simulator (Befehls-Blöcke brauchen LERN.lessonHtml) */
  function html(blocks) {
    return blocks.map((b, bi) => {
      switch (b.type) {
        case 'ueberschrift': return b.stil === 'abschnitt' ? `<h3 class="kblk-abs">${esc(b.text)}</h3>` : `<h4 class="kdet-h">${esc(b.text)}</h4>`;
        case 'text': return b.html || '';
        case 'merke': return b.text ? `<div class="lmerk"><b>Merke:</b> ${b.text}</div>` : '';
        case 'formel': return b.text ? `<p class="kform">${b.text}</p>` : '';
        case 'tabelle': { const r = (b.rows || []).filter(x => x.some(c => String(c).trim())); return r.length ? `<table class="lpar">${r.map(x => `<tr><td>${esc(x[0])}</td><td>${esc(x[1])}</td></tr>`).join('')}</table>` : ''; }
        case 'bild': {
          // nur eingebettete Bilder oder Dateien im Projektordner (kein javascript: o. ä.)
          const ok = /^data:image\/(png|jpe?g|webp|gif|svg\+xml);/i.test(b.src || '') || /^(img|bilder)\/[\w\-./ ]+\.(png|jpe?g|webp|gif|svg)$/i.test(b.src || '');
          if (!ok) return '';
          const w = ['halb', 'drittel'].includes(b.breite) ? b.breite : 'voll';
          return `<figure class="kbild kbild-${w}"><img src="${esc(b.src)}" alt="${esc(b.alt || b.unter || 'Bild')}" loading="lazy" title="Zum Vergrößern antippen">${b.unter ? `<figcaption>${esc(b.unter)}</figcaption>` : ''}</figure>`;
        }
        case 'erklaerung': return `${b.titel ? `<h4 class="kdet-h">${esc(b.titel)}</h4>` : ''}${b.html || ''}`;
        case 'programm': return b.zeigen && String(b.code || '').trim() ? `<section class="kprog" data-bi="${bi}"><div class="kprog-h"><b>${esc(b.titel || 'Programmbeispiel')}</b><button class="btn" type="button" data-progplay>▶ Abspielen</button></div><div class="lcode">${LERN.linesHtml(String(b.code).trim())}</div></section>` : '';
        case 'befehl': { const j = LESSONS.findIndex(l => l.id === b.id); return j < 0 ? '' : `<section class="kcmd" data-lj="${j}">${LERN.lessonHtml(LESSONS[j], { play: true })}</section>`; }
      }
      return '';
    }).join('\n');
  }
  return { TYPES, make, fromLegacy, of, autoProg, html, titleOf, detailOf, shortT };
})();
if (typeof module !== 'undefined') module.exports = BLOCKS;
