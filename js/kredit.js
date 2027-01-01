// Rate, Laufzeit und Zins eines Kredits. Zins pro Jahr als Anteil (0.08 = 8 %), gerechnet wird monatlich.
import { rund } from './format.js';

export function rateAus(offen, zins, monate) {
  if (!(offen > 0) || !(monate > 0)) return null;
  const i = zins / 12;
  const genau = i === 0 ? offen / monate : (offen * i) / (1 - (1 + i) ** -monate);
  // Aufrunden auf 5 Rappen, sonst bleibt am Schluss ein Rest offen
  return Math.ceil(Math.round(genau * 2000) / 100) / 20;
}

// → { monate, zinsTotal } oder null, wenn die Rate den Zins nicht deckt
export function verlauf(offen, zins, rate) {
  let rest = offen;
  let zinsTotal = 0;
  for (let n = 0; n <= 1200; n++) {
    if (rest <= 0) return { monate: n, zinsTotal: rund(zinsTotal) };
    const z = rund((rest * zins) / 12);
    if (rate <= z) return null;
    zinsTotal += z;
    rest = rund(rest + z - rate);
  }
  return null;
}
