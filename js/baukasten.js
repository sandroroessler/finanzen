// Der Baukasten: eigene Einnahmen, Ausgaben, Schulden und Sparziele zusammenstellen
import { $, neu, zustand, aendere, frage, imBeispiel, jetztNr, melde, setze } from './basis.js';
import { franken, leseBetrag, MONATE, rund } from './format.js';
import { rateAus, verlauf } from './kredit.js';
import { KATALOG, EIGENE, monateFuer } from './katalog.js';
import { ALLE, aenderePosten, aendereSchuld, annahmenVon, einfach, entferne, fuegePosten, fuegeSchuld, fuegeSparen, leererPlan, monateVon, sucheBaustein } from './umbau.js';
import { buch, eingabe, gruppe, kopf, postenSymbol, symbolVon, zeichne, zeigeBlatt, zeile } from './buch.js';
import { SCHLUESSEL, speichern } from './speicher.js';
import { merkeAenderung } from './obsidian.js';
import { merkeZumSichern } from './sicherung.js';
import { symbol } from './symbole.js';
import { annahmeBlatt } from './einstellungen.js';
import { zeigeSchaetzer } from './schaetzer.js';
import { zeigeZahltage } from './zahltage.js';

const ersterMonat = () => Math.max(1, jetztNr());
const zu = () => $('blatt').close();

// Monat und Jahr in n Monaten ab dem Monat nr
export const wannFertig = (n, nr) => { const i = nr - 1 + n - 1; return `${MONATE[((i % 12) + 12) % 12]} ${zustand.daten.plan.jahr + Math.floor(i / 12)}`; };
export const dauer = (n) => { const [j, m] = [Math.floor(n / 12), n % 12]; return [j && `${j} ${j === 1 ? 'Jahr' : 'Jahre'}`, m && `${m} ${m === 1 ? 'Monat' : 'Monate'}`].filter(Boolean).join(' und '); };

// ---------- Übersicht der eigenen Bausteine

function beschreibe(p) {
  const { schuld, konto } = sucheBaustein(zustand.daten.plan, p.id);
  const wert = (id) => zustand.daten.plan.annahmen.find((a) => a.id === id)?.wert ?? 0;
  if (schuld) return { wert: franken(wert(p.regel.annahme)), klein: `${franken(wert(schuld.zins) * 100)} % Zins`, rechts: 'pro Monat' };
  const monate = monateVon(p.regel);
  if (!monate) return { wert: p.regel.art === 'offen' ? '' : 'Automatisch', klein: p.regel.art === 'offen' ? 'Ohne festen Betrag' : 'Rechnet die App aus' };
  const betrag = p.regel.art === 'fix' ? wert(p.regel.annahme) : wert(Object.values(p.regel.monate)[0].annahme);
  const wann = monate.length === 12 ? 'jeden Monat' : monate.length > 4 ? `in ${monate.length} Monaten` : monate.map((m) => MONATE[m - 1].slice(0, 3)).join(', ');
  return { wert: franken(betrag), klein: konto?.ziel ? `Ziel ${franken(konto.ziel)}` : p.frei ? 'Gibst du nach und nach aus' : null, rechts: wann };
}

export function zeigeBausteine() {
  const { plan } = zustand.daten;
  kopf('Bausteine', 'Daraus besteht dein Finanzplan. Tippe auf einen, um ihn zu ändern.');
  const gruppen = plan.gruppen.map((g) => [g, g.posten.filter((p) => !p.weg)]).filter(([, l]) => l.length);
  $('inhalt').replaceChildren(
    neu('button', { class: 'knopf voll', onclick: zeigeKatalog }, symbol('plus'), 'Baustein hinzufügen'),
    ...gruppen.map(([g, liste]) => gruppe(g.name, null, buch(...liste.map((p) => { const t = beschreibe(p); return zeile(p.name, t.klein, t.wert, t.rechts, () => zeigeBaustein(p.id), postenSymbol(p.id)); })))),
    gruppen.length ? neu('div', {}, neu('button', { class: 'knopf', onclick: zeigeZahltage }, 'Zahltage festlegen'), neu('button', { class: 'knopf', onclick: () => { location.hash = '#/annahmen'; } }, 'Alle Werte im Detail')) : neu('div', { class: 'kachel' }, neu('p', {}, 'Noch keine Bausteine. Fang am besten mit deinem Lohn und der Miete an.')),
    neu('button', { class: 'knopf rot', onclick: async () => { if (await frage('Alles leeren und neu zusammenstellen? Auch deine Einträge verschwinden aus der App.', 'Alles leeren')) zeigeNeuerPlan(); } }, 'Alles leeren und neu anfangen'));
}

