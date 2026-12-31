// Stato e regole di una partita di Black Tide. Niente rete qui dentro: index.js chiama
// join/act/view e spedisce il risultato. Così le regole si provano da sole (game.test.js).
//
// Chi agisce ("actor") è il TAVOLO (il PC, schermo condiviso: configura e fa avanzare la partita,
// non ha ruolo) oppure un GIOCATORE (un telefono).
//
// Fasi: lobby → intro (il rito d'apertura, a passi: tutti "pronto" per andare avanti) → pickLeader → propose → vote →
//       voteResult → mission → missionResult → (propose… | assassin) → end
//       end → (tutti vogliono rigiocare) intro → …   oppure   end → (qualcuno esce) lobby
import { randomBytes, randomInt } from 'node:crypto';
import {
  MAX_PLAYERS, MAX_REJECTS, MIN_PLAYERS, MISSION_SIZES, MISSIONS_TO_WIN, OPTIONAL_ROLES,
  composition, defaultTrips, isCult, maxCult, normalizeRoles, recommendedRoles,
} from './rules.js';

const uid = () => randomBytes(8).toString('hex');
const cleanName = (name) => String(name || '').trim().replace(/\s+/g, ' ').slice(0, 16);
const EGG_ODDS = 5;
const BOT_NAMES = ['Barbanera', 'Anne Bonny', 'Calico Jack', 'Mary Read', 'Uncino', 'Morgan', 'Drake', 'Kidd', 'Vane', 'Teach'];

export const TABLE = { table: true, player: null };

