import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ------------------------------------------------------------------
// Umgebung: Gebäudeklötze, Vorplatz, Bank, Schild, Fahrradständer, Dünengras
// ------------------------------------------------------------------

function gableRoof(w, d, h) {
  // Satteldach, First entlang der längeren Seite
  const alongX = w >= d;
  const span = alongX ? d : w, len = alongX ? w : d;
  const s = new THREE.Shape();
  s.moveTo(-span / 2 - 0.3, 0); s.lineTo(span / 2 + 0.3, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len + 0.4, bevelEnabled: false });
  g.translate(0, 0, -(len + 0.4) / 2);
  if (alongX) g.rotateY(Math.PI / 2);
  return g;
}

export function createBuildings(cfg, heightAt) {
  const group = new THREE.Group();
  group.name = 'gebaeude';
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe7e1d6, roughness: 0.9 });
  const boxes = []; // für Kollision und Abstandsmessung
  const roofsByColor = new Map();
  const walls = [];
  for (const b of cfg.gebaeude) {
    const x = b.ost, z = -b.nord;
    const y0 = Math.min(heightAt(x, z), heightAt(x - b.breite / 2, z), heightAt(x + b.breite / 2, z));
    const wg = new THREE.BoxGeometry(b.breite, b.hoehe + 0.5, b.tiefe);
    wg.translate(x, y0 + (b.hoehe - 0.5) / 2, z);
    walls.push(wg);
    const rg = b.dach > 1.2 ? gableRoof(b.breite, b.tiefe, b.dach) : new THREE.BoxGeometry(b.breite + 0.4, Math.max(0.3, b.dach), b.tiefe + 0.4).translate(0, Math.max(0.3, b.dach) / 2, 0);
    rg.translate(x, y0 + b.hoehe, z);
    if (!roofsByColor.has(b.dachfarbe)) roofsByColor.set(b.dachfarbe, []);
    roofsByColor.get(b.dachfarbe).push(rg);
    boxes.push({ name: b.name, typ: b.typ, minX: x - b.breite / 2, maxX: x + b.breite / 2, minZ: z - b.tiefe / 2, maxZ: z + b.tiefe / 2, top: y0 + b.hoehe + b.dach });
  }
  const wm = new THREE.Mesh(mergeGeometries(walls), wallMat);
  wm.castShadow = true; wm.receiveShadow = true;
  group.add(wm);
  for (const [color, gs] of roofsByColor) {
    const m = new THREE.Mesh(mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g))), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
    m.castShadow = true;
    group.add(m);
  }
  return { group, boxes };
}

function paverTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8f8a80';
  ctx.fillRect(0, 0, 256, 256);
  const bw = 64, bh = 32;
  for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) {
    const x = k * bw + (r % 2 ? bw / 2 : 0), y = r * bh;
    const v = 190 + Math.random() * 30;
    ctx.fillStyle = `rgb(${v},${v - 8},${v - 22})`;
    ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function signTexture(title, sub) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0b2545';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = '#e8dcc4';
  ctx.fillRect(0, 440, 1024, 72);
  // Logo: Schläger + Ball (Platzhalter)
  ctx.save();
  ctx.translate(150, 225);
  ctx.fillStyle = '#1f5fbf';
  ctx.beginPath(); ctx.ellipse(0, -30, 70, 90, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0b2545';
  for (let i = -2; i <= 2; i++) for (let j = -3; j <= 2; j++) { ctx.beginPath(); ctx.arc(i * 22, j * 22 - 20, 5, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#1f5fbf'; ctx.fillRect(-12, 50, 24, 90);
  ctx.fillStyle = '#d7ff3a'; ctx.beginPath(); ctx.arc(70, 70, 26, 0, 7); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 110px Helvetica, Arial, sans-serif';
  ctx.fillText(title.split(' ')[0], 290, 220);
  ctx.fillStyle = '#e8dcc4';
  ctx.font = '600 90px Helvetica, Arial, sans-serif';
  ctx.fillText(title.split(' ').slice(1).join(' '), 290, 330);
  ctx.fillStyle = '#0b2545';
  ctx.font = '600 40px Helvetica, Arial, sans-serif';
  ctx.fillText(sub, 40, 490);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function grassTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 110; i++) {
    const x = 64 + (Math.random() - 0.5) * 60;
    const lean = (Math.random() - 0.5) * 80;
    const h = 110 + Math.random() * 140;
    const g = 120 + Math.random() * 70;
    const dry = Math.random() < 0.3;
    ctx.strokeStyle = dry ? `rgb(${g + 50},${g + 40},${g - 10})` : `rgb(${g - 10},${g + 15},${g - 30})`;
    ctx.lineWidth = 1 + Math.random() * 1.2;
    ctx.beginPath(); ctx.moveTo(x, 256); ctx.quadraticCurveTo(x + lean * 0.3, 256 - h * 0.6, x + lean, 256 - h); ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Dünengras als instanzierte Kreuz-Quads
export function createGrass(points, scale = 1) {
  const q1 = new THREE.PlaneGeometry(0.9, 0.75); q1.translate(0, 0.37, 0);
  const q2 = q1.clone().rotateY(Math.PI / 2);
  const geo = mergeGeometries([q1, q2]);
  const mat = new THREE.MeshStandardMaterial({ map: grassTexture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1, color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geo, mat, points.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  points.forEach((pt, i) => {
    const k = scale * (0.7 + Math.random() * 0.8);
    s.set(k, k * (0.8 + Math.random() * 0.5), k);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI);
    p.set(pt.x, pt.y, pt.z);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  });
  mesh.frustumCulled = false;
  return mesh;
}

export function createDuneGrass(heightAt, radius = 150, count = 5000) {
  const pts = [];
  let tries = 0;
  while (pts.length < count && tries < count * 20) {
    tries++;
    const x = (Math.random() - 0.5) * 2 * radius, z = (Math.random() - 0.5) * 2 * radius;
    const h = heightAt(x, z);
    if (h < 1.2) continue;
    pts.push({ x, y: h - 0.05, z });
  }
  const m = createGrass(pts, 1.1);
  m.name = 'duenengras';
  return m;
}

// Ausstattung rund um den Court (lokal im Court-System, mitbewegt)
export function createCourtSurroundings(cfg) {
  const group = new THREE.Group();
  const C = cfg.court;
  const PB = C.platzbedarf.breite / 2, PL = C.platzbedarf.laenge / 2;
  const colliders = []; // lokale AABBs

  // Vorplatz (Pflaster) an der Eingangsseite (-x)
  const pw = 4.5, pl = 12;
  const tex = paverTexture();
  tex.repeat.set(pw / 1.2, pl / 1.2);
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.3, pl), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  plaza.position.set(-PB - pw / 2, -0.15 - 0.012, 0);
  plaza.receiveShadow = true;
  plaza.name = 'vorplatz';
  group.add(plaza);
  const px = -PB - pw / 2;

  const wood = new THREE.MeshStandardMaterial({ color: 0x9b7653, roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.5, metalness: 0.5 });
  const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // Bank
  const bench = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 0.1), wood);
    s.position.set(0, 0.45, -0.18 + i * 0.12);
    bench.add(shadowed(s));
  }
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.03), wood);
    s.position.set(0, 0.6 + i * 0.13, -0.25);
    s.rotation.x = -0.15;
    bench.add(shadowed(s));
  }
  for (const x of [-0.75, 0.75]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.5), dark);
    l.position.set(x, 0.225, -0.05);
    bench.add(shadowed(l));
  }
  bench.rotation.y = -Math.PI / 2; // Blick zum Court (+x)
  bench.position.set(px - 1.2, 0, -3.5);
  group.add(bench);
  colliders.push({ minX: px - 1.6, maxX: px - 0.8, minZ: -4.5, maxZ: -2.5 });

  // Schild "Padelspot Juist"
  const sign = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 0.06), [dark, dark, dark, dark, new THREE.MeshStandardMaterial({ map: signTexture(cfg.projekt.name, 'Padel für Insulaner & Gäste'), roughness: 0.6 }), dark]);
  board.position.y = 1.65;
  sign.add(shadowed(board));
  for (const x of [-0.95, 0.95]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 0.08), dark);
    p.position.set(x, 1.1, -0.06);
    sign.add(shadowed(p));
  }
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(-PB - pw - 0.4, 0, 4.2);
  group.add(sign);
  colliders.push({ minX: -PB - pw - 0.6, maxX: -PB - pw - 0.2, minZ: 3, maxZ: 5.4 });

  // Fahrradständer + Fahrräder (Juist ist autofrei)
  const rack = new THREE.Group();
  const bikeColors = [0x2d6a8e, 0xc9473b, 0x2f2f2f, 0x6b8e4e, 0xe0c341];
  for (let i = 0; i < 5; i++) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.025, 8, 24, Math.PI), dark);
    hoop.position.set(0, 0, i * 0.85);
    rack.add(shadowed(hoop));
    if (i < 4) rack.add(makeBike(bikeColors[i], 0.3, i * 0.85 + 0.42));
  }
  rack.position.set(px - 0.9, 0, 1.2);
  group.add(rack);
  colliders.push({ minX: px - 2, maxX: px + 0.2, minZ: 0.8, maxZ: 5 });

  // Bepflanzung: Dünengras-Streifen an den übrigen Seiten
  const pts = [];
  const add = (x0, x1, z0, z1, n) => { for (let i = 0; i < n; i++) pts.push({ x: x0 + Math.random() * (x1 - x0), y: -0.05, z: z0 + Math.random() * (z1 - z0) }); };
  add(PB + 0.3, PB + 1.6, -PL - 1, PL + 1, 160);
  add(-PB - 0.2, PB + 1.6, -PL - 1.6, -PL - 0.3, 70);
  add(-PB - 0.2, PB + 1.6, PL + 0.3, PL + 1.6, 70);
  const plants = createGrass(pts, 1.0);
  group.add(plants);

  return { group, colliders };
}

function makeBike(color, x, z) {
  const g = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.4 });
  const tire = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  for (const dx of [-0.52, 0.52]) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 8, 28), tire);
    w.position.set(dx, 0.35, 0);
    g.add(w);
  }
  const tube = (ax, ay, bx, by) => {
    const len = Math.hypot(bx - ax, by - ay);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 6), frame);
    m.position.set((ax + bx) / 2, (ay + by) / 2, 0);
    m.rotation.z = Math.atan2(by - ay, bx - ax) - Math.PI / 2;
    g.add(m);
  };
  tube(-0.52, 0.35, -0.05, 0.35); tube(-0.05, 0.35, -0.2, 0.85); tube(-0.05, 0.35, 0.38, 0.8);
  tube(-0.2, 0.85, 0.38, 0.8); tube(0.52, 0.35, 0.38, 0.8); tube(-0.52, 0.35, -0.2, 0.85);
  tube(0.38, 0.8, 0.36, 1.0);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 6), frame);
  bar.rotation.x = Math.PI / 2; bar.position.set(0.36, 1.0, 0); g.add(bar);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 0.12), tire);
  seat.position.set(-0.2, 0.9, 0); g.add(seat);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.35), new THREE.MeshStandardMaterial({ color: 0x8a6d4a, roughness: 0.9 }));
  basket.position.set(0.55, 0.95, 0); g.add(basket);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.position.set(x, 0, z); // Fahrrad steht in x-Richtung, Bügel daneben
  return g;
}
