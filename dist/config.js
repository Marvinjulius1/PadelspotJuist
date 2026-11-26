/*
 * ============================================================
 *  PADELSPOT JUIST – Konfiguration
 * ============================================================
 *  Diese Datei kann mit jedem Texteditor geändert werden.
 *  Nach dem Speichern einfach die Seite neu laden (F5).
 *
 *  Koordinaten: WGS84 (wie Google Maps). Winkel in Grad,
 *  im Uhrzeigersinn von Nord (0 = Längsachse Nord-Süd, 90 = Ost-West).
 *  Längen in Metern.
 * ============================================================
 */
window.PADEL_CONFIG = {

  projekt: {
    name: 'Padelspot Juist',
    untertitel: 'Panorama-Padel-Court am Sportplatz Dünenkessel',
    ort: 'Sportplatz Dünenkessel, 26571 Juist',
  },

  // Mittelpunkt der Satellitenkarte (Szenen-Ursprung). Normalerweise nicht ändern.
  karte: {
    lat: 53.6773301,
    lon: 6.9831876,
    detailRadius: 181,   // m – hochaufgelöste Kacheln (Zoom 19) rund um den Mittelpunkt
    dueneHoehe: 6,       // m – max. Höhe der vereinfachten Dünen (0 = flach)
  },

  // Standort-Varianten. Umschalter "Standort A / B / C" im Platzierungs-Modus.
  // lat/lon = Mittelpunkt des Courts, drehung = Längsachse in Grad zu Nord,
  // hoeheUeberGrund = Aufbauhöhe des Bodens (z. B. Unterbau / Fundament).
  standorte: [
    { id: 'A', name: 'Rasenstück am Vereinsheim (Süd)', lat: 53.677384,  lon: 6.9835668, drehung: 0,  hoeheUeberGrund: 0.1 },
    { id: 'B', name: 'Fläche zwischen Halle und Kleinspielfeld', lat: 53.6778691, lon: 6.9834606, drehung: 90, hoeheUeberGrund: 0.1 },
    { id: 'C', name: 'Große Rasenfläche Süd-Ost', lat: 53.6771325, lon: 6.9836123, drehung: 0,  hoeheUeberGrund: 0.1 },
  ],
  aktiverStandort: 'A',

  // Court-Maße nach FIP-Standard (Panorama-Court)
  court: {
    laenge: 20, breite: 10,
    aufschlaglinieAbstandNetz: 6.95,
    linienbreite: 0.05,
    rueckwandGlasHoehe: 3, rueckwandGitterHoehe: 1,
    // Seitenwand-Glas von jeder Ecke aus: Abschnitte (Länge, Glashöhe). Darüber Gitter bis zur Stufe.
    seitenGlas: [ { laenge: 2, hoehe: 3, gesamthoehe: 4 }, { laenge: 2, hoehe: 2, gesamthoehe: 3 } ],
    seitenGitterHoehe: 3,
    tuerBreite: 1.0, tuerHoehe: 2.0, tuerAbstandNetz: 1.7, // Mitte der Tür ab Netz
    netzHoeheMitte: 0.88, netzHoehePfosten: 0.92,
    glasDicke: 0.012,
    lichtmastHoehe: 6,
    farbeBoden: '#1f5fbf',      // Kunstrasen Blau
    farbeStahl: '#111214',      // Schwarzes Stahlgitter / Pfosten
    // Flutlicht: 4 Masten mit je 2 LED-Strahlern (einer Richtung Netz, einer Richtung Rückwand)
    flutlichtLichtstaerke: 6000,  // cd je Strahler (vereinfachte Annahme)
    flutlichtAbstrahlwinkel: 40,  // Grad (halber Öffnungswinkel, scharfe Abschirmung)
    flutlichtNeigung: 20,         // Grad aus der Senkrechten Richtung Spielfeldmitte
    flutlichtNeigungLaengs: 22,   // Grad aus der Senkrechten Richtung Netz bzw. Rückwand
    platzbedarf: { laenge: 22, breite: 12 },
  },

  // Gebäude als einfache Klötze (aus dem Satellitenbild geschätzt!).
  // ost/nord = Mitte in Metern relativ zum Kartenmittelpunkt; typ "wohnhaus" zählt für den Abstands-Check.
  gebaeude: [
    { name: 'Sporthalle',            ost: 16.5, nord: 79,  breite: 39, tiefe: 26, hoehe: 7,   dach: 1.5, dachfarbe: '#4a4f55', typ: 'sport' },
    { name: 'Vereinsheim Nord',      ost: 0.5,  nord: 53,  breite: 9,  tiefe: 8,  hoehe: 3.2, dach: 2.2, dachfarbe: '#b5533c', typ: 'sport' },
    { name: 'Vereinsheim Süd',       ost: 12,   nord: 7,   breite: 6,  tiefe: 6,  hoehe: 3,   dach: 2,   dachfarbe: '#b5533c', typ: 'sport' },
    { name: 'Gebäudekomplex Nordost', ost: 124.5, nord: 61, breite: 49, tiefe: 14, hoehe: 9,  dach: 4,   dachfarbe: '#c4593f', typ: 'sonstig' },
    { name: 'Gebäudekomplex Ostflügel', ost: 136.5, nord: 87.5, breite: 13, tiefe: 39, hoehe: 9, dach: 4, dachfarbe: '#c4593f', typ: 'sonstig' },
    { name: 'Gebäudekomplex Hof',    ost: 105,  nord: 74.5, breite: 28, tiefe: 21, hoehe: 7,  dach: 1,   dachfarbe: '#4d5359', typ: 'sonstig' },
    { name: 'Gebäudekomplex Süd',    ost: 139.5, nord: 38, breite: 41, tiefe: 18, hoehe: 8,   dach: 4,   dachfarbe: '#c4593f', typ: 'sonstig' },
    { name: 'Wohnhaus Ost 1', ost: 136.5, nord: -15, breite: 13, tiefe: 14, hoehe: 5, dach: 4, dachfarbe: '#b5533c', typ: 'wohnhaus' },
    { name: 'Wohnhaus Ost 2', ost: 170,   nord: -20, breite: 12, tiefe: 12, hoehe: 5, dach: 4, dachfarbe: '#8c4a3a', typ: 'wohnhaus' },
    { name: 'Wohnhaus Ost 3', ost: 188,   nord: -24, breite: 11, tiefe: 12, hoehe: 5, dach: 4, dachfarbe: '#b5533c', typ: 'wohnhaus' },
    { name: 'Wohnhaus Ost 4', ost: 140,   nord: -51, breite: 14, tiefe: 16, hoehe: 5, dach: 4, dachfarbe: '#8c4a3a', typ: 'wohnhaus' },
    { name: 'Wohnhaus Süd 1', ost: -144, nord: -100, breite: 14, tiefe: 15, hoehe: 5, dach: 4, dachfarbe: '#b5533c', typ: 'wohnhaus' },
    { name: 'Wohnhaus Süd 2', ost: -121, nord: -100, breite: 14, tiefe: 15, hoehe: 5, dach: 4, dachfarbe: '#8c4a3a', typ: 'wohnhaus' },
    { name: 'Wohnhaus Süd 3', ost: -98,  nord: -100, breite: 14, tiefe: 15, hoehe: 5, dach: 4, dachfarbe: '#b5533c', typ: 'wohnhaus' },
    { name: 'Wohnhaus Süd 4', ost: -77,  nord: -100, breite: 14, tiefe: 15, hoehe: 5, dach: 4, dachfarbe: '#8c4a3a', typ: 'wohnhaus' },
    { name: 'Wohnhaus Süd 5', ost: -52,  nord: -100, breite: 14, tiefe: 15, hoehe: 5, dach: 4, dachfarbe: '#b5533c', typ: 'wohnhaus' },
    { name: 'Wohnhaus Süd 6', ost: -24,  nord: -100, breite: 16, tiefe: 15, hoehe: 5, dach: 4, dachfarbe: '#8c4a3a', typ: 'wohnhaus' },
    { name: 'Wohnhaus Süd 7', ost: 4,    nord: -100, breite: 14, tiefe: 15, hoehe: 5, dach: 4, dachfarbe: '#b5533c', typ: 'wohnhaus' },
    { name: 'Wohnhaus Süd 8', ost: 27,   nord: -100, breite: 14, tiefe: 15, hoehe: 5, dach: 4, dachfarbe: '#8c4a3a', typ: 'wohnhaus' },
    { name: 'Wohnhaus Süd 9', ost: 61,   nord: -88,  breite: 14, tiefe: 14, hoehe: 5, dach: 4, dachfarbe: '#b5533c', typ: 'wohnhaus' },
    { name: 'Wohnhaus Süd 10', ost: 98,  nord: -88,  breite: 14, tiefe: 14, hoehe: 5, dach: 4, dachfarbe: '#8c4a3a', typ: 'wohnhaus' },
    { name: 'Wohnhaus Süd 11', ost: 128, nord: -88,  breite: 13, tiefe: 14, hoehe: 5, dach: 4, dachfarbe: '#b5533c', typ: 'wohnhaus' },
    { name: 'Wohnhaus Süd 12', ost: 150, nord: -88,  breite: 13, tiefe: 14, hoehe: 5, dach: 4, dachfarbe: '#8c4a3a', typ: 'wohnhaus' },
  ],

  // Foto-Hotspots. Fotos in den Ordner assets/fotos/ legen und hier eintragen.
  // Position: lat/lon des Aufnahmeorts, blickrichtung in Grad (0 = Nord, 90 = Ost),
  // augenhoehe in m, brennweite als Sichtfeld (vertikal, Grad; Handy-Hauptkamera hochkant ≈ 60, quer ≈ 45).
  // vorherNachher: true = Foto erscheint im Vorher/Nachher-Vergleich.
  // Solange die Datei fehlt, wird ein Platzhalter gezeigt.
  fotos: [
    { datei: 'assets/fotos/standort-1.jpg', titel: 'Blick vom Vereinsheim auf die Fläche', lat: 53.6772404, lon: 6.9834000, blickrichtung: 40,  augenhoehe: 1.6, sichtfeld: 45, vorherNachher: true },
    { datei: 'assets/fotos/standort-2.jpg', titel: 'Blick von Süden',                     lat: 53.6771864, lon: 6.9835668, blickrichtung: 0,   augenhoehe: 1.6, sichtfeld: 45, vorherNachher: true },
    { datei: 'assets/fotos/standort-3.jpg', titel: 'Blick vom Kleinspielfeld',            lat: 53.6775457, lon: 6.9835820, blickrichtung: 180, augenhoehe: 1.6, sichtfeld: 45, vorherNachher: false },
  ],

  // Texte der Präsentations-Tour (Reihenfolge = Folien). Leer lassen = Standardtext.
  tour: [
    { titel: 'Juist aus der Luft', text: 'Die autofreie Insel zwischen Nordsee und Wattenmeer.' },
    { titel: 'Anflug auf den Dünenkessel', text: 'Der Sportplatz Dünenkessel – geschützt zwischen den Dünen.' },
    { titel: 'Der Standort', text: 'Direkt am Vereinsheim, auf dem Gelände der bestehenden Sportanlage.' },
    { titel: 'Rundgang', text: 'Panorama-Court nach FIP-Standard: 20 × 10 m, 12-mm-Sicherheitsglas, schwarzes Stahlgitter.' },
    { titel: 'Rundgang', text: 'Zugang über den Vorplatz mit Fahrradständern – Juist ist autofrei.' },
    { titel: 'Rundgang', text: 'Kompakte Fläche: ca. 22 × 12 m inklusive Umgang.' },
    { titel: 'Rundgang', text: 'Dünengras-Bepflanzung bindet den Court in die Landschaft ein.' },
    { titel: 'Blick vom Spielfeld', text: 'Spielerperspektive in Augenhöhe (1,75 m) hinter der Aufschlaglinie.' },
    { titel: 'Abends mit Flutlicht', text: 'LED-Strahler mit scharfer Abschirmung: Das Licht bleibt auf dem Spielfeld.' },
  ],

  // Satellitenbild (Esri World Imagery – frei nutzbar mit Quellenangabe)
  satellit: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Satellitenbild: Esri, Maxar, Earthstar Geographics, GIS User Community',
  },
};
