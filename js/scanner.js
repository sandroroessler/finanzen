// Quittung fotografieren, auf dem Gerät lesen und prüfen. Das Foto verlässt das Gerät nicht und wird nicht gespeichert.
import { $, neu, zustand, aendere, heute, melde } from './basis.js';
import { franken, leseBetrag, rund } from './format.js';
import { periodeVon } from './rechnen.js';
import { allePosten, buch, eingabe, finde, gruppe, neueBuchung, postenSymbol, zeigeBlatt } from './buch.js';
import { leseQuittung, ordneZu, schluessel, setzeZeilen, summen } from './quittung.js';
import { symbol } from './symbole.js';

// ---------- Bild vorbereiten

async function ladeBild(datei) {
  const adresse = URL.createObjectURL(datei);
  try {
    const bild = new Image();
    bild.src = adresse;
    await bild.decode();
    return bild;
  } finally { URL.revokeObjectURL(adresse); }
}

// Grau, dann schwarzweiss. Die Schwelle richtet sich nach der Umgebung, damit Schatten und Falten nicht stören.
function bereiteAuf(bild) {
  const mass = Math.min(1, 2400 / Math.max(bild.naturalWidth, bild.naturalHeight));
  const faktor = Math.max(mass, Math.min(2, 1000 / bild.naturalWidth));
  const [b, h] = [Math.round(bild.naturalWidth * faktor), Math.round(bild.naturalHeight * faktor)];
  const flaeche = neu('canvas', { width: b, height: h });
  const stift = flaeche.getContext('2d', { willReadFrequently: true });
  stift.drawImage(bild, 0, 0, b, h);
  const daten = stift.getImageData(0, 0, b, h);
  const { data } = daten;
  const grau = new Uint8Array(b * h);
  for (let i = 0; i < grau.length; i++) grau[i] = (data[i * 4] * 77 + data[i * 4 + 1] * 150 + data[i * 4 + 2] * 29) >> 8;
  const s = new Float64Array((b + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let reihe = 0;
    for (let x = 0; x < b; x++) { reihe += grau[y * b + x]; s[(y + 1) * (b + 1) + x + 1] = s[y * (b + 1) + x + 1] + reihe; }
  }
  const r = Math.max(12, Math.round(b / 50));
  for (let y = 0; y < h; y++) {
    const [o, u] = [Math.max(0, y - r), Math.min(h, y + r + 1)];
    for (let x = 0; x < b; x++) {
      const [l, e] = [Math.max(0, x - r), Math.min(b, x + r + 1)];
      const mittel = (s[u * (b + 1) + e] - s[o * (b + 1) + e] - s[u * (b + 1) + l] + s[o * (b + 1) + l]) / ((u - o) * (e - l));
      const i = y * b + x;
      // Weicher Übergang statt harter Kante, das liest sich besser
      const w = Math.max(0, Math.min(255, 255 - (mittel - 10 - grau[i]) * 8));
      data[i * 4] = w; data[i * 4 + 1] = w; data[i * 4 + 2] = w; data[i * 4 + 3] = 255;
    }
  }
  stift.putImageData(daten, 0, 0);
  return flaeche;
}

// ---------- Lesen

let leser = null;
let fortschritt = () => {};
let beiFehler = () => {};
async function starteLeser() {
  const pfad = (datei) => new URL(`../lib/${datei}`, import.meta.url).href;
  const { default: T } = await import('../lib/tesseract.js');
  const w = await T.createWorker('deu', 1, {
    workerPath: new URL('leser.js', import.meta.url).href, corePath: pfad('tesseract-core.js'), langPath: pfad('').replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none',
    logger: (m) => { if (m.status === 'recognizing text') fortschritt(m.progress); }, errorHandler: (f) => beiFehler(new Error(String(f))),
  });
  await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1', user_defined_dpi: '200' });
  return w;
}
async function lies(bild) {
  let uhr;
  const grenze = new Promise((_, wirf) => { beiFehler = wirf; uhr = setTimeout(() => wirf(new Error('Zu langsam')), 90000); });
  grenze.catch(() => {});
  leser ??= starteLeser();
  try {
    return await Promise.race([leser.then((w) => w.recognize(bild, { rotateAuto: true }, { blocks: true, text: true })).then((r) => ({ zeilen: setzeZeilen(r.data.blocks), roh: r.data.text })), grenze]);
  } catch (fehler) {
    // Beim nächsten Versuch frisch anfangen
    leser?.then((w) => w.terminate()).catch(() => {});
    leser = null;
    throw fehler;
  } finally { clearTimeout(uhr); }
}

// ---------- Knöpfe

export function scanKnoepfe(notfalls) {
  const feld = (kamera) => neu('input', { type: 'file', accept: 'image/*', capture: kamera && 'environment', hidden: true, onchange: (e) => { const [d] = e.target.files; e.target.value = ''; if (d) scanne(d, notfalls); } });
  const [kamera, fotos] = [feld(true), feld(false)];
  return neu('div', { class: 'scannen' }, kamera, fotos,
    neu('button', { class: 'knopf', onclick: () => kamera.click() }, symbol('kamera'), 'Quittung scannen'),
    neu('button', { class: 'rund', 'aria-label': 'Foto einer Quittung wählen', onclick: () => fotos.click() }, symbol('bild')));
}

let lauf = 0;
async function scanne(datei, notfalls) {
  const meiner = ++lauf;
  const streifen = neu('i');
  const stand = neu('p', { class: 'rest', role: 'status' }, 'Die Quittung wird gelesen …');
  zeigeBlatt('Quittung', stand, neu('span', { class: 'balken' }, streifen), neu('p', { class: 'hinweis' }, 'Das passiert auf deinem Gerät. Beim ersten Mal dauert es etwas länger.'));
  const nochDa = () => meiner === lauf && $('blatt').open && stand.isConnected;
  fortschritt = (x) => { streifen.style.width = `${Math.round(x * 100)}%`; };
  try {
    const { zeilen, roh } = await lies(bereiteAuf(await ladeBild(datei)));
    if (!nochDa()) return;
    const q = leseQuittung(zeilen, heute(), roh);
    if (q.total === null) { zeigeFehlschlag('Auf dem Foto sind keine Beträge lesbar. Leg die Quittung flach hin und fotografiere sie von nahe, bei gutem Licht.', notfalls); return; }
    zeigePruefung(q, notfalls);
  } catch (fehler) {
    console.error(fehler);
    if (nochDa()) zeigeFehlschlag('Das Lesen hat nicht geklappt. Die Texterkennung lädt beim ersten Mal aus dem Internet. Prüfe die Verbindung und versuch es nochmals.', notfalls);
  }
}
const zeigeFehlschlag = (text, notfalls) => zeigeBlatt('Quittung', neu('p', {}, text), scanKnoepfe(notfalls), neu('button', { class: 'knopf voll', onclick: () => notfalls() }, 'Von Hand eintragen'));

// ---------- Prüfen und eintragen

function zeigePruefung(q, notfalls) {
  const { plan, einstellungen } = zustand.daten;
  const gelernt = einstellungen.gelernt ?? {};
  let nr;
  let zeilen;
  const geaendert = new Map();
  const total = neu('input', { class: 'betrag', id: 'q-total', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Total der Quittung in CHF', value: franken(q.total), onchange: () => verteile() });
  const datum = neu('input', { id: 'q-datum', type: 'date', value: q.datum ?? heute(), onchange: () => verteile() });
  const laden = neu('input', { id: 'q-laden', maxlength: 60, autocomplete: 'off', value: q.laden ?? '', placeholder: 'Laden' });
  const aufteilung = neu('ul', { class: 'buch' });
  const artikel = neu('div');
  const fehler = neu('p', { class: 'fehler', role: 'alert' });
  const liste = () => allePosten(nr).filter((g) => !g.ein).flatMap((g) => g.liste);

  function verteile() {
    nr = periodeVon(datum.value || heute(), plan);
    const wert = leseBetrag(total.value);
    const artikelSumme = rund(q.artikel.reduce((a, x) => a + x.betrag, 0));
    zeilen = ordneZu({ ...q, rest: wert === null ? 0 : rund(wert - artikelSumme) }, liste(), gelernt);
    zeilen.forEach((z, i) => { const g = geaendert.get(z.rest ? 'rest' : i); if (g && finde(nr, g)) z.posten = g; });
    zeichne();
  }
  function zeichne() {
    aufteilung.replaceChildren(...summen(zeilen).map(({ posten, betrag }) => neu('li', {}, neu('div', { class: 'zeile' }, postenSymbol(posten), neu('span', { class: 'text' }, finde(nr, posten).name), neu('strong', { class: 'wert' }, franken(betrag))))));
    artikel.replaceChildren(...zeilen.map((z, i) => neu('div', { class: 'artikel' }, neu('span', { class: 'text' }, z.name, neu('small', {}, franken(z.betrag))),
      neu('select', { 'aria-label': `Posten für ${z.name}`, onchange: (e) => { z.posten = e.target.value; geaendert.set(z.rest ? 'rest' : i, z.posten); zeichne(); } },
        allePosten(nr).filter((g) => !g.ein).map((g) => neu('optgroup', { label: g.name }, g.liste.map((p) => neu('option', { value: p.id, selected: p.id === z.posten }, p.name))))))));
  }
  function trageEin() {
    const wert = leseBetrag(total.value);
    if (!wert) { fehler.textContent = 'Gib das Total ein, zum Beispiel 48.60.'; return; }
    verteile();
    const teile = summen(zeilen);
    const notiz = laden.value.trim() || 'Quittung';
    const fertig = aendere((d) => {
      d.buchungen.push(...teile.map((t) => neueBuchung(nr, t.posten, t.betrag, datum.value || heute(), notiz)));
      // Von Hand geänderte Zuordnungen für die nächste Quittung merken
      const merke = (d.einstellungen.gelernt ??= {});
      for (const [k, posten] of geaendert) { const s = schluessel(k === 'rest' ? (q.artikel.length ? '' : q.laden ?? '') : q.artikel[k].name); if (s.length > 2) merke[s] = posten; }
      const alle = Object.keys(merke);
      for (const s of alle.slice(0, Math.max(0, alle.length - 300))) delete merke[s];
    }, `${franken(wert)} eingetragen`);
    if (fertig) $('blatt').close();
  }
  zeigeBlatt('Quittung prüfen', total, neu('p', { class: 'rest' }, 'Stimmt das Total? Sonst hier ändern.'),
    gruppe('Kommt zu', null, aufteilung),
    neu('details', { class: 'aufklappen', open: q.rest !== 0 }, neu('summary', {}, q.artikel.length ? `${q.artikel.length} Artikel gelesen` : 'Posten wählen'), q.rest !== 0 && q.artikel.length > 0 && neu('p', { class: 'hinweis' }, `Die Artikel ergeben nicht genau das Total. Der Unterschied steht als «Nicht gelesen».`), artikel),
    neu('div', { class: 'zwei' }, eingabe('Datum', datum), eingabe('Laden', laden)),
    !q.datum && neu('p', { class: 'hinweis' }, 'Das Datum war nicht lesbar, darum steht heute da.'), fehler,
    neu('button', { class: 'knopf voll unten', onclick: trageEin }, 'Eintragen'));
  verteile();
  if (!zeilen.length) melde('Keine Artikel gelesen');
}
