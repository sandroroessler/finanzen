import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { notizText } from '../js/notiz.js';
import { ANFANG, entpacke, packe } from '../js/uebernahme.js';

const daten = JSON.parse(readFileSync(new URL('../data/beispiel.json', import.meta.url)));
const notiz = async (d) => notizText(d, `https://x.test/${ANFANG}${await packe(d)}`, new Date(2027, 1, 1));

// Nachgestelltes Obsidian und GitHub
function welt(antworten) {
  const w = { dateien: new Map(), ordner: new Set(), hinweise: [], anfragen: [], speicher: { projekt: 'ich/privat', schluessel: 'k' }, status: 200, antworten };
  class Plugin { constructor(app) { this.app = app; } addSettingTab() {} addCommand() {} registerDomEvent() {} }
  const obsidian = { Plugin, PluginSettingTab: class {}, Setting: class {}, Notice: class { constructor(t) { w.hinweise.push(t); } }, normalizePath: (x) => x,
    requestUrl: async ({ url, headers }) => {
      w.anfragen.push(url);
      assert.equal(headers.Authorization, 'Bearer k');
      if (w.status === 0) throw new Error('offline');
      if (w.status !== 200) return { status: w.status };
      const pfad = decodeURIComponent(new URL(url).pathname.split('/contents/')[1]);
      return pfad === 'Flinis' ? { status: 200, json: [...Object.entries(w.antworten)].map(([name, x]) => ({ name, sha: x.sha })) } : { status: 200, text: w.antworten[pfad.slice(7)].text };
    } };
  const app = { loadLocalStorage: () => structuredClone(w.speicher), saveLocalStorage: (_, x) => { w.speicher = structuredClone(x); }, workspace: { onLayoutReady() {} },
    vault: { getFileByPath: (p) => (w.dateien.has(p) ? { path: p } : null), getFolderByPath: (p) => (w.ordner.has(p) ? {} : null), createFolder: async (p) => { w.ordner.add(p); },
      create: async (p, t) => { assert.ok(w.ordner.has(p.split('/')[0])); w.dateien.set(p, t); }, process: async (f, mach) => { w.dateien.set(f.path, mach(w.dateien.get(f.path))); } } };
  const modul = { exports: {} };
  runInNewContext(readFileSync(new URL('../obsidian/main.js', import.meta.url), 'utf8'), { require: () => obsidian, module: modul, console: { error() {} }, document: {}, window: {}, URL, Date, Error, Object });
  w.plugin = new modul.exports(app);
  return w;
}

test('Holt die Notiz in den Vault, und der Link darin bringt alle Daten zurück', async () => {
  const w = welt({ 'Flinis 2027.md': { sha: 'a', text: await notiz(daten) }, 'README.md': { sha: 'x', text: 'nein' } });
  await w.plugin.onload();
  await w.plugin.hole();
  assert.deepEqual([...w.dateien.keys()], ['Flinis/Flinis 2027.md']);
  assert.deepEqual(await entpacke(w.dateien.get('Flinis/Flinis 2027.md')), daten);
  assert.deepEqual(w.hinweise, []);
});

test('Unverändertes lädt sie nicht nochmals, Neues schon', async () => {
  const w = welt({ 'Flinis 2027.md': { sha: 'a', text: await notiz(daten) } });
  await w.plugin.onload();
  await w.plugin.hole(true);
  assert.equal(w.anfragen.length, 2);
  await w.plugin.hole();
  assert.equal(w.anfragen.length, 2);
  await w.plugin.hole(true);
  assert.equal(w.anfragen.length, 3);
  const neu = structuredClone(daten);
  neu.plan.jahr = 2028;
  w.antworten['Flinis 2027.md'] = { sha: 'b', text: await notiz(neu) };
  await w.plugin.hole(true);
  assert.deepEqual(await entpacke(w.dateien.get('Flinis/Flinis 2027.md')), neu);
});

test('Halbes, abgelaufener Schlüssel und kein Internet lassen die Notiz in Ruhe', async () => {
  const w = welt({ 'Flinis 2027.md': { sha: 'a', text: await notiz(daten) } });
  await w.plugin.onload();
  await w.plugin.hole(true);
  const gut = w.dateien.get('Flinis/Flinis 2027.md');
  w.antworten['Flinis 2027.md'] = { sha: 'b', text: gut.slice(0, -200) };
  await w.plugin.hole(true);
  assert.match(w.hinweise.at(-1), /unvollständig/);
  w.status = 401;
  await w.plugin.hole(true);
  assert.match(w.hinweise.at(-1), /abgelaufen/);
  const n = w.hinweise.length;
  w.status = 0;
  w.plugin.zuletzt = 0;
  await w.plugin.hole();
  assert.equal(w.hinweise.length, n);
  assert.equal(w.dateien.get('Flinis/Flinis 2027.md'), gut);
});
