// Monta la scena del mare: cielo, acqua, le cinque isole, il galeone, i gabbiani, la luce e la telecamera.
// È il tabellone di gioco: per ora solo lo scenario. In futuro qui arriveranno la scialuppa delle spedizioni,
// gli esiti sulle isole e il Kraken (l'acqua ha già uRough = mare mosso e uBlood = mare rosso).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeKraken } from './kraken.js';
import { dressSail } from './sails.js';
import { RITE_LEAD, makeSeats } from './seats.js';
import { ISLANDS, buildIsland, landingPoint, shoreTexture, viewAngle, viewPoint } from './islands.js';
import { makeRowboat } from './rowboat.js';
import { makeGulls, makeSky } from './sky.js';
import { TABLE, makeTable } from './table.js';
import { makeWater } from './water.js';
import { mergeStatic } from './util.js';
import { waveHeight } from './waves.js';

const HAZE = new THREE.Color('#cdeaf6');
const SUN = new THREE.Vector3(-0.52, 0.7, -0.49).normalize(); // verso il sole: dietro la scena, a sinistra
const FOG = [1e5, 1e6]; // dentro il tavolo niente foschia sull'acqua
const ROOM = new THREE.Color('#0d0f14'); // la penombra della stanza attorno al tavolo
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const GALLEON_GLB = '/assets/models/galleon.glb';
const GALLEON_LENGTH = 25;
const WATERLINE = 0.11; // quanta parte dell'altezza totale del modello (alberi compresi) sta sott'acqua
/** Inquadratura di partenza: inclinazione dalla verticale e rotazione (radianti), e distanza dal centro del tavolo. */
const VIEW = { tilt: 1.0, turn: 0.0, distance: 126 };
const SHIP_AT = [2, -12]; // dove sta il galeone: il centro del tavolo
const SHIP_HEADING = -0.62; // radianti: la prua punta a destra e verso chi guarda, così si vedono le vele

/**
 * Medaglione della spedizione sopra un'isola: un tondo di pergamena con il numero romano.
 * userData.show(fill, result): fill 0..1 lo riempie d'oro dal basso mentre la spedizione è in corso;
 * result 'success' lo fa verde, 'fail' rosso (e resta così per il resto della partita).
 */
function marker(n) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  let shown = '';
  const draw = (fill, result) => {
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 128, 128);
    c.fillStyle = '#10302f';
    c.beginPath(); c.arc(64, 64, 58, 0, 7); c.fill();
    c.save();
    c.beginPath(); c.arc(64, 64, 50, 0, 7); c.clip();
    c.fillStyle = result === 'success' ? '#2f9e68' : result === 'fail' ? '#b02a40' : '#f1dfb4';
    c.fillRect(0, 0, 128, 128);
    if (!result && fill > 0) {
      // l'oro sale dal basso, con il pelo appena ondulato
      const y = 114 - fill * 100;
      c.fillStyle = '#e0a93a';
      c.beginPath(); c.moveTo(0, 128); c.lineTo(0, y);
      for (let x = 0; x <= 128; x += 16) c.lineTo(x, y + Math.sin(x * 0.12 + fill * 40) * 2.5);
      c.lineTo(128, 128); c.fill();
    }
    c.restore();
    c.fillStyle = result ? '#fff4d8' : '#10302f';
    c.font = '62px "Fell SC", Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ROMAN[n - 1], 64, 68);
    tex.needsUpdate = true;
  };
  draw(0, null);
  document.fonts?.load('62px "Fell SC"').then(() => { shown = ''; });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, fog: false }));
  s.scale.setScalar(4.6);
  s.renderOrder = 10;
  s.userData.show = (fill, result) => {
    const key = `${result || ''}|${Math.round((fill || 0) * 80)}`;
    if (key !== shown) { shown = key; draw(fill || 0, result); }
    // un piccolo sobbalzo quando arriva l'esito
    if (result && s.userData.result !== result) s.userData.pop = 1;
    s.userData.result = result;
    s.userData.pop = Math.max(0, (s.userData.pop || 0) - 0.04);
    s.scale.setScalar(4.6 * (1 + Math.sin(s.userData.pop * Math.PI) * 0.35));
  };
  return s;
}

