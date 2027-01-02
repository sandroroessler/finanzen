// Gemeinsames: Zustand, Speichern, Bausteine und Meldungen
import { laden, speichern } from './speicher.js';
import { rechne, periodeVon } from './rechnen.js';
import { alsTag } from './format.js';
import { bereiteVor, merkeAenderung } from './obsidian.js';
import { merkeZumSichern } from './sicherung.js';

export const $ = (id) => document.getElementById(id);
export const imBeispiel = new URLSearchParams(location.search).has('beispiel') || 'beispiel' in document.documentElement.dataset;
// Auf dem Home-Bildschirm soll das Beispiel das Beispiel bleiben. Darum hat es einen eigenen Namen und eine eigene Startadresse.
if (imBeispiel && !('beispiel' in document.documentElement.dataset)) {
  document.title = 'Flinis Beispiel';
  document.querySelector('link[rel="manifest"]').href = 'beispiel.webmanifest';
  document.querySelector('meta[name="apple-mobile-web-app-title"]').content = 'Flinis Beispiel';
}
export const zustand = { daten: null, sicht: null };
// Das Beispiel spielt an einem festen Tag, damit schon Einträge da sind
export const heute = () => zustand.tag ?? alsTag();
export const jetztNr = () => periodeVon(heute(), zustand.daten.plan);

export function setze(daten) {
  zustand.daten = daten;
  zustand.sicht = daten && rechne(daten);
}
if (!imBeispiel) setze(laden());

// neu('button', { class: 'knopf', onclick }, 'Text', anderesElement …)
export function neu(tag, eigenschaften = {}, ...kinder) {
  const e = document.createElement(tag);
  if (tag === 'button') e.type = 'button';
  for (const [k, w] of Object.entries(eigenschaften ?? {})) {
    if (w === undefined || w === null || w === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), w);
    else e.setAttribute(k, w === true ? '' : w);
  }
  e.append(...kinder.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}
// Eigene Rückfrage statt confirm(): Das Antippen zählt danach noch, um Obsidian zu öffnen
export function frage(text, ja, nein = 'Abbrechen') {
  return new Promise((fertig) => {
    let antwort = false;
    const d = neu('dialog', { class: 'frage', 'aria-label': text, onclose: () => { d.remove(); fertig(antwort); } },
      neu('p', {}, text),
      neu('div', { class: 'zwei' }, neu('button', { class: 'knopf', onclick: () => d.close() }, nein), neu('button', { class: 'knopf voll', onclick: () => { antwort = true; d.close(); } }, ja)));
    document.body.append(d);
    d.showModal();
  });
}

let uhr;
export function melde(text) {
  $('meldung').textContent = text;
  clearTimeout(uhr);
  uhr = setTimeout(() => { $('meldung').textContent = ''; }, 4000);
}

// Erst speichern, dann anzeigen. Obsidian geht dabei nie auf, das passiert nur über «Senden».
export function aendere(aenderung, text) {
  const daten = structuredClone(zustand.daten);
  aenderung(daten);
  try {
    if (!imBeispiel) speichern(daten);
  } catch {
    melde('Speichern hat nicht geklappt. Ist der Gerätespeicher voll?');
    return false;
  }
  setze(daten);
  if (!imBeispiel) { merkeAenderung(); bereiteVor(daten); merkeZumSichern(daten); }
  document.dispatchEvent(new Event('neu-zeichnen'));
  melde(imBeispiel ? `${text}. Im Beispiel wird nichts gespeichert.` : text);
  return true;
}

// Einstellungen ändern, ohne Obsidian zu öffnen
export function stelleEin(aenderung) {
  const daten = structuredClone(zustand.daten);
  aenderung(daten.einstellungen);
  try { if (!imBeispiel) speichern(daten); } catch { melde('Speichern hat nicht geklappt.'); return false; }
  setze(daten);
  return true;
}

const dunkel = matchMedia('(prefers-color-scheme: dark)');
export function setzeDesign() {
  const wahl = zustand.daten?.einstellungen.design ?? 'auto';
  document.documentElement.dataset.design = wahl === 'auto' ? ((document.documentElement.dataset.theme ?? (dunkel.matches ? 'dark' : 'light')) === 'dark' ? 'dunkel' : 'hell') : wahl;
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.body).backgroundColor;
}
dunkel.addEventListener('change', setzeDesign);
