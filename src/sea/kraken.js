// Il Kraken: braccia di polpo che escono dal mare attorno al galeone, si arricciano sopra la nave e la trascinano
// a fondo. Ogni braccio è un tubo carnoso che si assottiglia fino a una punta arricciata, con il dorso scuro e
// chiazzato, il ventre chiaro e due file di ventose; la sua curva viene ricalcolata a ogni fotogramma (niente
// modelli né ossa), così può salire, ondeggiare e stringere. scene.js guida la sequenza con tre numeri:
//   rise 0..1 quanto è uscito dall'acqua · grab 0..1 quanto si è chiuso sulla nave · sink quota a cui scende con lei.
import * as THREE from 'three';
import { rng } from './util.js';

// Sui telefoni (puntatore a dito) le braccia hanno meno anelli, meno lati, meno ventose e non fanno ombra:
// da lontano non si nota, e il lavoro per fotogramma si dimezza.
const LITE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const RINGS = LITE ? 34 : 56;
const SIDES = LITE ? 9 : 14;
const SUCKER_EVERY = LITE ? 3 : 2;
// seno e coseno attorno alla sezione, calcolati una volta sola
const COS = Array.from({ length: SIDES }, (_, k) => Math.cos((k / SIDES) * Math.PI * 2));
const SIN = Array.from({ length: SIDES }, (_, k) => Math.sin((k / SIDES) * Math.PI * 2));
// pelle bagnata: un po' lucida
const SKIN = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: '#6a3a4a' });
const SUCKER = new THREE.MeshPhongMaterial({ color: '#f7e3da', shininess: 40, specular: '#775555' });
const SUCKER_GEO = new THREE.TorusGeometry(1, 0.42, LITE ? 4 : 5, LITE ? 7 : 10);
const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

