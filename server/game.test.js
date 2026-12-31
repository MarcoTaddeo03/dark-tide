import test from 'node:test';
import assert from 'node:assert/strict';
import { TABLE, createGame } from './game.js';
import { CULT_COUNT, composition, defaultTrips, isCult, recommendedRoles } from './rules.js';

/** Partita con n giocatori già distribuita e pronta alla prima proposta. */
function started(n, options = {}) {
  const game = createGame({ now: () => 1000, ...options });
  const tokens = Array.from({ length: n }, (_, i) => game.join(`P${i}`).token);
  const players = tokens.map((t) => game.byToken(t));
  const ok = (actor, m) => assert.equal(game.act(actor, m), undefined, JSON.stringify(m));
  const as = (p) => ({ table: false, player: p });
  ok(TABLE, { type: 'start' });
  const G = game.state;
  /** Tutti "pronto" finché dura il rito d'apertura (o fino al passo `until`), poi il pirata estratto nomina il Capospedizione. */
  const opening = (until) => {
    while (G.phase === 'intro' && !(G.intro.steps[G.intro.step] === until && G.intro.stage === 'act')) {
      if (G.intro.stage === 'read') ok(as(players.find((p) => p.id === G.intro.readerId)), { type: 'readOn' });
      else players.forEach((p) => G.phase === 'intro' && G.intro.stage === 'act' && ok(as(p), { type: 'ready' }));
    }
    if (G.phase === 'pickLeader' && until === undefined) ok(as(players.find((p) => p.id === G.chooserId)), { type: 'chooseLeader', id: players[0].id });
  };
  if (!options.stay) opening();

  /** Gioca una spedizione intera: squadra approvata da tutti, `fails` sabotaggi se possibile. */
  function mission(fails) {
    const leader = players.find((p) => p.id === G.leaderId);
    const size = G.missions[G.round].size;
    const cult = players.filter((p) => isCult(p.role));
    const crew = players.filter((p) => !isCult(p.role));
    const team = [...cult.slice(0, fails), ...crew].slice(0, size);
    team.forEach((p) => ok(as(leader), { type: 'toggleTeam', id: p.id }));
    ok(as(leader), { type: 'submitTeam' });
    players.forEach((p) => ok(as(p), { type: 'vote', approve: true }));
    ok(TABLE, { type: 'next' });
    team.forEach((p, i) => ok(as(p), { type: 'play', card: i < fails ? 'fail' : 'success' }));
    assert.equal(G.phase, 'missionResult');
    ok(TABLE, { type: 'next' });
  }
  return { game, G, players, ok, as, mission, opening };
}

test('il mazzo ha sempre il numero giusto di Cultisti', () => {
  for (let n = 5; n <= 10; n++) {
    const deck = composition(n, recommendedRoles(n));
    assert.equal(deck.length, n);
    assert.equal(deck.filter(isCult).length, CULT_COUNT[n]);
    assert.equal(deck.filter((r) => r === 'veggente').length, 1);
    assert.equal(deck.filter((r) => r === 'lama').length, 1);
  }
});

test('solo il tavolo configura e avvia', () => {
  const game = createGame();
  const p = game.byToken(game.join('Anne').token);
  assert.match(game.act({ table: false, player: p }, { type: 'start' }), /tavolo/);
  assert.match(game.act(TABLE, { type: 'start' }), /servono/);
});

test('i ruoli speciali del Culto non superano i posti; il Falso Oracolo richiede il Cartografo', () => {
  const game = createGame();
  const roles = () => game.state.settings.roles;
  game.act(TABLE, { type: 'settings', toggle: 'araldo' }); // 5 giocatori: 2 nel Culto → l'Araldo scalza l'Oracolo
  assert.deepEqual(roles(), { cartografo: true, oracolo: false, araldo: true, naufrago: false });
  game.act(TABLE, { type: 'settings', toggle: 'oracolo' });
  assert.deepEqual(roles(), { cartografo: true, oracolo: true, araldo: false, naufrago: false });
  game.act(TABLE, { type: 'settings', toggle: 'cartografo' });
  assert.equal(roles().oracolo, false);
});

