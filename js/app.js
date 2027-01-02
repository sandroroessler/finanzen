// Start der App und Wechsel zwischen den Seiten
import { $, zustand, setze, melde, setzeDesign, imBeispiel } from './basis.js';
import { beginneAuftakt } from './auftakt.js';
import { rechne } from './rechnen.js';
import { ANFANG } from './uebernahme.js';
import { bereiteVor } from './obsidian.js';
import { merkeZumSichern, richteSicherungEin } from './sicherung.js';
import { zeigeStart } from './start.js';
import { zeigeSuche } from './suche.js';
import { zeigeEintragen } from './eintragen.js';
import { zeigeBausteine, zeigeBaustein } from './baukasten.js';
import { symbol } from './symbole.js';
import { zeigeMonat, zeigeSchulden, zeigeSparen, zeigeJahr } from './seiten.js';
import { zeigeEinstellungen, zeigeAnnahmen, zeigeNotiz, zeigeInfos, sicherungsText, zeigeWillkommen, uebernimmLink } from './einstellungen.js';

const SEITEN = { start: zeigeStart, monat: zeigeMonat, schulden: zeigeSchulden, sparen: zeigeSparen, jahr: zeigeJahr, einstellungen: zeigeEinstellungen, annahmen: zeigeAnnahmen, notiz: zeigeNotiz, bausteine: zeigeBausteine, suche: zeigeSuche, infos: zeigeInfos };
let vorher = null;

function zeichne() {
  const [, name = 'start', id] = location.hash.split('/');
  const seite = (zustand.daten || name === 'infos') && Object.hasOwn(SEITEN, name) ? name : 'start';
  document.body.dataset.seite = seite;
  $('nav').hidden = !zustand.daten;
  if (['schulden', 'sparen'].includes(seite)) $('nav-konten').href = `#/${seite}`;
  for (const a of document.querySelectorAll('#nav a')) {
    if (a.hash === `#/${seite}` || (['einstellungen', 'annahmen', 'notiz', 'jahr', 'suche', 'infos'].includes(seite) && a.hash === '#/start')) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (zustand.daten || seite === 'infos') SEITEN[seite](id); else zeigeWillkommen();
  setzeDesign();
  if (vorher !== null && vorher !== seite) { scrollTo(0, 0); $('inhalt').focus({ preventScroll: true }); }
  vorher = seite;
}

async function richteOfflineEin() {
  const sage = (t) => { zustand.offline = t; if ($('offline')) $('offline').textContent = t; };
  if (location.hostname === 'localhost' && !new URLSearchParams(location.search).has('offline')) { sage('Vorschau, ohne Offline-Speicher.'); return; }
  if (!('serviceWorker' in navigator)) { sage('Offline geht nur über eine https-Adresse.'); return; }
  try {
    if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => melde('Neue Fassung geladen. Sie erscheint beim nächsten Öffnen.'), { once: true });
    const r = await navigator.serviceWorker.register('sw.js');
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
    (await navigator.serviceWorker.ready).active?.postMessage('leser');
    const fassung = Math.max(...(await caches.keys()).map((k) => Number(k.match(/^finanzen-v(\d+)$/)?.[1] ?? 0)));
    sage(`Läuft auch ohne Internet. Fassung ${fassung}.`);
  } catch { sage('Der Offline-Betrieb liess sich nicht einrichten. Öffne die App nochmals mit Internet.'); }
  navigator.storage?.persist?.().catch(() => {});
}

async function ladeBeispiel() {
  const [daten, mehr] = await Promise.all(['beispiel', 'beispiel-eintraege'].map(async (d) => (await fetch(`data/${d}.json`)).json()));
  zustand.tag = mehr.tag;
  const fuege = (monat, posten, betrag, datum, notiz = '') => daten.buchungen.push({ id: `bsp${daten.buchungen.length}`, monat, posten, betrag, datum, notiz });
  for (const [nr, datum] of Object.entries(mehr.wieGeplant)) {
    for (const p of Object.values(rechne(daten).monate[nr - 1].posten)) {
      if (!p.frei && p.plan > 0 && !(Number(nr) === 2 && mehr.offen.includes(p.id))) fuege(Number(nr), p.id, p.plan, datum);
    }
  }
  for (const x of mehr.eintraege) fuege(...x);
  setze(daten);
}

