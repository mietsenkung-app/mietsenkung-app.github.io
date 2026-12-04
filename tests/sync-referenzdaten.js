#!/usr/bin/env node
'use strict';
// Schreibt assets/rechner-daten.js neu aus der Quelle der Wahrheit im App-Repo:
//   ../firebase/functions/data/reference-rates.json  (BWO Referenzzinssatz)
//   ../firebase/functions/data/lik-index.json        (BFS LIK, Basis Dez 2020 = 100)
//
// Aufruf (aus website/):   node tests/sync-referenzdaten.js
// Nur pruefen, nichts schreiben:  node tests/sync-referenzdaten.js --check
//
// Muss nach JEDER Aenderung an einer der beiden JSON-Dateien laufen (neuer
// Referenzzinssatz, neuer LIK-Monat, neues dataAsOf), sonst rechnet die
// Webseite anders als die App. Danach: node --test tests/rechner-paritaet.test.js und committen.

const fs = require('node:fs');
const path = require('node:path');

const SOURCE_DIR = path.join(__dirname, '..', '..', 'firebase', 'functions', 'data');
const TARGET = path.join(__dirname, '..', 'assets', 'rechner-daten.js');

function buildData(sourceDir) {
  const rates = JSON.parse(fs.readFileSync(path.join(sourceDir, 'reference-rates.json'), 'utf8'));
  const lik = JSON.parse(fs.readFileSync(path.join(sourceDir, 'lik-index.json'), 'utf8'));
  return {
    referenceRates: {
      dataAsOf: rates.dataAsOf,
      source: rates.source,
      history: rates.history.map((e) => ({ validFrom: e.validFrom, rate: e.rate })),
    },
    lik: {
      basis: lik.basis,
      dataAsOf: lik.dataAsOf,
      source: lik.source,
      series: lik.series.map((e) => ({ validFrom: e.validFrom, value: e.value })),
    },
  };
}

function render(data) {
  const lines = [];
  lines.push('// GENERIERT, NICHT VON HAND AENDERN. Neu erzeugen mit:');
  lines.push('//   node tests/sync-referenzdaten.js');
  lines.push('// Quelle der Wahrheit: firebase/functions/data/reference-rates.json und');
  lines.push('// lik-index.json im App-Repo. Saetze in Basispunkten (125 = 1.25 %).');
  lines.push('(function (root) {');
  lines.push('  var data = {');
  lines.push('    referenceRates: {');
  lines.push('      dataAsOf: ' + JSON.stringify(data.referenceRates.dataAsOf) + ',');
  lines.push('      source: ' + JSON.stringify(data.referenceRates.source) + ',');
  lines.push('      history: [');
  for (const e of data.referenceRates.history) lines.push('        ' + JSON.stringify(e) + ',');
  lines.push('      ],');
  lines.push('    },');
  lines.push('    lik: {');
  lines.push('      basis: ' + JSON.stringify(data.lik.basis) + ',');
  lines.push('      dataAsOf: ' + JSON.stringify(data.lik.dataAsOf) + ',');
  lines.push('      source: ' + JSON.stringify(data.lik.source) + ',');
  lines.push('      series: [');
  for (const e of data.lik.series) lines.push('        ' + JSON.stringify(e) + ',');
  lines.push('      ],');
  lines.push('    },');
  lines.push('  };');
  lines.push("  if (typeof module === 'object' && module.exports) module.exports = data;");
  lines.push('  else root.MietsenkungReferenzdaten = data;');
  lines.push("})(typeof self !== 'undefined' ? self : this);");
  return lines.join('\n') + '\n';
}

module.exports = { buildData, render, SOURCE_DIR, TARGET };

if (require.main === module) {
  const text = render(buildData(SOURCE_DIR));
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(TARGET) ? fs.readFileSync(TARGET, 'utf8').replace(/\r\n/g, '\n') : '';
    if (current !== text) {
      console.error('assets/rechner-daten.js ist NICHT synchron mit firebase/functions/data.');
      process.exit(1);
    }
    console.log('assets/rechner-daten.js ist synchron.');
  } else {
    fs.writeFileSync(TARGET, text);
    console.log('assets/rechner-daten.js geschrieben.');
  }
}
