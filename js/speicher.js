// Speichert alles nur auf diesem Gerät (localStorage). Es gibt keinen Server.
export const SCHLUESSEL = 'finanzen.daten.v1';

const wirf = (grund) => { throw new Error(grund); };
const zahl = (x) => typeof x === 'number' && Number.isFinite(x);

// Prüft Daten aus Speicher, Link oder Datei. Wirft einen Fehler, statt halb Kaputtes zu übernehmen.
export function pruefe(d) {
  if (d?.version !== 1 || !Array.isArray(d.buchungen)) wirf('Unbekanntes Format');
  const p = d.plan;
  for (const f of ['annahmen', 'gruppen', 'schulden', 'steuern', 'konten']) if (!Array.isArray(p?.[f])) wirf(`Im Plan fehlt ${f}`);
  if (!zahl(p.jahr) || !zahl(p.lohntag) || !Array.isArray(p.uebergang?.posten)) wirf('Plan unvollständig');
  const annahmen = new Set(p.annahmen.map((a) => (zahl(a.wert) ? a.id : wirf('Annahme ohne Zahl'))));
  const posten = new Set([...p.uebergang.posten, ...p.gruppen.flatMap((g) => g.posten)].map((x) => x.id));
  const kennt = (id) => annahmen.has(id) || wirf(`Annahme fehlt: ${id}`);
  for (const { regel: r } of p.gruppen.flatMap((g) => g.posten)) {
    for (const id of [r.annahme, r.budget].filter(Boolean)) kennt(id);
    if (r.art === 'monate') Object.values(r.monate).forEach((m) => kennt(m.annahme));
    if (r.art === 'ueberschuss') [r.standard, ...Object.values(r.monate ?? {})].flat().forEach(kennt);
  }
  for (const s of p.schulden) { kennt(s.start); kennt(s.zins); }
  for (const s of p.steuern) kennt(s.start);
  for (const x of [...p.schulden, ...p.steuern, ...p.konten.map((k) => k.ein)]) if (!posten.has(x.posten)) wirf('Posten fehlt');
  for (const b of d.buchungen) {
    if (!zahl(b.betrag) || !Number.isInteger(b.monat) || b.monat < 0 || b.monat > 12 || !posten.has(b.posten) || !/^\d{4}-\d\d-\d\d$/.test(b.datum)) wirf('Buchung unlesbar');
  }
  return { ...d, einstellungen: d.einstellungen ?? {} };
}

export function laden(ablage = localStorage) {
  const roh = ablage.getItem(SCHLUESSEL);
  if (roh === null) return null;
  try {
    return pruefe(JSON.parse(roh));
  } catch {
    // Unlesbares nicht verlieren: Kopie behalten, bevor neu begonnen wird
    ablage.setItem(`${SCHLUESSEL}.defekt.${Date.now()}`, roh);
    return null;
  }
}

export const speichern = (daten, ablage = localStorage) => ablage.setItem(SCHLUESSEL, JSON.stringify(daten));
