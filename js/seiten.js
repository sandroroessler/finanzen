// Monat, Schulden, Sparen und Jahr
import { $, neu, zustand, jetztNr, frage } from './basis.js';
import { franken, tagKurz, rund, MONATE } from './format.js';
import { endeVon } from './rechnen.js';
import { gruppe, buch, zeile, postenZeile, wieGeplant, obsidianStreifen, monatName } from './buch.js';

const fuelle = (feld, inhalt) => { $('feld').replaceChildren(...feld.flat().filter(Boolean)); $('inhalt').replaceChildren(...inhalt.flat().filter(Boolean)); };
const gross = (x) => { const t = franken(x); return neu('strong', { class: t.length > 8 ? 'zahl lang' : 'zahl' }, t); };
const kurz = (i) => MONATE[i].slice(0, 3);
const ende = (nr) => tagKurz(endeVon(nr, zustand.daten.plan).toISOString().slice(0, 10));
const paar = (...teile) => neu('div', { class: 'paar' }, teile.map(([name, wert, klein]) => neu('p', {}, neu('span', {}, name), neu('strong', {}, wert), klein && neu('span', {}, klein))));

export function zeigeMonat(id) {
  const nr = /^\d+$/.test(id ?? '') && Number(id) <= 12 ? Number(id) : jetztNr();
  const wahl = neu('div', { class: 'monate', role: 'group', 'aria-label': 'Monat wählen' }, Array.from({ length: 13 }, (_, i) => neu('button', { 'aria-pressed': String(i === nr), onclick: () => location.replace(`#/monat/${i}`) }, neu('span', {}, monatName(i)))));
  const { uebergang: u, monate } = zustand.sicht;
  if (nr === 0) {
    fuelle([wahl, neu('h1', {}, u.hinweis), gross(rund(u.plan - u.ist)), neu('p', {}, `übrig von ${franken(u.plan)}`)],
      [obsidianStreifen(), gruppe('Posten', franken(u.plan), buch(...u.liste.map((p) => postenZeile(0, p, false))))]);
  } else {
    const m = monate[nr - 1];
    const offen = m.gruppen.flatMap((g) => g.liste).filter((p) => !p.frei && p.plan > 0 && p.ist === null);
    const begonnen = nr <= jetztNr();
    fuelle([wahl, neu('h1', {}, `Voraussichtlich übrig am ${ende(nr)}`), gross(m.rest.voraus), m.rest.notiz && neu('p', {}, m.rest.notiz),
      paar(['Einnahmen', franken(m.einnahmen.plan), m.einnahmen.ist !== null && `bisher ${franken(m.einnahmen.ist)}`], ['Ausgaben', franken(m.ausgaben.plan), m.ausgaben.ist !== null && `bisher ${franken(m.ausgaben.ist)}`])],
    [obsidianStreifen(), !begonnen && neu('p', { class: 'hinweis' }, `Der ${m.name} beginnt mit dem Lohn am ${zustand.daten.plan.lohntag}.`),
      m.gruppen.map((g) => gruppe(g.name, franken(g.plan), buch(...g.liste.map((p) => postenZeile(nr, p, g.ein))))),
      begonnen && offen.length > 1 && neu('button', { class: 'knopf', onclick: async () => { if (await frage(`${offen.length} offene Posten mit dem geplanten Betrag eintragen? Essen und Freizeit bleiben frei.`, 'Eintragen')) wieGeplant(nr, offen); } }, `Alle ${offen.length} offenen wie geplant eintragen`)]);
  }
  const an = wahl.querySelector('[aria-pressed="true"]');
  wahl.scrollLeft = an.offsetLeft - wahl.offsetLeft - 12;
}

// Säulen für zwölf Monate. teile(m) ergibt ein oder zwei Werte, die aufeinander stehen.
function saeulen(teile, gewaehlt, waehle, name) {
  const { monate } = zustand.sicht;
  const max = Math.max(1, ...monate.map((m) => teile(m).reduce((a, b) => a + Math.max(0, b), 0)));
  return neu('div', { class: 'saeulen', role: 'group', 'aria-label': name }, monate.map((m, i) => {
    const balken = teile(m).map((w) => { const e = neu('i'); e.style.height = `${(Math.max(0, w) / max) * 104}px`; return e; });
    return neu('button', { 'aria-pressed': String(i + 1 === gewaehlt), 'aria-label': `${m.name}: ${franken(teile(m).reduce((a, b) => a + b, 0))}`, onclick: () => waehle(i + 1) }, balken, neu('span', {}, kurz(i).slice(0, innerWidth < 360 ? 1 : 3)));
  }));
}
const wahlNr = (id) => (/^\d+$/.test(id ?? '') && Number(id) >= 1 && Number(id) <= 12 ? Number(id) : Math.max(1, jetztNr()));