test('il Naufrago non conosce il Culto e il Culto non conosce lui, ma il Veggente lo vede', () => {
  const { game, players, opening } = started(7, { stay: true });
  const of = (r) => players.find((p) => p.role === r);
  opening('cult');
  assert.equal(game.view({ player: of('naufrago') }).me.knows, null);
  assert.deepEqual(game.view({ player: of('lama') }).me.knows.list.map((q) => q.id), [of('oracolo').id]);
  opening('seer');
  assert.ok(game.view({ player: of('veggente') }).me.knows.list.some((q) => q.id === of('naufrago').id));
});

test('nessun segreto esce dalla vista di un Marinaio o del tavolo', () => {
  const { game, players } = started(7);
  const sailor = players.find((p) => p.role === 'marinaio');
  for (const v of [game.view({ player: sailor }), game.view(TABLE)]) {
    assert.ok(v.players.every((q) => q.role === undefined));
  }
  assert.equal(game.view({ player: sailor }).me.knows, null);
  assert.equal(game.view(TABLE).me, null);
});

test('il Veggente non vede l’Araldo, e lo scopre solo al suo passo del rito', () => {
  const { game, players, opening } = started(8, { stay: true });
  assert.equal(game.view({ player: players.find((p) => p.role === 'veggente') }).me.knows, null); // primo passo: solo la propria carta
  opening('seer');
  const seer = players.find((p) => p.role === 'veggente');
  const herald = players.find((p) => p.role === 'araldo');
  const seen = game.view({ player: seer }).me.knows.list.map((q) => q.id);
  assert.equal(seen.length, CULT_COUNT[8] - 1);
  assert.ok(!seen.includes(herald.id));
});

test('l’Equipaggio non può sabotare', () => {
  const { G, players, ok, as, game } = started(5);
  const leader = players.find((p) => p.id === G.leaderId);
  const crew = players.filter((p) => !isCult(p.role)).slice(0, 2);
  crew.forEach((p) => ok(as(leader), { type: 'toggleTeam', id: p.id }));
  ok(as(leader), { type: 'submitTeam' });
  players.forEach((p) => ok(as(p), { type: 'vote', approve: true }));
  ok(TABLE, { type: 'next' });
  assert.match(game.act(as(crew[0]), { type: 'play', card: 'fail' }), /Culto/);
});

test('tre spedizioni fallite: vince il Culto', () => {
  const { G, mission } = started(5);
  mission(1);
  mission(1);
  mission(1);
  assert.equal(G.phase, 'end');
  assert.equal(G.winner, 'cult');
});

test('tre riuscite, poi la Lama Nera decide la partita', () => {
  for (const hit of [true, false]) {
    const { G, players, mission, ok, as } = started(5);
    mission(0);
    mission(0);
    mission(0);
    assert.equal(G.phase, 'assassin');
    const blade = players.find((p) => p.role === 'lama');
    const target = players.find((p) => (hit ? p.role === 'veggente' : p.role === 'marinaio'));
    ok(as(blade), { type: 'assassinate', id: target.id });
    assert.equal(G.winner, hit ? 'cult' : 'crew');
  }
});

test('alla quarta spedizione in 7 servono due sabotaggi', () => {
  const { G, mission } = started(7);
  mission(0);
  mission(1);
  mission(0);
  mission(1); // un solo sabotaggio: riesce lo stesso
  assert.equal(G.missions[3].result, 'success');
  assert.equal(G.missions[3].fails, 1);
});

test('cinque bocciature di fila consegnano la nave al Culto', () => {
  const { G, players, ok, as } = started(5);
  for (let i = 0; i < 5; i++) {
    const leader = players.find((p) => p.id === G.leaderId);
    players.slice(0, 2).forEach((p) => ok(as(leader), { type: 'toggleTeam', id: p.id }));
    ok(as(leader), { type: 'submitTeam' });
    players.forEach((p) => ok(as(p), { type: 'vote', approve: false }));
    ok(TABLE, { type: 'next' });
  }
  assert.equal(G.winner, 'cult');
});

test('easter egg: solo con due sabotaggi, e solo quando esce il numero giusto (una volta su cinque)', () => {
  // rand = sempre 0: il dado dell'easter egg esce
  const lucky = started(7, { rand: () => 0 });
  lucky.mission(1);
  assert.equal(lucky.G.missions[0].egg, false);
  lucky.mission(2);
  assert.equal(lucky.G.missions[1].fails, 2);
  assert.equal(lucky.G.missions[1].egg, true);
  // rand = l'ultimo valore possibile: non esce mai
  const unlucky = started(7, { rand: (n) => n - 1 });
  unlucky.mission(2);
  assert.equal(unlucky.G.missions[0].egg, false);
});

