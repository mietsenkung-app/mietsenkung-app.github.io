// Scratch generator: emits expected values from the REAL Dart calculator
// (byte-identical copies of reduction_calculator.dart, reference_rates.dart,
// lik_index.dart). Mirrors wizardResultProvider (exact-date mode) and the
// dashboard/letter display formula parityFloorChf.
import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'package:mietsenkung/core/constants/lik_index.dart';
import 'package:mietsenkung/core/constants/reference_rates.dart';
import 'package:mietsenkung/core/utils/reduction_calculator.dart';

String iso(DateTime d) =>
    '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
String isoT(DateTime d) =>
    '${iso(d)}T${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}:00';

double likAt(DateTime date) {
  // == ReferenceDataSnapshot.likAt / BundledLikIndex.valueAt
  return BundledLikIndex.valueAt(date);
}

Map<String, dynamic> out(ReductionResult r) {
  final monthlyChf = ((r.newNetRent + r.monthlySavingsChf) ~/ 100) - (r.newNetRent ~/ 100);
  return {
    'hasEntitlement': r.hasEntitlement,
    'steps': r.steps,
    'grossReductionPercent': r.grossReductionPercent,
    'grossReductionRappen': r.grossReductionChf,
    'netReductionRappen': r.netReductionChf,
    'newNetRentRappen': r.newNetRent,
    'monthlySavingsRappen': r.monthlySavingsChf,
    'yearlySavingsRappen': r.yearlySavingsChf,
    'rateAtAdjustment': r.rateAtAdjustment,
    'currentRate': r.currentRate,
    'teuerungPercent': r.teuerungPercent,
    'teuerungRappen': r.teuerungChf,
    'costIncreasePercent': r.costIncreasePercent,
    'costIncreaseRappen': r.costIncreaseChf,
    'displayMonthlyChf': monthlyChf,
    'displayYearlyChf': monthlyChf * 12,
    'resultScreenMonthlyChf': r.monthlySavingsChf ~/ 100,
    'resultScreenYearlyChf': r.yearlySavingsChf ~/ 100,
  };
}