// ---------- Katalog

export function zeigeKatalog() {
  const liste = neu('div');
  const suche = neu('input', { id: 'k-suche', type: 'search', placeholder: 'Suchen, zum Beispiel Strom', 'aria-label': 'Baustein suchen', autocomplete: 'off', oninput: () => male() });
  const kachel = (x) => neu('button', { onclick: () => zeigeNeu(x) }, zeichne(x.symbol), x.name);
  const male = () => {
    const wort = suche.value.trim().toLowerCase();
    const treffer = KATALOG.map((k) => [k.name, k.bausteine.filter((x) => `${x.name} ${k.name}`.toLowerCase().includes(wort))]).filter(([, l]) => l.length);
    liste.replaceChildren(...treffer.map(([name, l]) => neu('section', { class: 'fach' }, neu('h3', {}, name), neu('div', { class: 'wofuer' }, l.map(kachel)))),
      neu('section', { class: 'fach' }, neu('h3', {}, treffer.length ? 'Nichts Passendes dabei?' : 'Nichts gefunden. Mach einen eigenen Baustein'), neu('div', { class: 'wofuer' }, EIGENE.map((x) => kachel(wort && !treffer.length ? { ...x, vorschlag: suche.value.trim() } : x)))));
  };
  male();
  zeigeBlatt('Was kommt dazu?', neu('div', { class: 'eingabe' }, suche), liste);
}

// ---------- Felder

export const zahlfeld = (id, wert, mehr = {}) => neu('input', { id, inputmode: 'decimal', autocomplete: 'off', placeholder: '0.00', value: wert === null || wert === undefined ? '' : franken(wert), ...mehr });
const namensfeld = (wert) => neu('input', { id: 'n-name', maxlength: 60, autocomplete: 'off', value: wert });
export const lies = (f) => leseBetrag(f.value.replace('%', ''));
const zweier = (...felder) => neu('div', { class: 'zwei' }, felder);
const schalter = (id, text, an, beim) => neu('label', { class: 'schalter' }, neu('input', { id, type: 'checkbox', checked: an, onchange: beim }), neu('span', {}, text));
export function fehlerfeld() {
  const e = neu('p', { class: 'fehler', role: 'alert' });
  return [e, (text, feld) => { e.textContent = text; for (const f of document.querySelectorAll('#blatt [aria-invalid]')) f.removeAttribute('aria-invalid'); if (feld) { feld.setAttribute('aria-invalid', 'true'); feld.focus(); } }];
}

// Monate zum An- und Abwählen, darüber die üblichen Rhythmen
function monatswahl(start) {
  let gewaehlt = new Set(start);
  const ab = ersterMonat();
  const reihe = neu('div', { class: 'monatswahl', role: 'group', 'aria-label': 'In welchen Monaten' });
  const male = () => reihe.replaceChildren(...MONATE.map((m, i) => neu('button', { 'aria-pressed': String(gewaehlt.has(i + 1)), 'aria-label': m, onclick: () => { if (gewaehlt.has(i + 1)) gewaehlt.delete(i + 1); else gewaehlt.add(i + 1); rhythmus.value = ''; male(); } }, m.slice(0, 3))));
  const rhythmus = neu('select', { id: 'n-rhythmus', onchange: () => { if (rhythmus.value !== '') { gewaehlt = new Set(rhythmus.value === 'alle' ? ALLE : monateFuer(Number(rhythmus.value), rhythmus.value === '0' ? Math.min(...gewaehlt, 12) : ab)); male(); } } },
    [['', 'Diese Monate'], ['alle', 'Jeden Monat'], ...(ab > 1 ? [['12', `Jeden Monat ab ${MONATE[ab - 1]}`]] : []), ['3', 'Alle 3 Monate'], ['6', 'Alle 6 Monate'], ['0', 'Einmal im Jahr']].map(([w, t]) => neu('option', { value: w }, t)));
  const gleich = (l) => l.length === gewaehlt.size && l.every((m) => gewaehlt.has(m));
  rhythmus.value = gleich(ALLE) ? 'alle' : ab > 1 && gleich(monateFuer(12, ab)) ? '12' : gleich(monateFuer(3, ab)) ? '3' : gleich(monateFuer(6, ab)) ? '6' : gewaehlt.size === 1 ? '0' : '';
  male();
  return { feld: [eingabe('Wie oft?', rhythmus), reihe], monate: () => [...gewaehlt].sort((a, b) => a - b) };
}

