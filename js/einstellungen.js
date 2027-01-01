// Einstellungen, Annahmen, Übernahme und der erste Start
import { $, neu, zustand, setze, aendere, stelleEin, melde, setzeDesign, imBeispiel, heute } from './basis.js';
import { franken, leseBetrag, tagKurz, alsTag, uhrzeit } from './format.js';
import { pruefe, speichern, SCHLUESSEL } from './speicher.js';
import { entpacke } from './uebernahme.js';
import { bereinigePfad, notizName } from './notiz.js';
import { sende, stand, zurueck, merkeAenderung } from './obsidian.js';
import { gruppe, buch, zeile, zeigeBlatt, eingabe } from './buch.js';

const roh = (id, rest = {}) => neu('input', { id, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', ...rest });

// ---------- Übernehmen

async function uebernimm(lies) {
  if (imBeispiel) { melde('Im Beispiel geht das nicht.'); return false; }
  let daten;
  try { daten = pruefe(await lies()); } catch { melde('Das lässt sich nicht lesen. Es wurde nichts geändert.'); return false; }
  const alt = zustand.daten;
  if (alt) {
    const n = alt.buchungen.length;
    if (!confirm(`Alles in der App durch diesen Stand ersetzen? In der App sind jetzt ${n} ${n === 1 ? 'Eintrag' : 'Einträge'}, im neuen Stand ${daten.buchungen.length}.`)) return false;
    daten.einstellungen = { ...daten.einstellungen, ...alt.einstellungen };
  }
  try {
    if (alt) localStorage.setItem(`${SCHLUESSEL}.vorher`, JSON.stringify(alt));
    speichern(daten);
  } catch { melde('Speichern hat nicht geklappt. Ist der Gerätespeicher voll?'); return false; }
  setze(daten);
  merkeAenderung();
  setzeDesign();
  location.hash = '#/kasse';
  document.dispatchEvent(new Event('neu-zeichnen'));
  melde('Dein Finanzplan ist da.');
  return true;
}
export const uebernimmLink = (link) => uebernimm(() => entpacke(link));

const linkFormular = () => {
  const feld = neu('textarea', { id: 'link', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  return neu('form', { onsubmit: (e) => { e.preventDefault(); if (feld.value.trim()) uebernimmLink(feld.value); } },
    neu('div', { class: 'eingabe' }, neu('label', { for: 'link' }, 'Persönlicher Link oder ganze Notiz aus Obsidian'), feld), neu('button', { type: 'submit', class: 'knopf voll' }, 'Link einfügen'));
};
const dateiWahl = () => {
  const feld = neu('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => { const [d] = e.target.files; if (d) await uebernimm(async () => JSON.parse(await d.text())); e.target.value = ''; } });
  return [feld, neu('button', { class: 'knopf', onclick: () => feld.click() }, 'Aus Datei zurückholen')];
};

export function zeigeWillkommen() {
  $('feld').replaceChildren(neu('h1', {}, 'Finanzen'), neu('strong', { class: 'zahl' }, '0.00'), neu('p', {}, 'Noch kein Plan auf diesem Gerät.'));
  $('inhalt').replaceChildren(neu('div', { class: 'willkommen' }, neu('p', {}, 'Füge deinen persönlichen Link ein. Der Plan bleibt auf diesem Gerät.'), linkFormular(), dateiWahl(), neu('a', { class: 'knopf', href: './?beispiel' }, 'Beispiel mit erfundenen Zahlen')));
}

// ---------- Einstellungen

async function sichereDatei() {
  const datei = new File([JSON.stringify(zustand.daten, null, 1)], `finanzen-${heute()}.json`, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); return; } catch (f) { if (f.name === 'AbortError') return; }
  }
  const a = neu('a', { href: URL.createObjectURL(datei), download: datei.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

function obsidianFormular() {
  const o = zustand.daten.einstellungen.obsidian ?? {};
  const vault = roh('vault', { value: o.vault ?? '' });
  const ordner = roh('ordner', { value: o.ordner ?? 'Finanzen' });
  const fehler = neu('p', { class: 'fehler', role: 'alert' });
  const { zeit, offen } = stand();
  const wann = zeit && new Date(zeit);
  return gruppe('Obsidian', o.verbunden ? 'Verbunden' : 'Nicht verbunden', neu('form', { novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    if (imBeispiel) { melde('Im Beispiel geht das nicht.'); return; }
    if (!vault.value.trim()) { fehler.textContent = 'Trage den Namen deines Vaults ein.'; vault.focus(); return; }
    // Leerzeichen am Ende können bei Obsidian zum Namen gehören, darum nicht kürzen
    if (!stelleEin((x) => { x.obsidian = { vault: vault.value, ordner: bereinigePfad(ordner.value), verbunden: false }; })) return;
    const da = zurueck();
    if (!await sende(zustand.daten, true)) { fehler.textContent = 'Obsidian ging nicht auf. Ist die App auf diesem Gerät installiert?'; return; }
    await da;
    const ja = confirm(`Ist in Obsidian die Notiz «${notizName(zustand.daten)}» erschienen?`);
    if (ja) stelleEin((x) => { x.obsidian.verbunden = true; });
    document.dispatchEvent(new Event('neu-zeichnen'));
    melde(ja ? 'Verbunden. Ab jetzt geht jeder Eintrag an Obsidian.' : 'Nicht verbunden. Prüfe den Namen des Vaults.');
  } },
  neu('p', { class: 'hinweis' }, o.verbunden
    ? `Jeder Eintrag öffnet kurz Obsidian und schreibt die Notiz «${notizName(zustand.daten)}» neu. ${wann ? `Zuletzt am ${tagKurz(alsTag(wann))} um ${uhrzeit(wann)} Uhr übergeben.` : ''}${offen ? ` Offen: ${offen}.` : ''}`
    : `Die App schreibt alles in die Notiz «${notizName(zustand.daten)}» und hält sie bei jedem Eintrag aktuell.`),
  eingabe('Name des Vaults', vault), eingabe('Ordner im Vault', ordner), fehler,
  neu('button', { type: 'submit', class: 'knopf voll' }, o.verbunden ? 'Neu verbinden' : 'Verbinden und testen'),
  neu('p', { class: 'hinweis' }, 'Der Name muss genau stimmen. Es geht auch die Vault-ID aus der Liste der Vaults in Obsidian.')));
}

export function zeigeEinstellungen() {
  const design = neu('select', { id: 'design', onchange: (e) => { if (stelleEin((x) => { x.design = e.target.value; })) setzeDesign(); } }, [['auto', 'Wie das Gerät'], ['hell', 'Hell'], ['dunkel', 'Dunkel']].map(([w, t]) => neu('option', { value: w, selected: w === (zustand.daten.einstellungen.design ?? 'auto') }, t)));
  $('feld').replaceChildren(neu('h1', {}, 'Einstellungen'));
  $('inhalt').replaceChildren(obsidianFormular(),
    gruppe('Plan', null, buch(zeile('Annahmen', 'Lohn, Raten, Zinsen und Startwerte', 'Ändern', null, () => { location.hash = '#/annahmen'; }))),
    gruppe('Aussehen', null, eingabe('Hell oder dunkel', design)),
    gruppe('Sichern und zurückholen', null, neu('button', { class: 'knopf', onclick: sichereDatei }, 'Als Datei sichern'), dateiWahl(), linkFormular()),
    neu('p', { class: 'hinweis', id: 'offline' }, zustand.offline ?? ''));
}

// ---------- Annahmen

const zeigeWert = (a) => (a.art === 'prozent' ? `${franken(a.wert * 100)} %` : franken(a.wert));
function annahmeBlatt(a) {
  const prozent = a.art === 'prozent';
  const feld = neu('input', { id: 'wert', inputmode: 'decimal', autocomplete: 'off', value: prozent ? franken(a.wert * 100) : franken(a.wert) });
  const fehler = neu('p', { class: 'fehler', role: 'alert' });
  zeigeBlatt(a.name, a.hinweis && neu('p', { class: 'hinweis' }, a.hinweis), neu('form', { novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const wert = leseBetrag(feld.value.replace('%', ''));
    if (wert === null || (prozent && wert > 100)) { fehler.textContent = prozent ? 'Gib eine Zahl von 0 bis 100 ein, zum Beispiel 8.09.' : 'Gib einen Betrag ein, zum Beispiel 650.'; return; }
    if (aendere((d) => { d.plan.annahmen.find((x) => x.id === a.id).wert = prozent ? Math.round(wert * 100) / 1e4 : wert; }, `${a.name} geändert`)) $('blatt').close();
  } }, eingabe(prozent ? 'Prozent pro Jahr' : 'Betrag in CHF', feld), fehler, neu('button', { type: 'submit', class: 'knopf voll' }, 'Speichern')), neu('p', { class: 'hinweis' }, 'Alle Monate rechnen sich neu, auch vergangene Pläne. Deine Einträge bleiben.'));
}
export function zeigeAnnahmen() {
  $('feld').replaceChildren(neu('h1', {}, 'Annahmen'), neu('p', {}, 'Tippe auf einen Wert, um ihn zu ändern. Alle Monate rechnen sich neu.'));
  $('inhalt').replaceChildren(buch(...zustand.daten.plan.annahmen.map((a) => zeile(a.name, a.hinweis, zeigeWert(a), null, () => annahmeBlatt(a)))));
}
