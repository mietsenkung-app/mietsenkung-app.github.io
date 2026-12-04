---
layout: default
title: Mietzinssenkung berechnen
description: Rechne aus, ob dir nach Schweizer Mietrecht eine Mietzinssenkung zusteht. Keine Rechtsberatung.
lang: de-CH
permalink: /rechner.html
---

<style>
.rechner [hidden] { display: none !important; }
.rechner__form { display: grid; gap: var(--sp-8); margin: var(--sp-8) 0; }
.rechner__field { border: 0; padding: 0; margin: 0; min-width: 0; }
.rechner__label { display: block; font-weight: 600; color: var(--ink); padding: 0; margin: 0 0 var(--sp-2); }
.rechner__hint { font-size: var(--fs-small); color: var(--ink-faint); margin: var(--sp-2) 0 0 !important; }
.rechner__money { display: flex; align-items: center; gap: var(--sp-3); }
.rechner__input { font: inherit; color: var(--ink); background: var(--paper); border: 1px solid var(--line); border-radius: var(--r-md); padding: 12px 14px; width: 100%; max-width: 16rem; }
.rechner__input:focus-visible { outline: 2px solid var(--emerald); outline-offset: 2px; }
.rechner__input:disabled { background: var(--paper-soft); color: var(--ink-faint); }
.rechner__choice { display: flex; align-items: center; gap: var(--sp-2); margin: var(--sp-2) 0 0; }
.rechner__button { font: inherit; font-weight: 600; color: white; background: var(--emerald); border: 0; border-radius: var(--r-md); padding: 14px 22px; cursor: pointer; justify-self: start; }
.rechner__button:hover { background: var(--emerald-deep); }
.rechner__button:focus-visible { outline: 2px solid var(--emerald-deep); outline-offset: 2px; }
.rechner__result { border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--paper-soft); padding: var(--sp-6); margin: 0 0 var(--sp-8); }
.rechner__result p:last-child { margin-bottom: 0; }
.rechner__title { font-weight: 700; font-size: var(--fs-h3); color: var(--ink); }
.rechner__amount { font-weight: 800; font-size: var(--fs-h1); line-height: 1.1; color: var(--emerald); margin: 0 0 var(--sp-2) !important; }
.rechner__amount--year { font-size: var(--fs-h2); }
.rechner__small { font-size: var(--fs-small); color: var(--ink-faint); }
</style>

