// Hintergrundprogramm der Texterkennung. Liefert ihr die Sprachdaten aus lib/deutsch.txt (Base64), sonst holte sie diese aus dem Internet.
const holen = self.fetch.bind(self);
const ort = new URL('../lib/', self.location.href).href;
self.fetch = async (adresse, ...rest) => {
  if (!String(adresse).endsWith('deu.traineddata.gz')) return holen(adresse, ...rest);
  // Zuerst aus dem Offline-Speicher
  const antwort = await self.caches?.match(`${ort}deutsch.txt`).catch(() => null) ?? await holen(`${ort}deutsch.txt`);
  if (!antwort.ok) return antwort;
  const roh = atob((await antwort.text()).trim());
  return new Response(Uint8Array.from(roh, (z) => z.charCodeAt(0)));
};
importScripts(`${ort}tesseract-worker.js`);
