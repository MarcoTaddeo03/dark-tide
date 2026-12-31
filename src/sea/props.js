// Gli oggetti sul bordo del tavolo, nello stile di Sea of Thieves: forme tozze e un po' storte, piani di colore
// pieni, niente dettagli fini. Ogni funzione restituisce un oggetto appoggiato sul piano (y = 0 è il legno),
// con il "davanti" lungo +z. r è il generatore casuale del posto: ogni postazione viene un po' diversa.
import * as THREE from 'three';
import { jitter, mergeStatic } from './util.js';

const flat = (hex, extra) => new THREE.MeshLambertMaterial({ color: hex, flatShading: true, ...extra });
const M = {
  paper: flat('#efdcae'), paperDark: flat('#c9a56e'), paperEdge: flat('#a8824c'),
  navy: flat('#1d2b4a'), gold: flat('#d6a441'), brass: flat('#b98a3a'), iron: flat('#2b2f38'), ironLit: flat('#4a5262'),
  wood: flat('#8a5330'), woodDark: flat('#5a371f'), wax: flat('#f4ecd6'), waxShade: flat('#d9cba6'),
  crimson: flat('#9c2238'), teal: flat('#17827a'), tealDark: flat('#0f5a55'), pages: flat('#ead9b0'),
  flame: new THREE.MeshBasicMaterial({ color: '#ffd27a' }), flameCore: new THREE.MeshBasicMaterial({ color: '#fff6d8' }),
};
const lit = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const mesh = (geo, mat) => lit(new THREE.Mesh(geo, mat));

/**
 * Pergamena chiusa a doppio rotolo, come quella del menu iniziale: due bastoni di legno torniti con la carta
 * avvolta attorno, accostati e legati da un nastro con il sigillo. Sdraiata lungo x.
 * gold = pomelli e ghiere dorati (la pergamena del Capospedizione).
 */
export function makeDoubleScroll(r, { length = 8.5, radius = 0.85, gold = false, ribbon = M.crimson } = {}) {
  const g = new THREE.Group();
  const knobMat = gold ? M.gold : M.woodDark;
  const collarMat = gold ? M.brass : M.wood;
  for (const side of [1, -1]) {
    const z = side * radius * 0.98;
    const roll = mesh(jitter(new THREE.CylinderGeometry(radius, radius * 0.95, length, 9, 2), radius * 0.05, r(1, 99)).rotateZ(Math.PI / 2), M.paper);
    roll.position.set(0, radius, z);
    g.add(roll);
    for (const s of [1, -1]) {
      // testa del rotolo con la spirale della carta, poi il bastone: ghiera, collo e pomello tornito
      const end = mesh(new THREE.CylinderGeometry(radius * 0.98, radius * 0.98, 0.14, 9).rotateZ(Math.PI / 2), M.paperDark);
      end.position.set(s * (length / 2 + 0.04), radius, z);
      const collar = mesh(new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, 0.3, 8).rotateZ(Math.PI / 2), collarMat);
      collar.position.set(s * (length / 2 + 0.28), radius, z);
      const neck = mesh(new THREE.CylinderGeometry(radius * 0.28, radius * 0.34, radius * 0.9, 6).rotateZ(Math.PI / 2), knobMat);
      neck.position.set(s * (length / 2 + 0.3 + radius * 0.45), radius, z);
      const knob = mesh(new THREE.SphereGeometry(radius * 0.55, 7, 5), knobMat);
      knob.scale.x = 1.35;
      knob.position.set(s * (length / 2 + 0.3 + radius * 1.15), radius, z);
      g.add(end, collar, neck, knob);
    }
  }
  // il foglio teso tra i due rotoli, appena visibile sopra
  const sheet = mesh(new THREE.BoxGeometry(length * 0.97, 0.1, radius * 1.6), M.paper);
  sheet.position.y = radius * 1.86;
  g.add(sheet);
  // nastro che li tiene insieme, con il sigillo di ceralacca
  const band = mesh(new THREE.BoxGeometry(length * 0.12, radius * 2.2, radius * 4.25), ribbon);
  band.position.y = radius * 1.02;
  const wax = mesh(jitter(new THREE.CylinderGeometry(radius * 0.7, radius * 0.8, 0.32, 8), 0.05, 3), M.crimson);
  wax.position.y = radius * 2.25;
  g.add(band, wax);
  return mergeStatic(g);
}

