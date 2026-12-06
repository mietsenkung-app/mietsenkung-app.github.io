#!/usr/bin/env node
// Baut die Themenseiten (eine Seite pro Suchabsicht) aus den Antworten der FAQ.
//
// Die Antworten werden NICHT neu geschrieben, sondern wörtlich aus faq-de.md
// bzw. faq-en.md übernommen. Neu sind pro Seite nur Titel, Beschreibung und
// Einleitung (unten in PAGES). Nach jeder Änderung an einer FAQ:
//   node tests/build-themenseiten.js          schreibt die Seiten neu
//   node tests/build-themenseiten.js --check  bricht ab, wenn eine Seite veraltet ist
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const CTA = {
  de: {
    heading: 'Jetzt prüfen',
    text: 'Anspruch prüfen ist gratis. Der Brief geht ab CHF 9.90 inklusive Druck und A-Post-Versand.',
    links: [
      ['/rechner.html', 'Im Browser rechnen'],
      ['https://apps.apple.com/app/id6765495437', 'App Store'],
      ['https://play.google.com/store/apps/details?id=com.mietsenkung.mietsenkung', 'Google Play'],
      ['/faq-de.html', 'Alle Fragen und Antworten'],
    ],
    disclaimer: 'Keine Rechtsberatung.',
  },
  en: {
    heading: 'Check your claim',
    text: 'Checking your claim is free. The letter costs from CHF 9.90, printing and A-Post delivery included.',
    links: [
      ['https://apps.apple.com/app/id6765495437', 'App Store'],
      ['https://play.google.com/store/apps/details?id=com.mietsenkung.mietsenkung', 'Google Play'],
      ['/faq-en.html', 'All questions and answers'],
    ],
    disclaimer: 'Not legal advice.',
  },
};

const PAGES = [
  {
    file: 'senkungsbegehren-vorlage.md',
    permalink: '/senkungsbegehren-vorlage.html',
    lang: 'de',
    title: 'Senkungsbegehren: Vorlage und Versand',
    description: 'Senkungsbegehren für die Mietzinssenkung in der Schweiz: was in den Brief gehört, wer unterschreibt und wie du ihn versendest.',
    intro: 'Ein Senkungsbegehren ist der Brief, mit dem du bei deiner Vermieter&ast;in die Mietzinssenkung verlangst. Die App <strong>Mietsenkung</strong> erstellt ihn fertig aus deinen Angaben. Hier stehen die Antworten auf die häufigsten Fragen dazu.',
    ids: [
      'wann-habe-ich-anspruch-auf-eine-mietsenkung',
      'kann-ich-den-brief-text-anpassen',
      'brauchen-alle-mieter-innen-eine-unterschrift',
      'wie-soll-ich-den-brief-versenden',
      'was-kostet-der-versand',
    ],
  },
  {
    file: 'vermieter-lehnt-mietzinssenkung-ab.md',
    permalink: '/vermieter-lehnt-mietzinssenkung-ab.html',
    lang: 'de',
    title: 'Vermieter lehnt die Mietzinssenkung ab: was tun?',
    description: 'Was du tun kannst, wenn deine Vermieterin oder dein Vermieter das Senkungsbegehren ablehnt oder nicht antwortet: Gegenrechnung, Fristen, Schlichtungsbehörde.',
    intro: 'Eine Ablehnung oder Schweigen ist nicht das Ende. Hier stehen die nächsten Schritte, so wie sie auch in der App <strong>Mietsenkung</strong> erklärt sind.',
    ids: [
      'was-kann-ich-tun-wenn-mein-gesuch-abgelehnt-wird',
      'was-kann-meine-vermieter-in-mir-gegenrechnen',
      'meine-vermieter-in-meldet-sich-gar-nicht-was-tun',
      'muss-meine-vermieter-in-auf-den-brief-antworten',
      'muss-ich-w-hrend-der-kl-rung-die-alte-miete-weiterzahlen',
    ],
  },
  {
    file: 'mietzinssenkung-ab-wann.md',
    permalink: '/mietzinssenkung-ab-wann.html',
    lang: 'de',
    title: 'Ab wann gilt die Mietzinssenkung?',
    description: 'Ab wann die tiefere Miete gilt, bis wann der Brief bei der Vermieterschaft sein muss und warum eine Senkung nicht rückwirkend wirkt.',
    intro: 'Wann die tiefere Miete gilt, hängt davon ab, wann dein Brief ankommt. Hier stehen die Antworten dazu.',
    ids: [
      'ab-wann-gilt-die-neue-tiefere-miete',
      'wann-genau-muss-der-brief-bei-meiner-vermieter-in-eintreffen',
      'kann-ich-die-senkung-r-ckwirkend-fordern',
    ],
  },
  {
    file: 'indexmiete-staffelmiete-mietzinssenkung.md',
    permalink: '/indexmiete-staffelmiete-mietzinssenkung.html',
    lang: 'de',
    title: 'Indexmiete und Staffelmiete: gibt es eine Mietzinssenkung?',
    description: 'Bei Indexmiete und Staffelmiete gibt es keine Senkung wegen des Referenzzinssatzes. So erkennst du deine Vertragsart.',
    intro: 'Ob du wegen des Referenzzinssatzes eine Senkung verlangen kannst, hängt von deiner Vertragsart ab. So findest du sie heraus.',
    ids: [
      'was-gilt-bei-indexierten-oder-gestaffelten-mietvertr-gen',
      'wann-habe-ich-anspruch-auf-eine-mietsenkung',
      'wie-finde-ich-das-datum-der-letzten-mietzinsanpassung',
    ],
  },
  {
    file: 'en/rent-reduction-switzerland.md',
    permalink: '/en/rent-reduction-switzerland.html',
    lang: 'en',
    title: 'Rent reduction in Switzerland: a guide for expats',
    description: 'How tenants in Switzerland can ask for a lower rent when the reference interest rate falls: who is entitled, how to send the request and what happens next.',
    intro: 'In Switzerland, your rent does not go down by itself when the reference interest rate falls. You have to ask your landlord in writing. This page explains the steps in English. In English, the app is called <strong>RentReducer</strong>.',
    ids: [
      'when-am-i-entitled-to-a-rent-reduction',
      'what-about-indexed-or-stepped-rental-contracts',
      'how-do-i-find-the-date-of-the-last-adjustment',
      'when-does-the-new-lower-rent-take-effect',
      'how-should-i-send-the-letter',
      'does-my-landlord-have-to-respond-to-the-letter',
      'what-can-i-do-if-my-request-is-refused',
      'can-my-landlord-terminate-my-lease-because-i-submitted-a-rent-reduction-request',
      'how-much-does-rentreducer-cost',
    ],
  },
];

