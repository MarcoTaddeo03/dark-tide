// La scialuppa delle spedizioni: una barca a remi con a bordo tanti pirati quanti sono nella squadra, e tutta la
// scena della spedizione (viaggio, carte che si scoprono, approdo e ritorno, oppure botto e rete da pesca):
// vedi makeRowboat in fondo.
// Barca e pirati sono modelli (public/assets/models, crediti in CREDITS.md); i remi sono fatti qui perché il
// modello della barca non li ha, e i pirati (statue senza scheletro) remano grazie a rower(). La prua guarda verso +x.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneRigged } from 'three/addons/utils/SkeletonUtils.js';
import { mergeStatic } from './util.js';
import { waveHeight } from './waves.js';

const flat = (hex, extra) => new THREE.MeshLambertMaterial({ color: hex, flatShading: true, ...extra });
const WOOD_LIGHT = flat('#c9975c');
const lit = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const mesh = (g, m) => lit(new THREE.Mesh(g, m));

const LENGTH = 7.6;     // lunghezza della barca
const BEAM = 2.9;       // larghezza, più o meno: serve a mettere i remi
const PIRATE = 3.3;     // altezza di un pirata (in piedi): un po' più grandi del vero, per leggerli da lontano
const SEAT = 0.5;       // a che frazione dell'altezza sta il bacino: da lì in giù le gambe vengono ripiegate (è seduto)
const TRIP = 7.5;       // secondi per una traversata

/**
 * Porta un modello a una misura nota: gira l'asse più lungo in pianta lungo x (se alongX), lo scala perché sia
 * lungo `length` oppure alto `height`, lo centra e lo appoggia a y = 0. → un gruppo pronto da clonare.
 */
function fit(model, { length, height, alongX = false, turn = 0 }) {
  const holder = new THREE.Group();
  holder.add(model);
  let box = new THREE.Box3().setFromObject(model);
  let size = box.getSize(new THREE.Vector3());
  if (alongX && size.z > size.x) model.rotation.y = Math.PI / 2;
  model.rotation.y += turn;
  box = new THREE.Box3().setFromObject(model);
  size = box.getSize(new THREE.Vector3());
  model.scale.multiplyScalar(length ? length / size.x : height / size.y);
  box = new THREE.Box3().setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  model.position.x -= c.x;
  model.position.z -= c.z;
  model.position.y -= box.min.y;
  holder.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return holder;
}

/**
 * Fa remare un pirata. I modelli sono statue senza scheletro, quindi il movimento si fa spostando i vertici nello
 * shader: le gambe si ripiegano sulla panca (è seduto), dal bacino in su il busto si piega avanti e indietro (uLean), e le braccia, cioè i vertici ai lati del
 * busto sotto le spalle, ruotano attorno alla spalla fino a tendersi in avanti verso i remi (uReach).
 * Le misure sono nello spazio del modello già sistemato: y da 0 a PIRATE, davanti verso +x.
 * → una copia del pirata con i suoi uniform in userData.row = { uLean, uReach }.
 */
