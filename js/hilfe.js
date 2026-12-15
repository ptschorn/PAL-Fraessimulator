/* ===== Hilfe: Bedienungsanleitung als eigene Seite ===== */
const HILFE = (() => {
  const $ = id => document.getElementById(id);
  const secs = [...document.querySelectorAll('#hArt .hch')];
  const sc = $('hScroll');
  $('hNav').innerHTML = secs.map((s, i) => `<button class="ls hls" type="button" data-h="${s.id}"><span class="lk">${i + 1}</span><span class="lt">${s.dataset.t}</span></button>`).join('');
  function go(id) {
    const s = $(id); if (!s) return;
    sc.scrollTo({ top: s.offsetTop - 8, behavior: 'smooth' });
  }
  $('hNav').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (b) go(b.dataset.h); });
  // Verweise im Text (#h-…)
  $('hArt').addEventListener('click', e => { const a = e.target.closest('a[href^="#h-"]'); if (a) { e.preventDefault(); go(a.getAttribute('href').slice(1)); } });
  // aktuelles Kapitel markieren
  let cur = null;
  function spy() {
    const y = sc.scrollTop + 60;
    let c = secs[0];
    for (const s of secs) if (s.offsetTop <= y) c = s;
    if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4) c = secs[secs.length - 1];
    if (c === cur) return; cur = c;
    for (const b of $('hNav').children) b.setAttribute('aria-current', String(b.dataset.h === c.id));
    $('hHead').textContent = c.dataset.t;
  }
  sc.addEventListener('scroll', spy, { passive: true });
  function enter() { spy(); }
  return { enter, go };
})();
