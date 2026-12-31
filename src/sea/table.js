// Il tavolo di cristallo: il mare con le isole sta DENTRO un tavolo dal bordo di legno, sotto una lastra di vetro,
// e il tavolo sta in una stanza in penombra. Il gioco (carte, segnalini) si svolgerà sopra il bordo e sul vetro.
// TABLE dice dov'è lo specchio d'acqua: lo usano anche lo shader dell'acqua (per tagliare il mare) e la telecamera.
import * as THREE from 'three';
import { paintPlanks } from '../table/paintTable.js';
import { rng } from './util.js';

/** Centro (cx, cz) e mezze misure (hx, hz) dello specchio d'acqua; rim = larghezza del bordo di legno; top = quota del vetro. Le postazioni (seats.js) stanno a cavallo tra bordo e vetro. */
export const TABLE = { cx: 4, cz: -12, hx: 76, hz: 57, rim: 11, top: 3.2, bottom: -6 };

/**
 * Legno del tavolo: assi consumate dipinte a mano, lo stesso stile del tavolo della cabina (paintTable.js):
 * bordi storti, venature a pennellata, nodi, crepe, chiodi. rows = quante assi affiancate nella larghezza.
 */
function woodTexture(seed, { rows = 2, hue = 24, sat = 56, lum = 40 }, repeatX = 1, repeatY = 1) {
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 256;
  const r = rng(seed);
  const widths = Array.from({ length: rows }, () => r(0.8, 1.2));
  const sum = widths.reduce((a, b) => a + b, 0);
  paintPlanks(cv.getContext('2d'), 1024, 256, { seed, rows: widths.map((v) => (v / sum) * 256), hue, sat, lum });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  return tex;
}

const GLASS_VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vWorld;
  void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
// La lastra: quasi invisibile guardata dritta, più riflettente di sbieco; strisce di riflesso oblique e un'ombra
// sottile lungo il bordo che ne suggerisce lo spessore.
const GLASS_FRAG = /* glsl */ `
  uniform vec2 uHalf; varying vec2 vUv; varying vec3 vWorld;
  void main() {
    vec3 V = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
    float s = vUv.x * 1.25 + vUv.y * 0.75;
    float streak = smoothstep(0.03, 0.0, abs(s - 0.52)) * 0.5 + smoothstep(0.09, 0.0, abs(s - 0.78)) * 0.8 + smoothstep(0.02, 0.0, abs(s - 1.36)) * 0.4;
    vec2 edge = (0.5 - abs(vUv - 0.5)) * 2.0 * uHalf;       // distanza dal bordo, in unità
    float e = min(edge.x, edge.y);
    float bevel = smoothstep(0.9, 0.2, e);                   // filo chiaro sul bordo della lastra
    float shade = smoothstep(4.5, 0.9, e) * (1.0 - bevel);   // ombra del bordo di legno sull'interno
    vec3 col = mix(vec3(0.05, 0.08, 0.1), vec3(0.86, 0.95, 1.0), clamp(streak * 0.9 + bevel + fres * 0.6, 0.0, 1.0));
    float alpha = clamp(streak * 0.22 + fres * 0.26 + bevel * 0.55 + shade * 0.35 + 0.03, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }`;

export function makeTable() {
  const { cx, cz, hx, hz, rim, top, bottom } = TABLE;
  const grp = new THREE.Group();
  const h = top - bottom;
  const lit = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // bordo: quattro assi spesse di legno caldo (le lunghe coprono gli angoli)
  const board = (len, wide, x, z, turn, seed) => {
    const mat = new THREE.MeshLambertMaterial({ map: woodTexture(seed, { rows: 2, lum: 44 }, len / 80, 1) });
    const m = lit(new THREE.Mesh(new THREE.BoxGeometry(len, h, wide), mat));
    m.position.set(cx + x, bottom + h / 2, cz + z);
    m.rotation.y = turn;
    grp.add(m);
  };
  board((hx + rim) * 2, rim, 0, hz + rim / 2, 0, 11);
  board((hx + rim) * 2, rim, 0, -hz - rim / 2, 0, 12);
  board(hz * 2, rim, hx + rim / 2, 0, Math.PI / 2, 13);
  board(hz * 2, rim, -hx - rim / 2, 0, Math.PI / 2, 14);

  // fondo della vasca (sotto l'acqua) e gambe
  const dark = new THREE.MeshLambertMaterial({ color: '#04141f' });
  const basin = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2, hz * 2).rotateX(-Math.PI / 2), dark);
  basin.position.set(cx, bottom + 0.5, cz);
  grp.add(basin);
  const FLOOR = -62;
  const legMat = new THREE.MeshLambertMaterial({ map: woodTexture(21, { rows: 1, lum: 30 }, 1, 1) });
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const leg = lit(new THREE.Mesh(new THREE.BoxGeometry(9, bottom - FLOOR, 9), legMat));
    leg.position.set(cx + sx * (hx + rim - 6), (bottom + FLOOR) / 2, cz + sz * (hz + rim - 6));
    grp.add(leg);
  }

  // pavimento della stanza: assi scure, in penombra
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: woodTexture(31, { rows: 3, hue: 20, sat: 38, lum: 22 }, 8, 22) }));
  floor.position.set(cx, FLOOR, cz);
  floor.receiveShadow = true;
  grp.add(floor);

  // la lastra di cristallo: disegnata sopra a tutto ciò che sta nel tavolo, così alberi e picchi (più alti del bordo)
  // restano comunque "sotto vetro"; gli oggetti delle postazioni invece ci stanno appoggiati sopra
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(hx * 2, hz * 2).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({ vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, uniforms: { uHalf: { value: new THREE.Vector2(hx, hz) } }, depthTest: false, depthWrite: false,
      // non "transparent": così viene disegnata tra il mare (ordine 0) e gli oggetti delle postazioni (ordine 2), miscelando lo stesso
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }),
  );
  glass.position.set(cx, top, cz);
  glass.renderOrder = 1;
  grp.add(glass);
  return grp;
}
