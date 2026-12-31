// Il mare: una grande griglia mossa dalle onde di Gerstner (waves.js) e dipinta da uno shader
// con i colori di Sea of Thieves: blu intenso al largo, creste verde-acqua, turchese sui bassifondi attorno
// alle isole, schiuma sulle creste e lungo le rive, scintillio del sole.
// uRough (mare mosso) e uBlood (mare rosso) servono per il finale col Kraken: per ora restano a 1 e 0.
import * as THREE from 'three';
import { SHORE_MIN, SHORE_SPAN, shoreTexture } from './islands.js';
import { TABLE } from './table.js';
import { WAVE_COUNT, WAVE_MAX, waveUniforms } from './waves.js';

const COMMON = /* glsl */ `
  #define WAVES ${WAVE_COUNT}
  uniform float uTime;
  uniform float uRough;
  uniform vec4 uWaveA[WAVES];
  uniform vec2 uWaveB[WAVES];
  uniform sampler2D uShoreMap;  // distanza dalla riva, calcolata una volta (islands.js: shoreTexture)
  uniform vec4 uTable;       // centro (x,z) e mezze misure dello specchio d'acqua dentro il tavolo
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vHeight;

  // distanza dalla riva più vicina (negativa sulla terra)
  float shoreDist(vec2 p) {
    vec2 uv = (p - uTable.xy + uTable.zw) / (2.0 * uTable.zw);
    return texture2D(uShoreMap, uv).r * ${SHORE_SPAN.toFixed(1)} + (${SHORE_MIN.toFixed(1)});
  }
`;