const loeschknopf = (id, name) => neu('button', { class: 'knopf rot', onclick: async () => {
  const mit = zustand.daten.buchungen.some((x) => x.posten === id);
  if (await frage(`«${name}» entfernen?${mit ? ' Deine bisherigen Einträge dazu bleiben.' : ''}`, 'Entfernen') && aendere((d) => entferne(d, id), `${name} entfernt`)) zu();
} }, 'Baustein entfernen');

// ---------- Einnahme, Ausgabe und Sparen

function formularPosten({ titel, art, name, symbolName, betrag = null, monate, frei = false, stand = null, ziel = null, hinweis, id }, fertig) {
  const sparen = art === 'sparen';
  const n = namensfeld(name);
  const b = zahlfeld('n-betrag', betrag);
  const m = monatswahl(monate);
  const s = zahlfeld('n-stand', stand);
  const z = zahlfeld('n-ziel', ziel, { placeholder: 'Kein Ziel' });
  const f = schalter('n-frei', 'Gebe ich nach und nach aus, zum Beispiel Essen', frei);
  const [fehler, sage] = fehlerfeld();
  const ergebnis = neu('p', { class: 'ergebnis', 'aria-live': 'polite' });
  const male = () => {
    const [bw, sw, zw] = [lies(b), lies(s) ?? 0, lies(z)];
    const jahr = bw ? rund(bw * m.monate().length) : 0;
    ergebnis.textContent = !bw ? '' : sparen && zw > sw ? `In ${Math.ceil((zw - sw) / bw)} Einzahlungen hast du ${franken(zw)} beisammen.` : `Macht ${franken(jahr)} in diesem Jahr.`;
  };
  const form = neu('form', { novalidate: true, oninput: male, onchange: () => setTimeout(male), onclick: () => setTimeout(male), onsubmit: (e) => {
    e.preventDefault();
    const w = { name: n.value.trim(), betrag: lies(b), monate: m.monate(), frei: f.firstChild.checked && !sparen && art !== 'ein', stand: lies(s) ?? 0, ziel: lies(z) };
    if (!w.name) return sage('Gib einen Namen ein.', n);
    if (w.betrag === null) return sage('Gib den Betrag ein, zum Beispiel 120.', b);
    if (!w.monate.length) return sage('Wähle mindestens einen Monat.');
    return fertig(w);
  } }, hinweis && neu('p', { class: 'hinweis' }, hinweis), eingabe('Name', n), eingabe(sparen ? 'Wie viel legst du jeweils weg?' : 'Betrag in CHF', b), m.feld,
  sparen && zweier(eingabe(id ? 'Stand zu Beginn' : 'Schon gespart', s), eingabe('Ziel', z)), art !== 'ein' && !sparen && f, ergebnis, fehler, neu('button', { type: 'submit', class: 'knopf voll' }, id ? 'Speichern' : 'Hinzufügen'));
  zeigeBlatt(titel, neu('div', { class: 'bausteinkopf' }, zeichne(symbolName)), form, id && loeschknopf(id, name));
  male();
}

// ---------- Kredit, Karte, Hypothek