function readFaq(lang) {
  const raw = fs.readFileSync(path.join(ROOT, `faq-${lang}.md`), 'utf8').replace(/\r\n/g, '\n');
  const blocks = new Map();
  const re = /<h3 id="([^"]+)">([\s\S]*?)<\/h3>\n([\s\S]*?)(?=\n<h3 id="|\n## |$)/g;
  let m;
  while ((m = re.exec(raw)) !== null) {
    blocks.set(m[1], { question: m[2].trim(), answer: m[3].trim() });
  }
  return blocks;
}

function absolutize(html, lang) {
  // Anker und relative Links der FAQ zeigen von einer Themenseite aus ins Leere.
  return html
    .replace(/href="#/g, `href="/faq-${lang}.html#`)
    .replace(/href="(?!https?:|mailto:|\/|\{)/g, 'href="/');
}

function build(page) {
  const faq = readFaq(page.lang);
  const cta = CTA[page.lang];
  const out = [];
  out.push('---');
  out.push('layout: default');
  out.push(`title: "${page.title}"`);
  out.push(`description: "${page.description}"`);
  out.push(`lang: ${page.lang === 'de' ? 'de-CH' : 'en'}`);
  if (page.lang !== 'de') out.push(`lang_short: ${page.lang}`);
  out.push(`permalink: ${page.permalink}`);
  out.push('---');
  out.push('');
  out.push('<!-- Erzeugt von tests/build-themenseiten.js aus der FAQ. Nicht von Hand ändern. -->');
  out.push('');
  out.push(`# ${page.title}`);
  out.push('');
  out.push(page.intro);
  for (const id of page.ids) {
    const block = faq.get(id);
    if (!block) throw new Error(`${page.file}: FAQ-Anker fehlt: ${id}`);
    out.push('');
    out.push(`<h2 id="${id}">${block.question}</h2>`);
    out.push('');
    out.push(absolutize(block.answer, page.lang));
  }
  out.push('');
  out.push(`## ${cta.heading}`);
  out.push('');
  out.push(cta.text);
  out.push('');
  for (const [href, label] of cta.links) {
    out.push(`- <a href="${href}">${label}</a>`);
  }
  out.push('');
  out.push(cta.disclaimer);
  out.push('');
  return out.join('\n');
}

const check = process.argv.includes('--check');
let stale = 0;
for (const page of PAGES) {
  const target = path.join(ROOT, page.file);
  const next = build(page);
  const current = fs.existsSync(target)
    ? fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n')
    : null;
  if (current === next) {
    console.log(`aktuell   ${page.file}`);
  } else if (check) {
    console.log(`VERALTET  ${page.file}`);
    stale++;
  } else {
    fs.writeFileSync(target, next, 'utf8');
    console.log(`geschrieben ${page.file}`);
  }
}
if (stale > 0) {
  console.error(`${stale} Themenseite(n) veraltet: node tests/build-themenseiten.js laufen lassen.`);
  process.exit(1);
}
