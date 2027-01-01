// Macht aus dem gelesenen Text einer Quittung Laden, Datum, Total und Artikel und ordnet sie Posten zu.
import { rund } from './format.js';

// Arten: essen (Essen und Haushalt), freizeit, anderes (Unerwartetes)
const WOERTER = {
  freizeit: 'kino|ticket|eintritt|konzert|museum|menü|menu|cappuccino|espresso|latte macchiato|café crème|cafe creme|tagesteller|stange|cocktail|burger|pommes|kebab|döner|lego|spielzeug|brettspiel|videospiel|nintendo|playstation|buch|roman|magazin|zeitschrift|fitness|bowling|zigaretten|tabak|snus|red bull',
  anderes: 'benzin|diesel|bleifrei|super 95|tanken|parking|parkhaus|schuhe|jeans|t-shirt|tshirt|hemd|hose|jacke|pullover|socken|unterwäsche|kabel|adapter|batterie|kopfhörer|ladegerät|drucker|usb|lampe|leuchtmittel|schraube|bohrer|werkzeug|farbe|regal|möbel|kissen|pflaster|ibuprofen|dafalgan|aspirin|algifor|tabletten|rezept|nasenspray|reparatur|service|velo|reifen|geschenk|blumen',
  essen: 'brot|gipfeli|weggli|zopf|milch|drink|rahm|butter|käse|gruyère|emmentaler|mozzarella|parmesan|joghurt|jogurt|yogurt|quark|skyr|eier|ei |poulet|hähnchen|rind|schwein|hack|fleisch|wurst|cervelat|schinken|salami|speck|lachs|thon|fisch|crevetten|tofu|reis|pasta|spaghetti|penne|nudel|teigwaren|mehl|zucker|salz|pfeffer|öl|essig|sauce|ketchup|senf|mayo|tomate|gurke|salat|rüebli|karotte|zwiebel|knoblauch|kartoffel|broccoli|brokkoli|zucchetti|peperoni|pilz|champignon|spinat|mais|bohnen|linsen|avocado|apfel|äpfel|banane|birne|orange|zitrone|beere|trauben|mango|ananas|müesli|müsli|flocken|haferflocken|cornflakes|schokolade|schoggi|chips|nüsse|mandel|guetzli|biscuit|glace|wasser|mineral|cola|rivella|saft|sirup|tee|kaffee|suppe|pizza|bier|wein|prosecco|aperol|vodka|whisky|gin|rum|sandwich|hummus|honig|konfitüre|nutella|protein|toilettenpapier|wc-papier|haushaltpapier|küchenpapier|waschmittel|abwasch|spülmittel|putz|reiniger|schwamm|abfallsack|kehrichtsack|folie|shampoo|duschgel|dusch|seife|zahnpasta|zahnbürste|deo|rasier|taschentücher|watte|windeln|tragtasche|papiertasche|m-budget|m-classic|prix garantie|naturaplan|bio ',
};
const LAEDEN = {
  essen: { Migros: 'migros|migrolino|migronova', Coop: 'coop(?! bau)|pronto', Denner: 'denner', Aldi: 'aldi', Lidl: 'lidl', Volg: 'volg', Spar: '\\bspar\\b', Landi: '\\blandi\\b', Alnatura: 'alnatura', Otto: "otto'?s", Müller: 'drogerie müller|müller handels', dm: 'dm drogerie', Bäckerei: 'bäckerei|confiserie', Metzgerei: 'metzgerei' },
  freizeit: { "McDonald's": 'mcdonald|mc donald', 'Burger King': 'burger king', Starbucks: 'starbucks', Restaurant: 'restaurant|ristorante|pizzeria|trattoria|gasthof|brasserie|bistro|takeaway|take away|\\bbar\\b|\\bpub\\b|café|cafe ', Kino: 'kino|kitag|pathé|pathe|blue cinema', Kiosk: 'kiosk|k kiosk', 'Orell Füssli': 'orell|ex libris|thalia' },
  anderes: { 'Coop Bau+Hobby': 'bau ?\\+ ?hobby', Interdiscount: 'interdiscount', 'Media Markt': 'media ?markt', Digitec: 'digitec|galaxus', Fust: '\\bfust\\b', Jumbo: 'jumbo', Hornbach: 'hornbach', Ikea: 'ikea', 'H&M': 'h ?& ?m\\b', Zara: '\\bzara\\b', 'C&A': 'c ?& ?a\\b', Decathlon: 'decathlon', 'Ochsner Sport': 'ochsner', 'SportXX': 'sportxx', Apotheke: 'apotheke|pharmacie|amavita|sunstore|benu', Tankstelle: 'tankstelle|\\bavia\\b|\\bshell\\b|\\bsocar\\b|\\bagip\\b|\\bbp\\b|tamoil', SBB: '\\bsbb\\b|\\bcff\\b' },
};
// Kurze Wörter müssen ganz dastehen, damit «Ei» nicht in «Reiniger» steckt
const wort = Object.entries(WOERTER).map(([art, liste]) => [art, liste.split('|')]);
const klein = (t) => ` ${String(t).toLowerCase().replace(/[^a-z0-9äöüàéèêç&+'-]+/g, ' ')} `;

