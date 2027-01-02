// Übersicht: was bis zum Lohn frei ist, Schulden, Gespartes und die letzten Einträge
import { $, neu, zustand, heute, jetztNr } from './basis.js';
import { franken, rund, tagKurz } from './format.js';
import { tageBis } from './rechnen.js';
import { allePosten, balken, buch, buchungsZeile, gruppe, kopf, obsidianStreifen, zeile, zeichne } from './buch.js';
import { symbol } from './symbole.js';
import { alsNaechstes } from './zahltage.js';

export function zeigeStart() {
  const { plan, buchungen } = zustand.daten;
  const { monate, jahr } = zustand.sicht;
  const nr = jetztNr();
  const m = monate[Math.max(1, nr) - 1];
  const summe = (liste, f) => rund(liste.reduce((a, x) => a + (x[f] ?? 0), 0));
  const frei = allePosten(nr).flatMap((g) => g.liste).filter((p) => p.frei);
  const [geplant, weg] = [summe(frei, 'plan'), summe(frei, 'ist')];
  const rest = rund(geplant - weg);
  const tage = tageBis(heute(), nr, plan);
  const { schuldStart } = zustand.sicht;
  const gespart = summe(m.konten, 'jetzt');
  const ziel = summe(monate[11].konten, 'ende');
  const offen = allePosten(nr).flatMap((g) => g.liste.filter((p) => !g.ein && !p.frei && p.plan > 0 && p.ist === null));

  kopf('Übersicht', tagKurz(heute()), null, null, neu('div', { class: 'reihe' }, neu('a', { class: 'rund', href: '#/suche', 'aria-label': 'Suche' }, symbol('lupe')), neu('a', { class: 'rund', href: '#/einstellungen', 'aria-label': 'Einstellungen' }, symbol('einstellungen'))));
  const letzte = buchungen.map((b, i) => [b, i]).sort(([a, i], [b, j]) => b.datum.localeCompare(a.datum) || j - i).slice(0, 5).map(([b]) => b);
  $('inhalt').replaceChildren(...[
    neu('section', { class: 'kachel held' }, neu('p', {}, rest < 0 ? 'Zu viel ausgegeben' : tage > 0 ? `Frei bis zum Lohn in ${tage === 1 ? '1 Tag' : `${tage} Tagen`}` : 'Frei'), neu('strong', { class: 'zahl' }, franken(Math.abs(rest))), balken(geplant ? weg / geplant : 0),
      neu('div', { class: 'reihe' }, neu('span', {}, `${franken(weg)} ausgegeben`), rest > 0 && tage > 0 && neu('span', {}, `${franken(rest / tage)} pro Tag`))),
    obsidianStreifen(),
    neu('div', { class: 'paar' },
      neu('a', { class: 'kachel', href: '#/schulden' }, neu('small', {}, 'Schulden'), neu('strong', {}, franken(m.schuld.jetzt)), balken(1 - m.schuld.jetzt / (schuldStart || 1), 'schuldfarbe'), neu('small', {}, `${Math.max(0, Math.round((1 - m.schuld.jetzt / (schuldStart || 1)) * 100))} % geschafft`)),
      neu('a', { class: 'kachel', href: '#/sparen' }, neu('small', {}, 'Gespart'), neu('strong', {}, franken(gespart)), balken(ziel > 0 ? gespart / ziel : 0, 'sparfarbe'), neu('small', {}, `Ende Jahr ${franken(ziel, 0)}`))),
    alsNaechstes(),
    gruppe('Zuletzt', neu('a', { href: `#/monat/${nr}` }, 'Alle im Monat'), letzte.length ? buch(...letzte.map((b) => buchungsZeile(b))) : neu('p', { class: 'hinweis' }, 'Noch nichts eingetragen. Tippe unten auf das Plus.')),
    gruppe('Im Blick', null, buch(
      zeile('Noch zu bezahlen', offen.length ? `${offen.length} Posten bis zum Lohn` : 'Alles bezahlt', franken(summe(offen, 'plan')), null, () => { location.hash = `#/monat/${nr}`; }, zeichne('rechnung')),
      zeile(`Das Jahr ${plan.jahr}`, 'Alle Monate und Posten', franken(jahr.rest.plan), 'bleibt übrig', () => { location.hash = '#/jahr'; }, zeichne('jahr')))),
  ].filter(Boolean));
}
