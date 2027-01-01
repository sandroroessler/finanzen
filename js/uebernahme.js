// Persönlicher Link: Plan und Buchungen stecken gepackt in der Adresse, hinter dem #.
// Dieser Teil bleibt auf dem Gerät und geht nie an einen Server.
export const ANFANG = '#/uebernehmen/';

const durch = async (bytes, strom) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(strom)).arrayBuffer());

export async function packe(daten) {
  const bytes = await durch(new TextEncoder().encode(JSON.stringify(daten)), new CompressionStream('deflate-raw'));
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Nimmt den ganzen Link, nur den hinteren Teil oder die ganze Notiz aus Obsidian
export async function entpacke(link) {
  const kasten = [...String(link).matchAll(/```(?:text)?([^`]+)```/g)].at(-1)?.[1] ?? String(link);
  const code = kasten.replace(/\s/g, '').split(ANFANG).at(-1).replace(/[>)]+$/, '');
  if (!/^[\w-]{20,}$/.test(code) || code.length > 4e6) throw new Error('Kein Finanzen-Link');
  const roh = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder().decode(await durch(Uint8Array.from(roh, (z) => z.charCodeAt(0)), new DecompressionStream('deflate-raw'))));
}
