// Monat, Schulden, Sparen und Jahr
import { $, neu, zustand, jetztNr, frage } from './basis.js';
import { franken, tagKurz, rund, MONATE } from './format.js';
import { endeVon } from './rechnen.js';
import { balken, buch, gruppe, kopf, monatName, obsidianStreifen, postenSymbol, postenZeile, wieGeplant, zeile } from './buch.js';
import { symbol } from './symbole.js';
import { verlauf } from './kredit.js';
import { wannFertig, zeigeBaustein } from './baukasten.js';
import { zeigeSchaetzer } from './schaetzer.js';
import { hatSchulden, zeigeSchuldenrechner } from './schuldenrechner.js';

const fuelle = (...inhalt) => $('inhalt').replaceChildren(...inhalt.flat().filter(Boolean));
const ende = (nr) => tagKurz(endeVon(nr, zustand.daten.plan).toISOString().slice(0, 10));
const held = (text, wert, unten, art = '') => neu('section', { class: `kachel held ${art}` }, neu('p', {}, text), neu('strong', { class: 'zahl' }, franken(wert)), unten && neu('p', {}, unten));
const feld = (name, wert, klein) => neu('div', { class: 'kachel' }, neu('small', {}, name), neu('strong', {}, franken(wert)), klein && neu('small', {}, klein));

export function zeigeMonat(id) {
  const nr = /^\d+$/.test(id ?? '') && Number(id) <= 12 ? Number(id) : jetztNr();
  const pfeil = (ziel, name, wort) => neu('button', { class: 'rund', 'aria-label': wort, disabled: ziel < 0 || ziel > 12, onclick: () => location.replace(`#/monat/${ziel}`) }, symbol(name));
  const { uebergang: u, monate } = zustand.sicht;
  const m = monate[nr - 1];
  const wahl = neu('div', { class: 'reihe' }, pfeil(nr - 1, 'links', 'Voriger Monat'), pfeil(nr + 1, 'rechts', 'Nächster Monat'));
  kopf(monatName(nr), nr === 0 ? u.hinweis : `Vom Lohn am ${zustand.daten.plan.lohntag}. bis ${ende(nr)}`, null, null, wahl);
  if (nr === 0) {
    fuelle(held('Noch übrig', rund(u.plan - u.ist), `von ${franken(u.plan)}`), obsidianStreifen(), gruppe('Posten', franken(u.plan), buch(...u.liste.map((p) => postenZeile(0, p, false)))));
    return;
  }
  const offen = m.gruppen.flatMap((g) => g.liste).filter((p) => !p.frei && p.plan > 0 && p.ist === null);
  const begonnen = nr <= jetztNr();
  fuelle(held(`Voraussichtlich übrig am ${ende(nr)}`, m.rest.voraus, m.rest.notiz),
    neu('div', { class: 'paar' }, feld('Einnahmen', m.einnahmen.plan, m.einnahmen.ist !== null && `bisher ${franken(m.einnahmen.ist)}`), feld('Ausgaben', m.ausgaben.plan, m.ausgaben.ist !== null && `bisher ${franken(m.ausgaben.ist)}`)),
    obsidianStreifen(),
    begonnen && offen.length > 1 && neu('button', { class: 'knopf', onclick: async () => { if (await frage(`${offen.length} offene Posten mit dem geplanten Betrag eintragen? Essen und Freizeit bleiben frei.`, 'Eintragen')) wieGeplant(nr, offen); } }, `Alle ${offen.length} offenen wie geplant eintragen`),
    m.gruppen.map((g) => gruppe(g.name, franken(g.plan), buch(...g.liste.map((p) => postenZeile(nr, p, g.ein))))));
}

// Säulen für zwölf Monate. Antippen zeigt den Monat darunter.
const saeulen = (wert, gewaehlt, waehle, name, art = '') => {
  const { monate } = zustand.sicht;
  const max = Math.max(1, ...monate.map(wert));
  return neu('div', { class: `saeulen ${art}`, role: 'group', 'aria-label': name }, monate.map((m, i) => {
    const b = neu('i');
    b.style.height = `${Math.max(2, (Math.max(0, wert(m)) / max) * 106)}px`;
    return neu('button', { 'aria-pressed': String(i + 1 === gewaehlt), 'aria-label': `${m.name}: ${franken(wert(m))}`, onclick: () => waehle(i + 1) }, b, neu('span', {}, MONATE[i].slice(0, innerWidth < 360 ? 1 : 3)));
  }));
};
const wahlNr = (id) => (/^\d+$/.test(id ?? '') && Number(id) >= 1 && Number(id) <= 12 ? Number(id) : Math.max(1, jetztNr()));

