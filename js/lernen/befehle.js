/* ===== Befehlsübersicht Fräsen: Übersicht nach dem Tabellenbuch; Seite und Steuerung: js/lernen/befehlsseite.js ===== */
const BEF = (() => {
  /* Übersicht aller Befehle (Aufbau wie im Tabellenbuch), jede Zeile führt zur Erklärung */
  const OV = [
    ['Interpolationsarten', [['G0', 'Eilgang', 'g0'], ['G1', 'Gerade mit Vorschub', 'g1'], ['G1 D AS', 'Gerade über Länge und Winkel', 'g1das'], ['G2', 'Kreis im Uhrzeigersinn', 'g2'], ['G3', 'Kreis gegen den Uhrzeigersinn', 'g3'],
      ['G2 G3 R', 'Kreisbogen mit Radius', 'kreisr'], ['IA JA AO', 'Kreisbogen mit Öffnungswinkel', 'kreisvar'], ['G2 G3 Z', 'Schraubenlinie (Helix)', 'helix'], ['RN+ RN−', 'Rundung / Fase zum nächsten Element', 'rnp'],
      ['G4', 'Verweilzeit', 'g4'], ['G9', 'Genauhalt', 'g9'], ['G10 G11', 'Eilgang / Gerade mit Polarkoordinaten', 'g1011'], ['G12 G13', 'Kreis mit Polarkoordinaten', 'g1213'], ['G14', 'Werkzeugwechselpunkt anfahren', 'g14']]],
    ['An- und Abfahren, Werkzeugkorrekturen', [['G40', 'Fräserradiuskorrektur aus', 'g40'], ['G41 G42', 'Fräserradiuskorrektur links / rechts', 'g4142'], ['G45', 'tangential auf einer Geraden', 'g45'], ['G46', 'tangential im Viertelkreis', 'g46'], ['G47', 'tangential im Halbkreis', 'g47']]],
    ['Nullpunkte und Transformationen', [['G50', 'Verschiebungen und Drehungen aufheben', 'g50'], ['G51', 'einstellbaren Nullpunkt setzen', 'g51'], ['G53', 'alle Nullpunkte aufheben', 'g53'], ['G54 … G57', 'einstellbare Nullpunkte', 'g54'],
      ['G58', 'Nullpunkt polar verschieben / drehen', 'g58'], ['G59', 'Nullpunkt verschieben / drehen', 'g59'], ['G15 G16', 'Bearbeitungsebene schwenken', 'g1516'], ['G66', 'Spiegeln an X und/oder Y', 'g66']]],
    ['Maßangaben und Ebenen', [['G70 G71', 'Maße in Zoll / Millimeter', 'g7071'], ['G90 G91', 'Absolutmaß / Kettenmaß', 'g9091'], ['G17 G18 G19', 'Bearbeitungsebene XY / ZX / YZ', 'ebenen']]],
    ['Schnittgrößen', [['G94 G95', 'Vorschub in mm/min / mm/U', 'g9495'], ['G97 G96', 'Drehzahl in 1/min / vc in m/min', 'g9697'], ['G92', 'Drehzahlbegrenzung', 'g9697']]],
    ['Programmtechniken', [['%  N  M30', 'Aufbau eines Programms', 'aufbau'], ['G22', 'Unterprogrammaufruf', 'g22'], ['G23', 'Programmteilwiederholung', 'g23']]],
    ['Konturtaschenzyklus', [['G34', 'Eröffnung des Konturtaschenzyklus', 'g34'], ['G35', 'Schrupptechnologie', 'g34'], ['G36', 'Restschruppen', 'g34'], ['G37', 'Schlichttechnologie', 'g34'],
      ['G38', 'Konturbeschreibung Tasche / Insel', 'g38'], ['G80', 'Abschluss der Konturbeschreibung', 'g38'], ['G39', 'Aufruf des Konturtaschenzyklus', 'g39']]],
    ['Bearbeitungszyklen', [['G72', 'Rechtecktasche', 'g72'], ['G73', 'Kreistasche', 'g73'], ['G74', 'Nut', 'g74'], ['G75', 'Kreisbogennut', 'g75'], ['G81', 'Bohren', 'g81'], ['G82', 'Tiefbohren mit Spanbruch', 'g82'],
      ['G83', 'Tiefbohren mit Entspanen', 'g83'], ['G84', 'Gewindebohren', 'g84'], ['G85 G86', 'Reiben / Ausdrehen', 'g8586'], ['G87', 'Bohrfräsen', 'g87'], ['G88', 'Innengewindefräsen', 'g88'], ['G80', 'Zyklusdefinition löschen', 'g80']]],
    ['Zyklusaufrufe', [['G76', 'mehrfach auf einer Geraden', 'g76'], ['G77', 'mehrfach auf einem Lochkreis', 'g77'], ['G78', 'an einem Punkt (polar)', 'g78'], ['G79', 'an einem Punkt (kartesisch)', 'g79']]],
    ['M-Funktionen', [['M0 M1', 'programmierter / wahlweiser Halt', 'm01'], ['M3 M4 M5', 'Spindel rechts / links / aus', 'm345'], ['M6', 'Werkzeugwechsel', 'tm6'], ['M8 M9', 'Kühlmittel ein / aus', 'm89'],
      ['M13 M14 M15', 'Spindel und Kühlmittel zusammen', 'm89'], ['M17', 'Unterprogrammende', 'm1730'], ['M30', 'Programmende mit Rücksprung', 'm1730'], ['M60', 'konstanter Vorschub', 'm60']]],
    ['T-Adresse', [['T', 'Werkzeugnummer im Magazin', 'tm6'], ['TC', 'Korrekturspeicher-Nummer', 'tm6'], ['TR TL', 'Korrektur Radius / Länge', 'tm6']]]
  ];
  const idx = id => LESSONS.findIndex(l => l.id === id);
  function gruppen() {
    const G = OV.map(([h, rows]) => [h, rows.map(([k, t, id]) => [k, t, idx(id)])]);
    // Befehle, die in der festen Übersicht nicht vorkommen (z. B. neu im Editor angelegt)
    const bekannt = new Set([...OV.flatMap(([, rows]) => rows.map(r => r[2])), 'rnm']), weitere = LESSONS.filter(l => !bekannt.has(l.id));
    if (weitere.length) G.push(['Weitere Befehle', weitere.map(l => [l.k, LEHR.short(l), LESSONS.indexOf(l)])]);
    return G;
  }
  const { store } = LEHR, KEY = 'pal-befehl-letzter';
  return LEHR.befehlsseite({
    liste: LESSONS, bereich: 'fraesen', merker: KEY, titel: 'PAL-Befehle für das Fräsen', gruppen, lauf: LERN.run,
    vorschau: LERN.makePreview(document.getElementById('bPrev'), code => SIMAPP.open(code, `Befehl ${(LESSONS[store.get(KEY, 0)] || LESSONS[0]).k} – Beispiel`, 'befehle')),
    zeigen: () => SIMAPP.show('befehle')
  });
})();
