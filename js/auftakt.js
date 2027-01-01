// Startanimation: Das f zeichnet sich, die Münze rollt herein. Aussehen und Ablauf stehen in css/style.css.
const GELESEN = 1450; // Millisekunden, bis der Name zu lesen war

// Nur beim ersten Öffnen, nicht nach einem Neuladen. Antippen überspringt sie. Ergibt eine Funktion zum Ausblenden.
export function beginneAuftakt() {
  const bild = document.getElementById('auftakt');
  let schon = false;
  try {
    schon = sessionStorage.getItem('flinis.auftakt') === 'ja';
    sessionStorage.setItem('flinis.auftakt', 'ja');
  } catch { /* ohne Speicher läuft sie bei jedem Laden */ }
  if (schon || matchMedia('(prefers-reduced-motion: reduce)').matches) { bild.remove(); return () => {}; }
  const gelesen = new Promise((weiter) => {
    bild.addEventListener('pointerdown', weiter, { once: true });
    setTimeout(weiter, GELESEN);
  });
  return async () => {
    await gelesen;
    bild.classList.add('fertig');
    setTimeout(() => bild.remove(), 320);
  };
}
