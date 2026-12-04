'use strict';
// Paritaetstest: Web-Rechner (assets/rechner.js) gegen den Dart-Rechenkern der App.
//
// Aufruf (aus website/):   node --test tests/rechner-paritaet.test.js
//
// Teil A: Faelle aus den bestehenden Dart-Unit-Tests der App. Die Quelle steht
//         je Fall im Kommentar. Wo der Dart-Test nur eine Toleranz prueft
//         (closeTo, greaterThan), wird dieselbe Toleranz geprueft UND zusaetzlich
//         der exakte Rappenwert, den der echte Dart-Code fuer diese Eingabe liefert.
// Teil B: 1409 Faelle aus tests/rechner-paritaet.fixtures.json. Die Sollwerte
//         stammen aus dem echten Dart-Code (reduction_calculator.dart,
//         reference_rates.dart, lik_index.dart), erzeugt am 04.12.2026.
//         Verglichen wird bitgenau (auch die Prozentwerte als double).
// Teil C: Verhalten der Seite: wann sie rechnet, wann sie auf die App verweist.
// Teil D: assets/rechner-daten.js ist synchron mit firebase/functions/data.
//
// Die App rechnet mit lokaler Zeit (DateTime.now().difference(...).inDays), das
// Ergebnis haengt also an der Zeitzone. Sollwerte gelten fuer Europe/Zurich.
process.env.TZ = 'Europe/Zurich';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const R = require('../assets/rechner.js');
const fixtures = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'rechner-paritaet.fixtures.json'), 'utf8'),
);

