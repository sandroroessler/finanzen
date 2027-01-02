// Bausteine des Kassenbuchs und das Blatt zum Eintragen und Ändern
import { $, neu, zustand, aendere, heute, melde, frage, imBeispiel } from './basis.js';
import { franken, leseBetrag, tagKurz, MONATE } from './format.js';
import { stand, sende } from './obsidian.js';
import { sicherungsStand } from './sicherung.js';
import { periodeVon } from './rechnen.js';
import { symbol } from './symbole.js';

// Ein Posten kann im Plan ein eigenes Symbol haben. Sonst entscheidet, wie er gerechnet wird.
const TON = { korb: '#e08a00', spass: '#e0457b', karte: '#f0603f', amt: '#5566d8', blitz: '#e0a800', haus: '#2a8fd0', schild: '#12a67c', handy: '#8a5ad6', rechnung: '#6a7394', lohn: '#12a67c', rad: '#12a0b0', schirm: '#2a8fd0', tv: '#8a5ad6', musik: '#c04ac0', wifi: '#2a8fd0', sparen: '#12a67c',
  auto: '#4a7bd8', tanken: '#d9622b', parkplatz: '#4a7bd8', zug: '#c9353f', motorrad: '#6a7394', strom: '#e0a800', sofa: '#a8733a', arzt: '#12a0b0', pille: '#e0457b', waage: '#6a7394', herz: '#e0457b', kind: '#e08a00', tier: '#a8733a', geschenk: '#c04ac0', flug: '#2a8fd0', kleid: '#8a5ad6', schere: '#e0457b', besteck: '#d9622b', hantel: '#12a67c', zeitung: '#6a7394', spiel: '#8a5ad6', fenster: '#4a7bd8', hand: '#e0457b', koffer: '#12a67c', stern: '#e0a800', muenzen: '#12a67c', schluessel: '#6a7394', schule: '#5566d8', kaffee: '#a8733a', werkzeug: '#6a7394', wachstum: '#12a67c', ziel: '#e0457b', gebaeude: '#12a67c', leute: '#12a67c', flamme: '#d9622b', einkauf: '#f0603f', stift: '#5566d8' };
const NACH_ART = { rate: 'karte', stufe: 'karte', steuer: 'amt', ueberschuss: 'sparen', reserve: 'schirm', offen: 'blitz' };
export const postenSymbol = (id) => zeichne(symbolVon(id));
export function symbolVon(id) {
  const { plan } = zustand.daten;
  const g = plan.gruppen.find((x) => x.posten.some((p) => p.id === id));
  const p = g?.posten.find((x) => x.id === id) ?? plan.uebergang.posten.find((x) => x.id === id);
  return p?.symbol ?? (g?.art === 'ein' ? 'lohn' : p?.frei ? 'korb' : NACH_ART[p?.regel?.art] ?? 'rechnung');
}
export function zeichne(name) {
  const e = neu('span', { class: 'symbol', 'aria-hidden': 'true' }, symbol(name));
  e.style.setProperty('--ton', TON[name] ?? TON.rechnung);
  return e;
}

// Seitenkopf. Mit «zurueck» steht darüber der Weg zur vorigen Seite.
export function kopf(titel, text, ziel, zielName, rechts) {
  $('feld').replaceChildren(...[ziel && neu('a', { class: 'zurueck', href: ziel }, symbol('links'), zielName), neu('div', { class: 'kopfzeile' }, neu('h1', {}, titel), rechts), text && neu('p', {}, text)].filter(Boolean));
}
export const balken = (anteil, art = '') => {
  const i = neu('i', { class: anteil <= 0 && 'null' });
  i.style.width = `${Math.min(100, Math.max(0, anteil * 100))}%`;
  return neu('span', { class: `balken ${art}`, 'aria-hidden': 'true' }, i);
};
export const gruppe = (titel, rechts, ...inhalt) => neu('section', { class: 'gruppe' }, neu('div', { class: 'titel' }, neu('h2', {}, titel), rechts && (rechts.nodeType ? rechts : neu('span', {}, rechts))), inhalt);
export const zeile = (name, klein, wert, wertKlein, ziel, bild) => neu('li', {}, neu(ziel ? 'button' : 'div', { class: 'zeile', onclick: ziel }, bild, neu('span', { class: 'text' }, name, klein && neu('small', {}, klein)), neu('span', { class: 'wert' }, neu('strong', {}, wert), wertKlein && neu('small', {}, wertKlein))));
export const buch = (...zeilen) => neu('ul', { class: 'buch' }, zeilen);

