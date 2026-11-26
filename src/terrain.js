import * as THREE from 'three';
import { Geo } from './geo.js';

// ------------------------------------------------------------------
// Boden: Satellitenkacheln in drei Detailstufen + vereinfachte Dünen.
// ------------------------------------------------------------------

// Flache Bereiche (Sportanlage, Bebauung) in lokalen Metern relativ zum
// Kartenmittelpunkt: [ostMin, ostMax, nordMin, nordMax]. Außerhalb: Dünen.
const FLAT_ZONES = [
  [-124, 6, -17, 55],   // Fußballplatz
  [-8, 68, -44, 72],    // Rasen/Kleinspielfeld/Vereinsheim
  [-12, 42, 58, 100],   // Sporthalle
  [78, 172, 18, 118],   // Gebäudekomplex Nordost
  [118, 300, -110, 2],  // Wohnhäuser Ost
  [-300, 300, -400, -78], // Ortslage Süd / Deich
];

// Wertrauschen (deterministisch)
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

export function createHeightFn(maxHeight, radius) {
  return function heightAt(x, z) {
    if (maxHeight <= 0) return 0;
    const ost = x, nord = -z;
    // Abstand zur nächsten flachen Zone
    let dist = Infinity;
    for (const [a, b, c, d] of FLAT_ZONES) {
      const dx = Math.max(a - ost, 0, ost - b);
      const dy = Math.max(c - nord, 0, nord - d);
      dist = Math.min(dist, Math.hypot(dx, dy));
    }
    const mask = smooth(0, 22, dist);
    const edge = 1 - smooth(radius * 0.72, radius * 0.98, Math.max(Math.abs(x), Math.abs(z)));
    if (mask <= 0 || edge <= 0) return 0;
    const n = noise(x / 38, z / 38) * 0.6 + noise(x / 16 + 7, z / 16 + 3) * 0.3 + noise(x / 7 + 1, z / 7 + 9) * 0.1;
    return maxHeight * mask * edge * (0.35 + 0.65 * n);
  };
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

// Setzt ein Kachel-Mosaik in eine Canvas: exakt zentriert auf lat/lon
async function buildTileCanvas({ lat, lon, zoom, width, height, url, onTile }) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9a9a7c';
  ctx.fillRect(0, 0, width, height);
  const c = Geo.pixel(lat, lon, zoom);
  const x0 = c.x - width / 2, y0 = c.y - height / 2;
  const tiles = [];
  for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + width) / 256); tx++)
    for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + height) / 256); ty++) tiles.push([tx, ty]);
  let ok = 0;
  const queue = tiles.slice();
  const worker = async () => {
    while (queue.length) {
      const [tx, ty] = queue.shift();
      try {
        const img = await loadImage(url.replace('{z}', zoom).replace('{x}', tx).replace('{y}', ty));
        ctx.drawImage(img, Math.round(tx * 256 - x0), Math.round(ty * 256 - y0));
        ok++;
      } catch (e) { /* offline oder Kachel fehlt */ }
      onTile && onTile();
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return { canvas, ok, total: tiles.length };
}

function sandCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b9b48f';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = `rgba(${90 + Math.random() * 60},${110 + Math.random() * 50},${70 + Math.random() * 30},0.25)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  return c;
}

function edgeFade() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const e = Math.min(x, y, 127 - x, 127 - y) / 127;
    const v = Math.round(255 * smooth(0, 0.12, e));
    const i = (y * 128 + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}

export async function createTerrain({ scene, renderer, geo, cfg, onProgress }) {
  const { lat, lon } = cfg.karte;
  const url = cfg.satellit.url;
  const heightAt = createHeightFn(cfg.karte.dueneHoehe ?? 6, cfg.karte.detailRadius ?? 181);
  const group = new THREE.Group();
  group.name = 'terrain';
  scene.add(group);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const layers = [
    { zoom: 19, w: 2048, h: 2048, y: 0, detail: true },
    { zoom: 16, w: 2048, h: 2048, y: -0.6 },
    { zoom: 13, w: 2048, h: 1024, y: -2.0 },
  ];
  let done = 0, total = 0;
  for (const l of layers) {
    const c = Geo.pixel(lat, lon, l.zoom);
    total += (Math.floor((c.x + l.w / 2) / 256) - Math.floor((c.x - l.w / 2) / 256) + 1) *
             (Math.floor((c.y + l.h / 2) / 256) - Math.floor((c.y - l.h / 2) / 256) + 1);
  }

  // Meer/Watt als Hintergrund bis zum Horizont
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(400000, 400000),
    new THREE.MeshStandardMaterial({ color: 0x4f6762, roughness: 0.6 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -3;
  sea.receiveShadow = false;
  group.add(sea);

  let detailMesh = null;
  let anyTiles = 0;
  for (const l of layers) {
    const mpp = geo.metersPerPixel(l.zoom);
    const W = l.w * mpp, H = l.h * mpp;
    const { canvas, ok } = await buildTileCanvas({
      lat, lon, zoom: l.zoom, width: l.w, height: l.h, url,
      onTile: () => onProgress && onProgress(++done / total),
    });
    anyTiles += ok;
    if (ok && l.zoom === 13) {
      // Meeresfarbe aus dem Rand des Übersichtsbilds übernehmen → kein harter Übergang
      const ctx2 = canvas.getContext('2d');
      let r = 0, g = 0, b = 0, n = 0;
      for (const [x, y, w, h] of [[0, 0, l.w, 6], [0, l.h - 6, l.w, 6], [0, 0, 6, l.h], [l.w - 6, 0, 6, l.h]]) {
        const d = ctx2.getImageData(x, y, w, h).data;
        for (let i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      }
      sea.material.color.setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace);
    }
    const tex = new THREE.CanvasTexture(ok ? canvas : sandCanvas());
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    if (!ok) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(W / 40, H / 40); }
    let geom;
    if (l.detail) {
      const seg = 220;
      geom = new THREE.PlaneGeometry(W, H, seg, seg);
      geom.rotateX(-Math.PI / 2);
      const pos = geom.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
      geom.computeVertexNormals();
    } else {
      geom = new THREE.PlaneGeometry(W, H);
      geom.rotateX(-Math.PI / 2);
    }
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0 });
    if (!l.detail) {
      // Ränder weich in die nächstgröbere Ebene / das Meer überblenden
      mat.alphaMap = edgeFade();
      mat.transparent = true;
    }
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.y = l.y;
    mesh.receiveShadow = !!l.detail;
    mesh.name = l.detail ? 'ground' : 'ground-lod';
    group.add(mesh);
    if (l.detail) detailMesh = mesh;
  }
  return { group, ground: detailMesh, heightAt, online: anyTiles > 0 };
}
