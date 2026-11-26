import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// ------------------------------------------------------------------
// Foto-Hotspots + Lightbox mit Vorher/Nachher-Schieberegler
// ------------------------------------------------------------------
export function createPhotos({ cfg, geo, heightAt, scene, renderView, onGoto }) {
  const group = new THREE.Group();
  group.name = 'fotos';
  scene.add(group);
  const photos = (cfg.fotos || []).map((f, i) => {
    const p = geo.toLocal(f.lat, f.lon);
    const y = heightAt(p.x, p.z);
    const el = document.createElement('button');
    el.className = 'hotspot';
    el.title = f.titel;
    el.textContent = String(i + 1);
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => { e.stopPropagation(); open(i); });
    const obj = new CSS2DObject(el);
    obj.position.set(p.x, y + 2.4, p.z);
    group.add(obj);
    // kleiner Pfeil am Boden in Blickrichtung
    const a = THREE.MathUtils.degToRad(f.blickrichtung);
    const shape = new THREE.Shape();
    shape.moveTo(0, 1.6); shape.lineTo(0.55, 0); shape.lineTo(-0.55, 0); shape.closePath();
    const arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: 0xe8dcc4, transparent: true, opacity: 0.9, depthWrite: false }));
    arrow.rotation.x = -Math.PI / 2;
    arrow.rotation.z = -a;
    arrow.position.set(p.x, y + 0.08, p.z);
    arrow.renderOrder = 3;
    group.add(arrow);
    const dir = new THREE.Vector3(Math.sin(a), 0, -Math.cos(a));
    return { ...f, pos: new THREE.Vector3(p.x, y + (f.augenhoehe ?? 1.6), p.z), dir };
  });

  const lb = document.getElementById('lightbox');
  const cmp = document.getElementById('lb-compare');
  const before = document.getElementById('cmp-before');
  const after = document.getElementById('cmp-after');
  const handle = document.getElementById('cmp-handle');
  let current = 0;

  const placeholder = (f) => `<div class="ph"><div><b>Foto folgt</b>${f.datei}<br><small>Datei in assets/fotos/ ablegen</small></div></div>`;

  function setSplit(pct) {
    pct = Math.max(0, Math.min(100, pct));
    before.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
    handle.style.left = `${pct}%`;
  }
  let dragging = false;
  cmp.addEventListener('pointerdown', (e) => { dragging = true; cmp.setPointerCapture(e.pointerId); move(e); });
  cmp.addEventListener('pointermove', (e) => dragging && move(e));
  cmp.addEventListener('pointerup', () => (dragging = false));
  const move = (e) => { const r = cmp.getBoundingClientRect(); setSplit(((e.clientX - r.left) / r.width) * 100); };

  function open(i, compare) {
    current = (i + photos.length) % photos.length;
    const f = photos[current];
    document.getElementById('lb-title').textContent = `Foto ${current + 1}: ${f.titel}`;
    const showCompare = compare ?? f.vorherNachher;
    cmp.classList.toggle('single', !showCompare);
    before.innerHTML = '';
    const img = new Image();
    img.alt = f.titel;
    img.onerror = () => { before.innerHTML = placeholder(f); };
    img.src = f.datei;
    before.appendChild(img);
    after.innerHTML = '';
    if (showCompare) {
      const url = renderView(f);
      const ai = new Image();
      ai.src = url;
      ai.alt = 'Visualisierung aus derselben Perspektive';
      after.appendChild(ai);
    }
    setSplit(50);
    lb.hidden = false;
  }
  const close = () => { lb.hidden = true; };
  lb.querySelector('.lb-close').addEventListener('click', close);
  lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
  document.getElementById('lb-prev').addEventListener('click', () => open(current - 1));
  document.getElementById('lb-next').addEventListener('click', () => open(current + 1));
  document.getElementById('lb-goto').addEventListener('click', () => { close(); onGoto(photos[current]); });
  addEventListener('keydown', (e) => { if (!lb.hidden && e.key === 'Escape') close(); });

  return {
    group, photos, open,
    openCompare: () => {
      const i = photos.findIndex((p) => p.vorherNachher);
      if (i >= 0) open(i, true);
    },
    isOpen: () => !lb.hidden,
  };
}
