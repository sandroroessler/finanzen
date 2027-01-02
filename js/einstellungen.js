// Einstellungen, Annahmen, Übernahme und der erste Start
import { $, neu, zustand, setze, aendere, stelleEin, melde, setzeDesign, imBeispiel, heute, frage } from './basis.js';
import { franken, leseBetrag, tagKurz, alsTag, uhrzeit } from './format.js';
import { pruefe, speichern, SCHLUESSEL } from './speicher.js';
import { entpacke } from './uebernahme.js';
import { bereinigePfad, notizName, notizText } from './notiz.js';
import { sende, sendeInfos, stand, zurueck, merkeAenderung } from './obsidian.js';
import { INFOS, INFO_NAME } from './infos.js';
import { holeSicherung, merkeZugang, merkeZumSichern, pruefeZugang, schalteAus, schalteEin, sicherungsStand } from './sicherung.js';
import { zeigeNeuerPlan } from './baukasten.js';
import { gruppe, buch, zeile, zeigeBlatt, eingabe, kopf } from './buch.js';

const roh = (id, rest = {}) => neu('input', { id, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', ...rest });

// ---------- Übernehmen

async function uebernimm(lies) {
  if (imBeispiel) { melde('Im Beispiel geht das nicht.'); return false; }
  let daten;
  try { daten = pruefe(await lies()); } catch { melde('Das lässt sich nicht lesen. Es wurde nichts geändert.'); return false; }
  const alt = zustand.daten;
  if (alt) {
    const n = alt.buchungen.length;
    if (!await frage(`Alles in der App durch diesen Stand ersetzen? In der App sind jetzt ${n} ${n === 1 ? 'Eintrag' : 'Einträge'}, im neuen Stand ${daten.buchungen.length}.`, 'Ersetzen')) return false;
    daten.einstellungen = { ...daten.einstellungen, ...alt.einstellungen };
  }
  try {
    if (alt) localStorage.setItem(`${SCHLUESSEL}.vorher`, JSON.stringify(alt));
    speichern(daten);
  } catch { melde('Speichern hat nicht geklappt. Ist der Gerätespeicher voll?'); return false; }
  setze(daten);
  merkeAenderung();
  merkeZumSichern(daten);
  setzeDesign();
  location.hash = '#/start';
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

// ---------- Automatische Online-Sicherung

export function sicherungsText() {
  const s = sicherungsStand();
  if (!s) return '';
  const wann = s.zeit && new Date(s.zeit);
  return [s.fehler ?? (s.offen ? 'Neues wird gleich gesichert.' : 'Alles gesichert.'), wann ? `Zuletzt am ${tagKurz(alsTag(wann))} um ${uhrzeit(wann)} Uhr.` : ''].filter(Boolean).join(' ');
}
function sicherungsFormular() {
  const s = sicherungsStand();
  if (s && zustand.daten) {
    return gruppe('Automatische Sicherung', null, neu('p', { class: 'hinweis' }, `Flinis sichert von selbst nach «${s.projekt}», kurz nach jeder Änderung und beim Schliessen.`), neu('p', { class: s.fehler ? 'fehler' : 'hinweis', id: 'sicherung-stand', role: 'status' }, sicherungsText()),
      neu('button', { class: 'knopf rot', onclick: async () => { if (await frage('Die automatische Sicherung ausschalten? Was schon gesichert ist, bleibt bei GitHub.', 'Ausschalten')) { schalteAus(); document.dispatchEvent(new Event('neu-zeichnen')); } } }, 'Sicherung ausschalten'));
  }
  const projekt = roh('s-projekt', { placeholder: 'name/projekt' });
  const schluessel = roh('s-schluessel', { type: 'password', placeholder: 'github_pat_…' });
  const fehler = neu('p', { class: 'fehler', role: 'alert' });
  const knopf = neu('button', { type: 'submit', class: 'knopf voll' }, zustand.daten ? 'Einschalten' : 'Sicherung suchen');
  return neu('form', { novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const p = projekt.value.trim().replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, '');
    const k = schluessel.value.trim();
    fehler.textContent = '';
    if (!/^[\w.-]+\/[\w.-]+$/.test(p)) { fehler.textContent = 'Gib das Projekt so ein: name/projekt.'; projekt.focus(); return; }
    if (!/^[\w-]{20,}$/.test(k)) { fehler.textContent = 'Füge den ganzen Zugangsschlüssel ein.'; schluessel.focus(); return; }
    knopf.disabled = true;
    try {
      const [letzte] = await pruefeZugang(p, k);
      if (letzte && (!zustand.daten || await frage(`Dort liegt schon die Sicherung «${letzte}». Willst du sie hierher holen?`, 'Hierher holen', 'Nein, neu sichern'))) {
        const text = await holeSicherung(p, k, letzte);
        if (await uebernimm(() => entpacke(text))) merkeZugang(p, k);
        return;
      }
      if (!zustand.daten) { fehler.textContent = 'In diesem Projekt liegt noch keine Sicherung.'; return; }
      const problem = await schalteEin(p, k, zustand.daten);
      if (problem) { schalteAus(); fehler.textContent = problem; return; }
      document.dispatchEvent(new Event('neu-zeichnen'));
      melde('Eingeschaltet und zum ersten Mal gesichert.');
    } catch (f) { fehler.textContent = f.message; } finally { knopf.disabled = false; }
  } }, gruppe(zustand.daten ? 'Automatische Sicherung' : 'Online-Sicherung zurückholen', null, zustand.daten && neu('p', { class: 'hinweis' }, 'Flinis legt von selbst eine Kopie in dein eigenes, privates GitHub-Projekt. Deine Zahlen liegen dann auch dort.'),
    eingabe('Privates GitHub-Projekt', projekt), eingabe('Zugangsschlüssel', schluessel), fehler, knopf));
}

export function zeigeWillkommen() {
  $('feld').replaceChildren(neu('h1', {}, 'Flinis'), neu('p', {}, 'Noch kein Plan auf diesem Gerät.'));
  $('inhalt').replaceChildren(neu('div', { class: 'kachel' }, neu('p', {}, 'Stell dir deinen Finanzplan aus Bausteinen zusammen. Er bleibt auf diesem Gerät.'), neu('button', { class: 'knopf voll', onclick: zeigeNeuerPlan }, 'Selbst zusammenstellen')), neu('div', { class: 'kachel' }, neu('p', {}, 'Hast du schon einen Plan? Dann hol ihn mit deinem Link oder aus einer Datei.'), linkFormular(), dateiWahl(), neu('button', { class: 'knopf', onclick: () => zeigeBlatt('Online-Sicherung', sicherungsFormular()) }, 'Aus der Online-Sicherung holen'), neu('a', { class: 'knopf', href: './?beispiel' }, 'Beispiel mit erfundenen Zahlen'), neu('a', { class: 'knopf', href: '#/infos' }, 'Infos und Anleitung')));
}

// ---------- Einstellungen

const sichereDatei = () => gibDatei(new File([JSON.stringify(zustand.daten, null, 1)], `flinis-${heute()}.json`, { type: 'application/json' }));
// Auf dem Handy über «Teilen», sonst als Download
export async function gibDatei(datei) {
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
  const ordner = roh('ordner', { value: o.ordner ?? 'Flinis' });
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
    const ja = await frage(`Ist in Obsidian die Notiz «${notizName(zustand.daten)}» erschienen?`, 'Ja', 'Nein');
    if (ja) stelleEin((x) => { x.obsidian.verbunden = true; });
    document.dispatchEvent(new Event('neu-zeichnen'));
    melde(ja ? 'Verbunden. Neues schickst du mit «Senden» auf der Übersicht.' : 'Nicht verbunden. Prüfe den Namen des Vaults.');
  } },
  neu('p', { class: 'hinweis' }, o.verbunden
    ? `Die Einträge bleiben auf diesem Gerät gespeichert. «Senden» auf der Übersicht bringt alles auf einmal in die Notiz «${notizName(zustand.daten)}». ${wann ? `Zuletzt am ${tagKurz(alsTag(wann))} um ${uhrzeit(wann)} Uhr übergeben.` : ''}${offen ? ` Offen: ${offen}.` : ''}`
    : `Die App schreibt alles in die Notiz «${notizName(zustand.daten)}», sobald du auf der Übersicht «Senden» antippst.`),
  eingabe('Name des Vaults', vault), eingabe('Ordner im Vault', ordner), fehler,
  o.verbunden && neu('button', { class: 'knopf', onclick: () => sende(zustand.daten) }, 'Jetzt an Obsidian senden'),
  neu('button', { type: 'submit', class: 'knopf voll' }, o.verbunden ? 'Neu verbinden' : 'Verbinden und testen'),
  neu('p', { class: 'hinweis' }, 'Der Name muss genau stimmen. Es geht auch die Vault-ID aus der Liste der Vaults in Obsidian.')));
}

