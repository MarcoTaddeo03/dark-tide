// Le postazioni dei giocatori, a cavallo tra il bordo di legno e la lastra di vetro. Poche cose per posto:
// la pergamena a doppio rotolo (la carta del ruolo: la può aprire solo lui, dal suo schermo), il segnaposto
// piegato col nome, il libro delle regole, una candela e al massimo un altro oggetto, disposti in modo diverso
// da un posto all'altro. La pergamena più grande coi pomelli d'oro è quella del Capospedizione e passa di posto in posto.
import * as THREE from 'three';
import { makeBook, makeCandle, makeCoins, makeDoubleScroll, makeMat, makeNameCard, makePistol, makeSack, makeTeamBanner } from './props.js';
import { tableSeats } from '../shared/seating.js';
import { TABLE } from './table.js';
import { TINT, makeNote, makeRoute } from './visions.js';
import { rng } from './util.js';

const REACH = 0.7; // quanta parte di ogni lato è usata dai posti (si resta lontani dagli angoli)

/**
 * Dove siede ciascuno, visto da chi occupa il posto me (-1 = il tavolo di base, visto dal lato vicino).
 * Il tavolo è lo stesso per tutti: chi guarda vede il proprio lato davanti a sé, e gli altri lati ruotati di
 * conseguenza (quarter = di quanti quarti di giro: lo stesso numero con cui ruota la mappa, vedi islands.js).
 * Unica licenza: sul proprio lato chi guarda sta sempre al centro, e i vicini di lato gli stanno ai fianchi alla
 * distanza normale, nello stesso ordine (i più lontani possono uscire dallo schermo). → { quarter, spots: [{ x, z, turn, scale }] } (turn: il "davanti" del posto guarda fuori).
 */
function layout(n, me) {
  const { cx, cz, hx, hz } = TABLE;
  const seats = tableSeats(n);
  const mine = me >= 0 ? seats[me] : null;
  const quarter = mine ? mine.c : 0;
  const spots = seats.map(({ c, j, k }) => {
    // posizione lungo il lato, da -1 a 1 nel verso di giro
    let w = ((j + 0.5) / k) * 2 - 1;
    const side = (c - quarter + 4) % 4; // su che lato dello schermo finisce
    let along = w * REACH * (side % 2 ? hz : hx);
    // sul lato di chi guarda: lui al centro, i vicini ai suoi fianchi alla distanza normale tra due posti, senza
    // stringerli; se lui è in fondo alla fila, quelli più lontani finiscono verso l'angolo del tavolo o fuori schermo
    if (mine && c === mine.c) along = (j - mine.j) * Math.max(36, (2 * REACH * hx) / k);
    const at = [[cx + along, cz + hz, 0], [cx + hx, cz - along, Math.PI / 2], [cx - along, cz - hz, Math.PI], [cx - hx, cz + along, -Math.PI / 2]][side];
    return { x: at[0], z: at[1], turn: at[2], side, along, scale: 1 };
  });
  // dove i posti sono fitti (tre su un lato corto) le cose si rimpiccioliscono un po'
  for (const a of spots) for (const b of spots) {
    if (a !== b && a.side === b.side) a.scale = Math.min(a.scale, Math.max(0.7, Math.abs(a.along - b.along) / 27));
  }
  return { quarter, spots };
}

function hashOf(str) {
  let h = 7;
  for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) % 2147483647;
  return h;
}

/** Scritta col nome che sale e svanisce, come i numeri dei danni nei videogiochi: sempre della stessa grandezza a schermo. */
function nameLabel(name) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const c = cv.getContext('2d');
  c.font = '84px "Fell SC", Georgia, serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = 14;
  c.strokeStyle = '#1b120a';
  c.strokeText(name, 256, 66, 480);
  c.fillStyle = '#ffe9b0';
  c.fillText(name, 256, 66, 480);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false, transparent: true }));
  s.renderOrder = 30;
  // parte invisibile: con sizeAttenuation spento la scala 1 vorrebbe dire "grande quanto lo schermo", e per un
  // fotogramma (prima che update la sistemi) il nome lampeggerebbe enorme in primo piano
  s.scale.set(0, 0, 1);
  return s;
}

/** Secondi tra l'inizio del rituale e il momento in cui le pergamene cominciano a bruciare (lì parte il Kraken). */
export const RITE_LEAD = 3.2;
const OPEN_AT = 1.7;   // a questo punto la pergamena, ormai in aria e in piedi, comincia a srotolarsi
const RITE_BURN = 3.8; // quanto ci mette una pergamena a consumarsi
const ROLL = 0.85; // raggio di un rotolo della pergamena chiusa (props.js: makeDoubleScroll)
const SHEET_W = 8.5, SHEET_H = 6.6; // largo quanto la pergamena chiusa; l'altezza è quanto si srotola

