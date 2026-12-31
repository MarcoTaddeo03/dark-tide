// Le onde del mare: somma di onde di Gerstner (creste strette, ventri larghi), come nei mari dei videogiochi.
// Gli stessi numeri servono allo shader dell'acqua (water.js) e a JavaScript (waveHeight), così le navi
// galleggiano esattamente sull'acqua che si vede.

const G = 9.8;
const TEMPO = 0.42; // rallenta il mare: è un mare "da tavolo", calmo

/** dir: verso in cui corre l'onda (x,z) · L: lunghezza · A: altezza · Q: quanto è appuntita la cresta. */
const DEFS = [
  { dir: [1, 0.35], L: 46, A: 0.62, Q: 0.55 },
  { dir: [0.55, 0.85], L: 27, A: 0.36, Q: 0.5 },
  { dir: [-0.35, 1], L: 16, A: 0.2, Q: 0.45 },
  { dir: [0.9, -0.45], L: 9.5, A: 0.1, Q: 0.4 },
  { dir: [0.15, 0.95], L: 5.6, A: 0.05, Q: 0.35 },
];

export const WAVES = DEFS.map((w) => {
  const len = Math.hypot(...w.dir);
  const k = (2 * Math.PI) / w.L;
  return { dx: w.dir[0] / len, dz: w.dir[1] / len, k, omega: Math.sqrt(G * k) * TEMPO, A: w.A, Q: w.Q };
});
export const WAVE_COUNT = WAVES.length;
/** Altezza massima della somma: serve a normalizzare. */
export const WAVE_MAX = WAVES.reduce((s, w) => s + w.A, 0);

/** Altezza dell'acqua nel punto (x,z) al tempo t; rough = mare mosso (1 = normale). */
export function waveHeight(x, z, t, rough = 1) {
  let y = 0;
  for (const w of WAVES) y += w.A * Math.sin(w.k * (w.dx * x + w.dz * z) + w.omega * t);
  return y * rough;
}

/** Uniform per lo shader: uWaveA[i] = (dx, dz, k, omega), uWaveB[i] = (A, Q). */
export const waveUniforms = () => ({
  uWaveA: { value: WAVES.flatMap((w) => [w.dx, w.dz, w.k, w.omega]) },
  uWaveB: { value: WAVES.flatMap((w) => [w.A, w.Q]) },
});
