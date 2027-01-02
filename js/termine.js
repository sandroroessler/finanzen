// Zahltage: An welchem Datum ist ein Posten fällig, was ist offen, und die Termine für den Kalender
import { periodeVon } from './rechnen.js';

export const gueltigerTag = (t) => Number.isInteger(t) && t >= 1 && t <= 31;

// Der Monat läuft von Lohn zu Lohn: Ein Tag vor dem Lohntag liegt schon im nächsten Kalendermonat. Der 31. wird in kurzen Monaten zum letzten Tag.
export function datumVon(nr, tag, { jahr, lohntag }) {
  const monat = tag >= lohntag ? nr - 1 : nr;
  const letzter = new Date(Date.UTC(jahr, monat + 1, 0)).getUTCDate();
  return new Date(Date.UTC(jahr, monat, Math.min(tag, letzter))).toISOString().slice(0, 10);
}
export const tageZwischen = (von, bis) => Math.round((Date.parse(bis) - Date.parse(von)) / 864e5);

const mitTag = (plan) => new Map(plan.gruppen.filter((g) => g.art !== 'ein').flatMap((g) => g.posten).filter((p) => !p.weg && !p.frei && gueltigerTag(p.tag)).map((p) => [p.id, p.tag]));
const termineIm = (nr, plan, sicht) => [...mitTag(plan)].map(([id, tag]) => ({ nr, posten: sicht.monate[nr - 1].posten[id], datum: datumVon(nr, tag, plan) })).filter((t) => t.posten.plan > 0 && t.posten.ist === null);
const nachDatum = (a, b) => a.datum.localeCompare(b.datum);

// Was jetzt offen ist. Vom Monat davor nur, wenn dort überhaupt etwas eingetragen wurde.
export function offeneTermine({ plan, buchungen }, sicht, heute) {
  const nr = Math.max(1, periodeVon(heute, plan));
  const davor = nr > 1 && buchungen.some((b) => b.monat === nr - 1) ? termineIm(nr - 1, plan, sicht) : [];
  return [...davor, ...termineIm(nr, plan, sicht)].sort(nachDatum).map((t) => ({ ...t, tage: tageZwischen(heute, t.datum) }));
}

const maskiere = (t) => t.replace(/[\\;,]/g, '\\$&').replace(/\s+/g, ' ');
// Zeilen dürfen im Kalenderformat höchstens 75 Bytes lang sein
const falte = (z) => { const teile = []; let t = ''; for (const c of z) { if (new TextEncoder().encode(t + c).length > 73) { teile.push(t); t = ''; } t += c; } return [...teile, t].join('\r\n '); };

// Ein wiederkehrender Termin pro Posten bis Ende Jahr, am Morgen mit Erinnerung. Ohne Beträge, denn der Kalender liegt oft in der Cloud.
export function kalender({ plan }, sicht, heute, stempel) {
  const proPosten = new Map();
  for (let nr = Math.max(1, periodeVon(heute, plan)); nr <= 12; nr++) {
    for (const t of termineIm(nr, plan, sicht)) if (t.datum >= heute) proPosten.set(t.posten.id, [...(proPosten.get(t.posten.id) ?? []), t]);
  }
  const ohne = (d) => d.replaceAll('-', '');
  const danach = (d) => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10);
  const tage = mitTag(plan);
  // In kurzen Monaten zählt der letzte Tag
  const regel = (tag, bis) => `RRULE:FREQ=MONTHLY;UNTIL=${ohne(bis)}${tag > 28 ? `;BYMONTHDAY=${[28, 29, 30, 31].filter((t) => t <= tag).join(',')};BYSETPOS=-1` : ''}`;
  const termine = [...proPosten].flatMap(([id, liste]) => {
    const jedenMonat = liste.length > 1 && liste.every((t, i) => t.nr === liste[0].nr + i);
    return (jedenMonat ? [liste] : liste.map((t) => [t])).map((reihe) => [{ id, ...reihe[0] }, reihe.length > 1 ? regel(tage.get(id), reihe.at(-1).datum) : null]);
  });
  const text = termine.flatMap(([t, r]) => ['BEGIN:VEVENT', `UID:${t.id}-${t.datum}@flinis`, `DTSTAMP:${stempel}`, `DTSTART;VALUE=DATE:${ohne(t.datum)}`, `DTEND;VALUE=DATE:${ohne(danach(t.datum))}`, ...(r ? [r] : []), `SUMMARY:${maskiere(t.posten.name)} bezahlen`, 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Zahltag', 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT']);
  return { anzahl: termine.length, text: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Flinis//Zahltage//DE', 'CALSCALE:GREGORIAN', ...text, 'END:VCALENDAR', ''].map(falte).join('\r\n') };
}
