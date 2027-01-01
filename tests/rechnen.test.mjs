import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rechne, periodeVon, tageBis } from '../js/rechnen.js';
import { leseBetrag, franken } from '../js/format.js';
import { pruefe, laden, speichern, SCHLUESSEL } from '../js/speicher.js';
import { packe, entpacke, ANFANG } from '../js/uebernahme.js';

const beispiel = () => JSON.parse(readFileSync(new URL('../data/beispiel.json', import.meta.url)));
const bucht = (d, monat, posten, betrag) => { d.buchungen.push({ id: `${monat}${posten}${betrag}`, monat, posten, betrag, datum: '2027-02-01', notiz: '' }); return d; };
const schuld = (m, id) => m.schulden.find((s) => s.id === id);
const konto = (m, id) => m.konten.find((k) => k.id === id);

test('Zins kommt dazu, Rate geht weg', () => {
  const [jan, feb] = rechne(beispiel()).monate;
  assert.deepEqual([schuld(jan, 'kredit').zins, schuld(jan, 'kredit').ende], [45, 8745]);
  assert.equal(schuld(feb, 'kredit').anfang, 8745);
});
test('Bezahlte Karte gibt ihre Rate an die nächste weiter', () => {
  const r = rechne(beispiel());
  const fertig = r.monate.findIndex((m) => schuld(m, 'karteA').ende === 0);
  assert.ok(fertig > 0);
  for (const m of r.monate.slice(0, 10)) assert.equal(Math.round((m.posten.karteA.plan + m.posten.karteB.plan) * 100), 25000);
  assert.equal(r.monate[fertig + 1].posten.karteB.plan, 250);
});
test('13. Lohn zahlt den Kartenrest, der Rest geht in die Reserve', () => {
  const nov = rechne(beispiel()).monate[10];
  assert.equal(schuld(nov, 'karteB').ende, 0);
  const mehr = nov.posten.karteA.plan + nov.posten.karteB.plan - 250;
  assert.equal(nov.posten.reserve.plan, Math.round((4600 - Math.max(0, mehr)) * 100) / 100);
});
test('Steuern: zuerst das alte Jahr, dann die Rücklage', () => {
  const aug = rechne(beispiel()).monate[7];
  assert.deepEqual([aug.posten.steuerAlt.plan, aug.posten.steuerNeu.plan], [100, 600]);
});
test('Konten: Rechnungen gehen weg, parkiert wird geleert', () => {
  const r = rechne(beispiel());
  assert.equal(konto(r.monate[2], 'rueck').ende, 200 + 3 * 120 - 150);
  assert.equal(konto(r.monate[0], 'parkiert').ende, 700);
  assert.equal(konto(r.monate[1], 'parkiert').ende, 0);
});
test('Buchung ersetzt den Plan und wirkt auf alle folgenden Monate', () => {
  const r = rechne(bucht(bucht(beispiel(), 1, 'kredit', 300), 1, 'kredit', 500));
  assert.equal(r.monate[0].posten.kredit.ist, 800);
  assert.equal(schuld(r.monate[1], 'kredit').anfang, 8245);
});
test('Voraussichtlich übrig: freie Posten zählen mindestens mit dem Plan', () => {
  const ohne = rechne(beispiel()).monate[0];
  assert.equal(ohne.rest.voraus, ohne.rest.plan);
  assert.equal(rechne(bucht(beispiel(), 1, 'essen', 100)).monate[0].rest.voraus, ohne.rest.plan);
  assert.equal(rechne(bucht(beispiel(), 1, 'essen', 750)).monate[0].rest.voraus, ohne.rest.plan - 50);
  assert.equal(rechne(bucht(beispiel(), 1, 'unerwartet', 80)).monate[0].rest.voraus, ohne.rest.plan - 80);
});
test('Anteil nach Tagen', () => assert.equal(rechne(beispiel()).monate[4].posten.zulage.plan, 90));
test('Monatsgrenzen', () => {
  const { plan } = beispiel();
  const faelle = { '2026-12-31': 0, '2027-01-24': 0, '2027-01-25': 1, '2027-02-24': 1, '2027-02-25': 2, '2027-12-25': 12, '2028-01-24': 12, '2029-05-01': 12 };
  for (const [tag, nr] of Object.entries(faelle)) assert.equal(periodeVon(tag, plan), nr, tag);
  assert.equal(tageBis('2027-01-24', 0, plan), 1);
  assert.equal(tageBis('2027-01-01', 0, plan), 24);
  assert.equal(tageBis('2028-01-01', 12, plan), 24);
});
test('Beträge lesen', () => {
  for (const [t, w] of [['12,50', 12.5], ["1'520.00", 1520], ['1’520.-', 1520], ['CHF 8', 8], [' 7.05 ', 7.05], ['.5', 0.5]]) assert.equal(leseBetrag(t), w, t);
  for (const t of ['', 'abc', '1.2.3', '12.345', '-5', '9999999', '1,234,5']) assert.equal(leseBetrag(t), null, t);
  assert.equal(franken(1234.5), "1'234.50");
  assert.equal(franken(-0.001), '0.00');
  assert.equal(franken(-20), '−20.00');
});
test('Link hin und zurück, abgeschnittener Link wird abgewiesen', async () => {
  const d = beispiel();
  const link = `https://x.test/${ANFANG}${await packe(d)}`;
  assert.deepEqual(pruefe(await entpacke(link)), d);
  await assert.rejects(entpacke(link.slice(0, -60)));
  await assert.rejects(entpacke('hallo'));
  assert.deepEqual(await entpacke(`Text\n\`\`\`text\n${link}\n\`\`\`\n`), d);
});
test('Falsche Daten werden abgewiesen', () => {
  for (const f of [(d) => { d.version = 9; }, (d) => { delete d.plan.annahmen; }, (d) => { d.buchungen[0].betrag = 'x'; }, (d) => { d.plan.gruppen[1].posten[0].regel.annahme = 'fehlt'; }, (d) => { d.buchungen[0].posten = 'fehlt'; }]) {
    const d = beispiel(); f(d); assert.throws(() => pruefe(d));
  }
});
test('Kaputter Speicher bleibt als Kopie erhalten', () => {
  const m = new Map([[SCHLUESSEL, '{kaputt']]);
  const ablage = { getItem: (k) => m.get(k) ?? null, setItem: (k, w) => m.set(k, w) };
  assert.equal(laden(ablage), null);
  assert.ok([...m].some(([k, w]) => k.includes('defekt') && w === '{kaputt'));
  speichern(beispiel(), ablage);
  assert.deepEqual(laden(ablage), beispiel());
});