test('le prove del tavolo arrivano a tutti gli schermi e non toccano la partita', () => {
  const game = createGame();
  const p = game.byToken(game.join('Anne').token);
  assert.match(game.act({ table: false, player: p }, { type: 'preview', kraken: true }), /tavolo/);
  assert.equal(game.act(TABLE, { type: 'preview', trip: { island: 3, crew: 4, fails: 2, egg: true }, kraken: true }), undefined);
  const seen = game.view({ player: p }).preview;
  assert.deepEqual(seen.trip.cards, ['success', 'success', 'fail', 'fail']);
  assert.equal(seen.trip.island, 3);
  assert.equal(seen.trip.egg, true);
  assert.equal(seen.kraken, true);
  assert.deepEqual(seen.cult, [p.id]); // nella prova senza ruoli si rivela qualcuno a caso: qui c'è solo Anne
  assert.equal(game.state.phase, 'lobby');
  game.act(TABLE, { type: 'preview', vision: 'seer' });
  assert.equal(game.view({ player: p }).preview.vision.kind, 'seer');
  game.act(TABLE, { type: 'preview', trip: null, kraken: false, vision: null });
  assert.deepEqual(game.view(TABLE).preview, { trip: null, kraken: false, cult: [] });
});

test('il tavolo scambia di posto due pirati, solo in cabina', () => {
  const game = createGame();
  const [a, b, c] = ['Anne', 'Bart', 'Cleo'].map((n) => game.byToken(game.join(n).token));
  assert.equal(game.act(TABLE, { type: 'swapSeats', a: a.id, b: c.id }), undefined);
  assert.deepEqual(game.view(TABLE).players.map((p) => p.name), ['Cleo', 'Bart', 'Anne']);
  assert.match(game.act({ table: false, player: b }, { type: 'swapSeats', a: a.id, b: b.id }), /tavolo/);
  assert.match(game.act(TABLE, { type: 'swapSeats', a: a.id, b: 'boh' }), /sconosciuto/);
});

test('un posto rimasto senza connessione si può riprendere scegliendolo; uno occupato no', () => {
  const { game, players } = started(5);
  assert.equal(game.join('', players[2].id).token, players[2].token); // nessuno è collegato: il posto è libero
  game.connected(players[2].token, +1);
  assert.match(game.join('', players[2].id).error, /già collegato/);
  assert.match(game.join('', 'boh').error, /non è più disponibile/);
});

test('una squadra bocciata passa il comando a chi siede accanto in senso orario (il posto precedente)', () => {
  const { G, players, ok, as } = started(5);
  const before = players.findIndex((p) => p.id === G.leaderId);
  const leader = players[before];
  players.slice(0, 2).forEach((p) => ok(as(leader), { type: 'toggleTeam', id: p.id }));
  ok(as(leader), { type: 'submitTeam' });
  players.forEach((p) => ok(as(p), { type: 'vote', approve: false }));
  ok(TABLE, { type: 'next' });
  assert.equal(G.leaderId, players[(before + 4) % 5].id);
});

test('rivincita: se tutti vogliono rigiocare si ricomincia, e un pirata estratto nomina il Capospedizione', () => {
  const { game, G, players, mission, ok, as, opening } = started(5);
  mission(1); mission(1); mission(1);
  assert.equal(G.phase, 'end');
  players.slice(0, 4).forEach((p) => ok(as(p), { type: 'replay', again: true }));
  assert.equal(G.phase, 'end'); // manca ancora una risposta
  ok(as(players[4]), { type: 'replay', again: true });
  assert.equal(G.phase, 'intro'); // ruoli nuovi: si rifà il rito d'apertura
  assert.equal(G.winner, null);
  opening('never');
  assert.equal(G.phase, 'pickLeader');
  assert.ok(G.missions.every((m) => m.result === null));
  const chooser = players.find((p) => p.id === G.chooserId);
  const other = players.find((p) => p.id !== G.chooserId);
  assert.match(game.act(as(other), { type: 'chooseLeader', id: other.id }), /Non spetta a te/);
  ok(as(chooser), { type: 'chooseLeader', id: other.id });
  assert.equal(G.phase, 'propose');
  assert.equal(G.leaderId, other.id);
});

