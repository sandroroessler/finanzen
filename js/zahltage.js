// Zahltage: der Abschnitt «Als Nächstes» und das Blatt, auf dem man die Tage festlegt
import { $, neu, zustand, aendere, heute, melde } from './basis.js';
import { franken, tagKurz } from './format.js';
import { buch, finde, gruppe, hakenWeg, postenBlatt, postenSymbol, wieGeplant, zeigeBlatt } from './buch.js';
import { gibDatei } from './einstellungen.js';
import { gueltigerTag, kalender, offeneTermine } from './termine.js';
import { symbol } from './symbole.js';

const ZEIGE = 4;
const wann = ({ datum, tage }) => (tage < 0 ? `Überfällig seit ${tagKurz(datum)}` : tage === 0 ? 'Heute' : tage === 1 ? 'Morgen' : `Am ${tagKurz(datum)}, in ${tage} Tagen`);
const passende = (plan) => plan.gruppen.filter((g) => g.art !== 'ein').map((g) => [g.name, g.posten.filter((p) => !p.weg && !p.frei && p.regel.art !== 'offen')]).filter(([, l]) => l.length);

export function alsNaechstes() {
  const { plan } = zustand.daten;
  if (!passende(plan).length) return null;
  const knopf = (text) => neu('button', { class: 'textlink', onclick: zeigeZahltage }, text);
  if (!passende(plan).some(([, l]) => l.some((p) => gueltigerTag(p.tag)))) return gruppe('Als Nächstes', null, neu('p', { class: 'hinweis' }, 'Leg fest, wann du was bezahlst. Dann steht hier, was ansteht.'), neu('button', { class: 'knopf', onclick: zeigeZahltage }, 'Zahltage festlegen'));
  const offen = offeneTermine(zustand.daten, zustand.sicht, heute());
  // Was heute abgehakt wurde, bleibt bis morgen stehen. So lässt sich ein falscher Haken gleich wieder entfernen.
  const mitTag = new Set(plan.gruppen.flatMap((g) => g.posten).filter((p) => gueltigerTag(p.tag) && !p.weg).map((p) => p.id));
  const heuteBezahlt = [...new Map(zustand.daten.buchungen.filter((b) => b.datum === heute() && b.monat > 0 && mitTag.has(b.posten)).map((b) => [`${b.monat}/${b.posten}`, b])).values()].reverse().slice(0, ZEIGE)
    .map((b) => { const p = finde(b.monat, b.posten); return neu('li', {}, neu('button', { class: 'zeile', onclick: () => postenBlatt(b.monat, p.id) }, postenSymbol(p.id), neu('span', { class: 'text' }, p.name, neu('small', {}, 'Heute abgehakt')), neu('span', { class: 'wert' }, neu('strong', {}, franken(p.ist)))), hakenWeg(b.monat, p)); });
  return gruppe('Als Nächstes', knopf('Zahltage'), offen.length + heuteBezahlt.length ? buch(...offen.slice(0, ZEIGE).map((t) => neu('li', {},
    neu('button', { class: 'zeile', onclick: () => postenBlatt(t.nr, t.posten.id) }, postenSymbol(t.posten.id), neu('span', { class: 'text' }, t.posten.name, neu('small', { class: t.tage < 0 && 'zuviel' }, wann(t))), neu('span', { class: 'wert' }, neu('strong', {}, franken(t.posten.plan)))),
    neu('button', { class: 'haken', 'aria-label': `${t.posten.name} ist bezahlt, ${franken(t.posten.plan)}`, onclick: () => wieGeplant(t.nr, [t.posten]) }, symbol('haken')))), ...heuteBezahlt)
    : neu('p', { class: 'hinweis' }, 'Bis zum nächsten Lohn ist alles bezahlt, was einen Zahltag hat.'),
  offen.length > ZEIGE && neu('p', { class: 'hinweis' }, `Dazu ${offen.length - ZEIGE === 1 ? 'noch 1 weiterer' : `noch ${offen.length - ZEIGE} weitere`} bis zum nächsten Lohn.`));
}

export function zeigeZahltage() {
  const { plan } = zustand.daten;
  const felder = new Map();
  const fehler = neu('p', { class: 'fehler', role: 'alert' });
  const zeileMit = (p) => {
    const f = neu('input', { id: `t-${p.id}`, class: 'tag', inputmode: 'numeric', maxlength: 2, autocomplete: 'off', placeholder: '–', value: p.tag ?? '' });
    felder.set(p.id, f);
    return neu('li', { class: 'tagzeile' }, neu('label', { for: f.id }, postenSymbol(p.id), p.name), f);
  };
  const lies = () => {
    const tage = new Map();
    for (const [id, f] of felder) {
      const t = f.value.trim().replace(/\.$/, '');
      const ok = t === '' || (/^\d{1,2}$/.test(t) && gueltigerTag(Number(t)));
      f.removeAttribute('aria-invalid');
      if (!ok) { f.setAttribute('aria-invalid', 'true'); f.focus(); fehler.textContent = 'Gib einen Tag von 1 bis 31 ein oder lass das Feld leer.'; return null; }
      tage.set(id, t === '' ? null : Number(t));
    }
    fehler.textContent = '';
    return tage;
  };
  const speichere = () => {
    const tage = lies();
    if (!tage) return false;
    if (plan.gruppen.flatMap((g) => g.posten).every((p) => !tage.has(p.id) || (p.tag ?? null) === tage.get(p.id))) return true;
    return aendere((d) => { for (const p of d.plan.gruppen.flatMap((g) => g.posten)) if (tage.has(p.id)) { if (tage.get(p.id)) p.tag = tage.get(p.id); else delete p.tag; } }, 'Zahltage gespeichert');
  };
  const gespeichert = plan.gruppen.some((g) => g.posten.some((p) => gueltigerTag(p.tag)));
  zeigeBlatt('Zahltage', neu('p', { class: 'hinweis' }, 'An welchem Tag im Monat bezahlst du das? 1 heisst: am Ersten. Ohne festen Tag lass das Feld leer.'),
    neu('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); if (speichere()) $('blatt').close(); } },
      passende(plan).map(([name, liste]) => gruppe(name, null, neu('ul', { class: 'buch' }, liste.map(zeileMit)))), fehler, neu('button', { type: 'submit', class: 'knopf voll unten' }, 'Speichern')),
    gespeichert && gruppe('Kalender', null, neu('p', { class: 'hinweis' }, 'Die Termine bis Ende Jahr für deinen Kalender, mit Erinnerung um 9 Uhr und ohne Beträge. Änderst du später einen Zahltag, ändert sich der Kalender nicht mit.'), neu('button', { class: 'knopf', onclick: () => {
      const k = kalender(zustand.daten, zustand.sicht, heute(), `${new Date().toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`);
      if (!k.anzahl) { melde('Bis Ende Jahr steht kein Termin mehr an.'); return; }
      gibDatei(new File([k.text], 'flinis-zahltage.ics', { type: 'text/calendar' }));
    } }, 'Termine für den Kalender')));
}
