// Cielo, isole lontane nella foschia e gabbiani.
import * as THREE from 'three';
import { jitter, rng } from './util.js';

/** Cupola del cielo: azzurro pieno in alto, foschia chiara all'orizzonte, nuvole morbide e l'alone del sole. */
export function makeSky({ haze, sun }) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uHaze: { value: haze }, uZenith: { value: new THREE.Color('#2f8fe6') }, uSun: { value: sun }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uHaze, uZenith, uSun; uniform float uTime; varying vec3 vDir;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.02 + 11.0; a *= 0.5; } return s; }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 col = mix(uHaze, uZenith, pow(h, 0.55));
        // nuvole: banchi piatti proiettati su un soffitto, più fitti verso l'orizzonte
        vec2 uv = d.xz / (h + 0.18) * 1.6 + uTime * 0.004;
        float cl = smoothstep(0.52, 0.78, fbm(uv)) * smoothstep(0.02, 0.25, h);
        col = mix(col, vec3(1.0, 0.99, 0.97), cl * 0.85);
        col += vec3(1.0, 0.9, 0.7) * pow(max(dot(d, uSun), 0.0), 60.0) * 0.6;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Sagome di isole lontane: picchi frastagliati che sfumano nella foschia. */
export function makeFarIslands(haze) {
  const r = rng(404);
  const grp = new THREE.Group();
  const tint = new THREE.Color('#6f9fc4').lerp(haze, 0.45);
  const mat = new THREE.MeshBasicMaterial({ color: tint, fog: true });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r(-0.25, 0.25);
    const dist = r(330, 470);
    const cluster = new THREE.Group();
    for (let k = 0, n = Math.round(r(2, 5)); k < n; k++) {
      const h = r(22, 70);
      const g = new THREE.ConeGeometry(h * r(0.25, 0.5), h, 6, 3);
      g.translate(0, h / 2 - 2, 0);
      jitter(g, h * 0.08, r(1, 99));
      const m = new THREE.Mesh(g, mat);
      m.position.set(r(-40, 40), 0, r(-30, 30));
      cluster.add(m);
    }
    cluster.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    grp.add(cluster);
  }
  return grp;
}

/** Stormo di gabbiani che gira in tondo sopra le isole. update(t) li muove e batte le ali. */
export function makeGulls(count = 7) {
  const r = rng(77);
  const grp = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: '#fbfbf6', side: THREE.DoubleSide, flatShading: true });
  const wing = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.28, 0, 0, 0.32, 1.25, 0, 0.12, 1.25, 0, 0.12, 0, 0, 0.32, 0.7, 0, 0.42], 3));
    g.computeVertexNormals();
    return g;
  };
  const birds = [];
  for (let i = 0; i < count; i++) {
    const bird = new THREE.Group();
    const left = new THREE.Mesh(wing(), mat);
    const right = new THREE.Mesh(wing(), mat);
    right.scale.x = -1;
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 5).rotateX(Math.PI / 2), mat);
    bird.add(left, right, body);
    grp.add(bird);
    birds.push({ bird, left, right, cx: r(-45, 45), cz: r(-30, 30), rad: r(9, 24), h: r(15, 24), speed: r(0.12, 0.24) * (r() < 0.5 ? -1 : 1), phase: r(0, 6.28) });
  }
  grp.userData.update = (t) => {
    for (const b of birds) {
      const a = t * b.speed + b.phase;
      b.bird.position.set(b.cx + Math.cos(a) * b.rad, b.h + Math.sin(t * 0.6 + b.phase) * 1.2, b.cz + Math.sin(a) * b.rad);
      b.bird.rotation.y = -a + (b.speed > 0 ? Math.PI : 0);
      // qualche battito, poi una planata
      const flap = Math.sin(t * 7 + b.phase) * (Math.sin(t * 0.9 + b.phase) > 0.2 ? 0.55 : 0.12);
      b.left.rotation.z = flap;
      b.right.rotation.z = -flap;
    }
  };
  return grp;
}