let auraTex;
/** Alone rosso, maligno, attorno alla pergamena che si rivela. */
function aura() {
  if (!auraTex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,70,60,.95)');
    g.addColorStop(0.35, 'rgba(210,20,40,.5)');
    g.addColorStop(0.7, 'rgba(120,0,30,.18)');
    g.addColorStop(1, 'rgba(80,0,20,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    auraTex = new THREE.CanvasTexture(cv);
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: auraTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, transparent: true }));
  sp.renderOrder = 6;
  return sp;
}

let sigilTex;
/**
 * L'emblema del Kraken, come sulle vele: testa a punta con due occhi obliqui e otto tentacoli che si arricciano
 * ai lati e in basso. Disegnato una volta su canvas; lo shader ne usa solo la sagoma (canale alfa).
 */
function krakenSigil() {
  if (sigilTex) return sigilTex;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 400; // stesse proporzioni del foglio
  const c = cv.getContext('2d');
  c.fillStyle = c.strokeStyle = '#000';
  c.lineCap = c.lineJoin = 'round';
  // tentacoli: quattro per lato, speculari; ognuno finisce in un ricciolo
  const arms = [
    [[270, 240], [276, 292, 304, 318, 290, 350], [280, 372, 252, 364, 262, 344], 15],
    [[292, 236], [330, 272, 372, 292, 384, 332], [390, 366, 350, 374, 350, 346], 15],
    [[308, 222], [366, 224, 420, 244, 442, 284], [456, 316, 426, 330, 416, 306], 14],
    [[314, 196], [376, 180, 436, 168, 466, 130], [482, 104, 454, 90, 444, 114], 13],
  ];
  for (const mirror of [1, -1]) for (const [from, c1, c2, w] of arms) {
    const X = (x) => 256 + mirror * (x - 256);
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(X(from[0]), from[1]);
    c.bezierCurveTo(X(c1[0]), c1[1], X(c1[2]), c1[3], X(c1[4]), c1[5]);
    c.bezierCurveTo(X(c2[0]), c2[1], X(c2[2]), c2[3], X(c2[4]), c2[5]);
    c.stroke();
  }
  // mantello a punta e testa
  c.beginPath();
  c.moveTo(256, 30);
  c.bezierCurveTo(300, 70, 338, 130, 330, 190);
  c.bezierCurveTo(336, 232, 300, 256, 256, 256);
  c.bezierCurveTo(212, 256, 176, 232, 182, 190);
  c.bezierCurveTo(174, 130, 212, 70, 256, 30);
  c.fill();
  // occhi obliqui e una tacca sulla fronte, scavati nella sagoma
  c.globalCompositeOperation = 'destination-out';
  for (const m of [1, -1]) {
    c.beginPath();
    c.moveTo(256 + m * 16, 204); c.lineTo(256 + m * 56, 184); c.lineTo(256 + m * 50, 216); c.lineTo(256 + m * 22, 222);
    c.closePath();
    c.fill();
  }
  c.beginPath(); c.moveTo(256, 92); c.lineTo(268, 140); c.lineTo(256, 160); c.lineTo(244, 140); c.closePath(); c.fill();
  sigilTex = new THREE.CanvasTexture(cv);
  sigilTex.anisotropy = 4;
  return sigilTex;
}

/**
 * La pergamena aperta a mezz'aria: un foglio in piedi (piano x-y, la faccia verso +z) con l'emblema del Kraken.
 * uTop e uBottom la srotolano dal centro, in su e in giù, attorno all'asse x che è quello della pergamena chiusa;
 * uBurn la consuma da un angolo: bordo di brace, poi carta carbonizzata, poi niente.
 */
