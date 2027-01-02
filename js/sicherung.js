// Automatische Online-Sicherung in ein eigenes, privates GitHub-Projekt.
// Gesichert wird die Notiz aus notiz.js. Sie enthält am Schluss den Link zum Zurückholen, also alles.
// Der Zugangsschlüssel liegt getrennt von den Daten. So landet er nie in einem Link, einer Datei oder in Obsidian.
import { ANFANG, packe } from './uebernahme.js';
import { notizName, notizText } from './notiz.js';

const MERKER = 'finanzen.sicherung';
const API = 'https://api.github.com';
const PAUSE = 15000; // erst sichern, wenn eine Weile nichts mehr kommt
const KEEPALIVE = 60000; // mehr nimmt der Browser beim Schliessen nicht an

const lies = () => { try { return JSON.parse(localStorage.getItem(MERKER)); } catch { return null; } };
const schreibe = (x) => { try { if (x) localStorage.setItem(MERKER, JSON.stringify(x)); else localStorage.removeItem(MERKER); } catch { /* beim nächsten Mal */ } };
const merke = (x) => { const alt = lies(); if (alt) schreibe({ ...alt, ...x }); document.dispatchEvent(new Event('sicherung-stand')); };

// → null oder { projekt, zeit, offen, fehler }
export const sicherungsStand = () => { const x = lies(); return x && { projekt: x.projekt, zeit: x.zeit ?? null, offen: Boolean(x.offen), fehler: x.fehler ?? null }; };
export const schalteAus = () => { clearTimeout(uhr); bereit = null; schreibe(null); };

const ordner = 'Flinis';
const pfad = (name) => [ordner, `${name}.md`].map(encodeURIComponent).join('/');
const frage = (x, weg, rest = {}) => fetch(`${API}/repos/${x.projekt}${weg}`, { cache: 'no-store', ...rest, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${x.schluessel}`, ...rest.headers } });
const alsBase64 = (text) => { let s = ''; for (const b of new TextEncoder().encode(text)) s += String.fromCharCode(b); return btoa(s); };
const GRUND = { 401: 'Der Zugangsschlüssel stimmt nicht oder ist abgelaufen.', 403: 'Der Zugangsschlüssel darf in dieses Projekt nicht schreiben.', 404: 'Dieses Projekt gibt es nicht, oder der Schlüssel gilt nicht dafür.' };
const grund = (status) => GRUND[status] ?? `GitHub hat nicht angenommen (${status}).`;

let uhr;
let bereit = null; // fertig gepackter Inhalt. Beim Schliessen bleibt keine Zeit zum Packen.
let laeuft = null;

async function bereite(daten) {
  const text = notizText(daten, `${location.origin}${location.pathname}${ANFANG}${await packe(daten)}`);
  return { name: notizName(daten), inhalt: alsBase64(text) };
}

// Nach jeder Änderung und beim Start
export async function merkeZumSichern(daten, geaendert = true) {
  if (!lies()) return;
  if (geaendert) merke({ offen: true });
  const b = await bereite(daten);
  bereit = b;
  clearTimeout(uhr);
  if (lies()?.offen) uhr = setTimeout(sichere, geaendert ? PAUSE : 1000);
}

async function schicke(x, b, schliesst) {
  const sende = (sha) => {
    const body = JSON.stringify({ message: 'Sicherung aus Flinis', content: b.inhalt, ...(sha && { sha }) });
    return frage(x, `/contents/${pfad(b.name)}`, { method: 'PUT', body, keepalive: schliesst && body.length < KEEPALIVE });
  };
  let a = await sende(x.sha?.[b.name]);
  // Der gemerkte Stand ist veraltet, zum Beispiel weil die letzte Antwort beim Schliessen verloren ging
  if (a.status === 409 || a.status === 422) {
    const da = await frage(x, `/contents/${pfad(b.name)}`);
    a = await sende(da.ok ? (await da.json()).sha : undefined);
  }
  return a;
}

export function sichere(schliesst = false) {
  const x = lies();
  if (!x?.offen || !bereit || laeuft) return laeuft ?? Promise.resolve(false);
  clearTimeout(uhr);
  const b = bereit;
  laeuft = (async () => {
    try {
      const a = await schicke(x, b, schliesst === true);
      if (!a.ok) { merke({ fehler: grund(a.status) }); return false; }
      const { content } = await a.json();
      merke({ sha: { ...lies()?.sha, [b.name]: content.sha }, zeit: new Date().toISOString(), fehler: null, offen: bereit !== b });
      return true;
    } catch { return false; /* kein Internet: bleibt offen und geht beim nächsten Mal */ } finally {
      laeuft = null;
      if (bereit !== b && lies()?.offen) { clearTimeout(uhr); uhr = setTimeout(sichere, PAUSE); }
    }
  })();
  return laeuft;
}

export function richteSicherungEin() {
  document.addEventListener('visibilitychange', () => { if (document.hidden) sichere(true); });
  addEventListener('pagehide', () => sichere(true));
  addEventListener('online', () => sichere());
}

// ---------- Einrichten und zurückholen

// Prüft Projekt und Schlüssel. Ein öffentliches Projekt wird abgelehnt. → Namen der vorhandenen Sicherungen, neueste zuerst
export async function pruefeZugang(projekt, schluessel) {
  const x = { projekt, schluessel };
  let a;
  try { a = await frage(x, ''); } catch { throw new Error('Keine Verbindung zu GitHub. Hast du Internet?'); }
  if (!a.ok) throw new Error(grund(a.status));
  const p = await a.json();
  if (p.private !== true) throw new Error('Dieses Projekt ist öffentlich. Nimm ein privates, sonst kann jeder deine Zahlen lesen.');
  const liste = await frage(x, `/contents/${ordner}`);
  if (!liste.ok && liste.status !== 404) throw new Error(grund(liste.status));
  return liste.ok ? (await liste.json()).map((d) => d.name).filter((n) => /^Flinis \d{4}\.md$/.test(n)).map((n) => n.slice(0, -3)).sort().reverse() : [];
}
export async function schalteEin(projekt, schluessel, daten) {
  schreibe({ projekt, schluessel, offen: true });
  bereit = await bereite(daten);
  if (await sichere()) return null;
  return lies()?.fehler ?? 'Keine Verbindung zu GitHub. Hast du Internet?';
}
// Nach dem Zurückholen: gleicher Stand hier und dort
export const merkeZugang = (projekt, schluessel) => schreibe({ projekt, schluessel, offen: false });
export async function holeSicherung(projekt, schluessel, name) {
  const a = await frage({ projekt, schluessel }, `/contents/${pfad(name)}`, { headers: { Accept: 'application/vnd.github.raw+json' } });
  if (!a.ok) throw new Error(grund(a.status));
  return a.text();
}