function ring(anteil) {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 210 210');
  s.setAttribute('aria-hidden', 'true');
  for (const laenge of anteil > 0 ? [553, Math.max(1, anteil * 553 - 20)] : [553]) {
    const c = document.createElementNS(NS, 'circle');
    for (const [k, w] of Object.entries({ cx: 105, cy: 105, r: 88, transform: laenge < 553 ? 'rotate(6.5 105 105)' : '', 'stroke-dasharray': `${laenge} 553` })) c.setAttribute(k, w);
    s.append(c);
  }
  return s;
}

// Schulden und Sparen sind eine Seite mit Umschalter
function kontenKopf(welche) {
  kopf('Konten');
  return neu('div', { class: 'umschalter gross', role: 'group', 'aria-label': 'Ansicht' }, [['schulden', 'Schulden'], ['sparen', 'Sparen']].map(([ziel, name]) => neu('button', { 'aria-pressed': String(ziel === welche), onclick: () => location.replace(`#/${ziel}`) }, name)));
}
const leer = (text) => neu('section', { class: 'kachel' }, neu('p', {}, text), neu('a', { class: 'knopf', href: '#/bausteine' }, 'Zu den Bausteinen'));

export function zeigeSchulden(id) {
  const nr = wahlNr(id);
  const { monate } = zustand.sicht;
  const j = monate[Math.max(1, jetztNr()) - 1];
  const m = monate[nr - 1];
  const start = zustand.sicht.schuldStart;
  const { plan } = zustand.daten;
  const wert = (x) => plan.annahmen.find((a) => a.id === x)?.wert ?? 0;
  const weg = Math.max(0, 1 - j.schuld.jetzt / (start || 1));
  const wann = (i) => {
    const s = plan.schulden[i];
    const k = monate.findIndex((x) => x.nr >= (s.ab ?? 1) && x.schulden[i].ende === 0);
    if (k >= 0) return j.schulden[i].jetzt === 0 && k < j.nr ? 'Bezahlt' : `Im ${MONATE[k]} bezahlt`;
    // Läuft über das Jahr hinaus: mit der heutigen Rate weiterrechnen
    const p = plan.gruppen.flatMap((g) => g.posten).find((x) => x.id === s.posten);
    const v = verlauf(monate[11].schulden[i].ende, wert(s.zins), wert(p.regel.annahme));
    return v ? `Fertig im ${wannFertig(v.monate, 13)}` : `Ende Jahr noch ${franken(monate[11].schulden[i].ende)}`;
  };
  const schalter = kontenKopf('schulden');
  if (!plan.schulden.length && !plan.steuern.length) { fuelle(schalter, leer('Keine Schulden erfasst. Kredite, Karten und Raten fügst du als Baustein hinzu.'), schaetzen()); return; }
  fuelle(schalter, neu('section', { class: 'kachel ring' }, neu('div', {}, ring(weg), neu('p', {}, neu('strong', {}, franken(j.schuld.jetzt, 0)), neu('small', {}, 'noch offen'))), neu('span', {}, `${Math.round(weg * 100)} % geschafft. Ende Jahr noch `, neu('b', {}, franken(monate[11].schuld.ende)))),
    hatSchulden() && neu('button', { class: 'knopf', onclick: zeigeSchuldenrechner }, 'Schneller schuldenfrei?'),
    obsidianStreifen(),
    j.schulden.map((s, i) => { const a = s.start; const post = plan.schulden[i].posten; return neu('button', { class: 'kachel schuldkarte', onclick: () => zeigeBaustein(post) }, neu('span', { class: 'zeile' }, postenSymbol(post), neu('span', { class: 'text' }, s.name, neu('small', {}, wann(i))), neu('strong', { class: 'wert' }, franken(s.jetzt))), balken(a ? 1 - s.jetzt / a : 1, 'schuldfarbe')); }),
    neu('section', { class: 'gruppe' }, neu('div', { class: 'titel' }, neu('h2', {}, `Ende ${m.name}`), neu('span', {}, franken(m.schuld.ende))), saeulen((x) => x.schuld.ende, nr, (n) => location.replace(`#/schulden/${n}`), 'Schulden am Monatsende', 'schuldfarbe'),
      buch(...m.schulden.map((s) => zeile(s.name, s.anfang === 0 ? 'bezahlt' : `Zins ${franken(s.zins)}, bezahlt ${franken(s.bezahlt)}`, franken(s.ende))), zeile('Karten zusammen', null, franken(m.kartenEnde)), zeile('Zins in diesem Monat', null, franken(m.schuld.zins)))),
    m.steuern.length > 0 && gruppe('Steuern', null, buch(...m.steuern.map((s, i) => zeile(s.name, `Ende ${m.name}${s.bezahlt ? `, im Monat ${franken(s.bezahlt)}` : ''}`, franken(s.ende), null, null, postenSymbol(zustand.daten.plan.steuern[i].posten))))),
    schaetzen(),
    neu('p', { class: 'hinweis' }, 'Tippe auf eine Schuld, um Rate, Zins oder Betrag zu ändern. Was du bei einer Rate einträgst, ersetzt den Plan. Die Monate danach rechnen sich neu.'));
}

