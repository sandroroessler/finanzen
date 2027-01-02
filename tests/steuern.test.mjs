import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bundessteuer, planeSteuern, schaetze } from '../js/steuern.js';
import { rechne } from '../js/rechnen.js';
import { pruefe } from '../js/speicher.js';
import { fuegePosten, leererPlan } from '../js/umbau.js';

const beispiel = () => { const d = JSON.parse(readFileSync(new URL('../data/beispiel.json', import.meta.url))); return { version: 1, buchungen: [], ...(d.plan ? d : { plan: d }) }; };
const gespart = (s, id) => s.monate.reduce((a, m) => a + m.posten[id].gilt, 0);

test('Bundessteuer stimmt mit der Tabelle 58c der ESTV überein', () => {
  for (const [e, allein] of [[15000, 0], [18400, 0], [18500, 25.41], [40000, 198.44], [50000, 400.8], [70000, 968.4], [100000, 2684.35], [130000, 5128.55], [170000, 9275.55], [300000, 26103.35], [800000, 92000]]) assert.equal(bundessteuer(e), allein, `${e}`);
  for (const [e, familie] of [[40000, 103], [60000, 369], [82000, 1045], [100000, 1816], [125000, 3273], [148300, 5221], [200000, 11880], [950000, 109250]]) assert.equal(bundessteuer(e, 'familie'), familie, `${e}`);
  assert.equal(bundessteuer(100099), 2684.35);
  assert.equal(bundessteuer(100000, 'familie', 2), 1290);
  assert.equal(bundessteuer(40000, 'familie', 3), 0);
});

test('Gleicher Lohn gibt gleiche Steuer, mehr Lohn überproportional mehr', () => {
  const w = { kanton: 6000, einkommen: 50000, damals: 60000, heute: 60000, tarif: 'allein' };
  assert.deepEqual(schaetze(w), { einkommen: 50000, kanton: 6000, bund: 400.8, total: 6400.8 });
  const mehr = schaetze({ ...w, heute: 65000 });
  assert.equal(mehr.einkommen, 55000);
  assert.ok(mehr.kanton > 6600 && mehr.kanton < 7200);
  assert.equal(schaetze({ ...w, heute: 5000 }).total, 0);
});

test('Mit offenen Steuern reicht der Monatsbetrag genau bis Ende Jahr', () => {
  const d = beispiel();
  const p = planeSteuern(d, 7000);
  assert.equal(p.offen, 5000);
  assert.equal(p.proMonat, 1000);
  p.uebernimm(d.plan);
  const s = rechne(pruefe(d));
  assert.equal(s.monate[11].steuerOffen.ende, 0);
  assert.equal(gespart(s, 'steuerNeu'), 7000);
  assert.equal(p.knapp.rest, Math.min(...s.monate.map((m) => m.rest.voraus)));
});

test('Was schon eingetragen ist, zählt mit', () => {
  const d = beispiel();
  for (const [monat, betrag] of [[1, 700], [2, 0]]) d.buchungen.push({ id: `b${monat}`, monat, posten: 'steuerAlt', betrag, datum: '2027-02-25' });
  const p = planeSteuern(d, 7000, 3);
  p.uebernimm(d.plan);
  const s = rechne(pruefe(d));
  assert.equal(s.monate[11].steuerOffen.ende, 0);
  assert.ok(gespart(s, 'steuerNeu') >= 7000 && gespart(s, 'steuerNeu') < 7130, `${gespart(s, 'steuerNeu')}`);
});

test('Ohne Steuern im Plan entsteht ein Baustein, ein vorhandener wird geändert', () => {
  const d = { version: 1, plan: leererPlan({ jahr: 2027, lohntag: 25 }), buchungen: [] };
  fuegePosten(d.plan, { name: 'Lohn', gruppe: 'Einnahmen', ein: true, betrag: 500 });
  const p = planeSteuern(d, 6000, 3);
  assert.deepEqual([p.proMonat, p.monate, p.offen, p.knapp.rest], [600, 10, 0, -100]);
  p.uebernimm(d.plan);
  assert.equal(rechne(pruefe(d)).jahr.ausgaben.plan, 6000);
  const q = planeSteuern(d, 8000, 5);
  q.uebernimm(d.plan);
  assert.equal(d.plan.gruppen.flatMap((g) => g.posten).length, 2);
  assert.equal(rechne(pruefe(d)).jahr.ausgaben.plan, 8000);
});
