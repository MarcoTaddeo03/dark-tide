// Le cinque isole delle spedizioni. Ogni isola è un insieme di cerchi fusi tra loro ("blob"): da quelli nascono
// sia il terreno (spiaggia che sale dall'acqua, prato all'interno) sia, nello shader dell'acqua, il bassofondo
// turchese e la schiuma lungo la riva. Sopra ci vanno rocce, palme e piante.
import * as THREE from 'three';
import { makeBush, makePalm, makePeak, makeRedPlant, makeRock, SMOOTH } from './flora.js';
import { TABLE } from './table.js';
import { blend, mergeStatic, noise2, rng, smoothstep } from './util.js';

// ── La mappa vista da un lato del tavolo ──
// Il tavolo è uno solo e ognuno lo guarda dal lato a cui siede: q = 0 lato vicino (la disposizione "di base"),
// 1 = chi siede a destra, 2 = di fronte, 3 = a sinistra. Sullo schermo però il tavolo ha sempre la stessa forma
// (più largo che alto): la mappa quindi ruota di q quarti di giro in coordinate normalizzate (-1..1 su ogni lato),
// così isole e nave restano dentro e ben distribuite anche viste da capotavola. Le isole in sé ruotano senza deformarsi.

/** Un punto della mappa di base [x, z] → dov'è sullo schermo per chi guarda dal lato q. */
export function viewPoint(p, q) {
  let u = (p[0] - TABLE.cx) / TABLE.hx, v = (p[1] - TABLE.cz) / TABLE.hz;
  for (let i = 0; i < q; i++) [u, v] = [-v, u];
  return [TABLE.cx + u * TABLE.hx, TABLE.cz + v * TABLE.hz];
}
/** Una direzione o uno scostamento [dx, dz] ruotato di q quarti di giro (senza deformazioni). */
export function viewTurn(d, q) {
  let [x, z] = d;
  for (let i = 0; i < ((q % 4) + 4) % 4; i++) [x, z] = [-z, x];
  return [x, z];
}
/** L'angolo attorno a y (rotation.y) che corrisponde a q quarti di giro. */
export const viewAngle = (q) => -q * Math.PI / 2;

const K = 2.2; // quanto si fondono morbidi i cerchi (stesso valore nello shader: water.js)

/** Arco di cerchi: per le isole a mezzaluna. */
const arc = (radius, from, to, n, r0, r1) => Array.from({ length: n }, (_, i) => {
  const t = i / (n - 1);
  const a = ((from + (to - from) * t) * Math.PI) / 180;
  return [Math.cos(a) * radius, Math.sin(a) * radius, r0 + (r1 - r0) * Math.sin(Math.PI * t)];
});

/**
 * mission: numero della spedizione (1-5) · at: centro [x,z] · blobs: [x,z,raggio] relativi al centro ·
 * decor: cosa c'è sopra, in coordinate relative: [tipo, x, z, grandezza].
 * Disposizione come nel bozzetto, raccolta attorno al galeone che sta al centro del tavolo (SHIP_AT in scene.js).
 */