export function zeigeEinstellungen() {
  const design = neu('select', { id: 'design', onchange: (e) => { if (stelleEin((x) => { x.design = e.target.value; })) setzeDesign(); } }, [['auto', 'Wie das Gerät'], ['hell', 'Hell'], ['dunkel', 'Dunkel']].map(([w, t]) => neu('option', { value: w, selected: w === (zustand.daten.einstellungen.design ?? 'auto') }, t)));
  kopf('Einstellungen', '', '#/start', 'Übersicht');
  $('inhalt').replaceChildren(...[imBeispiel ? gruppe('Obsidian', null, neu('p', { class: 'hinweis' }, 'In der richtigen App verbindest du hier deinen Vault. Danach bringt «Senden» auf der Übersicht alle Einträge auf einmal in die Notiz. Im Beispiel ist das ausgeschaltet.')) : obsidianFormular(),
    !imBeispiel && sicherungsFormular(),
    gruppe('Plan', null, buch(zeile('Annahmen', 'Lohn, Raten, Zinsen und Startwerte', 'Ändern', null, () => { location.hash = '#/annahmen'; }))),
    gruppe('Aussehen', null, eingabe('Hell oder dunkel', design)),
    gruppe('Notizen', null, buch(zeile('So sieht die Notiz in Obsidian aus', null, 'Ansehen', null, () => { location.hash = '#/notiz'; }), zeile('Infos und Anleitung', 'Auch für deinen Ordner in Obsidian', 'Ansehen', null, () => { location.hash = '#/infos'; }))),
    !imBeispiel && gruppe('Sichern und zurückholen', null, neu('button', { class: 'knopf', onclick: sichereDatei }, 'Als Datei sichern'), dateiWahl(), linkFormular()),
    neu('p', { class: 'hinweis', id: 'offline' }, zustand.offline ?? '')].filter(Boolean));
}