const FRAGEN = {
  kredit: { offen: 'Wie viel ist noch offen?', hilfe: 'Alles steht im Vertrag oder auf dem letzten Kontoauszug.' },
  karte: { offen: 'Wie viel ist auf der Karte offen?', hilfe: 'Den Zins findest du auf der Monatsrechnung der Karte.' },
  hypothek: { offen: 'Wie hoch ist die Hypothek?', hilfe: 'Amortisation ist, was du zusätzlich zum Zins zurückzahlst.' },
};
function formularSchuld({ titel, art, name, symbolName, offen = null, zins = null, rate = null, weitergeben = art === 'karte', fest = false, id, ab }, fertig) {
  const hypo = art === 'hypothek';
  const n = namensfeld(name);
  const o = zahlfeld('n-offen', offen);
  const z = zahlfeld('n-zins', zins === null ? null : zins * 100, { placeholder: 'z. B. 7.95' });
  const r = zahlfeld('n-rate', rate);
  const l = neu('input', { id: 'n-laufzeit', inputmode: 'numeric', autocomplete: 'off', placeholder: 'z. B. 48' });
  const w = schalter('n-weiter', 'Ist diese Karte bezahlt, geht ihre Rate an die nächste Karte', weitergeben);
  w.hidden = art !== 'karte' || fest;
  const [fehler, sage] = fehlerfeld();
  const ergebnis = neu('div', { class: 'ergebnis', 'aria-live': 'polite' });
  let kenne = 'rate';
  const rf = eingabe(hypo ? 'Amortisation pro Monat' : 'Rate pro Monat', r);
  const lf = eingabe('Wie viele Monate noch?', l);
  const wahl = [['rate', 'Rate bekannt'], ['laufzeit', 'Laufzeit bekannt']].map(([k, t]) => neu('button', { onclick: () => { kenne = k; male(); } }, t));
  const monate = () => (/^\d{1,3}$/.test(l.value.trim()) ? Number(l.value) : null);
  function rechneAus() {
    const [ow, zp] = [lies(o), lies(z)];
    const zw = (zp ?? 0) / 100;
    if (hypo) return { ow, zp, zw, rw: ow && lies(r) !== null ? rund((ow * zw) / 12 + lies(r)) : null };
    return { ow, zp, zw, rw: kenne === 'rate' ? lies(r) : ow ? rateAus(ow, zw, monate()) : null };
  }
  function male() {
    rf.hidden = !hypo && kenne !== 'rate';
    lf.hidden = hypo || kenne === 'rate';
    wahl.forEach((k, i) => k.setAttribute('aria-pressed', String((i === 0) === (kenne === 'rate'))));
    const { ow, zw, rw } = rechneAus();
    ergebnis.replaceChildren();
    if (!ow || !rw) return;
    const v = verlauf(ow, zw, rw);
    if (!v && !hypo) { ergebnis.append(neu('p', { class: 'zuviel' }, `Diese Rate reicht nicht. Allein der Zins macht ${franken((ow * zw) / 12)} im Monat.`)); return; }
    const teile = [['Rate pro Monat', franken(rw)], v && ['Noch so lange', dauer(v.monate)], v && ['Fertig im', wannFertig(v.monate, ab)], v ? ['Zins bis dahin', franken(v.zinsTotal)] : ['Zins pro Jahr', franken(ow * zw)]].filter(Boolean);
    ergebnis.append(neu('dl', {}, teile.map(([a, b]) => neu('div', {}, neu('dt', {}, a), neu('dd', {}, b)))));
  }
  const form = neu('form', { novalidate: true, oninput: male, onsubmit: (e) => {
    e.preventDefault();
    const { ow, zp, zw, rw } = rechneAus();
    if (!n.value.trim()) return sage('Gib einen Namen ein.', n);
    if (!ow) return sage('Gib ein, wie viel offen ist.', o);
    if (zp === null) return sage('Gib den Zins pro Jahr ein. Ohne Zins: 0.', z);
    if (zp > 100) return sage('Der Zins ist zu hoch. Gemeint sind Prozent pro Jahr, zum Beispiel 7.95.', z);
    if (!rw) return kenne === 'rate' || hypo ? sage(hypo ? 'Gib die Amortisation ein. Ohne: 0.' : 'Gib die Rate pro Monat ein.', r) : sage('Gib die Anzahl Monate ein, zum Beispiel 48.', l);
    if (!hypo && !verlauf(ow, zw, rw)) return sage('Mit dieser Rate wird die Schuld nie kleiner.', kenne === 'rate' ? r : l);
    return fertig({ name: n.value.trim(), offen: ow, zins: Math.round(zw * 1e6) / 1e6, rate: rw, weitergeben: fest || (art === 'karte' && w.firstChild.checked) });
  } }, neu('p', { class: 'hinweis' }, FRAGEN[art].hilfe), eingabe('Name', n), zweier(eingabe(id ? 'Offen zu Beginn' : FRAGEN[art].offen, o), eingabe('Zins pro Jahr in %', z)),
  !hypo && neu('div', { class: 'umschalter', role: 'group', 'aria-label': 'Was kennst du?' }, wahl), rf, lf, w, ergebnis, fehler, neu('button', { type: 'submit', class: 'knopf voll' }, id ? 'Speichern' : 'Hinzufügen'));
  zeigeBlatt(titel, neu('div', { class: 'bausteinkopf' }, zeichne(symbolName)), form, id && loeschknopf(id, name));
  male();
}

