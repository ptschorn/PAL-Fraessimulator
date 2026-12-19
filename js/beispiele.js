/* ===== Voreinstellungen und Beispielprogramme ===== */
const DEFAULTS = {
  /* Maschinenkoordinaten (MKS): M liegt links vorne auf der Tischoberfläche, Rohteil auf 12 mm Parallelunterlagen, wahlweise im 40 mm hohen Schraubstock */
  stock: { L: 100, B: 80, H: 20, x0: 160, y0: 75 },
  zero: {
    G54: { x: 160, y: 75, z: 32 },
    G55: { x: 210, y: 115, z: 32 },
    G56: { x: 0, y: 0, z: 0 },
    G57: { x: 0, y: 0, z: 0 }
  },
  machine: { rapid: 8000, tcp: { x: 150, y: 75, z: 150 }, maxRpm: 24000, res: 560, vise: false, chuck: false },
  tools: [
    { nr: 1, name: 'Schaftfräser', type: 'flat', D: 10, rc: 0, angle: 118, tipD: 0, lc: 22, L: 60, z: 3 },
    { nr: 2, name: 'Spiralbohrer HSS', type: 'drill', D: 8, rc: 0, angle: 118, tipD: 0, lc: 45, L: 80, z: 2 },
    { nr: 3, name: 'Radiusfräser', type: 'ball', D: 6, rc: 3, angle: 118, tipD: 0, lc: 12, L: 50, z: 2 },
    { nr: 4, name: 'Fasenfräser 90°', type: 'chamfer', D: 12, rc: 0, angle: 90, tipD: 2, lc: 6, L: 50, z: 4 },
    { nr: 5, name: 'Planfräser', type: 'face', D: 40, rc: 0, angle: 90, tipD: 0, lc: 6, L: 50, z: 5 },
    { nr: 6, name: 'Torusfräser', type: 'torus', D: 16, rc: 2, angle: 118, tipD: 0, lc: 25, L: 70, z: 4 },
    { nr: 7, name: 'NC-Anbohrer', type: 'center', D: 10, rc: 0, angle: 90, tipD: 0, lc: 6, L: 50, z: 2 },
    { nr: 8, name: 'Gewindebohrer M8', type: 'tap', D: 8, rc: 0, angle: 118, tipD: 0, lc: 22, L: 70, z: 3 },
    { nr: 9, name: 'Spiralbohrer Ø6,8', type: 'drill', D: 6.8, rc: 0, angle: 118, tipD: 0, lc: 40, L: 75, z: 2 },
    { nr: 10, name: 'Gewindefräser P1,5', type: 'thread', D: 12, rc: 0, angle: 118, tipD: 0, lc: 11, L: 60, z: 3, P: 1.5 },
    { nr: 11, name: 'T-Nutenfräser 20×6', type: 'tslot', D: 20, rc: 0, angle: 118, tipD: 0, lc: 6, L: 60, z: 6, dn: 8, ln: 12 },
    { nr: 12, name: 'Schwalbenschwanzfräser 60°', type: 'dovetail', D: 20, rc: 0, angle: 60, tipD: 0, lc: 6, L: 60, z: 6, dn: 8, ln: 8 },
    { nr: 13, name: 'Reibahle Ø8 H7', type: 'reamer', D: 8, rc: 0, angle: 118, tipD: 0, lc: 20, L: 70, z: 6 },
    { nr: 14, name: 'Planfräser 45° Ø50', type: 'face', D: 50, rc: 0, angle: 45, tipD: 0, lc: 6, L: 48, z: 4 }
  ]
};

