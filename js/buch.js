// Bausteine des Kassenbuchs und das Blatt zum Eintragen und Ändern
import { $, neu, zeichen, zustand, aendere, heute, melde, frage, imBeispiel } from './basis.js';
import { franken, leseBetrag, tagKurz, MONATE } from './format.js';
import { stand, sende } from './obsidian.js';
import { periodeVon } from './rechnen.js';

const HAKEN = 'M5 12.500l4.500 4.500L19 7';

export const gruppe = (titel, rechts, ...inhalt) => neu('section', { class: 'gruppe' }, neu('div', { class: 'titel' }, neu('h2', {}, titel), rechts !== null && neu('span', {}, rechts)), inhalt);
export const zeile = (name, klein, wert, wertKlein, ziel) => neu('li', {}, neu(ziel ? 'button' : 'div', { class: 'zeile', onclick: ziel }, neu('span', {}, name, klein && neu('small', {}, klein)), neu('span', {}, neu('strong', {}, wert), wertKlein && neu('small', {}, wertKlein))));
export const buch = (...zeilen) => neu('ul', { class: 'buch' }, zeilen);

export const allePosten = (nr) => (nr === 0 ? [{ name: zustand.daten.plan.uebergang.titel, liste: zustand.sicht.uebergang.liste }] : zustand.sicht.monate[nr - 1].gruppen);
export const finde = (nr, id) => { for (const g of allePosten(nr)) { const p = g.liste.find((x) => x.id === id); if (p) return { ...p, ein: Boolean(g.ein) }; } return null; };
export const monatName = (nr) => (nr === 0 ? zustand.daten.plan.uebergang.titel : MONATE[nr - 1]);

export const neueBuchung = (monat, posten, betrag, datum = heute(), notiz = '') => ({ id: crypto.randomUUID(), monat, posten, betrag, datum, notiz });

// Sagt, ob der Stand in Obsidian ist, und lässt Offenes nachholen
export function obsidianStreifen() {
  if (imBeispiel) return neu('div', { class: 'streifen' }, neu('p', {}, 'Beispiel mit erfundenen Zahlen'), neu('a', { href: '#/notiz' }, 'Notiz ansehen'));
  const { obsidian } = zustand.daten.einstellungen;
  if (!obsidian?.verbunden) return neu('div', { class: 'streifen' }, neu('p', {}, 'Obsidian ist noch nicht verbunden.'), neu('a', { href: '#/einstellungen' }, 'Verbinden'));
  const { offen } = stand();
  if (!offen) return null;
  return neu('div', { class: 'streifen' }, neu('p', {}, offen === 1 ? '1 Änderung ist noch nicht in Obsidian.' : `${offen} Änderungen sind noch nicht in Obsidian.`), neu('button', { onclick: () => sende(zustand.daten) }, 'Senden'));
}

export function postenZeile(nr, p, ein) {
  const hat = p.ist !== null;
  const ueber = !ein && hat && p.ist > p.plan;
  return neu('li', {},
    neu('button', { class: 'zeile', onclick: () => postenBlatt(nr, p.id) },
      neu('span', {}, p.name, p.notiz && neu('small', {}, p.notiz)),
      neu('span', {}, hat ? neu('strong', { class: ueber && 'zuviel' }, franken(p.ist)) : neu('span', { class: 'offen' }, franken(p.plan)), hat && p.ist !== p.plan && neu('small', {}, `Plan ${franken(p.plan)}`))),
    !p.frei && (hat
      ? neu('span', { class: 'haken ja' }, zeichen(HAKEN))
      : p.plan > 0 ? neu('button', { class: 'haken', 'aria-label': `${p.name} wie geplant eintragen, ${franken(p.plan)}`, onclick: () => wieGeplant(nr, [p]) }, zeichen(HAKEN)) : neu('span', { class: 'haken' })));
}

export function wieGeplant(nr, liste) {
  const text = liste.length === 1 ? `${liste[0].name}: ${franken(liste[0].plan)} eingetragen` : `${liste.length} Posten eingetragen`;
  return aendere((d) => { d.buchungen.push(...liste.map((p) => neueBuchung(nr, p.id, p.plan))); }, text);
}

export const buchungsZeile = (b, mitName = true) => {
  const p = finde(b.monat, b.posten);
  const wann = `${tagKurz(b.datum)}${b.notiz ? `, ${b.notiz}` : ''}`;
  return zeile(mitName ? p.name : wann, mitName ? wann : null, franken(b.betrag), b.betrag < 0 ? 'zurück' : null, () => buchungsBlatt(b));
};