const schaetzen = () => neu('button', { class: 'knopf', onclick: zeigeSchaetzer }, 'Steuern schätzen');

export function zeigeSparen(id) {
  const nr = wahlNr(id);
  const { monate } = zustand.sicht;
  const { plan } = zustand.daten;
  const summe = (m, f) => rund(m.konten.reduce((a, k) => a + k[f], 0));
  const j = monate[Math.max(1, jetztNr()) - 1];
  const m = monate[nr - 1];
  const schalter = kontenKopf('sparen');
  if (!plan.konten.length) { fuelle(schalter, leer('Noch keine Sparkonten. Sparziele fügst du als Baustein hinzu.')); return; }
  fuelle(schalter, held('Heute auf den Sparkonten', summe(j, 'jetzt'), `Ende Jahr laut Plan ${franken(summe(monate[11], 'ende'))}`, 'gespart'), obsidianStreifen(),
    gruppe('Konten heute', null, buch(...j.konten.map((k, i) => { const { start, ziel, ein } = plan.konten[i]; const z = zeile(k.name, ziel ? `Ziel ${franken(ziel)}` : start && plan.annahmen.find((a) => a.id === start)?.hinweis, franken(k.jetzt), ziel && `${Math.min(100, Math.round((k.jetzt / ziel) * 100))} %`, () => zeigeBaustein(ein.posten), postenSymbol(ein.posten)); return z; }))),
    neu('section', { class: 'gruppe' }, neu('div', { class: 'titel' }, neu('h2', {}, `Ende ${m.name}`), neu('span', {}, franken(summe(m, 'ende')))), saeulen((x) => summe(x, 'ende'), nr, (n) => location.replace(`#/sparen/${n}`), 'Sparkonten am Monatsende', 'sparfarbe'),
      buch(...m.konten.map((k) => zeile(k.name, [k.ein && `${franken(k.ein)} eingezahlt`, k.aus && `${franken(k.aus)} für Rechnungen`].filter(Boolean).join(', ') || 'keine Bewegung', franken(k.ende))))),
    neu('p', { class: 'hinweis' }, `Dazu kommt, was Ende Monat übrig bleibt. ${m.rest.notiz ? `Für den ${m.name} gilt: ${m.rest.notiz}.` : ''}`));
}

export function zeigeJahr() {
  const { monate, jahr } = zustand.sicht;
  const { plan } = zustand.daten;
  const gehe = (nr) => { location.hash = `#/monat/${nr}`; };
  kopf(`Das Jahr ${plan.jahr}`, '', '#/start', 'Übersicht');
  fuelle(held('Bleibt im Jahr übrig', jahr.rest.plan, jahr.rest.ist !== null && `bisher tatsächlich ${franken(jahr.rest.ist)}`),
    neu('div', { class: 'paar' }, feld('Einnahmen', jahr.einnahmen.plan), feld('Ausgaben', jahr.ausgaben.plan)),
    neu('section', { class: 'gruppe' }, neu('div', { class: 'titel' }, neu('h2', {}, 'Übrig pro Monat')), saeulen((m) => m.rest.voraus, jetztNr(), gehe, 'Übrig pro Monat'),
      buch(...monate.map((m) => zeile(m.name, `${franken(m.einnahmen.plan)} ein, ${franken(m.ausgaben.plan)} aus`, franken(m.rest.plan), m.rest.ist !== null && `bisher ${franken(m.rest.ist)}`, () => gehe(m.nr))))),
    gruppe('Ende Jahr', null, buch(...[['Schulden', monate[11].schuld.ende], ['Steuern offen', monate[11].steuerOffen.ende], ...monate[11].konten.map((k) => [k.name, k.ende])].map(([n, w]) => zeile(n, null, franken(w))))),
    jahr.gruppen.map((g) => gruppe(g.name, franken(g.plan), buch(...g.liste.map((p) => zeile(p.name, `${franken(p.plan / 12)} pro Monat im Schnitt`, franken(p.plan), p.ist !== null && `bisher ${franken(p.ist)}`))))),
    plan.unsicher?.length > 0 && gruppe('Noch unsicher', null, neu('ul', { class: 'punkte' }, plan.unsicher.map((t) => neu('li', {}, t)))),
    neu('a', { class: 'knopf', href: '#/annahmen' }, 'Annahmen ansehen und ändern'));
}
