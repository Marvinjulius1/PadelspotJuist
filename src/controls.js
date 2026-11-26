import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ------------------------------------------------------------------
// Navigation: Orbit (Vogelperspektive) und Begehen (First-Person, WASD,
// Pointer Lock, Kollision) inkl. Touch-Joystick für Handy/Tablet.
// ------------------------------------------------------------------
export const EYE_HEIGHT = 1.75;
const RADIUS = 0.3;

export class Navigation {
  constructor({ camera, dom, getFloorHeight, getColliders, onModeChange }) {
    this.camera = camera;
    this.dom = dom;
    this.getFloorHeight = getFloorHeight;
    this.getColliders = getColliders; // () => { segments:[{ax,az,bx,bz}] (Welt), boxes:[{minX..}] }
    this.onModeChange = onModeChange;
    this.mode = 'orbit';
    this.orbit = new OrbitControls(camera, dom);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.08;
    this.orbit.maxPolarAngle = THREE.MathUtils.degToRad(88);
    this.orbit.minDistance = 2;
    this.orbit.maxDistance = 9000;
    this.orbit.screenSpacePanning = false;

    this.feet = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.keys = new Set();
    this.joy = { x: 0, y: 0 };
    this.velocity = new THREE.Vector3();
    this.locked = false;

    addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input, textarea, select')) return;
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === dom;
      document.body.classList.toggle('locked', this.locked);
    });
    document.addEventListener('mousemove', (e) => {
      if (this.mode !== 'walk' || !this.locked) return;
      this.look(e.movementX, e.movementY, 0.0022);
    });
    // Ziehen zum Umsehen (Maus ohne Pointer Lock / Touch)
    let drag = null;
    dom.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'walk') return;
      if (e.pointerType === 'mouse' && !this.locked && !this.noLock) {
        dom.requestPointerLock?.()?.catch?.(() => { this.noLock = true; });
        return;
      }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      this.look(e.clientX - drag.x, e.clientY - drag.y, e.pointerType === 'touch' ? 0.005 : 0.003);
      drag.x = e.clientX; drag.y = e.clientY;
    });
    addEventListener('pointerup', (e) => { if (drag && drag.id === e.pointerId) drag = null; });
    this.setupJoystick();
  }

  look(dx, dy, s) {
    this.yaw -= dx * s;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * s, -1.4, 1.4);
  }

  setupJoystick() {
    const joy = document.getElementById('joystick');
    const knob = joy.querySelector('.knob');
    let id = null, cx = 0, cy = 0;
    const R = 50;
    joy.addEventListener('pointerdown', (e) => {
      id = e.pointerId; joy.setPointerCapture(id);
      const r = joy.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      move(e);
      e.stopPropagation();
    });
    const move = (e) => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const l = Math.hypot(dx, dy);
      if (l > R) { dx *= R / l; dy *= R / l; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.joy.x = dx / R; this.joy.y = dy / R;
    };
    joy.addEventListener('pointermove', move);
    const end = (e) => { if (e.pointerId !== id) return; id = null; this.joy.x = this.joy.y = 0; knob.style.transform = ''; };
    joy.addEventListener('pointerup', end);
    joy.addEventListener('pointercancel', end);
  }

  setMode(mode, opts = {}) {
    const prev = this.mode;
    this.mode = mode;
    this.orbit.enabled = mode === 'orbit';
    document.body.dataset.mode = mode;
    if (mode === 'walk') {
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      if (opts.position) this.feet.copy(opts.position);
      else {
        this.feet.copy(this.camera.position);
      }
      this.feet.y = this.getFloorHeight(this.feet.x, this.feet.z);
      if (opts.lookAt) dir.copy(opts.lookAt).sub(this.feet).setY(0);
      this.yaw = Math.atan2(-dir.x, -dir.z);
      this.pitch = opts.lookAt ? 0 : THREE.MathUtils.clamp(Math.asin(dir.normalize().y), -0.6, 0.3);
      if (!opts.lookAt) this.pitch = 0;
    }
    if (mode !== 'walk' && document.pointerLockElement) document.exitPointerLock();
    if (mode === 'orbit' && opts.target) {
      this.orbit.target.copy(opts.target);
    }
    if (mode === 'orbit') {
      // Ziel auf Boden legen, falls Kamera aus Begehen kommt
      if (prev === 'walk') {
        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        this.orbit.target.copy(this.camera.position).addScaledVector(dir, 12);
        this.orbit.target.y = Math.max(0, this.getFloorHeight(this.orbit.target.x, this.orbit.target.z));
      }
      this.orbit.update();
    }
    this.onModeChange && this.onModeChange(mode);
  }

  resolveCollisions(p) {
    const { segments, boxes } = this.getColliders();
    for (let iter = 0; iter < 2; iter++) {
      for (const s of segments) {
        const dx = s.bx - s.ax, dz = s.bz - s.az;
        const l2 = dx * dx + dz * dz;
        let t = ((p.x - s.ax) * dx + (p.z - s.az) * dz) / l2;
        t = Math.max(0, Math.min(1, t));
        const qx = s.ax + dx * t, qz = s.az + dz * t;
        const ex = p.x - qx, ez = p.z - qz;
        const d = Math.hypot(ex, ez);
        if (d < RADIUS && d > 1e-6) { p.x = qx + (ex / d) * RADIUS; p.z = qz + (ez / d) * RADIUS; }
      }
      for (const b of boxes) {
        const qx = Math.max(b.minX, Math.min(p.x, b.maxX)), qz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
        const ex = p.x - qx, ez = p.z - qz, d = Math.hypot(ex, ez);
        if (d < RADIUS) {
          if (d > 1e-6) { p.x = qx + (ex / d) * RADIUS; p.z = qz + (ez / d) * RADIUS; }
          else { // innen: zur nächsten Kante schieben
            const opts = [[p.x - b.minX, -1, 0], [b.maxX - p.x, 1, 0], [p.z - b.minZ, 0, -1], [b.maxZ - p.z, 0, 1]].sort((a, c) => a[0] - c[0]);
            const [dd, sx, sz] = opts[0];
            p.x += sx * (dd + RADIUS); p.z += sz * (dd + RADIUS);
          }
        }
      }
    }
  }

  update(dt) {
    if (this.mode === 'orbit') { this.orbit.update(); return; }
    if (this.mode !== 'walk') return;
    const k = this.keys;
    let f = 0, r = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) f += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) f -= 1;
    if (k.has('KeyD')) r += 1;
    if (k.has('KeyA')) r -= 1;
    if (k.has('ArrowLeft')) this.yaw += 1.6 * dt;
    if (k.has('ArrowRight')) this.yaw -= 1.6 * dt;
    f -= this.joy.y; r += this.joy.x;
    const speed = (k.has('ShiftLeft') || k.has('ShiftRight')) ? 6 : 2.2;
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const want = fwd.multiplyScalar(f).add(right.multiplyScalar(r));
    if (want.lengthSq() > 1) want.normalize();
    this.velocity.lerp(want.multiplyScalar(speed), Math.min(1, dt * 10));
    const p = this.feet.clone().addScaledVector(this.velocity, dt);
    this.resolveCollisions(p);
    const targetY = this.getFloorHeight(p.x, p.z);
    p.y = THREE.MathUtils.lerp(this.feet.y, targetY, Math.min(1, dt * 12));
    this.feet.copy(p);
    this.camera.position.set(p.x, p.y + EYE_HEIGHT, p.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
