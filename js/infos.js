// Alles Wichtige zu Flinis an einem Ort. Steht als Seite unter #/infos und geht auf Wunsch als Notiz in den Obsidian-Ordner.
// Öffentlich lesbar: Hier gehört nichts Privates hinein.
export const INFO_NAME = 'Flinis Infos';

export const INFOS = `---
tags:
  - flinis
---

> Flinis ist eine Finanz-App für das iPhone. Sie zeigt, was bis zum Lohn frei ist, was du noch schuldest und was du gespart hast.

## Links

- **Deine App, leer:** https://sandroroessler.github.io/finanzen/
- **Beispiel mit erfundenen Zahlen:** https://sandroroessler.github.io/finanzen/?beispiel
- **Diese Infos:** https://sandroroessler.github.io/finanzen/#/infos
- **Projekt auf GitHub:** https://github.com/sandroroessler/finanzen

## Auf das iPhone holen

1. Link in Safari öffnen.
2. «Teilen» antippen, dann «Zum Home-Bildschirm».
3. Flinis über das neue Symbol öffnen.

Die leere App und das Beispiel können nebeneinander liegen. Das Beispiel heisst dort «Flinis Beispiel».

## Leer beginnen

1. «Selbst zusammenstellen» antippen.
2. Den Tag eingeben, an dem der Lohn kommt. Ein Monat läuft in der App von Lohn zu Lohn.
3. Unter «Bausteine» Lohn, Miete, Krankenkasse und alles andere hinzufügen.
4. Auf der gleichen Seite die Zahltage festlegen.

## Im Alltag

- **Eintragen:** Plus antippen, Betrag eingeben, wofür wählen.
- **Quittung:** Plus antippen, Kamera wählen, Vorschlag prüfen. Das Foto bleibt auf dem iPhone.
- **Rechnung bezahlt:** Auf der Übersicht den Kreis neben dem Posten antippen.
- **Haken entfernen:** Den grünen Haken nochmals antippen.
- **Ändern oder löschen:** Den Eintrag antippen.
- **Suchen:** Die Lupe oben auf der Übersicht.

## Was wo steht

| Bereich | Inhalt |
| --- | --- |
| Übersicht | Frei bis zum Lohn, Schulden, Gespartes, was ansteht |
| Monat | Einnahmen und Ausgaben, geplant und tatsächlich |
| Konten | Schulden und Sparkonten |
| Bausteine | Der eigene Plan |
| Das Jahr | Alle zwölf Monate |

## So rechnet Flinis

- **Karten:** Ist eine Karte bezahlt, kann ihre Rate an die nächste gehen.
- **Schneller schuldenfrei:** Das Extra geht an die Schuld mit dem höchsten Zins. Der Plan ändert sich dabei nicht.
- **Steuern pro Monat:** Der Betrag geht zuerst an offene frühere Jahre. Was übrig bleibt, ist Rücklage für das laufende Jahr.
- **Steuern schätzen:** Die Bundessteuer folgt dem amtlichen Tarif 2026. Kanton und Gemeinde sind eine grobe Faustregel. Nur für die Schweiz.
- **Kalender:** Die Zahltage gehen ohne Beträge hinein. Spätere Änderungen wandern nicht mit.

## Obsidian verbinden

1. In Flinis oben rechts die Einstellungen öffnen.
2. Den Namen des Vaults genau so eingeben, wie er in Obsidian steht.
3. Als Ordner «Flinis» stehen lassen und «Verbinden und testen» antippen.

Jeder Eintrag ist sofort auf dem iPhone gespeichert. Mit «Senden» auf der Übersicht geht alles auf einmal in die Notiz «Flinis» mit der Jahreszahl. Nur dann öffnet sich Obsidian. Änderungen in Obsidian kommen nicht zurück in die App.

## Obsidian automatisch aktuell halten

Die Erweiterung «Flinis Sicherung» holt beim Öffnen von Obsidian den neusten Stand aus der Online-Sicherung. «Senden» braucht es dann nicht mehr.

1. Zuerst in Flinis die automatische Sicherung einschalten.
2. In Obsidian unter «Einstellungen», «Externe Erweiterungen» die Erweiterung «BRAT» installieren und einschalten.
3. In BRAT «Add beta plugin» antippen und https://github.com/sandroroessler/finanzen eingeben.
4. Bei «Flinis Sicherung» das gleiche Projekt und den gleichen Zugangsschlüssel eintragen wie in Flinis.

## Daten sichern und zurückholen

- Die Daten liegen nur auf dem Gerät. Wird die App gelöscht, können sie weg sein.
- **Automatisch sichern:** In den Einstellungen die Online-Sicherung einschalten. Sie braucht ein privates GitHub-Projekt und einen Zugangsschlüssel nur für dieses Projekt.
- **Von Hand sichern:** In den Einstellungen als Datei sichern oder Obsidian verbinden.
- **Zurückholen:** Die ganze Notiz «Flinis» mit der Jahreszahl kopieren und in der App bei «Link einfügen» einsetzen.
- Diese Notiz enthält alle Zahlen. Gib sie nicht weiter.

## Gut zu wissen

- Es gibt keinen eigenen Server, kein Konto und keine Verbindung zur Bank. Ins Internet geht nur die Online-Sicherung, und nur wenn du sie einschaltest.
- Neue Fassungen lädt die App selbst. Welche läuft, steht ganz unten in den Einstellungen.
- Der Plan gilt für ein Jahr. Der Wechsel ins nächste Jahr wird noch gebaut.
`;