export const ISLANDS = [
  { mission: 1, name: 'Scoglio del Naufrago', at: [-31, -27], blobs: [[0, 0, 5.2], [4.2, 1.6, 3.6], [-3.6, 2.4, 3]],
    decor: [['palm', -0.5, -0.6, 5.2], ['rock', 3.4, -1.2, 1.9], ['rock', 5.2, 1.4, 1.2], ['rock', -4.6, 2.6, 1.1], ['bush', -1.8, 1.4, 1], ['red', 1, 1.6, 0.9], ['rock', -6.4, -1.5, 0.8]] },
  { mission: 2, name: 'Baia della Mezzaluna', at: [41, -37], blobs: [...arc(12.5, -150, 60, 9, 2.6, 4.4), [-3, 3.5, 2.6]],
    decor: [['palm', 4, -11.4, 5], ['palm', 9.6, -7.6, 5.6], ['palm', 12.2, -1.4, 4.8], ['palm', -2.5, -12, 4.4], ['palm', 10.6, 5.6, 5], ['bush', 7, -10, 1.1], ['bush', 12.5, 2.4, 1], ['red', 9, -8.8, 0.9],
      ['rock', -10.6, -6.6, 1.7], ['rock', 6.4, 10.8, 1.8], ['rock', -3, 3.4, 1.5], ['bush', -3.4, 4.2, 0.8], ['rock', 13.6, -5, 1], ['rock', 2.6, 12.6, 1]] },
  { mission: 3, name: 'Isolotto del Corvo', at: [31, -5], blobs: [[0, 0, 3.4], [1.8, 1, 2.2]],
    decor: [['palm', 0, -0.2, 4.6], ['rock', 2, 1.2, 1], ['rock', -2.2, 0.8, 0.8], ['bush', 0.8, 0.9, 0.7]] },
  { mission: 4, name: 'Picco del Tuono', at: [47, 17], blobs: [[0, 0, 9.5], [-7.5, 3, 5.5], [7.5, 3.5, 5], [1, 6.5, 6]],
    decor: [['peak', -2.5, -2.5, [5.4, 15]], ['peak', 3.6, -0.5, [4.6, 11.5]], ['peak', -6.2, 1.2, [3.4, 7.5]], ['peak', 6.8, 2.8, [2.6, 5.2]],
      ['palm', -3, 6.4, 4.6], ['palm', 2.2, 7.4, 5], ['palm', 5.8, 6.4, 4.2], ['palm', -8.6, 5, 4.4], ['bush', 0, 5.2, 1.2], ['bush', -5.4, 5.4, 1], ['bush', 8, 5.4, 0.9], ['red', 3.8, 8.6, 0.9], ['red', -1.4, 8, 0.8],
      ['rock', -11.5, 5.5, 1.3], ['rock', 11.4, 6.2, 1.5], ['rock', 9, -4, 1.6], ['rock', -9.6, -3.4, 1.2], ['rock', 0.5, 11.6, 1]] },
  { mission: 5, name: 'Cala dei Dobloni', at: [-39, 11], blobs: [[0, 0, 6.6], [6.6, 3.2, 4.6], [-5.4, 4, 4.2], [2, 6.4, 3.8]],
    decor: [['palm', -3.4, -1.6, 5.4], ['palm', -1, 0.6, 4.4], ['palm', 1.6, -1.4, 5.8], ['palm', -5.6, 3.4, 4.6], ['bush', -2.4, 2, 1.2], ['bush', 0.4, 2.6, 1], ['red', -0.6, 4, 1], ['red', 2.8, 1.2, 0.8],
      ['rock', 5.6, -0.6, 2], ['rock', 8.2, 4.6, 2.1], ['rock', 3.6, -3.4, 1.3], ['rock', -8.4, 5.6, 1.4], ['rock', 2.4, 8.6, 1.1], ['rock', -7.6, -2.4, 0.9]] },
];

/** Intervallo di distanze dalla riva conservato nella mappa: da SHORE_MIN (dentro la terra) a SHORE_MIN + SHORE_SPAN. */
export const SHORE_MIN = -4, SHORE_SPAN = 20;

/**
 * Mappa della distanza dalla riva più vicina su tutto lo specchio d'acqua, calcolata una volta sola all'avvio.
 * Lo shader dell'acqua la legge da qui invece di rifare il conto su tutti i cerchi a ogni pixel e a ogni fotogramma.
 * rect = { cx, cz, hx, hz } (il tavolo).
 */
export function shoreTexture(rect, q = 0, W = 512, H = 384) {
  const blobs = ISLANDS.flatMap((isl) => {
    const c = viewPoint(isl.at, q);
    return isl.blobs.map(([x, z, rad]) => { const o = viewTurn([x, z], q); return [c[0] + o[0], c[1] + o[1], rad]; });
  });
  const data = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) {
    const z = rect.cz - rect.hz + ((j + 0.5) / H) * rect.hz * 2;
    for (let i = 0; i < W; i++) {
      const x = rect.cx - rect.hx + ((i + 0.5) / W) * rect.hx * 2;
      let d = 1e3;
      for (const [bx, bz, br] of blobs) {
        const di = Math.hypot(x - bx, z - bz) - br;
        if (di > d + K) continue;
        const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (d - di)) / K));
        d = d * (1 - h) + di * h - K * h * (1 - h);
      }
      data[j * W + i] = Math.round(Math.min(1, Math.max(0, (d - SHORE_MIN) / SHORE_SPAN)) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Distanza dalla riva dell'isola (negativa dentro), con i cerchi fusi morbidi. Coordinate relative al centro. */
function shore(isl, x, z) {
  let d = 1e3;
  for (const [bx, bz, br] of isl.blobs) {
    const di = Math.hypot(x - bx, z - bz) - br;
    const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (d - di)) / K));
    d = d * (1 - h) + di * h - K * h * (1 - h);
  }
  return d;
}