function formularLeasing(x) {
  const n = namensfeld(x.name);
  const r = zahlfeld('n-rate', null);
  const l = neu('input', { id: 'n-laufzeit', inputmode: 'numeric', autocomplete: 'off', placeholder: 'z. B. 36' });
  const k = zahlfeld('n-rest', null, { placeholder: 'Keiner' });
  const [fehler, sage] = fehlerfeld();
  const ab = ersterMonat();
  const ergebnis = neu('div', { class: 'ergebnis', 'aria-live': 'polite' });
  const zahl = () => (/^\d{1,3}$/.test(l.value.trim()) ? Number(l.value) : 0);
  const male = () => {
    const [rw, lw, kw] = [lies(r), zahl(), lies(k) ?? 0];
    ergebnis.replaceChildren(...(rw && lw ? [neu('dl', {}, [['Letzte Rate', wannFertig(lw, ab)], ['Noch zu zahlen', franken(rw * lw)], kw && ['Mit Restwert', franken(rw * lw + kw)]].filter(Boolean).map(([a, b]) => neu('div', {}, neu('dt', {}, a), neu('dd', {}, b))))] : []));
  };
  zeigeBlatt(x.name, neu('div', { class: 'bausteinkopf' }, zeichne(x.symbol)), neu('form', { novalidate: true, oninput: male, onsubmit: (e) => {
    e.preventDefault();
    const [rw, lw, kw] = [lies(r), zahl(), lies(k)];
    if (!n.value.trim()) return sage('Gib einen Namen ein.', n);
    if (!rw) return sage('Gib die Rate pro Monat ein.', r);
    if (!lw) return sage('Gib die Anzahl Monate ein, zum Beispiel 36.', l);
    const ende = ab + lw - 1;
    if (aendere((d) => {
      fuegePosten(d.plan, { name: n.value.trim(), symbol: x.symbol, katalog: x.name, gruppe: x.gruppe, betrag: rw, monate: ALLE.filter((m) => m >= ab && m <= ende) });
      if (kw && ende <= 12) fuegePosten(d.plan, { name: `${n.value.trim()}, Restwert`, symbol: x.symbol, gruppe: x.gruppe, betrag: kw, monate: [ende] });
    }, `${n.value.trim()} hinzugefügt`)) zu();
    return undefined;
  } }, neu('p', { class: 'hinweis' }, 'Ein Leasing zählt als feste Ausgabe, nicht als Schuld. Der Restwert ist nur nötig, wenn du das Fahrzeug am Schluss kaufst.'), eingabe('Name', n), zweier(eingabe('Rate pro Monat', r), eingabe('Wie viele Monate noch?', l)), eingabe('Restwert', k), ergebnis, fehler, neu('button', { type: 'submit', class: 'knopf voll' }, 'Hinzufügen')));
}

// ---------- Neu und Ändern

export function zeigeNeu(x) {
  const ab = ersterMonat();
  const name = x.eigen ? x.vorschlag ?? '' : x.name;
  if (x.art === 'leasing') { formularLeasing(x); return; }
  if (FRAGEN[x.art]) {
    formularSchuld({ titel: x.name, art: x.art, name, symbolName: x.symbol, ab }, (w) => { if (aendere((d) => fuegeSchuld(d.plan, { ...w, symbol: x.symbol, katalog: x.name, karte: x.art === 'karte', ab }), `${w.name} hinzugefügt`)) zu(); });
    return;
  }
  const rhythmus = x.rhythmus ?? 12;
  formularPosten({ titel: x.name, art: x.art, name, symbolName: x.symbol, frei: x.art === 'frei', monate: monateFuer(rhythmus, rhythmus === 0 ? x.monat ?? ab : ab) }, (w) => {
    const daten = { ...w, symbol: x.symbol, katalog: x.name, gruppe: x.gruppe, ein: x.art === 'ein' };
    if (aendere((d) => { if (x.art === 'sparen') fuegeSparen(d.plan, { ...daten, ab }); else fuegePosten(d.plan, daten); }, `${w.name} hinzugefügt`)) zu();
  });
}

