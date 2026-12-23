/* ===== CNC-Lab Drehen: Rohteil, Nullpunkte, Werkzeugwechselpunkt =====
   Wie beim Fräsen (js/sim/rohteil.js) wirken Eingaben erst mit „Übernehmen“. */
(globalThis.PALUI = globalThis.PALUI || {}).drehrohteil = UI => {
  const { $, S, clone, fmt, kurz } = UI, { zahl } = PALUI.grund;
  const FELD = { stD: 'D', stL: 'L', stDi: 'di', stE: 'E', stPz: 'planz' };
  const STOCKED = {
    D: null, dirty: false,
    enter() { if (!this.dirty) this.D = clone({ stock: S.stock, zero: S.zero, wwp: S.wwp }); this.werte(); this.render(); UI.updateSetupKeys(); },
    change() { this.dirty = true; UI.updateSetupKeys(); },
    apply() { if (!this.dirty) return true; Object.assign(S, clone(this.D)); this.dirty = false; UI.saveState(); UI.interpret(); this.enter(); return true; },
    cancel() { this.dirty = false; this.enter(); },
    // Eingabefelder füllen
    werte() {
      const { stock, wwp } = this.D;
      for (const [id, k] of Object.entries(FELD)) $(id).value = stock[k];
      $('stMat').value = stock.mat || 'stahl'; $('wwX').value = wwp.x; $('wwZ').value = wwp.z;
    },
    // Nullpunkttabelle, Hinweis und Skizze
    render() {
      const { stock: st, zero } = this.D, A = st.L - st.E, wz = A - st.planz;
      $('zpTable').tBodies[0].innerHTML = [54, 55, 56, 57].map(n => `<tr><td class="l"><b>G${n}</b></td><td>${n === 54 ? fmt(0) : `<input class="zpin" type="number" step="any" data-z="${n}" value="${zero[n] || 0}">`}</td><td>${fmt(wz + (n === 54 ? 0 : zero[n] || 0))}</td></tr>`).join('');
      $('stockNote').textContent = `Das Rohteil steht ${kurz(A, 1)} mm aus den Backen. Der Werkstücknullpunkt W (G54) liegt ${kurz(st.planz, 1)} mm hinter der Stirnfläche, ${kurz(wz, 1)} mm vor der Spannfläche.`;
      $('stockSk').innerHTML = stockSvg();
    }
  };
  function stockSvg() {
    const st = STOCKED.D.stock, ch = DMAT.chuckOf(st), A = st.L - st.E, wz = A - st.planz, R = st.D / 2, ri = (st.di || 0) / 2;
    const z0 = ch.body.z0 - 5, z1 = A + 30, r1 = Math.max(ch.body.r1, R) + 10;
    const W = 640, s = Math.min(W / (z1 - z0), 360 / (2 * r1)), H = 2 * r1 * s;
    const X = z => (z - z0) * s, Y = r => H / 2 - r * s;
    const rect = (za, zb, ra, rb, cls) => `<rect x="${X(za).toFixed(1)}" y="${Y(rb).toFixed(1)}" width="${((zb - za) * s).toFixed(1)}" height="${((rb - ra) * s).toFixed(1)}" class="${cls}"/>`;
    let h = `<svg viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="Rohteil im Spannfutter">`;
    h += rect(ch.body.z0, ch.body.z1, -ch.body.r1, ch.body.r1, 'sk-chuck');
    h += rect(ch.jaw.z0, ch.jaw.z1, ch.jaw.r0, ch.jaw.r1, 'sk-jaw') + rect(ch.jaw.z0, ch.jaw.z1, -ch.jaw.r1, -ch.jaw.r0, 'sk-jaw');
    h += rect(-st.E, A, ri, R, 'sk-stock') + rect(-st.E, A, -R, -ri, 'sk-stock');
    h += `<line x1="0" y1="${Y(0)}" x2="${W}" y2="${Y(0)}" class="sk-axis"/>`;
    h += `<line x1="${X(wz)}" y1="${Y(R + 4)}" x2="${X(wz)}" y2="${Y(-R - 4)}" class="sk-face"/>`;
    const dim = (x1, x2, y, t) => `<line x1="${X(x1)}" y1="${y}" x2="${X(x2)}" y2="${y}" class="sk-dim"/><text x="${(X(x1) + X(x2)) / 2}" y="${y - 5}" class="sk-t" text-anchor="middle">${t}</text>`;
    h += dim(-st.E, A, Y(R) - 16, `L = ${kurz(st.L, 1)}`);
    h += dim(-st.E, 0, Y(-R) + 22, `Einspannung ${kurz(st.E, 1)}`);
    h += `<text x="${X(A) + 8}" y="${Y(R / 2)}" class="sk-t">Ø ${kurz(st.D, 1)}</text>`;
    h += `<circle cx="${X(wz)}" cy="${Y(0)}" r="6" class="sk-w"/><text x="${X(wz) + 8}" y="${Y(0) - 8}" class="sk-t sk-wt">W (G54)</text>`;
    h += `<circle cx="${X(0)}" cy="${Y(0)}" r="6" class="sk-m"/><text x="${X(0) + 8}" y="${Y(0) + 18}" class="sk-t sk-mt">M</text>`;
    return h + '</svg>';
  }
  for (const [id, k] of Object.entries(FELD)) {
    $(id).addEventListener('input', e => {
      const v = zahl(e.target.value); if (!Number.isFinite(v)) return;
      const st = STOCKED.D.stock; st[k] = v;
      const grenze = (a, min, max) => { st[a] = Math.max(min, Math.min(max, st[a] || 0)); };
      grenze('D', 4, 200); grenze('L', 10, 400); grenze('di', 0, st.D - 2); grenze('E', 5, st.L - 5); grenze('planz', 0, 10);
      STOCKED.change(); STOCKED.render();
    });
    $(id).addEventListener('change', () => STOCKED.werte());   // begrenzte Werte anzeigen
  }
  $('stMat').addEventListener('change', e => { STOCKED.D.stock.mat = e.target.value; STOCKED.change(); });
  for (const [id, k] of [['wwX', 'x'], ['wwZ', 'z']]) $(id).addEventListener('input', e => { const v = zahl(e.target.value); if (Number.isFinite(v)) { STOCKED.D.wwp[k] = v; STOCKED.change(); } });
  $('zpTable').addEventListener('change', e => { const n = e.target.dataset.z; if (!n) return; STOCKED.D.zero[n] = zahl(e.target.value) || 0; STOCKED.change(); STOCKED.render(); });
  return { STOCKED };
};