/** Mozzicone di candela bianca con la cera colata; la fiamma (userData.flame) viene fatta tremolare da seats.js. */
export function makeCandle(r, height = 3.4) {
  const g = new THREE.Group();
  // pozza di cera colata: un disco basso e irregolare
  const pool = mesh(jitter(new THREE.CylinderGeometry(1.7, 2.1, 0.28, 8), 0.12, r(1, 99)), M.waxShade);
  pool.position.y = 0.14;
  // il mozzicone: un po' storto, più largo in basso, con il bordo in cima colato
  const stub = mesh(jitter(new THREE.CylinderGeometry(0.8, 1.0, height, 7, 1), 0.05, r(1, 99)), M.wax);
  stub.position.y = height / 2 + 0.2;
  stub.rotation.z = r(-0.06, 0.06);
  const lip = mesh(jitter(new THREE.CylinderGeometry(0.98, 0.84, 0.4, 7), 0.07, r(1, 99)), M.wax);
  lip.position.y = height + 0.1;
  const well = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 7), M.waxShade);
  well.position.y = height + 0.32;
  g.add(pool, stub, lip, well);
  // colature lungo i fianchi
  for (let i = 0; i < 4; i++) {
    const len = r(0.8, height * 0.75);
    const drip = mesh(new THREE.CylinderGeometry(0.2, 0.26, len, 5), M.wax);
    const a = r(0, 6.28);
    drip.position.set(Math.cos(a) * 0.86, height + 0.2 - len / 2, Math.sin(a) * 0.86);
    g.add(drip);
  }
  const wick = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 4), M.iron);
  wick.position.y = height + 0.55;
  g.add(wick);
  const flame = new THREE.Group();
  flame.position.y = height + 0.6;
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.9, 6), M.flame);
  outer.position.y = 0.95;
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1, 5), M.flameCore);
  core.position.y = 0.6;
  flame.add(outer, core, glowSprite());
  flame.userData.isFlame = true;
  g.add(flame);
  g.userData.flame = flame;
  return mergeStatic(g, (o) => o === flame); // la fiamma resta a sé: tremola
}

let glowTex;
/** Alone morbido attorno alla fiamma. */
function glowSprite() {
  if (!glowTex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const c = cv.getContext('2d');
    const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,200,110,.85)');
    grad.addColorStop(0.35, 'rgba(255,160,70,.28)');
    grad.addColorStop(1, 'rgba(255,140,50,0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(cv);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(9);
  s.position.y = 0.8;
  return s;
}

/** Pistola a pietra focaia, sdraiata su un fianco: calcio di legno, canna di ferro, fornimenti d'ottone. */
export function makePistol() {
  const g = new THREE.Group();
  const stock = mesh(new THREE.BoxGeometry(6.2, 1, 1.25), M.wood);
  stock.position.set(0.4, 0.5, 0);
  const grip = mesh(new THREE.BoxGeometry(3.4, 1, 1.4), M.woodDark);
  grip.position.set(-3.4, 0.5, 1.05);
  grip.rotation.y = -0.85;
  const butt = mesh(new THREE.SphereGeometry(0.85, 6, 5), M.brass);
  butt.position.set(-4.6, 0.5, 2.3);
  const barrel = mesh(new THREE.CylinderGeometry(0.42, 0.5, 7.4, 7).rotateZ(Math.PI / 2), M.iron);
  barrel.position.set(1.6, 0.75, -0.55);
  const muzzle = mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.5, 7).rotateZ(Math.PI / 2), M.brass);
  muzzle.position.set(5.2, 0.75, -0.55);
  const band = mesh(new THREE.BoxGeometry(0.6, 1.15, 1.9), M.brass);
  band.position.set(2.2, 0.55, -0.2);
  const lock = mesh(new THREE.BoxGeometry(1.5, 0.5, 0.9), M.ironLit);
  lock.position.set(-1.1, 1.05, -0.35);
  const hammer = mesh(new THREE.BoxGeometry(0.5, 0.5, 1.1), M.iron);
  hammer.position.set(-1.7, 1.2, -0.95);
  hammer.rotation.y = 0.5;
  const guard = mesh(new THREE.TorusGeometry(0.8, 0.16, 5, 9, Math.PI), M.brass);
  guard.position.set(-1.2, 0.5, 0.65);
  guard.rotation.x = Math.PI / 2;
  g.add(stock, grip, butt, barrel, muzzle, band, lock, hammer, guard);
  g.scale.setScalar(1.1);
  return mergeStatic(g);
}

