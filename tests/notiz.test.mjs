import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { notizText, notizAdresse } from '../js/notiz.js';
import { INFOS } from '../js/infos.js';
import { packe, entpacke, ANFANG } from '../js/uebernahme.js';
const d = JSON.parse(readFileSync(new URL('../data/beispiel.json', import.meta.url)));
d.buchungen[0].notiz = 'Brot ``` | [[x]]\nzwei';

test('Notiz zeigt Stand und Einträge und lässt sich zurückholen', async () => {
  const text = notizText(d, `https://x.test/${ANFANG}${await packe(d)}`, new Date(2027, 0, 1, 9, 5));
  assert.match(text, /\| Lebensmittel \| 500\.00 \| 128\.55 \| 371\.45 \|/);
  assert.match(text, /- 28\. Dez\.: Lebensmittel \*\*86\.40\*\*, Brot x zwei/);
  assert.match(text, /09:05 Uhr/);
  assert.deepEqual(await entpacke(text), d);
});
test('Im Monat steht der Monat', () => assert.match(notizText(d, 'x', new Date(2027, 1, 1)), /## Januar, bis 24\. Feb\./));
test('Adresse überschreibt die eigene Notiz, Sonderzeichen bleiben heil', () => {
  const a = new URL(notizAdresse({ vault: 'Mein Vault ', ordner: '/Geld/../Plan:' }, 'Flinis 2027', 'a & b\nc'));
  assert.equal(a.searchParams.get('vault'), 'Mein Vault ');
  assert.equal(a.searchParams.get('file'), 'Geld/Plan/Flinis 2027');
  assert.equal(a.searchParams.get('content'), 'a & b\nc');
  assert.equal(a.searchParams.get('overwrite'), 'true');
  assert.equal(new URL(notizAdresse({ vault: 'v' }, 'n', null)).searchParams.get('clipboard'), 'true');
});
test('Die Infos passen in eine Obsidian-Adresse und enthalten kein ß', () => {
  const a = notizAdresse({ vault: 'v', ordner: 'Flinis' }, 'Flinis Infos', INFOS);
  assert.ok(a.length < 30000, `${a.length}`);
  assert.equal(new URL(a).searchParams.get('file'), 'Flinis/Flinis Infos');
  assert.ok(!INFOS.includes('ß'));
});
