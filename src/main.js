import './style.css';
import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { Geo, berlinTime } from './geo.js';
import { createTerrain, createHeightFn } from './terrain.js';
import { createCourt, createIsoluxOverlay, illuminanceAt } from './court.js';
import { createBuildings, createDuneGrass, createCourtSurroundings } from './surroundings.js';
import { createLighting } from './lighting.js';
import { Navigation, EYE_HEIGHT } from './controls.js';
import { Tour, buildSlides } from './tour.js';
import { createPhotos } from './photos.js';
import { buildPanel } from './panel.js';

const cfg = window.PADEL_CONFIG;
if (!cfg) {
  document.body.innerHTML = '<p style="padding:2em">config.js fehlt oder enthält einen Fehler.</p>';
  throw new Error('PADEL_CONFIG fehlt');
}
const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', isTouch);
document.body.classList.add('show-photos');
$('attribution').textContent = cfg.satellit.attribution;

// ---------------- Renderer / Szene ----------------
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
$('app').appendChild(renderer.domElement);

const labels = new CSS2DRenderer();
labels.setSize(innerWidth, innerHeight);
Object.assign(labels.domElement.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: 6 });
document.body.appendChild(labels.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 90000);
camera.position.set(-60, 45, 70);

const geo = new Geo(cfg.karte.lat, cfg.karte.lon);
const heightAt = createHeightFn(cfg.karte.dueneHoehe ?? 6, cfg.karte.detailRadius ?? 181);
const lighting = createLighting(scene, renderer, cfg);

// ---------------- Court + Umgebung ----------------
const courtRoot = new THREE.Group();
courtRoot.name = 'courtRoot';
scene.add(courtRoot);
const court = createCourt(cfg, { envMap: null });
courtRoot.add(court.group);
lighting.envTargets.push(court.glassMat);
const surr = createCourtSurroundings(cfg);
courtRoot.add(surr.group);
const iso = createIsoluxOverlay(court, cfg);
courtRoot.add(iso.mesh);

const buildings = createBuildings(cfg, heightAt);
scene.add(buildings.group);
scene.add(createDuneGrass(heightAt, 150, isTouch ? 2500 : 6000));

// Standorte (mit lokal gespeicherten Änderungen)
const STORE = 'padelspot-standorte-v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (e) { saved = {}; }
const sites = cfg.standorte.map((s) => ({ ...s, ...(saved[s.id] || {}) }));
let site = sites.find((s) => s.id === cfg.aktiverStandort) || sites[0];
const persist = () => {
  try {
    const o = {};
    for (const s of sites) {
      const orig = cfg.standorte.find((x) => x.id === s.id);
      if (s.lat !== orig.lat || s.lon !== orig.lon || s.drehung !== orig.drehung || s.hoeheUeberGrund !== orig.hoeheUeberGrund) o[s.id] = { lat: s.lat, lon: s.lon, drehung: s.drehung, hoeheUeberGrund: s.hoeheUeberGrund };
    }
    localStorage.setItem(STORE, JSON.stringify(o));
  } catch (e) { /* privat-Modus */ }
};

// Kollision in Weltkoordinaten
let worldSegments = [];
const PL = cfg.court.platzbedarf.laenge / 2, PB = cfg.court.platzbedarf.breite / 2;
function rebuildColliders() {
  courtRoot.updateMatrixWorld(true);
  const m = courtRoot.matrixWorld;
  const v = new THREE.Vector3();
  const tr = (x, z) => { v.set(x, 0, z).applyMatrix4(m); return [v.x, v.z]; };
  worldSegments = court.segments.map((s) => {
    const [ax, az] = tr(s.ax, s.az), [bx, bz] = tr(s.bx, s.bz);
    return { ax, az, bx, bz };
  });
  for (const b of surr.colliders) {
    const c = [tr(b.minX, b.minZ), tr(b.maxX, b.minZ), tr(b.maxX, b.maxZ), tr(b.minX, b.maxZ)];
    for (let i = 0; i < 4; i++) worldSegments.push({ ax: c[i][0], az: c[i][1], bx: c[(i + 1) % 4][0], bz: c[(i + 1) % 4][1] });
  }
}
const toCourtLocal = (x, z) => courtRoot.worldToLocal(new THREE.Vector3(x, courtRoot.position.y, z));
function floorHeight(x, z) {
  const l = toCourtLocal(x, z);
  if (Math.abs(l.z) <= PL + 0.05 && l.x <= PB + 0.05 && l.x >= -PB - 4.6) return courtRoot.position.y;
  return heightAt(x, z);
}

