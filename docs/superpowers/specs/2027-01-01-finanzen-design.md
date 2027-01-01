# Finanzen: Entwurf

**Wozu:** Ein Finanzplan als App auf dem iPhone. Unterwegs sehen, was bis zum nächsten Lohn übrig ist und wie die Schulden sinken. Die App löst die bisherige Tabelle ab.

**Ziele:** Ohne Konto, offline, über eine Internetadresse. Aufbau und Aussehen sind bewusst ganz anders als bei Stemmo, gleich ist nur die Verbindung zu Obsidian. Alle Inhalte der Tabelle: Monate, Schulden, Steuern, Sparkonten, Jahr, Annahmen, offene Punkte.

**Nicht dabei:** Abgleich zwischen Geräten, Verbindung zur Bank, mehrere Jahre.

**Darf nie passieren:** Private Beträge oder Namen im öffentlichen Code. Ein stiller Verlust von Einträgen.

**Wege:** (1) App ersetzt die Tabelle, ein gültiger Stand. Gewählt. (2) App zeigt die Tabelle nur an, nach jeder Änderung braucht es einen neuen Link.

**Regeln**
- Ein Monat läuft vom Lohn am 25. bis zum 24. des nächsten Monats. Davor gibt es einen Übergang bis zum ersten Lohn.
- Tatsächlich ist die Summe der Buchungen eines Postens. Ohne Buchung zählt der Plan.
- Karten: Ist eine bezahlt, geht ihre Rate an die nächste. Der 13. Lohn zahlt den Rest der letzten Karte, was bleibt, geht in die Reserve.
- Steuern: ein fester Betrag pro Monat, zuerst das älteste Jahr, am Schluss die Rücklage.
- Ändert sich eine Annahme, rechnen sich alle Monate neu.
- Der Plan selbst (Posten, Namen, Beträge) ist Teil der Daten, nicht des Codes. Er kommt über den persönlichen Link aufs Gerät.

**Aufbau:** Die App öffnet auf der Kasse: Betrag tippen, Posten wählen, eintragen. Der Rest sinkt schon beim Tippen. Oben stehen die Seiten Kasse, Monat, Schulden, Sparen und Jahr, jede mit eigener Farbe nach den Schweizer Banknoten. Unter dem Farbfeld steht ein Kassenbuch mit Linien, keine Karten.

**Obsidian:** Jeder neue, geänderte oder gelöschte Eintrag und jede geänderte Annahme schreibt die Notiz «Finanzen <Jahr>» neu. Sie enthält den ganzen Stand und am Schluss einen Link zum Zurückholen. Die App kann Obsidian nur öffnen, nicht im Hintergrund schreiben. Ging das nicht auf, bleibt der Eintrag als «noch nicht in Obsidian» sichtbar. Obsidian schreibt nicht zurück in die App.

**Dem Bau überlassen:** Aufteilung der Dateien, Symbol, Einzelheiten der Anordnung.