test('rivincita: se qualcuno esce, sbarca e gli altri tornano in cabina', () => {
  const { G, players, mission, ok, as } = started(5);
  mission(1); mission(1); mission(1);
  players.slice(0, 4).forEach((p) => ok(as(p), { type: 'replay', again: true }));
  ok(as(players[4]), { type: 'replay', again: false });
  assert.equal(G.phase, 'lobby');
  assert.deepEqual(G.players.map((p) => p.name), ['P0', 'P1', 'P2', 'P3']);
});

test('rito d’apertura: avviso, poi a ogni passo il lettore va avanti e tutti mettono pronto; ciò che si scopre sparisce col pronto', () => {
  const { game, G, players, ok, as, opening } = started(5, { stay: true });
  assert.deepEqual(G.intro.steps, ['warn', 'cards', 'cult', 'seer', 'chart']);
  const cultist = players.find((p) => isCult(p.role));
  const reader = players.find((p) => p.id === G.intro.readerId);
  const other = players.find((p) => p.id !== reader.id);
  // l'avviso: tutti "Iniziamo"
  players.slice(0, 4).forEach((p) => ok(as(p), { type: 'ready' }));
  assert.deepEqual(game.view(TABLE).intro.waiting, [players[4].id]);
  ok(as(players[4]), { type: 'ready' });
  // primo passo: finché il lettore non va avanti non si può mettere pronto, e solo lui può andare avanti
  assert.equal(game.view(TABLE).intro.step, 'cards');
  assert.equal(game.view(TABLE).intro.stage, 'read');
  assert.match(game.act(as(other), { type: 'ready' }), /non disponibile/);
  assert.match(game.act(as(other), { type: 'readOn' }), /Non è il tuo turno/);
  ok(as(reader), { type: 'readOn' });
  assert.equal(game.view(TABLE).intro.stage, 'act');
  // il Culto: non vede nulla mentre il lettore legge, vede i compagni dopo, e non più quando ha messo pronto
  opening('cards');
  players.forEach((p) => ok(as(p), { type: 'ready' }));
  assert.equal(game.view(TABLE).intro.step, 'cult');
  assert.equal(game.view({ player: cultist }).me.knows, null);
  ok(as(reader), { type: 'readOn' });
  assert.equal(game.view({ player: cultist }).me.knows.list.length, CULT_COUNT[5] - 1);
  assert.equal(game.view({ player: players.find((p) => p.role === 'veggente') }).me.knows, null);
  ok(as(cultist), { type: 'ready' });
  assert.equal(game.view({ player: cultist }).me.knows, null);
});

test('la Lama Nera può colpire quando vuole: se sbaglia vince l’Equipaggio, se trova il Veggente vince il Culto', () => {
  for (const hit of [false, true]) {
    const { game, G, players, ok, as } = started(5);
    const lama = players.find((p) => p.role === 'lama'), seer = players.find((p) => p.role === 'veggente');
    const sailor = players.find((p) => p.role === 'marinaio') || players.find((p) => p.role === 'cartografo');
    assert.match(game.act(as(seer), { type: 'strikeStart' }), /Solo la Lama Nera/);
    ok(as(lama), { type: 'strikeStart' });
    assert.equal(G.phase, 'assassin');
    assert.equal(game.view(TABLE).strike.by, lama.id); // tutti vedono chi è uscito allo scoperto
    assert.match(game.act(as(lama), { type: 'strikeDecline' }), /annullare/);
    ok(as(lama), { type: 'assassinate', id: (hit ? seer : sailor).id });
    assert.equal(G.winner, hit ? 'cult' : 'crew');
    assert.equal(game.view(TABLE).strike.hit, hit);
  }
});

test('a spedizioni vinte la Lama Nera può rinunciare al colpo', () => {
  const { G, players, mission, ok, as } = started(5);
  mission(0); mission(0); mission(0);
  assert.equal(G.phase, 'assassin');
  ok(as(players.find((p) => p.role === 'lama')), { type: 'strikeDecline' });
  assert.equal(G.winner, 'crew');
});