export function zeigeBaustein(id) {
  const { plan } = zustand.daten;
  const { gruppe: g, posten: p, schuld, konto } = sucheBaustein(plan, id);
  const wert = (x) => plan.annahmen.find((a) => a.id === x)?.wert ?? 0;
  const symbolName = symbolVon(id);
  if (schuld && ['rate', 'stufe'].includes(p.regel.art)) {
    // Eine Karte, die den 13. Lohn bekommt, bleibt immer in der Kette
    const hypo = p.katalog === 'Hypothek';
    formularSchuld({ titel: p.name, art: hypo ? 'hypothek' : schuld.karte ? 'karte' : 'kredit', name: p.name, symbolName, offen: wert(schuld.start), zins: wert(schuld.zins), rate: hypo ? Math.max(0, rund(wert(p.regel.annahme) - (wert(schuld.start) * wert(schuld.zins)) / 12)) : wert(p.regel.annahme), weitergeben: p.regel.art === 'stufe', fest: Boolean(p.regel.extra), id, ab: schuld.ab ?? 1 },
      (w) => { if (aendere((d) => aendereSchuld(d.plan, id, w), `${w.name} geändert`)) zu(); });
    return;
  }
  if (einfach(p.regel)) {
    formularPosten({ titel: p.name, art: g.art === 'ein' ? 'ein' : konto ? 'sparen' : 'aus', name: p.name, symbolName, betrag: wert(annahmenVon(p.regel)[0]), monate: monateVon(p.regel), frei: Boolean(p.frei), stand: konto?.start ? wert(konto.start) : null, ziel: konto?.ziel ?? null, id },
      (w) => { if (aendere((d) => aenderePosten(d.plan, id, w), `${w.name} geändert`)) zu(); });
    return;
  }
  // Besondere Regeln: Werte einzeln ändern
  const werte = annahmenVon(p.regel).map((x) => plan.annahmen.find((a) => a.id === x)).filter(Boolean);
  zeigeBlatt(p.name, neu('p', { class: 'hinweis' }, p.regel.art === 'offen' ? 'Dieser Baustein hat keinen festen Betrag. Du trägst ein, was anfällt.' : p.regel.art === 'monate' ? 'Dieser Betrag fällt je nach Monat verschieden aus. Du änderst hier den Grundwert.' : 'Diesen Betrag rechnet die App jeden Monat aus. Du kannst die Werte dahinter ändern.'),
    werte.length > 0 && buch(...werte.map((a) => zeile(a.name, a.hinweis, a.art === 'prozent' ? `${franken(a.wert * 100)} %` : franken(a.wert), null, () => annahmeBlatt(a)))), p.regel.art === 'steuer' && neu('button', { class: 'knopf', onclick: zeigeSchaetzer }, 'Steuern schätzen'), loeschknopf(id, p.name));
}

// ---------- Von vorne beginnen

export function zeigeNeuerPlan() {
  const jetzt = new Date();
  const jahr = zustand.daten?.plan.jahr ?? jetzt.getFullYear();
  const tag = neu('input', { id: 'p-tag', inputmode: 'numeric', autocomplete: 'off', value: zustand.daten?.plan.lohntag ?? 25 });
  const geld = zahlfeld('p-geld', null);
  const [fehler, sage] = fehlerfeld();
  zeigeBlatt('Neuer Finanzplan', neu('form', { novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const t = /^\d{1,2}$/.test(tag.value.trim()) ? Number(tag.value) : 0;
    if (t < 1 || t > 28) { sage('Gib einen Tag von 1 bis 28 ein.', tag); return; }
    const daten = { version: 1, plan: leererPlan({ jahr, lohntag: t, bisLohn: lies(geld) ?? 0 }), buchungen: [], einstellungen: { ...(zustand.daten?.einstellungen ?? {}) } };
    try {
      if (!imBeispiel) {
        if (zustand.daten) localStorage.setItem(`${SCHLUESSEL}.vorher`, JSON.stringify(zustand.daten));
        speichern(daten);
        merkeAenderung();
        merkeZumSichern(daten);
      }
    } catch { sage('Speichern hat nicht geklappt. Ist der Gerätespeicher voll?'); return; }
    setze(daten);
    zu();
    location.hash = '#/bausteine';
    document.dispatchEvent(new Event('neu-zeichnen'));
    melde('Bereit. Füge deine ersten Bausteine hinzu.');
  } }, neu('p', { class: 'hinweis' }, 'Ein Monat läuft in der App von Lohn zu Lohn.'), eingabe('An welchem Tag kommt dein Lohn?', tag), eingabe('Geld bis zum ersten Lohn, falls du mitten im Monat startest', geld), fehler, neu('button', { type: 'submit', class: 'knopf voll' }, 'Loslegen')));
}
