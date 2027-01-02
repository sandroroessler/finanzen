// Legt alle Dateien auf dem Gerät ab, damit die App ohne Internet läuft.
// Bei jeder Änderung die Nummer erhöhen, sonst bleibt die alte Fassung aktiv.
const VERSION = 15;
const VORRAT = `finanzen-v${VERSION}`;
// Die Texterkennung ist gross und ändert sich kaum. Sie liegt getrennt, damit sie nicht bei jeder neuen Fassung nochmals lädt.
const LESER = 'finanzen-leser-1';
const LESER_DATEIEN = ['./lib/tesseract.js', './lib/tesseract-worker.js', './lib/tesseract-core.js', './lib/deutsch.txt'];
const DATEIEN = ['./', './index.html', './manifest.webmanifest', './beispiel.webmanifest', './css/style.css', './fonts/figtree.woff2', './data/beispiel.json', './data/beispiel-eintraege.json',
  './js/app.js', './js/auftakt.js', './js/steuern.js', './js/schaetzer.js', './js/termine.js', './js/zahltage.js', './js/tilgen.js', './js/schuldenrechner.js', './js/suche.js', './js/infos.js', './js/sicherung.js', './js/basis.js', './js/buch.js', './js/einstellungen.js', './js/format.js', './js/start.js', './js/eintragen.js', './js/symbole.js', './js/scanner.js', './js/leser.js', './js/quittung.js', './js/baukasten.js', './js/katalog.js', './js/umbau.js', './js/kredit.js', './js/notiz.js', './js/obsidian.js', './js/rechnen.js', './js/seiten.js', './js/speicher.js', './js/uebernahme.js',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VORRAT).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// Nur eigene alte Fassungen löschen: andere Apps können unter derselben Adresse liegen
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) if (/^finanzen-v\d+$/.test(name) && name !== VORRAT) await caches.delete(name);
    for (const name of await caches.keys()) if (/^finanzen-leser-/.test(name) && name !== LESER) await caches.delete(name);
    await self.clients.claim();
  })());
});
// Die Seite bittet nach dem Start darum. So wartet die App nicht auf die Texterkennung.
self.addEventListener('message', (e) => {
  if (e.data !== 'leser') return;
  e.waitUntil(caches.open(LESER).then(async (c) => { for (const d of LESER_DATEIEN) if (!await c.match(d)) await c.add(d); }).catch(() => {}));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    for (const name of [VORRAT, LESER]) {
      const treffer = await (await caches.open(name)).match(e.request, { ignoreSearch: true });
      if (treffer) return treffer;
    }
    return fetch(e.request);
  })());
});
