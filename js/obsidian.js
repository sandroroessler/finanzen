// Verbindung zu Obsidian. Auf «Senden» öffnet die App Obsidian und lässt die eigene Notiz neu schreiben.
// Eine Web-App darf auf dem iPhone nichts im Hintergrund an andere Apps schicken. Darum sammelt sie die Änderungen, statt bei jeder zu wechseln.
import { ANFANG, packe } from './uebernahme.js';
import { notizText, notizAdresse, notizName } from './notiz.js';
import { INFOS, INFO_NAME } from './infos.js';

const MERKER = 'finanzen.obsidian';
const LANG = 30000; // längere Notizen gehen über die Zwischenablage, sonst wird die Adresse zu lang

const lies = () => { try { return JSON.parse(localStorage.getItem(MERKER)) ?? {}; } catch { return {}; } };
const schreibe = (x) => { try { localStorage.setItem(MERKER, JSON.stringify(x)); } catch { /* nur ein Merker */ } };

export const stand = () => { const { nr = 0, gesendet = 0, zeit = null } = lies(); return { offen: nr - gesendet, zeit }; };
export const merkeAenderung = () => { const x = lies(); schreibe({ ...x, nr: (x.nr ?? 0) + 1 }); };

const textVon = async (daten) => notizText(daten, `${location.origin}${location.pathname}${ANFANG}${await packe(daten)}`);
let laenge = 0;

function oeffne(adresse) {
  const link = document.createElement('a');
  link.href = adresse;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
}

// Übergeben gilt erst, wenn die App wirklich in den Hintergrund ging
function beobachte() {
  const { nr = 0 } = lies();
  return new Promise((fertig) => {
    const schluss = (ging) => {
      document.removeEventListener('visibilitychange', weg);
      removeEventListener('blur', weg);
      clearTimeout(uhr);
      if (ging) { schreibe({ ...lies(), gesendet: nr, zeit: new Date().toISOString() }); }
      document.dispatchEvent(new Event('obsidian-stand'));
      fertig(ging);
    };
    const weg = (e) => { if (e.type === 'blur' || document.hidden) schluss(true); };
    document.addEventListener('visibilitychange', weg);
    addEventListener('blur', weg);
    const uhr = setTimeout(() => schluss(false), 4000);
  });
}

// «immer» auch dann, wenn die Verbindung noch nicht bestätigt ist (zum Testen)
export async function sende(daten, immer = false) {
  const { obsidian } = daten.einstellungen;
  if (!obsidian?.vault || !(obsidian.verbunden || immer)) return false;
  try {
    const text = textVon(daten);
    // Die Zwischenablage muss noch im selben Antippen beginnen, der Inhalt darf nachkommen
    const kopiert = laenge > LANG * 0.8
      ? navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((t) => new Blob([t], { type: 'text/plain' })) })]).then(() => true, () => false)
      : Promise.resolve(false);
    const t = await text;
    const ok = await kopiert;
    laenge = encodeURIComponent(t).length;
    const ging = beobachte();
    oeffne(notizAdresse(obsidian, notizName(daten), ok ? null : t));
    return await ging;
  } catch (fehler) {
    console.error(fehler);
    document.dispatchEvent(new Event('obsidian-stand'));
    return false;
  }
}
// Die Infos zur App als eigene Notiz im gleichen Ordner. Ändert nichts daran, was von den Einträgen noch offen ist.
export async function sendeInfos({ einstellungen: { obsidian } }) {
  if (!obsidian?.verbunden) return false;
  const ging = new Promise((fertig) => {
    const schluss = (ja) => { document.removeEventListener('visibilitychange', weg); removeEventListener('blur', weg); clearTimeout(uhr); fertig(ja); };
    const weg = (e) => { if (e.type === 'blur' || document.hidden) schluss(true); };
    document.addEventListener('visibilitychange', weg);
    addEventListener('blur', weg);
    const uhr = setTimeout(() => schluss(false), 4000);
  });
  oeffne(notizAdresse(obsidian, INFO_NAME, INFOS));
  return ging;
}

// Länge schon beim Start kennen, damit der erste Eintrag den richtigen Weg nimmt
export const bereiteVor = async (daten) => { try { laenge = encodeURIComponent(await textVon(daten)).length; } catch { /* dann ohne */ } };

export const zurueck = () => new Promise((fertig) => {
  const f = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', f); removeEventListener('focus', f); setTimeout(fertig, 300); };
  document.addEventListener('visibilitychange', f);
  addEventListener('focus', f);
});
