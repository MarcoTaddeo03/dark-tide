// Rocce, palme e piante delle isole: forme tozze e sfaccettate, colori pieni e vivaci.
import * as THREE from 'three';
import { blend, color, jitter, lerp, paintFaces } from './util.js';

// Un solo materiale per tutto ciò che è colorato sui vertici.
export const FACETED = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const SMOOTH = new THREE.MeshLambertMaterial({ vertexColors: true });
const LEAF = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

const shadows = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

/** Masso: grigio caldo, più chiaro sopra dove batte il sole, più scuro e bluastro sotto. */
export function makeRock(r, size = 1) {
  let g = new THREE.IcosahedronGeometry(1, 1);
  jitter(g, 0.2, r(1, 99));
  g.scale(size * r(0.9, 1.4), size * r(0.6, 1), size * r(0.9, 1.3));
  g = paintFaces(g, (y, ny, rr) => blend('#6b6772', '#c2b8a6', y * 0.6 + Math.max(0, ny) * 0.5, rr), r);
  const m = shadows(new THREE.Mesh(g, FACETED));
  m.rotation.y = r(0, 6.28);
  return m;
}

/** Picco di roccia alto e frastagliato, con chiazze d'erba sui fianchi bassi. */
export function makePeak(r, radius, height) {
  let g = new THREE.ConeGeometry(radius, height, 10, 8);
  g.translate(0, height / 2, 0);
  jitter(g, radius * 0.13, r(1, 99));
  g = paintFaces(g, (y, ny, rr) => {
    const rock = blend('#5e5a66', '#bdb2a0', y * 0.5 + Math.max(0, ny) * 0.9, rr);
    return y < 0.3 && ny > 0.3 && rr() < 0.6 ? blend('#3f9a3a', '#7ccc45', rr(), rr) : rock;
  }, r);
  const m = shadows(new THREE.Mesh(g, FACETED));
  m.rotation.y = r(0, 6.28);
  return m;
}

/** Cespuglio: qualche ciuffo tondo di verdi diversi. */
export function makeBush(r, size = 1) {
  const grp = new THREE.Group();
  for (let i = 0, n = Math.round(r(2, 5)); i < n; i++) {
    let g = new THREE.IcosahedronGeometry(size * r(0.5, 0.9), 1);
    jitter(g, 0.12 * size, r(1, 99));
    g.scale(1, 0.75, 1);
    g = paintFaces(g, (y, ny, rr) => blend('#2f8a35', '#8fd94a', y * 0.7 + rr(0, 0.3), rr), r);
    const m = shadows(new THREE.Mesh(g, FACETED));
    m.position.set(r(-0.7, 0.7) * size, r(0.2, 0.5) * size, r(-0.7, 0.7) * size);
    grp.add(m);
  }
  return grp;
}

/** Pianta rossa a foglie appuntite: la nota di colore delle isole. */
export function makeRedPlant(r, size = 1) {
  const grp = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    let g = new THREE.ConeGeometry(0.16 * size, 1.5 * size, 4, 1);
    g.translate(0, 0.75 * size, 0);
    g = paintFaces(g, (y, ny, rr) => blend('#b3221f', '#ff7a3a', y, rr), r);
    const m = shadows(new THREE.Mesh(g, FACETED));
    const a = (i / 8) * 6.28 + r(-0.2, 0.2);
    m.rotation.set(Math.cos(a) * r(0.5, 0.9), 0, Math.sin(a) * r(0.5, 0.9));
    grp.add(m);
  }
  return grp;
}

/** Una foglia di palma: striscia piegata a V lungo la nervatura, che sale e poi ricade. */
function leafGeometry(r, len, width, lift, droop) {
  const N = 7;
  const pos = [], col = [], idx = [];
  const base = color('#2c8a33'), tip = color(r() < 0.3 ? '#cfe05a' : '#9bd84a');
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const x = s * len;
    const y = lift * len * s - droop * len * s * s;
    const w = width * Math.sin(Math.PI * Math.pow(Math.min(1, s * 0.96 + 0.04), 0.65)) * (1 - s * 0.2);
    const c = base.clone().lerp(tip, s * s * 0.9 + 0.1);
    pos.push(x, y - w * 0.32, -w, x, y, 0, x, y - w * 0.32, w);
    c.clone().multiplyScalar(0.82).toArray(col, col.length);
    c.clone().multiplyScalar(1.12).toArray(col, col.length);
    c.clone().multiplyScalar(0.9).toArray(col, col.length);
    if (i < N) {
      const a = i * 3;
      idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Palma: tronco ricurvo a fasce chiare e scure, chioma di foglie che ricadono, due noci di cocco.
 * La chioma (userData.crown) viene fatta ondeggiare dal vento in scene.js.
 */
export function makePalm(r, height = 5) {
  const palm = new THREE.Group();
  const lean = new THREE.Vector2(r(-1, 1), r(-1, 1)).normalize().multiplyScalar(height * r(0.15, 0.4));
  const at = (s) => new THREE.Vector3(lean.x * s * s, height * s, lean.y * s * s);

  // tronco: anelli lungo la curva, più sottile in cima
  const RINGS = 10, SIDES = 6;
  const pos = [], col = [], idx = [];
  for (let i = 0; i <= RINGS; i++) {
    const s = i / RINGS;
    const c = at(s);
    const rad = lerp(0.34, 0.17, s) * (height / 5) * (i % 2 ? 1.1 : 0.94);
    const tone = i % 2 ? color('#9a6a3c') : color('#6b4526');
    for (let k = 0; k < SIDES; k++) {
      const a = (k / SIDES) * Math.PI * 2;
      pos.push(c.x + Math.cos(a) * rad, c.y, c.z + Math.sin(a) * rad);
      tone.toArray(col, col.length);
    }
    if (i < RINGS) for (let k = 0; k < SIDES; k++) {
      const a = i * SIDES + k, b = i * SIDES + ((k + 1) % SIDES);
      idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
    }
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  tg.setIndex(idx);
  tg.computeVertexNormals();
  palm.add(shadows(new THREE.Mesh(tg, FACETED)));

  // chioma
  const crown = new THREE.Group();
  crown.position.copy(at(1));
  const scale = height / 5;
  const ring = (count, len, lift, droop, y) => {
    for (let i = 0; i < count; i++) {
      const leaf = shadows(new THREE.Mesh(leafGeometry(r, len * scale * r(0.85, 1.15), 0.62 * scale, lift + r(-0.08, 0.08), droop + r(-0.08, 0.1)), LEAF));
      leaf.rotation.y = (i / count) * Math.PI * 2 + r(-0.25, 0.25);
      leaf.position.y = y;
      crown.add(leaf);
    }
  };
  ring(8, 3.3, 0.42, 0.72, 0);
  ring(5, 2.4, 0.9, 0.6, 0.12);
  for (let i = 0; i < 2; i++) {
    const nut = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2 * scale, 0), new THREE.MeshLambertMaterial({ color: '#5a3a1e', flatShading: true }));
    nut.position.set(r(-0.25, 0.25), -0.22, r(-0.25, 0.25));
    crown.add(nut);
  }
  crown.userData.phase = r(0, 6.28);
  palm.add(crown);
  palm.userData.crown = crown;
  return palm;
}
