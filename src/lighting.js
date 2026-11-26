import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { sunPosition } from './geo.js';

// ------------------------------------------------------------------
// Himmel, Sonne nach echtem Sonnenstand für Juist, Tag/Abend/Nacht
// ------------------------------------------------------------------
export function createLighting(scene, renderer, cfg) {
  const sky = new Sky();
  sky.scale.setScalar(30000);
  sky.material.depthWrite = false;
  sky.renderOrder = -10;
  scene.add(sky);
  const su = sky.material.uniforms;
  su.turbidity.value = 4; su.rayleigh.value = 1.6; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.8;

  // Sterne (nachts)
  const starGeo = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < 1500; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 0.95);
    sp.push(Math.sin(ph) * Math.cos(th) * 20000, Math.cos(ph) * 20000, Math.sin(ph) * Math.sin(th) * 20000);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  stars.renderOrder = -9;
  scene.add(stars);

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 400;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x6b6448, 1.0);
  scene.add(hemi);

  scene.fog = new THREE.Fog(0xcfdce6, 2500, 26000);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(1000);
  envScene.add(envSky);
  let envRT = null;
  const envTargets = [];

  const state = { sunAlt: 45, sunAz: 180, flood: false, date: null, focus: new THREE.Vector3() };

  function update(date, focus) {
    state.date = date;
    if (focus) state.focus.copy(focus);
    const { azimut, hoehe } = sunPosition(date, cfg.karte.lat, cfg.karte.lon);
    state.sunAlt = hoehe; state.sunAz = azimut;
    const el = THREE.MathUtils.degToRad(hoehe), az = THREE.MathUtils.degToRad(azimut);
    // Richtung zur Sonne: x = Ost, -z = Nord
    const dir = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az));
    su.sunPosition.value.copy(dir);
    envSky.material.uniforms.sunPosition.value.copy(dir);
    for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) envSky.material.uniforms[k].value = su[k].value;

    const day = THREE.MathUtils.smoothstep(hoehe, -4, 8);          // 0 Nacht … 1 Tag
    const golden = 1 - THREE.MathUtils.smoothstep(hoehe, 2, 20);   // Abendlicht
    sun.position.copy(state.focus).addScaledVector(dir, 200);
    sun.target.position.copy(state.focus);
    sun.intensity = 3.2 * THREE.MathUtils.smoothstep(hoehe, -1, 6);
    sun.color.setHSL(0.09, 0.9 * golden, 0.5 + 0.45 * (1 - golden * 0.6));
    sun.castShadow = hoehe > 0;
    hemi.intensity = 0.55 + 0.6 * day;
    hemi.color.setHSL(0.6, 0.45, 0.3 + 0.5 * day);
    hemi.groundColor.setHSL(0.12, 0.25, 0.06 + 0.27 * day);
    stars.material.opacity = 1 - THREE.MathUtils.smoothstep(hoehe, -10, -3);
    const fogDay = new THREE.Color(0xcfdce6), fogNight = new THREE.Color(0x0b1424), fogGold = new THREE.Color(0xe9b98a);
    scene.fog.color.copy(fogNight).lerp(fogDay, day).lerp(fogGold, golden * day * 0.45);
    renderer.toneMappingExposure = 0.55 + 0.25 * day;
    // Nachts: Himmel abdunkeln (Sky-Shader wird unter dem Horizont sehr dunkel; leichtes Restlicht)
    su.rayleigh.value = 1.6 + golden * 1.2;
    // Reflexionen für Glas aktualisieren
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene, 0, 0.1, 2000);
    for (const m of envTargets) { m.envMap = envRT.texture; m.envMapIntensity = 0.25 + 1.1 * day; m.needsUpdate = true; }
    return { hoehe, azimut, day };
  }

  return { sky, sun, hemi, stars, update, state, envTargets, getEnv: () => envRT && envRT.texture };
}