export function zeigeSchulden(id) {
  const nr = wahlNr(id);
  const { monate } = zustand.sicht;
  const jetzt = monate[Math.max(1, jetztNr()) - 1];
  const m = monate[nr - 1];
  const bezahltIm = (i) => { const k = monate.findIndex((x) => x.schulden[i].ende === 0); return k < 0 ? null : `im ${MONATE[k]} bezahlt`; };
  const karten = (x) => x.kartenEnde;
  fuelle([neu('h1', {}, 'Schulden heute, ohne Steuern'), gross(jetzt.schuld.jetzt), neu('p', {}, `Ende Jahr noch ${franken(monate[11].schuld.ende)}, also ${franken(jetzt.schuld.jetzt - monate[11].schuld.ende)} weniger.`),
    saeulen((x) => [karten(x), x.schuld.ende - karten(x)], nr, (n) => location.replace(`#/schulden/${n}`), 'Schulden am Monatsende'),
    neu('p', { class: 'legende' }, neu('span', {}, neu('i'), 'Karten'), neu('span', {}, neu('i'), 'Kredit und Raten'))],
  [gruppe(`Ende ${m.name}`, franken(m.schuld.ende), buch(...m.schulden.map((s, i) => zeile(s.name, s.anfang === 0 ? 'bezahlt' : `Zins ${franken(s.zins)}, bezahlt ${franken(s.bezahlt)}`, franken(s.ende), s.ende > 0 ? bezahltIm(i) : null)),
    zeile('Karten zusammen', null, franken(m.kartenEnde)), zeile('Zins in diesem Monat', null, franken(m.schuld.zins)))),
  gruppe('Steuern offen', franken(m.steuerOffen.ende), buch(...m.steuern.map((s) => zeile(s.name, s.bezahlt ? `bezahlt oder zurückgelegt ${franken(s.bezahlt)}` : null, franken(s.ende))))),
  neu('p', { class: 'hinweis' }, 'Was du bei einer Rate einträgst, ersetzt den Plan. Die Monate danach rechnen sich neu.')]);
}

export function zeigeSparen(id) {
  const nr = wahlNr(id);
  const { monate } = zustand.sicht;
  const summe = (m, f) => rund(m.konten.reduce((a, k) => a + k[f], 0));
  const jetzt = monate[Math.max(1, jetztNr()) - 1];
  const m = monate[nr - 1];
  const hinweis = zustand.daten.plan.annahmen;
  fuelle([neu('h1', {}, 'Auf den Sparkonten heute'), gross(summe(jetzt, 'jetzt')), neu('p', {}, `Ende Jahr laut Plan ${franken(summe(monate[11], 'ende'))}.`),
    saeulen((x) => [summe(x, 'ende')], nr, (n) => location.replace(`#/sparen/${n}`), 'Sparkonten am Monatsende')],
  [gruppe(`Ende ${m.name}`, franken(summe(m, 'ende')), buch(...m.konten.map((k, i) => {
    const start = zustand.daten.plan.konten[i].start;
    const text = [k.ein && `${franken(k.ein)} eingezahlt`, k.aus && `${franken(k.aus)} für Rechnungen`].filter(Boolean).join(', ') || 'keine Bewegung';
    return zeile(k.name, nr === 1 && start ? [text, hinweis.find((a) => a.id === start)?.hinweis].filter(Boolean).join('. ') : text, franken(k.ende));
  }))), neu('p', { class: 'hinweis' }, `Dazu kommt, was Ende Monat übrig bleibt. ${m.rest.notiz ? `Für den ${m.name} gilt: ${m.rest.notiz}.` : ''}`)]);
}

export function zeigeJahr() {
  const { monate, jahr } = zustand.sicht;
  const { plan } = zustand.daten;
  const gehe = (nr) => () => { location.hash = `#/monat/${nr}`; };
  fuelle([neu('h1', {}, `Bleibt ${plan.jahr} übrig`), gross(jahr.rest.plan), jahr.rest.ist !== null && neu('p', {}, `Bisher tatsächlich ${franken(jahr.rest.ist)}.`),
    paar(['Einnahmen', franken(jahr.einnahmen.plan)], ['Ausgaben', franken(jahr.ausgaben.plan)]),
    saeulen((m) => [m.rest.voraus], jetztNr(), (n) => gehe(n)(), 'Übrig pro Monat')],
  [gruppe('Monate', 'Übrig', buch(...monate.map((m) => zeile(m.name, `${franken(m.einnahmen.plan)} ein, ${franken(m.ausgaben.plan)} aus`, franken(m.rest.plan), m.rest.ist !== null && `tatsächlich ${franken(m.rest.ist)}`, gehe(m.nr))))),
    gruppe('Ende Jahr', null, buch(...[['Schulden', monate[11].schuld.ende], ['Steuern offen', monate[11].steuerOffen.ende], ...monate[11].konten.map((k) => [k.name, k.ende])].map(([n, w]) => zeile(n, null, franken(w))))),
    jahr.gruppen.map((g) => gruppe(g.name, franken(g.plan), buch(...g.liste.map((p) => zeile(p.name, `${franken(p.plan / 12)} pro Monat im Schnitt`, franken(p.plan), p.ist !== null && `bisher ${franken(p.ist)}`))))),
    plan.unsicher?.length > 0 && gruppe('Noch unsicher', null, neu('ul', { class: 'punkte' }, plan.unsicher.map((t) => neu('li', {}, t)))),
    neu('a', { class: 'knopf', href: '#/annahmen' }, 'Annahmen ansehen und ändern')]);
}