// ---------- Annahmen

const zeigeWert = (a) => (a.art === 'prozent' ? `${franken(a.wert * 100)} %` : franken(a.wert));
export function annahmeBlatt(a) {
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
  kopf('Annahmen', 'Tippe auf einen Wert, um ihn zu ändern. Alle Monate rechnen sich neu.', '#/einstellungen', 'Einstellungen');
  $('inhalt').replaceChildren(neu('div', { class: 'gruppe' }, buch(...zustand.daten.plan.annahmen.map((a) => zeile(a.name, a.hinweis, zeigeWert(a), null, () => annahmeBlatt(a))))));
}

// ---------- Notizen als Seite. Versteht nur, was notiz.js und infos.js schreiben.

// Fetter Text und Adressen
const fett = (text) => text.split('**').flatMap((t, i) => (i % 2 ? [neu('b', {}, t)] : t.split(/(https:\/\/\S+)/).map((x, j) => (j % 2 ? neu('a', { href: x, target: '_blank', rel: 'noopener' }, x.replace('https://', '')) : x))));
const alsSeite = (text) => neu('article', { class: 'kachel notiz' }, text.split(/\n{2,}/).filter((b) => b.trim()).map((block) => {
    const z = block.trim().split('\n');
    if (z[0].startsWith('### ')) return neu('h3', {}, z[0].slice(4));
    if (z[0].startsWith('## ')) return neu('h2', {}, z[0].slice(3));
    if (z[0].startsWith('> ')) return neu('p', { class: 'hinweis' }, z[0].replace(/^> (\[!info\] )?/, ''));
    if (z[0].startsWith('|')) {
      const zellen = (x) => x.slice(1, -1).split('|').map((t) => t.trim());
      return neu('div', { class: 'quer', tabindex: '0' }, neu('table', {}, neu('thead', {}, neu('tr', {}, zellen(z[0]).map((t) => neu('th', {}, t)))), neu('tbody', {}, z.slice(2).map((x) => neu('tr', {}, zellen(x).map((t) => neu('td', {}, fett(t))))))));
    }
    if (z[0].startsWith('- ')) return neu('ul', {}, z.map((x) => neu('li', {}, fett(x.slice(2)))));
    if (z[0].startsWith('1. ')) return neu('ol', {}, z.map((x) => neu('li', {}, fett(x.replace(/^\d+\. /, '')))));
    return neu('p', {}, fett(block.replace(/```(text)?/g, '').trim()));
  }));
const ohneKopf = (text) => text.split('---\n').slice(2).join('---\n');
export function zeigeNotiz() {
  kopf(notizName(zustand.daten), 'So steht die Notiz nach dem nächsten «Senden» in Obsidian.', '#/einstellungen', 'Einstellungen');
  $('inhalt').replaceChildren(alsSeite(ohneKopf(notizText(zustand.daten, '(hier steht der Link zum Zurückholen)', zustand.tag ? new Date(`${zustand.tag}T12:00`) : new Date()))));
}

// ---------- Infos zur App. Auch ohne eigenen Plan zu öffnen.

export function zeigeInfos() {
  const o = zustand.daten?.einstellungen.obsidian;
  kopf(INFO_NAME, 'Alles Wichtige an einem Ort', '#/start', zustand.daten ? 'Übersicht' : 'Zurück');
  $('inhalt').replaceChildren(...[
    !imBeispiel && (o?.verbunden
      ? neu('button', { class: 'knopf voll', onclick: async () => { melde(await sendeInfos(zustand.daten) ? `«${INFO_NAME}» liegt jetzt in Obsidian.` : 'Obsidian ging nicht auf. Ist die App auf diesem Gerät installiert?'); } }, 'In Obsidian ablegen')
      : neu('p', { class: 'hinweis' }, 'Sobald Obsidian verbunden ist, kannst du diese Infos hier in deinen Ordner legen.')),
    alsSeite(ohneKopf(INFOS))].filter(Boolean));
}
