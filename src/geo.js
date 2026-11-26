// Geo-Umrechnung WGS84 <-> lokale Szene (1 Einheit = 1 m).
// Lokales System: x = Osten, z = Süden (also Norden = -z), y = oben.
// Verwendet die Web-Mercator-Projektion mit Maßstabsfaktor cos(lat0),
// damit die Satellitenkacheln exakt (pixelgenau) zur Geometrie passen.

const R = 6378137;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + rad(lat) / 2));

export class Geo {
  constructor(lat0, lon0) {
    this.lat0 = lat0;
    this.lon0 = lon0;
    this.k = R * Math.cos(rad(lat0)); // Meter pro Radiant (Mercator, Maßstab am Ursprung)
    this.y0 = mercY(lat0);
  }
  toLocal(lat, lon) {
    const x = this.k * rad(lon - this.lon0);
    const north = this.k * (mercY(lat) - this.y0);
    return { x, z: -north };
  }
  toLatLon(x, z) {
    const lon = this.lon0 + deg(x / this.k);
    const lat = deg(2 * Math.atan(Math.exp(this.y0 + -z / this.k)) - Math.PI / 2);
    return { lat, lon };
  }
  // Meter pro Pixel einer Kachel-Zoomstufe am Ursprung
  metersPerPixel(z) {
    return (2 * Math.PI * R * Math.cos(rad(this.lat0))) / (256 * 2 ** z);
  }
  // Globale Pixelkoordinate (Web Mercator) für eine Zoomstufe
  static pixel(lat, lon, z) {
    const n = 256 * 2 ** z;
    const x = ((lon + 180) / 360) * n;
    const y = (0.5 - mercY(lat) / (2 * Math.PI)) * n;
    return { x, y };
  }
}

// Sonnenstand (vereinfachter NOAA/Astronomical-Almanac-Algorithmus, Genauigkeit ~0,1°)
// Rückgabe: azimut (Grad ab Nord im Uhrzeigersinn), hoehe (Grad über Horizont)
export function sunPosition(date, lat, lon) {
  const d = date.getTime() / 86400000 - 10957.5; // Tage seit J2000.0
  const L = (280.46 + 0.9856474 * d) % 360;
  const g = rad((357.528 + 0.9856003 * d) % 360);
  const lambda = rad(L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
  const eps = rad(23.439 - 0.0000004 * d);
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const H = rad(gmst * 15 + lon) - ra;
  const phi = rad(lat);
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
  return { azimut: (deg(az) + 360) % 360, hoehe: deg(alt) };
}

// Deutsche Ortszeit (MEZ/MESZ) -> Date (UTC), unabhängig von der Zeitzone des Geräts
export function berlinTime(year, month, day, hour, minute) {
  const lastSunday = (m) => {
    const d = new Date(Date.UTC(year, m + 1, 0));
    return d.getUTCDate() - d.getUTCDay();
  };
  const utcGuess = Date.UTC(year, month - 1, day, hour - 1, minute);
  const dstStart = Date.UTC(year, 2, lastSunday(2), 1);
  const dstEnd = Date.UTC(year, 9, lastSunday(9), 1);
  const offset = utcGuess >= dstStart - 3600000 && utcGuess < dstEnd ? 2 : 1;
  return new Date(Date.UTC(year, month - 1, day, hour - offset, minute));
}
