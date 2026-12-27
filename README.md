# Onze Top 50

Iedereen kiest maximaal 20 liedjes. Nummer 1 krijgt 20 punten, nummer 20 krijgt 1 punt.

## Stemmen opslaan (eenmalig)
1. Maak een lege Google Spreadsheet (sheets.new).
2. Uitbreidingen > Apps Script. Vervang alles door `apps-script/Code.gs` en sla op.
3. Implementeren > Nieuwe implementatie > Web-app. Uitvoeren als: ik. Toegang: iedereen.
4. Zet de URL (eindigt op /exec) in `config.js` bij `API_URL`.

## Stembus sluiten
Zet `STEMMEN_OPEN` op `false`, dan Implementeren > Implementaties beheren > bewerken > Nieuwe versie.

## GitHub Pages
Settings > Pages > Deploy from a branch > `main` / root.