function placeCourt(s) {
  const p = geo.toLocal(s.lat, s.lon);
  courtRoot.position.set(p.x, heightAt(p.x, p.z) + (s.hoeheUeberGrund ?? 0), p.z);
  courtRoot.rotation.y = -THREE.MathUtils.degToRad(s.drehung);
  rebuildColliders();
  lighting.update(currentDate(), courtRoot.position);
  renderer.shadowMap.needsUpdate = true;
  updatePlaceBox();
  panel && panel.updateSite();
}

// ---------------- Zeit / Licht ----------------
const PRESETS = {
  tag: { m: 6, d: 21, h: 14 },
  abend: { m: 6, d: 21, h: 21.5 },
  nacht: { m: 10, d: 15, h: 20.5 },
};
const year = new Date().getFullYear();
let timeState = { ...PRESETS.tag };
function currentDate() {
  const h = Math.floor(timeState.h), mi = Math.round((timeState.h - h) * 60);
  return berlinTime(year, timeState.m, timeState.d, h, mi);
}
let floodVisible = { cones: false };
function applyTime() {
  const r = lighting.update(currentDate(), courtRoot.position);
  const flood = r.hoehe < 4;
  court.setFlood(flood, floodVisible.cones);
  renderer.shadowMap.needsUpdate = true;
  $('date').value = `${year}-${String(timeState.m).padStart(2, '0')}-${String(timeState.d).padStart(2, '0')}`;
  $('hour').value = timeState.h;
  const hh = Math.floor(timeState.h), mm = Math.round((timeState.h - hh) * 60);
  $('hourout').textContent = `${String(hh % 24).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  $('suninfo').textContent = `Sonne ${r.hoehe.toFixed(0)}° · ${r.azimut.toFixed(0)}°${flood ? ' · Flutlicht an' : ''}`;
}
function setPreset(name, fromUser) {
  timeState = { ...PRESETS[name] };
  document.querySelectorAll('#times button').forEach((b) => b.classList.toggle('on', b.dataset.t === name));
  if (fromUser) document.body.classList.add('show-time');
  applyTime();
}
document.querySelectorAll('#times button').forEach((b) => b.addEventListener('click', () => setPreset(b.dataset.t, true)));
$('hour').addEventListener('input', (e) => { timeState.h = +e.target.value; document.querySelectorAll('#times button').forEach((b) => b.classList.remove('on')); applyTime(); });
$('date').addEventListener('change', (e) => { const [, m, d] = e.target.value.split('-').map(Number); if (m) { timeState.m = m; timeState.d = d; applyTime(); } });

// ---------------- Navigation ----------------
const nav = new Navigation({
  camera, dom: renderer.domElement,
  getFloorHeight: floorHeight,
  getColliders: () => ({ segments: worldSegments, boxes: buildings.boxes }),
  onModeChange: (m) => {
    document.querySelectorAll('#modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    showHint({
      orbit: isTouch ? 'Ein Finger: drehen · Zwei Finger: zoomen/verschieben' : 'Ziehen: drehen · Mausrad: zoomen · Rechte Maustaste: verschieben',
      walk: isTouch ? 'Joystick links: gehen · Wischen: umsehen' : 'Klicken zum Umsehen · WASD: gehen · Shift: schneller · Esc: Maus freigeben',
      tour: 'Pfeiltasten / Presenter: vor & zurück · Leertaste: Pause · Esc: beenden',
    }[m]);
  },
});
nav.orbit.target.set(0, 0, 0);

function courtWorld(x, y, z) {
  return new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), courtRoot.rotation.y).add(courtRoot.position);
}
function enterWalk(opts) {
  tour.stop();
  nav.setMode('walk', opts || {
    position: courtWorld(-PB - 3, 0, 1.7),
    lookAt: courtWorld(0, 0, 1.7),
  });
  nav.update(0.016);
}
function enterOrbit(focus = true) {
  tour.stop();
  if (focus) {
    nav.setMode('orbit', { target: courtRoot.position.clone() });
    if (camera.position.distanceTo(courtRoot.position) > 400 || nav.mode !== 'orbit') {
      camera.position.copy(courtWorld(-34, 26, 40));
    }
  } else nav.setMode('orbit');
  nav.orbit.update();
}

// ---------------- Tour ----------------
const tour = new Tour({
  camera,
  onSlide: (i, s) => {
    $('tour-count').textContent = `${i + 1} / ${tour.slides.length}`;
    $('tour-title').textContent = s.title;
    $('tour-desc').textContent = s.text;
  },
  onTime: (t) => { if (document.body.dataset.mode === 'tour') setPreset(t); },
  onEnd: () => { $('tour-play').textContent = '▶'; },
});
function startTour() {
  closeTools();
  nav.setMode('tour');
  tour.start(buildSlides({ pos: courtRoot.position.clone(), rot: courtRoot.rotation.y }, cfg.tour || []), true);
  $('tour-play').textContent = '❚❚';
}
$('tour-next').onclick = () => { tour.playing = false; $('tour-play').textContent = '▶'; tour.next(); };
$('tour-prev').onclick = () => { tour.playing = false; $('tour-play').textContent = '▶'; tour.prev(); };
$('tour-play').onclick = () => {
  tour.playing = !tour.playing;
  if (tour.playing && tour.index >= tour.slides.length - 1) tour.start(tour.slides, true);
  $('tour-play').textContent = tour.playing ? '❚❚' : '▶';
};
$('tour-exit').onclick = () => { setPreset('tag'); enterOrbit(true); };

document.querySelectorAll('#modes button').forEach((b) => b.addEventListener('click', () => {
  const m = b.dataset.mode;
  if (m === 'walk') enterWalk();
  else if (m === 'tour') startTour();
  else enterOrbit(true);
}));

// ---------------- Hinweise / Toast ----------------
let hintTimer;
function showHint(t, ms = 4500) {
  const h = $('hint');
  h.textContent = t;
  h.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => h.classList.remove('show'), ms);
}
function toast(t) {
  const el = $('toast');
  el.textContent = t;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 1800);
}

// ---------------- Raycasting ----------------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let terrain = null;
function pick(e, objects) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(objects, true)[0];
}
const pickables = () => [terrain?.ground, court.group, surr.group, buildings.group].filter(Boolean);

// ---------------- Messwerkzeug ----------------
const measure = { active: false, points: [], items: [], group: new THREE.Group() };
scene.add(measure.group);
const mMat = new THREE.LineBasicMaterial({ color: 0xffd23f, depthTest: false });
const dotMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, depthTest: false });
const fmtM = (d) => `${d.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;
function addMeasure(a, b, name) {
  const g = new THREE.Group();
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), mMat);
  line.renderOrder = 20;
  g.add(line);
  for (const p of [a, b]) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), dotMat);
    d.position.copy(p); d.renderOrder = 20;
    g.add(d);
  }
  const dist = a.distanceTo(b);
  const horiz = Math.hypot(a.x - b.x, a.z - b.z);
  const el = document.createElement('div');
  el.className = 'label3d';
  el.textContent = fmtM(horiz);
  const lab = new CSS2DObject(el);
  lab.position.copy(a).add(b).multiplyScalar(0.5);
  g.add(lab);
  measure.group.add(g);
  measure.items.push({ g, dist, horiz, name, mid: lab.position.clone(), text: el.textContent });
  renderMeasureList();
}
function renderMeasureList() {
  $('measure-list').innerHTML = measure.items.map((m, i) => `<div><span>${m.name || `Strecke ${i + 1}`}</span><b>${fmtM(m.horiz)}</b></div>`).join('') || '<div class="muted">Noch keine Messung.</div>';
}
function clearMeasure() {
  measure.group.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); });
  measure.group.clear();
  measure.items = []; measure.points = [];
  renderMeasureList();
}
$('m-clear').onclick = clearMeasure;