/**
 * Punto di approdo di un'isola per chi arriva dal punto from = [x, z] (coordinate dello schermo, vista dal lato q):
 * sull'acqua, a distanza clear dalla riva (mezza barca, così la prua tocca la spiaggia senza salirci sopra). → [x, z]
 */
export function landingPoint(isl, from, clear = 2.2, q = 0) {
  const c = viewPoint(isl.at, q);
  // nel sistema dell'isola (non ruotata), dove sono definiti i suoi cerchi
  const [dx, dz] = viewTurn([from[0] - c[0], from[1] - c[1]], 4 - q);
  const len = Math.hypot(dx, dz);
  for (let s = 0; s < len; s += 0.4) {
    if (shore(isl, (dx / len) * s, (dz / len) * s) > clear) {
      const o = viewTurn([(dx / len) * s, (dz / len) * s], q);
      return [c[0] + o[0], c[1] + o[1]];
    }
  }
  return from;
}

/** Quota del terreno: sotto il pelo dell'acqua fuori dalla riva, spiaggia dolce, poi il rialzo erboso. */
function ground(isl, x, z) {
  const d = shore(isl, x, z);
  if (d > 0) return -Math.min(7, d * 0.45 + d * d * 0.3); // scende ripido: col mare mosso i ventri delle onde non scoprono il fondale
  const t = -d;
  const bump = noise2((x + isl.at[0]) * 0.45, (z + isl.at[1]) * 0.45);
  return 0.06 + 0.5 * smoothstep(0, 1.6, t) + 0.95 * smoothstep(1.6, 4.4, t) * (0.7 + 0.6 * bump);
}

function terrain(isl) {
  const xs = isl.blobs.map((b) => [b[0] - b[2], b[0] + b[2]]).flat();
  const zs = isl.blobs.map((b) => [b[1] - b[2], b[1] + b[2]]).flat();
  const x0 = Math.min(...xs) - 4, x1 = Math.max(...xs) + 4, z0 = Math.min(...zs) - 4, z1 = Math.max(...zs) + 4;
  const STEP = 0.45;
  const nx = Math.ceil((x1 - x0) / STEP), nz = Math.ceil((z1 - z0) / STEP);
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const h = ground(isl, x, z);
    p.setY(i, h);
    const t = -shore(isl, x, z);
    const n = noise2((x + isl.at[0]) * 0.8 + 9, (z + isl.at[1]) * 0.8);
    // sabbia bagnata a riva, sabbia chiara, poi erba dove il terreno si alza
    let c = blend('#d9c08a', '#f6e7bd', smoothstep(0.05, 0.5, h));
    c.lerp(blend('#4ea63a', '#86d14a', n), smoothstep(2.1, 3.1, t + n * 1.2));
    c.multiplyScalar(0.94 + n * 0.12).toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, SMOOTH);
  m.receiveShadow = true;
  return m;
}

/** Costruisce un'isola completa. → Group con userData.palms (le chiome che ondeggiano) e userData.top (quota più alta). */
export function buildIsland(isl) {
  const r = rng(isl.mission * 7919);
  const grp = new THREE.Group();
  grp.position.set(isl.at[0], 0, isl.at[1]);
  grp.add(terrain(isl));
  const palms = [];
  let top = 3;
  for (const [kind, x, z, size] of isl.decor) {
    const y = Math.max(-0.3, ground(isl, x, z));
    let o;
    if (kind === 'palm') { o = makePalm(r, size); palms.push(o.userData.crown); top = Math.max(top, y + size + 1.5); }
    else if (kind === 'rock') { o = makeRock(r, size); o.position.y = size * 0.25; }
    else if (kind === 'peak') { o = makePeak(r, size[0], size[1]); o.position.y = -0.6; top = Math.max(top, y + size[1]); }
    else if (kind === 'bush') o = makeBush(r, size);
    else o = makeRedPlant(r, size);
    o.position.x = x; o.position.z = z; o.position.y += y;
    grp.add(o);
  }
  // tutto ciò che non si muove diventa poche mesh; ogni chioma (che ondeggia) resta a sé, ma fusa al suo interno
  mergeStatic(grp, (o) => palms.includes(o));
  for (const crown of palms) mergeStatic(crown);
  grp.userData = { palms, top, island: isl };
  return grp;
}
