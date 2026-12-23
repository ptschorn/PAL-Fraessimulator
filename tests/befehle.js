/* Lädt die Befehle für die Tests wie js/sim/befehle-laden.js im Browser:  require('./befehle')('fraesen' | 'drehen') */
const fs = require('fs'), path = require('path');
module.exports = bereich => {
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'befehle', bereich + '.json'), 'utf8'));
  if (d.format !== 'pal-befehle' || !Array.isArray(d.befehle)) throw new Error(`befehle/${bereich}.json ist keine Befehlsdatei`);
  for (const l of d.befehle) { if (l.exs && l.exs.length) l.ex = l.exs[0].code; l.p = l.p || []; }
  return d.befehle;
};
