// Das Blatt «Steuern schätzen»
import { $, neu, zustand, aendere, jetztNr } from './basis.js';
import { franken, rund } from './format.js';
import { eingabe, zeigeBlatt } from './buch.js';
import { fehlerfeld, lies, zahlfeld } from './baukasten.js';
import { planeSteuern, schaetze } from './steuern.js';

const ca = (x) => franken(Math.round(x / 10) * 10, 0);

export function zeigeSchaetzer() {
  const { plan } = zustand.daten;
  const alt = plan.schaetzung ?? {};
  const kanton = zahlfeld('s-kanton', alt.kanton, { placeholder: 'z. B. 6200' });
  const einkommen = zahlfeld('s-einkommen', alt.einkommen, { placeholder: 'z. B. 52000' });
  const damals = zahlfeld('s-damals', alt.damals, { placeholder: 'z. B. 61000' });
  const heute = zahlfeld('s-heute', alt.heute ?? (zustand.sicht.jahr.einnahmen.plan || null));
  const tarif = neu('select', { id: 's-tarif' }, [['allein', 'Alleinstehend, ohne Kinder'], ['familie', 'Verheiratet oder mit Kindern']].map(([w, t]) => neu('option', { value: w, selected: w === alt.tarif }, t)));
  const kinder = neu('input', { id: 's-kinder', inputmode: 'numeric', autocomplete: 'off', value: alt.kinder ?? 0 });
  const kinderfeld = eingabe('Wie viele Kinder?', kinder);
  const [fehler, sage] = fehlerfeld();
  const ergebnis = neu('div', { 'aria-live': 'polite' });
  const knopf = neu('button', { type: 'submit', class: 'knopf voll' }, 'Schätzen');

  const werte = () => ({ kanton: lies(kanton), einkommen: lies(einkommen), damals: lies(damals), heute: lies(heute), tarif: tarif.value, kinder: tarif.value === 'familie' && /^\d{1,2}$/.test(kinder.value.trim()) ? Number(kinder.value) : 0 });
  const rechneAus = () => {
    const w = werte();
    if (w.kanton === null || !w.einkommen || !w.damals || !w.heute) return null;
    const s = schaetze(w);
    return { w, s, p: planeSteuern(zustand.daten, s.total, Math.max(1, jetztNr())) };
  };
  const tafel = (...teile) => neu('div', { class: 'ergebnis' }, neu('dl', {}, teile.filter(Boolean).map(([a, b]) => neu('div', {}, neu('dt', {}, a), neu('dd', {}, b)))));
  function male() {
    kinderfeld.hidden = tarif.value !== 'familie';
    const r = rechneAus();
    knopf.textContent = r?.p && r.s.total ? `${franken(r.p.proMonat, 0)} pro Monat einplanen` : 'Schätzen';
    if (!r) { ergebnis.replaceChildren(); return; }
    const { s, p } = r;
    ergebnis.replaceChildren(
      tafel(['Kanton und Gemeinde', `ca. ${ca(s.kanton)}`], ['Bundessteuer', `ca. ${ca(s.bund)}`], [`Steuern ${plan.jahr}`, `ca. ${ca(s.total)}`], ['Das sind pro Monat', `ca. ${ca(s.total / 12)}`]),
      ...(p ? [
        p.offen > 0 && tafel(['Noch offen aus früheren Jahren', franken(p.offen)], [`Dazu Steuern ${plan.jahr}`, `ca. ${ca(s.total)}`], ['Zusammen pro Monat', franken(p.proMonat, 0)]),
        neu('p', { class: p.knapp.rest < 0 ? 'zuviel hinweis' : 'hinweis' }, p.knapp.rest < 0
          ? `Achtung: Mit ${franken(p.proMonat, 0)} pro Monat fehlen dir im ${p.knapp.name} ${franken(-p.knapp.rest)}.`
          : `Mit ${franken(p.proMonat, 0)} pro Monat bleiben dir im knappsten Monat (${p.knapp.name}) noch ${franken(p.knapp.rest)}.`)].filter(Boolean)
        : [neu('p', { class: 'hinweis' }, 'In diesem Jahr sind schon alle Monate eingetragen. Der Plan lässt sich nicht mehr anpassen.')]));
  }
  zeigeBlatt('Steuern schätzen', neu('p', { class: 'hinweis' }, 'Nimm deine letzte definitive Steuerrechnung und den Lohnausweis vom gleichen Jahr.'),
    neu('form', { novalidate: true, oninput: () => { sage(''); male(); }, onsubmit: (e) => {
      e.preventDefault();
      const w = werte();
      if (w.kanton === null) return sage('Gib ein, was Kanton und Gemeinde verlangt haben.', kanton);
      if (!w.einkommen) return sage('Gib das steuerbare Einkommen ein. Es steht auf der Steuerrechnung.', einkommen);
      if (!w.damals) return sage('Gib den Nettolohn aus dem Lohnausweis ein.', damals);
      if (!w.heute) return sage('Gib ein, was du dieses Jahr netto verdienst.', heute);
      const r = rechneAus();
      if (!r.p) return sage('Der Plan lässt sich für dieses Jahr nicht mehr anpassen.');
      if (!r.s.total) return sage('Nach dieser Schätzung fallen keine Steuern an.');
      if (aendere((d) => { r.p.uebernimm(d.plan); d.plan.schaetzung = { ...w, total: rund(r.s.total) }; }, `${franken(r.p.proMonat, 0)} pro Monat für Steuern eingeplant`)) $('blatt').close();
      return undefined;
    } },
    eingabe('Steuer von Kanton und Gemeinde, ohne Bundessteuer', kanton), eingabe('Steuerbares Einkommen laut Rechnung', einkommen),
    eingabe('Nettolohn im Jahr der Rechnung', damals), eingabe(`Nettolohn ${plan.jahr}, ganzes Jahr`, heute), eingabe('Für die Bundessteuer', tarif), kinderfeld,
    ergebnis, fehler, knopf),
    neu('p', { class: 'hinweis' }, 'Das ist eine grobe Schätzung für die Schweiz. Die Bundessteuer rechnet die App nach dem Tarif 2026, Kanton und Gemeinde nach einer Faustregel. Umzug, Heirat oder neue Abzüge sind nicht dabei. Genauer ist der Steuerrechner deines Kantons.'));
  male();
}
