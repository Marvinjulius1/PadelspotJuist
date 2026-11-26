# Padelspot Juist – 3D-Visualisierung

Interaktive 3D-Ansicht des geplanten Panorama-Padel-Courts am Sportplatz Dünenkessel auf Juist.
Für die Präsentation vor Gemeinderat, Bank und Geldgebern. Alles ist maßstabsgetreu (1 Einheit = 1 m)
und liegt auf dem echten Satellitenbild.

## Starten

**Ohne Installation:** Ordner `dist/` öffnen und `index.html` doppelklicken (Chrome, Edge, Firefox oder Safari).
Für das Satellitenbild braucht der Rechner Internet. Ohne Internet erscheint ein neutraler Boden; der Court funktioniert trotzdem.

> Tipp für den Termin: Die Seite vorher einmal mit WLAN öffnen und testen. Für einen Beamer am besten
> den Laptop per HDMI anschließen und die Seite im Vollbild zeigen (F11).

**Für Änderungen am Code** (Node.js 20+ nötig):

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

`npm run build` erzeugt den Ordner `dist/` neu: eine einzige `index.html` mit allem Code, daneben `config.js` und `assets/fotos/`.

## Bedienung

| Modus | Steuerung |
|---|---|
| Vogelperspektive | Ziehen = drehen, Mausrad = zoomen, rechte Maustaste = verschieben. Am Handy: 1 Finger drehen, 2 Finger zoomen |
| Begehen | Ins Bild klicken, dann Maus = umsehen, WASD = gehen, Shift = schneller, Esc = Maus freigeben. Am Handy: Joystick links + wischen |
| Präsentation | Startet die Kamerafahrt. Pfeiltasten oder Presenter-Fernbedienung = vor/zurück, Leertaste = Pause, Esc = Ende |
| Tag / Abend / Nacht | Echter Sonnenstand für Juist. Datum und Uhrzeit lassen sich danach frei einstellen. Ab Dämmerung ist das Flutlicht an |

Werkzeuge unten: **Messen** (2 Punkte anklicken, „Nächstes Wohnhaus“ misst automatisch), **Platzieren**,
**Platzbedarf** (22 × 12 m gestrichelt), **Lichtausbreitung** (Isolux-Abschätzung), **Lichtkegel**, **Fotos**,
**Vorher/Nachher**, **Screenshot** (PNG in 4K, Taste `P`).

Mit `index.html?tour` startet die Präsentation direkt, mit `?panel` ist das Konzept-Panel offen.

## Standort anpassen

Alles steht in **`config.js`** (im Ordner `dist/` bzw. `public/`), die Datei lässt sich mit jedem Texteditor bearbeiten:

```js
standorte: [
  { id: 'A', name: 'Rasenstück am Vereinsheim (Süd)', lat: 53.677384, lon: 6.9835668, drehung: 0, hoeheUeberGrund: 0.1 },
  ...
],
aktiverStandort: 'A',
```

- `lat`/`lon`: Mittelpunkt des Courts (wie in Google Maps)
- `drehung`: Längsachse in Grad zu Nord (0 = Nord-Süd, 90 = Ost-West)
- `hoeheUeberGrund`: Höhe des Unterbaus in Metern

Einfacher geht es im Programm: **Platzieren** anklicken, Court mit der Maus ziehen, mit `Q`/`E` drehen
(`Shift` = 5°-Schritte), dann **Koordinaten kopieren** und die Zeile in `config.js` ersetzen.
Änderungen im Programm werden im Browser gespeichert, bis man auf **Zurücksetzen** klickt.

Die Gebäude-Klötze (`gebaeude`) sind aus dem Luftbild geschätzt. Position (`ost`/`nord` in Metern ab Kartenmitte),
Größe und Höhe lassen sich dort korrigieren. Häuser mit `typ: 'wohnhaus'` zählen für den Abstands-Check.

## Fotos hinzufügen

1. Fotos als JPG in `dist/assets/fotos/` (und für den Build in `public/assets/fotos/`) legen.
2. In `config.js` unter `fotos` den Dateinamen, den Aufnahmeort (`lat`/`lon`) und die Blickrichtung
   (Grad, 0 = Nord, 90 = Ost) eintragen. Den Aufnahmeort findet man z. B. in Google Maps per Rechtsklick
   oder in den Foto-Infos des Handys.
3. `sichtfeld` an die Kamera anpassen (Handy quer ca. 45°), bis Foto und Visualisierung im Vorher/Nachher-Regler deckungsgleich sind.
4. `vorherNachher: true` zeigt das Foto im Vergleich „Vorher/Nachher“.

Solange ein Foto fehlt, zeigt die App einen Platzhalter.

## Veröffentlichen (Deploy)

Der Ordner `dist/` ist eine fertige statische Website:

- **Netlify:** auf [app.netlify.com/drop](https://app.netlify.com/drop) den Ordner `dist/` ins Browserfenster ziehen. Fertig.
- **GitHub Pages:** Im Repository unter *Settings → Pages → Source* „GitHub Actions“ wählen. Der Workflow
  `.github/workflows/pages.yml` baut und veröffentlicht die Seite bei jedem Push auf `main`.
- **USB-Stick:** Ordner `dist/` kopieren, `index.html` doppelklicken.

## Technik

- Three.js 0.187.0, Vite 8 (Build als eine einzige HTML-Datei mit `vite-plugin-singlefile`)
- Satellitenbild: Esri World Imagery (kostenlos, mit sichtbarer Quellenangabe), drei Detailstufen:
  Zoom 19 (ca. 18 cm/Pixel) im Umkreis von 180 m, Zoom 16 für die Umgebung, Zoom 13 für die ganze Insel.
  Die Kacheln werden exakt in Web-Mercator-Skalierung für 53,68° N gesetzt.
- Sonnenstand nach astronomischer Formel, Uhrzeit in MEZ/MESZ
- Court nach FIP-Maßen: 20 × 10 m, Rückwände 3 m Glas + 1 m Gitter, Seitenwände gestuftes Glas (2 m bei 3 m Höhe,
  2 m bei 2 m Höhe) und 3 m Gitter, zwei Zugänge je Seite, Netz 0,88/0,92 m
- Lichtausbreitung: vereinfachte Punktquellen-Rechnung mit scharfer Abschirmung. Sie zeigt die Größenordnung
  und ersetzt keine Lichtplanung nach DIN EN 12193.

Quellcode: `src/` (main.js = Ablauf und Werkzeuge, court.js = Court, terrain.js = Boden, lighting.js = Licht,
controls.js = Steuerung, tour.js = Präsentation, panel.js = Konzept-Panel, photos.js = Fotos).

## Ansichten

| Vogelperspektive | Draufsicht mit Platzbedarf |
|---|---|
| ![Vogelperspektive](docs/screenshots/1-vogelperspektive.jpg) | ![Draufsicht](docs/screenshots/2-draufsicht-platzbedarf.jpg) |
| **Spielerperspektive** | **Nacht mit Flutlicht** |
| ![Spielerperspektive](docs/screenshots/3-spielerperspektive.jpg) | ![Nacht](docs/screenshots/4-nacht-flutlicht.jpg) |