export function artVon(name, sonst = null) {
  const t = klein(name);
  let best = null;
  for (const [art, liste] of wort) {
    for (const w of liste) {
      const x = w.trim();
      const lang = x.length > 3;
      // Bei zusammengesetzten Wörtern sagt das Ende, was es ist: «Weinessig» ist Essig
      const punkte = t.includes(` ${x} `) ? x.length + 4 : lang && t.includes(`${x} `) ? x.length + 3 : lang && t.includes(` ${x}`) ? x.length + 1 : x.length > 4 && t.includes(x) ? x.length : 0;
      if (punkte > (best?.punkte ?? 0)) best = { art, punkte };
    }
  }
  return best?.art ?? sonst;
}
export function ladenVon(text) {
  const t = klein(text);
  let treffer = null;
  for (const [art, laeden] of Object.entries(LAEDEN)) {
    for (const [name, muster] of Object.entries(laeden)) {
      const wo = t.search(new RegExp(muster));
      if (wo >= 0 && (!treffer || wo < treffer.wo)) treffer = { name, art, wo };
    }
  }
  return treffer && { name: treffer.name, art: treffer.art };
}

// Setzt aus den Wörtern und ihren Positionen die Zeilen zusammen. Auf schrägen oder gewellten Fotos
// trennt die Texterkennung sonst den Artikel links vom Preis rechts.
export function setzeZeilen(bloecke) {
  const worte = (bloecke ?? []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines).flatMap((l) => l.words)
    .filter((w) => w.text.trim() && w.confidence > 20)
    .map((w) => ({ text: w.text.trim(), x: w.bbox.x0, x1: w.bbox.x1, y: (w.bbox.y0 + w.bbox.y1) / 2, h: w.bbox.y1 - w.bbox.y0 }));
  if (!worte.length) return '';
  const hoehen = worte.filter((w) => /[a-z0-9]{2}/i.test(w.text)).map((w) => w.h).sort((a, b) => a - b);
  const h = hoehen[Math.floor(hoehen.length / 2)] || worte[0].h;
  const zeilen = [];
  // Von links nach rechts: Ein Wort gehört zur Zeile, deren letztes Wort am nächsten auf gleicher Höhe liegt
  for (const w of worte.sort((a, b) => a.x - b.x)) {
    let best = null;
    for (const z of zeilen) {
      const l = z.at(-1);
      const weg = Math.abs(l.y - w.y);
      if (w.x > l.x1 - h && weg < h * 0.75 && weg < (best?.weg ?? Infinity)) best = { z, weg };
    }
    if (best) best.z.push(w); else zeilen.push([w]);
  }
  return zeilen.sort((a, b) => a[0].y - b[0].y).map((z) => z.map((w) => w.text).join(' ')).join('\n');
}

// Logos sind oft nicht lesbar. Dann verraten Eigenmarken und Kundenkarte den Laden.
function nachSpuren(text) {
  if (/supercard|superpunkte|naturaplan|prix garantie|rayonleitung/i.test(text)) return { name: 'Coop', art: 'essen' };
  if (/cumulus|m-classic|m-budget/i.test(text)) return { name: 'Migros', art: 'essen' };
  return null;
}