// Abstand Court-Platzbedarf → nächstes Wohnhaus
function nearestHouse() {
  const houses = buildings.boxes.filter((b) => b.typ === 'wohnhaus');
  if (!houses.length) return null;
  let best = { d: Infinity };
  const perim = [];
  for (let t = -PL; t <= PL; t += 0.5) { perim.push([-PB, t], [PB, t]); }
  for (let t = -PB; t <= PB; t += 0.5) { perim.push([t, -PL], [t, PL]); }
  const pts = perim.map(([x, z]) => courtWorld(x, 0, z));
  for (const h of houses) for (const p of pts) {
    const qx = Math.max(h.minX, Math.min(p.x, h.maxX)), qz = Math.max(h.minZ, Math.min(p.z, h.maxZ));
    const d = Math.hypot(p.x - qx, p.z - qz);
    if (d < best.d) best = { d, house: h, a: p.clone(), b: new THREE.Vector3(qx, 0, qz) };
  }
  best.a.y = courtRoot.position.y + 0.3;
  best.b.y = heightAt(best.b.x, best.b.z) + 0.3;
  return best;
}
$('m-near').onclick = () => {
  const n = nearestHouse();
  if (n) { addMeasure(n.a, n.b, `→ ${n.house.name}`); showHint(`Abstand Platzbedarf-Kante → ${n.house.name}: ${fmtM(n.d)}`); }
};

