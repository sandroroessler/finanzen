// Baut den Plan um: Bausteine hinzufügen, ändern und entfernen. Alle Funktionen ändern den übergebenen Plan.
export const ALLE = Array.from({ length: 12 }, (_, i) => i + 1);

const posten = (plan) => plan.gruppen.flatMap((g) => g.posten);
export const sucheBaustein = (plan, id) => { for (const g of plan.gruppen) { const p = g.posten.find((x) => x.id === id); if (p) return { gruppe: g, posten: p, schuld: plan.schulden.find((s) => s.posten === id), konto: plan.konten.find((k) => k.ein.posten === id) }; } return null; };

function neueId(plan, name) {
  const da = new Set([...posten(plan), ...plan.uebergang.posten, ...plan.annahmen, ...plan.schulden, ...plan.konten].map((x) => x.id));
  const grund = name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'baustein';
  let id = grund;
  for (let n = 2; da.has(id) || da.has(`${id}-start`) || da.has(`${id}-zins`); n++) id = `${grund}-${n}`;
  return id;
}

// Gleichnamige Gruppe nehmen, sonst eine neue anlegen. Einnahmen stehen immer zuoberst, weil andere Posten darauf rechnen.
function gruppeFuer(plan, name, ein) {
  const wort = name.toLowerCase().split(/[ ,]/)[0];
  let g = plan.gruppen.find((x) => (ein ? x.art === 'ein' : x.art !== 'ein' && x.name === name)) ?? (!ein && plan.gruppen.find((x) => x.art !== 'ein' && x.name.toLowerCase().includes(wort)));
  if (!g) {
    g = { id: neueId({ ...plan, annahmen: [...plan.annahmen, ...plan.gruppen] }, name), name, ...(ein && { art: 'ein' }), posten: [] };
    if (ein) plan.gruppen.unshift(g); else plan.gruppen.push(g);
  }
  return g;
}

const regelFuer = (annahme, monate) => (monate.length === 12 ? { art: 'fix', annahme } : { art: 'monate', monate: Object.fromEntries(monate.map((m) => [m, { annahme }])) });
export const monateVon = (regel) => (regel.art === 'fix' ? ALLE : regel.art === 'monate' ? Object.keys(regel.monate).map(Number) : null);
// Nur einfache Regeln lassen sich im Formular ändern: ein Betrag, bestimmte Monate
export const einfach = (regel) => regel.art === 'fix' || (regel.art === 'monate' && Object.values(regel.monate).every((m) => !m.teil && m.annahme === Object.values(regel.monate)[0].annahme));
export const annahmenVon = (regel) => [...new Set([regel.annahme, regel.budget, ...Object.values(regel.art === 'monate' ? regel.monate : {}).map((m) => m.annahme), ...(regel.art === 'ueberschuss' ? [regel.standard, ...Object.values(regel.monate ?? {})].flat() : [])].filter(Boolean))];

const benutzt = (plan, id) => [...posten(plan).flatMap((p) => annahmenVon(p.regel)), ...plan.schulden.flatMap((s) => [s.start, s.zins]), ...plan.steuern.map((s) => s.start), ...plan.konten.flatMap((k) => [k.start, ...Object.values(k.aus ?? {}).flat()])].filter((x) => x === id).length;
const wert = (plan, id) => plan.annahmen.find((a) => a.id === id)?.wert ?? 0;
const lege = (plan, id, name, w, art) => { plan.annahmen.push({ id, name, wert: w, ...(art && { art }) }); return id; };
// Teilen sich mehrere Bausteine einen Wert, bekommt dieser einen eigenen. Sonst änderte sich der andere still mit.
function setze(plan, id, w, neu, name, art) {
  if (id && (wert(plan, id) === w || benutzt(plan, id) <= 1)) { const a = plan.annahmen.find((x) => x.id === id); if (a) { a.wert = w; return id; } }
  return lege(plan, neueId(plan, neu), name, w, art);
}

const kopf = ({ name, symbol, katalog, frei }) => ({ name, ...(symbol && { symbol }), ...(katalog && { katalog }), ...(frei && { frei: true }) });