/** rand(n) → intero in [0, n). Sostituibile nei test. */
export function createGame({ now = Date.now, rand = randomInt, dev = false } = {}) {
  const G = {
    phase: 'lobby',
    players: [], // { id, token, name, role, conns, bot }
    // custom = il tavolo ha cambiato i ruoli; customTrips = ha cambiato i numeri (Culto, scialuppe, sabotaggi)
    settings: { count: MIN_PLAYERS, timerSec: 300, roles: recommendedRoles(MIN_PLAYERS), custom: false, ...defaultTrips(MIN_PLAYERS), customTrips: false },
    missions: null, // [{ size, failsNeeded, result, fails, team, proposals }]
    round: 0,
    rejects: 0,
    leaderId: null,
    team: [],
    votes: {},
    cards: {},
    lastCards: null,
    timerEnd: null,
    winner: null, // 'crew' | 'cult'
    endReason: null,
    assassinTarget: null,
    strike: null,     // il colpo della Lama Nera: { by, early (prima della fine delle spedizioni), target, hit }
    replay: {},       // a partita finita: chi vuole rigiocare (true) e chi esce (false)
    chooserId: null,  // il pirata, estratto a sorte, che nomina il primo Capospedizione
    intro: null,      // il rito d'apertura: { steps, step, ready: {id: true}, readerId }
    // Prove lanciate dal tavolo fuori dalla partita vera (scialuppa, Kraken): stanno qui, nel server, perché tutti
    // gli schermi collegati vedano la stessa scena nello stesso momento.
    preview: { trip: null, kraken: false, cult: [] },
  };

  const byId = (id) => G.players.find((p) => p.id === id);
  const byToken = (t) => (t ? G.players.find((p) => p.token === t) : null) || null;
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  function syncSettings(lastToggled) {
    const s = G.settings;
    if (!s.custom) s.roles = recommendedRoles(s.count);
    if (!s.customTrips) Object.assign(s, defaultTrips(s.count));
    s.roles = normalizeRoles(s.count, s.roles, lastToggled, s.cult);
  }

  function addPlayer(name, bot = false) {
    const p = { id: uid(), token: uid() + uid(), name, role: null, conns: bot ? 1 : 0, bot };
    G.players.push(p);
    if (G.players.length > G.settings.count) {
      G.settings.count = G.players.length;
      syncSettings();
    }
    return p;
  }

  /** Un telefono chiede di salire a bordo con un nome, oppure (claim) di riprendere il posto di un pirata rimasto senza connessione. */
  function join(rawName, claim) {
    if (claim) {
      const p = byId(claim);
      if (!p) return { error: 'Questo posto non è più disponibile.' };
      if (p.conns > 0) return { error: `${p.name} è già collegato da un altro telefono.` };
      return { token: p.token };
    }
    const name = cleanName(rawName);
    if (!name) return { error: 'Inserisci un nome.' };
    const same = G.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
    // Chi ha perso la connessione riprende il suo posto scrivendo lo stesso nome.
    if (same && same.conns === 0) return { token: same.token };
    if (G.phase !== 'lobby') return { error: 'La partita è in corso. Puoi solo recuperare un posto libero.' };
    if (same) return { error: 'Questo nome è già in uso.' };
    if (G.players.length >= MAX_PLAYERS) return { error: `La ciurma è al completo (${MAX_PLAYERS} pirati).` };
    return { token: addPlayer(name).token };
  }

  function connected(token, delta) {
    const p = byToken(token);
    if (p && !p.bot) p.conns = Math.max(0, p.conns + delta);
  }

  // ---- cosa sa ciascun ruolo ----
  function knowledge(p) {
    const pick = (list) => list.map((q) => ({ id: q.id, name: q.name }));
    if (p.role === 'veggente') {
      return {
        title: 'I membri del Culto che riconosci',
        list: pick(G.players.filter((q) => isCult(q.role) && q.role !== 'araldo')),
        note: G.players.some((q) => q.role === 'araldo')
          ? 'L’Araldo del Kraken sfugge alla tua vista: a bordo c’è un altro membro del Culto.'
          : '',
      };
    }
    if (p.role === 'cartografo') {
      const l = G.players.filter((q) => q.role === 'veggente' || q.role === 'oracolo');
      return {
        title: l.length > 1 ? 'Uno è il Veggente delle Maree, l’altro è il Falso Oracolo.' : 'Il Veggente delle Maree è',
        list: pick(l),
        note: '',
      };
    }
    // il Naufrago non conosce il Culto, e il Culto non conosce lui
    if (isCult(p.role) && p.role !== 'naufrago') {
      return { title: 'I tuoi alleati nel Culto', list: pick(G.players.filter((q) => isCult(q.role) && q.role !== 'naufrago' && q.id !== p.id)), note: '' };
    }
    return null;
  }

  /** Lo stato visto da un actor: i segreti altrui non escono mai da qui. */
  function view({ table = false, player = null } = {}) {
    const ph = G.phase;
    const inGame = ph !== 'lobby';
    return {
      now: now(),
      phase: ph,
      isTable: table,
      dev,
      settings: G.settings,
      setup: composition(G.settings.count, G.settings.roles, G.settings.cult),
      cultCount: G.settings.cult,
      players: G.players.map((q) => ({
        id: q.id,
        name: q.name,
        connected: q.conns > 0,
        voted: ph === 'vote' ? q.id in G.votes : undefined,
        vote: ph === 'voteResult' ? G.votes[q.id] : undefined,
        played: ph === 'mission' ? q.id in G.cards : undefined,
        role: ph === 'end' ? q.role : undefined,
        again: ph === 'end' ? G.replay[q.id] : undefined,
      })),
      me: player
        ? {
            id: player.id,
            name: player.name,
            role: inGame ? player.role : null,
            cult: inGame ? isCult(player.role) : false,
            // ciò che il ruolo permette di sapere si vede solo al suo passo del rito d'apertura, dopo che il lettore è
            // andato avanti e finché non si preme Pronto: poi lo schermo torna com'era, come al tavolo vero
            knows: ph === 'intro' && G.intro.stage === 'act' && !G.intro.ready[player.id] && sees(player.role, G.intro.steps[G.intro.step]) ? knowledge(player) : null,
            myVote: ph === 'vote' ? G.votes[player.id] : undefined,
          }
        : null,
      round: G.round,
      rejects: G.rejects,
      leaderId: G.leaderId,
      chooserId: G.chooserId,
      intro: ph === 'intro' ? {
        step: G.intro.steps[G.intro.step],
        stage: G.intro.stage,
        readerId: G.intro.readerId, // chi legge ad alta voce le frasi del rito
        waiting: G.players.filter((q) => !G.intro.ready[q.id]).map((q) => q.id),
        araldo: G.players.some((q) => q.role === 'araldo'),
        naufrago: G.players.some((q) => q.role === 'naufrago'),
        oracolo: G.players.some((q) => q.role === 'oracolo'),
      } : null,
      team: G.team,
      timerEnd: ph === 'propose' ? G.timerEnd : null,
      missions: G.missions || [],
      lastCards: ph === 'missionResult' ? G.lastCards : null,
      winner: G.winner,
      endReason: G.endReason,
      preview: G.preview,
      assassinTarget: ph === 'end' ? G.assassinTarget : null,
      // quando la Lama Nera esce allo scoperto lo vedono tutti (la sua pergamena si solleva in un alone nero)
      strike: (ph === 'assassin' || ph === 'end') && G.strike ? G.strike : null,
    };
  }

  // ---- passaggi di fase ----
  function startPropose() {
    G.phase = 'propose';
    G.team = [];
    G.votes = {};
    G.cards = {};
    G.timerEnd = G.settings.timerSec ? now() + G.settings.timerSec * 1000 : null;
  }
  function nextLeader() {
    // il comando passa a chi siede accanto in senso orario: nell'ordine dei posti (che gira in senso antiorario
    // visto dall'alto) è il giocatore precedente
    const i = G.players.findIndex((p) => p.id === G.leaderId);
    const n = G.players.length;
    G.leaderId = G.players[(i - 1 + n) % n].id;
  }
  function endGame(winner, reason) {
    G.phase = 'end';
    G.winner = winner;
    G.endReason = reason;
  }
  function toLobby() {
    G.phase = 'lobby';
    G.players.forEach((q) => (q.role = null));
    G.missions = null;
    G.team = [];
    G.votes = {};
    G.cards = {};
    G.lastCards = G.leaderId = G.timerEnd = G.winner = G.endReason = G.assassinTarget = null;
    G.replay = {};
    G.strike = null;
    G.chooserId = null;
    G.intro = null;
    G.preview = { trip: null, kraken: false, cult: [] };
    G.strike = null;
  }

  const tester = () => dev && G.players.find((q) => q.name.toLowerCase() === 'marco');

  /** Mescola e distribuisce i ruoli e prepara le cinque spedizioni: l'inizio di ogni partita. */
  function deal() {
    const n = G.players.length;
    const roles = shuffle(composition(n, G.settings.roles, G.settings.cult));
    G.players.forEach((q, i) => (q.role = roles[i]));
    G.missions = G.settings.sizes.map((size, i) => ({
      size, failsNeeded: G.settings.fails[i], result: null, fails: 0, egg: false, team: [], proposals: [],
    }));
    G.round = 0;
    G.rejects = 0;
    G.team = [];
    G.votes = {};
    G.cards = {};
    G.replay = {};
    G.chooserId = G.leaderId = null;
    G.intro = null;
    G.winner = G.endReason = G.assassinTarget = null;
    G.preview = { trip: null, kraken: false, cult: [] };
    G.strike = null;
  }

  /** Quali ruoli scoprono qualcosa a un certo passo del rito. */
  const sees = (role, step) => (step === 'cult' ? isCult(role) && role !== 'naufrago' : step === 'seer' ? role === 'veggente' : step === 'chart' ? role === 'cartografo' : false);

  /**
   * Apre una partita: ruoli nuovi, poi il rito d'apertura. Un pirata estratto a sorte legge ad alta voce le frasi;
   * i passi sono: ognuno guarda la sua carta, il Culto si riconosce, il Veggente vede il Culto, e (se c'è) il
   * Cartografo trova il Veggente.
   */
  function open() {
    deal();
    // 'warn' = l'avviso iniziale (non mostrare il telefono): tutti premono "Iniziamo". Ogni altro passo ha due tempi:
    // 'read' il lettore legge la frase e preme Avanti; 'act' succede ciò che la frase dice, e tutti premono Pronto.
    const steps = ['warn', 'cards', 'cult', 'seer'];
    if (G.players.some((q) => q.role === 'cartografo')) steps.push('chart');
    G.intro = { steps, step: 0, stage: 'act', ready: {}, readerId: (tester() || G.players[rand(G.players.length)]).id };
    G.phase = 'intro';
  }

  // ---- azioni del tavolo ----
  const tableActions = {
    settings(m) {
      if (G.phase !== 'lobby') return 'Puoi modificare le impostazioni solo in cabina.';
      const s = G.settings;
      if (m.count !== undefined) {
        const c = Number(m.count);
        if (!MISSION_SIZES[c] || c < G.players.length) return 'Numero di pirati non valido.';
        if (c !== s.count) s.customTrips = false; // cambiano i giocatori: i numeri tornano quelli di default
        s.count = c;
      }
      if (m.timerSec !== undefined) {
        const t = Math.round(Number(m.timerSec)); // 0 = tempo infinito
        s.timerSec = t === 0 ? 0 : Math.max(30, Math.min(1800, t || 300));
      }
      if (m.reset) s.custom = false;
      if (m.resetTrips) s.customTrips = false;
      // i numeri del tavolo: quanti nel Culto; per ogni spedizione quanti in scialuppa (1-5) e quanti sabotaggi servono
      const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v)) || lo));
      if (m.cult !== undefined) { s.cult = int(m.cult, 1, maxCult(s.count)); s.customTrips = true; }
      if (m.trip && s.sizes[m.trip.i] !== undefined) {
        const i = m.trip.i;
        if (m.trip.size !== undefined) s.sizes[i] = int(m.trip.size, 1, Math.min(5, s.count));
        if (m.trip.fails !== undefined) s.fails[i] = int(m.trip.fails, 1, s.sizes[i]);
        s.fails[i] = Math.min(s.fails[i], s.sizes[i]);
        s.customTrips = true;
      }
      if (OPTIONAL_ROLES.includes(m.toggle)) {
        s.custom = true;
        s.roles[m.toggle] = !s.roles[m.toggle];
        if (m.toggle === 'oracolo' && s.roles.oracolo) s.roles.cartografo = true;
      }
      syncSettings(m.toggle);
    },
    kick(m) {
      if (G.phase !== 'lobby') return 'Non puoi far sbarcare un pirata durante la partita.';
      G.players = G.players.filter((q) => q.id !== m.id);
    },
    /** Scambia di posto due pirati al tavolo (l'ordine dei giocatori è l'ordine dei posti). Solo in cabina. */
    swapSeats(m) {
      if (G.phase !== 'lobby') return 'Puoi cambiare i posti solo in cabina.';
      const a = G.players.findIndex((q) => q.id === m.a), b = G.players.findIndex((q) => q.id === m.b);
      if (a < 0 || b < 0) return 'Pirata sconosciuto.';
      [G.players[a], G.players[b]] = [G.players[b], G.players[a]];
    },
    addBot() {
      if (!dev || G.phase !== 'lobby') return 'Disponibile solo in sviluppo.';
      if (G.players.length >= MAX_PLAYERS) return 'La ciurma è al completo.';
      const name = BOT_NAMES.find((b) => !G.players.some((p) => p.name === b));
      addPlayer(name, true);
    },
    start() {
      const n = G.players.length;
      if (G.phase !== 'lobby') return 'La partita è già in corso.';
      if (n < MIN_PLAYERS || n > MAX_PLAYERS) return `Per giocare servono da ${MIN_PLAYERS} a ${MAX_PLAYERS} pirati.`;
      if (n !== G.settings.count) return `Pirati previsti: ${G.settings.count}. Pirati a bordo: ${n}.`;
      open();
    },
    addTime() {
      if (G.phase !== 'propose') return 'Azione non disponibile in questa fase.';
      if (!G.timerEnd) return 'Il tempo è già illimitato.';
      G.timerEnd = Math.max(G.timerEnd, now()) + 60000;
    },
    skipLeader() {
      if (G.phase !== 'propose') return 'Azione non disponibile in questa fase.';
      nextLeader();
      startPropose();
    },
    next() {
      const mission = G.missions?.[G.round];
      if (G.phase === 'voteResult') {
        if (mission.proposals.at(-1).approved) {
          mission.team = G.team.slice();
          G.cards = {};
          G.phase = 'mission';
        } else if (++G.rejects >= MAX_REJECTS) {
          endGame('cult', 'Cinque squadre respinte di fila. La sfiducia ha paralizzato la ciurma e il Culto ha preso il controllo della nave.');
        } else {
          nextLeader();
          startPropose();
        }
        return;
      }
      if (G.phase === 'missionResult') {
        const won = G.missions.filter((x) => x.result === 'success').length;
        const lost = G.missions.filter((x) => x.result === 'fail').length;
        if (lost >= MISSIONS_TO_WIN) endGame('cult', 'Tre spedizioni fallite. Il rituale è completo: il Kraken emerge dalle profondità e trascina il galeone negli abissi.');
        else if (won >= MISSIONS_TO_WIN) {
          // l'Equipaggio ha portato a casa tre spedizioni: alla Lama Nera resta un colpo, se vuole
          G.strike = { by: G.players.find((q) => q.role === 'lama')?.id, early: false };
          G.phase = 'assassin';
        }
        else {
          G.round++;
          G.rejects = 0;
          nextLeader();
          startPropose();
        }
        return;
      }
      return 'Nessuna azione da far avanzare in questa fase.';
    },
    newGame() {
      if (G.phase !== 'end') return 'La partita è ancora in corso.';
      toLobby();
    },
    /**
     * Prova una scena su tutti gli schermi: trip = { island 0-4, crew 1-5, fails 0-2, egg } manda la scialuppa
     * (null la richiama), kraken = true/false scatena o calma il Kraken. Non tocca la partita.
     */
    preview(m) {
      if (m.trip !== undefined) {
        if (!m.trip) G.preview.trip = null;
        else {
          const crew = Math.min(5, Math.max(1, Math.round(Number(m.trip.crew)) || 3));
          const fails = Math.min(crew, Math.max(0, Math.round(Number(m.trip.fails)) || 0));
          G.preview.trip = {
            island: Math.min(4, Math.max(0, Math.round(Number(m.trip.island)) || 0)),
            crew,
            cards: Array.from({ length: crew }, (_, i) => (i < crew - fails ? 'success' : 'fail')),
            egg: !!m.trip.egg && fails === 2,
            id: uid(), // ogni prova è una scena nuova, anche se identica alla precedente
          };
        }
      }
      // i poteri del rito d'apertura (cult | seer | chart; null li toglie): ogni prova è una scena nuova
      if (m.vision !== undefined) {
        if (['cult', 'seer', 'chart'].includes(m.vision)) G.preview.vision = { kind: m.vision, id: uid() };
        else delete G.preview.vision;
      }
      // il colpo della Lama Nera, a tappe: prima chi colpisce esce allo scoperto, poi sceglie il bersaglio, poi si toglie
      if (m.strike) {
        const ps = G.players;
        if (ps.length < 2 || G.preview.strike?.target) delete G.preview.strike;
        else if (G.preview.strike) G.preview.strike = { ...G.preview.strike, target: ps[Math.ceil(ps.length / 2)].id, hit: true };
        else G.preview.strike = { by: ps[0].id, early: true };
      }
      if (m.kraken !== undefined) {
        G.preview.kraken = !!m.kraken;
        // chi "si rivela" nel rituale di prova: i Cultisti veri se i ruoli sono già distribuiti, altrimenti qualcuno a caso
        const real = G.players.filter((q) => isCult(q.role));
        const some = real.length ? real : shuffle(G.players.slice()).slice(0, Math.min(G.players.length, G.settings.cult));
        G.preview.cult = G.preview.kraken ? some.map((q) => q.id) : [];
      }
    },
    /**
     * Sblocca la partita quando qualcuno non può fare la sua parte (telefono spento, pirata sparito): il tavolo fa
     * avanzare la fase al posto di chi manca, nel modo più neutro possibile.
     */
    force() {
      const missing = (done) => G.players.filter((q) => !done(q));
      if (G.phase === 'intro') {
        if (G.intro.stage === 'read') G.intro.stage = 'act';
        else for (const q of missing((x) => G.intro.ready[x.id])) if (G.phase === 'intro' && G.intro.stage === 'act') playerActions.ready({}, q);
      } else if (G.phase === 'pickLeader') playerActions.chooseLeader({ id: G.players[rand(G.players.length)].id }, byId(G.chooserId));
      else if (G.phase === 'propose') { nextLeader(); startPropose(); }
      else if (G.phase === 'vote') for (const q of missing((x) => x.id in G.votes)) playerActions.vote({ approve: true }, q);
      else if (G.phase === 'mission') for (const q of G.team.map(byId).filter((x) => !(x.id in G.cards))) playerActions.play({ card: 'success' }, q);
      else if (G.phase === 'assassin') endGame('crew', 'La Lama Nera ha rinunciato al colpo. Il rituale è stato sventato e il galeone può riprendere la rotta.');
      else return 'Nessuna azione da far avanzare in questa fase.';
    },
    /** Interrompe la partita e riporta tutti in cabina. */
    abort() {
      toLobby();
    },
  };

  // ---- azioni dei giocatori ----
  const playerActions = {
    rename(m, p) {
      if (G.phase !== 'lobby') return 'Non puoi cambiare nome durante la partita.';
      const name = cleanName(m.name);
      if (!name) return 'Inserisci un nome.';
      if (G.players.some((q) => q.id !== p.id && q.name.toLowerCase() === name.toLowerCase())) return 'Questo nome è già in uso.';
      p.name = name;
    },
    leave(m, p) {
      if (G.phase !== 'lobby') return 'Non puoi sbarcare durante la partita.';
      G.players = G.players.filter((q) => q.id !== p.id);
    },
    toggleTeam(m, p) {
      if (G.phase !== 'propose' || p.id !== G.leaderId) return 'Solo il Capospedizione può scegliere la squadra.';
      if (!byId(m.id)) return 'Giocatore sconosciuto.';
      const size = G.missions[G.round].size;
      const i = G.team.indexOf(m.id);
      if (i >= 0) G.team.splice(i, 1);
      else if (G.team.length < size) G.team.push(m.id);
      else return `La scialuppa è al completo (${size}).`;
    },
    submitTeam(m, p) {
      if (G.phase !== 'propose' || p.id !== G.leaderId) return 'Solo il Capospedizione può inviare la proposta.';
      const size = G.missions[G.round].size;
      if (G.team.length !== size) return `Seleziona ${size} pirati.`;
      G.votes = {};
      G.phase = 'vote';
    },
    vote(m, p) {
      if (G.phase !== 'vote') return 'Le votazioni non sono aperte.';
      G.votes[p.id] = !!m.approve;
      const n = G.players.length;
      if (Object.keys(G.votes).length === n) {
        const yes = Object.values(G.votes).filter(Boolean).length;
        // In parità la proposta è bocciata.
        G.missions[G.round].proposals.push({ leaderId: G.leaderId, team: G.team.slice(), votes: { ...G.votes }, approved: yes * 2 > n });
        G.phase = 'voteResult';
      }
    },
    play(m, p) {
      if (G.phase !== 'mission' || !G.team.includes(p.id)) return 'Non fai parte di questa spedizione.';
      if (p.id in G.cards) return 'Hai già giocato la tua carta.';
      if (m.card !== 'success' && m.card !== 'fail') return 'Carta non valida.';
      if (m.card === 'fail' && !isCult(p.role)) return 'Solo il Culto può giocare Sabotaggio.';
      G.cards[p.id] = m.card;
      if (Object.keys(G.cards).length === G.team.length) {
        const mission = G.missions[G.round];
        const cards = Object.values(G.cards);
        mission.fails = cards.filter((c) => c === 'fail').length;
        mission.result = mission.fails >= mission.failsNeeded ? 'fail' : 'success';
        // Easter egg: con due sabotaggi, una volta su cinque la scialuppa salta in aria per mano di un ospite speciale.
        // Si decide qui perché tutti gli schermi mostrino la stessa scena.
        mission.egg = mission.fails === 2 && rand(EGG_ODDS) === 0;
        // Al tavolo si mostrano prima le riuscite e poi i sabotaggi: l'ordine non tradisce nessuno.
        G.lastCards = cards.sort((a, b) => (a === b ? 0 : a === 'success' ? -1 : 1));
        G.phase = 'missionResult';
      }
    },
    /**
     * A partita finita ognuno dice se vuole rigiocare (again) o uscire. Quando hanno risposto tutti: se nessuno esce
     * si ricomincia subito, con ruoli nuovi e un pirata estratto a sorte che nomina il primo Capospedizione;
     * altrimenti chi esce sbarca e gli altri tornano in cabina.
     */
    replay(m, p) {
      if (G.phase !== 'end') return 'La partita è ancora in corso.';
      G.replay[p.id] = !!m.again;
      if (G.players.some((q) => !(q.id in G.replay))) return;
      const leaving = G.players.filter((q) => !G.replay[q.id]);
      if (leaving.length) {
        G.players = G.players.filter((q) => G.replay[q.id]);
        toLobby();
        return;
      }
      open();
    },
    /** Rito d'apertura: "pronto". Quando lo sono tutti si passa al passo dopo; finiti i passi, un pirata estratto nomina il Capospedizione. */
    ready(m, p) {
      if (G.phase !== 'intro' || G.intro.stage !== 'act') return 'Azione non disponibile in questa fase.';
      G.intro.ready[p.id] = true;
      if (G.players.some((q) => !G.intro.ready[q.id])) return;
      G.intro.ready = {};
      G.intro.stage = 'read';
      if (++G.intro.step < G.intro.steps.length) return;
      // In sviluppo a nominare è il pirata che si chiama Marco, se c'è: così chi prova ha la mano.
      G.chooserId = (tester() || G.players[rand(G.players.length)]).id;
      G.intro = null;
      G.phase = 'pickLeader';
    },
    /** Rito d'apertura: il lettore ha letto la frase ad alta voce e va avanti: ora succede ciò che ha detto. */
    readOn(m, p) {
      if (G.phase !== 'intro' || G.intro.stage !== 'read' || p.id !== G.intro.readerId) return 'Non è il tuo turno.';
      G.intro.stage = 'act';
    },
    /** Il pirata estratto nomina il primo Capospedizione (anche sé stesso): la partita comincia. */
    chooseLeader(m, p) {
      if (G.phase !== 'pickLeader' || p.id !== G.chooserId) return 'Non spetta a te affidare il comando.';
      if (!byId(m.id)) return 'Giocatore sconosciuto.';
      G.leaderId = m.id;
      startPropose();
    },
    /**
     * La Lama Nera esce allo scoperto in qualunque momento della partita per tentare il colpo: da qui non si torna
     * indietro, deve indicare un bersaglio. Se è il Veggente vince il Culto, altrimenti l'Equipaggio.
     */
    strikeStart(m, p) {
      if (p.role !== 'lama') return 'Solo la Lama Nera può colpire.';
      if (!['propose', 'vote', 'voteResult', 'mission', 'missionResult'].includes(G.phase)) return 'Azione non disponibile in questa fase.';
      G.strike = { by: p.id, early: true };
      G.timerEnd = null;
      G.phase = 'assassin';
    },
    /** A spedizioni vinte dall'Equipaggio la Lama Nera può anche rinunciare al colpo: vince l'Equipaggio. */
    strikeDecline(m, p) {
      if (G.phase !== 'assassin' || p.role !== 'lama' || G.strike?.early) return 'Non puoi più annullare la scelta.';
      endGame('crew', 'La Lama Nera ha rinunciato al colpo. Il rituale è stato sventato e il galeone può riprendere la rotta.');
    },
    assassinate(m, p) {
      if (G.phase !== 'assassin' || p.role !== 'lama') return 'Solo la Lama Nera può colpire.';
      const t = byId(m.id);
      if (!t || t.id === p.id) return 'Non puoi scegliere questo bersaglio.';
      G.assassinTarget = t.id;
      G.strike = { ...G.strike, by: p.id, target: t.id, hit: t.role === 'veggente' };
      if (t.role === 'veggente') endGame('cult', `La Lama Nera ha eliminato il Veggente delle Maree (${t.name}). L’Equipaggio ha perso la sua guida e il Culto ha la strada libera.`);
      else endGame('crew', `La Lama Nera ha colpito ${t.name}, ma il vero Veggente è ancora in vita. La nave può finalmente riprendere la rotta.`);
    },
  };

  /**
   * Solo in sviluppo: i pirati finti fanno la loro parte da soli, così si può provare una partita con pochi telefoni.
   * Approvano sempre la squadra, giocano Riuscita, da Capospedizione scelgono i primi della lista, e la Lama Nera finta tira a caso.
   */
  function botsPlay() {
    for (let guard = 0; guard < 40; guard++) {
      const bots = G.players.filter((p) => p.bot);
      const mission = G.missions?.[G.round];
      let who, m;
      if (G.phase === 'propose' && (who = bots.find((p) => p.id === G.leaderId))) {
        const pick = G.players.find((p) => !G.team.includes(p.id));
        m = G.team.length < mission.size ? { type: 'toggleTeam', id: pick.id } : { type: 'submitTeam' };
      } else if (G.phase === 'vote' && (who = bots.find((p) => !(p.id in G.votes)))) m = { type: 'vote', approve: true };
      else if (G.phase === 'mission' && (who = bots.find((p) => G.team.includes(p.id) && !(p.id in G.cards)))) m = { type: 'play', card: 'success' };
      else if (G.phase === 'end' && Object.keys(G.replay).length && (who = bots.find((p) => !(p.id in G.replay)))) m = { type: 'replay', again: true }; // seguono il primo che risponde
      else if (G.phase === 'intro' && G.intro.stage === 'read' && (who = bots.find((p) => p.id === G.intro.readerId))) m = { type: 'readOn' };
      else if (G.phase === 'intro' && G.intro.stage === 'act' && (who = bots.find((p) => !G.intro.ready[p.id]))) m = { type: 'ready' };
      else if (G.phase === 'pickLeader' && (who = bots.find((p) => p.id === G.chooserId))) m = { type: 'chooseLeader', id: G.players[rand(G.players.length)].id };
      else if (G.phase === 'assassin' && (who = bots.find((p) => p.role === 'lama'))) m = { type: 'assassinate', id: G.players.filter((p) => p.id !== who.id)[rand(G.players.length - 1)].id };
      else return;
      if (playerActions[m.type](m, who)) return;
    }
  }

  /** Esegue un'azione. → messaggio d'errore, oppure undefined se è andata. */
  function act(actor, m) {
    const error = perform(actor, m);
    if (dev && !error) botsPlay();
    return error;
  }
  function perform(actor, m) {
    const type = String(m?.type);
    if (Object.hasOwn(tableActions, type)) {
      if (!actor.table) return 'Puoi farlo solo dal tavolo (PC).';
      return tableActions[type](m);
    }
    if (Object.hasOwn(playerActions, type)) {
      if (!actor.player) return 'Non risulti a bordo. Ricarica la pagina.';
      return playerActions[type](m, actor.player);
    }
    return 'Azione sconosciuta.';
  }

  /**
   * Da chiamare ogni secondo: se il tempo per scegliere la squadra è scaduto, la spedizione non parte e il comando
   * passa al pirata accanto (non conta come bocciatura). → true se qualcosa è cambiato.
   */
  function tick() {
    if (G.phase !== 'propose' || !G.timerEnd || now() < G.timerEnd) return false;
    nextLeader();
    startPropose();
    if (dev) botsPlay();
    return true;
  }

  return { state: G, join, act, view, byToken, connected, tick };
}
