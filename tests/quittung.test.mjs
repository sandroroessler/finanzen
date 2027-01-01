import test from 'node:test';
import assert from 'node:assert/strict';
import { leseQuittung, artVon, ladenVon, leseDatum, ordneZu, summen, schluessel, setzeZeilen } from '../js/quittung.js';
const H = '2027-03-10';
const liste = [{ id: 'miete', name: 'Miete' }, { id: 'essen', name: 'Essen und Haushalt', frei: true }, { id: 'frei', name: 'Freizeit', frei: true }, { id: 'un', name: 'Unerwartetes' }];
const COOP = `coop
Coop Musterstadt
Rayonleitung T +41 58 000 00 00
Artikel Menge Preis Aktion Total Zusatz
Naturaplan Bio Vollmilch 2 1.95 3.90 0
Bananen 0.845 2.40 2.05 0
Ruchbrot 1 2.60 2.60 0
Lego City 1 12.95 9.95 9.95 1
Abfallsäcke 1 4.50 4.50 1
Total CHF 23.00
VISA Debit 23.00
MWST Satz Total MWST
0 2.6 8.55 0.22
08.03.27 18:22 01234`;
test('Coop: Artikel, Total, Datum und Aufteilung', () => {
  const q = leseQuittung(COOP, H);
  assert.deepEqual([q.laden, q.total, q.datum, q.rest], ['Coop', 23, '2027-03-08', 0]);
  assert.deepEqual(q.artikel.map((a) => a.betrag), [3.9, 2.05, 2.6, 9.95, 4.5]);
  assert.equal(q.artikel[1].name, 'Bananen');
  assert.deepEqual(summen(ordneZu(q, liste)), [{ posten: 'essen', betrag: 13.05 }, { posten: 'frei', betrag: 9.95 }]);
});
test('Lesefehler: Komma, O statt 0, Leerzeichen, fehlender Artikel', () => {
  const q = leseQuittung('MIGROS\nPoulet Brust 1 9,8O\nSpaghetti 1 1 .40\n?? verwischt\nTOTAL CHF 15.2o\nTWINT 15.20', H);
  assert.deepEqual([q.laden, q.total, q.rest], ['Migros', 15.2, 4]);
  const z = ordneZu(q, liste);
  assert.deepEqual([z.at(-1).name, z.at(-1).posten], ['Nicht gelesen', 'essen']);
  assert.deepEqual(summen(z), [{ posten: 'essen', betrag: 15.2 }]);
});
test('Nur Total: der Laden entscheidet', () => {
  for (const [t, p] of [['Restaurant Krone\nTotal CHF 64.50', 'frei'], ['Amavita Apotheke\nTotal 18.90', 'un'], ['Unbekannt\nSumme 7.00', 'essen']]) assert.deepEqual(summen(ordneZu(leseQuittung(t, H), liste)).map((x) => x.posten), [p], t);
});
test('Rabatt zieht beim Artikel davor ab, Zwischentotal zählt nicht', () => {
  const q = leseQuittung("Denner\nKino Ticket 1 20.00\n25% Rabatt -5.00\nReis 1 3.00\nZwischentotal 18.00\nTotal 18.00", H);
  assert.equal(q.rest, 0);
  assert.deepEqual(summen(ordneZu(q, liste)), [{ posten: 'frei', betrag: 15 }, { posten: 'essen', betrag: 3 }]);
});
test('Gelernte Zuordnung geht vor, ausser der Posten fehlt', () => {
  const q = leseQuittung('Coop\nLego City 1 9.95\nTotal 9.95', H);
  assert.equal(ordneZu(q, liste, { [schluessel('Lego City')]: 'essen' })[0].posten, 'essen');
  assert.equal(ordneZu(q, liste, { [schluessel('Lego City')]: 'weg' })[0].posten, 'frei');
});
test('Name steht eine Zeile über dem Preis, Tausender', () => {
  const q = leseQuittung("Ikea\nBücherregal Billy\n1 x 1'249.00\nTotal 1'249.00", H);
  assert.deepEqual(q.artikel, [{ name: 'Bücherregal Billy', betrag: 1249 }]);
  assert.equal(q.total, 1249);
});
test('Laden ohne lesbares Logo', () => { assert.equal(leseQuittung('Rayonleitung\nBrot 2.60\nTotal 2.60', H).laden, 'Coop'); assert.equal(leseQuittung('Brot 2.60\nTotal 2.60\nCUMULUS-Nummer 1', H).laden, 'Migros'); });
test('Nichts lesbar', () => { const q = leseQuittung('xx\n..', H); assert.deepEqual([q.total, q.artikel.length], [null, 0]); });
test('Daten', () => {
  assert.equal(leseDatum('am 31.12.2026 um', H), '2026-12-31');
  for (const t of ['11.03.2027', '31.02.27', '01.01.2020', 'Preis 12.50']) assert.equal(leseDatum(t, H), null, t);
});
test('Im Restaurant gehört alles zusammen', () => { const q = leseQuittung('Pizzeria Roma\nPizza Margherita 18.00\nMineral 5.50\nTotal 23.50', H); assert.deepEqual(summen(ordneZu(q, liste)), [{ posten: 'frei', betrag: 23.5 }]); });
test('Wörter', () => {
  for (const [n, a] of [['Vollmilch 3.5%', 'essen'], ['Allzweckreiniger', 'essen'], ['Cappuccino', 'freizeit'], ['Bleifrei 95', 'anderes'], ['Xyz', null], ['USB Kabel', 'anderes'], ['Ginger Ale', null], ['Eiertagliatelle', 'essen'], ['Weinessig', 'essen'], ['Wein', 'essen'], ['Farbe weiss', 'anderes'], ['Kartoffelchips', 'essen'], ['T-Shirt weiss', 'anderes']]) assert.equal(artVon(n), a, n);
  assert.equal(ladenVon('Coop Bau+Hobby Zürich').art, 'anderes');
});
test('Schräge Zeilen finden zusammen', () => {
  const w = (text, x, y) => ({ text, confidence: 90, bbox: { x0: x, x1: x + text.length * 10, y0: y, y1: y + 20 } });
  const b = [{ paragraphs: [{ lines: [{ words: [w('2', 300, 110), w('3.20', 500, 118)] }, { words: [w('Spaghetti', 0, 100), w('Tomaten', 0, 130), w('2.95', 500, 148), w('1', 300, 140)] }] }] }];
  assert.equal(setzeZeilen(b), 'Spaghetti 2 3.20\nTomaten 1 2.95');
  assert.equal(setzeZeilen(null), '');
});
test('Genauere Bausteine gehen vor', () => {
  const mehr = [...liste, { id: 'kl', name: 'Kleidung' }, { id: 're', name: 'Restaurant' }, { id: 'av', name: 'Kinderzulagen' }];
  assert.deepEqual(summen(ordneZu(leseQuittung('Migros\nT-Shirt weiss 12.00\nWindeln 9.00\nTotal 21.00', H), mehr)), [{ posten: 'kl', betrag: 12 }, { posten: 'essen', betrag: 9 }]);
  assert.deepEqual(summen(ordneZu(leseQuittung('Restaurant Krone\nPizza 20.00\nTotal 20.00', H), mehr)).map((x) => x.posten), ['re']);
});