export function fuegePosten(plan, { gruppe, ein = false, betrag, monate = ALLE, ...rest }) {
  const id = neueId(plan, rest.name);
  gruppeFuer(plan, gruppe, ein).posten.push({ id, ...kopf(rest), regel: regelFuer(lege(plan, id, rest.name, betrag), monate) });
  return id;
}
export function fuegeSchuld(plan, { name, symbol, katalog, karte = false, weitergeben = false, offen, zins, rate, ab = 1 }) {
  const id = neueId(plan, name);
  lege(plan, id, `${name}, Rate`, rate);
  lege(plan, `${id}-start`, `${name} offen, Start`, offen);
  lege(plan, `${id}-zins`, `${name}, Zins pro Jahr`, zins, 'prozent');
  gruppeFuer(plan, 'Kredit und Raten').posten.push({ id, ...kopf({ name, symbol, katalog }), regel: weitergeben ? { art: 'stufe', topf: 'karten', annahme: id, schuld: id } : { art: 'rate', annahme: id, schuld: id } });
  plan.schulden.push({ id, name, start: `${id}-start`, zins: `${id}-zins`, posten: id, ...(karte && { karte }), ...(ab > 1 && { ab }) });
  return id;
}
export function fuegeSparen(plan, { stand = 0, ziel = null, ab = 1, monate = ALLE, ...rest }) {
  const id = fuegePosten(plan, { gruppe: 'Vorsorge und Sparen', monate, ...rest });
  lege(plan, `${id}-start`, `${rest.name}, Start`, stand);
  plan.konten.push({ id, name: rest.name, start: `${id}-start`, ein: { posten: id }, ...(ziel && { ziel }), ...(ab > 1 && { ab }) });
  return id;
}

export function aenderePosten(plan, id, { name, symbol, frei, betrag, monate, stand, ziel }) {
  const { posten: p, konto } = sucheBaustein(plan, id);
  const alt = annahmenVon(p.regel)[0];
  p.name = name;
  if (symbol) p.symbol = symbol;
  if (frei) p.frei = true; else delete p.frei;
  p.regel = regelFuer(setze(plan, alt, betrag, id, name), monate);
  if (konto) {
    konto.name = name;
    if (stand !== undefined) konto.start = setze(plan, konto.start, stand, `${id}-start`, `${name}, Start`);
    if (ziel) konto.ziel = ziel; else delete konto.ziel;
  }
}
export function aendereSchuld(plan, id, { name, symbol, offen, zins, rate, weitergeben }) {
  const { posten: p, schuld } = sucheBaustein(plan, id);
  p.name = name;
  schuld.name = name;
  if (symbol) p.symbol = symbol;
  p.regel.annahme = setze(plan, p.regel.annahme, rate, `${id}-rate`, `${name}, Rate`);
  schuld.start = setze(plan, schuld.start, offen, `${id}-start`, `${name} offen, Start`);
  schuld.zins = setze(plan, schuld.zins, zins, `${id}-zins`, `${name}, Zins pro Jahr`, 'prozent');
  if (weitergeben && p.regel.art === 'rate') Object.assign(p.regel, { art: 'stufe', topf: 'karten' });
  if (!weitergeben && p.regel.art === 'stufe' && !p.regel.extra) { p.regel.art = 'rate'; delete p.regel.topf; }
}

// Ohne Einträge verschwindet alles. Mit Einträgen bleibt der Posten versteckt, damit vergangene Monate stimmen.
export function entferne(daten, id) {
  const { plan, buchungen } = daten;
  const { gruppe, posten: p } = sucheBaustein(plan, id);
  plan.schulden = plan.schulden.filter((s) => s.posten !== id);
  plan.steuern = plan.steuern.filter((s) => s.posten !== id);
  plan.konten = plan.konten.filter((k) => k.ein.posten !== id);
  if (buchungen.some((b) => b.posten === id)) Object.assign(p, { weg: true, regel: { art: 'offen' } });
  else gruppe.posten = gruppe.posten.filter((x) => x.id !== id);
  plan.gruppen = plan.gruppen.filter((g) => g.posten.length);
  plan.annahmen = plan.annahmen.filter((a) => benutzt(plan, a.id) > 0);
}

export const leererPlan = ({ jahr, lohntag, bisLohn = 0 }) => ({
  titel: `Finanzplan ${jahr}`, jahr, lohntag, annahmen: [], gruppen: [], schulden: [], steuern: [], konten: [], notizen: {}, unsicher: [],
  uebergang: { titel: 'Vor dem ersten Lohn', hinweis: 'Was bis zum ersten Lohn reichen muss', posten: [{ id: 'u-leben', name: 'Essen und Alltag', plan: bisLohn, frei: true }] },
});