// Dart DateTime(y, m, d[, h, min]) in lokaler Zeit.
const dt = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min, 0, 0);
// 'YYYY-MM-DD' oder 'YYYY-MM-DDTHH:MM:00' -> lokales Datum.
function parseLocal(s) {
  const [datePart, timePart] = s.split('T');
  const date = R.parseIsoDate(datePart);
  if (timePart) {
    const [h, min] = timePart.split(':').map(Number);
    date.setHours(h, min, 0, 0);
  }
  return date;
}
const closeTo = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} nicht innerhalb ${expected} +/- ${tolerance}`);

// Eingefrorener Datenstand der Fixtures (= Stand der Dart-Konstanten am 04.12.2026),
// damit die Faelle nicht kippen, wenn spaeter ein neuer Satz dazukommt.
const HISTORY = fixtures.data.referenceRates.history;

test('Zeitzone Europe/Zurich ist aktiv (Voraussetzung fuer alle Sollwerte)', () => {
  assert.equal(new Date(2027, 0, 15).getTimezoneOffset(), -60);
  assert.equal(new Date(2027, 5, 15).getTimezoneOffset(), -120);
});

// ---------------------------------------------------------------------------
// Teil A: Faelle aus den Dart-Unit-Tests
// ---------------------------------------------------------------------------

// Quelle: test/unit/utils/reduction_calculator_test.dart
//         'calculates reduction for single rate step (1.50% → 1.25%)'
test('A01 ein Schritt 1.50 auf 1.25, CHF 1850', () => {
  const r = R.calculate({
    netRent: 185000, rateAtAdjustment: 150, currentRate: 125,
    adjustmentDate: dt(2022, 3, 1), calculationDate: dt(2025, 4, 1),
  });
  assert.equal(r.hasEntitlement, true);
  closeTo(r.grossReductionPercent, 2.91, 0.01);
  assert.ok(r.grossReductionRappen > 0);
  assert.ok(r.netReductionRappen > 0);
  assert.ok(r.newNetRentRappen < 185000);
  // Exakt laut Dart-Code:
  assert.equal(r.grossReductionRappen, 5388);
  assert.equal(r.netReductionRappen, 2537);
  assert.equal(r.newNetRentRappen, 182463);
  assert.equal(r.costIncreaseRappen, 2852);
});

// Quelle: reduction_calculator_test.dart 'returns no entitlement when rates are equal'
test('A02 kein Anspruch bei gleichem Satz', () => {
  const r = R.calculate({
    netRent: 185000, rateAtAdjustment: 125, currentRate: 125,
    adjustmentDate: dt(2024, 1, 1), calculationDate: dt(2025, 4, 1),
  });
  assert.equal(r.hasEntitlement, false);
  assert.equal(r.grossReductionRappen, 0);
});

// Quelle: reduction_calculator_test.dart 'returns no entitlement when current rate is higher'
test('A03 kein Anspruch bei gestiegenem Satz', () => {
  const r = R.calculate({
    netRent: 185000, rateAtAdjustment: 125, currentRate: 150,
    adjustmentDate: dt(2020, 3, 1), calculationDate: dt(2023, 7, 1),
  });
  assert.equal(r.hasEntitlement, false);
});

// Quelle: reduction_calculator_test.dart
//         'calculates reduction for multiple rate steps (2.00% → 1.25%)'
test('A04 drei Schritte 2.00 auf 1.25, CHF 2000', () => {
  const r = R.calculate({
    netRent: 200000, rateAtAdjustment: 200, currentRate: 125,
    adjustmentDate: dt(2014, 6, 1), calculationDate: dt(2025, 4, 1),
  });
  assert.equal(r.hasEntitlement, true);
  closeTo(r.grossReductionPercent, 8.257, 0.01);
  assert.equal(r.steps, 3);
  // Exakt laut Dart-Code:
  assert.equal(r.grossReductionRappen, 16514);
  assert.equal(r.netReductionRappen, 5680);
  assert.equal(r.newNetRentRappen, 194320);
});

// Quelle: reduction_calculator_test.dart 'calculates monthly and yearly savings'
test('A05 Jahresbetrag ist zwoelfmal der Monatsbetrag', () => {
  const r = R.calculate({
    netRent: 185000, rateAtAdjustment: 150, currentRate: 125,
    adjustmentDate: dt(2022, 3, 1), calculationDate: dt(2025, 4, 1),
  });
  assert.ok(r.monthlySavingsRappen > 0);
  assert.equal(r.yearlySavingsRappen, r.monthlySavingsRappen * 12);
  assert.equal(r.yearlySavingsRappen, 30444); // exakt laut Dart-Code
});

// Quelle: reduction_calculator_test.dart 'newNetRent equals netRent when no entitlement'
test('A06 neuer Mietzins gleich altem ohne Anspruch', () => {
  const r = R.calculate({
    netRent: 185000, rateAtAdjustment: 125, currentRate: 125,
    adjustmentDate: dt(2024, 1, 1), calculationDate: dt(2025, 4, 1),
  });
  assert.equal(r.newNetRentRappen, 185000);
});

// Quelle: reduction_calculator_test.dart 'grossReductionChf is zero when cost
//         offset consumes all gross reduction (hasEntitlement=false)'
test('A07 Kostensteigerung frisst die ganze Senkung', () => {
  const r = R.calculate({
    netRent: 185000, rateAtAdjustment: 150, currentRate: 125,
    adjustmentDate: dt(2005, 1, 1), calculationDate: dt(2025, 1, 1),
  });
  assert.equal(r.hasEntitlement, false);
  assert.equal(r.grossReductionRappen, 0);
  assert.equal(r.steps, 0);
  assert.equal(r.newNetRentRappen, 185000);
  assert.equal(r.costIncreaseRappen, 18500); // exakt laut Dart-Code
});

// Quelle: test/unit/utils/reduction_calculator_golden_test.dart
//         'S1. CHF 1500, 1-step 1.5→1.25 over 27 months → CHF 18.40 Senkung'
test('A08 Golden S1 (Mietzinsrechner der Zuercher Gerichte)', () => {
  const r = R.calculate({
    netRent: 150000, rateAtAdjustment: 150, currentRate: 125,
    adjustmentDate: dt(2023, 5, 1), calculationDate: dt(2025, 8, 1),
    likAtAdjustment: 114.3, likCurrent: 115.9,
  });
  assert.equal(r.hasEntitlement, true);
  closeTo(r.netReductionRappen, 1840, 200);
  closeTo(r.teuerungPercent, 0.56, 0.05);
  // Exakt laut Dart-Code:
  assert.equal(r.netReductionRappen, 1839);
  assert.equal(r.teuerungRappen, 840);
  assert.equal(r.costIncreaseRappen, 1690);
});

// Quelle: reduction_calculator_golden_test.dart
//         'S2. CHF 1500, 2-step 1.75→1.25 over 20 months → CHF 64.00 Senkung'
test('A09 Golden S2', () => {
  const r = R.calculate({
    netRent: 150000, rateAtAdjustment: 175, currentRate: 125,
    adjustmentDate: dt(2023, 12, 1), calculationDate: dt(2025, 8, 1),
    likAtAdjustment: 114.3, likCurrent: 115.9,
  });
  assert.equal(r.hasEntitlement, true);
  closeTo(r.netReductionRappen, 6400, 200);
  assert.equal(r.netReductionRappen, 6402); // exakt laut Dart-Code
  assert.equal(r.grossReductionRappen, 8491);
});

// Quelle: reduction_calculator_golden_test.dart
//         'S3. CHF 1500, 2-step 1.75→1.25 over 119 months → no Senkungsanspruch'
test('A10 Golden S3, kein Anspruch', () => {
  const r = R.calculate({
    netRent: 150000, rateAtAdjustment: 175, currentRate: 125,
    adjustmentDate: dt(2015, 9, 1), calculationDate: dt(2025, 8, 1),
    likAtAdjustment: 107.1, likCurrent: 115.9,
  });
  assert.equal(r.hasEntitlement, false);
  assert.equal(r.netReductionRappen, 0);
  // Die Gegenrechnung bleibt ausgewiesen (exakt laut Dart-Code):
  assert.equal(r.teuerungRappen, 4930);
  assert.equal(r.costIncreaseRappen, 7437);
});

// Quelle: test/unit/reduction_calculator_sentinel_test.dart 'a real result is not the sentinel'
test('A11 echtes Ergebnis mit Anspruch (CHF 1600, 1.75 auf 1.25)', () => {
  const r = R.calculate({
    netRent: 160000, rateAtAdjustment: 175, currentRate: 125,
    adjustmentDate: dt(2020, 1, 1), calculationDate: dt(2026, 5, 1),
  });
  assert.equal(r.hasEntitlement, true);
  assert.equal(r.netReductionRappen, 3995); // exakt laut Dart-Code
});

// Quelle: test/unit/constants/reference_rates_test.dart
//         'rateAt before first history entry returns first rate'
test('A12 rateAt vor dem ersten Eintrag', () => {
  assert.equal(R.rateAt(HISTORY, dt(2008, 1, 1)), 350);
});

// Quelle: reference_rates_test.dart 'rateAt on exact valid-from date returns that rate'
test('A13 rateAt am Stichtag', () => {
  assert.equal(R.rateAt(HISTORY, dt(2008, 9, 10)), 350);
});

// Quelle: reference_rates_test.dart 'rateAt one day before first entry returns first rate'
test('A14 rateAt einen Tag vor dem ersten Eintrag', () => {
  assert.equal(R.rateAt(HISTORY, dt(2008, 9, 9)), 350);
});

// Quelle: reference_rates_test.dart 'rateAt returns correct rate for mid-history date'
test('A15 rateAt 01.07.2023', () => {
  assert.equal(R.rateAt(HISTORY, dt(2023, 7, 1)), 150);
});

// Quelle: reference_rates_test.dart 'rateAt on 2025-04-01 returns 150 (1.50% since 04.03.2025)'
test('A16 rateAt 01.04.2025', () => {
  assert.equal(R.rateAt(HISTORY, dt(2025, 4, 1)), 150);
});

// Quelle: reference_rates_test.dart 'rateAt after last known entry returns latest rate'
test('A17 rateAt nach dem letzten Eintrag', () => {
  assert.equal(R.rateAt(HISTORY, dt(2026, 1, 1)), 125);
});

// Quelle: reference_rates_test.dart 'current returns latest rate'
test('A18 aktueller Satz', () => {
  assert.equal(R.currentRate(HISTORY), 125);
});

// Quelle: reference_rates_test.dart 'currentFormatted returns "1.25%"'
test('A19 aktueller Satz formatiert', () => {
  assert.equal(R.formatRate(R.currentRate(HISTORY)), '1.25%');
});

// Quelle: reference_rates_test.dart 'format(175) returns "1.75%"'
test('A20 format(175)', () => {
  assert.equal(R.formatRate(175), '1.75%');
});

// Quelle: reference_rates_test.dart 'format(200) returns "2.00%"'
test('A21 format(200)', () => {
  assert.equal(R.formatRate(200), '2.00%');
});

// Quelle: reference_rates_test.dart 'history is sorted chronologically'
test('A22 Historie ist chronologisch sortiert', () => {
  for (let i = 1; i < HISTORY.length; i++) {
    assert.ok(HISTORY[i].validFrom > HISTORY[i - 1].validFrom, `Eintrag ${i}`);
  }
});

// Testdaten aus test/unit/services/reference_data_snapshot_test.dart
// (group 'ReferenceDataSnapshot lookups', setUp).
const SNAPSHOT_HISTORY = [
  { validFrom: '2020-03-02', rate: 125 },
  { validFrom: '2023-06-02', rate: 150 },
  { validFrom: '2023-12-01', rate: 175 },
  { validFrom: '2024-12-02', rate: 150 },
  { validFrom: '2025-03-03', rate: 125 },
];
const SNAPSHOT_LIK = [
  { validFrom: '2020-12-01', value: 100.0 },
  { validFrom: '2023-06-01', value: 105.5 },
  { validFrom: '2024-06-01', value: 106.5 },
  { validFrom: '2026-03-01', value: 107.8 },
];

// Quelle: reference_data_snapshot_test.dart 'rateAt returns the rate valid on a given date'
test('A23 Snapshot rateAt', () => {
  assert.equal(R.rateAt(SNAPSHOT_HISTORY, dt(2024, 1, 15)), 175);
  assert.equal(R.rateAt(SNAPSHOT_HISTORY, dt(2025, 1, 15)), 150);
  assert.equal(R.rateAt(SNAPSHOT_HISTORY, dt(2026, 4, 1)), 125);
});

// Quelle: reference_data_snapshot_test.dart 'likAt returns the value valid on a given date'
test('A24 Snapshot likAt', () => {
  assert.equal(R.likAt(SNAPSHOT_LIK, dt(2023, 6, 15)), 105.5);
  assert.equal(R.likAt(SNAPSHOT_LIK, dt(2024, 6, 15)), 106.5);
  assert.equal(R.likAt(SNAPSHOT_LIK, dt(2026, 4, 21)), 107.8);
});

// Quelle: reference_data_snapshot_test.dart
//         'lookups return earliest value for dates before series start'
test('A25 Snapshot vor Beginn der Reihe', () => {
  assert.equal(R.rateAt(SNAPSHOT_HISTORY, dt(2000, 1, 1)), 125);
  assert.equal(R.likAt(SNAPSHOT_LIK, dt(2000, 1, 1)), 100.0);
});

// Quelle: reference_data_snapshot_test.dart
//         'parses the referenceData Cloud Function payload end-to-end' (currentLik)
test('A26 aktueller LIK ist der juengste Eintrag', () => {
  assert.equal(R.currentLik(SNAPSHOT_LIK), 107.8);
});

// Quelle: test/unit/widgets/dashboard/status_card_state_test.dart
//         'mirrors the brief-PDF floor-of-difference formula'
test('A27 parityFloorChf 1828 minus 1741 gleich 87', () => {
  assert.equal(R.parityFloorChf(174150, 8650), 87);
});

// Quelle: status_card_state_test.dart 'matches the canonical fixture (CHF 50 reduction)'
test('A28 parityFloorChf Standardfall CHF 50', () => {
  assert.equal(R.parityFloorChf(155000, 5000), 50);
});

// Quelle: test/unit/services/lease_persistence_service_test.dart
//         'exact-date mode: stores picked date and rate-at-that-date'
test('A29 Wizard mit genauem Datum 02.12.2024 nimmt 1.75 %', () => {
  assert.equal(R.rateAt(HISTORY, dt(2024, 12, 2)), 175);
  const fresh = withFreshStamp(fixtures.data, '2026-04-24');
  const res = R.evaluate(
    { rentChf: '1800', adjustmentIso: '2024-12-02', contractType: 'normal' },
    fresh, dt(2026, 4, 24),
  );
  assert.equal(res.status, 'result');
  assert.equal(res.result.rateAtAdjustment, 175);
});

// Quelle: test/bdd/result/no_entitlement_why_block_test.dart
//         'When the rate dropped but offsets ate it Then the offset explanation is shown'
//         (teuerungChf 4500 -> '45', costIncreaseChf 3000 -> '30')
test('A30 Betraege der Gegenrechnung in ganzen Franken', () => {
  assert.equal(R.formatChf(Math.trunc(4500 / 100)), '45');
  assert.equal(R.formatChf(Math.trunc(3000 / 100)), '30');
});

// ---------------------------------------------------------------------------
// Teil B: Sollwerte aus dem echten Dart-Code (Fixtures)
// ---------------------------------------------------------------------------

function withFreshStamp(data, iso) {
  return {
    referenceRates: { ...data.referenceRates, dataAsOf: iso },
    lik: { ...data.lik, dataAsOf: iso },
  };
}

const OUT = fixtures.outColumns;
function expectedOut(row, offset) {
  const out = {};
  OUT.forEach((key, i) => { out[key] = row[offset + i]; });
  out.hasEntitlement = out.hasEntitlement === 1;
  return out;
}
function assertSameResult(r, exp, label) {
  for (const key of OUT) {
    if (key === 'displayMonthlyChf' || key === 'displayYearlyChf') continue;
    assert.ok(Object.is(r[key], exp[key]) || r[key] === exp[key], `${label}: ${key} ist ${r[key]}, Dart sagt ${exp[key]}`);
  }
  assert.equal(r.monthlySavingsRappen, exp.netReductionRappen, `${label}: monthlySavings`);
  assert.equal(r.yearlySavingsRappen, exp.netReductionRappen * 12, `${label}: yearlySavings`);
}

test(`B1 ${fixtures.wizard.length} Wizard-Faelle (Miete, Datum, Zeitpunkt) wie in der App`, () => {
  assert.ok(fixtures.wizard.length >= 1000);
  let withEntitlement = 0;
  for (const row of fixtures.wizard) {
    const [netRentRappen, adjustment, nowText, likAtAdjustment, days] = row;
    const exp = expectedOut(row, 5);
    const now = parseLocal(nowText);
    const label = `Miete ${netRentRappen} Rp, Datum ${adjustment}, jetzt ${nowText}`;

    assert.equal(R.inDays(R.parseIsoDate(adjustment), now), days, `${label}: inDays`);
    assert.equal(R.likAt(fixtures.data.lik.series, R.parseIsoDate(adjustment)), likAtAdjustment, `${label}: likAt`);

    const res = R.evaluate(
      { rentChf: String(netRentRappen / 100), adjustmentIso: adjustment, contractType: 'normal' },
      withFreshStamp(fixtures.data, nowText.slice(0, 10)),
      now,
    );
    assert.equal(res.status, 'result', label);
    assertSameResult(res.result, exp, label);
    assert.equal(res.display.monthlyChf, exp.displayMonthlyChf, `${label}: CHF pro Monat`);
    assert.equal(res.display.yearlyChf, exp.displayYearlyChf, `${label}: CHF pro Jahr`);
    if (exp.hasEntitlement) withEntitlement++;
  }
  // Die Stichprobe muss beide Seiten enthalten, sonst prueft sie nichts.
  assert.ok(withEntitlement > 300 && withEntitlement < fixtures.wizard.length - 100);
});

test(`B2 ${fixtures.raw.length} freie Faelle des Rechenkerns (alle Satzbaender, Rappenmieten, mit und ohne LIK)`, () => {
  assert.ok(fixtures.raw.length >= 400);
  for (const row of fixtures.raw) {
    const [netRent, rateAtAdjustment, currentRate, adjustmentDate, calculationDate, likAtAdjustment, likCurrent] = row;
    const exp = expectedOut(row, 7);
    const label = `raw ${JSON.stringify(row.slice(0, 7))}`;
    const r = R.calculate({
      netRent, rateAtAdjustment, currentRate,
      adjustmentDate: parseLocal(adjustmentDate),
      calculationDate: parseLocal(calculationDate),
      likAtAdjustment, likCurrent,
    });
    assertSameResult(r, exp, label);
    assert.equal(R.parityFloorChf(r.newNetRentRappen, r.monthlySavingsRappen), exp.displayMonthlyChf, `${label}: CHF pro Monat`);
  }
});

test('B3 Tageszaehlung ueber die Zeitumstellung wie Dart (Differenz echter Zeitpunkte, abgeschnitten)', () => {
  // Winterdatum bis Sommerdatum um Mitternacht: eine Stunde fehlt, also ein Tag weniger.
  assert.equal(R.inDays(dt(2022, 3, 1), dt(2025, 4, 1)), 1126);
  // Sommer bis Winter: volle Tage.
  assert.equal(R.inDays(dt(2023, 5, 1), dt(2025, 12, 1)), 945);
});

// ---------------------------------------------------------------------------
// Teil C: Verhalten der Seite
// ---------------------------------------------------------------------------

const NOW = dt(2026, 12, 4, 10, 30);
const base = { rentChf: '1850', adjustmentIso: '2024-07-01', contractType: 'normal', dateUnknown: false };

test('C1 Index- oder Staffelmiete: kein Ergebnis, Verweis auf die App', () => {
  const res = R.evaluate({ ...base, contractType: 'index' }, fixtures.data, NOW);
  assert.deepEqual(res, { status: 'app', reason: 'contract-type' });
});

test('C2 Datum unbekannt: kein Ergebnis, Verweis auf die App (dort Schaetzung)', () => {
  const res = R.evaluate({ ...base, adjustmentIso: '', dateUnknown: true }, fixtures.data, NOW);
  assert.deepEqual(res, { status: 'app', reason: 'date-unknown' });
});

test('C3 Datum vor dem 15.09.2008 (Untergrenze des App-Wizards): Verweis auf die App', () => {
  assert.equal(R.evaluate({ ...base, adjustmentIso: '2008-09-14' }, fixtures.data, NOW).reason, 'date-too-old');
  assert.equal(R.evaluate({ ...base, adjustmentIso: '2008-09-15' }, fixtures.data, NOW).status, 'result');
});

test('C4 veraltete Referenzdaten: kein Ergebnis, Verweis auf die App', () => {
  // Referenzzinssatz: Schwelle 150 Tage ab dataAsOf, LIK: 55 Tage.
  const data = withFreshStamp(fixtures.data, '2026-12-01');
  assert.equal(R.evaluate(base, data, dt(2027, 1, 25)).status, 'result'); // 55 Tage
  assert.deepEqual(R.evaluate(base, data, dt(2027, 1, 26, 12)), { status: 'app', reason: 'stale-data' }); // 56 Tage
  const ratesOld = { referenceRates: { ...fixtures.data.referenceRates, dataAsOf: '2026-06-01' }, lik: data.lik };
  assert.equal(R.evaluate(base, ratesOld, dt(2026, 12, 4)).reason, 'stale-data'); // 186 Tage
});

test('C5 ungueltige Eingaben liefern kein Ergebnis', () => {
  for (const rent of ['', '0', '-5', '1850.50', '1850,50', 'abc', '100000', '1e3']) {
    assert.deepEqual(R.evaluate({ ...base, rentChf: rent }, fixtures.data, NOW), { status: 'invalid', reason: 'rent' }, rent);
  }
  assert.equal(R.evaluate({ ...base, adjustmentIso: '' }, fixtures.data, NOW).reason, 'date');
  assert.equal(R.evaluate({ ...base, adjustmentIso: '2024-02-30' }, fixtures.data, NOW).reason, 'date');
  assert.equal(R.evaluate({ ...base, adjustmentIso: '2026-12-05' }, fixtures.data, NOW).reason, 'date-future');
});

test('C6 Miete mit Tausendertrennung wird wie in der App gelesen', () => {
  assert.equal(R.parseRentChf("1'850"), 1850);
  assert.equal(R.parseRentChf('1 850'), 1850);
  assert.equal(R.parseRentChf('99999'), 99999);
  assert.equal(R.formatChf(1850), "1'850");
  assert.equal(R.formatChf(999), '999');
  assert.equal(R.formatChf(1234567), "1'234'567");
});

test('C7 ohne Anspruch zeigt die Seite CHF 0', () => {
  const res = R.evaluate({ ...base, adjustmentIso: '2025-10-01' }, fixtures.data, NOW);
  assert.equal(res.result.hasEntitlement, false);
  assert.deepEqual(res.display, { monthlyChf: 0, yearlyChf: 0 });
});

// ---------------------------------------------------------------------------
// Teil D: Referenzdaten synchron mit der Quelle der Wahrheit
// ---------------------------------------------------------------------------

test('D1 assets/rechner-daten.js entspricht firebase/functions/data', (t) => {
  const sync = require('./sync-referenzdaten.js');
  if (!fs.existsSync(path.join(sync.SOURCE_DIR, 'reference-rates.json'))) {
    t.skip('App-Repo nicht vorhanden (website/ einzeln ausgecheckt)');
    return;
  }
  const current = fs.readFileSync(sync.TARGET, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(current, sync.render(sync.buildData(sync.SOURCE_DIR)),
    'Referenzdaten geaendert: node tests/sync-referenzdaten.js laufen lassen');
});
