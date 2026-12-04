// Erzeugt Sollwerte fuer den Schaetzmodus ("Weiss nicht genau") aus dem
// ECHTEN Dart-Rechenkern der App. Bildet wizardResultProvider (Zweig
// yearsAgoBucket) aus lib/providers/wizard_provider.dart nach:
//   findHighestRateInWindow -> likAt(highest.date) -> estimateForRange.
//
// Aufruf: tests/dartgen/fixtures-erzeugen.sh
import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'package:mietsenkung/core/constants/lik_index.dart';
import 'package:mietsenkung/core/constants/reference_rates.dart';
import 'package:mietsenkung/core/utils/reduction_calculator.dart';

String p2(int n) => n.toString().padLeft(2, '0');
String iso(DateTime d) => '${d.year.toString().padLeft(4, '0')}-${p2(d.month)}-${p2(d.day)}';
String isoT(DateTime d) => '${iso(d)}T${p2(d.hour)}:${p2(d.minute)}:00';

List<dynamic> out(ReductionResult r) {
  final monthlyChf = ((r.newNetRent + r.monthlySavingsChf) ~/ 100) - (r.newNetRent ~/ 100);
  return [
    r.hasEntitlement ? 1 : 0,
    r.isEstimation ? 1 : 0,
    r.steps,
    r.grossReductionPercent,
    r.grossReductionChf,
    r.netReductionChf,
    r.newNetRent,
    r.teuerungPercent,
    r.teuerungChf,
    r.costIncreasePercent,
    r.costIncreaseChf,
    r.rateAtAdjustment,
    r.currentRate,
    monthlyChf,
    monthlyChf * 12,
  ];
}

void main(List<String> args) {
  final rng = Random(20261205);
  const buckets = [[0, 1], [1, 3], [3, 5], [5, 10], [10, 20]];

  // Teil 1: genau der Weg der App. currentRate = letzter Satz der Historie,
  // LIK aus der Reihe, jetzt = beliebiger Zeitpunkt.
  final wizard = <List<dynamic>>[];
  void addWizard(int rentChf, int min, int max, DateTime now) {
    final cur = ReferenceRates.current;
    final highest = ReductionCalculator.findHighestRateInWindow(
        minYearsAgo: min, maxYearsAgo: max, currentRate: cur, now: now);
    final likA = BundledLikIndex.valueAt(highest.date);
    final r = ReductionCalculator.estimateForRange(
      netRent: rentChf * 100,
      minYearsAgo: min,
      maxYearsAgo: max,
      currentRate: cur,
      now: now,
      likAtAdjustment: likA,
      likCurrent: BundledLikIndex.current,
    );
    wizard.add([rentChf * 100, min, max, isoT(now), isoT(highest.date), highest.rate, likA, ...out(r)]);
  }

  final rents = [1, 99, 650, 1000, 1234, 1500, 1828, 1850, 2000, 2345, 3999, 12345, 99999];
  for (final rent in rents) {
    for (final b in buckets) {
      addWizard(rent, b[0], b[1], DateTime(2026, 12, 4, 10, 30));
    }
  }
  // Jeder Tag ab 04.12.2026 fuer 460 Tage, zufaellige Uhrzeit, alle Zeitfenster.
  for (var i = 0; i < 460; i++) {
    final now = DateTime(2026, 12, 4 + i, rng.nextInt(24), rng.nextInt(60));
    final rent = i % 4 == 0 ? 1 + rng.nextInt(99999) : 500 + rng.nextInt(4500);
    for (final b in buckets) {
      addWizard(rent, b[0], b[1], now);
    }
  }
  // Grenzen: Fensterrand faellt auf ein "Gueltig ab"-Datum (N Jahre spaeter,
  // einen Tag davor, am Tag, einen Tag danach), dazu Schalttag und Mitternacht.
  for (final e in ReferenceRates.history) {
    for (final years in [1, 3, 5, 10, 20]) {
      for (final off in [-1, 0, 1]) {
        final now = DateTime(e.validFrom.year + years, e.validFrom.month, e.validFrom.day + off, off == 0 ? 0 : 13, off == 0 ? 0 : 7);
        if (now.isBefore(DateTime(2026, 12, 4))) continue;
        for (final b in buckets) {
          addWizard(1500 + rng.nextInt(1500), b[0], b[1], now);
        }
      }
    }
  }
  for (final now in [
    DateTime(2028, 2, 28, 23, 59), DateTime(2028, 2, 29, 0, 0), DateTime(2028, 2, 29, 12, 0),
    DateTime(2028, 3, 1, 0, 0), DateTime(2027, 3, 28, 2, 30), DateTime(2027, 3, 28, 3, 30),
    DateTime(2027, 10, 31, 2, 30), DateTime(2027, 6, 15, 0, 30), DateTime(2027, 6, 15, 23, 59),
    DateTime(2032, 2, 29, 9, 0),
  ]) {
    for (final b in buckets) {
      for (final rent in [1500, 1777, 2890]) {
        addWizard(rent, b[0], b[1], now);
      }
    }
  }

  // Teil 2: findHighestRateInWindow / estimateForRange mit freien Parametern
  // (beliebige Fenster, beliebiger heutiger Satz, mit und ohne LIK).
  final raw = <List<dynamic>>[];
  for (var i = 0; i < 700; i++) {
    final min = rng.nextInt(12);
    final max = min + 1 + rng.nextInt(12);
    final cur = 100 + 25 * rng.nextInt(12); // 1.00 .. 3.75
    final now = DateTime(2012 + rng.nextInt(20), 1 + rng.nextInt(12), 1 + rng.nextInt(31), rng.nextInt(24), rng.nextInt(60));
    final highest = ReductionCalculator.findHighestRateInWindow(
        minYearsAgo: min, maxYearsAgo: max, currentRate: cur, now: now);
    final withLik = rng.nextInt(4) != 0;
    final likA = withLik ? (950 + rng.nextInt(150)) / 10 : null;
    final likC = withLik ? (1000 + rng.nextInt(120)) / 10 : null;
    final rent = 1 + rng.nextInt(999999);
    final r = ReductionCalculator.estimateForRange(
      netRent: rent, minYearsAgo: min, maxYearsAgo: max, currentRate: cur, now: now,
      likAtAdjustment: likA, likCurrent: likC);
    raw.add([rent, min, max, cur, isoT(now), likA, likC, isoT(highest.date), highest.rate, ...out(r)]);
  }

  final doc = {
    'timezone': DateTime.now().timeZoneName,
    'history': [for (final e in ReferenceRates.history) {'validFrom': iso(e.validFrom), 'rate': e.rate}],
    'likLast': {'validFrom': iso(BundledLikIndex.currentValidFrom), 'value': BundledLikIndex.current},
    'wizard': wizard,
    'raw': raw,
  };
  File(args[0]).writeAsStringSync(jsonEncode(doc));
  stdout.writeln('wizard=${wizard.length} raw=${raw.length} tz=${DateTime.now().timeZoneName}');
}