// ---------------- Platzierung ----------------
const place = { active: false, drag: null };
const sitesEl = $('sites');
sitesEl.innerHTML = sites.map((s) => `<button data-id="${s.id}">Standort ${s.id}</button>`).join('');
sitesEl.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
  site = sites.find((s) => s.id === b.dataset.id);
  placeCourt(site);
  if (nav.mode === 'orbit') { nav.orbit.target.copy(courtRoot.position); camera.position.copy(courtWorld(-34, 30, 40)); }
}));
function updatePlaceBox() {
  sitesEl.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.id === site.id));
  $('site-name').textContent = site.name;
  $('pl-lat').textContent = site.lat.toFixed(7);
  $('pl-lon').textContent = site.lon.toFixed(7);
  $('pl-rot').value = site.drehung % 180;
  $('pl-rotout').textContent = `${site.drehung}°`;
  $('pl-h').value = site.hoeheUeberGrund ?? 0;
  const n = nearestHouse();
  $('pl-dist').textContent = n ? `Nächstes Wohnhaus: ${n.house.name}, ca. ${fmtM(n.d)} (ab Platzbedarf-Kante)` : '';
}
function setRotation(deg) {
  site.drehung = ((Math.round(deg) % 180) + 180) % 180;
  placeCourt(site); persist();
}
$('pl-rot').addEventListener('input', (e) => setRotation(+e.target.value));
$('pl-h').addEventListener('change', (e) => { site.hoeheUeberGrund = Math.max(0, +e.target.value || 0); placeCourt(site); persist(); });
$('pl-reset').onclick = () => {
  const o = cfg.standorte.find((x) => x.id === site.id);
  Object.assign(site, { lat: o.lat, lon: o.lon, drehung: o.drehung, hoeheUeberGrund: o.hoeheUeberGrund });
  placeCourt(site); persist();
};
$('pl-copy').onclick = async () => {
  const txt = `{ id: '${site.id}', name: '${site.name}', lat: ${site.lat.toFixed(7)}, lon: ${site.lon.toFixed(7)}, drehung: ${site.drehung}, hoeheUeberGrund: ${site.hoeheUeberGrund} },`;
  try { await navigator.clipboard.writeText(txt); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e2) { /* */ }
    ta.remove();
  }
  toast('Koordinaten kopiert – in config.js einfügen');
};