/**
 * Porta il modello del galeone nello stile del gioco: legno più caldo e luminoso, vele di tela crema come quelle
 * dei manifesti (sails.js), la vela maestra petrolio con il logo, e via la vela di civada a prua.
 * I nomi dei pezzi sono quelli (in spagnolo) del modello "Nao Victoria".
 */
function restyleGalleon(model) {
  const nameOf = (o) => `${o.name} ${o.parent?.name || ''}`.toLowerCase();
  const wood = new Map(); // un materiale caldo per ogni materiale originale
  const remove = [];
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!o.isMesh) return;
    const n = nameOf(o);
    o.castShadow = o.receiveShadow = true;
    if (/cebadera/.test(n)) return remove.push(o); // la vela sotto il bompresso
    if (/vela|gavia/.test(n)) return dressSail(o, /grande/.test(n) ? 'main' : 'plain'); // tela dipinta (sails.js)
    if (!wood.has(o.material)) {
      // stessa texture, ma moltiplicata per un colore sopra 1: schiarisce e scalda il legno grigio dell'originale
      const m = new THREE.MeshLambertMaterial({ map: o.material.map, side: THREE.DoubleSide });
      m.color.setRGB(3.4, 2.6, 1.8); // legno chiaro, color miele
      // la texture originale è molto scura: un po' di luce propria con la stessa trama la schiarisce anche in ombra
      m.emissive.set('#c79a62');
      m.emissiveMap = o.material.map;
      m.emissiveIntensity = 1.6;
      wood.set(o.material, m);
    }
    o.material = wood.get(o.material);
  });
  for (const o of remove) o.removeFromParent();
  mergeStatic(model); // quasi duecento pezzi diventano quattro mesh: molto più leggero da disegnare
}

async function useGalleonModel(ship, onFit) {
  // se il file non c'è (o il server risponde con altro) il mare resta senza nave
  const gltf = await new GLTFLoader().loadAsync(GALLEON_GLB).catch(() => null);
  if (!gltf) return;
  const model = gltf.scene;
  let box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  if (size.z > size.x) model.rotation.y = Math.PI / 2; // la nave è lunga lungo z: la giriamo lungo x
  model.scale.setScalar(GALLEON_LENGTH / Math.max(size.x, size.z));
  box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box.min.y + (box.max.y - box.min.y) * WATERLINE;
  const hull = box.getSize(new THREE.Vector3());
  restyleGalleon(model);
  ship.add(model);
  onFit(hull.x / 2 * 0.92, hull.z / 2 * 0.8);
}

/**
 * hooks.canPick(pick) dice se un oggetto è cliccabile da questo schermo, hooks.onPick(pick) viene chiamato al clic.
 * pick = { kind: 'role', id } (pergamena di un giocatore) | { kind: 'rules' } (il libro) | { kind: 'leader' } |
 * { kind: 'island', island } (un'isola, 0-4).
 * hooks.onMission({ total, cards, status } | null) segue le carte della spedizione che si scoprono.
 * hooks.onKrakenEnd(true) avvisa quando il Kraken ha finito (nave a fondo, mare di nuovo calmo); false se si annulla.
 */
