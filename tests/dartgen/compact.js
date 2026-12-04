const fs = require('fs');
const fx = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const data = require(process.argv[2] + '/assets/rechner-daten.js');
const O = ['hasEntitlement','steps','grossReductionPercent','grossReductionRappen','netReductionRappen','newNetRentRappen','teuerungPercent','teuerungRappen','costIncreasePercent','costIncreaseRappen','rateAtAdjustment','currentRate','displayMonthlyChf','displayYearlyChf'];
const o = (c) => O.map((k) => c.out[k] === true ? 1 : c.out[k] === false ? 0 : c.out[k]);
const w = fx.wizard;
const pickW = [...w.slice(0, 400), ...w.slice(400, 700), ...w.slice(w.length - 1500, w.length - 1200)];
const r = fx.raw;
const pickR = r.slice(0, 409);
const doc = {
  about: 'Sollwerte aus dem ECHTEN Dart-Rechenkern der App (lib/core/utils/reduction_calculator.dart, reference_rates.dart, lik_index.dart), erzeugt am 2026-12-04 mit einem temporaeren Dart-Skript ausserhalb des Repos. Nicht von Hand aendern.',
  timezone: 'Europe/Zurich',
  outColumns: O,
  wizardColumns: ['netRentRappen', 'adjustment', 'now', 'likAtAdjustment', 'inDays', '...outColumns'],
  rawColumns: ['netRent', 'rateAtAdjustment', 'currentRate', 'adjustmentDate', 'calculationDate', 'likAtAdjustment', 'likCurrent', '...outColumns'],
  data: data,
  wizard: pickW.map((c) => [c.in.netRentRappen, c.in.adjustment, c.in.now, c.likAtAdjustment, c.days, ...o(c)]),
  raw: pickR.map((c) => [c.in.netRent, c.in.rateAtAdjustment, c.in.currentRate, c.in.adjustmentDate, c.in.calculationDate, c.in.likAtAdjustment, c.in.likCurrent, ...o(c)]),
};
let s = '{\n';
for (const k of Object.keys(doc)) {
  if (k === 'wizard' || k === 'raw') s += JSON.stringify(k) + ': [\n' + doc[k].map((row) => JSON.stringify(row)).join(',\n') + '\n]';
  else s += JSON.stringify(k) + ': ' + JSON.stringify(doc[k]);
  s += k === 'raw' ? '\n' : ',\n';
}
s += '}\n';
JSON.parse(s);
fs.writeFileSync(process.argv[2] + '/tests/rechner-paritaet.fixtures.json', s);
console.log(pickW.length, pickR.length, s.length, pickW.filter(c => c.out.hasEntitlement).length, pickR.filter(c => c.out.hasEntitlement).length);