function ritualSheet() {
  // uEmber = colore del bordo che consuma (brace per il Kraken, bianco spettrale per la Lama Nera); uMark = quanto si vede l'emblema
  const uniforms = { uTop: { value: 0 }, uBottom: { value: 0 }, uBurn: { value: 0 }, uTime: { value: 0 }, uSigil: { value: krakenSigil() }, uEmber: { value: new THREE.Color(1.0, 0.42, 0.08) }, uMark: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    // la carta non è una lastra: finché si srotola fa pancia tra i due rotoli, e poi continua a ondeggiare appena
    vertexShader: /* glsl */ `
      uniform float uTop, uBottom, uTime; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float lo = 0.5 - uBottom * 0.5, hi = 0.5 + uTop * 0.5;
        float along = clamp((uv.y - lo) / max(1e-3, hi - lo), 0.0, 1.0);
        float slack = 1.0 - min(uTop, uBottom);
        p.z += sin(along * 3.1416) * (0.9 * slack + 0.12) + sin(uv.x * 5.0 + uTime * 2.6 + uv.y * 3.0) * 0.07;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTop, uBottom, uBurn, uTime, uMark; uniform vec3 uEmber; uniform sampler2D uSigil; varying vec2 vUv;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        if (vUv.y - 0.5 > uTop * 0.5 || 0.5 - vUv.y > uBottom * 0.5) discard; // non ancora srotolato
        float n = noise(vUv * 7.0) * 0.6 + noise(vUv * 19.0) * 0.4;
        // la corrosione avanza dall'angolo in basso a destra, con il fronte frastagliato
        float d = distance(vUv, vec2(1.0, 0.0)) / 1.414 + (n - 0.5) * 0.3;
        float front = uBurn * 1.45 - 0.2;
        if (d < front) discard;
        // pergamena, più scura ai bordi, con l'emblema del Kraken dipinto a inchiostro rosso che pulsa
        vec3 col = mix(vec3(0.93, 0.83, 0.64), vec3(0.72, 0.56, 0.36), smoothstep(0.25, 0.75, length((vUv - 0.5) * 2.0)) + (n - 0.5) * 0.25);
        float sig = texture2D(uSigil, vUv).a * (0.85 + 0.15 * n) * uMark;
        col = mix(col, vec3(0.58, 0.05, 0.1) * (1.0 + 0.45 * sin(uTime * 5.0)), sig);
        // vicino al fronte: carta annerita, e proprio sul bordo la brace
        col = mix(col, vec3(0.05, 0.03, 0.03), smoothstep(front + 0.2, front + 0.03, d));
        col += uEmber * smoothstep(front + 0.05, front, d) * (0.7 + 0.3 * sin(uTime * 18.0 + n * 20.0));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const g = new THREE.Group();
  const page = new THREE.Mesh(new THREE.PlaneGeometry(SHEET_W, SHEET_H, 6, 28), mat);
  // i due rotoli: grossi come nella pergamena chiusa, con i pomelli di legno alle estremità; srotolandosi si
  // assottigliano perché la carta esce
  const rods = [1, -1].map((side) => {
    const rod = new THREE.Group();
    const paper = new THREE.MeshBasicMaterial({ color: '#e2c48c' }), wood = new THREE.MeshBasicMaterial({ color: '#5a371f' });
    rod.add(new THREE.Mesh(new THREE.CylinderGeometry(ROLL, ROLL, SHEET_W + 0.1, 10).rotateZ(Math.PI / 2), paper));
    for (const end of [1, -1]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.46, 7, 5), wood);
      knob.scale.x = 1.4;
      knob.position.x = end * (SHEET_W / 2 + 0.75);
      rod.add(knob);
    }
    rod.userData = { side, paper, wood };
    g.add(rod);
    return rod;
  });
  g.add(page);
  g.traverse((o) => { o.renderOrder = 3; });
  g.userData = { uniforms, rods };
  return g;
}

/** Spegne una postazione: tutto in scala di grigi e più scuro, candele spente. I materiali vengono copiati, non toccati. */
function greyOut(group) {
  const done = new Map();
  group.traverse((o) => {
    if (o.isSprite || o.userData.isFlame) { o.visible = false; return; }
    if (!o.isMesh || !o.material.color) return;
    if (!done.has(o.material)) {
      const m = o.material.clone();
      const hsl = m.color.getHSL({});
      // con una texture (cartellino, copertina del libro) il colore la moltiplica: grigio medio; senza, il grigio del suo tono
      m.color.setHSL(0, 0, m.map ? 0.42 : 0.18 + hsl.l * 0.4);
      done.set(o.material, m);
    }
    o.material = done.get(o.material);
  });
}

let darkTex;
/** L'alone della Lama Nera: un cuore nero come fumo, orlato di bianco. */
function darkHalo() {
  if (!darkTex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,.3)'); // al centro lascia vedere la pergamena
    g.addColorStop(0.45, 'rgba(0,0,0,.72)');
    g.addColorStop(0.62, 'rgba(255,255,255,.75)');
    g.addColorStop(0.78, 'rgba(255,255,255,.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    darkTex = new THREE.CanvasTexture(cv);
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: darkTex, depthWrite: false, depthTest: false, fog: false, transparent: true }));
  sp.renderOrder = 1.5; // dietro la pergamena, davanti al tavolo
  return sp;
}

/** Alone luminoso di un colore qualsiasi (uno sprite additivo, sempre sopra). */
function halo(color) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 6, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,.9)');
  g.addColorStop(0.4, 'rgba(255,255,255,.4)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, transparent: true }));
  sp.renderOrder = 6;
  return sp;
}

export function makeSeats() {
  const root = new THREE.Group();
  const flames = [];
  let seats = new Map(); // id del giocatore → { group, spot }
  let signature = '';
  let meId = null;

  // la pergamena del Capospedizione: una sola, viaggia da un posto all'altro
  const leader = makeDoubleScroll(rng(99), { length: 13, radius: 1.25, gold: true });
  leader.visible = false;
  leader.userData.pick = { kind: 'leader' };
  leader.traverse((o) => { o.renderOrder = 2; });
  root.add(leader);
  // ── ciò che chi guarda ha scoperto nel rito d'apertura: bigliettini coi nomi sul legno davanti a lui ──
  const loreGroup = new THREE.Group();
  root.add(loreGroup);
  let loreKey = '';
  const reveals = []; // rivelazioni in corso: { t, kind, targets, notes, routes }
  const AURA = { cult: '#ff3a30', seer: '#ff3a30', chart: '#ffd27a' }; // il Veggente vede il Culto: rosso anche per lui

  /** Fa comparire sopra un posto, per un attimo, il nome di chi ci siede (come toccandolo). */
  function showName(seat) {
    const c = new THREE.Vector3(0, 0, -3).applyAxisAngle(new THREE.Vector3(0, 1, 0), seat.spot.turn);
    const old = labels.findIndex((l) => l.seat === seat);
    if (old >= 0) { root.remove(labels[old].sprite); labels.splice(old, 1); }
    const sprite = nameLabel(seat.name);
    root.add(sprite);
    labels.push({ sprite, seat, base: new THREE.Vector3(seat.spot.x + c.x, TABLE.top + 5, seat.spot.z + c.z), age: 0 });
  }

  /**
   * spec = { kind: 'cult' | 'seer' | 'chart', people: [{ id, name }] } oppure null. Stende i bigliettini davanti a chi guarda.
   * Con animate va in scena la rivelazione: le pergamene di quei pirati si accendono e si sollevano un poco (o, per il
   * Cartografo, una rotta tratteggiata corre fino a loro), compare il loro nome, e i bigliettini si materializzano.
   * delay = secondi d'attesa prima di cominciare (il Veggente aspetta che passi la visione sul mare).
   */
  function setLore(spec, animate = false, delay = 0) {
    const key = spec ? `${spec.id || ''}|${meId}|${spec.kind}|${spec.people.map((p) => p.id).join()}` : '';
    if (key === loreKey) return;
    loreKey = key;
    loreGroup.clear();
    for (const r of reveals) endReveal(r);
    reveals.length = 0;
    // chi guarda: il suo posto; il tavolo (che non ha un posto) fa come se sedesse al centro del lato vicino
    const mine = seats.get(meId) || (meId === null ? { spot: { x: TABLE.cx, z: TABLE.cz + TABLE.hz } } : null);
    if (!spec || !mine || !spec.people.length) return;
    const n = spec.people.length;
    const notes = spec.people.map((p, i) => {
      const note = makeNote(p.name, TINT[spec.kind], spec.kind === 'chart');
      // sul legno davanti a me, sotto il segnaposto: in fila, appena storti
      note.position.set(mine.spot.x + (i - (n - 1) / 2) * 7, TABLE.top + 0.09, mine.spot.z + 7.2);
      note.rotation.y = ((i * 37) % 7 - 3) * 0.035;
      note.userData.uniforms.uShow.value = animate ? 0 : 1;
      loreGroup.add(note);
      return note;
    });
    if (!animate) return;
    const targets = spec.people.map((p) => seats.get(p.id)).filter(Boolean).map((seat) => {
      const glow = aura();
      glow.material.color.set(AURA[spec.kind]);
      glow.visible = false;
      root.add(glow);
      const from = new THREE.Vector3(mine.spot.x, 0, mine.spot.z - 9), to = seat.role.getWorldPosition(new THREE.Vector3());
      const route = spec.kind === 'chart' ? makeRoute(from, to, TABLE.top + 0.08) : null;
      if (route) loreGroup.add(route);
      return { seat, glow, route, home: seat.role.position.y, at: seat.role.getWorldPosition(new THREE.Vector3()), named: false };
    });
    reveals.push({ t: -delay, kind: spec.kind, targets, notes });
  }
  function endReveal(r) {
    for (const g of r.targets) { root.remove(g.glow); g.seat.role.position.y = g.home; if (g.route) loreGroup.remove(g.route); }
    for (const note of r.notes) note.userData.uniforms.uShow.value = 1;
  }

  // alone azzurro attorno alla mia pergamena: "toccami" (all'inizio, finché non la si è aperta)
  let hintOn = false;
  const hintGlow = halo('#49c4ff');
  hintGlow.visible = false;
  root.add(hintGlow);

  let strikeKey = '', hover = null; // il colpo della Lama Nera: la pergamena sospesa di chi colpisce

  let wanted = { team: null, kit: null }, extrasKey = '';
  const extras = new THREE.Group(); // nastri della squadra e corredo della spedizione: si rifanno quando cambiano
  root.add(extras);
  const drops = []; // oggetti appena comparsi: { o, t } (un piccolo salto d'ingresso)

  /** Mette sul tavolo ciò che la partita chiede adesso: i nastri coi nomi della squadra proposta, o il corredo di chi parte. */
  function dress() {
    const { team, kit } = wanted;
    const key = JSON.stringify([team, kit && [kit.round, kit.ids, kit.played]]);
    if (key === extrasKey) return;
    const before = extrasKey;
    extrasKey = key;
    extras.clear();
    drops.length = 0;
    const lead = team && seats.get(team.leaderId);
    if (lead) {
      // i nastri partono dalla pergamena del Capospedizione e si aprono a ventaglio verso il centro del tavolo
      const from = leaderSpot(lead).pos;
      const n = team.names.length;
      team.names.forEach((name, i) => {
        const b = makeTeamBanner(name);
        b.position.copy(from).setY(TABLE.top + 0.07);
        b.rotation.y = lead.spot.turn + (i - (n - 1) / 2) * 0.44;
        b.traverse((o) => { o.renderOrder = 2; });
        extras.add(b);
        // compare con un piccolo salto solo il nastro appena aggiunto (l'ultimo), non quelli già stesi
        if (!before.includes(JSON.stringify(name)) || i === n - 1) drops.push({ o: b, t: 0 });
      });
    }
    if (kit) {
      const r = rng(kit.round * 31 + 5);
      for (const id of kit.ids) {
        const seat = seats.get(id);
        if (!seat) continue;
        const g = new THREE.Group();
        g.position.copy(seat.group.position);
        g.rotation.y = seat.spot.turn;
        g.scale.setScalar(seat.spot.scale);
        // la paga: tante monete quanto il numero della spedizione; alla quinta, un sacchetto
        const pay = kit.round === 4 ? makeSack() : makeCoins(r, kit.round + 1, true);
        pay.position.set(-4.2, 0, -12.4);
        g.add(pay);
        // la piccola pergamena: la carta da giocare; sparisce dal posto quando è stata giocata
        if (!kit.played.includes(id)) {
          const card = makeDoubleScroll(r, { length: 3.8, radius: 0.42 });
          card.position.set(3.8, 0, -12.2);
          card.rotation.y = r(-0.4, 0.4);
          g.add(card);
        }
        g.traverse((o) => { o.renderOrder = 2; });
        extras.add(g);
        if (!before.includes('"' + id + '"') || !before.includes('[' + kit.round + ',')) drops.push({ o: g, t: -kit.ids.indexOf(id) * 0.25 });
      }
    }
  }
  const labels = []; // scritte effimere in volo: { sprite, base, age }
  let quarter = 0;    // da che lato del tavolo si sta guardando (0-3): la mappa ruota di conseguenza
  let cultIds = [];   // chi si rivela nel rituale
  const rites = [];   // pergamene del rituale in corso: { seat, home, sheet, glow, t, at }
  const CHAR = new THREE.Color('#140b08'), PAPER = new THREE.Color('#e2c48c'), WOOD = new THREE.Color('#5a371f');
  const move = { from: new THREE.Vector3(), to: new THREE.Vector3(), turnFrom: 0, turnTo: 0, t: 1, id: null };

  /** Dove sta la pergamena del Capospedizione al posto di un giocatore: sul vetro, oltre il sottomano. */
  const leaderSpot = (seat) => {
    const p = new THREE.Vector3(0, 0, -15.5 * seat.spot.scale).applyAxisAngle(new THREE.Vector3(0, 1, 0), seat.spot.turn);
    return { pos: new THREE.Vector3(seat.spot.x + p.x, TABLE.top + 0.05, seat.spot.z + p.z), turn: seat.spot.turn + 0.06 };
  };

  function build(players) {
    for (const s of seats.values()) root.remove(s.group);
    flames.length = 0;
    seats = new Map();
    const plan = layout(players.length, players.findIndex((p) => p.id === meId));
    quarter = plan.quarter;
    players.forEach((player, i) => {
      const spot = plan.spots[i];
      const r = rng(hashOf(player.id) + 13);
      const g = new THREE.Group();
      g.position.set(spot.x, TABLE.top + 0.02, spot.z);
      g.rotation.y = spot.turn;
      g.scale.setScalar(spot.scale);

      // sottomano piccolo sul vetro, e sopra la carta del ruolo: una pergamena a doppio rotolo, chiusa
      const mat = makeMat(17, 9.5);
      mat.position.set(r(-0.8, 0.8), 0, r(-6.8, -6));
      mat.rotation.y = r(-0.06, 0.06);
      g.add(mat);
      const role = makeDoubleScroll(r);
      role.position.set(mat.position.x + r(-2, 2), 0.16, mat.position.z + r(-0.8, 0.8));
      role.rotation.y = r(-0.3, 0.3);
      role.userData.pick = { kind: 'role', id: player.id };
      g.add(role);

      // segnaposto piegato in due, in piedi sul filo del legno: il nome si legge da dentro e da fuori
      const card = makeNameCard(player.name);
      card.position.set(r(-1.5, 1.5), 0, 2.2);
      card.rotation.y = r(-0.08, 0.08);
      g.add(card);

      // pochi oggetti di scena: il libro delle regole e una candela ci sono sempre, più al massimo un altro oggetto
      const put = (o, x, z, turn, pick) => {
        o.position.set(x, 0, z);
        o.rotation.y = turn;
        if (pick) o.userData.pick = pick;
        g.add(o);
        return o;
      };
      const left = r() < 0.5 ? 1 : -1; // da che parte sta il libro: così i posti non sono speculari
      put(makeBook(), left * r(12, 13), r(-4.5, -1.5), r(-0.3, 0.3), { kind: 'rules' });
      flames.push(put(makeCandle(r, r(2.6, 4.2)), -left * r(9.5, 12), r(3.5, 6.5), 0).userData.flame);
      const extra = ['pistol', 'coins', null][Math.floor(r(0, 3))];
      const x = -left * r(12.5, 14), z = r(-7.5, -4.5);
      if (extra === 'pistol') put(makePistol(), x, z, r(0, 6.28));
      else if (extra === 'coins') put(makeCoins(r, 3 + Math.round(r(0, 2))), x, z, r(0, 6.28));

      g.traverse((o) => { o.renderOrder = 2; }); // dopo la lastra di vetro: gli oggetti ci stanno sopra
      if (player.away) greyOut(g); // ha perso la connessione: postazione spenta, in grigio, finché non torna
      root.add(g);
      seats.set(player.id, { group: g, spot, role, name: player.name });
    });
  }

  return {
    object: root,
    /** players: [{id, name}] · meId: il giocatore di questo schermo (o null sul tavolo) · leaderId: chi ha la pergamena grande */
    set({ players = [], meId: me = null, leaderId = null, cultIds: cult = [], team = null, kit = null, hint = false }) {
      hintOn = hint;
      cultIds = cult;
      wanted = { team, kit }; // nastri e corredo vengono sistemati qui sotto, dopo le postazioni
      if (me !== meId) loreKey = '~'; // si guarda da un altro posto: i bigliettini vanno rifatti
      const sig = `${me}|${players.map((p) => `${p.id}:${p.name}:${p.away ? 1 : 0}`).join(',')}`;
      const rebuilt = sig !== signature;
      if (rebuilt) { meId = me; signature = sig; build(players); extrasKey = ''; }
      dress();
      const seat = seats.get(leaderId);
      leader.visible = !!seat;
      if (!seat) { move.id = null; return; }
      const { pos, turn } = leaderSpot(seat);
      if (move.id === null || rebuilt) { leader.position.copy(pos); leader.rotation.y = turn; move.t = 1; }
      else if (move.id !== leaderId) {
        move.from.copy(leader.position); move.turnFrom = leader.rotation.y;
        move.to.copy(pos); move.turnTo = turn; move.t = 0;
      }
      move.id = leaderId;
    },
    /**
     * Il rituale che chiama il Kraken: le pergamene dei Cultisti si alzano dal tavolo in un alone rosso, si srotolano
     * a mezz'aria e, dopo RITE_LEAD secondi, cominciano a consumarsi da un angolo fino a sparire carbonizzate.
     * ritual(false) rimette tutto com'era. → true se c'è almeno una pergamena da bruciare.
     */
    ritual(on, only = null) {
      for (const r of rites) {
        root.remove(r.sheet, r.glow);
        r.seat.role.visible = true;
        r.seat.role.position.y = r.home.y;
        r.seat.role.rotation.set(0, r.home.turn, 0);
        r.seat.role.rotation.order = 'XYZ';
      }
      rites.length = 0;
      if (!on) return false;
      // only = { ids, dark }: il colpo della Lama Nera consuma una pergamena sola, in nero e bianco
      for (const id of only ? only.ids : cultIds) {
        const seat = seats.get(id);
        if (!seat) continue;
        seat.group.updateMatrixWorld(true);
        const sheet = ritualSheet(), glow = only?.dark ? darkHalo() : aura();
        if (only?.dark) { sheet.userData.uniforms.uEmber.value.set(1, 1, 1); sheet.userData.uniforms.uMark.value = 0; }
        sheet.visible = false;
        root.add(sheet, glow);
        rites.push({ seat, home: { y: seat.role.position.y, turn: seat.role.rotation.y }, sheet, glow, yaw: seat.spot.turn + seat.role.rotation.y, t: -rites.length * 0.25, at: seat.role.getWorldPosition(new THREE.Vector3()) });
      }
      return rites.length > 0;
    },
    /**
     * Il colpo della Lama Nera. spec = { by, target }: la pergamena di chi colpisce si solleva e resta sospesa in un
     * alone nero e bianco; scelto il bersaglio, la sua pergamena si alza, si apre e si consuma dello stesso alone
     * fino a sparire. null rimette tutto a posto.
     */
    strike(spec) {
      const key = spec ? `${spec.by}|${spec.target || ''}` : '';
      if (key === strikeKey) return;
      const hadTarget = strikeKey.includes('|') && strikeKey.split('|')[1];
      strikeKey = key;
      if (hover) { root.remove(hover.glow); hover.seat.role.position.y = hover.home; hover = null; }
      if (!spec) { if (hadTarget) this.ritual(false); return; }
      const seat = seats.get(spec.by);
      if (seat) {
        hover = { seat, glow: darkHalo(), home: seat.role.position.y, at: seat.role.getWorldPosition(new THREE.Vector3()), t: 0 };
        root.add(hover.glow);
      }
      if (spec.target && !hadTarget) this.ritual(true, { ids: [spec.target], dark: true });
    },
    /** Ciò che chi guarda ha scoperto sugli altri: vedi setLore più su. */
    lore: setLore,
    /**
     * Tocco sul tavolo nel punto p (coordinate del mondo): se cade sulla postazione di un altro pirata fa comparire
     * per un attimo il suo nome sopra il posto. → true se ha trovato una postazione.
     */
    popName(p) {
      let best = null;
      for (const [id, seat] of seats) {
        if (id === meId) continue;
        // centro della postazione: un po' dentro il vetro rispetto al filo del legno
        const c = new THREE.Vector3(0, 0, -3).applyAxisAngle(new THREE.Vector3(0, 1, 0), seat.spot.turn);
        const d = Math.hypot(p.x - seat.spot.x - c.x, p.z - seat.spot.z - c.z);
        if (d < 19 && (!best || d < best.d)) best = { d, seat, at: new THREE.Vector3(seat.spot.x + c.x, TABLE.top + 5, seat.spot.z + c.z) };
      }
      if (!best) return false;
      // una sola scritta per posto: se c'è già riparte
      const old = labels.findIndex((l) => l.seat === best.seat);
      if (old >= 0) { root.remove(labels[old].sprite); labels.splice(old, 1); }
      const sprite = nameLabel(best.seat.name);
      root.add(sprite);
      labels.push({ sprite, seat: best.seat, base: best.at, age: 0 });
      return true;
    },
    /** Da che lato del tavolo guarda chi siede a questo schermo: 0 vicino, 1 destra, 2 di fronte, 3 sinistra. */
    get quarter() { return quarter; },
    /** Oggetti cliccabili: chi li usa risale i genitori fino a userData.pick. */
    get pickables() { return root.children; },
    update(t, dt, camera) {
      for (const [i, f] of flames.entries()) {
        const k = 0.88 + 0.12 * Math.sin(t * 9 + i * 1.7) + 0.06 * Math.sin(t * 23 + i);
        f.scale.set(k, 0.9 + 0.2 * Math.sin(t * 11 + i * 2.3), k);
        f.rotation.z = Math.sin(t * 5 + i) * 0.08;
      }
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i];
        l.age += dt;
        const k = l.age / 1.6; // dura un secondo e mezzo: scatta fuori, sale piano, svanisce
        if (k >= 1) { root.remove(l.sprite); l.sprite.material.map.dispose(); l.sprite.material.dispose(); labels.splice(i, 1); continue; }
        const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.55 : 1.15 - Math.min(1, (k - 0.12) / 0.15) * 0.15;
        l.sprite.scale.set(0.3 * pop, 0.075 * pop, 1);
        l.sprite.position.copy(l.base).setY(l.base.y + k * 9);
        if (camera) {
          // resta sempre dentro lo schermo, anche sopra i posti in fondo al tavolo o ai lati
          const ndc = l.sprite.position.project(camera);
          ndc.x = Math.min(0.8, Math.max(-0.8, ndc.x));
          ndc.y = Math.min(0.86, ndc.y);
          ndc.unproject(camera);
        }
        l.sprite.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      }
      const myRole = hintOn && seats.get(meId)?.role;
      hintGlow.visible = !!myRole;
      if (myRole) {
        myRole.getWorldPosition(hintGlow.position).y += 0.8;
        hintGlow.scale.setScalar(15 + Math.sin(t * 3.2) * 2.2);
        hintGlow.material.opacity = 0.7 + 0.3 * Math.sin(t * 3.2);
      }
      if (hover) {
        hover.t += dt;
        const up = THREE.MathUtils.smoothstep(hover.t, 0, 1.4);
        const lift = up * 5 + Math.sin(t * 1.6) * 0.45 * up;
        hover.seat.role.position.y = hover.home + lift;
        hover.glow.position.set(hover.at.x, hover.at.y + lift + 0.4, hover.at.z);
        hover.glow.scale.setScalar((15 + Math.sin(t * 4) * 1.5) * up);
        hover.glow.material.opacity = up;
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.t += dt;
        const u = THREE.MathUtils.clamp(d.t / 0.45, 0, 1);
        d.o.visible = d.t >= 0;
        d.o.position.y = (d.o.userData.restY ??= d.o.position.y) + Math.sin(u * Math.PI) * 2.2;
        if (u >= 1) drops.splice(i, 1);
      }
      for (let i = reveals.length - 1; i >= 0; i--) {
        const r = reveals[i];
        r.t += dt;
        if (r.t < 0) continue;
        const chart = r.kind === 'chart';
        // Culto e Veggente: le pergamene si accendono e si sollevano un poco, poi ricadono in fretta.
        // Cartografo: la rotta tratteggiata corre fino a loro.
        const up = chart ? 0 : THREE.MathUtils.smoothstep(r.t, 0, 1.1) * (1 - THREE.MathUtils.smoothstep(r.t, 1.75, 1.95));
        r.targets.forEach((g, k) => {
          g.seat.role.position.y = g.home + up * 3.4 + Math.sin(t * 8 + k) * 0.12 * up;
          g.glow.visible = chart ? r.t > 1.4 && r.t < 2.6 : up > 0.01;
          g.glow.position.set(g.at.x, g.at.y + up * 3.4 + 0.6, g.at.z);
          g.glow.scale.setScalar(chart ? 9 : 11 + Math.sin(t * 6) * 1.2);
          g.glow.material.opacity = chart ? Math.sin(Math.PI * THREE.MathUtils.clamp((r.t - 1.4) / 1.2, 0, 1)) : up;
          g.route?.userData.show((r.t - k * 0.25) / 1.4);
          // il nome compare quando la pergamena è in aria (o quando la rotta arriva)
          if (!g.named && r.t > (chart ? 1.4 + k * 0.25 : 0.5 + k * 0.2)) { g.named = true; showName(g.seat); }
        });
        // poi i bigliettini si materializzano, uno dopo l'altro
        r.notes.forEach((note, k) => {
          const u = note.userData.uniforms;
          u.uShow.value = THREE.MathUtils.clamp((r.t - 2.05 - k * 0.3) / 1.3, 0, 1);
          u.uTime.value = t;
        });
        if (r.t > 2.05 + r.notes.length * 0.3 + 1.6) { endReveal(r); reveals.splice(i, 1); }
      }
      for (const r of rites) {
        if (r.done) continue;
        r.t += dt;
        const rise = THREE.MathUtils.smoothstep(r.t, 0, 1.6);
        // il rotolo di sotto cade per il suo peso e rimbalza un paio di volte in fondo; quello di sopra sale più piano
        const x = THREE.MathUtils.clamp((r.t - OPEN_AT) / 1.0, 0, 1);
        const bottom = 1 - (1 - x) * (1 - x) * Math.abs(Math.cos(x * 5.2));
        const top = THREE.MathUtils.smoothstep(r.t, OPEN_AT + 0.1, RITE_LEAD - 0.1);
        const burn = THREE.MathUtils.clamp((r.t - RITE_LEAD) / RITE_BURN, 0, 1);
        const lift = rise * 7.5 + Math.sin(t * 1.7 + r.at.x) * 0.5 * rise;
        const role = r.seat.role;
        if (r.t < OPEN_AT) {
          // la pergamena chiusa si stacca dal tavolo e sale tremando; salendo si mette in piedi, un rotolo sopra
          // l'altro, pronta ad aprirsi
          role.rotation.order = 'YXZ';
          role.position.y = r.home.y + lift;
          role.rotation.x = -Math.PI / 2 * THREE.MathUtils.smoothstep(r.t, 0.7, OPEN_AT) + Math.sin(t * 9) * 0.07 * rise;
        } else {
          // a mezz'aria si apre lì dov'è, senza girarsi: resta sull'asse che aveva da chiusa, con la faccia verso
          // l'esterno del tavolo (verso chi siede a quel posto); poi brucia da un angolo
          role.visible = false;
          r.sheet.visible = true;
          r.sheet.position.set(r.at.x, r.at.y + lift, r.at.z);
          r.sheet.rotation.y = r.yaw;
          const u = r.sheet.userData.uniforms;
          u.uTop.value = top; u.uBottom.value = bottom; u.uBurn.value = burn; u.uTime.value = t;
          for (const rod of r.sheet.userData.rods) {
            const { side, paper, wood } = rod.userData;
            const o = side > 0 ? top : bottom;
            // parte accostato all'altro rotolo, come da chiusa, e arriva al bordo del foglio; intanto si assottiglia
            rod.position.y = side * (ROLL * (1 - o) + o * (SHEET_H / 2 + 0.25));
            rod.position.z = 0.12;
            rod.rotation.x = side * o * 9; // gira su sé stesso mentre la carta esce
            const thin = 1 - 0.5 * o;
            // il rotolo in basso, vicino all'angolo che brucia, si carbonizza per primo
            const gone = THREE.MathUtils.smoothstep(burn, side < 0 ? 0.05 : 0.55, side < 0 ? 0.45 : 0.95);
            paper.color.copy(PAPER).lerp(CHAR, Math.min(1, gone * 1.6));
            wood.color.copy(WOOD).lerp(CHAR, Math.min(1, gone * 1.6));
            rod.scale.set(1 - gone, thin * (1 - gone * 0.7), thin * (1 - gone * 0.7));
            rod.visible = gone < 0.99;
          }
        }
        r.glow.position.set(r.at.x, r.at.y + lift, r.at.z);
        const fade = 1 - THREE.MathUtils.smoothstep(burn, 0.75, 1);
        r.glow.scale.setScalar((13 + Math.sin(t * 6) * 1.6) * rise * (0.4 + 0.6 * fade));
        r.glow.material.opacity = rise * fade;
        if (burn >= 1) { r.done = true; root.remove(r.sheet, r.glow); }
      }
      if (move.t < 1) {
        // la pergamena del Capospedizione passa al posto nuovo con un piccolo volo
        move.t = Math.min(1, move.t + dt / 1.1);
        const e = move.t * move.t * (3 - 2 * move.t);
        leader.position.lerpVectors(move.from, move.to, e);
        leader.position.y += Math.sin(e * Math.PI) * 9;
        leader.rotation.y = move.turnFrom + (move.turnTo - move.turnFrom) * e;
        leader.rotation.x = Math.sin(e * Math.PI) * 0.6;
      } else leader.rotation.x = 0;
    },
  };
}
