// Schätzt die Steuern für das Jahr des Plans und rechnet aus, wie viel das pro Monat braucht.
import { rund } from './format.js';
import { rechne } from './rechnen.js';
import { aenderePosten, einfach, fuegePosten, monateVon, ALLE } from './umbau.js';

// Direkte Bundessteuer, Tarif 2026 (Art. 36 DBG, Formular 58c der ESTV): ab Einkommen, Steuer bis dahin, je weitere 100 Franken
const TARIF = {
  allein: [[15200, 0, .77], [33200, 138.6, .88], [43500, 229.2, 2.64], [58000, 612, 2.97], [76200, 1152.5, 5.94], [82100, 1502.95, 6.6], [108900, 3271.75, 8.8], [141500, 6140.55, 11], [185100, 10936.55, 13.2], [794000, 91310, 11.5]],
  familie: [[29700, 0, 1], [53400, 237, 2], [61300, 395, 3], [79100, 929, 4], [94900, 1561, 5], [108700, 2251, 6], [120600, 2965, 7], [130500, 3658, 8], [138400, 4290, 9], [144300, 4821, 10], [148300, 5221, 11], [150400, 5452, 12], [152400, 5692, 13], [941400, 108261, 11.5]],
};
const PRO_KIND = 263;
const KLEINSTE = 25; // darunter verlangt der Bund nichts

export function bundessteuer(einkommen, tarif = 'allein', kinder = 0) {
  const e = Math.floor(einkommen / 100) * 100;
  const stufe = TARIF[tarif].findLast(([ab]) => e >= ab);
  if (!stufe) return 0;
  const steuer = rund(stufe[1] + ((e - stufe[0]) / 100) * stufe[2] - (tarif === 'familie' ? kinder * PRO_KIND : 0));
  return steuer < KLEINSTE ? 0 : steuer;
}

// Faustregel statt 26 Tarife: Steigt das Einkommen um 1 Prozent, steigt die Steuer von Kanton und Gemeinde um etwa 1,5 Prozent.
const PROGRESSION = 1.5;

// kanton: letzte Rechnung von Kanton und Gemeinde. einkommen: steuerbares Einkommen darauf. damals, heute: Nettolohn pro Jahr.
export function schaetze({ kanton, einkommen, damals, heute, tarif, kinder = 0 }) {
  const neu = Math.max(0, einkommen + heute - damals);
  const k = rund(kanton * (neu / einkommen) ** PROGRESSION);
  const bund = bundessteuer(neu, tarif, kinder);
  return { einkommen: rund(neu), kanton: k, bund, total: rund(k + bund) };
}

const aufZehn = (x) => Math.ceil((x - .01) / 10) * 10;

// Wie viel pro Monat, damit Ende Jahr die offenen Steuern bezahlt sind und die Schätzung beisammen ist?
// Ergibt auch den knappsten Monat danach und eine Funktion, die den Betrag in den Plan schreibt.
export function planeSteuern(daten, total, ab = 1) {
  const posten = daten.plan.gruppen.filter((g) => g.art !== 'ein').flatMap((g) => g.posten).filter((p) => !p.weg);
  const ruecklage = posten.find((p) => p.regel.art === 'steuer' && !p.regel.schuld);
  const block = posten.find((p) => (p.katalog ?? p.name) === 'Steuern' && einfach(p.regel));
  const monate = block ? monateVon(block.regel) : ALLE.filter((m) => m >= ab);
  const uebernimm = (plan, betrag) => {
    if (ruecklage) plan.annahmen.find((a) => a.id === ruecklage.regel.budget).wert = betrag;
    else if (block) aenderePosten(plan, block.id, { name: block.name, frei: block.frei, betrag, monate });
    else fuegePosten(plan, { name: 'Steuern', symbol: 'amt', katalog: 'Steuern', gruppe: 'Steuern', betrag, monate });
  };
  const probe = (betrag) => { const d = structuredClone(daten); uebernimm(d.plan, betrag); return rechne(d); };

  let proMonat = aufZehn(total / monate.length);
  let offen = 0;
  if (ruecklage) {
    offen = rund(rechne(daten).monate[0].steuerOffen.anfang);
    const gespart = (s) => s.monate.reduce((a, m) => a + m.posten[ruecklage.id].gilt, 0) - s.monate[11].steuerOffen.ende;
    let [tief, hoch] = [0, total + offen];
    if (gespart(probe(hoch)) < total - .01) return null; // alle Monate sind schon eingetragen
    for (let i = 0; i < 24; i++) { const mitte = (tief + hoch) / 2; if (gespart(probe(mitte)) < total) tief = mitte; else hoch = mitte; }
    proMonat = aufZehn(hoch);
  }
  const knapp = probe(proMonat).monate.filter((m) => m.nr >= ab).reduce((a, m) => (m.rest.voraus < a.rest.voraus ? m : a));
  return { proMonat, offen, monate: monate.length, knapp: { name: knapp.name, rest: knapp.rest.voraus }, uebernimm: (plan) => uebernimm(plan, proMonat) };
}