export const allePosten = (nr) => (nr === 0 ? [{ name: zustand.daten.plan.uebergang.titel, liste: zustand.sicht.uebergang.liste }] : zustand.sicht.monate[nr - 1].gruppen);
// Zum Eintragen ohne entfernte Bausteine
export const waehlbar = (nr) => allePosten(nr).map((g) => ({ ...g, liste: g.liste.filter((p) => !p.weg) })).filter((g) => g.liste.length);
export const finde = (nr, id) => { for (const g of allePosten(nr)) { const p = g.liste.find((x) => x.id === id); if (p) return { ...p, ein: Boolean(g.ein) }; } return null; };
export const monatName = (nr) => (nr === 0 ? zustand.daten.plan.uebergang.titel : MONATE[nr - 1]);

export const neueBuchung = (monat, posten, betrag, datum = heute(), notiz = '') => ({ id: crypto.randomUUID(), monat, posten, betrag, datum, notiz });

// Sagt, ob der Stand in Obsidian ist, und lässt Offenes nachholen
export function obsidianStreifen() {
  if (document.body.dataset.seite !== 'start') return null;
  if (imBeispiel) return neu('div', { class: 'streifen' }, neu('p', {}, 'Beispiel mit erfundenen Zahlen'), neu('a', { href: '#/notiz' }, 'Notiz ansehen'));
  const sicherung = sicherungsStand();
  if (sicherung) return sicherung.fehler ? neu('div', { class: 'streifen' }, neu('p', {}, 'Die automatische Sicherung klappt nicht.'), neu('a', { href: '#/einstellungen' }, 'Ansehen')) : null;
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
      postenSymbol(p.id), neu('span', { class: 'text' }, p.name, p.notiz && neu('small', {}, p.notiz)),
      neu('span', { class: 'wert' }, hat ? neu('strong', { class: ueber && 'zuviel' }, franken(p.ist)) : neu('span', { class: 'offen' }, franken(p.plan)), hat && p.ist !== p.plan && neu('small', {}, `Plan ${franken(p.plan)}`))),
    !p.frei && (hat
      ? hakenWeg(nr, p)
      : p.plan > 0 ? neu('button', { class: 'haken', 'aria-label': `${p.name} wie geplant eintragen, ${franken(p.plan)}`, onclick: () => wieGeplant(nr, [p]) }, symbol('haken')) : neu('span', { class: 'haken' })));
}

// Der gesetzte Haken. Antippen nimmt den Eintrag zurück. Nachgefragt wird nur, wenn dabei mehr verloren ginge als ein Betrag wie geplant.
export const hakenWeg = (nr, p) => neu('button', { class: 'haken ja', 'aria-label': `${p.name}: Haken entfernen`, onclick: async () => {
  const liste = zustand.daten.buchungen.filter((b) => b.monat === nr && b.posten === p.id);
  const einfach = liste.length === 1 && liste[0].betrag === p.plan && !liste[0].notiz;
  if (!einfach && !await frage(liste.length === 1 ? `Den Eintrag von ${franken(liste[0].betrag)} bei «${p.name}» löschen?` : `Alle ${liste.length} Einträge bei «${p.name}» in diesem Monat löschen, zusammen ${franken(p.ist)}?`, 'Löschen')) return;
  aendere((d) => { d.buchungen = d.buchungen.filter((b) => b.monat !== nr || b.posten !== p.id); }, `${p.name}: Haken entfernt`);
} }, symbol('haken'));

export function wieGeplant(nr, liste) {
  const text = liste.length === 1 ? `${liste[0].name}: ${franken(liste[0].plan)} eingetragen` : `${liste.length} Posten eingetragen`;
  return aendere((d) => { d.buchungen.push(...liste.map((p) => neueBuchung(nr, p.id, p.plan))); }, text);
}

export const buchungsZeile = (b, mitName = true) => {
  const p = finde(b.monat, b.posten);
  const wann = `${tagKurz(b.datum)}${b.notiz ? `, ${b.notiz}` : ''}`;
  return zeile(mitName ? p.name : wann, mitName ? wann : null, franken(b.betrag), b.betrag < 0 ? 'zurück' : null, () => buchungsBlatt(b), mitName && postenSymbol(b.posten));
};

// ---------- Blatt

const schliesse = () => $('blatt').close();
export function zeigeBlatt(titel, ...inhalt) {
  $('blatt-inhalt').replaceChildren(neu('div', { class: 'blatt-kopf' }, neu('h2', { id: 'blatt-titel' }, titel), neu('button', { class: 'rund', 'aria-label': 'Schliessen', onclick: schliesse }, symbol('zu'))), ...inhalt.filter(Boolean));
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
    nr > 0 && !p.weg && neu('a', { class: 'textlink', href: '#/bausteine', onclick: (e) => { e.preventDefault(); document.dispatchEvent(new CustomEvent('baustein', { detail: id })); } }, 'Baustein ändern'),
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
