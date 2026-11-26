import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ------------------------------------------------------------------
// Panorama-Padel-Court nach FIP. Lokales System des Courts:
// Mittelpunkt auf Spielfeldhöhe, x = quer (Breite 10 m), z = längs (20 m),
// Netz bei z = 0, Rückwände bei z = ±10, Seitenwände bei x = ±5.
// ------------------------------------------------------------------

function turfTexture(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 512);
  // Faserstruktur Kunstrasen
  for (let i = 0; i < 26000; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    const l = Math.random() < 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${l},${l},${l},${0.03 + Math.random() * 0.05})`;
    ctx.fillRect(x, y, 1, 2 + Math.random() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 10);
  t.anisotropy = 8;
  return t;
}

// Geschweißtes Stahlgitter (Maschenweite ~5 cm) als Alpha-Textur
function meshTexture(cells = 4, wire = 3, size = 64, bg = 0) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = `rgb(${bg},${bg},${bg})`;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#fff';
  const step = size / cells;
  for (let i = 0; i < cells; i++) {
    ctx.fillRect(i * step, 0, wire, size);
    ctx.fillRect(0, i * step, size, wire);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function box(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

// Gitterfläche: Ebene + UV in Metern (für die Wiederholung der Maschen)
function meshPlane(len, h, cx, cy, cz, alongZ) {
  const g = new THREE.PlaneGeometry(len, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len * 5, uv.getY(i) * h * 5); // 4 Maschen je Kachel → 5 cm
  if (alongZ) g.rotateY(Math.PI / 2);
  g.translate(cx, cy, cz);
  return g;
}

export function createCourt(cfg, { envMap }) {
  const C = cfg.court;
  const L = C.laenge, B = C.breite, hl = L / 2, hb = B / 2;
  const group = new THREE.Group();
  group.name = 'court';

  const steel = new THREE.MeshStandardMaterial({ color: C.farbeStahl, roughness: 0.45, metalness: 0.6 });
  const meshTex = meshTexture();
  const gridMat = new THREE.MeshStandardMaterial({
    color: C.farbeStahl, map: meshTex, alphaMap: meshTex, transparent: true, side: THREE.DoubleSide,
    roughness: 0.5, metalness: 0.5, depthWrite: false,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd6ecf2, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.16,
    envMap, envMapIntensity: 1.4, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.03,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const glassEdgeMat = new THREE.MeshStandardMaterial({ color: 0x7fb7a8, roughness: 0.1, transparent: true, opacity: 0.55 });

  const steelG = [], gridG = [], glassG = [], edgeG = [];
  const POST = 0.08;          // Pfostenquerschnitt
  const t = C.glasDicke;
  const segments = [];        // Kollisionssegmente (lokal): {ax,az,bx,bz}

  // ---------- Boden ----------
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(C.platzbedarf.breite, 0.6, C.platzbedarf.laenge),
    new THREE.MeshStandardMaterial({ color: 0xb9b6ad, roughness: 0.9 })
  );
  base.position.y = -0.3 - 0.01;
  base.receiveShadow = true;
  base.name = 'umgang';
  group.add(base);

  const turf = new THREE.Mesh(
    new THREE.PlaneGeometry(B, L),
    new THREE.MeshStandardMaterial({ map: turfTexture(C.farbeBoden), roughness: 0.95 })
  );
  turf.rotation.x = -Math.PI / 2;
  turf.position.y = 0.002;
  turf.receiveShadow = true;
  turf.name = 'spielfeld';
  group.add(turf);

  // ---------- Linien (5 cm) ----------
  const lw = C.linienbreite, sl = C.aufschlaglinieAbstandNetz;
  const lineG = [];
  const line = (w, d, x, z) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, 0.004, z); lineG.push(g); };
  line(B, lw, 0, -sl); line(B, lw, 0, sl);                 // Aufschlaglinien
  line(lw, sl + 0.2, 0, -(sl + 0.2) / 2);                   // Mittellinie (20 cm über die Aufschlaglinie hinaus)
  line(lw, sl + 0.2, 0, (sl + 0.2) / 2);
  const lines = new THREE.Mesh(mergeGeometries(lineG), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }));
  lines.receiveShadow = true;
  group.add(lines);

  // ---------- Rückwände: 3 m Glas + 1 m Gitter ----------
  const gH = C.rueckwandGlasHoehe, topH = gH + C.rueckwandGitterHoehe;
  for (const s of [-1, 1]) {
    const z = s * (hl + t / 2);
    for (let i = 0; i < 5; i++) {
      const x = -hb + 1 + i * 2;
      glassG.push(box(1.99, gH, t, x, gH / 2, z));
      edgeG.push(box(1.99, 0.012, t + 0.002, x, gH, z));
    }
    gridG.push(meshPlane(B, topH - gH, 0, (gH + topH) / 2, z, false));
    for (let i = 0; i <= 5; i++) steelG.push(box(POST, topH - gH + 0.02, POST, -hb + i * 2, (gH + topH) / 2, z + s * 0.05));
    steelG.push(box(B + POST, 0.05, 0.05, 0, topH, z + s * 0.05));      // Oberer Rahmen
    steelG.push(box(B + POST, 0.05, 0.05, 0, gH + 0.03, z + s * 0.05)); // Rahmen über Glas
    // Glasklemmen
    for (let i = 0; i <= 5; i++) for (const y of [0.4, gH - 0.4]) steelG.push(box(0.06, 0.12, 0.05, -hb + i * 2, y, z + s * 0.03));
    segments.push({ ax: -hb, az: s * hl, bx: hb, bz: s * hl });
  }

  // ---------- Seitenwände ----------
  // Glas an den Enden (gestuft), Mitte Gitter 3 m mit je zwei Türöffnungen
  const doorW = C.tuerBreite, doorH = C.tuerHoehe, dC = C.tuerAbstandNetz;
  const sideH = C.seitenGitterHoehe;
  for (const sx of [-1, 1]) {
    const x = sx * (hb + t / 2);
    const xPost = x + sx * 0.05;
    let glassEnd = 0;
    for (const sz of [-1, 1]) {
      let pos = 0; // Abstand ab Rückwand
      for (const seg of C.seitenGlas) {
        const zc = sz * (hl - pos - seg.laenge / 2);
        glassG.push(box(t, seg.hoehe, seg.laenge - 0.01, x, seg.hoehe / 2, zc));
        edgeG.push(box(t + 0.002, 0.012, seg.laenge - 0.01, x, seg.hoehe, zc));
        if (seg.gesamthoehe > seg.hoehe) {
          gridG.push(meshPlane(seg.laenge, seg.gesamthoehe - seg.hoehe, x, (seg.hoehe + seg.gesamthoehe) / 2, zc, true));
          steelG.push(box(0.05, 0.05, seg.laenge, xPost, seg.gesamthoehe, zc));
          steelG.push(box(0.05, 0.05, seg.laenge, xPost, seg.hoehe + 0.03, zc));
        }
        steelG.push(box(POST, seg.gesamthoehe, POST, xPost, seg.gesamthoehe / 2, sz * (hl - pos - seg.laenge)));
        pos += seg.laenge;
      }
      glassEnd = pos;
    }
    // Eckpfosten
    for (const sz of [-1, 1]) steelG.push(box(POST * 1.4, topH, POST * 1.4, xPost, topH / 2, sz * (hl + 0.05)));

    // Mittelteil Gitter: Intervalle ohne Türen
    const zA = hl - glassEnd; // 6
    const doors = [-dC, dC].map((c) => [c - doorW / 2, c + doorW / 2]);
    const solid = [];
    let cur = -zA;
    for (const [a, b] of doors) { solid.push([cur, a]); cur = b; }
    solid.push([cur, zA]);
    for (const [a, b] of solid) {
      gridG.push(meshPlane(b - a, sideH, x, sideH / 2, (a + b) / 2, true));
      segments.push({ ax: sx * hb, az: a, bx: sx * hb, bz: b });
      steelG.push(box(POST, sideH, POST, xPost, sideH / 2, a), box(POST, sideH, POST, xPost, sideH / 2, b));
      // Zwischenpfosten im 2-m-Raster
      for (let z = Math.ceil(a / 2 + 0.01) * 2; z < b - 0.3; z += 2) steelG.push(box(POST, sideH, POST, xPost, sideH / 2, z));
      steelG.push(box(0.05, 0.05, b - a, xPost, 0.03, (a + b) / 2));
    }
    for (const [a, b] of doors) {
      gridG.push(meshPlane(b - a, sideH - doorH, x, (doorH + sideH) / 2, (a + b) / 2, true));
      steelG.push(box(0.06, 0.06, b - a, xPost, doorH, (a + b) / 2));
    }
    steelG.push(box(0.05, 0.05, 2 * zA, xPost, sideH, 0));           // Oberer Rahmen
    // Seitenwand-Glas als Kollision
    segments.push({ ax: sx * hb, az: -hl, bx: sx * hb, bz: -zA });
    segments.push({ ax: sx * hb, az: zA, bx: sx * hb, bz: hl });
  }

  // ---------- Netz ----------
  const nM = C.netzHoeheMitte, nP = C.netzHoehePfosten;
  const netTex = meshTexture(2, 3, 32, 40);
  netTex.repeat.set(1, 1);
  const netGeo = new THREE.PlaneGeometry(B, nP, 60, 1);
  const np = netGeo.attributes.position, nuv = netGeo.attributes.uv;
  for (let i = 0; i < np.count; i++) {
    const x = np.getX(i);
    const top = nM + (nP - nM) * (x / hb) ** 2;
    const y = np.getY(i) > 0 ? top : 0.02;
    np.setY(i, y);
    nuv.setXY(i, (x + hb) * 22, y * 22); // ~4,5 cm Maschen
  }
  const net = new THREE.Mesh(netGeo, new THREE.MeshStandardMaterial({
    color: 0x0a0a0a, map: netTex, alphaMap: netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.9,
  }));
  net.name = 'netz';
  group.add(net);
  const tapePts = [];
  for (let i = 0; i <= 40; i++) { const x = -hb + (i / 40) * B; tapePts.push(new THREE.Vector3(x, nM + (nP - nM) * (x / hb) ** 2 + 0.02, 0)); }
  const tape = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tapePts), 60, 0.028, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
  group.add(tape);
  for (const sx of [-1, 1]) {
    const g = new THREE.CylinderGeometry(0.04, 0.04, nP + 0.06, 12);
    g.translate(sx * (hb - 0.04), (nP + 0.06) / 2, 0);
    steelG.push(g);
  }
  // Netzkabel unten
  steelG.push(box(B, 0.01, 0.01, 0, 0.02, 0));

  // ---------- Flutlichtmasten (4 × ~6 m) ----------
  const mastH = C.lichtmastHoehe;
  const spots = [];
  const headMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.4, metalness: 0.6 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 });
  const lampGroup = new THREE.Group();
  group.add(lampGroup);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const mx = sx * (hb + 0.25), mz = sz * 5;
    const mast = new THREE.CylinderGeometry(0.06, 0.08, mastH, 12);
    mast.translate(mx, mastH / 2, mz);
    steelG.push(mast);
    steelG.push(box(0.9, 0.06, 0.06, mx - sx * 0.45, mastH - 0.05, mz)); // Ausleger
    // Querträger am Mastkopf mit zwei Strahlern (Richtung Netz / Richtung Rückwand)
    steelG.push(box(0.06, 0.06, 0.9, mx - sx * 0.85, mastH - 0.05, mz));
    const tiltX = Math.tan(THREE.MathUtils.degToRad(C.flutlichtNeigung ?? 20)) * (mastH - 0.2);
    const tiltZ = Math.tan(THREE.MathUtils.degToRad(C.flutlichtNeigungLaengs ?? 22)) * (mastH - 0.2);
    for (const dz of [-1, 1]) {
      const head = new THREE.Group();
      head.position.set(mx - sx * 0.85, mastH - 0.2, mz + dz * 0.32);
      const target = new THREE.Vector3(head.position.x - sx * tiltX, 0, head.position.z + dz * tiltZ);
      head.lookAt(target);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.08), headMat);
      const led = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.26), ledMat);
      led.position.z = 0.042;
      head.add(housing, led);
      lampGroup.add(head);
      const spot = new THREE.SpotLight(0xfff4e5, 0, 0, THREE.MathUtils.degToRad(C.flutlichtAbstrahlwinkel), 0.35, 2);
      spot.position.copy(head.position);
      spot.target.position.copy(target);
      spot.castShadow = false;
      group.add(spot, spot.target);
      spots.push({ spot, pos: head.position.clone(), target });
    }
  }

  // Lichtkegel (sichtbare Visualisierung)
  const coneMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0.0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying float vH; varying vec3 vN; varying vec3 vV;
      void main(){
        vH = uv.y;
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uOpacity; varying float vH; varying vec3 vN; varying vec3 vV;
      void main(){
        #include <logdepthbuf_fragment>
        float f = pow(abs(dot(vN, vV)), 1.5);
        gl_FragColor = vec4(vec3(1.0,0.96,0.85), uOpacity * vH * f);
      }`,
  });
  const cones = new THREE.Group();
  for (const s of spots) {
    const len = s.pos.distanceTo(s.target) / Math.cos(0); // bis zum Boden
    const dir = s.target.clone().sub(s.pos).normalize();
    const hgt = s.pos.y / Math.max(0.2, -dir.y);
    const r = Math.tan(THREE.MathUtils.degToRad(C.flutlichtAbstrahlwinkel)) * hgt;
    const g = new THREE.ConeGeometry(r, hgt, 40, 1, true);
    g.translate(0, -hgt / 2, 0); // Spitze im Ursprung
    const m = new THREE.Mesh(g, coneMat);
    m.position.copy(s.pos);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    m.renderOrder = 5;
    cones.add(m);
    void len;
  }
  cones.visible = false;
  group.add(cones);

  // ---------- Zusammenführen ----------
  const steelMesh = new THREE.Mesh(mergeGeometries(steelG), steel);
  steelMesh.castShadow = true; steelMesh.receiveShadow = true;
  const gridMesh = new THREE.Mesh(mergeGeometries(gridG), gridMat);
  gridMesh.castShadow = true;
  gridMesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: meshTex, alphaTest: 0.5 });
  const glassMesh = new THREE.Mesh(mergeGeometries(glassG), glassMat);
  glassMesh.renderOrder = 2;
  const edgeMesh = new THREE.Mesh(mergeGeometries(edgeG), glassEdgeMat);
  steelMesh.name = 'stahl'; gridMesh.name = 'gitter'; glassMesh.name = 'glas';
  group.add(steelMesh, gridMesh, glassMesh, edgeMesh);

  // ---------- Platzbedarf (gestrichelt) ----------
  const fp = new THREE.Group();
  const fpMat = new THREE.MeshBasicMaterial({ color: 0xff8a1f, depthWrite: false, transparent: true, opacity: 0.95 });
  const dashG = [];
  const PL = C.platzbedarf.laenge / 2, PB = C.platzbedarf.breite / 2;
  const dash = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / 0.8);
    for (let i = 0; i < n; i += 2) {
      const t0 = i / n, t1 = (i + 1) / n;
      const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
      const g = new THREE.PlaneGeometry(Math.hypot(x1 - x0, z1 - z0), 0.12);
      g.rotateX(-Math.PI / 2);
      g.rotateY(-Math.atan2(z1 - z0, x1 - x0));
      g.translate((x0 + x1) / 2, 0.03, (z0 + z1) / 2);
      dashG.push(g);
    }
  };
  dash(-PB, -PL, PB, -PL); dash(PB, -PL, PB, PL); dash(PB, PL, -PB, PL); dash(-PB, PL, -PB, -PL);
  const fpMesh = new THREE.Mesh(mergeGeometries(dashG), fpMat);
  fpMesh.renderOrder = 3;
  fp.add(fpMesh);
  fp.visible = false;
  group.add(fp);

  const setFlood = (on, coneVisible) => {
    // Darstellung: physikalische cd × Faktor (Belichtung der Nachtszene); Lux-Rechnung bleibt physikalisch
    for (const s of spots) s.spot.intensity = on ? C.flutlichtLichtstaerke * 0.06 : 0;
    ledMat.emissiveIntensity = on ? 6 : 0;
    cones.visible = on && coneVisible;
    coneMat.uniforms.uOpacity.value = 0.07;
  };

  return {
    group, segments, spots, footprint: fp, cones, setFlood, glassMat,
    meshes: [turf, base, steelMesh, gridMesh, glassMesh, net],
  };
}

