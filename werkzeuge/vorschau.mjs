// Baut eine Fassung, die nur das Beispiel zeigt: node werkzeuge/vorschau.mjs <Ordner>
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const ziel = process.argv[2];
mkdirSync(ziel, { recursive: true });
for (const d of ['css', 'js', 'fonts', 'data']) cpSync(d, `${ziel}/${d}`, { recursive: true });
writeFileSync(`${ziel}/index.html`, readFileSync('index.html', 'utf8')
  .replace('<html lang="de-CH">', '<html lang="de-CH" data-beispiel>')
  .replace(/.*(Die App lädt nur|Content-Security|rel="(manifest|apple-touch-icon|icon|preload)").*\n/g, '')
  .replace('<title>Finanzen</title>', '<title>Finanzen Beispiel</title>\n  <meta name="claude:search" content="Beispiel einer Finanz-App fürs iPhone mit erfundenen Zahlen, auch Budget-App oder Haushaltsbuch. Auf einer Kasse mit Zifferntasten trägt man Ausgaben ein und sieht, was bis zum Lohn übrig ist. Seiten für Monat, Schulden, Sparen und Jahr, jede in einer eigenen kräftigen Farbe.">'));