const VERT = /* glsl */ `
  ${COMMON}
  void main() {
    vec3 p = position;
    vec2 xz = (modelMatrix * vec4(p, 1.0)).xz;
    // vicino alle isole il mare si calma
    float calm = mix(0.16, 1.0, smoothstep(0.0, 11.0, shoreDist(xz)));
    vec3 disp = vec3(0.0);
    vec3 n = vec3(0.0, 1.0, 0.0);
    for (int i = 0; i < WAVES; i++) {
      vec4 w = uWaveA[i];
      float a = uWaveB[i].x * calm * uRough;
      float q = uWaveB[i].y;
      float f = w.z * dot(w.xy, xz) + w.w * uTime;
      float s = sin(f), c = cos(f);
      disp += vec3(q * a * w.x * c, a * s, q * a * w.y * c);
      n += vec3(-w.x * w.z * a * c, -q * w.z * a * s, -w.y * w.z * a * c);
    }
    p += disp;
    vHeight = disp.y / ${WAVE_MAX.toFixed(3)};
    vNormal = normalize(n);
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const FRAG = /* glsl */ `
  ${COMMON}
  uniform vec3 uDeep, uMid, uCrest, uShallow, uShore, uSky, uHaze, uSunColor, uBloodDeep, uBloodCrest;
  uniform vec3 uSun;
  uniform vec4 uShip;   // x, z, cos, sin della rotta
  uniform vec2 uShipSize;
  uniform vec4 uBoat;   // la scialuppa: x, z, cos, sin della rotta
  uniform vec2 uBoatSize;
  uniform float uBlood;
  uniform float uGloom; // 0..1: il mare si fa nero (il colpo della Lama Nera)
  uniform float uMagic; // 0..1: il mare brilla di azzurro (la visione del Veggente)
  uniform vec2 uFog;

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
  // increspature fini: due strati di rumore che scorrono in versi diversi
  float ripples(vec2 p) { return fbm(p * 0.42 + uTime * vec2(0.22, 0.13)) + 0.5 * fbm(p * 1.1 - uTime * vec2(0.18, 0.3)); }

  void main() {
    vec2 p = vWorld.xz;
    // il mare esiste solo dentro il tavolo
    vec2 tq = abs(p - uTable.xy) - uTable.zw;
    float wall = -max(tq.x, tq.y);
    if (wall < 0.0) discard;
    float dist = length(cameraPosition - vWorld);
    float d = shoreDist(p);

    // normale: onde grandi dal vertex shader + increspature (che svaniscono in lontananza)
    float e = 0.35;
    float r0 = ripples(p);
    vec2 grad = vec2(ripples(p + vec2(e, 0.0)) - r0, ripples(p + vec2(0.0, e)) - r0) / e;
    vec3 N = normalize(vNormal + vec3(-grad.x, 0.0, -grad.y) * 0.34 * (1.0 - smoothstep(90.0, 300.0, dist)));
    vec3 V = normalize(cameraPosition - vWorld);

    // colore dell'acqua: ventri blu scuro, fianchi blu vivo, creste verde-acqua
    float crest = smoothstep(-0.35, 0.8, vHeight + (r0 - 0.7) * 0.25);
    vec3 deep = mix(uDeep, uBloodDeep, uBlood);
    vec3 tip = mix(uCrest, uBloodCrest, uBlood);
    vec3 col = mix(deep, mix(uMid, uBloodCrest * 0.7, uBlood), crest * 0.75 + 0.1);
    col = mix(col, tip, pow(crest, 3.0) * 0.45);

    // bassifondi: turchese che schiarisce fino al color sabbia sulla riva
    float shallow = 1.0 - smoothstep(0.0, 12.0, d);
    // (col mare rosso anche il bassofondo si tinge: rosso vivo, e rosato chiaro a riva)
    col = mix(col, mix(uShallow, vec3(0.78, 0.13, 0.17), uBlood), shallow * shallow * 0.92);
    col = mix(col, mix(uShore, vec3(0.96, 0.62, 0.58), uBlood), smoothstep(2.6, -0.2, d) * 0.8);

    // luce: diffusa, riflesso del cielo ai bordi, scintillio del sole
    float diff = clamp(dot(N, uSun), 0.0, 1.0);
    col *= 0.6 + 0.55 * diff;
    float fres = pow(1.0 - max(dot(N, V), 0.0), 5.0);
    col = mix(col, uSky, fres * 0.6);
    float rv = max(dot(reflect(-uSun, N), V), 0.0);
    float sparkle = smoothstep(0.7, 0.9, noise(p * 7.0 + uTime * 1.8));
    col += uSunColor * (pow(rv, 220.0) * 2.2 + pow(rv, 34.0) * 0.9 * sparkle + pow(rv, 8.0) * 0.08);
    col = mix(col, vec3(0.012, 0.014, 0.022) + vec3(0.05) * crest, uGloom * 0.93);
    // magia: l'acqua si accende di un azzurro intenso, con vene di luce che scorrono e creste che splendono
    float veins = smoothstep(0.52, 0.9, noise(p * 0.35 + vec2(uTime * 1.6, -uTime * 1.1)) * 0.6 + noise(p * 1.3 - uTime * 2.2) * 0.4);
    col = mix(col, vec3(0.0, 0.42, 1.0), uMagic * 0.72);
    col += vec3(0.25, 0.9, 1.0) * uMagic * (0.05 + veins * 0.7 + crest * 0.3 + sparkle * 0.25);

    // schiuma: sulle creste più alte, a strisce lungo le rive, e attorno allo scafo del galeone
    float n1 = fbm(p * 0.55 + uTime * 0.12);
    float n2 = fbm(p * 1.5 - uTime * 0.2) * 1.35;
    float foam = smoothstep(0.72, 1.05, vHeight + n1 * 0.55) * smoothstep(0.4, 0.8, n2) * 0.85 * (1.0 - shallow) / uRough;
    float wash = sin(uTime * 0.7 + p.x * 0.08) * 0.5;
    foam += smoothstep(1.3 + wash * 0.5, 0.0, d) * (0.55 + 0.45 * n2);
    foam += smoothstep(1.0, 0.0, abs(d - (3.1 + wash))) * smoothstep(0.42, 0.72, n2) * 0.7;
    foam += smoothstep(1.8, 0.0, wall) * (0.45 + 0.55 * n2); // risacca contro le pareti del tavolo
    vec2 sp = p - uShip.xy;
    vec2 local = vec2(sp.x * uShip.z + sp.y * uShip.w, -sp.x * uShip.w + sp.y * uShip.z) / uShipSize;
    float hull = length(local);
    foam += smoothstep(1.22, 1.0, hull) * smoothstep(0.4, 0.85, n2) * 0.6;
    vec2 bp = p - uBoat.xy;
    float boat = length(vec2(bp.x * uBoat.z + bp.y * uBoat.w, -bp.x * uBoat.w + bp.y * uBoat.z) / uBoatSize);
    foam += smoothstep(1.35, 1.0, boat) * smoothstep(0.3, 0.75, n2) * 0.7;
    col = mix(col, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.92);
    // ombra del galeone sull'acqua, dalla parte opposta al sole
    vec2 sh = (sp + uSun.xz * 5.0);
    float shd = length(vec2(sh.x * uShip.z + sh.y * uShip.w, -sh.x * uShip.w + sh.y * uShip.z) / (uShipSize * 1.15));
    col *= 1.0 - 0.3 * smoothstep(1.25, 0.6, shd);

    col = mix(col, uHaze, smoothstep(uFog.x, uFog.y, dist));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/** haze: colore della foschia all'orizzonte; sun: direzione verso il sole (normalizzata). */
export function makeWater({ haze, sun, fog }) {
  // una griglia grande quanto lo specchio d'acqua del tavolo (un vertice ogni unità circa), non di più
  const geo = new THREE.PlaneGeometry(TABLE.hx * 2 + 4, TABLE.hz * 2 + 4, 156, 118);
  geo.rotateX(-Math.PI / 2);
  geo.translate(TABLE.cx, 0, TABLE.cz);

  const c = (hex) => new THREE.Color(hex);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 },
      uRough: { value: 1 },
      uBlood: { value: 0 },
      uMagic: { value: 0 },
      uGloom: { value: 0 },
      ...waveUniforms(),
      uShoreMap: { value: shoreTexture(TABLE) },
      uDeep: { value: c('#063a8c') },
      uMid: { value: c('#0e6fd0') },
      uCrest: { value: c('#22b8c9') },
      uShallow: { value: c('#27d6c6') },
      uShore: { value: c('#c9f3df') },
      uBloodDeep: { value: c('#3a0410') },
      uBloodCrest: { value: c('#c2202c') },
      uSky: { value: c('#a9dcff') },
      uHaze: { value: haze },
      uSunColor: { value: c('#fff1cf') },
      uSun: { value: sun },
      uShip: { value: new THREE.Vector4(0, 0, 1, 0) },
      uShipSize: { value: new THREE.Vector2(12, 4) },
      uBoat: { value: new THREE.Vector4(0, 0, 1, 0) },
      uBoatSize: { value: new THREE.Vector2(0.01, 0.01) },
      uFog: { value: new THREE.Vector2(fog[0], fog[1]) },
      uTable: { value: new THREE.Vector4(TABLE.cx, TABLE.cz, TABLE.hx, TABLE.hz) },
    },
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  return mesh;
}