function rower(proto) {
  const p = proto.clone();
  const row = { uLean: { value: 0 }, uReach: { value: 0 } };
  p.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material.clone();
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, row);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uLean;\nuniform float uReach;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          {
            float H = ${PIRATE.toFixed(2)};
            // gambe: dal bacino in giù il modello (che è in piedi) viene ripiegato in avanti e schiacciato: cosce
            // distese sulla panca, così il pirata risulta seduto
            float hip = ${SEAT.toFixed(2)} * H;
            float under = max(0.0, hip - transformed.y);
            transformed.x += under * 0.6;
            if (under > 0.0) transformed.y = hip - under * 0.2;
            // braccia: ai lati del busto, tra la vita e le spalle; ruotano attorno alla spalla
            float arm = smoothstep(0.105 * H, 0.17 * H, abs(transformed.z)) * smoothstep(0.38 * H, 0.5 * H, transformed.y) * (1.0 - smoothstep(0.79 * H, 0.85 * H, transformed.y));
            vec2 q = transformed.xy - vec2(0.0, 0.78 * H);
            float a = uReach * arm, ca = cos(a), sa = sin(a);
            transformed.xy = vec2(0.0, 0.78 * H) + vec2(q.x * ca + q.y * sa, -q.x * sa + q.y * ca);
            // busto: dal bacino in su si piega attorno al bacino
            float up = smoothstep(${(SEAT - 0.03).toFixed(2)} * H, ${(SEAT + 0.2).toFixed(2)} * H, transformed.y);
            q = transformed.xy - vec2(0.0, ${SEAT.toFixed(2)} * H);
            a = uLean * up; ca = cos(a); sa = sin(a);
            transformed.xy = vec2(0.0, ${SEAT.toFixed(2)} * H) + vec2(q.x * ca + q.y * sa, -q.x * sa + q.y * ca);
          }`);
    };
    m.customProgramCacheKey = () => 'rower';
    o.material = m;
  });
  p.userData.row = row;
  return p;
}

let assets;
/** Carica una volta sola barca e pirati. → { boat, pirates: [a, b], guest } */
function loadAssets() {
  if (assets) return assets;
  const load = (name) => new GLTFLoader().loadAsync(`/assets/models/${name}.glb`).then((g) => g.scene);
  assets = Promise.all(['rowboat', 'pirate-a', 'pirate-b', 'pirate-x'].map(load)).then(([boat, a, b, x]) => {
    // la barca prende il legno caldo e chiaro del galeone (stesso trattamento: scene.js, restyleGalleon)
    boat.traverse((o) => {
      if (!o.isMesh) return;
      const m = new THREE.MeshLambertMaterial({ map: o.material.map, side: THREE.DoubleSide });
      m.color.setRGB(1.75, 1.25, 0.82); // un po' più scuro del galeone, per staccare dall'acqua
      m.emissive.set('#c79a62');
      m.emissiveMap = o.material.map;
      m.emissiveIntensity = 0.5;
      o.material = m;
    });
    // nel primo pirata spada e pistola sono pezzi staccati che restano sospesi per aria: via
    const loose = [];
    a.traverse((o) => { if (o.isMesh && o.material.name === 'weapons') loose.push(o); });
    for (const o of loose) o.removeFromParent();
    // i pirati: colori pieni e luminosi come il resto del gioco (i materiali originali, metallici, restano scuri)
    for (const model of [a, b, x]) model.traverse((o) => {
      if (!o.isMesh) return;
      const m = new THREE.MeshLambertMaterial({ map: o.material.map, color: o.material.map ? '#ffffff' : o.material.color });
      m.color.multiplyScalar(1.5);
      if (o.material.map) { m.emissive.set('#ffffff'); m.emissiveMap = o.material.map; m.emissiveIntensity = 0.25; }
      o.material = m;
    });
    // il secondo pirata ha sotto i piedi un piedistallo tondo: via
    const flatBits = [];
    b.traverse((o) => {
      if (!o.isMesh) return;
      const s = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
      if (Math.min(s.x, s.y, s.z) < Math.max(s.x, s.y, s.z) * 0.12) flatBits.push(o);
    });
    for (const o of flatBits) o.removeFromParent();
    return {
      boat: mergeStatic(fit(boat, { length: LENGTH, alongX: true })),
      pirates: [mergeStatic(fit(a, { height: PIRATE, turn: Math.PI / 2 })), mergeStatic(fit(b, { height: PIRATE, turn: Math.PI / 2 }))],
      guest: fit(x, { height: PIRATE * 0.95, turn: Math.PI / 2 }), // ha lo scheletro: non si fonde
    };
  });
  return assets;
}

/** Un remo imperniato sullo scalmo: ruota attorno al perno (userData è il perno stesso). side = +1 dritta, -1 sinistra. */
function oar(side) {
  const pivot = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(0.07, 0.085, 3.9, 5).rotateX(Math.PI / 2), WOOD_LIGHT);
  shaft.position.z = side * 1.15;
  const blade = mesh(new THREE.BoxGeometry(0.12, 0.5, 1.05), WOOD_LIGHT);
  blade.position.z = side * 2.9;
  pivot.add(shaft, blade);
  mergeStatic(pivot);
  return pivot;
}

/** Barile di polvere da sparo con la miccia accesa (userData.spark è la scintilla). */
function barrel() {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.3, 9), flat('#7a4a28'));
  body.position.y = 0.65;
  g.add(body);
  for (const y of [0.25, 1.05]) {
    const hoop = mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.14, 9), flat('#2b2f38'));
    hoop.position.y = y;
    g.add(hoop);
  }
  const mid = mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 9), flat('#8a5330'));
  mid.position.y = 0.65;
  const fuse = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 4), flat('#d9c595'));
  fuse.position.set(0.2, 1.5, 0);
  fuse.rotation.z = -0.5;
  const spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: '#fff2a8' }));
  spark.position.set(0.32, 1.72, 0);
  g.add(mid, fuse, spark);
  g.userData.spark = spark;
  return g;
}

let puffTex;
/** Sbuffo di fumo o di fuoco: un tondo sfumato, colorato da tint. */
function puff(tint, additive) {
  if (!puffTex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const c = cv.getContext('2d');
    const grad = c.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.55, 'rgba(255,255,255,.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, 64, 64);
    puffTex = new THREE.CanvasTexture(cv);
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: tint, transparent: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  sp.renderOrder = 8;
  return sp;
}

const NET_N = 10;   // maglie per lato della rete
const NET_HALF = 4.4; // mezza larghezza della rete aperta

/**
 * Rete da pesca: un telo quadrato di maglie di corda con il bordo più spesso e i piombi agli angoli.
 * shape(t, open, drape, bag) la modella: open 0..1 la spiega in volo, drape la fa ricadere agli angoli quando
 * cala sui pirati, bag la chiude a sacco attorno a loro (con la bocca nell'origine, dove tira la cima).
 */
function fishingNet() {
  const g = new THREE.Group();
  const count = (NET_N + 1) * (NET_N + 1);
  const pos = new Float32Array(count * 3);
  const idx = [], edge = [];
  const at = (i, j) => i * (NET_N + 1) + j;
  for (let i = 0; i <= NET_N; i++) for (let j = 0; j <= NET_N; j++) {
    if (j < NET_N) (i === 0 || i === NET_N ? edge : idx).push(at(i, j), at(i, j + 1));
    if (i < NET_N) (j === 0 || j === NET_N ? edge : idx).push(at(i, j), at(i + 1, j));
    // le diagonali delle maglie, a rombo come nelle reti vere
    if (i < NET_N && j < NET_N && (i + j) % 2 === 0) idx.push(at(i, j), at(i + 1, j + 1), at(i + 1, j), at(i, j + 1));
  }
  const attr = new THREE.BufferAttribute(pos, 3);
  const mesh = (list, color) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', attr);
    geo.setIndex(list);
    const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color }));
    l.frustumCulled = false;
    return l;
  };
  const knots = [];
  for (const [i, j] of [[0, 0], [0, NET_N], [NET_N, 0], [NET_N, NET_N]]) {
    const k = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), new THREE.MeshLambertMaterial({ color: '#8a6a3c', flatShading: true }));
    knots.push([k, at(i, j)]);
    g.add(k);
  }
  g.add(mesh(idx, '#e9dcb6'), mesh(edge, '#b9955a'));
  g.userData.shape = (t, open, drape, bag) => {
    // Chiusa, la rete è un sacco: il bordo (e i quattro angoli coi piombi) si raccoglie in un punto solo, l'origine,
    // che è dove tira la cima e guarda il galeone; il centro della rete è il fondo del sacco, che pende lungo +x
    // (scene: il gruppo viene girato perché +x punti via dal galeone) e un po' verso il basso.
    const TILT = 0.55, LEN = 3.6, FAT = 1.7;
    for (let i = 0; i <= NET_N; i++) for (let j = 0; j <= NET_N; j++) {
      const a = (i / NET_N) * 2 - 1, b = (j / NET_N) * 2 - 1, r2 = a * a + b * b;
      // aperta: un telo che sventola in volo e ricade ai bordi quando cala
      const spread = NET_HALF * open;
      const ox = a * spread, oz = b * spread;
      const oy = Math.sin(a * 3 + t * 9) * Math.cos(b * 3 + t * 7) * 0.3 * open * (1 - drape) - drape * r2 * 1.9;
      // chiusa: distanza dal bordo → posizione lungo il sacco; attorno all'asse un giro completo
      const edge = Math.max(Math.abs(a), Math.abs(b)); // 1 sul bordo, 0 al centro
      const along = LEN * (1 - edge), fat = FAT * Math.sin(Math.PI * Math.pow(1 - edge, 0.75)) * (edge < 0.02 ? 0 : 1);
      const phi = Math.atan2(b, a);
      const cx = Math.cos(TILT) * along + Math.sin(TILT) * fat * Math.cos(phi);
      const cy = -Math.sin(TILT) * along + Math.cos(TILT) * fat * Math.cos(phi);
      const cz = fat * Math.sin(phi);
      const o = at(i, j) * 3;
      pos[o] = ox + (cx - ox) * bag;
      pos[o + 1] = oy + (cy - oy) * bag;
      pos[o + 2] = oz + (cz - oz) * bag;
    }
    attr.needsUpdate = true;
    for (const [k, v] of knots) k.position.fromArray(pos, v * 3);
  };
  g.userData.shape(0, 0.05, 0, 0);
  return g;
}

const WAIT_AT = 0.45;  // l'ospite: la barca si ferma a questo punto della rotta
const ASHORE = 2.3;    // secondi che la squadra passa sull'isola (la barca non si vede)

/**
 * La scialuppa e tutta la scena della spedizione. landing(i, clear) → punto di approdo [x, z] dell'isola i (0-4);
 * start = [x, z] accanto al galeone, ship = [x, z] il galeone. wake / size = la schiuma attorno allo scafo.
 *
 * set({ island, crew, cards, egg }) dice qual è la spedizione in corso; set(null) la chiude.
 *   cards null → la squadra è a bordo e aspetta accanto al galeone (le carte non sono ancora giocate)
 *   cards = ['success', …, 'fail'] (riuscite prima, sabotaggi dopo) → parte la scena, e le carte si scoprono
 *   una alla volta durante il viaggio:
 *     tutte riuscite → arriva all'isola, sparisce (sono a terra), ricompare e torna al galeone;
 *     un sabotaggio  → nel momento in cui si scopre c'è il botto: i pirati volano per aria, la barca prende
 *                      fuoco (colonna di fumo nero) e affonda, e dal galeone parte una rete da pesca che
 *                      acchiappa i pirati tutti insieme e li tira a bordo;
 *     egg            → come sopra, ma prima si fermano, si voltano, e a far saltare tutto è l'ospite col barile.
 * report() racconta a che punto è (per il medaglione dell'isola e quelli delle carte in alto).
 */
export function makeRowboat({ start, ship, landing, wake, size }) {
  const root = new THREE.Group();
  const fx = new THREE.Group(); // esplosione, rottami, rete
  root.add(fx);
  let rig = null;       // la barca costruita per una certa squadra
  let models = null;    // barca e pirati, quando sono arrivati
  loadAssets().then((m) => { models = m; });
  let state = 'home';   // home | wait | row | ashore | egg | boom
  let k = 0;            // 0 = al galeone, 1 = sull'isola
  let leg = null;       // tratto in corso: { from, to, t, dur }
  let clock = 0;        // tempo nello stato corrente
  let target = null;
  let route = null;     // { island, from, mid, to }
  let reverse = false;  // sta tornando al galeone
  let seq = null;       // la scena in corso: { key, cards, fail, t, times, revealed, fill, status, boomAt }
  let doneKey = null;   // spedizione già mostrata fino in fondo: non si ripete
  let net = null;       // la rete da pesca: { bag, rope, caught, t, at }
  let wreck = null;     // lo scafo in fiamme che affonda: { o, t, y, heading, emit }
  const flying = [];    // rottami in volo: { o, v, spin, g }
  const smoke = [];     // sbuffi: { sp, v, age, life, grow }
  const P = new THREE.Vector2(), D = new THREE.Vector2(), TMP = new THREE.Vector2();
  const SHIP = new THREE.Vector3(ship[0], 6.5, ship[1]); // da dove parte la rete: il ponte del galeone
  const keyOf = (t) => `${t.island}|${t.crew}|${t.cards ? t.cards.join('') : ''}|${t.egg}|${t.id || ''}`;

  function build(crew, guest) {
    if (rig) root.remove(rig.group);
    const group = new THREE.Group();
    const boat = models.boat.clone();
    boat.position.y = -0.32; // la chiglia sta sott'acqua
    group.add(boat);
    // i pirati siedono in fila lungo la barca (dal bacino in giù sono nascosti nello scafo), alternando i due
    // modelli; guardano verso prua e ognuno ha la sua coppia di remi
    const pirates = [], oars = [];
    const span = LENGTH * (guest ? 0.36 : 0.5), shift = guest ? LENGTH * 0.1 : 0;
    const benchY = 1.0; // quota a cui siedono: abbastanza in alto da vederli sopra la murata
    for (let i = 0; i < crew; i++) {
      const p = rower(models.pirates[i % 2]);
      const x = shift + (crew === 1 ? 0 : span / 2 - (i / (crew - 1)) * span);
      p.position.set(x, benchY - PIRATE * SEAT, 0);
      p.userData.phase = i * 0.35; // la vogata passa da prua a poppa, come un'onda
      group.add(p);
      pirates.push(p);
      if (crew <= 3 || i % 2 === 0) for (const s of [1, -1]) {
        const o = oar(s);
        o.position.set(x + PIRATE * 0.22, benchY + PIRATE * 0.16, s * BEAM * 0.42);
        group.add(o);
        oars.push({ o, s, phase: p.userData.phase });
      }
    }
    // l'ospite sta in piedi dietro a tutti, a poppa, con il barile davanti ai piedi
    let extra = null, keg = null;
    if (guest) {
      extra = cloneRigged(models.guest);
      extra.position.set(-LENGTH * 0.37, 0.3, 0);
      keg = barrel();
      keg.scale.setScalar(0.75);
      keg.position.set(-LENGTH * 0.24, 0.35, 0.15);
      group.add(extra, keg);
    }
    root.add(group);
    rig = { group, boat, pirates, oars, extra, keg, crew, guest: !!guest };
    size.set(LENGTH / 2 + 0.4, BEAM / 2 + 0.25);
  }

  function plan(island) {
    const to = new THREE.Vector2(...landing(island, LENGTH / 2 + 0.6)); // si ferma con la prua sulla riva
    const from = new THREE.Vector2(...start);
    // rotta leggermente curva, diversa da un'isola all'altra
    const dir = to.clone().sub(from), perp = new THREE.Vector2(-dir.y, dir.x).normalize();
    const mid = from.clone().add(to).multiplyScalar(0.5).addScaledVector(perp, (island % 2 ? 1 : -1) * dir.length() * 0.14);
    route = { island, from, mid, to };
  }
  const at = (u, out) => {
    const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
    return out.set(a * route.from.x + b * route.mid.x + c * route.to.x, a * route.from.y + b * route.mid.y + c * route.to.y);
  };
  const rowTo = (to, dur) => { leg = { from: k, to, t: 0, dur: dur || TRIP * (0.3 + 0.7 * Math.abs(to - k)) }; reverse = to < k; state = 'row'; };
  const enter = (st) => { state = st; clock = 0; };
  const goHome = () => { if (rig) { root.remove(rig.group); rig = null; } size.set(0.01, 0.01); k = 0; enter('home'); };

  /**
   * Prepara la scena a carte scoperte: quando si scopre ogni carta e, se c'è un sabotaggio, quando salta la barca.
   * Le carte escono con calma, per tenere la suspense: le prime durante l'andata e la sosta sull'isola, l'ultima
   * il più delle volte (tre su quattro) sul viaggio di ritorno. Il primo sabotaggio fa saltare la barca nel momento
   * in cui si scopre, quindi non può uscire mentre la squadra è a terra: in quel caso slitta al ritorno.
   */
  function begin() {
    const cards = target.cards, n = cards.length, fail = cards.indexOf('fail');
    const away = TRIP, back = TRIP + ASHORE; // quando arriva all'isola e quando riparte
    let times, boomAt = null;
    if (rig.guest) {
      const stop = TRIP * (0.3 + 0.7 * WAIT_AT); // l'ospite: le riuscite durante il tratto, i sabotaggi al botto
      boomAt = stop + 3.8;
      times = cards.map((_, i) => (i < fail ? (stop * (i + 1)) / (fail + 1) : boomAt + (i - fail) * 0.6));
    } else {
      // "a caso", ma uguale su tutti gli schermi: dipende solo dalla spedizione
      const late = (target.island * 7 + n * 3 + (fail < 0 ? 0 : n - fail)) % 4 !== 0;
      const first = 2.6, lastOfEarly = late ? back - 0.5 : away - 2.8;
      times = cards.map((_, i) => {
        if (i === n - 1) return late ? back + TRIP * 0.58 : away - 1;
        return n === 2 ? (first + lastOfEarly) / 2 : first + (i / (n - 2)) * (lastOfEarly - first);
      });
      if (fail >= 0) {
        if (times[fail] > away - 0.4 && times[fail] < back + 1.2) times[fail] = back + 1.6;
        boomAt = times[fail];
        for (let i = fail + 1; i < n; i++) times[i] = boomAt + (i - fail) * 0.7; // gli altri sabotaggi a raffica
      }
    }
    seq = { key: keyOf(target), cards, fail, t: 0, times, revealed: 0, fill: 0, status: 'run', boomAt };
    rowTo(rig.guest ? WAIT_AT : 1, rig.guest ? null : TRIP);
  }

  /** Il botto: lampo, fumo, barca e pirati che volano per aria; e dal galeone parte la rete. */
  function explode() {
    const g = rig.group;
    const here = g.position.clone();
    const fling = (o, power, lift, gravity) => {
      const world = o.getWorldPosition(new THREE.Vector3());
      const quat = o.getWorldQuaternion(new THREE.Quaternion());
      fx.add(o);
      o.position.copy(world);
      o.quaternion.copy(quat);
      const away = world.clone().sub(here).setY(0);
      if (away.lengthSq() < 0.01) away.set(Math.random() - 0.5, 0, Math.random() - 0.5);
      away.normalize();
      const f = { o, g: gravity, v: new THREE.Vector3(away.x * power * (0.6 + Math.random()), lift + Math.random() * 4, away.z * power * (0.6 + Math.random())), spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3) };
      flying.push(f);
      return f;
    };
    // i pirati restano per aria abbastanza a lungo perché la rete li prenda al volo
    for (const p of rig.pirates) { p.userData.row.uReach.value = 0.5; p.userData.row.uLean.value = 0; } // per aria non remano più
    const crew = [...rig.pirates, ...(rig.extra ? [rig.extra] : [])].map((p) => fling(p, 3, 11, 13));
    for (const { o } of rig.oars) fling(o, 12, 13, 26);
    // lo scafo resta dov'è: prende fuoco e affonda piano (vedi effects)
    const hull = rig.boat;
    const hw = hull.getWorldPosition(new THREE.Vector3()), hq = hull.getWorldQuaternion(new THREE.Quaternion());
    fx.add(hull);
    hull.position.copy(hw);
    hull.quaternion.copy(hq);
    wreck = { o: hull, t: 0, y: hw.y, heading: g.rotation.y, emit: 0 };
    if (rig.keg) g.remove(rig.keg);
    for (const [tint, scale, life] of [['#fff4c2', 18, 0.55], ['#ffa63a', 14, 0.9], ['#ff5a1e', 11, 1.2]]) {
      const sp = puff(tint, true);
      sp.position.copy(here).setY(here.y + 2);
      sp.scale.setScalar(1.5);
      fx.add(sp);
      smoke.push({ sp, v: new THREE.Vector3(0, 2, 0), age: 0, life, grow: scale });
    }
    for (let i = 0; i < 5; i++) {
      const sp = puff(i % 2 ? '#2a2727' : '#3a3634', false);
      sp.position.copy(here).add(new THREE.Vector3(Math.random() * 3 - 1.5, 1.5 + Math.random() * 2, Math.random() * 3 - 1.5));
      sp.scale.setScalar(2);
      fx.add(sp);
      smoke.push({ sp, v: new THREE.Vector3(Math.random() * 2 - 1, 3 + Math.random() * 3, Math.random() * 2 - 1), age: -i * 0.05, life: 2.2 + Math.random(), grow: 7 + Math.random() * 4 });
    }
    size.set(LENGTH * 0.75, LENGTH * 0.75); // la schiuma ribolle attorno al relitto

    // la rete da pesca: parte dal galeone come sparata da un cannone, legata a una cima
    const bag = fishingNet();
    bag.position.copy(SHIP);
    const rope = new THREE.Line(new THREE.BufferGeometry().setFromPoints([SHIP, SHIP]), new THREE.LineBasicMaterial({ color: '#d9c9a0' }));
    rope.frustumCulled = false;
    fx.add(bag, rope);
    net = { bag, rope, crew, caught: false, t: 0, at: here.clone().setY(here.y + 2.5) };
    seq.status = 'fail';
    enter('boom');
  }

  function effects(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      if (f.held) continue; // preso dalla rete: lo muove lei
      f.v.y -= f.g * dt;
      f.o.position.addScaledVector(f.v, dt);
      f.o.rotation.x += f.spin.x * dt; f.o.rotation.y += f.spin.y * dt; f.o.rotation.z += f.spin.z * dt;
      if (f.o.position.y < -4) { fx.remove(f.o); flying.splice(i, 1); }
    }
    if (wreck) {
      // il relitto brucia: lingue di fuoco lungo lo scafo e una colonna di fumo nero e denso che sale e si allarga
      // piegata dal vento; intanto si inclina e affonda
      const w = wreck;
      w.t += dt;
      const sunk = THREE.MathUtils.smoothstep(w.t, 3.2, 7.2);
      w.o.position.y = w.y - sunk * 2.6;
      w.o.rotation.z = THREE.MathUtils.smoothstep(w.t, 0.2, 5) * 0.55;
      w.o.rotation.x = Math.sin(w.t * 1.3) * 0.05 + sunk * 0.25;
      w.emit += dt;
      const burning = 1 - THREE.MathUtils.smoothstep(w.t, 5.2, 7);
      while (w.emit > 0.045 && burning > 0.02) {
        w.emit -= 0.045;
        const along = (Math.random() - 0.5) * LENGTH * 0.7;
        const at = new THREE.Vector3(w.o.position.x + Math.cos(w.heading) * along, w.o.position.y + 0.9, w.o.position.z - Math.sin(w.heading) * along);
        if (Math.random() < 0.75 * burning) {
          // fiamma: chiara alla base, arancio più su
          const sp = puff(Math.random() < 0.4 ? '#ffe08a' : Math.random() < 0.6 ? '#ff9a2e' : '#ff5a1e', true);
          sp.position.copy(at);
          fx.add(sp);
          smoke.push({ sp, v: new THREE.Vector3(Math.random() - 0.5, 3.5 + Math.random() * 3, Math.random() - 0.5), age: 0, life: 0.45 + Math.random() * 0.45, grow: 2.6 + Math.random() * 1.6, from: 1.6 });
        }
        if (Math.random() < 0.7) {
          // fumo: nero alla base, grigio scuro in alto; il vento lo porta di lato mentre sale
          const sp = puff(Math.random() < 0.5 ? '#161415' : '#262324', false);
          sp.position.copy(at).setY(at.y + 1.5);
          fx.add(sp);
          smoke.push({ sp, v: new THREE.Vector3(1.6 + Math.random(), 6.5 + Math.random() * 3, -0.9 + Math.random() * 0.6), age: 0, life: 3.4 + Math.random() * 1.6, grow: 8 + Math.random() * 5, from: 2.2, dense: true });
        }
      }
      if (w.t > 7.4) { fx.remove(w.o); wreck = null; }
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const m = smoke[i];
      m.age += dt;
      if (m.age < 0) continue;
      const u = m.age / m.life;
      if (u >= 1) { fx.remove(m.sp); m.sp.material.dispose(); smoke.splice(i, 1); continue; }
      m.sp.position.addScaledVector(m.v, dt);
      const from = m.from || 1.5;
      m.sp.scale.setScalar(from + (m.grow - from) * Math.sqrt(u));
      // il fumo denso resta coprente a lungo e si dirada solo in cima alla colonna
      m.sp.material.opacity = m.sp.material.blending === THREE.AdditiveBlending ? 1 - u * u : (m.dense ? 0.92 : 0.75) * (1 - Math.pow(u, m.dense ? 3 : 2));
    }
    if (net) {
      // 0.2-1.3 s: la rete vola dal galeone al punto del botto lungo una parabola, come un proiettile, e si spiega in volo;
      // 1.3-1.9 s: cala sui pirati e si chiude a sacco; poi la cima la tira a bordo sfiorando l'acqua
      net.t += dt;
      const fly = THREE.MathUtils.clamp((net.t - 0.2) / 1.1, 0, 1);
      const close = THREE.MathUtils.smoothstep(net.t, 1.3, 1.9), back = THREE.MathUtils.smoothstep(net.t, 2.0, 3.7);
      const pos = net.bag.position;
      if (back <= 0) {
        // moto parabolico: avanza a velocità costante, la quota sale e ricade
        pos.lerpVectors(SHIP, net.at, fly);
        pos.y = THREE.MathUtils.lerp(SHIP.y, net.at.y, fly) + 4 * 11 * fly * (1 - fly) - close * 1.5;
      } else {
        pos.lerpVectors(net.at, SHIP, back);
        pos.y = THREE.MathUtils.lerp(net.at.y - 1.5, SHIP.y - 2, back) + Math.sin(back * Math.PI) * 2;
      }
      // in volo gira su sé stessa; chiudendosi si orienta: la bocca del sacco verso il galeone, il fondo dall'altra parte
      if (close <= 0) net.bag.rotation.y += dt * 3.2;
      else {
        let d = Math.atan2(-(pos.z - SHIP.z), pos.x - SHIP.x) - net.bag.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        net.bag.rotation.y += d * Math.min(1, dt * 7);
      }
      net.bag.userData.shape(net.t, THREE.MathUtils.smoothstep(fly, 0.05, 0.75), THREE.MathUtils.smoothstep(fly, 0.8, 1), close);
      net.bag.scale.setScalar(1 - back * 0.6);
      if (!net.caught && net.t > 1.3) { net.caught = true; for (const f of net.crew) { f.held = true; f.off = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 1.4 - 0.7, Math.random() * 2 - 1); } }
      if (net.caught) for (const f of net.crew) {
        // i pirati finiscono tutti insieme nel sacco, e rimpiccioliscono con lui mentre viene tirato su
        // dentro il sacco: un po' oltre la bocca, lungo il suo asse
        const inside = net.bag.localToWorld(TMP3.set(1.9, -1.1, 0));
        f.o.position.lerp(inside.addScaledVector(f.off, 0.55 * (1 - back * 0.6)), Math.min(1, dt * 8));
        f.o.rotation.z += dt * 1.5;
        f.o.scale.setScalar(Math.max(0.05, 1 - back * 0.85));
      }
      net.rope.geometry.setFromPoints([SHIP, pos]);
      if (net.t > 3.75) {
        for (const f of net.crew) { fx.remove(f.o); const i = flying.indexOf(f); if (i >= 0) flying.splice(i, 1); }
        fx.remove(net.bag, net.rope);
        net = null;
      }
    }
  }
  const TMP3 = new THREE.Vector3();

  return {
    object: root,
    set(t) {
      target = t ? { island: t.island, crew: Math.min(5, Math.max(1, t.crew || 2)), cards: t.cards || null, egg: !!t.egg, id: t.id } : null;
      if (!target) doneKey = null;
    },
    /** shake: quanto deve tremare la telecamera adesso (0 = ferma). */
    get shake() { return state === 'boom' ? Math.max(0, 1 - clock / 0.7) : 0; },
    /**
     * A che punto è la spedizione: null se non ce n'è una, altrimenti
     * { island, total, cards (quelle già scoperte), fill 0..1, status: 'wait' | 'run' | 'success' | 'fail' }.
     */
    report() {
      if (!target) return null;
      if (!seq || seq.key !== keyOf(target)) return { island: target.island, total: target.crew, cards: [], fill: 0, status: 'wait' };
      return { island: target.island, total: seq.cards.length, cards: seq.cards.slice(0, seq.revealed), fill: seq.fill, status: seq.status };
    },
    update(t, dt, rough = 1) {
      SHIP.set(ship[0], 6.5, ship[1]); // il galeone può aver cambiato posto (si guarda da un altro lato del tavolo)
      effects(dt);
      if (!models) return; // i modelli stanno ancora arrivando
      clock += dt;
      if (seq && seq.status !== 'wait') {
        // il tempo della scena: le carte si scoprono una alla volta; il medaglione dell'isola si riempie dalla partenza
        seq.t += dt;
        while (seq.revealed < seq.cards.length && seq.t >= seq.times[seq.revealed]) seq.revealed++;
        if (seq.status === 'run') seq.fill = Math.min(1, seq.t / (TRIP + ASHORE + TRIP));
      }

      // ── cosa fare adesso ──
      if (!target && state !== 'home' && state !== 'boom') { goHome(); seq = null; }
      if (state === 'home') {
        if (target && doneKey !== keyOf(target)) { build(target.crew, target.egg); plan(target.island); k = 0; seq = null; enter('wait'); }
      } else if (state === 'wait') {
        if (target.island !== route.island || target.crew !== rig.crew || target.egg !== rig.guest) { build(target.crew, target.egg); plan(target.island); }
        else if (target.cards) begin();
      } else if (state === 'row') {
        leg.t = Math.min(1, leg.t + dt / leg.dur);
        const e = leg.t * leg.t * (3 - 2 * leg.t); // parte e arriva piano
        k = leg.from + (leg.to - leg.from) * e;
        if (seq.boomAt !== null && !rig.guest && seq.t >= seq.boomAt) explode(); // si è scoperto un sabotaggio
        else if (leg.t >= 1) {
          if (leg.to <= 0) { seq.status = 'success'; seq.fill = 1; doneKey = seq.key; goHome(); } // rientrati: è andata bene
          else if (leg.to >= 1) enter('ashore');
          else enter('egg');
        }
      } else if (state === 'ashore') {
        // arrivata: la squadra è a terra e la barca non si vede; poi ricompare e torna al galeone
        const gone = THREE.MathUtils.smoothstep(clock, 0, 0.7) * (1 - THREE.MathUtils.smoothstep(clock, ASHORE - 0.6, ASHORE));
        rig.group.scale.setScalar(Math.max(0.001, 1 - gone));
        size.set((LENGTH / 2 + 0.5) * (1 - gone) + 0.01, (BEAM / 2 + 0.3) * (1 - gone) + 0.01);
        if (clock >= ASHORE) { rig.group.scale.setScalar(1); rowTo(0, TRIP); }
      } else if (state === 'egg') {
        // "aspetta un attimo…": fermi, poi si voltano piano verso poppa, dove c'è lui col barile; e salta tutto
        const turn = THREE.MathUtils.smoothstep(clock, 0.9, 2.9);
        rig.pirates.forEach((p, i) => { p.rotation.y = Math.PI * THREE.MathUtils.smoothstep(turn, i * 0.08, 0.7 + i * 0.08); });
        rig.keg.userData.spark.scale.setScalar(1 + Math.sin(clock * 30) * 0.4 + THREE.MathUtils.smoothstep(clock, 2.6, 3.7) * 2.2);
        if (clock > 3.8) explode();
      } else if (state === 'boom') {
        if (clock > 0.15 && rig) { root.remove(rig.group); rig = null; }
        size.multiplyScalar(Math.max(0, 1 - dt * 0.35));
        if (clock > 4.5 && !flying.length && !net && !wreck && !smoke.length) { doneKey = seq.key; goHome(); }
        return;
      }
      if (!rig) return;

      // ── posizione, galleggiamento, vogata ──
      const rowing = state === 'row';
      at(k, P);
      at(Math.min(1, k + 0.01), D).sub(at(Math.max(0, k - 0.01), TMP));
      if (reverse && rowing) D.negate(); // al ritorno la prua guarda il galeone
      const g = rig.group;
      g.position.set(P.x, waveHeight(P.x, P.y, t, rough) * 0.75 + 0.1, P.y);
      if (rowing || state === 'wait') {
        // la barca si gira con calma quando inverte la rotta
        let d = Math.atan2(-D.y, D.x) - g.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        g.rotation.y += d * Math.min(1, dt * (state === 'wait' ? 10 : 2.5));
      }
      g.rotation.z = Math.sin(t * 1.3) * 0.04 * rough;
      g.rotation.x = Math.sin(t * 1.7 + 1) * 0.05 * rough;
      wake.set(P.x, P.y, Math.cos(g.rotation.y), -Math.sin(g.rotation.y));
      const stroke = t * 3.4;
      for (const { o, s, phase } of rig.oars) {
        const a = stroke - phase;
        // i remi spazzano avanti e indietro e la pala scende in acqua solo nella passata; fermi, restano alzati
        o.rotation.y = rowing ? Math.sin(a) * 0.55 * s : 0.5 * s;
        o.rotation.x = (rowing ? (Math.cos(a) > 0 ? 0.2 : -0.14) : -0.12) * s;
      }
      // la vogata dei pirati, a tempo con i remi: braccia tese in avanti che vanno e vengono, busto che le accompagna.
      // Da fermi restano seduti dritti con le braccia abbassate.
      rig.rowAmount = Math.min(1, Math.max(0, (rig.rowAmount ?? 0) + (rowing ? dt * 3 : -dt * 3)));
      for (const p of rig.pirates) {
        const a = stroke - p.userData.phase;
        p.userData.row.uReach.value = rig.rowAmount * (1.25 + Math.sin(a) * 0.38);
        p.userData.row.uLean.value = rig.rowAmount * (-0.08 - Math.sin(a + 0.5) * 0.3);
      }
    },
  };
}