<div class="rechner">
<h1>Mietzinssenkung berechnen</h1>
<p>Prüfe in zwei Schritten, ob dir eine Mietzinssenkung zusteht. Die Berechnung läuft nur in deinem Browser, es wird nichts übertragen.</p>
<noscript><p>Der Rechner braucht JavaScript.</p></noscript>
<form class="rechner__form" id="rechner-form" novalidate>
<div class="rechner__field">
<label class="rechner__label" for="rechner-miete">Wie hoch ist deine Nettomiete?</label>
<div class="rechner__money"><span>CHF</span><input class="rechner__input" id="rechner-miete" name="miete" type="text" inputmode="numeric" autocomplete="off" maxlength="7" aria-describedby="rechner-miete-hint"></div>
<p class="rechner__hint" id="rechner-miete-hint">Ohne Nebenkosten oder Akonto. Im Vertrag oft als 'Mietzins netto' oder 'Hauptmiete'.</p>
</div>
<fieldset class="rechner__field">
<legend class="rechner__label">Hast du einen normalen Mietvertrag?</legend>
<label class="rechner__choice"><input type="radio" name="vertragstyp" value="normal" checked> Ja</label>
<label class="rechner__choice"><input type="radio" name="vertragstyp" value="index"> Nein, Indexmiete oder Staffelmiete</label>
</fieldset>
<div class="rechner__field">
<label class="rechner__label" for="rechner-datum">Wann war die letzte Mietzinsanpassung?</label>
<input class="rechner__input" id="rechner-datum" name="datum" type="date" aria-describedby="rechner-datum-hint">
<label class="rechner__choice"><input type="checkbox" id="rechner-datum-unbekannt" name="datum-unbekannt"> Weiss nicht genau</label>
<p class="rechner__hint" id="rechner-datum-hint">Steht im Mietvertrag oder in der letzten Anpassungs-Mitteilung. Falls du nie eine Anpassung erhalten hast: nimm dein Einzugsdatum.</p>
</div>
<fieldset class="rechner__field" id="rechner-zeitraum" hidden>
<legend class="rechner__label">Kein Problem. Wann bist du ungefähr eingezogen?</legend>
<label class="rechner__choice"><input type="radio" name="zeitraum" value="0-1"> Vor weniger als 1 Jahr</label>
<label class="rechner__choice"><input type="radio" name="zeitraum" value="1-3"> Vor 1-3 Jahren</label>
<label class="rechner__choice"><input type="radio" name="zeitraum" value="3-5"> Vor 3-5 Jahren</label>
<label class="rechner__choice"><input type="radio" name="zeitraum" value="5-10"> Vor 5-10 Jahren</label>
<label class="rechner__choice"><input type="radio" name="zeitraum" value="10-20"> Vor mehr als 10 Jahren</label>
<p class="rechner__hint" id="rechner-zeitraum-hinweis" hidden>Schätzung mit dem höchsten Referenzzinssatz in diesem Zeitraum. Mit dem genauen Datum kann der Betrag tiefer sein.</p>
</fieldset>
<button class="rechner__button" type="submit">Anspruch berechnen</button>
</form>
<div class="rechner__result" id="rechner-ergebnis" aria-live="polite" hidden>
<div data-rechner-block="yes" hidden>
<p class="rechner__title">Senkungsanspruch</p>
<p class="rechner__amount">CHF <span id="rechner-monat"></span> pro Monat</p>
<p class="rechner__amount rechner__amount--year">CHF <span id="rechner-jahr"></span> pro Jahr</p>
<p class="rechner__small" data-rechner-schaetzung="nein">Referenzzinssatz bei deiner letzten Mietanpassung: <span id="rechner-satz-alt"></span>. Heute: <span id="rechner-satz-neu"></span>.</p>
<p class="rechner__small" data-rechner-schaetzung="ja" hidden>Damaliger Zinssatz: <span id="rechner-satz-alt-s"></span>. Aktueller Zinssatz: <span id="rechner-satz-neu-s"></span>.</p>
<p class="rechner__small" data-rechner-schaetzung="ja" hidden>Schätzung mit dem höchsten Referenzzinssatz in diesem Zeitraum. Mit dem genauen Datum kann der Betrag tiefer sein.</p>
</div>
<div data-rechner-block="no-unchanged" hidden>
<p class="rechner__title">Aktuell kein Anspruch auf Senkung</p>
<p>Der Referenzzinssatz ist seit deiner letzten Mietanpassung gleich geblieben. Eine Mietsenkung kannst du nur verlangen, wenn er gesunken ist.</p>
</div>
<div data-rechner-block="no-increased" hidden>
<p class="rechner__title">Aktuell kein Anspruch auf Senkung</p>
<p>Der Referenzzinssatz ist seit deiner letzten Mietanpassung gestiegen. Eine Mietsenkung steht dir nur zu, wenn er sinkt.</p>
</div>
<div data-rechner-block="no-offset" hidden>
<p class="rechner__title">Aktuell kein Anspruch auf Senkung</p>
<p>Zwar ist der Referenzzinssatz gesunken. Aber gleichzeitig sind Teuerung (CHF <span id="rechner-teuerung"></span>/Monat) und allgemeine Unterhaltskosten (CHF <span id="rechner-kosten"></span>/Monat) gestiegen. Das darf deine Vermieter&ast;in dagegenrechnen. Resultat: aktuell kein Anspruch.</p>
</div>
<div data-rechner-block="app-contract-type" hidden>
<p>Bei Indexmiete oder Staffelmiete (steht so im Vertrag) gibt es keinen Senkungsanspruch wegen Referenzzins. Wie du das erkennst, erklärt dir die App.</p>
</div>
<div data-rechner-block="app-stale-data" hidden>
<p>Dieser Rechner ist gerade nicht auf dem neusten Stand der Referenzdaten. Die App rechnet mit den aktuellen Werten.</p>
</div>
<div data-rechner-block="invalid-rent" hidden>
<p>Bitte gib deine Nettomiete in ganzen Franken ein (1 bis 99'999).</p>
</div>
<div data-rechner-block="invalid-bucket" hidden>
<p>Bitte wähle einen Zeitraum.</p>
</div>
<div data-rechner-block="invalid-date-too-old" hidden>
<p>Für ein Datum vor dem 15.9.2008 wähle «Weiss nicht genau».</p>
</div>
<div data-rechner-block="invalid-date" hidden>
<p>Bitte wähle ein Datum, das nicht in der Zukunft liegt.</p>
</div>
</div>
<p>Anspruch prüfen ist gratis. Der Brief geht ab CHF&nbsp;9.90 inklusive Druck und <strong>A-Post-Versand</strong>.</p>
<div class="hero__cta">
<a class="store-button" href="https://apps.apple.com/app/id6765495437" target="_blank" rel="noopener" aria-label="Mietsenkung im App Store laden">
<svg class="store-button__icon" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>
<span class="store-button__text"><span class="store-button__small">Laden im</span><span class="store-button__big">App&nbsp;Store</span></span>
</a>
<a class="store-button" href="https://play.google.com/store/apps/details?id=com.mietsenkung.mietsenkung" target="_blank" rel="noopener" aria-label="Mietsenkung bei Google Play laden">
<svg class="store-button__icon" viewBox="0 0 512 512" aria-hidden="true"><path fill="#34d399" d="M325.3 234.3 104.6 13l280.8 161.2-60.1 60.1z"/><path fill="#fbbf24" d="M104.6 499 325.3 277.7l60.1 60.1L104.6 499z"/><path fill="#60a5fa" d="m480.6 256.5-95.2 60.1-66.3-60.1 66.3-60.1 95.2 60.1z"/><path fill="#f87171" d="m104.6 499 1.3-489.7 219.4 222 0 .3 0 .3z"/></svg>
<span class="store-button__text"><span class="store-button__small">Jetzt bei</span><span class="store-button__big">Google&nbsp;Play</span></span>
</a>
</div>
<p class="rechner__small">Nach Schweizer Mietrecht (Art. 270a OR, Art. 13 VMWG). Keine Rechtsberatung, kein Anwalt-Ersatz.</p>
<p class="rechner__small">Datenquellen: <a href="https://www.bwo.admin.ch/de/entwicklung-referenzzinssatz-und-durchschnittszinssatz" rel="noopener">Referenzzinssatz (BWO)</a>, <a href="https://lik-app.bfs.admin.ch/de/lik/reihen" rel="noopener">Landesindex der Konsumentenpreise (BFS)</a>.</p>
</div>

<script src="{{ '/assets/rechner-daten.js' | relative_url }}?v={{ site.time | date: '%s' }}"></script>
<script src="{{ '/assets/rechner.js' | relative_url }}?v={{ site.time | date: '%s' }}"></script>
