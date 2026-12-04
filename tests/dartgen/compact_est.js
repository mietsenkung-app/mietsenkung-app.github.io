// Bringt die Ausgabe von gen_estimate.dart in das Repo-Format (eine Zeile je Fall).
const fs = require('fs');
const fx = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const O = ['hasEntitlement','isEstimation','steps','grossReductionPercent','grossReductionRappen','netReductionRappen','newNetRentRappen','teuerungPercent','teuerungRappen','costIncreasePercent','costIncreaseRappen','rateAtAdjustment','currentRate','displayMonthlyChf','displayYearlyChf'];
const doc = {
  about: 'Sollwerte fuer den Schaetzmodus aus dem ECHTEN Dart-Rechenkern der App (findHighestRateInWindow, estimateForRange in lib/core/utils/reduction_calculator.dart; Ablauf wie wizardResultProvider), erzeugt mit tests/dartgen/bin/gen_estimate.dart. Nicht von Hand aendern.',
  generated: process.argv[4],
  timezone: 'Europe/Zurich',
  history: fx.history,
  likLast: fx.likLast,
  outColumns: O,
  wizardColumns: ['netRentRappen', 'minYearsAgo', 'maxYearsAgo', 'now', 'highestDate', 'highestRate', 'likAtAdjustment', '...outColumns'],
  rawColumns: ['netRent', 'minYearsAgo', 'maxYearsAgo', 'currentRate', 'now', 'likAtAdjustment', 'likCurrent', 'highestDate', 'highestRate', '...outColumns'],
  wizard: fx.wizard,
  raw: fx.raw,
};
let s = '{\n';
for (const k of Object.keys(doc)) {
  if (k === 'wizard' || k === 'raw') s += JSON.stringify(k) + ': [\n' + doc[k].map((row) => JSON.stringify(row)).join(',\n') + '\n]';
  else s += JSON.stringify(k) + ': ' + JSON.stringify(doc[k]);
  s += k === 'raw' ? '\n' : ',\n';
}
s += '}\n';
JSON.parse(s);
fs.writeFileSync(process.argv[3], s);
console.log(doc.wizard.length, doc.raw.length, s.length);
