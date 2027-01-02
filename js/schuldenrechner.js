// Das Blatt «Schneller schuldenfrei»: Was bringt es, mehr zu bezahlen?
import { $, neu, zustand, jetztNr } from './basis.js';
import { franken } from './format.js';
import { eingabe, zeigeBlatt } from './buch.js';
import { dauer, lies, wannFertig, zahlfeld, zeigeBaustein } from './baukasten.js';
import { teuerste, tilge } from './tilgen.js';

const wannIst = (monat) => wannFertig(1, monat);
export const hatSchulden = () => teuerste(zustand.daten, zustand.sicht, jetztNr()) !== null;

export function zeigeSchuldenrechner() {
  const { daten, sicht } = zustand;
  const nr = jetztNr();
  const ohne = tilge(daten, sicht, nr);
  const erste = teuerste(daten, sicht, nr);
  const extra = zahlfeld('r-extra', 100);
  const einmal = zahlfeld('r-einmal', null);
  const ergebnis = neu('div', { 'aria-live': 'polite' });
  const rest = sicht.monate.filter((m) => m.nr > nr);
  const knapp = rest.length ? rest.reduce((a, m) => (m.rest.voraus < a.rest.voraus ? m : a)) : null;
  const tafel = (teile) => neu('div', { class: 'ergebnis' }, neu('dl', {}, teile.filter(Boolean).map(([a, b]) => neu('div', {}, neu('dt', {}, a), neu('dd', {}, b)))));
  const hinweis = (text, art = '') => neu('p', { class: `hinweis ${art}` }, text);
  function male() {
    const [e, x] = [lies(extra) ?? 0, lies(einmal) ?? 0];
    const mit = tilge(daten, sicht, nr, { extra: e, einmal: x });
    const teile = [];
    if (!mit) teile.push(hinweis('So werden nicht alle Schulden kleiner. Bei mindestens einer deckt die Rate den Zins nicht.', 'zuviel'));
    else {
      const frueher = ohne ? ohne.monat - mit.monat : null;
      teile.push(tafel([ohne ? ['Mit dem jetzigen Plan', wannIst(ohne.monat)] : ['Mit dem jetzigen Plan', 'nie'], e + x > 0 && ['Mit dem Extra', wannIst(mit.monat)], e + x > 0 && ohne && ['Früher schuldenfrei', frueher ? dauer(frueher) : 'im gleichen Monat'], e + x > 0 && ohne ? ['Gesparter Zins', franken(ohne.zins - mit.zins)] : ['Zins bis dahin', franken(mit.zins)]]));
      teile.push(neu('h3', { class: 'zwischen' }, 'In dieser Reihenfolge'), tafel(mit.fertig.map((f) => [f.name, wannIst(f.monat)])));
    }
    if (e > 0 && knapp) teile.push(hinweis(knapp.rest.voraus < e ? `Achtung: Im ${knapp.name} bleiben dir laut Plan nur ${franken(knapp.rest.voraus)} übrig. ${franken(e)} extra liegen da nicht drin.` : `Im knappsten Monat (${knapp.name}) bleiben dir laut Plan ${franken(knapp.rest.voraus)} übrig, das Extra hat also Platz.`, knapp.rest.voraus < e ? 'zuviel' : ''));
    ergebnis.replaceChildren(...teile);
  }
  zeigeBlatt('Schneller schuldenfrei', hinweis('Probier aus, was ein Extra bringt. Am Plan ändert sich dabei nichts.'),
    neu('form', { novalidate: true, oninput: male, onsubmit: (e) => e.preventDefault() }, neu('div', { class: 'zwei' }, eingabe('Extra pro Monat', extra), eingabe('Einmalig dazu', einmal)), ergebnis),
    hinweis(`Das Extra geht ab nächstem Monat immer an die Schuld mit dem höchsten Zins, jetzt «${erste.name}». Das spart am meisten.${daten.plan.gruppen.some((g) => g.posten.some((p) => p.katalog === 'Hypothek' && !p.weg)) ? ' Die Hypothek ist nicht dabei.' : ''} Frag vorher nach, ob du bei einem Kredit jederzeit mehr zahlen darfst.`),
    neu('button', { class: 'knopf', onclick: () => { $('blatt').close(); zeigeBaustein(erste.posten); } }, `Rate von «${erste.name}» ändern`));
  male();
}
