// Das Plus: Betrag, wofür, fertig. Der Rest sinkt schon beim Tippen.
import { $, neu, zustand, aendere, heute, melde } from './basis.js';
import { franken, leseBetrag, rund, tagKurz } from './format.js';
import { periodeVon, endeVon } from './rechnen.js';
import { waehlbar, eingabe, finde, neueBuchung, postenSymbol, zeigeBlatt } from './buch.js';
import { scanKnoepfe } from './scanner.js';

const schnelle = (nr) => (nr === 0 ? waehlbar(0)[0].liste : waehlbar(nr).flatMap((g) => g.liste.filter((p) => p.frei || zustand.daten.plan.gruppen.some((x) => x.posten.some((y) => y.id === p.id && y.regel.art === 'offen')))));

export function zeigeEintragen() {
  if (!waehlbar(periodeVon(heute(), zustand.daten.plan)).length) { melde('Füge zuerst Bausteine hinzu.'); location.hash = '#/bausteine'; return; }
  const { plan } = zustand.daten;
  const oft = new Map();
  for (const b of zustand.daten.buchungen) oft.set(b.posten, (oft.get(b.posten) ?? 0) + 1);
  let posten = null;
  let zurueck = false;
  let nr;
  const betrag = neu('input', { class: 'betrag', id: 'e-betrag', inputmode: 'decimal', autocomplete: 'off', placeholder: '0.00', 'aria-label': 'Betrag in CHF', maxlength: 10, oninput: () => male() });
  const rest = neu('p', { class: 'rest', 'aria-live': 'polite' });
  const arten = ['Ausgabe', 'Geld zurück'].map((t, i) => neu('button', { onclick: () => { zurueck = i === 1; male(); } }, t));
  const wofuer = neu('div', { class: 'wofuer', role: 'group', 'aria-label': 'Wofür' });
  const andere = neu('select', { id: 'e-andere', onchange: () => { posten = andere.value || posten; male(); } });
  const datum = neu('input', { id: 'e-datum', type: 'date', value: heute(), onchange: () => { baue(); } });
  const notiz = neu('input', { id: 'e-notiz', maxlength: 120, autocomplete: 'off' });
  const fehler = neu('p', { class: 'fehler', role: 'alert' });
  const fuege = neu('button', { type: 'submit', class: 'knopf voll unten' }, 'Eintragen');

  function baue() {
    nr = periodeVon(datum.value || heute(), plan);
    if (!waehlbar(nr).length) { datum.value = heute(); baue(); return; }
    const kurz = schnelle(nr).sort((a, b) => (oft.get(b.id) ?? 0) - (oft.get(a.id) ?? 0)).slice(0, 6);
    if (!finde(nr, posten)) posten = kurz[0]?.id ?? waehlbar(nr)[0].liste[0].id;
    wofuer.replaceChildren(...kurz.map((p) => neu('button', { 'data-id': p.id, onclick: () => { posten = p.id; male(); } }, postenSymbol(p.id), p.name)));
    andere.replaceChildren(neu('option', { value: '' }, 'Anderen Posten wählen'), ...waehlbar(nr).map((g) => [g, g.liste.filter((p) => !kurz.some((k) => k.id === p.id))]).filter(([, l]) => l.length).map(([g, l]) => neu('optgroup', { label: g.name }, l.map((p) => neu('option', { value: p.id }, p.name)))));
    andere.parentElement.hidden = nr === 0;
    male();
  }
  function male() {
    const p = finde(nr, posten);
    const wert = (leseBetrag(betrag.value) ?? 0) * (zurueck ? -1 : 1);
    // Ohne Plan zählt, was im ganzen Monat noch übrig ist
    const gesamt = p.plan === 0 && nr > 0;
    const uebrig = gesamt ? rund(zustand.sicht.monate[nr - 1].rest.voraus + (p.ein ? wert : -wert)) : rund(p.plan - (p.ist ?? 0) - wert);
    const bis = `bis ${tagKurz(endeVon(nr, plan).toISOString().slice(0, 10))}`;
    rest.textContent = p.ein && !gesamt ? `${p.name}: ${uebrig < 0 ? `${franken(-uebrig)} mehr als geplant` : `noch ${franken(uebrig)} erwartet`}`
      : uebrig < 0 ? `${p.name}: ${franken(-uebrig)} zu viel` : `${gesamt ? 'Im ganzen Monat' : p.name}: noch ${franken(uebrig)} ${bis}`;
    rest.classList.toggle('zuviel', uebrig < 0 && !p.ein);
    arten[0].textContent = p.ein ? 'Einnahme' : 'Ausgabe';
    arten.forEach((a, i) => a.setAttribute('aria-pressed', String((i === 1) === zurueck)));
    let da = false;
    for (const k of wofuer.children) { const an = k.dataset.id === posten; da ||= an; k.setAttribute('aria-pressed', String(an)); }
    andere.value = da ? '' : posten;
    fehler.textContent = '';
  }
  zeigeBlatt('Eintragen', scanKnoepfe(() => zeigeEintragen()), neu('form', { novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const wert = leseBetrag(betrag.value);
    if (!wert) { fehler.textContent = 'Gib einen Betrag ein, zum Beispiel 12.50.'; betrag.focus(); return; }
    const b = neueBuchung(nr, posten, zurueck ? -wert : wert, datum.value || heute(), notiz.value.trim());
    if (aendere((d) => { d.buchungen.push(b); }, `${franken(b.betrag)} eingetragen`)) $('blatt').close();
  } }, betrag, rest, neu('div', { class: 'umschalter', role: 'group', 'aria-label': 'Art' }, arten), wofuer, eingabe('Etwas anderes', andere),
  neu('div', { class: 'zwei nebenbei' }, eingabe('Datum', datum), eingabe('Notiz', notiz)), fehler, fuege));
  baue();
  // Am Handy bleibt die Tastatur zu, bis man den Betrag antippt. So ist beim Öffnen alles zu sehen.
  if (!matchMedia('(pointer: coarse)').matches) betrag.focus();
}