// ---------------- Werkzeuge (Buttons) ----------------
function closeTools() {
  measure.active = false; place.active = false;
  $('measurebox').classList.remove('show'); $('placebox').classList.remove('show');
  document.querySelectorAll('#toolbar [data-tool]').forEach((b) => b.classList.remove('on'));
  renderer.domElement.style.cursor = '';
}
document.querySelectorAll('#toolbar [data-tool]').forEach((b) => b.addEventListener('click', () => {
  const t = b.dataset.tool;
  if (t === 'shot') return screenshot();
  if (t === 'compare') return photos.openCompare();
  const wasOn = b.classList.contains('on');
  closeTools();
  if (wasOn) return;
  if (nav.mode !== 'orbit') enterOrbit(true);
  b.classList.add('on');
  if (t === 'measure') { measure.active = true; $('measurebox').classList.add('show'); renderMeasureList(); renderer.domElement.style.cursor = 'crosshair'; }
  if (t === 'place') {
    place.active = true; $('placebox').classList.add('show'); updatePlaceBox();
    court.footprint.visible = true; syncToggle('footprint', true);
    showHint('Court anklicken und ziehen · Q/E drehen');
  }
}));
const toggles = { footprint: false, lux: false, cones: false, photos: true };
function syncToggle(k, v) {
  toggles[k] = v;
  document.querySelector(`#toolbar [data-toggle="${k}"]`).classList.toggle('on', v);
}
document.querySelectorAll('#toolbar [data-toggle]').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.toggle, v = !toggles[k];
  syncToggle(k, v);
  if (k === 'footprint') court.footprint.visible = v;
  if (k === 'lux') {
    iso.mesh.visible = v; $('luxbox').classList.toggle('show', v);
    if (v && lighting.state.sunAlt > 4) setPreset('nacht', true);
  }
  if (k === 'cones') {
    floodVisible.cones = v;
    if (v && lighting.state.sunAlt > 4) setPreset('nacht', true); else applyTime();
  }
  if (k === 'photos') document.body.classList.toggle('show-photos', v);
}));

// Lux-Legende
function renderLux() {
  const n = nearestHouse();
  let atHouse = 0;
  if (n) { const l = courtRoot.worldToLocal(n.b.clone().setY(courtRoot.position.y)); atHouse = illuminanceAt(court, cfg, l.x, l.z); }
  $('lux-legend').innerHTML = iso.levels.map(([lvl, c]) => `<div><i style="background:rgb(${c.join(',')})"></i> ≥ ${lvl} lx</div>`).join('');
  $('lux-info').innerHTML = `Ø Spielfeld ca. <b>${Math.round(iso.avgCourt)} lx</b> · max. 5 m außerhalb des Platzbedarfs ca. <b>${iso.maxOutside5m.toFixed(1)} lx</b>` +
    (n ? ` · am nächsten Wohnhaus (${n.house.name}) ca. <b>${atHouse.toFixed(2)} lx</b>` : '') +
    '<br>Vereinfachte Punktquellen-Abschätzung mit scharfer Abschirmung – ersetzt keine Lichtplanung nach DIN EN 12193.';
}

