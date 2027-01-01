// Legt alle Dateien auf dem Gerät ab, damit die App ohne Internet läuft.
// Bei jeder Änderung die Nummer erhöhen, sonst bleibt die alte Fassung aktiv.
const VERSION = 3;
const VORRAT = `finanzen-v${VERSION}`;
const DATEIEN = ['./', './index.html', './manifest.webmanifest', './css/style.css', './fonts/figtree.woff2', './data/beispiel.json', './data/beispiel-eintraege.json',
  './js/app.js', './js/basis.js', './js/buch.js', './js/einstellungen.js', './js/format.js', './js/start.js', './js/eintragen.js', './js/symbole.js', './js/notiz.js', './js/obsidian.js', './js/rechnen.js', './js/seiten.js', './js/speicher.js', './js/uebernahme.js',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VORRAT).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// Nur eigene alte Fassungen löschen: andere Apps können unter derselben Adresse liegen
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) if (/^finanzen-v\d+$/.test(name) && name !== VORRAT) await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(VORRAT).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) ?? fetch(e.request)));
});
