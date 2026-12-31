// Piccoli attrezzi comuni alla scena del mare.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Generatore casuale con seme: r() in [0,1), r(a,b) in [a,b). Stesso seme, stessa scena. */
export function rng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return (a, b) => {
    s = (s * 16807) % 2147483647;
    const u = (s - 1) / 2147483646;
    return a === undefined ? u : a + u * (b - a);
  };
}

const fract = (x) => x - Math.floor(x);
/** Rumore morbido 2D in [0,1] (value noise), per terreno e colori. */
export function noise2(x, y) {
  const h = (i, j) => fract(Math.sin(i * 127.1 + j * 311.7) * 43758.5453);
  const i = Math.floor(x), j = Math.floor(y);
  let fx = x - i, fy = y - j;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  return (h(i, j) * (1 - fx) + h(i + 1, j) * fx) * (1 - fy) + (h(i, j + 1) * (1 - fx) + h(i + 1, j + 1) * fx) * fy;
}

export const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Sposta ogni vertice di una quantità che dipende solo dalla sua posizione: i vertici coincidenti restano
 * uniti e la forma diventa irregolare, "intagliata", senza buchi.
 */
export function jitter(geo, amount, seed = 1) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = Math.round(x * 50) * 12.9898 + Math.round(y * 50) * 78.233 + Math.round(z * 50) * 37.719 + seed * 9.17;
    p.setXYZ(i, x + (fract(Math.sin(k) * 43758.5) - 0.5) * 2 * amount, y + (fract(Math.sin(k + 1.3) * 24634.6) - 0.5) * 2 * amount, z + (fract(Math.sin(k + 2.7) * 35417.2) - 0.5) * 2 * amount);
  }
  return geo;
}

/**
 * Colora una geometria faccia per faccia (aspetto sfaccettato e dipinto a mano).
 * pick(centroY 0..1, normaleY, r) → THREE.Color. La geometria viene resa non indicizzata.
 */
export function paintFaces(geo, pick, r) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.copy(b).sub(a).cross(c.clone().sub(a)).normalize();
    const cy = ((a.y + b.y + c.y) / 3 - min.y) / Math.max(1e-6, max.y - min.y);
    const color = pick(cy, n.y, r);
    for (let k = 0; k < 3; k++) color.toArray(col, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export const color = (hex) => new THREE.Color(hex);
/** Colore tra due tinte, con una piccola variazione casuale di luminosità. */
export const blend = (a, b, t, r, wobble = 0.06) => color(a).lerp(color(b), Math.min(1, Math.max(0, t))).multiplyScalar(1 + (r ? r(-wobble, wobble) : 0));

/**
 * Fonde tutte le mesh ferme sotto root in una sola mesh per materiale: stesso aspetto, molte meno chiamate
 * di disegno (è ciò che pesa di più sui telefoni). skip(o) = true lascia stare un sotto-albero (parti animate).
 */
export function mergeStatic(root, skip = () => false) {
  root.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  const done = [];
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    for (let p = o; p && p !== root; p = p.parent) if (skip(p)) return;
    const mat = o.material;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const keep = ['position', 'normal', ...(mat.vertexColors ? ['color'] : []), ...(mat.map ? ['uv'] : [])];
    if ((mat.map && !g.attributes.uv) || (mat.vertexColors && !g.attributes.color)) return;
    for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
    const key = `${mat.uuid}|${o.castShadow}|${o.receiveShadow}`;
    if (!groups.has(key)) groups.set(key, { mat, list: [], cast: o.castShadow, receive: o.receiveShadow });
    groups.get(key).list.push(g);
    done.push(o);
  });
  for (const o of done) o.removeFromParent();
  for (const { mat, list, cast, receive } of groups.values()) {
    const m = new THREE.Mesh(list.length > 1 ? mergeGeometries(list) : list[0], mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    root.add(m);
  }
  return root;
}