// ---------------- Pointer: Messen & Ziehen ----------------
let downAt = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  downAt = { x: e.clientX, y: e.clientY };
  if (place.active && nav.mode === 'orbit') {
    const hit = pick(e, [court.group, surr.group]);
    if (hit) {
      nav.orbit.enabled = false;
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -courtRoot.position.y);
      const p0 = new THREE.Vector3();
      ray.ray.intersectPlane(plane, p0);
      place.drag = { plane, offset: courtRoot.position.clone().sub(p0) };
      renderer.domElement.setPointerCapture(e.pointerId);
      renderer.domElement.style.cursor = 'grabbing';
    }
  }
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!place.drag) return;
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const p = new THREE.Vector3();
  if (ray.ray.intersectPlane(place.drag.plane, p)) {
    p.add(place.drag.offset);
    const ll = geo.toLatLon(p.x, p.z);
    site.lat = +ll.lat.toFixed(7); site.lon = +ll.lon.toFixed(7);
    placeCourt(site);
  }
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (place.drag) {
    place.drag = null; nav.orbit.enabled = nav.mode === 'orbit';
    renderer.domElement.style.cursor = '';
    persist();
    return;
  }
  if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return;
  if (measure.active) {
    const hit = pick(e, pickables());
    if (!hit) return;
    measure.points.push(hit.point.clone().add(new THREE.Vector3(0, 0.05, 0)));
    if (measure.points.length === 2) { addMeasure(measure.points[0], measure.points[1]); measure.points = []; }
    else {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), dotMat);
      d.position.copy(measure.points[0]); d.renderOrder = 20; d.userData.temp = true;
      measure.group.add(d);
    }
  }
});

// ---------------- Tastatur ----------------
addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input, textarea, select')) return;
  if (photos.isOpen()) return;
  const mode = nav.mode;
  if (mode === 'tour') {
    if (['ArrowRight', 'PageDown', 'Enter'].includes(e.key)) { e.preventDefault(); $('tour-next').click(); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); $('tour-prev').click(); }
    else if (e.key === ' ') { e.preventDefault(); $('tour-play').click(); }
    else if (e.key === 'Escape') $('tour-exit').click();
    return;
  }
  if (place.active && (e.key === 'q' || e.key === 'Q' || e.key === 'e' || e.key === 'E')) {
    const step = e.shiftKey ? 5 : 1;
    setRotation(site.drehung + (e.key.toLowerCase() === 'e' ? step : -step));
  }
  if (e.key === 'Escape') { if (measure.active) clearMeasure(); }
  if (e.key === 'p' && !e.ctrlKey && !e.metaKey && mode !== 'walk') screenshot();
});

