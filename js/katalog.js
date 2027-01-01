// Alle fertigen Bausteine. art: ein, aus, frei (nach und nach ausgeben), kredit, karte, hypothek, leasing, sparen.
// rhythmus: 12 jeden Monat, sonst alle n Monate. 0 heisst einmal im Jahr.
const b = (name, symbol, art = 'aus', mehr = {}) => ({ name, symbol, art, ...mehr });
export const KATALOG = [
  { name: 'Einnahmen', bausteine: [b('Lohn', 'lohn', 'ein'), b('13. Monatslohn', 'geschenk', 'ein', { rhythmus: 0, monat: 11 }), b('Bonus', 'stern', 'ein', { rhythmus: 0 }), b('Nebenjob', 'koffer', 'ein'), b('Zulagen', 'blitz', 'ein'), b('Kinderzulagen', 'kind', 'ein'), b('Alimente', 'leute', 'ein'), b('Rente', 'schirm', 'ein'), b('Mieteinnahmen', 'gebaeude', 'ein'), b('Spesen', 'rechnung', 'ein'), b('Dividenden und Zinsen', 'wachstum', 'ein', { rhythmus: 0 }), b('Steuerrückerstattung', 'amt', 'ein', { rhythmus: 0 })] },
  { name: 'Schulden', gruppe: 'Kredit und Raten', bausteine: [b('Privatkredit', 'amt', 'kredit'), b('Kreditkarte', 'karte', 'karte'), b('Ratenkauf', 'einkauf', 'kredit'), b('Autokredit', 'auto', 'kredit'), b('Leasing', 'schluessel', 'leasing'), b('Hypothek', 'haus', 'hypothek'), b('Ausbildungsdarlehen', 'schule', 'kredit'), b('Geld von Familie oder Freunden', 'leute', 'kredit')] },
  { name: 'Sparen und Vorsorge', gruppe: 'Vorsorge und Sparen', bausteine: [b('Sparkonto', 'sparen', 'sparen'), b('Notgroschen', 'schirm', 'sparen'), b('Säule 3a', 'sparen', 'sparen'), b('Ferienkasse', 'flug', 'sparen'), b('Anlegen', 'wachstum', 'sparen'), b('Rückstellungen', 'rechnung', 'sparen'), b('Grosser Wunsch', 'ziel', 'sparen')] },
  { name: 'Wohnen', bausteine: [b('Miete', 'haus'), b('Nebenkosten', 'flamme', 'aus', { rhythmus: 0 }), b('Strom', 'strom', 'aus', { rhythmus: 3 }), b('Internet', 'wifi'), b('Serafe', 'tv', 'aus', { rhythmus: 0 }), b('Hausratversicherung', 'schild', 'aus', { rhythmus: 0 }), b('Parkplatz', 'parkplatz'), b('Reinigung', 'stern'), b('Möbel und Einrichtung', 'sofa', 'frei')] },
  { name: 'Versicherung und Gesundheit', gruppe: 'Versicherung und Gesundheit', bausteine: [b('Krankenkasse', 'schild'), b('Arzt und Franchise', 'arzt', 'frei'), b('Zahnarzt', 'arzt', 'frei'), b('Apotheke', 'pille', 'frei'), b('Brille und Linsen', 'herz', 'aus', { rhythmus: 0 }), b('Haftpflicht', 'schild', 'aus', { rhythmus: 0 }), b('Rechtsschutz', 'waage', 'aus', { rhythmus: 0 }), b('Lebensversicherung', 'herz'), b('Mietkaution', 'schluessel', 'aus', { rhythmus: 0 })] },
  { name: 'Unterwegs', bausteine: [b('Benzin', 'tanken', 'frei'), b('Autoversicherung', 'auto', 'aus', { rhythmus: 0 }), b('Motorradversicherung', 'motorrad', 'aus', { rhythmus: 0 }), b('Strassenverkehrsamt', 'amt', 'aus', { rhythmus: 0 }), b('Service und Reifen', 'werkzeug', 'aus', { rhythmus: 6 }), b('ÖV und GA', 'zug'), b('Velo', 'rad', 'frei'), b('Parkieren', 'parkplatz', 'frei')] },
  { name: 'Handy und Abos', bausteine: [b('Handy', 'handy'), b('Streaming', 'tv'), b('Musik', 'musik'), b('Sport-TV', 'tv'), b('Fitness', 'hantel'), b('Cloud und Software', 'fenster'), b('Games', 'spiel'), b('Zeitung', 'zeitung'), b('Vereinsbeitrag', 'leute', 'aus', { rhythmus: 0 })] },
  { name: 'Leben', bausteine: [b('Essen und Haushalt', 'korb', 'frei'), b('Restaurant', 'besteck', 'frei'), b('Kaffee und Znüni', 'kaffee', 'frei'), b('Freizeit', 'spass', 'frei'), b('Kleidung', 'kleid', 'frei'), b('Coiffeur und Pflege', 'schere', 'frei'), b('Geschenke', 'geschenk', 'frei'), b('Ferien', 'flug', 'frei'), b('Hobby', 'stern', 'frei'), b('Spenden', 'hand'), b('Unerwartetes', 'blitz', 'frei')] },
  { name: 'Familie und Tiere', bausteine: [b('Kita und Betreuung', 'kind'), b('Kinder', 'kind', 'frei'), b('Taschengeld', 'muenzen'), b('Schule und Kurse', 'schule', 'frei'), b('Alimente zahlen', 'leute'), b('Haustier', 'tier', 'frei'), b('Tierarzt', 'arzt', 'frei')] },
  { name: 'Steuern', bausteine: [b('Steuern', 'amt'), b('Bundessteuer', 'amt', 'aus', { rhythmus: 0, monat: 3 }), b('Steuerberatung', 'waage', 'aus', { rhythmus: 0 })] },
].map((k) => ({ ...k, bausteine: k.bausteine.map((x) => ({ ...x, gruppe: k.gruppe ?? k.name })) }));

export const EIGENE = [b('Eigene Ausgabe', 'stift', 'aus', { eigen: true, gruppe: 'Weiteres' }), b('Eigene Einnahme', 'stift', 'ein', { eigen: true, gruppe: 'Einnahmen' })];

export const monateFuer = (rhythmus, ab) => {
  if (rhythmus === 0) return [ab];
  const schritt = rhythmus === 12 ? 1 : rhythmus;
  return Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => (schritt === 1 ? m >= ab : (m - ab) % schritt === 0));
};