// ------------------------------------------------------------------
// Beleuchtungsstärke (Isolux) – vereinfachte Punktquellen-Rechnung
// E = I · f(Winkel) · cos(Einfallswinkel) / d²
// ------------------------------------------------------------------
export function illuminanceAt(court, cfg, lx, lz) {
  const half = THREE.MathUtils.degToRad(cfg.court.flutlichtAbstrahlwinkel);
  const pen = 0.35;
  let E = 0;
  for (const { pos, target } of court.spots) {
    const dx = lx - pos.x, dy = -pos.y, dz = lz - pos.z;
    const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2);
    const ax = target.x - pos.x, ay = target.y - pos.y, az = target.z - pos.z;
    const al = Math.hypot(ax, ay, az);
    const cosA = (dx * ax + dy * ay + dz * az) / (d * al);
    const cosOuter = Math.cos(half), cosInner = Math.cos(half * (1 - pen));
    const f = THREE.MathUtils.smoothstep(cosA, cosOuter, cosInner);
    if (f <= 0) continue;
    E += (cfg.court.flutlichtLichtstaerke * f * (-dy / d)) / d2;
  }
  return E;
}

export function createIsoluxOverlay(court, cfg) {
  const size = 70, res = 280;
  const c = document.createElement('canvas');
  c.width = c.height = res;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(res, res);
  const levels = [ // lx, Farbe
    [300, [255, 255, 255]], [100, [255, 214, 92]], [30, [255, 150, 50]], [10, [235, 90, 60]], [3, [170, 60, 140]], [1, [90, 70, 180]],
  ];
  const vals = new Float32Array(res * res);
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const x = (i / res - 0.5) * size, z = (j / res - 0.5) * size;
    vals[j * res + i] = illuminanceAt(court, cfg, x, z);
  }
  for (let k = 0; k < vals.length; k++) {
    const E = vals[k];
    let col = null;
    for (const [lvl, rgb] of levels) if (E >= lvl) { col = rgb; break; }
    const p = k * 4;
    if (col) { img.data[p] = col[0]; img.data[p + 1] = col[1]; img.data[p + 2] = col[2]; img.data[p + 3] = 120; }
    // Isolinien
    const i = k % res, j = (k / res) | 0;
    if (i > 0 && j > 0) {
      for (const [lvl] of levels) {
        const a = vals[k] >= lvl, b = vals[k - 1] >= lvl, cc = vals[k - res] >= lvl;
        if (a !== b || a !== cc) { img.data[p] = 255; img.data[p + 1] = 255; img.data[p + 2] = 255; img.data[p + 3] = 230; }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.05;
  m.renderOrder = 4;
  m.visible = false;
  // Werte für Legende / Abstands-Check
  let maxOutside = 0;
  const PL = cfg.court.platzbedarf.laenge / 2 + 5, PB = cfg.court.platzbedarf.breite / 2 + 5;
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const x = (i / res - 0.5) * size, z = (j / res - 0.5) * size;
    if (Math.abs(x) > PB || Math.abs(z) > PL) maxOutside = Math.max(maxOutside, vals[j * res + i]);
  }
  let sum = 0, n = 0;
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const x = (i / res - 0.5) * size, z = (j / res - 0.5) * size;
    if (Math.abs(x) < 5 && Math.abs(z) < 10) { sum += vals[j * res + i]; n++; }
  }
  return { mesh: m, levels, avgCourt: sum / n, maxOutside5m: maxOutside };
}