void main(List<String> args) {
  final rng = Random(20261204);
  final wizard = <Map<String, dynamic>>[];
  void addWizard(int rentChf, DateTime adj, DateTime now) {
    final r = ReductionCalculator.calculate(
      netRent: rentChf * 100,
      rateAtAdjustment: ReferenceRates.rateAt(adj),
      currentRate: ReferenceRates.current,
      adjustmentDate: adj,
      calculationDate: now,
      likAtAdjustment: likAt(adj),
      likCurrent: BundledLikIndex.current,
    );
    wizard.add({
      'in': {'netRentRappen': rentChf * 100, 'adjustment': iso(adj), 'now': isoT(now)},
      'likAtAdjustment': likAt(adj),
      'days': now.difference(adj).inDays,
      'out': out(r),
    });
  }

  // Boundary dates: each validFrom, day before, day after; LIK month edges.
  final nows = [
    DateTime(2026, 12, 4, 10, 30),
    DateTime(2026, 12, 4, 0, 30),
    DateTime(2027, 6, 15, 0, 30), // summer, shortly after midnight (DST edge)
    DateTime(2027, 6, 15, 23, 59),
    DateTime(2027, 3, 28, 3, 30), // DST switch day
  ];
  final rents = [1, 99, 650, 1000, 1234, 1500, 1828, 1850, 2000, 2345, 3999, 12345, 99999];
  for (final e in ReferenceRates.history) {
    for (final off in [-1, 0, 1]) {
      final d = DateTime(e.validFrom.year, e.validFrom.month, e.validFrom.day + off);
      if (d.isBefore(DateTime(2008, 9, 15))) continue;
      for (final rent in [1500, 1828, 2345]) {
        addWizard(rent, d, nows[0]);
      }
      addWizard(1850, d, nows[2]);
    }
  }
  for (final rent in rents) {
    for (final d in [
      DateTime(2008, 9, 15), DateTime(2009, 12, 31), DateTime(2010, 1, 1),
      DateTime(2023, 12, 2), DateTime(2024, 1, 1), DateTime(2024, 2, 29),
      DateTime(2025, 3, 3), DateTime(2025, 3, 4), DateTime(2025, 9, 1),
      DateTime(2025, 9, 2), DateTime(2026, 10, 31), DateTime(2026, 11, 1),
      DateTime(2026, 12, 4),
    ]) {
      addWizard(rent, d, nows[0]);
    }
  }
  for (final now in nows) {
    for (final d in [DateTime(2023, 12, 15), DateTime(2024, 7, 1), DateTime(2025, 1, 31), DateTime(2025, 6, 30), DateTime(2025, 8, 15)]) {
      for (final rent in [1500, 1777, 2890]) {
        addWizard(rent, d, now);
      }
    }
  }
  // Random sweep.
  final first = DateTime(2008, 9, 15);
  final span = DateTime(2026, 12, 4).difference(first).inDays;
  for (var i = 0; i < 2500; i++) {
    final adj = DateTime(first.year, first.month, first.day + rng.nextInt(span + 1));
    final rent = i % 3 == 0 ? 1 + rng.nextInt(99999) : 500 + rng.nextInt(4500);
    final now = DateTime(2026, 12, 4 + rng.nextInt(400), rng.nextInt(24), rng.nextInt(60));
    if (adj.isAfter(now)) continue;
    addWizard(rent, adj, now);
  }
  // Dense sweep around the entitlement-relevant period (rates above current).
  for (var i = 0; i < 1500; i++) {
    final base = DateTime(2023, 6, 2);
    final adj = DateTime(base.year, base.month, base.day + rng.nextInt(823)); // .. 2025-09-02
    final rent = 300 + rng.nextInt(6000);
    final now = DateTime(2026, 12, 4 + rng.nextInt(200), rng.nextInt(24), rng.nextInt(60));
    addWizard(rent, adj, now);
  }

  // Raw calculate() cases (free parameters incl. Rappen rents, other bands).
  final raw = <Map<String, dynamic>>[];
  void addRaw(int netRent, int rateAdj, int cur, DateTime adj, DateTime calc, double? likA, double? likC) {
    final r = ReductionCalculator.calculate(
      netRent: netRent, rateAtAdjustment: rateAdj, currentRate: cur,
      adjustmentDate: adj, calculationDate: calc, likAtAdjustment: likA, likCurrent: likC);
    raw.add({
      'in': {
        'netRent': netRent, 'rateAtAdjustment': rateAdj, 'currentRate': cur,
        'adjustmentDate': iso(adj), 'calculationDate': isoT(calc),
        'likAtAdjustment': likA, 'likCurrent': likC,
      },
      'out': out(r),
    });
  }
  // Exact inputs of the existing Dart unit tests.
  addRaw(185000, 150, 125, DateTime(2022, 3, 1), DateTime(2025, 4, 1), null, null);
  addRaw(185000, 125, 125, DateTime(2024, 1, 1), DateTime(2025, 4, 1), null, null);
  addRaw(185000, 125, 150, DateTime(2020, 3, 1), DateTime(2023, 7, 1), null, null);
  addRaw(200000, 200, 125, DateTime(2014, 6, 1), DateTime(2025, 4, 1), null, null);
  addRaw(185000, 150, 125, DateTime(2005, 1, 1), DateTime(2025, 1, 1), null, null);
  addRaw(150000, 150, 125, DateTime(2023, 5, 1), DateTime(2025, 8, 1), 114.3, 115.9);
  addRaw(150000, 175, 125, DateTime(2023, 12, 1), DateTime(2025, 8, 1), 114.3, 115.9);
  addRaw(150000, 175, 125, DateTime(2015, 9, 1), DateTime(2025, 8, 1), 107.1, 115.9);
  addRaw(160000, 175, 125, DateTime(2020, 1, 1), DateTime(2026, 5, 1), null, null);
  for (var i = 0; i < 1500; i++) {
    final rateAdj = 100 + 25 * rng.nextInt(28); // 1.00 .. 7.75
    final cur = 100 + 25 * rng.nextInt(28);
    final adj = DateTime(2000 + rng.nextInt(26), 1 + rng.nextInt(12), 1 + rng.nextInt(28));
    final calc = DateTime(2026, 1 + rng.nextInt(12), 1 + rng.nextInt(28), rng.nextInt(24), rng.nextInt(60));
    final withLik = rng.nextInt(4) != 0;
    final likA = withLik ? (950 + rng.nextInt(150)) / 10 : null;
    final likC = withLik ? (1000 + rng.nextInt(120)) / 10 : null;
    addRaw(1 + rng.nextInt(999999), rateAdj, cur, adj, calc, likA, likC);
  }

  final doc = {
    'generatedBy': 'scratch Dart generator against lib/core/utils/reduction_calculator.dart',
    'timezone': DateTime.now().timeZoneName,
    'referenceRatesHistory': [for (final e in ReferenceRates.history) {'validFrom': iso(e.validFrom), 'rate': e.rate}],
    'likLast': {'validFrom': iso(BundledLikIndex.currentValidFrom), 'value': BundledLikIndex.current},
    'likCount': BundledLikIndex.series.length,
    'wizard': wizard,
    'raw': raw,
  };
  File(args[0]).writeAsStringSync(jsonEncode(doc));
  stdout.writeln('wizard=${wizard.length} raw=${raw.length} tz=${DateTime.now().timeZoneName}');
}