/* Werkzeugarten: Name im Auswahlfeld, Eingabefelder und Startwerte (def) beim Umstellen der Art – typische Werkzeuge aus dem Katalog */
const TOOL_TYPES = {
  flat:    { label: 'Schaftfräser',      fields: ['D', 'lc', 'L', 'z'], def: { D: 10, lc: 22, L: 60, z: 3 } },
  slotdrill: { label: 'Bohrnutenfräser',   fields: ['D', 'lc', 'L', 'z'], def: { D: 8, lc: 19, L: 55, z: 2 } },
  face:    { label: 'Planfräser',        fields: ['D', 'angle', 'lc', 'L', 'z'], def: { D: 50, angle: 45, lc: 6, L: 48, z: 4 } },
  ball:    { label: 'Radiusfräser (Kugel)', fields: ['D', 'lc', 'L', 'z'], def: { D: 6, rc: 3, lc: 12, L: 50, z: 2 } },
  torus:   { label: 'Torusfräser',       fields: ['D', 'rc', 'lc', 'L', 'z'], def: { D: 16, rc: 2, lc: 25, L: 70, z: 4 } },
  taper:   { label: 'Konischer Schaftfräser', fields: ['D', 'angle', 'lc', 'L', 'z'], def: { D: 6, angle: 3, lc: 20, L: 60, z: 3 } },
  chamfer: { label: 'Fasenfräser',       fields: ['D', 'tipD', 'angle', 'lc', 'L', 'z'], def: { D: 12, tipD: 2, angle: 90, lc: 6, L: 50, z: 4 } },
  qround:  { label: 'Viertelkreisfräser',  fields: ['D', 'rc', 'lc', 'L', 'z'], def: { D: 8, rc: 3, lc: 6, L: 50, z: 3 } },
  engrave: { label: 'Gravierfräser',       fields: ['D', 'tipD', 'angle', 'lc', 'L', 'z'], def: { D: 6, tipD: 0.2, angle: 60, lc: 6, L: 45, z: 1 } },
  tslot:   { label: 'T-Nutenfräser',     fields: ['D', 'lc', 'dn', 'ln', 'L', 'z'], def: { D: 20, lc: 6, dn: 8, ln: 12, L: 60, z: 6 } },
  disc:    { label: 'Scheibenfräser',      fields: ['D', 'lc', 'dn', 'ln', 'L', 'z'], def: { D: 40, lc: 3, dn: 16, ln: 15, L: 60, z: 12 } },
  dovetail: { label: 'Schwalbenschwanzfräser', fields: ['D', 'angle', 'lc', 'dn', 'ln', 'L', 'z'], def: { D: 20, angle: 60, lc: 6, dn: 8, ln: 8, L: 60, z: 6 } },
  thread:  { label: 'Gewindefräser',     fields: ['D', 'P', 'lc', 'L', 'z'], def: { D: 12, P: 1.5, lc: 11, L: 60, z: 3 } },
  drill:   { label: 'Spiralbohrer',      fields: ['D', 'angle', 'lc', 'L', 'z'], def: { D: 8, angle: 118, lc: 45, L: 80, z: 2 } },
  sdrill:  { label: 'Stufenbohrer',        fields: ['D', 'dn', 'ln', 'angle', 'lc', 'L', 'z'], def: { D: 10, dn: 6.8, ln: 12, angle: 90, lc: 40, L: 80, z: 2 } },
  center:  { label: 'NC-Anbohrer',       fields: ['D', 'angle', 'lc', 'L', 'z'], def: { D: 10, angle: 90, lc: 6, L: 50, z: 2 } },
  cdrill:  { label: 'Zentrierbohrer',      fields: ['D', 'dn', 'ln', 'angle', 'lc', 'L', 'z'], def: { D: 6.3, dn: 2.5, ln: 3, angle: 60, lc: 10, L: 50, z: 2 } },
  csink:   { label: 'Kegelsenker',         fields: ['D', 'angle', 'lc', 'L', 'z'], def: { D: 16, angle: 90, lc: 10, L: 60, z: 3 } },
  cbore:   { label: 'Flachsenker',         fields: ['D', 'dn', 'ln', 'lc', 'L', 'z'], def: { D: 11, dn: 6.6, ln: 4, lc: 8, L: 60, z: 3 } },
  reamer:  { label: 'Reibahle',          fields: ['D', 'lc', 'L', 'z'], def: { D: 8, lc: 20, L: 70, z: 6 } },
  bore:    { label: 'Ausdrehwerkzeug',     fields: ['D', 'rc', 'lc', 'L', 'z'], def: { D: 20, rc: 0.4, lc: 30, L: 80, z: 1 } },
  tap:     { label: 'Gewindebohrer',     fields: ['D', 'lc', 'L', 'z'], def: { D: 8, lc: 22, L: 70, z: 3 } }
};