let coverTex;
/** Copertina del libro: cuoio petrolio consumato (chiazze scolorite, graffi, bordi rovinati) con la scritta "Regole". */
function bookCover() {
  if (coverTex) return coverTex;
  const cv = document.createElement('canvas');
  cv.width = 384; cv.height = 512;
  coverTex = new THREE.CanvasTexture(cv);
  coverTex.colorSpace = THREE.SRGBColorSpace;
  coverTex.anisotropy = 8;
  const draw = () => {
    const c = cv.getContext('2d');
    let seed = 41;
    const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
    c.fillStyle = '#16746d';
    c.fillRect(0, 0, 384, 512);
    // cuoio scolorito a chiazze
    for (let i = 0; i < 26; i++) {
      c.fillStyle = i % 3 ? `rgba(8,46,44,${rnd(0.12, 0.3)})` : `rgba(120,190,170,${rnd(0.08, 0.2)})`;
      c.beginPath();
      c.ellipse(rnd(0, 384), rnd(0, 512), rnd(20, 90), rnd(14, 60), rnd(0, 3), 0, 7);
      c.fill();
    }
    // cornice e titolo dorati, un po' mangiati
    c.strokeStyle = '#d2a64a';
    c.lineWidth = 7;
    c.strokeRect(30, 30, 324, 452);
    c.fillStyle = '#d9b05a';
    c.font = '78px "Fell SC", Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('Regole', 192, 190, 290);
    c.lineWidth = 5;
    c.beginPath(); c.arc(192, 340, 46, 0, 7); c.stroke();
    for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(192, 340); c.lineTo(192 + Math.cos(k * 1.5708) * 62, 340 + Math.sin(k * 1.5708) * 62); c.stroke(); }
    // graffi chiari e bordi consumati che lasciano vedere il cuoio grezzo
    c.strokeStyle = 'rgba(190,225,210,.35)';
    for (let i = 0; i < 22; i++) {
      c.lineWidth = rnd(1, 3);
      const x = rnd(0, 384), y = rnd(0, 512), a = rnd(0, 6.28), l = rnd(15, 80);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
    }
    for (let i = 0; i < 46; i++) {
      const edge = Math.floor(rnd(0, 4)), t = rnd(0, 1), d = rnd(0, 14);
      const [x, y] = edge === 0 ? [t * 384, d] : edge === 1 ? [t * 384, 512 - d] : edge === 2 ? [d, t * 512] : [384 - d, t * 512];
      c.fillStyle = `rgba(150,120,80,${rnd(0.35, 0.8)})`;
      c.beginPath(); c.ellipse(x, y, rnd(5, 22), rnd(4, 12), rnd(0, 3), 0, 7); c.fill();
    }
    coverTex.needsUpdate = true;
  };
  draw();
  document.fonts?.load('78px "Fell SC"').then(draw);
  return coverTex;
}

/** Il libro delle regole: vecchio e consumato, copertina di cuoio petrolio con il titolo, pagine ingiallite e storte. */
export function makeBook() {
  const g = new THREE.Group();
  const pages = mesh(jitter(new THREE.BoxGeometry(6.3, 1.15, 8.5, 2, 1, 2), 0.09, 6), flat('#d9c595'));
  pages.position.y = 0.78;
  const back = mesh(jitter(new THREE.BoxGeometry(7, 0.25, 9.2), 0.07, 5), M.tealDark);
  back.position.y = 0.125;
  const cover = mesh(jitter(new THREE.BoxGeometry(7, 0.28, 9.2), 0.08, 4), M.tealDark);
  cover.position.y = 1.46;
  cover.rotation.z = 0.03; // la copertina non chiude più bene
  const spine = mesh(jitter(new THREE.BoxGeometry(0.55, 1.65, 9.2), 0.06, 8), M.tealDark);
  spine.position.set(-3.4, 0.82, 0);
  // la faccia della copertina: cuoio consumato con il titolo, leggibile da chi sta seduto a quel posto
  const face = new THREE.Mesh(new THREE.PlaneGeometry(6.9, 9.1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: bookCover() }));
  face.position.set(0.02, 1.625, 0);
  face.rotation.z = 0.03;
  face.receiveShadow = true;
  // un segnalibro di stoffa che spunta dalle pagine
  const mark = mesh(new THREE.BoxGeometry(0.7, 0.08, 2.2), M.crimson);
  mark.position.set(1.2, 0.9, 5.1);
  g.add(pages, back, cover, spine, face, mark);
  return mergeStatic(g);
}

/** Qualche doblone: un mucchietto e un paio sparsi. */
export function makeCoins(r, count = 5, pile = false) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const coin = mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.22, 9), i % 2 ? M.gold : M.brass);
    if (pile) coin.position.set((i % 3) * 1.5 - 1.5 + r(-0.2, 0.2), 0.11 + Math.floor(i / 3) * 0.23, r(-0.5, 0.5)); // in fila: si contano
    else if (i < 3) coin.position.set(r(-0.15, 0.15), 0.11 + i * 0.23, r(-0.15, 0.15));
    else coin.position.set(r(-3, 3), 0.11, r(-2.4, 2.4));
    coin.rotation.y = r(0, 3);
    g.add(coin);
  }
  return mergeStatic(g);
}