// ---------------- Screenshot ----------------
function screenshot(w = 3840, h = 2160) {
  const max = renderer.capabilities.maxTextureSize;
  const scale = Math.min(1, max / Math.max(w, h));
  w = Math.round(w * scale); h = Math.round(h * scale);
  const size = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
  const aspect = camera.aspect;
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const ctx = out.getContext('2d');
  ctx.drawImage(renderer.domElement, 0, 0);
  // Messwerte als Beschriftung einzeichnen
  ctx.font = `600 ${Math.round(h / 55)}px system-ui, Arial`;
  for (const m of measure.items) {
    const p = m.mid.clone().project(camera);
    if (p.z > 1) continue;
    const x = (p.x * 0.5 + 0.5) * w, y = (-p.y * 0.5 + 0.5) * h;
    const tw = ctx.measureText(m.text).width + 24;
    ctx.fillStyle = '#0b2545'; ctx.fillRect(x - tw / 2, y - h / 70, tw, h / 35);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(m.text, x, y);
  }
  ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
  ctx.font = `${Math.round(h / 90)}px system-ui, Arial`;
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.fillText(`${cfg.projekt.name} · Visualisierung (Konzept) · ${cfg.satellit.attribution}`, w - 20, h - 14);
  renderer.setPixelRatio(pr);
  renderer.setSize(size.x, size.y, false);
  camera.aspect = aspect; camera.updateProjectionMatrix();
  out.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `padelspot-juist-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
  toast(`Screenshot gespeichert (${w} × ${h})`);
}

// ---------------- Fotos ----------------
const photoCam = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 90000);
function renderView(f) {
  photoCam.fov = f.sichtfeld || 45;
  photoCam.aspect = 16 / 9;
  photoCam.position.copy(f.pos);
  photoCam.lookAt(f.pos.clone().add(f.dir));
  photoCam.updateProjectionMatrix();
  const size = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(1600, 900, false);
  const hs = photos.group.visible;
  photos.group.visible = false;
  renderer.render(scene, photoCam);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.9);
  photos.group.visible = hs;
  renderer.setPixelRatio(pr);
  renderer.setSize(size.x, size.y, false);
  return url;
}
const photos = createPhotos({
  cfg, geo, heightAt, scene, renderView,
  onGoto: (f) => enterWalk({ position: f.pos.clone().setY(0), lookAt: f.pos.clone().add(f.dir.clone().multiplyScalar(10)) }),
});

// ---------------- Panel ----------------
let panel = null;
function siteInfo() {
  const n = nearestHouse();
  const ll = `${site.lat.toFixed(6)}, ${site.lon.toFixed(6)}`;
  return `<table>
    <tr><td>Standort</td><td>${site.id}: ${site.name}</td></tr>
    <tr><td>Koordinaten</td><td>${ll}</td></tr>
    <tr><td>Ausrichtung</td><td>${site.drehung}° zu Nord</td></tr>
    <tr><td>Flächenbedarf</td><td>${cfg.court.platzbedarf.laenge} × ${cfg.court.platzbedarf.breite} m</td></tr>
    ${n ? `<tr><td>Nächstes Wohnhaus</td><td>ca. ${fmtM(n.d)}</td></tr>` : ''}
  </table>`;
}
panel = buildPanel(cfg, siteInfo);
const togglePanel = (open) => {
  const o = open ?? !document.body.classList.contains('panel-open');
  document.body.classList.toggle('panel-open', o);
  $('btn-panel').setAttribute('aria-expanded', o);
  $('btn-panel').textContent = o ? 'Konzept ◂' : 'Konzept ▸';
};
$('btn-panel').onclick = () => togglePanel();
$('panel-close').onclick = () => togglePanel(false);

// ---------------- Resize / Loop ----------------
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  labels.setSize(innerWidth, innerHeight);
});

const timer = new THREE.Timer();
function loop(t) {
  timer.update(t);
  const dt = Math.min(0.05, timer.getDelta());
  nav.update(dt);
  if (nav.mode === 'tour') tour.update(dt);
  renderer.render(scene, camera);
  labels.render(scene, camera);
}

// ---------------- Start ----------------
placeCourt(site);
setPreset('tag');
renderLux();
camera.position.copy(courtWorld(-34, 26, 40));
nav.orbit.target.copy(courtRoot.position);
nav.setMode('orbit');
renderer.setAnimationLoop(loop);

createTerrain({
  scene, renderer, geo, cfg,
  onProgress: (p) => { $('loadbar').style.width = `${Math.round(p * 100)}%`; $('loadtext').textContent = `Satellitenbild wird geladen … ${Math.round(p * 100)} %`; },
}).then((t) => {
  terrain = t;
  renderer.shadowMap.needsUpdate = true;
  if (!t.online) showHint('Offline: Satellitenbild nicht verfügbar – neutraler Boden wird angezeigt.', 8000);
  $('loader').classList.add('done');
  const q = new URLSearchParams(location.search);
  if (q.has('tour')) startTour();
  if (q.has('panel') || (!isTouch && innerWidth > 1300 && !q.has('nopanel'))) togglePanel(true);
});

// Für Screenshots/Tests
window.__padel = { scene, camera, renderer, nav, court, courtRoot, setPreset, enterWalk, enterOrbit, startTour, tour, courtWorld, site: () => site, placeCourt, sites, toggles, screenshot, photos, nearestHouse };
void EYE_HEIGHT;
