# Flinis

Finanzplan als App fürs iPhone: Ausgaben eintragen, sehen was bis zum nächsten Lohn übrig ist, Schulden und Sparkonten über das Jahr verfolgen. Läuft offline und ohne Konto.

- **Keine privaten Daten in diesem Projekt.** Der Plan mit allen Posten und Beträgen ist Teil der Daten auf dem Gerät und kommt über einen persönlichen Link dorthin. `data/beispiel.json` ist erfunden und erscheint unter `?beispiel`.
- **Rechnen:** `js/rechnen.js` leitet alles aus Plan und Buchungen ab. Die Regeln der Posten stehen in `planwert()`.
- **Obsidian:** `js/obsidian.js` öffnet Obsidian nur auf «Senden», nie von selbst, `js/notiz.js` schreibt die Notiz. Sie wird jedes Mal ganz ersetzt und enthält am Schluss einen Link zum Zurückholen.
- **Vorschau:** `npm run vorschau <Ordner>` baut eine Fassung, die nur das Beispiel zeigt. Es spielt am 10. März, die Einträge stehen in `data/beispiel-eintraege.json`.
- **Seiten:** `js/start.js` (Übersicht), `js/eintragen.js` (das Plus), `js/seiten.js`, `js/einstellungen.js`. Bausteine und Eingabeblatt in `js/buch.js`.
- **Bausteine:** `js/katalog.js` enthält alle fertigen Kategorien, `js/baukasten.js` die Formulare, `js/umbau.js` ändert den Plan, `js/kredit.js` rechnet Rate und Laufzeit. Ein entfernter Baustein mit Einträgen bleibt versteckt im Plan (`weg`), damit vergangene Monate stimmen. «ab» sagt, in welchem Monat ein Kredit oder Konto beginnt.
- **Quittungen:** `js/scanner.js` liest ein Foto mit [Tesseract.js](https://github.com/naptha/tesseract.js) 7.0.0 (Apache 2.0, `lib/`) auf dem Gerät. `js/quittung.js` findet Laden, Datum, Total und Artikel und ordnet sie über Wortlisten zu. Was der Nutzer umstellt, merkt sich die App. Das Foto wird nicht gespeichert.
- **Nach jeder Änderung:** in `sw.js` die Zahl bei `VERSION` erhöhen und `npm test` ausführen.
- **Name und Symbol:** Die App heisst Flinis. Das Symbol steht in `icons/symbol.svg`, die drei PNG daneben sind daraus gemacht. Adresse, Speicher und Zwischenspeicher heissen weiter `finanzen`, sonst wären die Einträge auf dem Gerät weg.
- **Zwei Adressen:** `./` ist die eigene App und beginnt leer. `./?beispiel` zeigt erfundene Zahlen, speichert nichts und hat mit `beispiel.webmanifest` einen eigenen Namen auf dem Home-Bildschirm.
- **Online-Sicherung:** `js/sicherung.js` legt die Notiz über die GitHub-Schnittstelle in ein privates Projekt, 15 Sekunden nach der letzten Änderung und beim Schliessen. Der Zugangsschlüssel liegt nur im Speicher des Geräts unter `finanzen.sicherung`, nie in den Daten.
- **Erweiterung für Obsidian:** `obsidian/` holt die Sicherung beim Öffnen von Obsidian in den Vault. Installiert wird sie über BRAT aus den Releases dieses Projekts. Bei Änderungen die Version in `obsidian/manifest.json` erhöhen und ein Release mit gleichem Namen anlegen, mit `main.js` und `manifest.json`.
- **Infos:** `js/infos.js` ist die Anleitung, als Seite unter `#/infos` und als Notiz für den Obsidian-Ordner. Bei neuen Funktionen nachführen.
- **Zahltage:** `tag` beim Posten im Plan (1 bis 31). `js/termine.js` rechnet Datum, Offenes und Kalenderdatei, `js/zahltage.js` zeigt es.
- **Schneller schuldenfrei:** `js/tilgen.js` rechnet die Schulden über das Jahr hinaus, `js/schuldenrechner.js` zeigt das Blatt. Ohne Extra muss genau der Plan herauskommen.
- **Suche:** `js/suche.js`.
- **Steuern schätzen:** `js/steuern.js` rechnet, `js/schaetzer.js` zeigt das Blatt. Darin steht der Tarif der direkten Bundessteuer 2026. Neue Tarife kommen von der ESTV (Formular 58c). Kanton und Gemeinde laufen über eine Faustregel.
- **Startanimation:** steht in `css/style.css` unter «Auftakt», wann sie läuft in `js/auftakt.js`.
- **Aussehen:** Kacheln in `css/style.css`. Blau ist die App, Koralle sind Schulden, Grün ist Gespartes. Ein Posten kann im Plan mit `symbol` ein Symbol aus `js/symbole.js` bekommen.
- **Schrift und Symbole:** [Figtree](https://github.com/erikdkennedy/figtree) (SIL Open Font License) und [Lucide](https://lucide.dev) (ISC), Lizenzen in `fonts/` und `js/`.
