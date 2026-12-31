// La tela delle vele del galeone, dipinta su canvas: ferzi (strisce verticali di tela cucite), cuciture,
// bande di terzaroli con i matafioni, orlo rinforzato e qualche macchia. Tutte petrolio; la maestra ha il logo al centro.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './util.js';

function paint(c, base, logo) {
  const S = 512;
  const r = rng(base.length * 97 + (logo ? 5 : 0));
  const col = new THREE.Color(base);
  const tone = (k) => `#${col.clone().multiplyScalar(k).getHexString()}`;
  c.fillStyle = tone(1);
  c.fillRect(0, 0, S, S);
  // ferzi: strisce verticali di tono appena diverso
  const PANELS = 7;
  for (let i = 0; i < PANELS; i++) {
    c.fillStyle = tone(i % 2 ? 0.93 : 1.03);
    c.fillRect((i * S) / PANELS, 0, S / PANELS + 1, S);
  }
  // la tela è più chiara dove si gonfia (al centro) e più scura in basso
  const g = c.createRadialGradient(S / 2, S * 0.45, S * 0.1, S / 2, S * 0.5, S * 0.75);
  g.addColorStop(0, 'rgba(255,255,255,.16)');
  g.addColorStop(1, 'rgba(40,25,10,.26)');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  // macchie di salsedine
  for (let i = 0; i < 9; i++) {
    c.fillStyle = `rgba(60,40,20,${r(0.03, 0.08)})`;
    c.beginPath();
    c.ellipse(r(0, S), r(0, S), r(20, 70), r(30, 110), r(0, 3), 0, 7);
    c.fill();
  }
  // cuciture tra i ferzi: doppia linea tratteggiata
  c.strokeStyle = 'rgba(244,231,200,.45)'; // filo chiaro sulla tela scura
  c.lineWidth = 2;
  c.setLineDash([7, 5]);
  for (let i = 1; i < PANELS; i++) for (const d of [-3, 3]) {
    c.beginPath(); c.moveTo((i * S) / PANELS + d, 0); c.lineTo((i * S) / PANELS + d, S); c.stroke();
  }
  c.setLineDash([]);
  // bande di terzaroli: due fasce orizzontali più scure con i matafioni che pendono
  for (const y of [S * 0.3, S * 0.52]) {
    c.fillStyle = 'rgba(4,40,38,.35)';
    c.fillRect(0, y - 7, S, 14);
    c.strokeStyle = 'rgba(244,231,200,.7)';
    c.lineWidth = 3;
    for (let x = S / PANELS / 2; x < S; x += S / PANELS / 2) {
      c.beginPath(); c.moveTo(x, y - 2); c.lineTo(x + r(-3, 3), y + 22); c.stroke();
    }
  }
  // orlo rinforzato tutt'attorno
  c.strokeStyle = 'rgba(224,177,87,.8)'; // orlo dorato
  c.lineWidth = 14;
  c.strokeRect(0, 0, S, S);
  if (logo) c.drawImage(logo, S * 0.24, S * 0.2, S * 0.52, S * 0.52);
}

/** Texture di una vela. Con logo=true il logo del gioco viene dipinto al centro appena caricato. */
function sailTexture(base, logo) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const c = cv.getContext('2d');
  paint(c, base, null);
  if (logo) {
    const img = new Image();
    img.onload = () => { paint(c, base, img); tex.needsUpdate = true; };
    img.src = '/assets/logo.png';
  }
  return tex;
}

const material = (base, logo) => {
  const map = sailTexture(base, logo);
  // un po' di luce propria con la stessa trama: la tela resta calda anche controluce
  return new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.32, side: THREE.DoubleSide });
};

/**
 * Riveste una vela (mesh del modello): superficie liscia invece che sfaccettata, e coordinate della trama
 * ricavate dalla forma (in alto la cima della vela, da un lato all'altro la larghezza), così i ferzi sono verticali.
 */
export function dressSail(mesh, kind) {
  mesh.updateWorldMatrix(true, false);
  let g = mesh.geometry.clone();
  for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
  g = mergeVertices(g, 1e-3);
  g.computeVertexNormals();
  const p = g.attributes.position;
  const world = [];
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    world.push(v.clone());
    box.expandByPoint(v);
  }
  const size = box.getSize(new THREE.Vector3());
  const across = size.z >= size.x ? 'z' : 'x';
  const uv = new Float32Array(p.count * 2);
  world.forEach((w, i) => {
    uv[i * 2] = (w[across] - box.min[across]) / size[across];
    uv[i * 2 + 1] = (w.y - box.min.y) / size.y;
  });
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  mesh.geometry = g;
  mesh.material = MATERIALS[kind] ||= material(SAIL_COLOR, kind === 'main');
}
const MATERIALS = {};
/** Colore di tutte le vele: il petrolio del gioco (nastri dell'Equipaggio, stendardo). Solo la maestra porta il logo. */
const SAIL_COLOR = '#16988f';