test('i default: ruoli consigliati, scialuppe e sabotaggi per numero di giocatori', () => {
  const special = (n) => composition(n, recommendedRoles(n)).filter((r) => !['marinaio', 'veggente', 'lama'].includes(r)).sort().join();
  assert.equal(special(5), 'cartografo,oracolo');
  assert.equal(special(7), 'cartografo,naufrago,oracolo');
  assert.equal(special(8), 'araldo,cartografo,oracolo');
  assert.equal(special(10), 'araldo,cartografo,naufrago,oracolo');
  assert.deepEqual(defaultTrips(6), { cult: 2, sizes: [2, 3, 4, 3, 4], fails: [1, 1, 1, 1, 1] });
  assert.deepEqual(defaultTrips(7), { cult: 3, sizes: [2, 3, 3, 4, 4], fails: [1, 1, 1, 2, 1] });
  assert.deepEqual(defaultTrips(10), { cult: 4, sizes: [3, 4, 4, 5, 5], fails: [1, 1, 1, 2, 1] });
});

test('il tavolo può cambiare Culto, scialuppe e sabotaggi; cambiando i giocatori tornano i default', () => {
  const game = createGame();
  const set = (m) => assert.equal(game.act(TABLE, { type: 'settings', ...m }), undefined);
  set({ count: 7 });
  set({ trip: { i: 0, size: 4, fails: 9 } }); // i sabotaggi non possono superare i pirati in scialuppa
  set({ cult: 9 });                           // né il Culto essere maggioranza
  let s = game.view(TABLE).settings;
  assert.equal(s.sizes[0], 4);
  assert.equal(s.fails[0], 4);
  assert.equal(s.cult, 3);
  set({ cult: 2 });
  assert.equal(game.view(TABLE).setup.filter(isCult).length, 2);
  for (let i = 0; i < 7; i++) game.join(`P${i}`);
  set({ type: 'settings' });
  assert.equal(game.act(TABLE, { type: 'start' }), undefined);
  assert.equal(game.state.missions[0].size, 4);
  assert.equal(game.state.missions[0].failsNeeded, 4);
  assert.equal(game.state.players.filter((p) => isCult(p.role)).length, 2);
  const other = createGame();
  other.act(TABLE, { type: 'settings', trip: { i: 0, size: 5 } });
  other.act(TABLE, { type: 'settings', count: 6 });
  assert.deepEqual(other.view(TABLE).settings.sizes, [2, 3, 4, 3, 4]);
});

test('se il tempo per la squadra scade, il comando passa al pirata accanto e non conta come bocciatura', () => {
  let clock = 1000;
  const { game, G, players, ok, as } = started(5, { now: () => clock });
  const first = G.leaderId;
  ok(as(players.find((p) => p.id === first)), { type: 'toggleTeam', id: players[0].id });
  assert.equal(game.tick(), false);
  clock += 300000;
  assert.equal(game.tick(), true);
  assert.equal(G.phase, 'propose');
  assert.notEqual(G.leaderId, first);
  assert.deepEqual(G.team, []);
  assert.equal(G.rejects, 0);
  assert.equal(game.tick(), false); // il nuovo Capospedizione ha di nuovo tutto il tempo
});

test('il tavolo può sbloccare ogni fase: una partita arriva in fondo anche se nessuno tocca il telefono', () => {
  const game = createGame();
  for (let i = 0; i < 6; i++) game.join(`P${i}`);
  game.act(TABLE, { type: 'settings', count: 6 });
  assert.equal(game.act(TABLE, { type: 'start' }), undefined);
  const G = game.state;
  const seen = new Set();
  for (let i = 0; i < 200 && G.phase !== 'end'; i++) {
    seen.add(G.phase);
    if (G.phase === 'propose') {
      const leader = { table: false, player: G.players.find((p) => p.id === G.leaderId) };
      G.players.slice(0, G.missions[G.round].size).forEach((p) => game.act(leader, { type: 'toggleTeam', id: p.id }));
      assert.equal(game.act(leader, { type: 'submitTeam' }), undefined);
    } else if (G.phase === 'voteResult' || G.phase === 'missionResult') assert.equal(game.act(TABLE, { type: 'next' }), undefined);
    else assert.equal(game.act(TABLE, { type: 'force' }), undefined, G.phase);
  }
  assert.equal(G.phase, 'end');
  assert.equal(G.winner, 'crew');
  for (const ph of ['intro', 'pickLeader', 'vote', 'mission', 'assassin']) assert.ok(seen.has(ph), ph);
});

test('chi cade dalla rete riprende il posto con lo stesso nome', () => {
  const { game, players } = started(5);
  assert.equal(game.join('p0').token, players[0].token);
  assert.match(game.join('Nuovo').error, /partita è in corso/);
});
