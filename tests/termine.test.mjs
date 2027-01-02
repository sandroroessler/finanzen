import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { datumVon, kalender, offeneTermine } from '../js/termine.js';
import { periodeVon, rechne } from '../js/rechnen.js';
import { tilge } from '../js/tilgen.js';
import { fuegeSchuld } from '../js/umbau.js';

const beispiel = () => { const d = JSON.parse(readFileSync(new URL('../data/beispiel.json', import.meta.url))); d.buchungen = []; return d; };
const plan = { jahr: 2027, lohntag: 25 };

test('Der Zahltag liegt immer im richtigen Lohnmonat', () => {
  assert.equal(datumVon(1, 25, plan), '2027-01-25');
  assert.equal(datumVon(1, 1, plan), '2027-02-01');
  assert.equal(datumVon(2, 31, plan), '2027-02-28');
  assert.equal(datumVon(12, 5, plan), '2028-01-05');
  for (const lohntag of [1, 15, 25, 28]) for (let nr = 1; nr <= 12; nr++) for (let t = 1; t <= 31; t++) assert.equal(periodeVon(datumVon(nr, t, { jahr: 2027, lohntag }), { jahr: 2027, lohntag }), nr, `${lohntag}/${nr}/${t}`);
});

test('Offenes ist nach Datum geordnet, Bezahltes fehlt, Überfälliges bleibt über den Lohntag stehen', () => {
  const d = beispiel();
  const termine = (tag) => offeneTermine(d, rechne(d), tag);
  assert.deepEqual(termine('2027-03-10').slice(0, 2).map((t) => [t.posten.id, t.datum, t.tage]), [['kredit', '2027-02-28', -10], ['miete', '2027-03-01', -9]]);
  assert.ok(termine('2027-03-26').every((t) => t.nr === 3));
  d.buchungen.push({ id: 'a', monat: 2, posten: 'miete', betrag: 1300, datum: '2027-03-01' });
  assert.ok(!termine('2027-03-10').some((t) => t.posten.id === 'miete'));
  assert.ok(termine('2027-03-26').some((t) => t.nr === 2 && t.posten.id === 'kredit' && t.tage < 0));
  assert.ok(termine('2027-01-02').every((t) => t.nr === 1 && t.tage > 0));
});

test('Der Kalender hat wiederkehrende Termine, keine Beträge und kurze Zeilen', () => {
  const d = beispiel();
  d.plan.gruppen.find((g) => g.id === 'wohnen' || g.name === 'Wohnen').posten[0].name = 'Miete, Garage; Ümläute und ein sehr langer Name für diese Zeile im Kalender';
  const k = kalender(d, rechne(d), '2027-03-10', '20270310T080000Z');
  assert.equal(k.text.split('BEGIN:VEVENT').length - 1, k.anzahl);
  assert.equal(new Set(k.text.match(/UID:.*/g)).size, k.anzahl);
  assert.ok(k.text.includes('Miete\\, Garage\\; '));
  assert.ok(!k.text.includes('1300'));
  assert.match(k.text, /DTSTART;VALUE=DATE:20270401\r\nDTEND;VALUE=DATE:20270402\r\nRRULE:FREQ=MONTHLY;UNTIL=20280101\r\nSUMMARY:Miete/);
  d.plan.gruppen.flatMap((g) => g.posten).find((p) => p.id === 'kk').tag = 31;
  assert.ok(kalender(d, rechne(d), '2027-03-10', 'x').text.replaceAll('\r\n ', '').includes('DTSTART;VALUE=DATE:20270331\r\nDTEND;VALUE=DATE:20270401\r\nRRULE:FREQ=MONTHLY;UNTIL=20271231;BYMONTHDAY=28,29,30,31;BYSETPOS=-1'));
  assert.ok(k.text.split('\r\n').every((z) => Buffer.byteLength(z) <= 75));
  assert.ok(!k.text.replaceAll('\r\n', '').includes('\n'));
});

test('Ohne Extra ergibt der Schulden-Rechner genau den Plan', () => {
  const d = beispiel();
  fuegeSchuld(d.plan, { name: 'Später', offen: 1000, zins: .05, rate: 100, ab: 6 });
  for (const nr of [0, 1, 5, 7, 11]) {
    const sicht = rechne(d);
    const r = tilge(d, sicht, nr);
    for (const s of sicht.monate[11].schulden) assert.equal(r.stand[s.id], s.ende, `${nr}/${s.id}`);
  }
});

test('Ein Extra macht früher fertig und spart Zins', () => {
  const d = beispiel();
  const sicht = rechne(d);
  const [ohne, mit, einmal] = [tilge(d, sicht, 2), tilge(d, sicht, 2, { extra: 200 }), tilge(d, sicht, 2, { einmal: 1000 })];
  assert.ok(mit.monat < ohne.monat && mit.zins < ohne.zins);
  assert.ok(einmal.monat <= ohne.monat && einmal.zins < ohne.zins);
  assert.equal(mit.fertig.length, 3);
  assert.equal(tilge(d, sicht, 2, { einmal: 1e6 }).monat, 3);
});

test('Deckt die Rate den Zins nicht, gibt es kein Ende. Die Hypothek bleibt draussen', () => {
  const d = beispiel();
  fuegeSchuld(d.plan, { name: 'Haus', katalog: 'Hypothek', offen: 500000, zins: .015, rate: 625 });
  assert.ok(tilge(d, rechne(d), 0));
  fuegeSchuld(d.plan, { name: 'Falle', offen: 10000, zins: .12, rate: 50 });
  assert.equal(tilge(d, rechne(d), 0), null);
  assert.ok(tilge(d, rechne(d), 0, { extra: 300 }));
});
