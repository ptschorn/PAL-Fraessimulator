/* ===== Kleine Skizzen für die Befehlshilfe – gemeinsam für Fräsen (js/befehlshilfe.js) und Drehen (js/dreh/hilfe.js) =====
   Bewusst klein und kompakt (150 × 150), getrennt von den großen Zeichnungen der Befehlsübersicht.
   SKZ.h: Zeichenhilfen, SKZ.c: Skizzen, die beim Fräsen und Drehen gleich aussehen, SKZ.ZEICHEN: Tastenhilfe zu ( ) ; %. */
const SKZ = (() => {
  const C = { ink: '#1c232b', acc: '#058b8c', blue: '#1d4f86', red: '#e6474d', grey: '#5b6570', fill: '#fde2cf', mat: '#e6e9ed', edge: '#9aa3ad', bfill: '#d3e1f0', ok: '#2f7d3b' };
  const ax = 'stroke="#9aa3ad" stroke-width="1.5" fill="none"';
  /* Beschriftung: die kleinen Skizzen zeigen nur grob, was passiert – Adressen und Erklärungen stehen daneben bzw.
     in der Befehlsübersicht. Mit TEXT = true erscheinen die Beschriftungen wieder. */
  const TEXT = false;
  const T = (x, y, s, c = C.ink, f = 'IBM Plex Sans', fs = 13, anchor = '') => (TEXT ? `<text x="${x}" y="${y}" font-family="${f}" font-size="${fs}" fill="${c}"${anchor ? ` text-anchor="${anchor}"` : ''}>${s}</text>` : '');
  const M = (x, y, s, c = C.blue, anchor = '', fs = 13) => T(x, y, s, c, 'IBM Plex Mono', fs, anchor);
  const dot = (x, y, c = C.ink, r = 4.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const arrow = (x, y, a, c = C.acc) => `<path d="M0 0l-9 -5v10z" fill="${c}" transform="translate(${x} ${y}) rotate(${a})"/>`;
  const ln = (d, c = C.blue, w = 1.4, dash = '') => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const svg = (label, body) => `<svg role="img" aria-label="${label}" width="140" height="140" viewBox="0 0 150 150">${body}</svg>`;
  // Drehrichtung als Kreispfeil (cw: im Uhrzeigersinn)
  const rot = (cx, cy, r, cw, c = C.acc) => {
    const a0 = cw ? -150 : -30, a1 = cw ? 120 : 60, p = a => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 1 ${cw ? 1 : 0} ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${c}" stroke-width="3" fill="none"/>` + arrow(x1.toFixed(1), y1.toFixed(1), cw ? a1 + 90 : a1 - 90, c);
  };
  const h = { C, ax, T, M, dot, arrow, ln, svg, rot };

  /* ---------- Skizzen für Fräsen und Drehen ---------- */
  const c = {
    dwell: svg('Skizze: Verweilzeit – das Werkzeug bleibt U Sekunden an der Stelle stehen', `<circle cx="75" cy="66" r="44" fill="#fff" stroke="${C.ink}" stroke-width="2.5"/>${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(a => { const r = a * Math.PI / 180; return ln(`M${(75 + 38 * Math.sin(r)).toFixed(1)} ${(66 - 38 * Math.cos(r)).toFixed(1)}L${(75 + 43 * Math.sin(r)).toFixed(1)} ${(66 - 43 * Math.cos(r)).toFixed(1)}`, C.edge, 2); }).join('')}<path d="M75 66V34A32 32 0 0 1 102.7 50Z" fill="${C.fill}" stroke="${C.acc}" stroke-width="2"/>${ln('M75 66L102.7 50', C.ink, 3)}${ln('M75 66V34', C.ink, 3)}${dot(75, 66)}${M(75, 136, 'U = Sekunden', C.blue, 'middle')}`),
    exact: svg('Skizze: Genauhalt – das Werkzeug bremst an der Ecke ab, die Ecke bleibt scharf', `${ln('M16 120H86V30', C.acc, 3)}${arrow(86, 30, -90)}${ln('M16 112H70Q78 112 78 104V30', C.red, 2, '5 4')}${dot(86, 120, C.ink, 5)}${T(92, 136, 'scharfe Ecke', C.ink, 'IBM Plex Sans', 11)}${T(22, 104, 'ohne G9', C.red, 'IBM Plex Sans', 11)}`),
    inch: svg('Skizze: Maßeinheit – G70 Zoll, G71 Millimeter', `<rect x="12" y="36" width="126" height="30" fill="${C.fill}" stroke="${C.ink}" stroke-width="1.4"/>${Array.from({ length: 13 }, (_, i) => ln(`M${16 + i * 10} 66v${i % 5 ? -8 : -14}`, C.ink, 1.2)).join('')}${M(14, 30, 'mm  G71', C.acc, '', 12)}<rect x="12" y="92" width="126" height="30" fill="${C.bfill}" stroke="${C.ink}" stroke-width="1.4"/>${Array.from({ length: 5 }, (_, i) => ln(`M${16 + i * 30} 92v${i % 2 ? 8 : 14}`, C.ink, 1.2)).join('')}${M(14, 140, 'inch  G70', C.blue, '', 12)}`),
    sub: svg('Skizze: Unterprogramm – das Hauptprogramm springt mit G22 L… ins Unterprogramm und kehrt mit M17 zurück', `<rect x="10" y="18" width="56" height="116" rx="5" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/>${[34, 48, 62, 90, 104, 118].map(y => ln(`M18 ${y}H58`, C.edge, 2)).join('')}<rect x="14" y="70" width="48" height="14" rx="2" fill="${C.fill}"/>${M(38, 81, 'G22', C.acc, 'middle', 11)}<rect x="88" y="30" width="52" height="78" rx="5" fill="${C.bfill}" stroke="${C.blue}" stroke-width="1.6"/>${M(114, 46, 'L…', C.blue, 'middle')}${[58, 70, 82].map(y => ln(`M96 ${y}H132`, C.blue, 2)).join('')}${M(114, 102, 'M17', C.blue, 'middle', 12)}${ln('M62 77C76 77 76 40 88 40', C.acc, 2)}${arrow(88, 40, 0)}${ln('M88 100C74 100 76 92 62 92', C.blue, 2)}${arrow(62, 92, 180, C.blue)}${T(14, 14, 'Haupt', C.grey, 'IBM Plex Sans', 11)}${T(88, 24, 'Unter', C.grey, 'IBM Plex Sans', 11)}`),
    rep: svg('Skizze: Programmteil wiederholen – die Sätze von N… bis N… laufen H-mal', `<rect x="14" y="14" width="80" height="122" rx="5" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/>${[30, 44, 86, 114, 128].map(y => ln(`M22 ${y}H86`, C.edge, 2)).join('')}<rect x="18" y="52" width="72" height="26" rx="3" fill="${C.fill}"/>${M(24, 62, 'N10', C.acc, '', 10)}${M(24, 75, 'N20', C.acc, '', 10)}<rect x="18" y="94" width="72" height="13" rx="2" fill="${C.bfill}"/>${M(24, 104, 'G23', C.blue, '', 10)}${ln('M92 100C118 100 118 56 96 56', C.acc, 2.4)}${arrow(96, 56, 180)}${M(132, 84, 'H×', C.acc, 'middle', 14)}`),
    halt: svg('Skizze: programmierter Halt – das Programm wartet auf Zyklus-Start', `<path d="M56 22H94L120 48V86L94 112H56L30 86V48Z" fill="${C.red}" stroke="#a8262b" stroke-width="2"/>${T(75, 74, 'HALT', '#fff', 'IBM Plex Sans', 20, 'middle')}${M(75, 136, 'weiter: Zyklus-Start', C.grey, 'middle', 11)}`),
    end: svg('Skizze: Programmende – das Programm endet und springt an den Anfang zurück', `<rect x="22" y="14" width="76" height="122" rx="5" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/>${[30, 44, 58, 72, 86, 100].map(y => ln(`M30 ${y}H90`, C.edge, 2)).join('')}<rect x="26" y="108" width="68" height="18" rx="3" fill="${C.fill}"/>${M(60, 122, 'M30', C.acc, 'middle')}${ln('M98 117C134 117 134 30 100 30', C.blue, 2.2)}${arrow(100, 30, 180, C.blue)}${T(126, 76, 'Anfang', C.blue, 'IBM Plex Sans', 11, 'middle')}`),
    rpm: svg('Skizze: Drehzahlbegrenzung – die Spindeldrehzahl bleibt unter dem Höchstwert S', `<path d="M24 118A54 54 0 0 1 126 118" stroke="${C.mat}" stroke-width="14" fill="none"/><path d="M24 118A54 54 0 0 1 104 74" stroke="${C.acc}" stroke-width="14" fill="none"/><path d="M104 74A54 54 0 0 1 126 118" stroke="${C.red}" stroke-width="14" fill="none" opacity=".35"/>${ln('M75 118L102 80', C.ink, 3)}${dot(75, 118, C.ink, 6)}${ln('M98 68L112 56', C.red, 3)}${M(116, 52, 'S', C.red)}${T(75, 142, 'n ≤ S max', C.blue, 'IBM Plex Mono', 13, 'middle')}`),
    spin: (cw, lab, title) => svg(`Skizze: ${title}`, `${rot(75, 66, 36, cw)}${dot(75, 66, C.ink, 7)}${M(75, 132, lab, C.acc, 'middle', 14)}`),
    spinStop: svg('Skizze: Spindel aus – die Spindel bleibt stehen', `<circle cx="75" cy="66" r="36" stroke="${C.edge}" stroke-width="3" fill="none" stroke-dasharray="6 5"/><rect x="61" y="52" width="28" height="28" rx="3" fill="${C.red}"/>${M(75, 132, 'Spindel steht', C.grey, 'middle', 12)}`),
    cool: (on, lab) => svg(`Skizze: Kühlmittel ${on ? 'ein' : 'aus'}`, `<path d="M20 22H70V40L56 54H34L20 40Z" fill="${C.edge}"/><path d="M45 54L62 82" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>${on ? [[72, 96], [84, 104], [68, 112], [92, 118], [78, 124]].map(([x, y]) => `<path d="M${x} ${y - 9}q6 8 0 12q-6 -4 0 -12z" fill="#4dabf7"/>`).join('') : `<path d="M74 92l24 24M98 92l-24 24" stroke="${C.red}" stroke-width="3.5"/>`}<rect x="14" y="128" width="122" height="10" fill="${C.mat}" stroke="${C.edge}"/>${M(140, 24, lab, on ? C.acc : C.red, 'end', 14)}`),
    absinc: (h1, h2, xl = 'X') => svg('Skizze: Absolutmaß G90 vom Nullpunkt aus, Kettenmaß G91 vom letzten Punkt aus', `${ln('M14 120H142', C.edge, 1.5)}${dot(20, 120, C.ink, 5)}${dot(64, 120, C.acc, 5)}${dot(118, 120, C.acc, 5)}${ln('M20 112Q42 76 62 108', C.blue, 2)}${arrow(63, 110, 60, C.blue)}${ln('M20 112Q69 46 116 108', C.blue, 2)}${arrow(117, 110, 60, C.blue)}${ln('M66 128Q91 150 116 130', C.acc, 2)}${arrow(117, 129, -40)}${T(14, 140, 'W', C.grey)}${M(40, 70, h1 + ' ' + xl, C.blue, 'middle', 11)}${M(91, 146, h2, C.acc, 'middle', 11)}`),
  };
  /* Zeichen im Tastenfeld (Tastenhilfe) – für beide Bereiche */
  const ZEICHEN = {
    '(': 'Kommentar beginnen – alles bis „)“ wird nicht ausgeführt.', ')': 'Kommentar beenden.', ';': 'Kommentar bis zum Zeilenende.',
    '%': 'Programmkopf, z. B. %100 oder %L10 für ein Unterprogramm.'
  };
  return { h, c, ZEICHEN };
})();