/** Sottomano di cuoio blu con il filetto dorato e gli angoli smussati, come sul tavolo delle mappe. */
export function makeMat(w = 20, d = 10.5) {
  const shape = (ww, dd, cut) => {
    const s = new THREE.Shape();
    const x = ww / 2, z = dd / 2;
    s.moveTo(-x + cut, -z); s.lineTo(x - cut, -z); s.lineTo(x, -z + cut); s.lineTo(x, z - cut);
    s.lineTo(x - cut, z); s.lineTo(-x + cut, z); s.lineTo(-x, z - cut); s.lineTo(-x, -z + cut); s.closePath();
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
  };
  const g = new THREE.Group();
  for (const [ww, dd, cut, mat, y] of [[w, d, 1.3, M.navy, 0.05], [w - 1.3, d - 1.3, 1.05, M.gold, 0.08], [w - 1.8, d - 1.8, 0.9, M.navy, 0.11]]) {
    const m = new THREE.Mesh(shape(ww, dd, cut), mat);
    m.position.y = y;
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

/** Cartellino segnaposto: un cartoncino piegato in due, in piedi, con il nome scritto su entrambe le facce. */
export function makeNameCard(name) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 192;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const draw = () => {
    const c = cv.getContext('2d');
    c.fillStyle = '#f1dfb4';
    c.fillRect(0, 0, 512, 192);
    c.strokeStyle = '#b08a4e';
    c.lineWidth = 6;
    c.strokeRect(14, 14, 484, 164);
    c.fillStyle = '#3a2414';
    c.font = 'italic 92px "Fell", Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(name, 256, 100, 440);
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.load('italic 92px "Fell"').then(draw);
  const g = new THREE.Group();
  const W = 9, H = 3.4, LEAN = 0.5; // larghezza, altezza di una faccia, inclinazione dalla verticale
  const mat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
  for (const side of [1, -1]) {
    // ogni faccia è incernierata in alto (la piega) e scende in fuori: una verso chi è seduto, l'altra verso il tavolo
    const face = mesh(new THREE.PlaneGeometry(W, H).translate(0, -H / 2, 0), mat);
    face.position.y = H * Math.cos(LEAN);
    face.rotation.y = side > 0 ? 0 : Math.PI;
    face.rotation.x = -LEAN;
    face.rotation.order = 'YXZ';
    g.add(face);
  }
  return g;
}

/** Sacchetto di monete (la paga della quinta spedizione): tela legata in cima, con due dobloni che spuntano. */
export function makeSack() {
  const g = new THREE.Group();
  const body = mesh(jitter(new THREE.SphereGeometry(1.7, 8, 6), 0.12, 5), flat('#b08a52'));
  body.scale.set(1, 0.85, 1);
  body.position.y = 1.35;
  const neck = mesh(new THREE.CylinderGeometry(0.75, 0.5, 0.7, 7), flat('#b08a52'));
  neck.position.y = 2.9;
  const tie = mesh(new THREE.TorusGeometry(0.55, 0.13, 5, 9), M.crimson);
  tie.rotation.x = Math.PI / 2;
  tie.position.y = 2.6;
  g.add(body, neck, tie);
  for (const [x, z] of [[1.9, 0.6], [1.4, -1.2]]) {
    const coin = mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.2, 9), M.gold);
    coin.position.set(x, 0.1, z);
    g.add(coin);
  }
  return mergeStatic(g);
}

/**
 * Nastro di stoffa cremisi con il nome di un candidato della squadra, scritto per il lungo. Steso sul tavolo:
 * parte dall'origine e si allunga verso -z (la coda di rondine è in fondo).
 */
export function makeTeamBanner(name) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 512;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const draw = () => {
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 128, 512);
    // la stoffa: bordi un po' sfilacciati, coda di rondine in cima (che sul tavolo è l'estremità lontana)
    c.fillStyle = '#8a2038';
    c.beginPath();
    c.moveTo(10, 506); c.lineTo(6, 380); c.lineTo(11, 250); c.lineTo(5, 120); c.lineTo(8, 6); c.lineTo(64, 44); c.lineTo(120, 4);
    c.lineTo(123, 130); c.lineTo(117, 260); c.lineTo(122, 390); c.lineTo(118, 508); c.closePath();
    c.fill();
    c.fillStyle = 'rgba(0,0,0,.2)';
    c.fillRect(96, 0, 32, 512);
    c.fillStyle = 'rgba(255,255,255,.07)';
    for (let y = 0; y < 512; y += 5) c.fillRect(0, y, 128, 1);
    // il nome, per il lungo: si legge dal capo vicino alla pergamena verso il centro del tavolo
    c.save();
    c.translate(64, 286);
    c.rotate(-Math.PI / 2);
    c.fillStyle = '#f4e7c8';
    c.font = '62px "Fell SC", Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(name, 0, 4, 400);
    c.restore();
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.load('62px "Fell SC"').then(draw);
  const geo = new THREE.PlaneGeometry(4.2, 17).rotateX(-Math.PI / 2).translate(0, 0, -8.5 - 2.5);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5 }));
  m.receiveShadow = true;
  return m;
}
