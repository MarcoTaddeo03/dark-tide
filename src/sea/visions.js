// Gli effetti di quando, nel rito d'apertura, i ruoli usano il loro potere:
//  - i bigliettini coi nomi che si materializzano davanti a chi ha scoperto qualcosa (li vede solo lui):
//    bruciando al contrario in rosso per il Culto, in azzurro per il Veggente, come sabbia per il Cartografo;
//  - la rotta tratteggiata che il Cartografo traccia sul tavolo.
import * as THREE from 'three';

export const TINT = { cult: '#ff4a3a', seer: '#4fd2ff', chart: '#e7bf62' };

/**
 * Bigliettino con un nome, steso sul legno. uShow 0→1 lo materializza: la carta "si accende" a chiazze, con un
 * bordo luminoso del colore di chi guarda (lo stesso fronte di brace della pergamena del rituale, ma al contrario);
 * con sand = true le chiazze sono granelli finissimi, come sabbia che si posa.
 */
export function makeNote(name, tint, sand = false) {
  const cv = document.createElement('canvas');
  cv.width = 384; cv.height = 160;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const draw = () => {
    const c = cv.getContext('2d');
    c.fillStyle = '#f3e2ba';
    c.fillRect(0, 0, 384, 160);
    c.strokeStyle = 'rgba(58,36,20,.45)';
    c.lineWidth = 5;
    c.strokeRect(9, 9, 366, 142);
    c.fillStyle = '#3a2414';
    c.font = 'italic 78px "Fell", Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(name, 192, 84, 340);
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.load('italic 78px "Fell"').then(draw);
  const uniforms = { uMap: { value: tex }, uShow: { value: 0 }, uTint: { value: new THREE.Color(tint) }, uGrain: { value: sand ? 70 : 7 }, uTime: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.7).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uShow, uGrain, uTime; uniform vec3 uTint; varying vec2 vUv;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float n = noise(vUv * vec2(uGrain * 2.4, uGrain)) * 0.65 + noise(vUv * vec2(uGrain * 6.0, uGrain * 2.5)) * 0.35;
        // la carta compare dove il fronte è già passato; il fronte avanza da un lato, frastagliato
        float front = uShow * 1.5 - 0.25 - vUv.x * 0.2;
        if (n > front) discard;
        vec3 col = texture2D(uMap, vUv).rgb;
        float edge = smoothstep(front - 0.16, front, n);
        col = mix(col, uTint * (1.3 + 0.4 * sin(uTime * 16.0 + n * 20.0)), edge);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = 3;
  m.userData.uniforms = uniforms;
  return m;
}

/**
 * La rotta del Cartografo: trattini color crema che avanzano sul tavolo da from a to lungo una curva.
 * userData.show(u) con u 0..1 dice quanta rotta è tracciata.
 */
export function makeRoute(from, to, y) {
  const dir = new THREE.Vector2(to.x - from.x, to.z - from.z);
  const mid = new THREE.Vector2(from.x + dir.x / 2 - dir.y * 0.16, from.z + dir.y / 2 + dir.x * 0.16);
  const N = Math.max(8, Math.round(dir.length() / 3.2));
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.7, 0.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff1cf' }), N);
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
  const at = (u) => [(1 - u) * (1 - u) * from.x + 2 * (1 - u) * u * mid.x + u * u * to.x, (1 - u) * (1 - u) * from.z + 2 * (1 - u) * u * mid.y + u * u * to.z];
  for (let i = 0; i < N; i++) {
    const [x, z] = at((i + 0.5) / N), [x2, z2] = at((i + 0.6) / N);
    M.compose(P.set(x, y, z), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-(z2 - z), x2 - x)), S);
    mesh.setMatrixAt(i, M);
  }
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.userData.show = (u) => { mesh.count = Math.round(N * THREE.MathUtils.clamp(u, 0, 1)); };
  return mesh;
}