function makeTentacle(r, angle, dist, length, thick) {
  const count = (RINGS + 1) * SIDES;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const idx = [];
  const dark = new THREE.Color('#4a1638'), mid = new THREE.Color('#8c2a4e'), belly = new THREE.Color('#f1c4c2');
  for (let i = 0; i <= RINGS; i++) {
    for (let k = 0; k < SIDES; k++) {
      // il lato rivolto alla nave è il ventre chiaro; il dorso è rosso-violaceo, chiazzato come la pelle di un polpo
      const facing = Math.cos((k / SIDES) * Math.PI * 2);
      const spot = Math.sin(i * 1.7 + k * 2.3) * Math.sin(i * 0.6 - k * 1.1) * 0.5 + 0.5 + r(-0.15, 0.15);
      const c = dark.clone().lerp(mid, THREE.MathUtils.clamp(spot, 0, 1)).lerp(belly, THREE.MathUtils.smoothstep(facing, 0.15, 0.75));
      c.multiplyScalar(0.9 + 0.2 * (i / RINGS)).toArray(col, (i * SIDES + k) * 3);
      if (i < RINGS) {
        const a = i * SIDES + k, b = i * SIDES + ((k + 1) % SIDES);
        idx.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  const tube = new THREE.Mesh(geo, SKIN);
  tube.castShadow = !LITE;
  tube.frustumCulled = false;

  // due file di ventose lungo il ventre, sempre più piccole verso la punta
  const rows = [];
  for (let i = 2; i < RINGS - 2; i += SUCKER_EVERY) for (const side of [1, -1]) rows.push([i, side]);
  const suckers = new THREE.InstancedMesh(SUCKER_GEO, SUCKER, rows.length);
  suckers.frustumCulled = false;

  const arm = new THREE.Group();
  arm.add(tube, suckers);

  const base = new THREE.Vector3(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
  const toward = base.clone().multiplyScalar(-1).normalize(); // verso la nave
  const sideways = new THREE.Vector3(-toward.z, 0, toward.x);
  const phase = r(0, 6.28), bend = r(2.3, 2.9), delay = r(0, 0.35);
  const p = new THREE.Vector3(), dir = new THREE.Vector3(), nrm = new THREE.Vector3(), out = new THREE.Vector3();
  const centers = new Float32Array((RINGS + 1) * 3), normals = new Float32Array((RINGS + 1) * 3), radii = new Float32Array(RINGS + 1);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();

  /** t: tempo · rise/grab: 0..1 · sink: quanto è sceso (unità) */
  arm.userData.update = (t, rise, grab, sink) => {
    const e = THREE.MathUtils.smoothstep(rise, delay, delay + 0.65);
    arm.visible = e > 0.001 && sink < length + 6; // del tutto sott'acqua: non serve più disegnarlo
    if (!arm.visible) return;
    const ds = (length * e) / RINGS;
    p.copy(base);
    p.y = -2.5 - sink;
    for (let i = 0; i <= RINGS; i++) {
      const s = i / RINGS;
      // sale dritto, poi si piega verso la nave; chiudendosi (grab) si avvolge fin sopra il ponte; la punta resta arricciata
      const theta = (0.25 + grab * (bend - 0.25)) * Math.pow(s, 1.25) + Math.pow(Math.max(0, s - 0.72) / 0.28, 2) * 2.4
        + Math.sin(t * 1.3 + phase + s * 4) * 0.16 * (1 - grab * 0.6);
      const wig = Math.sin(t * 1.7 + phase * 2 + s * 5) * 0.22 * (1 - grab * 0.5);
      dir.set(0, Math.cos(theta), 0).addScaledVector(toward, Math.sin(theta)).addScaledVector(sideways, wig).normalize();
      nrm.copy(toward).multiplyScalar(Math.cos(theta)).addScaledVector(UP, -Math.sin(theta)); // perpendicolare, verso la nave
      // carnoso alla base, si assottiglia con dolcezza fino a una punta fine; pulsa appena
      const rad = thick * (0.07 + 0.93 * Math.pow(1 - s, 0.85)) * (0.8 + 0.2 * e) * (1 + Math.sin(t * 2.2 + s * 9 + phase) * 0.035);
      p.toArray(centers, i * 3); nrm.toArray(normals, i * 3); radii[i] = rad;
      for (let k = 0; k < SIDES; k++) {
        // sezione un po' schiacciata sul ventre, dove stanno le ventose
        const c = COS[k] * (1 - 0.18 * Math.max(0, COS[k])), sn = SIN[k];
        const o = (i * SIDES + k) * 3;
        // la normale è la direzione radiale: si scrive qui, senza ricalcolarla dai triangoli a ogni fotogramma
        const nx = nrm.x * COS[k] + sideways.x * sn, ny = nrm.y * COS[k], nz = nrm.z * COS[k] + sideways.z * sn;
        nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
        pos[o] = p.x + (nrm.x * c + sideways.x * sn) * rad;
        pos[o + 1] = p.y + nrm.y * c * rad;
        pos[o + 2] = p.z + (nrm.z * c + sideways.z * sn) * rad;
      }
      p.addScaledVector(dir, ds);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
    rows.forEach(([i, side], n) => {
      const a = side * 0.42, rad = radii[i];
      nrm.fromArray(normals, i * 3);
      out.copy(nrm).multiplyScalar(Math.cos(a)).addScaledVector(sideways, Math.sin(a)).normalize();
      p.fromArray(centers, i * 3).addScaledVector(out, rad * 0.84);
      S.setScalar(rad * 0.3);
      S.z *= 0.75;
      M.compose(p, Q.setFromUnitVectors(Z, out), S);
      suckers.setMatrixAt(n, M);
    });
    suckers.instanceMatrix.needsUpdate = true;
  };
  return arm;
}

/** Le braccia disposte attorno alla nave (che sta nell'origine del gruppo). update(t, rise, grab, sink). */
export function makeKraken() {
  const r = rng(1313);
  const grp = new THREE.Group();
  const N = 8;
  for (let i = 0; i < N; i++) {
    const big = i % 2 === 0;
    grp.add(makeTentacle(r, (i / N) * Math.PI * 2 + r(-0.2, 0.2), big ? r(12, 15) : r(8, 11), big ? r(30, 36) : r(20, 26), big ? r(2.3, 2.8) : r(1.5, 1.9)));
  }
  grp.userData.update = (t, rise, grab, sink) => { for (const m of grp.children) m.userData.update(t, rise, grab, sink); };
  grp.userData.update(0, 0, 0, 0);
  return grp;
}
