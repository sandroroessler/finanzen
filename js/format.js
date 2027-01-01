// Zahlen und Daten in Schweizer Schreibweise
export const rund = (x) => Math.round((x + Number.EPSILON * Math.sign(x)) * 100) / 100 || 0;

export function franken(zahl, stellen = 2) {
  const text = Math.abs(rund(zahl)).toFixed(stellen);
  const [ganz, rest] = text.split('.');
  const minus = rund(zahl) < 0 && Number(text) !== 0 ? '−' : '';
  return minus + ganz.replace(/\B(?=(\d{3})+$)/g, "'") + (rest ? `.${rest}` : '');
}

// «1'520.-», «12,50», «CHF 8» → Zahl. Alles andere ergibt null.
export function leseBetrag(text) {
  const t = String(text).replace(/CHF|Fr\.?/i, '').replace(/['’\s]/g, '').replace(/\.[-–]$/, '').replace(',', '.');
  if (!/^(\d{1,6}(\.\d{0,2})?|\.\d{1,2})$/.test(t)) return null;
  return Number(t);
}

export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const zwei = (n) => String(n).padStart(2, '0');
export const alsTag = (d = new Date()) => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
export const uhrzeit = (d = new Date()) => `${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
export const tagKurz = (tag) => { const [, m, t] = tag.split('-').map(Number); return `${t}. ${MONATE[m - 1].length > 4 ? `${MONATE[m - 1].slice(0, 3)}.` : MONATE[m - 1]}`; };