export function createSea(canvas, hooks = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // le ombre si ricalcolano un fotogramma sì e uno no (vedi tick): nulla si muove in fretta

  const scene = new THREE.Scene();
  scene.background = ROOM;
  scene.fog = new THREE.Fog(ROOM, 260, 900); // il pavimento si perde nel buio

  // luce: sole caldo che fa le ombre, cielo azzurro che schiarisce le parti in ombra
  const sun = new THREE.DirectionalLight('#fff0d2', 3.1);
  sun.position.copy(SUN).multiplyScalar(140);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 90, bottom: -90, near: 20, far: 360 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, new THREE.HemisphereLight('#d6ecff', '#9a8a60', 2.3));

  const sky = makeSky({ haze: HAZE, sun: SUN }); // non è in scena: serve solo ai suoi colori durante il Kraken
  const water = makeWater({ haze: HAZE, sun: SUN, fog: FOG });
  const gulls = makeGulls();
  scene.add(water, makeTable()); // niente cielo né gabbiani: il mare sta dentro il tavolo di cristallo

  const crowns = [];
  const islandObjects = [];
  const markers = [];
  let results = []; // esiti delle spedizioni già chiuse: ['success', 'fail', null, …]
  let told = '';
  for (const isl of ISLANDS) {
    const island = buildIsland(isl);
    island.userData.pick = { kind: 'island', island: isl.mission - 1 };
    islandObjects.push(island);
    crowns.push(...island.userData.palms);
    const m = marker(isl.mission);
    m.position.set(0, island.userData.top + 2.6, 0);
    island.add(m);
    markers.push(m);
    scene.add(island);
  }

  const U = water.material.uniforms;
  const ship = new THREE.Group(); // vuoto finché non arriva il modello: niente nave provvisoria
  ship.userData.flags = [];
  ship.rotation.order = 'YXZ';
  scene.add(ship);
  useGalleonModel(ship, (halfLen, halfWid) => U.uShipSize.value.set(halfLen, halfWid));

  // la scialuppa delle spedizioni: parte dal fianco del galeone verso l'isola della spedizione
  // dove sono nave e scialuppa dipende da che lato del tavolo si guarda: li sistema applyView (più sotto)
  let quarter = 0;
  const shipAt = [...SHIP_AT];
  let heading = SHIP_HEADING;
  const boatStart = [0, 0];
  const rowboat = makeRowboat({
    start: boatStart,
    ship: shipAt,
    landing: (i, clear) => landingPoint(ISLANDS[i], boatStart, clear, quarter),
    wake: U.uBoat.value,
    size: U.uBoatSize.value,
  });
  scene.add(rowboat.object);

  // le postazioni dei giocatori sul bordo del tavolo
  const seats = makeSeats();
  scene.add(seats.object);

  // il Kraken aspetta sott'acqua attorno al galeone
  const kraken = makeKraken();
  kraken.scale.setScalar(0.8); // proporzionato al galeone
  scene.add(kraken);
  const calm = { haze: HAZE.clone(), zenith: sky.material.uniforms.uZenith.value.clone(), sun: sun.intensity };
  const doom = { haze: new THREE.Color('#4a1f2c'), zenith: new THREE.Color('#1c1026') };
  let krakenAt = null; // istante (tempo della scena) in cui è cominciato l'attacco
  let krakenOver = false;
  let gloom = 0, gloomTo = 0;
  let omen = null; // la visione del Veggente in corso: { at }
  U.uShipSize.value.set(0.01, 0.01); // niente schiuma né ombra finché la nave non c'è

  // telecamera: dall'alto e di tre quarti, come chi guarda un tavolo; si può girare e avvicinare trascinando
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 2000);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(TABLE.cx, 0, 9); // più vicino del centro: il tavolo sale nello schermo e il lato vicino (il mio posto) resta in vista // appena più vicino del centro: il mio posto, sul lato vicino, resta ben in vista
  controls.enablePan = false;
  // sul telefono un dito solo serve a toccare gli oggetti: la visuale si gira (e si avvicina) con due dita
  controls.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE };
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.5;
  controls.minPolarAngle = 0.2;
  controls.maxPolarAngle = 1.3;
  controls.minDistance = 45;

  const homeTarget = controls.target.clone(); // l'inquadratura di partenza, per il tasto che la ripristina
  const home = new THREE.Vector3();
  let homing = 0; // > 0 mentre la telecamera sta tornando all'inquadratura di partenza
  let moved = false; // chi guarda ha girato o avvicinato la visuale
  controls.addEventListener('start', () => { moved = true; });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // distanza che tiene in vista tutto il tavolo; su schermi stretti (telefono in verticale) ci si allontana
    const dist = VIEW.distance * Math.max(1, 1.9 / camera.aspect);
    controls.maxDistance = dist * 1.5;
    if (!moved) {
      // finché chi guarda non ha spostato la visuale la si rimette a posto a ogni cambio di formato: così girando
      // il telefono da verticale a orizzontale il tavolo torna a riempire lo schermo
      // di tre quarti dall'alto, come chi sta seduto al tavolo
      camera.position.setFromSphericalCoords(dist, VIEW.tilt, VIEW.turn).add(controls.target);
    }
    home.setFromSphericalCoords(dist, VIEW.tilt, VIEW.turn).add(homeTarget);
    // l'inquadratura di partenza, salvata anche nei comandi: controls.reset() ci torna azzerando ogni gesto rimasto a metà
    controls.target0.copy(homeTarget);
    controls.position0.copy(home);
    controls.zoom0 = 1;
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const clock = new THREE.Clock();
  let frame = 0;
  let rough = 1;
  let last = 0;
  const jolt = new THREE.Vector3();
  let last0 = 0;
  let ticks = 0;
  const fwd = new THREE.Vector2(), side = new THREE.Vector2();

  /**
   * Gira la mappa per chi guarda dal lato q del tavolo (vedi islands.js): isole, bassifondi, galeone, Kraken e
   * punto di partenza della scialuppa. Il tavolo e la telecamera restano fermi.
   */
  function applyView(q) {
    quarter = q;
    islandObjects.forEach((island, i) => {
      const p = viewPoint(ISLANDS[i].at, q);
      island.position.set(p[0], 0, p[1]);
      island.rotation.y = viewAngle(q);
    });
    U.uShoreMap.value.dispose();
    U.uShoreMap.value = shoreTexture(TABLE, q);
    [shipAt[0], shipAt[1]] = viewPoint(SHIP_AT, q);
    heading = SHIP_HEADING + viewAngle(q);
    fwd.set(Math.cos(heading), -Math.sin(heading));
    side.set(Math.sin(heading), Math.cos(heading));
    boatStart[0] = shipAt[0] + side.x * 5.5;
    boatStart[1] = shipAt[1] + side.y * 5.5;
    ship.position.x = shipAt[0];
    ship.position.z = shipAt[1];
    kraken.position.set(shipAt[0], 0, shipAt[1]);
    U.uShip.value.set(shipAt[0], shipAt[1], fwd.x, fwd.y);
  }
  applyView(0);

  function tick() {
    frame = requestAnimationFrame(tick);
    const t = clock.getElapsedTime();
    U.uTime.value = t;
    sky.material.uniforms.uTime.value = t;

    // il galeone galleggia: quota media dell'acqua sotto lo scafo, beccheggio e rollio dalle differenze
    const hAt = (a, b) => waveHeight(shipAt[0] + fwd.x * a + side.x * b, shipAt[1] + fwd.y * a + side.y * b, t, rough);
    const bow = hAt(8, 0), stern = hAt(-8, 0), port = hAt(0, -3), star = hAt(0, 3);
    ship.position.y = (bow + stern + port + star) / 4 * 0.7 - 0.1;
    ship.rotation.set((star - port) / 5 * 0.45 + Math.sin(t * 0.5) * 0.012, heading, (bow - stern) / 12 * 0.45);

    // ── il Kraken: mare rosso e mosso, i tentacoli salgono, stringono la nave e la portano a fondo ──
    const k = krakenAt === null ? -1 : t - krakenAt;
    const ramp = (a, b) => THREE.MathUtils.smoothstep(k, a, b);
    // dopo che la nave è sparita (17 s) il mare torna calmo e azzurro, e si annuncia la vittoria del Culto
    const calmAgain = ramp(18, 23);
    const blood = ramp(0, 4) * (1 - calmAgain);
    const rise = ramp(2.5, 7.5), grab = ramp(7, 10.5), drag = ramp(10.5, 17);
    U.uBlood.value = blood;
    // la visione del Veggente: il mare si alza di colpo (ma resta azzurro), gli occhi si aprono e svaniscono, poi torna calmo
    let surge = 0;
    if (omen) {
      const v = t - omen.at;
      surge = THREE.MathUtils.smoothstep(v, 0, 0.45) * (1 - THREE.MathUtils.smoothstep(v, 2.5, 3.6)) * 1.5;
      U.uMagic.value = THREE.MathUtils.smoothstep(v, 0, 0.5) * (1 - THREE.MathUtils.smoothstep(v, 2.9, 4.0));
      if (v > 4.1) { U.uMagic.value = 0; omen = null; }
    }
    U.uRough.value = rough = 1 + Math.max(1.5 * blood, surge);
    HAZE.copy(calm.haze).lerp(doom.haze, blood * 0.85);
    sky.material.uniforms.uZenith.value.copy(calm.zenith).lerp(doom.zenith, blood * 0.9);
    // il colpo della Lama Nera: mare nero e luce che cala
    gloom += (gloomTo - gloom) * 0.03; // a ogni fotogramma un passo verso la meta: un paio di secondi in tutto
    U.uGloom.value = gloom;
    sun.intensity = calm.sun * (1 - 0.55 * blood) * (1 - 0.6 * gloom);
    // nave e Kraken scendono insieme, della stessa quantità: i tentacoli la tengono stretta fino in fondo
    const sink = drag * drag * 46;
    kraken.userData.update(t, rise, grab, sink / kraken.scale.x);
    if (k > 0) {
      ship.position.y -= sink + grab * 0.7;
      // si inclina su un fianco e alza la prua mentre va giù, senza ribaltarsi (pezzi fuori dall'acqua)
      ship.rotation.x += grab * 0.16 + drag * 0.3 + Math.sin(t * 2.3) * 0.04 * grab * (1 - drag);
      ship.rotation.z += drag * 0.32 + Math.sin(t * 1.9) * 0.03 * grab * (1 - drag);
    }
    const over = k > 23.5; // tutto finito: mare calmo, nave sul fondo
    if (over !== krakenOver) { krakenOver = over; hooks.onKrakenEnd?.(over); }
    ship.visible = sink < 44;

    for (const [i, f] of ship.userData.flags.entries()) f.rotation.y = Math.sin(t * 3.1 + i) * 0.35 + 0.2;
    for (const c of crowns) {
      c.rotation.z = Math.sin(t * 0.9 + c.userData.phase) * 0.05;
      c.rotation.x = Math.cos(t * 0.7 + c.userData.phase) * 0.04;
    }
    renderer.shadowMap.needsUpdate = (ticks++ & 1) === 0;
    const dt = Math.min(0.1, t - last);
    rowboat.update(t, dt, rough);
    seats.update(t, dt, camera);
    // medaglioni delle isole: quello della spedizione in corso segue la scena, gli altri mostrano l'esito già noto
    const live = rowboat.report();
    markers.forEach((m, i) => {
      if (live && live.island === i) m.userData.show(live.fill, live.status === 'success' || live.status === 'fail' ? live.status : null);
      else m.userData.show(0, results[i] || null);
    });
    // le carte scoperte fin qui, per i medaglioni in alto nello schermo (Sea.jsx)
    const tell = live ? `${live.island}|${live.total}|${live.cards.join('')}|${live.status}` : '';
    if (tell !== told) { told = tell; hooks.onMission?.(live ? { total: live.total, cards: live.cards, status: live.status } : null); }
    last = t;
    if (homing > 0) {
      // ritorno morbido all'inquadratura di partenza
      // i comandi restano spenti durante il ritorno (niente inerzia o dita rimaste appese a contrastarlo); alla fine
      // si riparte da zero con controls.reset()
      camera.position.lerp(home, 0.14);
      controls.target.lerp(homeTarget, 0.14);
      camera.lookAt(controls.target);
      if (camera.position.distanceTo(home) < 0.05 || t - last0 > homing) { controls.reset(); controls.enabled = true; homing = 0; }
    } else controls.update();
    // il botto della scialuppa fa tremare la telecamera per un attimo (solo l'immagine: la visuale non si sposta)
    const shake = rowboat.shake;
    if (shake > 0) camera.position.add(jolt.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(shake * 2.2));
    renderer.render(scene, camera);
    if (shake > 0) camera.position.sub(jolt);
  }
  tick();

  // ── clic sugli oggetti del tavolo (pergamene, libro): un tocco senza trascinare ──
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const glassPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TABLE.top);
  let hovered = null;
  let downAt = null;
  const pickAt = (e) => {
    const box = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    for (const hit of ray.intersectObjects([...seats.pickables, ...islandObjects], true)) {
      for (let o = hit.object; o; o = o.parent) {
        if (o.userData.pick) return hooks.canPick?.(o.userData.pick) === false ? null : o;
      }
    }
    return null;
  };
  const onMove = (e) => {
    const o = e.buttons ? null : pickAt(e);
    if (o === hovered) return;
    hovered?.scale.setScalar(1);
    hovered = o;
    hovered?.scale.setScalar(1.12); // l'oggetto sotto il puntatore si solleva appena
    canvas.style.cursor = hovered ? 'pointer' : '';
  };
  const onDown = (e) => { downAt = [e.clientX, e.clientY]; };
  const onUp = (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
    const o = pickAt(e);
    if (o) return hooks.onPick?.(o.userData.pick);
    // nessun oggetto cliccabile: se il tocco cade sulla postazione di un altro pirata, compare per un attimo il suo nome
    const hit = ray.ray.intersectPlane(glassPlane, new THREE.Vector3());
    if (hit) seats.popName(hit);
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);

  return {
    /** Esiti delle spedizioni già chiuse, una per isola: 'success' | 'fail' | null. */
    setResults(list) { results = list || []; },
    /** La spedizione in corso: { island: 0-4, crew, cards, egg } (vedi rowboat.js), oppure null se non ce n'è. */
    expedition(e) { rowboat.set(e); },
    /** Il colpo della Lama Nera: spec = { by, target } oppure null (vedi seats.js: strike). Il mare si fa nero. */
    strike(spec) { gloomTo = spec ? 1 : 0; seats.strike(spec); },
    /** La visione del Veggente delle Maree, per tutti: il mare si alza e brilla di azzurro (l'occhio a tutto schermo è in Sea.jsx). */
    omen() {
      omen = { at: clock.getElapsedTime() };
    },
    /** Ciò che chi guarda ha scoperto sugli altri (seats.js: setLore). */
    setLore(spec, animate, delay) { seats.lore(spec, animate, delay); },
    /** Riporta la visuale all'inquadratura di partenza, con un movimento morbido. */
    resetView() { homing = 1.2; last0 = clock.getElapsedTime(); moved = false; controls.enabled = false; },
    /** Chi siede al tavolo: { players: [{id, name}], meId, leaderId } (vedi seats.js). */
    setSeats(data) {
      seats.set(data);
      if (seats.quarter !== quarter) applyView(seats.quarter); // chi guarda siede su un altro lato: la mappa ruota
    },
    /** Scatena (true) o annulla (false) l'attacco del Kraken: è il finale quando vince il Culto. */
    kraken(on) {
      // prima il rituale: le pergamene dei Cultisti si alzano e si aprono; quando cominciano a bruciare parte l'attacco
      if (on && krakenAt === null) krakenAt = clock.getElapsedTime() + (seats.ritual(true) ? RITE_LEAD : 0);
      if (!on) { krakenAt = null; seats.ritual(false); }
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      controls.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); }
      });
      renderer.dispose();
    },
  };
}
