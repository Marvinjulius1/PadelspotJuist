import * as THREE from 'three';

// ------------------------------------------------------------------
// Präsentations-Tour: feste Kamerapunkte ("Folien") + automatische Fahrt.
// Punkte werden relativ zum Court berechnet, damit sie bei jedem Standort passen.
// ------------------------------------------------------------------
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function buildSlides(court, texts = []) {
  // court: { pos: Vector3 (Mitte, Bodenhöhe), rot: Radiant (rotation.y) }
  const L = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), court.rot).add(court.pos);
  const W = (x, y, z) => new THREE.Vector3(x, y, z).add(court.pos); // weltachsen-bezogen (Nord oben)
  const orbit = (deg, r, h, title, text) => {
    const a = THREE.MathUtils.degToRad(deg) + court.rot;
    return { title, text, orbit: { a, r, h }, pos: court.pos.clone().add(new THREE.Vector3(Math.sin(a) * r, h, Math.cos(a) * r)), target: L(0, 1.2, 0) };
  };
  const slides = [
    { title: 'Juist aus der Luft', text: 'Die autofreie Insel – 17 km lang, zwischen Nordsee und Wattenmeer.', pos: W(-1200, 5200, 6800), target: W(0, 0, -400), dur: 0 },
    { title: 'Anflug auf den Dünenkessel', text: 'Der Sportplatz liegt geschützt im Dünenkessel, nördlich des Ortskerns.', pos: W(-260, 300, 420), target: W(0, 0, 0), dur: 6 },
    { title: 'Der Standort', text: 'Neben dem Vereinsheim – bestehende Sportanlage, kurze Wege, keine neue Versiegelung im Dünengebiet.', pos: L(-55, 48, 40), target: L(0, 0, 0), dur: 5 },
    orbit(-60, 26, 7, 'Rundgang', 'Panorama-Court nach FIP-Standard: 20 × 10 m, 12-mm-Sicherheitsglas, schwarzes Stahlgitter.'),
    orbit(30, 24, 5, 'Rundgang', 'Zugang über den Vorplatz mit Fahrradständern – Juist ist autofrei.'),
    orbit(120, 26, 6, 'Rundgang', 'Kompakte Fläche: ca. 22 × 12 m inklusive Umgang.'),
    orbit(210, 25, 8, 'Rundgang', 'Dünengras-Bepflanzung bindet den Court in die Landschaft ein.'),
    { title: 'Blick vom Spielfeld', text: 'Spielerperspektive in Augenhöhe (1,75 m) hinter der Grundlinie.', pos: L(1.5, 1.75, 8.6), target: L(-0.5, 1.0, -6), dur: 5 },
    { title: 'Abends mit Flutlicht', text: 'LED-Strahler mit scharfer Abschirmung: Licht bleibt auf dem Spielfeld.', pos: L(-38, 14, 30), target: L(0, 1, 0), dur: 5, zeit: 'nacht' },
  ];
  slides.forEach((s, i) => { const t = texts[i]; if (t) { if (t.titel) s.title = t.titel; if (t.text) s.text = t.text; } });
  return slides;
}

export class Tour {
  constructor({ camera, onSlide, onEnd, onTime }) {
    this.camera = camera;
    this.onSlide = onSlide; this.onEnd = onEnd; this.onTime = onTime;
    this.slides = [];
    this.index = -1;
    this.anim = null;
    this.playing = false;
    this.dwell = 0;
    this.target = new THREE.Vector3();
  }
  start(slides, auto = true) {
    this.slides = slides;
    this.playing = auto;
    this.index = -1;
    this.jumpTo(0, true);
  }
  stop() { this.playing = false; this.anim = null; }
  next() { if (this.index < this.slides.length - 1) this.go(this.index + 1); else if (this.playing) { this.playing = false; this.onEnd && this.onEnd(); } }
  prev() { if (this.index > 0) this.go(this.index - 1); }
  jumpTo(i) {
    const s = this.slides[i];
    this.index = i;
    this.camera.position.copy(s.pos);
    this.target.copy(s.target);
    this.camera.lookAt(this.target);
    this.anim = null;
    this.dwell = 3.5;
    this.onSlide && this.onSlide(i, s);
    this.onTime && this.onTime(s.zeit || 'tag');
  }
  go(i) {
    const from = this.slides[this.index] || { pos: this.camera.position.clone(), target: this.target.clone() };
    const to = this.slides[i];
    const p0 = this.camera.position.clone(), t0 = this.target.clone();
    let dur = to.dur || 4;
    if (!this.playing) dur = Math.min(dur, 2.5);
    const orbitPair = from.orbit && to.orbit;
    let a0 = 0, a1 = 0;
    if (orbitPair) {
      a0 = from.orbit.a; a1 = to.orbit.a;
      while (a1 - a0 > Math.PI) a1 -= Math.PI * 2;
      while (a1 - a0 < -Math.PI) a1 += Math.PI * 2;
      dur = this.playing ? 5 : 2.5;
    }
    this.index = i;
    this.anim = { t: 0, dur, p0, t0, to, orbitPair, a0, a1, from };
    this.onSlide && this.onSlide(i, to);
    this.onTime && this.onTime(to.zeit || 'tag');
  }
  update(dt) {
    if (this.anim) {
      const A = this.anim;
      A.t = Math.min(1, A.t + dt / A.dur);
      const k = ease(A.t);
      if (A.orbitPair) {
        const center = A.to.target;
        const a = A.a0 + (A.a1 - A.a0) * k;
        const r = A.from.orbit.r + (A.to.orbit.r - A.from.orbit.r) * k;
        const h = A.from.orbit.h + (A.to.orbit.h - A.from.orbit.h) * k;
        const base = A.to.pos.clone().sub(new THREE.Vector3(Math.sin(A.a1) * A.to.orbit.r, A.to.orbit.h, Math.cos(A.a1) * A.to.orbit.r));
        this.camera.position.set(base.x + Math.sin(a) * r, base.y + h, base.z + Math.cos(a) * r);
        this.target.copy(center);
      } else {
        // Höhe logarithmisch interpolieren → natürlicher "Anflug"
        const y0 = Math.max(1, A.p0.y), y1 = Math.max(1, A.to.pos.y);
        const y = Math.exp(Math.log(y0) + (Math.log(y1) - Math.log(y0)) * k);
        const kh = y0 > y1 * 3 ? 1 - Math.pow(1 - k, 2.2) : k; // horizontal etwas früher ankommen beim Abstieg
        this.camera.position.lerpVectors(A.p0, A.to.pos, kh);
        this.camera.position.y = y;
        this.target.lerpVectors(A.t0, A.to.target, k);
      }
      this.camera.lookAt(this.target);
      if (A.t >= 1) { this.anim = null; this.dwell = this.slides[this.index].orbit ? 0.3 : 3.2; }
    } else if (this.playing) {
      this.dwell -= dt;
      if (this.dwell <= 0) this.next();
    }
  }
}
