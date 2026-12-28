# CookieWeg

Browser-Erweiterung für Brave, Edge, Chrome, Firefox und Safari: lehnt Cookie-Banner automatisch ab. Keine Popups, kein Konto, keine Datenübertragung.
Die Regeln stammen aus [duckduckgo/autoconsent](https://github.com/duckduckgo/autoconsent) (MPL-2.0).

## Installieren

Zuerst `npm install` und `npm run build`. Das baut `dist/`, `dist-firefox/` und `dist-safari/`.

### Brave, Edge, Chrome

1. `brave://extensions`, `edge://extensions` oder `chrome://extensions` öffnen und den Entwicklermodus einschalten
2. „Entpackte Erweiterung laden“ und den Ordner `dist` wählen

### Firefox (ab 140)

- **Zum Ausprobieren**: `about:debugging#/runtime/this-firefox` öffnen, „Temporäres Add-on laden“ und `dist-firefox/manifest.json` wählen. Das hält bis zum Beenden von Firefox.
- **Dauerhaft**: Firefox installiert nur signierte Add-ons. Dafür den Inhalt von `dist-firefox` als Zip bei [addons.mozilla.org](https://addons.mozilla.org/developers/) hochladen, auf Wunsch „nicht gelistet“.

### Safari (ab 18.4)

Noch nicht in Safari getestet. Safari braucht eine App als Hülle. Auf einem Mac mit Xcode:

1. `xcrun safari-web-extension-packager dist-safari` ausführen und das Xcode-Projekt starten
2. In Safari die Entwicklerfunktionen einschalten und dort nicht signierte Erweiterungen erlauben
3. CookieWeg in den Safari-Einstellungen unter „Erweiterungen“ einschalten und den Zugriff auf alle Websites erlauben

Ohne Mac geht es über den Safari Web Extension Packager in App Store Connect (kostenpflichtiges Apple-Entwicklerkonto nötig).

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
- `npm run test:firefox`: dieselben Abläufe in Firefox (`FIREFOX=pfad` wählt eine bestimmte Version)
- `node test/echte-seiten.mjs [url ...]`: Stichprobe auf echten Webseiten (`BILDER=ordner` speichert Screenshots)

## Grenzen

- „Zustimmen oder Abo“-Seiten (z. B. heise, Chefkoch) lassen sich nicht kostenlos ablehnen.
- Mehrstufige Banner lassen sich nicht anlernen, gemerkt wird ein einzelner Klick.

## Lizenz

[MPL-2.0](LICENSE), wie autoconsent.
