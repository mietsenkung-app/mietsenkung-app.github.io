#!/usr/bin/env bash
# Erzeugt die Sollwerte des Paritaetstests neu aus dem ECHTEN Dart-Rechenkern
# der App. Noetig, wenn sich reduction_calculator.dart, reference_rates.dart
# oder lik_index.dart in der App aendern.
#
# Aufruf aus website/:   bash tests/dartgen/fixtures-erzeugen.sh
#
# Das Skript kopiert die drei Dart-Dateien unveraendert aus dem App-Repo
# (eine Ebene ueber website/) nach tests/dartgen/lib/. Dieser Ordner ist per
# .gitignore ausgenommen: der App-Quellcode gehoert nicht in das Website-Repo.
# Es braucht nur `dart` (kein Flutter, kein pub get: keine Abhaengigkeiten) und
# fasst im App-Repo nichts an.
#
# Zeitzone: die Sollwerte gelten fuer Europe/Zurich (die App rechnet in
# lokaler Geraetezeit). Auf einem Rechner mit anderer Zeitzone nicht erzeugen.
set -euo pipefail
cd "$(dirname "$0")"
APP=../../..
mkdir -p lib/core/utils lib/core/constants
cp "$APP/lib/core/utils/reduction_calculator.dart" lib/core/utils/
cp "$APP/lib/core/constants/reference_rates.dart" "$APP/lib/core/constants/lik_index.dart" lib/core/constants/
dart run bin/gen.dart out-fixtures.json
dart run bin/gen_estimate.dart out-estimate.json
# Zuerst die Web-Daten nachziehen, compact.js bettet sie in die Fixtures ein.
node ../sync-referenzdaten.js
node compact.js ../.. out-fixtures.json
node compact_est.js out-estimate.json ../rechner-schaetzung.fixtures.json "$(date +%F)"
echo "Jetzt: node --test tests/rechner-paritaet.test.js (aus website/)"