// ---------- Blatt

const schliesse = () => $('blatt').close();
export function zeigeBlatt(titel, ...inhalt) {
  $('blatt-inhalt').replaceChildren(neu('div', { class: 'blatt-kopf' }, neu('h2', { id: 'blatt-titel' }, titel), neu('button', { onclick: schliesse }, 'Schliessen')), ...inhalt.filter(Boolean));
  if (!$('blatt').open) $('blatt').showModal();
}
export const eingabe = (name, feld) => neu('div', { class: 'eingabe' }, neu('label', { for: feld.id }, name), feld);

function formular({ betrag = '', datum = heute(), notiz = '', zurueck = false }, knopf, fertig) {
  const b = neu('input', { id: 'b-betrag', inputmode: 'decimal', autocomplete: 'off', placeholder: '0.00', value: betrag });
  const t = neu('input', { id: 'b-datum', type: 'date', value: datum, required: true });
  const n = neu('input', { id: 'b-notiz', autocomplete: 'off', maxlength: 120, value: notiz });
  const art = neu('select', { id: 'b-art' }, neu('option', { value: '1' }, 'Normal'), neu('option', { value: '-1', selected: zurueck }, 'Geld zurück'));
  const fehler = neu('p', { class: 'fehler', role: 'alert' });
  return neu('form', { novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const wert = leseBetrag(b.value);
    const falsch = !wert ? 'Gib einen Betrag ein, zum Beispiel 12.50.' : !t.value ? 'Wähle ein Datum.' : '';
    fehler.textContent = falsch;
    b.toggleAttribute('aria-invalid', !wert);
    if (!wert) b.setAttribute('aria-invalid', 'true');
    if (falsch) return;
    fertig({ betrag: wert * Number(art.value), datum: t.value, notiz: n.value.trim() });
  } },
  neu('div', { class: 'zwei' }, eingabe('Betrag in CHF', b), eingabe('Datum', t)), neu('div', { class: 'zwei' }, eingabe('Notiz', n), eingabe('Art', art)), fehler,
  neu('button', { type: 'submit', class: 'knopf voll' }, knopf));
}

export function postenBlatt(nr, id) {
  const p = finde(nr, id);
  const eintraege = zustand.daten.buchungen.filter((b) => b.monat === nr && b.posten === id).sort((a, b) => b.datum.localeCompare(a.datum));
  zeigeBlatt(p.name,
    neu('p', {}, `${monatName(nr)}. Plan ${franken(p.plan)}${p.ist === null ? '' : `, eingetragen ${franken(p.ist)}`}.`),
    p.notiz && neu('p', { class: 'hinweis' }, p.notiz),
    eintraege.length > 0 && gruppe('Einträge', null, buch(...eintraege.map((b) => buchungsZeile(b, false)))),
    p.ist === null && p.plan > 0 && !p.frei && neu('button', { class: 'knopf', onclick: () => { if (wieGeplant(nr, [p])) schliesse(); } }, `Wie geplant: ${franken(p.plan)}`),
    formular({}, 'Eintragen', (w) => { if (aendere((d) => { d.buchungen.push(neueBuchung(nr, id, w.betrag, w.datum, w.notiz)); }, `${franken(w.betrag)} eingetragen`)) schliesse(); }));
}

export function buchungsBlatt(b) {
  const p = finde(b.monat, b.posten);
  zeigeBlatt(p.name, neu('p', {}, `${monatName(b.monat)}, Eintrag ändern`),
    formular({ betrag: franken(Math.abs(b.betrag)), datum: b.datum, notiz: b.notiz, zurueck: b.betrag < 0 }, 'Speichern', (w) => {
      // Mit dem Datum wandert der Eintrag in den passenden Monat, ausser der Posten gehört zum Übergang oder umgekehrt
      const nr = w.datum === b.datum ? b.monat : periodeVon(w.datum, zustand.daten.plan);
      if (!finde(nr, b.posten)) { melde(`Diesen Posten gibt es am ${tagKurz(w.datum)} nicht.`); return; }
      if (aendere((d) => { Object.assign(d.buchungen.find((x) => x.id === b.id), w, { monat: nr }); }, 'Eintrag geändert')) schliesse();
    }),
    neu('button', { class: 'knopf rot', onclick: async () => { if (await frage(`${p.name}, ${franken(b.betrag)} löschen?`, 'Löschen') && aendere((d) => { d.buchungen = d.buchungen.filter((x) => x.id !== b.id); }, 'Eintrag gelöscht')) schliesse(); } }, 'Eintrag löschen'));
}