const EXAMPLES = [
  {
    id: 'grundplatte', name: 'Grundplatte: Planen, Kontur, Tasche, Bohren, Fasen',
    code: `%100 (GRUNDPLATTE 100x80x20 - WNP LINKS VORNE OBEN)
N10 G17 G54 G90 G94
N20 T5 M6 (PLANFRAESER D40)
N30 S1200 F800 M13
N40 G0 X-25 Y10 Z5
N50 G0 Z-1
N60 G1 X125
N70 G1 Y40
N80 G1 X-25
N90 G1 Y70
N100 G1 X125
N110 G0 Z50 M9
(AUSSENKONTUR 90x70 R5 - MITTELPUNKTSBAHN)
N120 T1 M6 (SCHAFTFRAESER D10)
N130 S3200 F500 M13
N140 G0 X-10 Y40 Z2
N150 G1 Z-3.5 F150
N160 G1 X0 F500
N170 G1 Y70
N180 G2 X10 Y80 I10 J0
N190 G1 X90
N200 G2 X100 Y70 I0 J-10
N210 G1 Y10
N220 G2 X90 Y0 I-10 J0
N230 G1 X10
N240 G2 X0 Y10 I0 J10
N250 G1 Y40
N260 G1 X-10
N270 G1 Z-6 F150
N280 G1 X0 F500
N290 G1 Y70
N300 G2 X10 Y80 I10 J0
N310 G1 X90
N320 G2 X100 Y70 I0 J-10
N330 G1 Y10
N340 G2 X90 Y0 I-10 J0
N350 G1 X10
N360 G2 X0 Y10 I0 J10
N370 G1 Y40
N380 G1 X-10
N390 G0 Z2
(KREISTASCHE D30 TIEFE 5 - HELIXEINTAUCHEN)
N400 G0 X55 Y40
N410 G1 Z-1 F150
N420 G2 X55 Y40 Z-3.5 I-5 J0 F250
N430 G2 X55 Y40 Z-6 I-5 J0
N440 G2 X55 Y40 I-5 J0
N450 G1 X60 F500
N460 G2 X60 Y40 I-10 J0
N470 G1 X50
N480 G0 Z50 M9
(4 DURCHGANGSBOHRUNGEN D8)
N490 T2 M6 (SPIRALBOHRER D8)
N500 S2000 F200 M13
N510 G0 X15 Y15 Z2
N520 G1 Z-23.5
N530 G0 Z2
N540 G0 X85
N550 G1 Z-23.5
N560 G0 Z2
N570 G0 Y65
N580 G1 Z-23.5
N590 G0 Z2
N600 G0 X15
N610 G1 Z-23.5
N620 G0 Z50 M9
(FASEN AN TASCHE UND BOHRUNGEN)
N630 T4 M6 (FASENFRAESER 90 GRAD)
N640 S4000 F300 M13
N650 G0 X63.5 Y40 Z2
N660 G1 Z-2.5 F100
N670 G3 X63.5 Y40 I-13.5 J0 F300
N680 G1 X50
N690 G0 Z2
N700 G0 X15 Y15
N710 G1 Z-5 F100
N720 G0 Z2
N730 G0 X85
N740 G1 Z-5
N750 G0 Z2
N760 G0 Y65
N770 G1 Z-5
N780 G0 Z2
N790 G0 X15
N800 G1 Z-5
N810 G0 Z100 M9
N820 M5
N830 M30
`
  },
  {
    id: 'kontur', name: 'Außenkontur mit Radiuskorrektur G41, G46 und RN',
    code: `%200 (AUSSENKONTUR 90x70 MIT RADIUSKORREKTUR)
(KONTUR WIRD AUF DEM FERTIGMASS PROGRAMMIERT)
N10 G17 G54 G90 G94
N20 T1 M6 (SCHAFTFRAESER D10)
N30 S3200 F400 M13
N40 G0 X-20 Y30 Z10
(ANFAHREN IM VIERTELKREIS, GLEICHLAUF MIT G41)
N50 G41 G46 RR8 X5 Y40 Z-5 WV2
N60 G1 Y75 RN10
N70 X95 RN10
N80 Y5 RN-5
N90 X5 RN-5
N100 Y40
(ABFAHREN IM VIERTELKREIS)
N110 G40 G46 RR8 WV5
(INNENKONTUR: LANGLOCH 20 BREIT, G41 UND HALBKREIS)
N120 G0 X50 Y40 Z5
N130 G41 G47 RR2.5 X40 Y40 Z-4 WV2
N140 G1 Y30
N150 G3 X60 Y30 R10
N160 G1 Y50
N170 G3 X40 Y50 R10
N180 G1 Y40
N190 G40 G47 RR2.5 WV5
N200 G0 Z50 M9
N210 M5
N220 M30
`
  },
  {
    id: 'zyklen', name: 'Zyklen: Taschen, Nut, Bohrbilder, Gewinde',
    code: `%300 (ZYKLEN: TASCHEN, NUT, BOHRBILDER, GEWINDE)
N10 G17 G54 G90 G94
N20 T1 M6 (SCHAFTFRAESER D10)
N30 S3200 F500 M13
(RECHTECKTASCHE 40x30 R6: SCHRUPPEN UND SCHLICHTEN)
N40 G72 ZA-6 LP40 BP30 D3 V2 RN6 AK0.5 AL0.2 E150 H14 W10
N50 G79 X30 Y45 Z0
(KREISTASCHE R16 MIT ZAPFEN R4)
N60 G73 ZI-5 R16 RZ4 D2.5 V2 E150 H1 W10
N70 G79 X75 Y45 Z0
(NUT 40x12)
N80 G74 ZI-3 LP40 BP12 D1.5 V2 EP0 H1 W10
N90 G79 X50 Y14 Z0
(ZENTRIEREN: LOCHREIHE UND LOCHKREIS IM TASCHENBODEN)
N100 T7 M6 (NC-ANBOHRER)
N110 S2500 F250 M13
N120 G81 ZI-2.5 V2 W10
N130 G76 X15 Y72 Z0 AS0 D23.333 O4
N140 G77 IA30 JA45 R9 AN90 AI120 O3 Z-6
(BOHREN MIT SPANBRUCH)
N150 T9 M6 (SPIRALBOHRER 6,8)
N160 S2300 F230 M13
N170 G82 ZI-16 D6 V2 W10
N180 G76 X15 Y72 Z0 AS0 D23.333 O4
N190 G77 IA30 JA45 R9 AN90 AI120 O3 Z-6
(GEWINDE M8 IN DER LOCHREIHE)
N200 T8 M6 (GEWINDEBOHRER M8)
N210 S400 M13
N220 G84 ZI-12 F1.25 M3 V3 W10
N230 G76 X15 Y72 Z0 AS0 D23.333 O4
N240 G0 Z100 M9
N250 M5
N260 M30
`
  },
  {
    id: 'sonder', name: 'Zapfen, Stufe, Fase, Bohr- und Gewindefräsen',
    code: `%500 (ZAPFEN, STUFE, FASE, G87, G88)
N10 G17 G54 G90 G94
(RECHTECKTASCHE MIT ZAPFEN, ZAPFEN 4 MM NIEDRIGER)
N180 T1 M6 (SCHAFTFRAESER D10)
N190 S3200 F600 M13
N200 G72 ZA-8 LP44 BP36 RN6 LZ16 BZ12 RZ3 HI4 D2 V2 AK0.4 AL0.2 E150 H14 W10
N210 G79 X28 Y44 Z0
(KREISTASCHE MIT STUFE)
N220 G73 ZA-10 R10 D2.5 V2 QM2 BA4 WA3 E150 H14 W10
N230 G79 X75 Y56 Z0
(BOHRFRAESEN KERNLOCH 18,5 FUER M20x1,5)
N240 G87 ZA-16 R9.25 D2 V2 BG3 W10
N250 G79 X75 Y22 Z0
(FASEN AN TASCHE UND ZAPFEN)
N260 T4 M6 (FASENFRAESER 90 GRAD)
N270 S6000 F500 M13
N280 G72 ZA-8 LP44 BP36 RN6 LZ16 BZ12 RZ3 HI4 D2 V2 QM-1 CB1 W10
N290 G79 X28 Y44 Z0
(INNENGEWINDE M20x1,5 VON UNTEN NACH OBEN)
N300 T10 M6 (GEWINDEFRAESER P1,5)
N310 S5000 F400 M13
N320 G88 ZA-15 DN20 D-1.5 Q7 V2 BG3 W10
N330 G79 X75 Y22 Z0
N340 G0 Z100 M9
N350 M5
N360 M30
`
  },
  {
    id: 'polar', name: 'Polarkoordinaten, Unterprogramm, Drehung',
    code: `%400 (POLARKOORDINATEN, UNTERPROGRAMM, DREHUNG)
N10 G17 G54 G90 G94
N20 T3 M6 (RADIUSFRAESER D6)
N30 S6000 F600 M13
(SECHSECK MIT POLARKOORDINATEN, POL IN DER MITTE)
N40 G0 X80 Y40 Z2
N50 G1 Z-1 F200
N60 G11 IA50 JA40 RP30 AP60 F600
N70 G11 AP120
N80 G11 AP180
N90 G11 AP240
N100 G11 AP300
N110 G11 AP360
N120 G0 Z2
(HALBKREIS UM DEN POL)
N130 G10 RP20 AP0
N140 G1 Z-1 F200
N150 G13 AP180 F600
N160 G0 Z2
(UNTERPROGRAMM SECHSMAL, JEWEILS UM 60 GRAD GEDREHT)
N170 G59 XA50 YA40
N180 G22 L10
N190 G59 WI60
N200 G23 N180 N190 H5
N210 G50
N220 G0 Z50 M9
N230 M30

%L10 (TROPFEN)
N10 G0 X8 Y0 Z2
N20 G1 Z-1.5 F200
N30 G1 X13 F600
N40 G2 X13 Y0 I1.5 J0
N50 G0 Z2
N60 M17
`
  },
  {
    id: 'radien', name: 'Radien mit R, inkremental (G91) und Ebene G18',
    code: `%200 (KREISBOEGEN MIT R, G91 UND G18)
N10 G17 G54 G90 G94
N20 T3 M6 (RADIUSFRAESER D6)
N30 S6000 F600 M13
(WELLENLINIE AUS ZWEI HALBKREISEN)
N40 G0 X15 Y20 Z2
N50 G1 Z-1.5 F200
N60 G1 X40 F600
N70 G3 X60 Y20 R10
N80 G2 X80 Y20 R10
N90 G1 X85
(INKREMENTAL WEITER)
N100 G91 G1 Y50
N110 G1 X-20
(BOGEN GROESSER 180 GRAD: R NEGATIV)
N120 G90 G2 X35 Y70 R-20
N130 G1 X15
N140 G1 Y45
N150 G0 Z5
(HOHLKEHLE IN DER ZX-EBENE)
N160 G0 X20 Y5
N170 G1 Z0 F200
N180 G18 G2 X40 Z0 R14.5 F400
N190 G1 X80
N200 G3 X60 Z0 R14.5
N210 G17 G0 Z50 M9
N220 M5
N230 M30
`
  },
  {
    id: 'vorlage', name: 'Leere Vorlage',
    code: `%1 (NEUES PROGRAMM)
N10 G17 G54 G90 G94
N20 T1 M6
N30 S3000 F400 M13
N40 G0 X0 Y0 Z5
(HIER PROGRAMMIEREN)
N90 G0 Z100 M9
N100 M5
N110 M30
`
  }
];
/* Jedes Beispiel ist ein Projekt mit eigener Einrichtung: nur die benötigten Werkzeuge, Rohteil, Werkstoff, Nullpunkt */
(() => {
  const mk = (nrs, stock = {}, extra = {}) => {
    const st = { ...DEFAULTS.stock, ...stock };
    return {
      v: 7,
      tools: DEFAULTS.tools.filter(t => !nrs || nrs.includes(t.nr)).map(t => ({ ...t, ...(extra[t.nr] || {}) })),
      stock: st,
      zero: { ...JSON.parse(JSON.stringify(DEFAULTS.zero)), G54: { x: st.x0, y: st.y0, z: 12 + st.H } },
      machine: JSON.parse(JSON.stringify(DEFAULTS.machine))
    };
  };
  const S = {
    grundplatte: mk([5, 1, 2, 4], { mat: 'alu' }),
    kontur: mk([1], { mat: 'steel' }),
    zyklen: mk([1, 7, 9, 8], { mat: 'alu' }),
    sonder: mk([1, 4, 10], { mat: 'alu' }),
    polar: mk([3], { mat: 'pom' }),
    radien: mk([3], { mat: 'alu' }),
    vorlage: mk(null, { mat: 'alu' })
  };
  for (const ex of EXAMPLES) ex.setup = S[ex.id] || mk(null);
})();
if (typeof module !== 'undefined') module.exports = { DEFAULTS, EXAMPLES, TOOL_TYPES };

