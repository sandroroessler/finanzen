// Kasse: Betrag tippen, Posten wählen, eintragen. Der Rest sinkt schon beim Tippen.
import { $, neu, zeichen, zustand, aendere, heute, jetztNr } from './basis.js';
import { franken, leseBetrag, rund, tagKurz } from './format.js';
import { periodeVon, tageBis, endeVon } from './rechnen.js';
import { allePosten, finde, neueBuchung, obsidianStreifen, buchungsZeile, gruppe, buch } from './buch.js';

const LOESCHEN = 'M9 6h10.500v12H9l-5.500-6zM12 9.500l5 5M17 9.500l-5 5';
const eingabe = { text: '', zurueck: false, posten: null, datum: null, notiz: '' };
let male = () => {};

function tippe(z) {
  const t = eingabe.text;
  if (z === 'weg') eingabe.text = t.slice(0, -1);
  else if (z === '.') { if (!t.includes('.')) eingabe.text = `${t || '0'}.`; }
  else if (/^\d{0,5}$/.test(t) || /\.\d?$/.test(t)) eingabe.text = t === '0' ? z : t + z;
  male();
}
addEventListener('keydown', (e) => {
  if (document.body.dataset.seite !== 'kasse' || !zustand.daten || $('blatt').open || e.metaKey || e.ctrlKey || e.target.closest('input, select')) return;
  if (/^\d$/.test(e.key)) tippe(e.key);
  else if (e.key === '.' || e.key === ',') tippe('.');
  else if (e.key === 'Backspace') tippe('weg');
  else if (e.key === 'Enter' && !e.target.closest('button, a')) $('feld').querySelector('.buchen').click();
});

const schnelle = (nr) => (nr === 0 ? allePosten(0)[0].liste : allePosten(nr).flatMap((g) => g.liste.filter((p) => p.frei || p.id === 'unerwartet')));

export function zeigeKasse() {
  const { plan, buchungen } = zustand.daten;
  const datum = eingabe.datum ?? heute();
  const nr = periodeVon(datum, plan);
  if (!finde(nr, eingabe.posten)) eingabe.posten = schnelle(nr)[0]?.id ?? allePosten(nr)[0].liste[0].id;

  const titel = neu('h1');
  const zahl = neu('strong', { class: 'zahl' });
  const unter = neu('p');
  const ausgabe = neu('output', { 'aria-live': 'polite' });
  const zurueck = neu('button', { onclick: () => { eingabe.zurueck = !eingabe.zurueck; male(); } });
  const buche = neu('button', { class: 'buchen', onclick: () => {
    const betrag = leseBetrag(eingabe.text);
    if (!betrag) return;
    const wert = eingabe.zurueck ? -betrag : betrag;
    const b = neueBuchung(nr, eingabe.posten, wert, datum, eingabe.notiz.trim());
    const alt = { ...eingabe };
    Object.assign(eingabe, { text: '', zurueck: false, datum: null, notiz: '' });
    if (!aendere((d) => { d.buchungen.push(b); }, `${franken(wert)} eingetragen`)) { Object.assign(eingabe, alt); male(); }
  } }, 'Eintragen');

  const kurz = schnelle(nr);
  const knoepfe = kurz.map((p) => neu('button', { onclick: () => { eingabe.posten = p.id; male(); } }, p.name));
  const andere = nr > 0 && neu('select', { 'aria-label': 'Anderer Posten', onchange: (e) => { if (e.target.value) { eingabe.posten = e.target.value; male(); } } },
    neu('option', { value: '' }, 'Anderes'), allePosten(nr).map((g) => neu('optgroup', { label: g.name }, g.liste.filter((p) => !kurz.some((k) => k.id === p.id)).map((p) => neu('option', { value: p.id }, p.name)))));

  male = () => {
    const p = finde(nr, eingabe.posten);
    const getippt = (leseBetrag(eingabe.text) ?? 0) * (eingabe.zurueck ? -1 : 1);
    const ende = endeVon(nr, plan).toISOString().slice(0, 10);
    const tage = tageBis(heute(), nr, plan);
    // Ohne Plan zählt, was im ganzen Monat noch übrig ist
    const gesamt = p.plan === 0 && nr > 0;
    const rest = gesamt ? rund(zustand.sicht.monate[nr - 1].rest.voraus + (p.ein ? getippt : -getippt)) : rund(p.plan - (p.ist ?? 0) - getippt);
    titel.textContent = gesamt ? `Im ganzen Monat übrig, bis ${tagKurz(ende)}` : `${p.name}, bis ${tagKurz(ende)}`;
    zahl.textContent = franken(rest < 0 ? -rest : rest);
    zahl.classList.toggle('lang', zahl.textContent.length > 8);
    unter.textContent = rest < 0 ? (p.ein ? 'mehr als geplant' : 'zu viel ausgegeben')
      : p.ein && !gesamt ? 'noch erwartet'
        : p.frei && tage > 0 && nr === jetztNr() ? `übrig, das sind ${franken(rest / tage)} pro Tag` : `übrig${gesamt ? '' : ` von ${franken(p.plan)}`}`;
    ausgabe.textContent = `${eingabe.zurueck ? '+ ' : ''}${eingabe.text || '0.00'}`;
    ausgabe.classList.toggle('leer', !eingabe.text);
    zurueck.textContent = eingabe.zurueck ? 'Geld zurück' : p.ein ? 'Einnahme' : 'Ausgabe';
    zurueck.setAttribute('aria-label', `${zurueck.textContent}, wechseln`);
    buche.disabled = !leseBetrag(eingabe.text);
    kurz.forEach((k, i) => knoepfe[i].setAttribute('aria-pressed', String(k.id === eingabe.posten)));
    if (andere) { const an = !kurz.some((k) => k.id === eingabe.posten); andere.classList.toggle('an', an); andere.value = an ? eingabe.posten : ''; }
  };

  const tag = neu('input', { type: 'date', 'aria-label': 'Datum', value: datum, onchange: (e) => { eingabe.datum = e.target.value && e.target.value !== heute() ? e.target.value : null; zeigeKasse(); } });
  const notiz = neu('input', { 'aria-label': 'Notiz', placeholder: 'Notiz', maxlength: 120, autocomplete: 'off', value: eingabe.notiz, oninput: (e) => { eingabe.notiz = e.target.value; } });
  $('feld').replaceChildren(titel, zahl, unter,
    neu('div', { class: 'tippen' }, zurueck, ausgabe),
    neu('div', { class: 'wofuer', role: 'group', 'aria-label': 'Wofür' }, knoepfe, andere),
    neu('div', { class: 'tasten' }, [...'123456789.0'].map((z) => neu('button', { onclick: () => tippe(z), 'aria-label': z === '.' && 'Punkt' }, z)), neu('button', { 'aria-label': 'Letzte Ziffer löschen', onclick: () => tippe('weg') }, zeichen(LOESCHEN))),
    neu('div', { class: 'naeher' }, tag, notiz), buche);
  male();

  const letzte = buchungen.map((b, i) => [b, i]).sort(([a, i], [b, j]) => b.datum.localeCompare(a.datum) || j - i).slice(0, 8).map(([b]) => b);
  $('inhalt').replaceChildren(...[obsidianStreifen(), gruppe('Zuletzt eingetragen', null, letzte.length ? buch(...letzte.map((b) => buchungsZeile(b))) : neu('p', { class: 'hinweis' }, 'Noch nichts. Tippe oben einen Betrag.'))].filter(Boolean));
}
