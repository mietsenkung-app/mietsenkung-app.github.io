// Mietsenkungs-Rechner fuer die Webseite. Reines clientseitiges JavaScript:
// kein Framework, kein Tracking, keine Cookies, keine Netzwerkanfrage.
//
// Der Rechenkern ist eine 1:1-Portierung aus der App (Dart):
//   lib/core/utils/reduction_calculator.dart   -> calculate()
//   lib/core/constants/reference_rates.dart    -> rateAt()
//   lib/core/services/reference_data_snapshot.dart -> likAt()
//   lib/providers/wizard_provider.dart         -> evaluate() (genaues Datum und
//                                                 Schaetzung "Weiss nicht genau")
//   reduction_calculator.dart                  -> findHighestRateInWindow(), estimateForRange()
//   lib/widgets/dashboard/status_card_state.dart::parityFloorChf -> parityFloorChf()
//
// Geld in Rappen (Integer), Saetze in Basispunkten (125 = 1.25 %).
// Aenderungen am Dart-Rechenkern MUESSEN hier nachgezogen werden, der
// Paritaetstest (tests/rechner-paritaet.test.js) prueft gegen Sollwerte, die
// aus dem echten Dart-Code erzeugt wurden.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MietsenkungRechner = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MS_PER_DAY = 86400000;

  // Grenzen des App-Wizards (rent_input_screen.dart, date_input_screen.dart).
  var MAX_RENT_CHF = 99999;
  var MIN_ADJUSTMENT_ISO = '2008-09-15';

  // Schwellen wie der Server-Check dailyChecks (firebase/functions/lib/freshness.js):
  // aeltere Referenzdaten gelten als veraltet, dann zeigt die Seite kein Ergebnis.
  var RATE_STALE_DAYS = 150;
  var LIK_STALE_DAYS = 55;

  // ---- Datum -------------------------------------------------------------

  // 'YYYY-MM-DD' -> lokales Datum um Mitternacht. Entspricht Dart
  // DateTime(y, m, d) bzw. DateTime.parse('YYYY-MM-DD') (beides lokale Zeit).
  function parseIsoDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    var date = new Date(y, mo - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
    return date;
  }

  // Dart: to.difference(from).inDays. Rechnet auf echten Zeitpunkten und
  // schneidet ab (kein Runden). Ueber eine Zeitumstellung hinweg fehlt
  // deshalb je nach Uhrzeit ein Tag, genau wie in der App.
  function inDays(from, to) {
    return Math.trunc((to.getTime() - from.getTime()) / MS_PER_DAY);
  }

  // ---- Referenzdaten -----------------------------------------------------

  function sortedByValidFrom(entries) {
    return entries.slice().sort(function (a, b) {
      return a.validFrom < b.validFrom ? -1 : a.validFrom > b.validFrom ? 1 : 0;
    });
  }

  // Dart ReferenceRates.rateAt: letzter Eintrag, dessen validFrom nicht nach
  // dem Datum liegt; vor dem ersten Eintrag gilt der erste Satz.
  function rateAt(history, date) {
    var sorted = sortedByValidFrom(history);
    var result = sorted[0].rate;
    for (var i = 0; i < sorted.length; i++) {
      if (date.getTime() < parseIsoDate(sorted[i].validFrom).getTime()) break;
      result = sorted[i].rate;
    }
    return result;
  }

  function currentRate(history) {
    var sorted = sortedByValidFrom(history);
    return sorted[sorted.length - 1].rate;
  }

  // Dart ReferenceDataSnapshot.likAt / BundledLikIndex.valueAt.
  function likAt(series, date) {
    var sorted = sortedByValidFrom(series);
    var result = sorted[0].value;
    for (var i = 0; i < sorted.length; i++) {
      if (date.getTime() < parseIsoDate(sorted[i].validFrom).getTime()) break;
      result = sorted[i].value;
    }
    return result;
  }

  function currentLik(series) {
    var sorted = sortedByValidFrom(series);
    return sorted[sorted.length - 1].value;
  }

  // ---- Rechenkern (reduction_calculator.dart) ----------------------------

  // Dart double.round(): kaufmaennisch, bei .5 weg von null.
  function dartRound(x) {
    return x < 0 ? -Math.round(-x) : Math.round(x);
  }

  // Ueberwaelzungssatz nach Art. 13 VMWG je 0.25 Prozentpunkte.
  function increasePerStep(rateAtAdjustment) {
    if (rateAtAdjustment > 600) return 2.0;
    if (rateAtAdjustment > 500) return 2.5;
    return 3.0;
  }

  // Allgemeine Kostensteigerung: 0.5 % pro Jahr, taggenau (Tage / 365.25).
  function costIncreasePercent(adjustmentDate, calculationDate) {
    var years = inDays(adjustmentDate, calculationDate) / 365.25;
    return years * 0.5;
  }

  // Teuerungsausgleich: 40 % der LIK-Veraenderung, nie negativ.
  function teuerungPercent(likAtAdjustment, likCurrent) {
    if (likAtAdjustment <= 0) return 0.0;
    var change = (likCurrent - likAtAdjustment) / likAtAdjustment * 100.0;
    if (change <= 0) return 0.0;
    return change * 0.40;
  }

  function clamp(x, lo, hi) {
    return x < lo ? lo : x > hi ? hi : x;
  }

  // Parameter: netRent (Rappen), rateAtAdjustment/currentRate (Basispunkte),
  // adjustmentDate/calculationDate (Date), likAtAdjustment/likCurrent (Zahl oder null).
  function calculate(p) {
    var netRent = p.netRent;
    if (p.currentRate >= p.rateAtAdjustment) {
      return {
        hasEntitlement: false,
        steps: 0,
        grossReductionPercent: 0,
        grossReductionRappen: 0,
        netReductionRappen: 0,
        newNetRentRappen: netRent,
        monthlySavingsRappen: 0,
        yearlySavingsRappen: 0,
        rateAtAdjustment: p.rateAtAdjustment,
        currentRate: p.currentRate,
        teuerungPercent: 0,
        teuerungRappen: 0,
        costIncreasePercent: 0,
        costIncreaseRappen: 0,
      };
    }

    var differenceBp = p.rateAtAdjustment - p.currentRate;
    var steps = Math.trunc(differenceBp / 25);
    var totalIncreasePercent = steps * increasePerStep(p.rateAtAdjustment);
    // Art. 13 Abs. 4 VMWG: Umkehr der kumulierten Erhoehung, nicht steps x 2.91 %.
    var grossReductionPercent = (1 - 1 / (1 + totalIncreasePercent / 100)) * 100;

    var costPct = costIncreasePercent(p.adjustmentDate, p.calculationDate);
    var hasLik = p.likAtAdjustment !== null && p.likAtAdjustment !== undefined &&
      p.likCurrent !== null && p.likCurrent !== undefined;
    var teuerPct = hasLik ? teuerungPercent(p.likAtAdjustment, p.likCurrent) : 0.0;

    var netReductionPercent = clamp(grossReductionPercent - costPct - teuerPct, 0.0, 100.0);

    var grossReductionRappen = dartRound(netRent * grossReductionPercent / 100);
    var netReductionRappen = dartRound(netRent * netReductionPercent / 100);
    var costIncreaseRappen = dartRound(netRent * costPct / 100);
    var teuerungRappen = dartRound(netRent * teuerPct / 100);

    var hasEntitlement = netReductionRappen > 0;
    return {
      hasEntitlement: hasEntitlement,
      steps: hasEntitlement ? steps : 0,
      grossReductionPercent: hasEntitlement ? grossReductionPercent : 0,
      grossReductionRappen: hasEntitlement ? grossReductionRappen : 0,
      netReductionRappen: netReductionRappen,
      newNetRentRappen: netRent - netReductionRappen,
      monthlySavingsRappen: netReductionRappen,
      yearlySavingsRappen: netReductionRappen * 12,
      rateAtAdjustment: p.rateAtAdjustment,
      currentRate: p.currentRate,
      teuerungPercent: teuerPct,
      teuerungRappen: teuerungRappen,
      costIncreasePercent: costPct,
      costIncreaseRappen: costIncreaseRappen,
    };
  }

  // ---- Schaetzung ohne genaues Datum (reduction_calculator.dart) ---------

  // Die fuenf Zeitfenster des App-Wizards (date_input_screen.dart), in Jahren.
  var BUCKETS = [
    { min: 0, max: 1 },
    { min: 1, max: 3 },
    { min: 3, max: 5 },
    { min: 5, max: 10 },
    { min: 10, max: 20 },
  ];

  // Dart findHighestRateInWindow: hoechster Satz, der im Fenster
  // [heute - maxYearsAgo, heute - minYearsAgo] galt. Fensterraender sind lokale
  // Mitternacht (Dart DateTime(y, m, d), Ueberlauf wie 29.02. -> 01.03. inklusive).
  // Gibt es keinen hoeheren Satz als den heutigen, bleibt rate = currentRate
  // und date = jetzt.
  function findHighestRateInWindow(history, minYearsAgo, maxYearsAgo, rateNow, now) {
    var windowStart = new Date(now.getFullYear() - maxYearsAgo, now.getMonth(), now.getDate());
    var windowEnd = new Date(now.getFullYear() - minYearsAgo, now.getMonth(), now.getDate());
    var sorted = sortedByValidFrom(history);
    var highestRate = rateNow;
    var highestDate = now;
    for (var i = 0; i < sorted.length; i++) {
      var validFrom = parseIsoDate(sorted[i].validFrom);
      if (validFrom.getTime() > windowStart.getTime() && validFrom.getTime() < windowEnd.getTime()) {
        if (sorted[i].rate > highestRate) {
          highestRate = sorted[i].rate;
          highestDate = validFrom;
        }
      }
    }
    var rateAtStart = rateAt(history, windowStart);
    if (rateAtStart > highestRate) {
      highestRate = rateAtStart;
      highestDate = windowStart;
    }
    return { date: highestDate, rate: highestRate };
  }

  // Dart estimateForRange: rechnet mit dem hoechsten Satz des Fensters und dem
  // Datum, ab dem er galt (bzw. dem Fensteranfang). Parameter: history, netRent
  // (Rappen), minYearsAgo, maxYearsAgo, currentRate, now, likAtAdjustment, likCurrent.
  function estimateForRange(p) {
    var highest = findHighestRateInWindow(p.history, p.minYearsAgo, p.maxYearsAgo, p.currentRate, p.now);
    var result;
    if (highest.rate <= p.currentRate) {
      result = {
        hasEntitlement: false,
        steps: 0,
        grossReductionPercent: 0,
        grossReductionRappen: 0,
        netReductionRappen: 0,
        newNetRentRappen: p.netRent,
        monthlySavingsRappen: 0,
        yearlySavingsRappen: 0,
        rateAtAdjustment: highest.rate,
        currentRate: p.currentRate,
        teuerungPercent: 0,
        teuerungRappen: 0,
        costIncreasePercent: 0,
        costIncreaseRappen: 0,
      };
    } else {
      result = calculate({
        netRent: p.netRent,
        rateAtAdjustment: highest.rate,
        currentRate: p.currentRate,
        adjustmentDate: highest.date,
        calculationDate: p.now,
        likAtAdjustment: p.likAtAdjustment,
        likCurrent: p.likCurrent,
      });
    }
    result.isEstimation = true;
    return result;
  }

  // Anzeige in ganzen Franken wie Dashboard und Brief:
  // floor(alter Mietzins / 100) - floor(neuer Mietzins / 100).
  function parityFloorChf(newNetRentRappen, reductionRappen) {
    return Math.trunc((newNetRentRappen + reductionRappen) / 100) - Math.trunc(newNetRentRappen / 100);
  }

  // ---- Eingaben pruefen und rechnen (wizard_provider.dart) ----------------

  // Wie der App-Wizard: nur ganze Franken, 1 bis 99'999.
  function parseRentChf(text) {
    var cleaned = String(text === null || text === undefined ? '' : text).replace(/['’\s]/g, '');
    if (!/^\d{1,5}$/.test(cleaned)) return null;
    var francs = Number(cleaned);
    if (francs <= 0 || francs > MAX_RENT_CHF) return null;
    return francs;
  }

  function isStale(data, now) {
    var rateAge = inDays(parseIsoDate(data.referenceRates.dataAsOf), now);
    var likAge = inDays(parseIsoDate(data.lik.dataAsOf), now);
    return rateAge > RATE_STALE_DAYS || likAge > LIK_STALE_DAYS;
  }

  // input: { rentChf: Text oder Zahl, adjustmentIso: 'YYYY-MM-DD',
  //          contractType: 'normal' | 'index', dateUnknown: bool,
  //          bucket: { min, max } (nur bei dateUnknown, eines der BUCKETS) }
  // Rueckgabe: { status: 'result' | 'app' | 'invalid', reason, result, display }
  function evaluate(input, data, now) {
    now = now || new Date();

    if (input.contractType === 'index') return { status: 'app', reason: 'contract-type' };
    if (isStale(data, now)) return { status: 'app', reason: 'stale-data' };

    var francs = parseRentChf(input.rentChf);
    if (francs === null) return { status: 'invalid', reason: 'rent' };

    var history = data.referenceRates.history;
    var series = data.lik.series;
    var result;

    if (input.dateUnknown) {
      // Wie wizardResultProvider: LIK zum selben Datum, an dem die Schaetzung
      // den hoechsten Satz verankert.
      var bucket = null;
      for (var b = 0; b < BUCKETS.length; b++) {
        if (input.bucket && BUCKETS[b].min === input.bucket.min && BUCKETS[b].max === input.bucket.max) {
          bucket = BUCKETS[b];
        }
      }
      if (!bucket) return { status: 'invalid', reason: 'bucket' };
      var rateNow = currentRate(history);
      var highest = findHighestRateInWindow(history, bucket.min, bucket.max, rateNow, now);
      result = estimateForRange({
        history: history,
        netRent: francs * 100,
        minYearsAgo: bucket.min,
        maxYearsAgo: bucket.max,
        currentRate: rateNow,
        now: now,
        likAtAdjustment: likAt(series, highest.date),
        likCurrent: currentLik(series),
      });
      return withDisplay(result);
    }

    var adjustmentDate = parseIsoDate(input.adjustmentIso);
    if (!adjustmentDate) return { status: 'invalid', reason: 'date' };
    if (adjustmentDate.getTime() > now.getTime()) return { status: 'invalid', reason: 'date-future' };
    if (adjustmentDate.getTime() < parseIsoDate(MIN_ADJUSTMENT_ISO).getTime()) {
      // Der App-Wizard nimmt kein genaues Datum vor dem 15.09.2008 an, aeltere
      // Faelle laufen dort ueber "Weiss nicht genau" (Vor mehr als 10 Jahren).
      return { status: 'invalid', reason: 'date-too-old' };
    }

    result = calculate({
      netRent: francs * 100,
      rateAtAdjustment: rateAt(history, adjustmentDate),
      currentRate: currentRate(history),
      adjustmentDate: adjustmentDate,
      calculationDate: now,
      likAtAdjustment: likAt(series, adjustmentDate),
      likCurrent: currentLik(series),
    });
    result.isEstimation = false;
    return withDisplay(result);
  }

  function withDisplay(result) {
    var monthlyChf = result.hasEntitlement
      ? parityFloorChf(result.newNetRentRappen, result.monthlySavingsRappen)
      : 0;
    return {
      status: 'result',
      reason: null,
      result: result,
      display: { monthlyChf: monthlyChf, yearlyChf: monthlyChf * 12 },
    };
  }

  // ---- Formatierung --------------------------------------------------------

  // 1850 -> "1'850" (Schweizer Tausendertrennung wie in der App).
  function formatChf(francs) {
    return String(francs).replace(/\B(?=(\d{3})+(?!\d))/g, "'");
  }

  // 125 -> "1.25%" (wie ReferenceRates.format in der App).
  function formatRate(bp) {
    return (bp / 100).toFixed(2) + '%';
  }

  // ---- Seite verdrahten (nur im Browser) -----------------------------------

  function initPage(doc, data) {
    var form = doc.getElementById('rechner-form');
    if (!form) return;
    var rentInput = doc.getElementById('rechner-miete');
    var dateInput = doc.getElementById('rechner-datum');
    var unknownInput = doc.getElementById('rechner-datum-unbekannt');
    var out = doc.getElementById('rechner-ergebnis');
    var blocks = out.querySelectorAll('[data-rechner-block]');

    var today = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    dateInput.min = MIN_ADJUSTMENT_ISO;
    dateInput.max = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());

    function show(name) {
      for (var i = 0; i < blocks.length; i++) {
        blocks[i].hidden = blocks[i].getAttribute('data-rechner-block') !== name;
      }
      out.hidden = false;
    }
    function setText(id, text) {
      var el = doc.getElementById(id);
      if (el) el.textContent = text;
    }

    var bucketBox = doc.getElementById('rechner-zeitraum');
    var bucketNote = doc.getElementById('rechner-zeitraum-hinweis');
    var estimateNotes = out.querySelectorAll('[data-rechner-schaetzung]');
    function selectedBucket() {
      var el = form.querySelector('input[name="zeitraum"]:checked');
      if (!el) return null;
      var parts = el.value.split('-');
      return { min: Number(parts[0]), max: Number(parts[1]) };
    }
    function syncUnknown() {
      dateInput.disabled = unknownInput.checked;
      bucketBox.hidden = !unknownInput.checked;
      bucketNote.hidden = !unknownInput.checked || !selectedBucket();
    }
    unknownInput.addEventListener('change', syncUnknown);
    bucketBox.addEventListener('change', syncUnknown);
    syncUnknown();

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var typeInput = form.querySelector('input[name="vertragstyp"]:checked');
      var res = evaluate({
        rentChf: rentInput.value,
        adjustmentIso: dateInput.value,
        contractType: typeInput ? typeInput.value : 'normal',
        dateUnknown: unknownInput.checked,
        bucket: selectedBucket(),
      }, data, new Date());

      if (res.status === 'invalid') {
        show(res.reason === 'rent' ? 'invalid-rent'
          : res.reason === 'bucket' ? 'invalid-bucket'
          : res.reason === 'date-too-old' ? 'invalid-date-too-old'
          : 'invalid-date');
        return;
      }
      if (res.status === 'app') {
        show('app-' + res.reason);
        return;
      }
      var r = res.result;
      for (var n = 0; n < estimateNotes.length; n++) {
        estimateNotes[n].hidden = (estimateNotes[n].getAttribute('data-rechner-schaetzung') === 'ja') !== r.isEstimation;
      }
      if (r.hasEntitlement) {
        setText('rechner-monat', formatChf(res.display.monthlyChf));
        setText('rechner-jahr', formatChf(res.display.yearlyChf));
        setText('rechner-satz-alt', formatRate(r.rateAtAdjustment));
        setText('rechner-satz-neu', formatRate(r.currentRate));
        setText('rechner-satz-alt-s', formatRate(r.rateAtAdjustment));
        setText('rechner-satz-neu-s', formatRate(r.currentRate));
        show('yes');
      } else if (r.currentRate > r.rateAtAdjustment) {
        show('no-increased');
      } else if (r.currentRate === r.rateAtAdjustment) {
        show('no-unchanged');
      } else {
        setText('rechner-teuerung', formatChf(Math.trunc(r.teuerungRappen / 100)));
        setText('rechner-kosten', formatChf(Math.trunc(r.costIncreaseRappen / 100)));
        show('no-offset');
      }
    });
  }

  if (typeof document !== 'undefined') {
    var start = function () {
      var data = (typeof self !== 'undefined' ? self : this).MietsenkungReferenzdaten;
      if (data) initPage(document, data);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }

  return {
    MAX_RENT_CHF: MAX_RENT_CHF,
    MIN_ADJUSTMENT_ISO: MIN_ADJUSTMENT_ISO,
    RATE_STALE_DAYS: RATE_STALE_DAYS,
    LIK_STALE_DAYS: LIK_STALE_DAYS,
    parseIsoDate: parseIsoDate,
    inDays: inDays,
    rateAt: rateAt,
    currentRate: currentRate,
    likAt: likAt,
    currentLik: currentLik,
    calculate: calculate,
    BUCKETS: BUCKETS,
    findHighestRateInWindow: findHighestRateInWindow,
    estimateForRange: estimateForRange,
    parityFloorChf: parityFloorChf,
    parseRentChf: parseRentChf,
    isStale: isStale,
    evaluate: evaluate,
    formatChf: formatChf,
    formatRate: formatRate,
  };
});