const beendeAuftakt = beginneAuftakt();

// Auf dem iPhone liegt die Tastatur über der Seite. Oft schiebt das iPhone zusätzlich die ganze Seite nach oben (offsetTop).
// Das Blatt rückt nur um das, was dann noch verdeckt ist, und wird höchstens so hoch wie der sichtbare Teil.
function folgeTastatur() {
  const sicht = window.visualViewport;
  if (!sicht) return;
  const wurzel = document.documentElement;
  const passeAn = () => {
    const offen = sicht.scale < 1.05 && innerHeight - sicht.height > 140;
    wurzel.classList.toggle('tastatur', offen);
    wurzel.style.setProperty('--tastatur', `${offen ? Math.max(0, Math.round(innerHeight - sicht.height - sicht.offsetTop)) : 0}px`);
    if (offen) wurzel.style.setProperty('--sicht', `${Math.round(sicht.height)}px`); else wurzel.style.removeProperty('--sicht');
    // Das Feld, in dem man schreibt, muss zu sehen sein
    const [blatt, feld] = [$('blatt'), document.activeElement];
    if (!offen || !blatt.open || !blatt.contains(feld) || feld === blatt) return;
    const [b, f] = [blatt.getBoundingClientRect(), feld.getBoundingClientRect()];
    if (f.top < b.top + 40 || f.bottom > b.bottom - 90) blatt.scrollTop += f.top - b.top - (b.height - f.height) / 2;
  };
  sicht.addEventListener('resize', passeAn);
  sicht.addEventListener('scroll', passeAn);
}

async function start() {
  if (imBeispiel) await ladeBeispiel();
  for (const e of document.querySelectorAll('[data-symbol]')) e.prepend(symbol(e.dataset.symbol));
  $('plus').addEventListener('click', () => zeigeEintragen());
  const nimmLink = () => {
    if (!location.hash.startsWith(ANFANG)) return null;
    const link = location.hash;
    history.replaceState(null, '', '#/start');
    return link;
  };
  const link = nimmLink();
  folgeTastatur();
  history.scrollRestoration = 'manual';
  zeichne();
  addEventListener('hashchange', () => { const l = nimmLink(); $('blatt').close(); zeichne(); if (l) uebernimmLink(l); });
  document.addEventListener('neu-zeichnen', zeichne);
  document.addEventListener('baustein', (e) => zeigeBaustein(e.detail));
  document.addEventListener('sicherung-stand', () => { if ($('sicherung-stand')) $('sicherung-stand').textContent = sicherungsText(); else if (document.body.dataset.seite === 'start' && !$('blatt').open) zeichne(); });
  document.addEventListener('obsidian-stand', () => { if (!$('blatt').open && document.body.dataset.seite !== 'einstellungen') zeichne(); });
  // Nach Mitternacht oder am Lohntag stimmt der alte Stand nicht mehr
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('blatt').open && !['einstellungen'].includes(document.body.dataset.seite)) zeichne(); });
  $('blatt').addEventListener('click', (e) => { if (e.target === $('blatt')) $('blatt').close(); });
  await beendeAuftakt();
  if (link) await uebernimmLink(link);
  if (!imBeispiel) richteSicherungEin();
  if (zustand.daten && !imBeispiel) { bereiteVor(zustand.daten); merkeZumSichern(zustand.daten, false); }
  if (!('beispiel' in document.documentElement.dataset)) richteOfflineEin();
}
start().catch((f) => { console.error(f); beendeAuftakt(); melde('Etwas ist schiefgelaufen. Öffne die App nochmals.'); });
