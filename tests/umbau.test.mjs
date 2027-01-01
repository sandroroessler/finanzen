import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rechne } from '../js/rechnen.js';
import { pruefe } from '../js/speicher.js';
import { rateAus, verlauf } from '../js/kredit.js';
import { aenderePosten, aendereSchuld, entferne, fuegePosten, fuegeSchuld, fuegeSparen, leererPlan, sucheBaustein } from '../js/umbau.js';
const bsp = () => JSON.parse(readFileSync(new URL('../data/beispiel.json', import.meta.url)));
const leer = () => ({ version: 1, plan: leererPlan({ jahr: 2027, lohntag: 25 }), buchungen: [], einstellungen: {} });

test('Rate und Laufzeit passen zusammen', () => {
  assert.equal(rateAus(1200, 0, 12), 100);
  const r = rateAus(10000, 0.06, 24);
  assert.equal(r, 443.25);
  assert.equal(verlauf(10000, 0.06, r).monate, 24);
  assert.deepEqual(verlauf(1000, 0, 300), { monate: 4, zinsTotal: 0 });
  assert.equal(verlauf(10000, 0.12, 100), null);
  assert.equal(rateAus(0, 0.1, 12), null);
});
test('Leerer Plan rechnet und wächst', () => {
  const d = leer();
  assert.equal(rechne(pruefe(d)).monate[0].rest.plan, 0);
  fuegePosten(d.plan, { name: 'Miete', gruppe: 'Wohnen', betrag: 1000 });
  fuegePosten(d.plan, { name: 'Lohn', gruppe: 'Einnahmen', ein: true, betrag: 5000 });
  fuegePosten(d.plan, { name: 'Serafe', gruppe: 'Wohnen', betrag: 335, monate: [3] });
  const r = rechne(pruefe(d));
  assert.deepEqual([r.monate[0].rest.plan, r.monate[2].rest.plan], [4000, 3665]);
  assert.equal(d.plan.gruppen[0].art, 'ein');
  assert.equal(d.plan.gruppen.length, 2);
});
test('Gleicher Name gibt eine eigene Kennung', () => {
  const d = leer();
  assert.notEqual(fuegePosten(d.plan, { name: 'Abo', gruppe: 'Abos', betrag: 1 }), fuegePosten(d.plan, { name: 'Abo', gruppe: 'Abos', betrag: 2 }));
  assert.equal(rechne(pruefe(d)).monate[0].ausgaben.plan, 3);
});
test('Kredit mitten im Jahr beginnt erst dann', () => {
  const d = bsp();
  const vorher = rechne(d);
  const id = fuegeSchuld(d.plan, { name: 'Auto', offen: 6000, zins: 0.06, rate: 200, ab: 5 });
  const r = rechne(pruefe(d));
  assert.equal(r.monate[3].schuld.ende, vorher.monate[3].schuld.ende);
  const s = r.monate[4].schulden.at(-1);
  assert.deepEqual([s.anfang, s.zins, s.ende], [6000, 30, 5830]);
  assert.deepEqual([r.monate[3].posten[id].plan, r.monate[4].posten[id].plan], [0, 200]);
});
test('Neue Karte in der Kette ändert vor ihrem Beginn nichts', () => {
  const d = bsp();
  const vorher = rechne(d);
  fuegeSchuld(d.plan, { name: 'Karte C', karte: true, weitergeben: true, offen: 900, zins: 0.1, rate: 80, ab: 6 });
  const r = rechne(pruefe(d));
  for (let i = 0; i < 5; i++) assert.equal(r.monate[i].ausgaben.plan, vorher.monate[i].ausgaben.plan);
  assert.equal(r.monate[11].posten['karte-c'].plan, 330); // Karte A und B sind bezahlt, ihre Raten kommen dazu
  assert.equal(r.monate[10].posten.reserve.plan >= 0, true);
});
test('Sparziel führt ein Konto', () => {
  const d = bsp();
  fuegeSparen(d.plan, { name: 'Ferien', betrag: 100, stand: 250, ziel: 1000, ab: 3, monate: [3, 4, 5] });
  const k = (i) => rechne(pruefe(d)).monate[i].konten.at(-1);
  assert.deepEqual([k(1).ende, k(2).ende, k(11).ende], [0, 350, 550]);
});
test('Geteilter Zins: Ändern trifft nur diesen Baustein', () => {
  const d = bsp();
  aendereSchuld(d.plan, 'karteA', { name: 'Karte A', offen: 450, zins: 0.2, rate: 100, weitergeben: true });
  const [, a, b] = rechne(pruefe(d)).monate[0].schulden;
  assert.deepEqual([a.zins, b.zins], [7.5, 26]);
});
test('Unveränderte Karte bleibt genau gleich, auch mit 13. Lohn', () => {
  const d = bsp();
  const vorher = rechne(d);
  aendereSchuld(d.plan, 'karteB', { name: 'Karte B', offen: 2600, zins: 0.12, rate: 150, weitergeben: true });
  assert.deepEqual(rechne(pruefe(d)).monate, vorher.monate);
});
test('Betrag und Monate ändern', () => {
  const d = bsp();
  aenderePosten(d.plan, 'handy', { name: 'Natel', betrag: 45, monate: [1, 2], frei: false });
  const r = rechne(pruefe(d));
  assert.deepEqual([r.monate[1].posten.handy.plan, r.monate[2].posten.handy.plan, r.monate[0].posten.handy.name], [45, 0, 'Natel']);
});
test('Entfernen ohne Einträge räumt alles weg', () => {
  const d = bsp();
  entferne(d, 'kredit');
  assert.equal(sucheBaustein(d.plan, 'kredit'), null);
  assert.ok(!d.plan.annahmen.some((a) => ['kredit', 'kreditStart', 'zinsKredit'].includes(a.id)));
  assert.ok(d.plan.annahmen.some((a) => a.id === 'zinsKarten'));
  rechne(pruefe(d));
});
test('Jeder Baustein des Beispiels lässt sich entfernen, mit und ohne Einträge', () => {
  for (const mit of [false, true]) {
    for (const { id } of bsp().plan.gruppen.flatMap((g) => g.posten)) {
      const d = bsp();
      if (mit) d.buchungen.push({ id: 'x', monat: 2, posten: id, betrag: 10, datum: '2027-03-01', notiz: '' });
      entferne(d, id);
      const r = rechne(pruefe(d));
      assert.ok(Number.isFinite(r.monate[11].rest.plan), id);
      if (mit) { assert.equal(r.monate[1].posten[id].ist, 10); assert.ok(!r.monate[4].gruppen.some((g) => g.liste.some((p) => p.id === id))); }
    }
  }
});
