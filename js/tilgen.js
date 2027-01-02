// Rechnet die Schulden über das Jahr hinaus weiter, bis alle bezahlt sind. Ohne Extra gilt genau der Plan.
import { rund } from './format.js';

const MAX = 720; // 60 Jahre
const istHypothek = (p) => p.katalog === 'Hypothek';

// nr: laufender Monat. Er bleibt, wie er ist, das Extra beginnt im Monat danach.
// → { monat, zins, fertig: [{ id, name, monat }], stand } oder null, wenn eine Schuld nie kleiner wird. Monat 13 ist der Januar danach.
export function tilge({ plan }, sicht, nr, { extra = 0, einmal = 0 } = {}) {
  const wert = (id) => plan.annahmen.find((a) => a.id === id)?.wert ?? 0;
  const posten = plan.gruppen.flatMap((g) => g.posten);
  const liste = plan.schulden.map((s, i) => ({ ...s, regel: posten.find((p) => p.id === s.posten).regel, reihe: posten.findIndex((p) => p.id === s.posten), satz: wert(s.zins), ab: s.ab ?? 1, offen: nr > 0 ? sicht.monate[nr - 1].schulden[i].ende : (s.ab ?? 1) > 1 ? 0 : rund(wert(s.start)) }))
    .filter((s) => !istHypothek(posten[s.reihe])).sort((a, b) => a.reihe - b.reihe);
  const nachZins = [...liste].sort((a, b) => b.satz - a.satz || a.offen - b.offen);
  const geplant = (t, id) => (t <= 12 ? sicht.monate[t - 1].posten[id]?.plan ?? 0 : 0);
  const fertig = [];
  const stand = {};
  let zins = 0;
  for (let t = nr + 1; t <= MAX; t++) {
    for (const s of liste) if (s.ab === t && t > 1) s.offen = rund(wert(s.start));
    if (liste.every((s) => s.offen <= 0 && s.ab <= t)) return { monat: t - 1, zins: rund(zins), fertig, stand };
    const topf = {};
    const vorher = new Map(liste.map((s) => [s.id, s.offen]));
    for (const s of liste) { const z = rund((s.offen * s.satz) / 12); zins += z; s.offen = rund(s.offen + z); }
    for (const s of liste) {
      if (s.ab > t) continue;
      let zahlt;
      if (s.regel.art === 'rate') zahlt = Math.min(wert(s.regel.annahme), s.offen);
      else if (s.regel.art === 'stufe') {
        const k = (topf[s.regel.topf] ??= { raten: 0, bezahlt: 0 });
        k.raten += wert(s.regel.annahme);
        zahlt = Math.max(0, rund(Math.min(k.raten - k.bezahlt + (s.regel.extra ? geplant(t, s.regel.extra) : 0), s.offen)));
        k.bezahlt += zahlt;
      } else zahlt = Math.min(geplant(t, s.posten), s.offen);
      s.offen = rund(s.offen - zahlt);
    }
    let mehr = extra + (t === nr + 1 ? einmal : 0);
    for (const s of nachZins) { const zahlt = Math.min(mehr, s.offen); s.offen = rund(s.offen - zahlt); mehr = rund(mehr - zahlt); }
    for (const s of liste) if (vorher.get(s.id) > 0 && s.offen <= 0) fertig.push({ id: s.id, name: s.name, monat: t });
    if (t === 12) for (const s of liste) stand[s.id] = s.offen;
  }
  return null;
}
export const teuerste = ({ plan }, sicht, nr) => {
  const posten = plan.gruppen.flatMap((g) => g.posten);
  return plan.schulden.map((s, i) => ({ s, satz: plan.annahmen.find((a) => a.id === s.zins)?.wert ?? 0, offen: sicht.monate[Math.max(1, nr) - 1].schulden[i].ende })).filter((x) => x.offen > 0 && !istHypothek(posten.find((p) => p.id === x.s.posten))).sort((a, b) => b.satz - a.satz || a.offen - b.offen)[0]?.s ?? null;
};
