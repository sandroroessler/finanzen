// Gemeinsames: Zustand, Speichern, Bausteine und Meldungen
import { laden, speichern } from './speicher.js';
import { rechne, periodeVon } from './rechnen.js';
import { alsTag } from './format.js';
import { merkeAenderung, sende } from './obsidian.js';

export const $ = (id) => document.getElementById(id);
export const imBeispiel = new URLSearchParams(location.search).has('beispiel');
export const zustand = { daten: null, sicht: null };
export const heute = () => alsTag();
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
  e.append(...kinder.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}
export function zeichen(pfad) {
  const e = neu('span', { 'aria-hidden': 'true' });
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  p.setAttribute('d', pfad);
  s.append(p);
  e.append(s);
  return e;
}

let uhr;
export function melde(text) {
  $('meldung').textContent = text;
  clearTimeout(uhr);
  uhr = setTimeout(() => { $('meldung').textContent = ''; }, 4000);
}

// Erst speichern, dann anzeigen, dann an Obsidian übergeben. Muss direkt aus einem Antippen heraus laufen.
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
  if (!imBeispiel) { merkeAenderung(); sende(daten); }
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
  document.documentElement.dataset.design = wahl === 'auto' ? (dunkel.matches ? 'dunkel' : 'hell') : wahl;
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.querySelector('.kopf')).backgroundColor;
}
dunkel.addEventListener('change', setzeDesign);
