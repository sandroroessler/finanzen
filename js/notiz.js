// Die Notiz für Obsidian: der ganze Stand in einer Datei, jedes Mal neu geschrieben.
import { franken, tagKurz, uhrzeit, alsTag, MONATE } from './format.js';
import { rechne, periodeVon, endeVon } from './rechnen.js';
import { offeneTermine } from './termine.js';

const sauber = (text) => String(text).replace(/[|`[\]<>\s]+/g, ' ').trim();
const tabelle = (kopf, zeilen) => [`| ${kopf.join(' | ')} |`, `|${kopf.map((_, i) => (i ? ' ---: ' : ' --- ')).join('|')}|`, ...zeilen.map((z) => `| ${z.join(' | ')} |`)];
const oder = (x) => (x === null ? '' : franken(x));

export const notizName = (daten) => `Flinis ${daten.plan.jahr}`;
export const bereinigePfad = (pfad) => String(pfad ?? '').split('/').map((t) => t.replace(/[\\:*?"<>|#^[\]]/g, '').trim()).filter((t) => t && !/^\.+$/.test(t)).join('/');

export function notizText(daten, link, jetzt = new Date()) {
  const { plan, buchungen } = daten;
  const r = rechne(daten);
  const heute = alsTag(jetzt);
  const nr = periodeVon(heute, plan);
  const m = r.monate[Math.max(0, nr - 1)];
  const namen = new Map([...plan.uebergang.posten, ...plan.gruppen.flatMap((g) => g.posten)].map((p) => [p.id, p.name]));
  const z = ['---', 'tags:', '  - finanzen', `stand: ${heute}T${uhrzeit(jetzt)}`, '---', '',
    `> [!info] Diese Notiz schreibt die App «Flinis» bei jedem Eintrag neu. Eigene Notizen bitte in eine andere Datei.`, '',
    `Stand: ${tagKurz(heute)} ${jetzt.getFullYear()}, ${uhrzeit(jetzt)} Uhr. Alles in CHF.`, ''];
  const ende = `bis ${tagKurz(endeVon(nr, plan).toISOString().slice(0, 10))}`;
  if (nr === 0) {
    z.push(`## Jetzt, ${ende}`, '', ...tabelle(['Posten', 'Plan', 'Ausgegeben', 'Übrig'], r.uebergang.liste.map((p) => [p.name, franken(p.plan), oder(p.ist), franken(p.plan - (p.ist ?? 0))])), '');
  } else {
    z.push(`## ${m.name}, ${ende}`, '', `Voraussichtlich übrig: **${franken(m.rest.voraus)}**${m.rest.notiz ? ` (${sauber(m.rest.notiz)})` : ''}`, '',
      ...tabelle(['Posten', 'Plan', 'Tatsächlich'], m.gruppen.flatMap((g) => [[`**${g.name}**`, `**${franken(g.plan)}**`, g.ist === null ? '' : `**${franken(g.ist)}**`], ...g.liste.filter((p) => p.plan || p.ist !== null).map((p) => [p.name, franken(p.plan), oder(p.ist)])])), '');
  }
  const offen = offeneTermine(daten, r, heute);
  if (offen.length) z.push('## Als Nächstes', '', ...offen.map((t) => `- ${tagKurz(t.datum)}: ${sauber(t.posten.name)} **${franken(t.posten.plan)}**${t.tage < 0 ? ', überfällig' : ''}`), '');
  const dez = r.monate[11];
  z.push('## Schulden und Steuern', '', ...tabelle(['Posten', 'Jetzt', 'Ende Jahr'], [
    ...m.schulden.map((s, i) => [s.name, franken(s.jetzt), franken(dez.schulden[i].ende)]),
    ['**Total Schulden**', `**${franken(m.schuld.jetzt)}**`, `**${franken(dez.schuld.ende)}**`],
    ...m.steuern.map((s, i) => [s.name, franken(s.jetzt), franken(dez.steuern[i].ende)])]), '',
  '## Sparkonten', '', ...tabelle(['Konto', 'Jetzt', 'Ende Jahr'], m.konten.map((k, i) => [k.name, franken(k.jetzt), franken(dez.konten[i].ende)])), '',
  `## Jahr ${plan.jahr}`, '', ...tabelle(['Monat', 'Einnahmen', 'Ausgaben', 'Übrig', 'Tatsächlich übrig', 'Schulden Ende'], r.monate.map((x) => [x.name, franken(x.einnahmen.plan), franken(x.ausgaben.plan), franken(x.rest.plan), oder(x.rest.ist), franken(x.schuld.ende)])), '',
  '## Einträge', '');
  for (let i = 12; i >= 0; i--) {
    const liste = buchungen.filter((b) => b.monat === i).sort((a, b) => b.datum.localeCompare(a.datum));
    if (!liste.length) continue;
    z.push(`### ${i ? MONATE[i - 1] : plan.uebergang.titel}`, '', ...liste.map((b) => `- ${tagKurz(b.datum)}: ${namen.get(b.posten)} **${franken(b.betrag)}**${b.notiz ? `, ${sauber(b.notiz)}` : ''}`), '');
  }
  if (!buchungen.length) z.push('Noch keine.', '');
  z.push('## Annahmen', '', ...tabelle(['Annahme', 'Wert'], plan.annahmen.map((a) => [a.name, a.art === 'prozent' ? `${franken(a.wert * 100)} %` : franken(a.wert)])), '',
    '## Zurückholen', '', 'Diese ganze Notiz kopieren und in der App unter Einstellungen bei «Link einfügen» einsetzen.', '', '```text', link, '```', '');
  return z.join('\n');
}

// Ohne Text holt Obsidian den Inhalt aus der Zwischenablage. «overwrite» trifft nur die eigene Notiz der App.
export function notizAdresse({ vault, ordner }, name, text) {
  const pfad = [bereinigePfad(ordner), name].filter(Boolean).join('/');
  const felder = { vault, file: pfad, overwrite: 'true', ...(text === null ? { clipboard: 'true' } : { content: text }) };
  return `obsidian://new?${Object.entries(felder).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}
