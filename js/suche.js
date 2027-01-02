// Alle Einträge durchsuchen, mit Summe
import { $, neu, zustand } from './basis.js';
import { franken, rund, tagKurz } from './format.js';
import { allePosten, buch, buchungsZeile, gruppe, kopf, monatName } from './buch.js';

const HOECHSTENS = 200;
const glatt = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '');
let wort = '';

export function zeigeSuche() {
  kopf('Suche', 'Nach Laden, Notiz, Posten oder Betrag', '#/start', 'Übersicht');
  const info = new Map();
  for (let nr = 0; nr <= 12; nr++) for (const g of allePosten(nr)) for (const p of g.liste) info.set(`${nr}/${p.id}`, { ein: Boolean(g.ein), text: `${p.name} ${g.name}` });
  const alle = zustand.daten.buchungen.map((b) => ({ b, ...info.get(`${b.monat}/${b.posten}`) })).filter((x) => x.text)
    .map((x) => ({ ...x, text: glatt(`${x.text} ${x.b.notiz ?? ''} ${franken(x.b.betrag)} ${tagKurz(x.b.datum)} ${monatName(x.b.monat)}`) })).sort((a, b) => b.b.datum.localeCompare(a.b.datum));
  const liste = neu('div', { class: 'treffer' });
  const feld = neu('input', { id: 'suche', type: 'search', value: wort, placeholder: 'Zum Beispiel Coop', 'aria-label': 'Einträge suchen', autocomplete: 'off', oninput: () => { wort = feld.value; male(); } });
  function male() {
    const worte = glatt(wort).split(/\s+/).filter(Boolean);
    const treffer = alle.filter((x) => worte.every((w) => x.text.includes(w)));
    const summe = (ein) => rund(treffer.filter((x) => x.ein === ein).reduce((a, x) => a + x.b.betrag, 0));
    const [aus, rein] = [summe(false), summe(true)];
    liste.replaceChildren(...(treffer.length ? [
      neu('section', { class: 'kachel held' }, neu('p', {}, worte.length ? `${treffer.length} ${treffer.length === 1 ? 'Eintrag' : 'Einträge'} gefunden` : `Alle ${treffer.length} Einträge`), neu('strong', { class: 'zahl' }, franken(treffer.some((x) => !x.ein) ? aus : rein)), neu('p', {}, treffer.some((x) => !x.ein) ? `ausgegeben${rein ? `, dazu ${franken(rein)} eingenommen` : ''}` : 'eingenommen')),
      gruppe('Einträge', null, buch(...treffer.slice(0, HOECHSTENS).map((x) => buchungsZeile(x.b)))),
      treffer.length > HOECHSTENS && neu('p', { class: 'hinweis' }, `Hier stehen die neusten ${HOECHSTENS}. Such genauer, um ältere zu sehen. Die Summe zählt alle.`)].filter(Boolean)
      : [neu('p', { class: 'hinweis' }, worte.length ? 'Dazu gibt es keinen Eintrag.' : 'Noch nichts eingetragen.')]));
  }
  male();
  $('inhalt').replaceChildren(neu('div', { class: 'suchfeld' }, feld), liste);
}