// Preise stehen hinten. Die Texterkennung verwechselt gern O mit 0 und setzt Leerzeichen um den Punkt.
const PREIS = /(?<![\d.,])([-–—]?)\s?(\d{1,4})\s?[.,]\s?(\d{2})(?![\d%])([-–—]?)/g;
const putze = (z) => z.replace(/[‘’`´]/g, "'").replace(/(\d)'(\d{3})/g, '$1$2').replace(/(?<=[\d.,])[oO](?=[\d\s]|$)/g, '0').replace(/(?<=\d\s?[.,]\s?\d)[oO]/g, '0').trim();
function preise(z) {
  return [...z.matchAll(PREIS)].map((m) => ({ wert: (m[1] || m[4] ? -1 : 1) * Number(`${m[2]}.${m[3]}`), wo: m.index }));
}
const TOTAL = /(^|\s)(total|summe|zu zahlen|zu bezahlen|gesamtbetrag|endbetrag|rechnungsbetrag|t[o0]tal chf)\b/i;
const KEIN_TOTAL = /zwischen|sub-?total|mwst|mehrwert|gespart|rabatt|punkte|ersparnis|cumulus|steuer|total (aktion|artikel|menge)/i;
const ENDE = /mwst|mehrwertst|rückgeld|ruckgeld|retour|gegeben|maestro|mastercard|visa|twint|postfinance|karte|debit|kreditkarte|bargeld|\bbar\b|cumulus|supercard|superpunkte|gerundet|rundung|total-eft|trx|iban|uid|che-|tel\b|telefon|filiale|kasse|bon\b|datum|zwischentotal|subtotal|sub-total|ihr vorteil|gespart/i;
const RABATT = /rabatt|aktion|gutschein|bon |coupon|vergünstigung|\d ?% /i;

export function leseDatum(text, heute) {
  for (const m of text.matchAll(/(?<!\d)([0-3]?\d)\s?[.\/-]\s?([01]?\d)\s?[.\/-]\s?(20\d{2}|\d{2})(?!\d)/g)) {
    const [t, mo, j] = [Number(m[1]), Number(m[2]), Number(m[3]) % 100 + 2000];
    const d = new Date(Date.UTC(j, mo - 1, t));
    if (mo < 1 || d.getUTCMonth() !== mo - 1 || d.getUTCDate() !== t) continue;
    const tag = d.toISOString().slice(0, 10);
    // Nur glaubhafte Tage: nicht in der Zukunft und höchstens ein Jahr alt
    const alter = (Date.parse(heute) - Date.parse(tag)) / 864e5;
    if (alter >= 0 && alter <= 366) return tag;
  }
  return null;
}

// → { laden, art, datum, total, artikel: [{ name, betrag }], rest }
export function leseQuittung(text, heute, roh = '') {
  const zeilen = text.split('\n').map(putze).filter((z) => z.length > 1);
  const laden = ladenVon(zeilen.slice(0, 8).join(' ')) ?? ladenVon(roh.slice(0, 200)) ?? ladenVon(text) ?? nachSpuren(text);
  let total = null;
  let schluss = zeilen.length;
  zeilen.forEach((z, i) => {
    if (!TOTAL.test(z) || KEIN_TOTAL.test(z) || total !== null) return;
    const p = preise(z).at(-1) ?? (preise(zeilen[i + 1] ?? '').length === 1 && !/[a-zäöü]{4}/i.test(zeilen[i + 1]) ? preise(zeilen[i + 1])[0] : null);
    if (p && p.wert > 0) { total = p.wert; schluss = i; }
  });
  const artikel = [];
  for (let i = 0; i < schluss; i++) {
    const z = zeilen[i];
    if (ENDE.test(z) || TOTAL.test(z)) continue;
    const p = preise(z);
    if (!p.length) continue;
    const letzter = p.at(-1);
    let name = z.slice(0, p[0].wo).replace(/\s+\d+([.,]\d+)?\s*(x|kg|g|stk?|st)?\s*$/i, '').replace(/[^\p{L}\d%&.,'+\/ -]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[\s.,'-]+|[\s.,'-]+$/g, '');
    // Zeile nur mit Menge und Preis: der Name steht eine Zeile höher
    if (!/\p{L}{2}/u.test(name)) {
      const davor = zeilen[i - 1] ?? '';
      if (!/\p{L}{3}/u.test(davor) || preise(davor).length || ENDE.test(davor) || i === 0) continue;
      name = davor.replace(/\s+/g, ' ');
    }
    const betrag = letzter.wert > 0 && RABATT.test(`${name} `) && /rabatt|gutschein|coupon|vergünstigung/i.test(name) ? -letzter.wert : letzter.wert;
    if (betrag === 0 || Math.abs(betrag) > 5000) continue;
    artikel.push({ name: name.slice(0, 40), betrag });
  }
  const summe = rund(artikel.reduce((a, x) => a + x.betrag, 0));
  return { laden: laden?.name ?? null, art: laden?.art ?? null, datum: leseDatum(text, heute), total: total ?? (artikel.length ? summe : null), artikel, rest: total === null ? 0 : rund(total - summe) };
}

// Merkschlüssel für gelernte Zuordnungen
export const schluessel = (name) => klein(name).replace(/[\d.,]+/g, ' ').replace(/\s+/g, ' ').trim();

// Sucht in den Posten des Monats den passenden. Die Namen kommen aus dem Plan, darum geht es über Wörter und Regeln.
export function postenFuer(art, liste) {
  const nach = (muster) => liste.find((p) => muster.test(p.name));
  const frei = liste.filter((p) => p.frei);
  const essen = nach(/essen|lebensmittel|haushalt/i) ?? frei[0] ?? liste[0];
  const anderes = nach(/unerwartet|puffer|sonstiges|diverses/i) ?? essen;
  if (art === 'freizeit') return (nach(/freizeit|ausgang|vergnügen/i) ?? anderes).id;
  return (art === 'anderes' ? anderes : essen).id;
}

// Hat der Nutzer einen genaueren Baustein, geht der vor: Kleider zu «Kleidung» statt zu «Unerwartetes»
const GENAUER = [
  [/restaurant|auswärts/i, /restaurant|ristorante|pizzeria|trattoria|gasthof|brasserie|bistro|mcdonald|burger king|menü|kebab|döner/i],
  [/kaffee|znüni/i, /starbucks|cappuccino|espresso|gipfeli/i],
  [/kleid/i, /schuhe|jeans|t-?shirt|hemd|hose|jacke|pullover|socken|unterwäsche|h&m|zara|c&a/i],
  [/apotheke|medikament/i, /apotheke|pharmacie|ibuprofen|dafalgan|aspirin|algifor|tabletten|nasenspray|pflaster|rezept/i],
  [/benzin|tanken/i, /benzin|diesel|bleifrei|super 95|tankstelle/i],
  [/parkieren/i, /parking|parkhaus/i],
  [/haustier/i, /katzenfutter|hundefutter|whiskas|felix|sheba|pedigree|katzenstreu/i],
  [/pflege/i, /coiffeur|shampoo|duschgel|zahnpasta|deo\b|rasier/i],
  [/geschenke/i, /geschenk|blumen/i],
  [/möbel/i, /ikea|möbel|regal|kissen|lampe/i],
  [/velo/i, /\bvelo/i],
  [/kinder$/i, /windeln|spielzeug|lego/i],
];
const genauer = (text, liste) => { for (const [name, muster] of GENAUER) { if (!muster.test(text)) continue; const p = liste.find((x) => name.test(x.name) && !/versicherung|zulage/i.test(x.name)); if (p) return p.id; } return null; };

// Jeder Artikel bekommt einen Posten. Was fehlt oder zu viel gelesen wurde, steht als eigene Zeile da.
export function ordneZu(quittung, liste, gelernt = {}) {
  const sonst = quittung.art ?? 'essen';
  // Im Restaurant oder in der Apotheke entscheidet der Laden. Nur im Supermarkt zählt jeder Artikel für sich.
  const mischt = sonst === 'essen';
  const gibt = (id) => liste.some((p) => p.id === id);
  const fuer = (name, art) => { const g = gelernt[schluessel(name)]; return gibt(g) ? g : genauer(mischt ? name : quittung.laden ?? name, liste) ?? postenFuer(art, liste); };
  let vorher = null;
  const zeilen = quittung.artikel.map((a) => {
    // Rabatt gehört zum Artikel davor
    const posten = a.betrag < 0 && vorher ? vorher : fuer(a.name, mischt ? artVon(a.name, sonst) : sonst);
    vorher = posten;
    return { ...a, posten };
  });
  if (quittung.rest !== 0) {
    const nach = new Map();
    for (const z of zeilen) nach.set(z.posten, (nach.get(z.posten) ?? 0) + z.betrag);
    const groesster = [...nach].sort((a, b) => b[1] - a[1])[0]?.[0];
    const name = zeilen.length ? 'Nicht gelesen' : quittung.laden ?? 'Ganzer Betrag';
    zeilen.push({ name, betrag: quittung.rest, posten: zeilen.length ? groesster : fuer(name, sonst), rest: true });
  }
  return zeilen;
}
export function summen(zeilen) {
  const nach = new Map();
  for (const z of zeilen) nach.set(z.posten, rund((nach.get(z.posten) ?? 0) + z.betrag));
  return [...nach].filter(([, w]) => w !== 0).map(([posten, betrag]) => ({ posten, betrag }));
}
