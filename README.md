# CookieWeg

Browser-Erweiterung für Brave, Edge und Chrome: lehnt Cookie-Banner automatisch ab. Keine Popups, kein Konto, keine Datenübertragung.
Die Regeln stammen aus [duckduckgo/autoconsent](https://github.com/duckduckgo/autoconsent) (MPL-2.0).

## Installieren

1. `npm install` und `npm run build` (nur nötig, wenn `dist/` fehlt)
2. `brave://extensions`, `edge://extensions` oder `chrome://extensions` öffnen und den Entwicklermodus einschalten
3. „Entpackte Erweiterung laden“ und den Ordner `dist` wählen

## Bedienen

Am Symbol: `✓` = Banner erledigt, `!` = erkannt, aber Ablehnen hat nicht geklappt.

- **Auf dieser Seite aktiv**: ausschalten, wenn eine Seite Probleme macht
- **Übersehenes Banner anlernen**: danach im Banner auf „Ablehnen“ klicken. Ab dann passiert das automatisch.
- **Akzeptieren, wenn Ablehnen nicht geht**: standardmäßig aus. Klickt bei Bannern ohne Ablehnen-Knopf auf Akzeptieren.

## Regeln aktualisieren

`npm run aktualisieren`, danach in der Erweiterungsliste bei CookieWeg auf „Neu laden“ klicken.
Feste eigene Regeln stehen in `src/eigene-regeln.js`.

## Testen

- `npm test`: automatische Tests in Chromium
- `node test/echte-seiten.mjs [url ...]`: Stichprobe auf echten Webseiten (`BILDER=ordner` speichert Screenshots)

## Grenzen

- „Zustimmen oder Abo“-Seiten (z. B. heise, Chefkoch) lassen sich nicht kostenlos ablehnen.
- Mehrstufige Banner lassen sich nicht anlernen, gemerkt wird ein einzelner Klick.

## Lizenz

[MPL-2.0](LICENSE), wie autoconsent.
