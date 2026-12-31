// Testi e illustrazioni dei ruoli. Le regole (chi vede chi, quanti per partita) stanno nel server.
// side: 'crew' = Equipaggio, 'cult' = Culto dell'Abisso. art: file in public/assets/posters/, nell'ordine in cui
// vengono usati: il primo è l'illustrazione di default, gli altri servono quando il ruolo compare più volte.
// desc = cosa sa o può fare il ruolo; lore = due righe di colore, in corsivo nella pergamena.
export const ROLES = {
  marinaio:   { name: 'Marinaio', title: 'Il Marinaio', sub: 'Una vita sul ponte', art: ['marinaio-n2', 'marinaio-n3', 'marinaio-n1', 'marinaio-n4'], side: 'crew', short: 'Nessuna informazione speciale',
    desc: 'Non hai informazioni o abilità speciali. Osserva la ciurma e decidi di chi fidarti.',
    lore: 'Conosci questa nave come il palmo della tua mano. Dei segreti che si celano a bordo, invece, sai ben poco. Ti restano l’esperienza e il tuo istinto.' },
  veggente:   { name: 'Veggente delle Maree', title: 'Veggente delle Maree', sub: 'Lettore dei presagi', art: ['veggente'], side: 'crew', short: 'Riconosce il Culto',
    desc: 'Conosci l’identità dei membri del Culto, tranne quella dell’Araldo del Kraken.',
    lore: 'Nelle maree hai scorto i volti di chi trama contro la nave. Sai di chi diffidare, ma dovrai guidare l’Equipaggio senza rivelare il tuo dono.' },
  cartografo: { name: 'Cartografo', title: 'Il Cartografo', sub: 'Custode delle rotte', art: ['cartografo-2'], side: 'crew', short: 'Cerca il vero Veggente',
    desc: 'Riconosci il Veggente delle Maree. Se è presente il Falso Oracolo, vedi entrambi senza poterli distinguere.',
    lore: 'Hai trascorso la vita a tracciare rotte attraverso acque sconosciute. Ora devi affidarti a chi sa leggere il mare, ma qualcuno potrebbe trarti in inganno.' },
  cultista:   { name: 'Cultista', title: 'Il Cultista', sub: 'Devoto del Kraken', art: ['cultista-2', 'cultista-1'], side: 'cult', short: 'Seguace del Culto',
    desc: 'Fai parte del Culto e non possiedi abilità speciali.',
    lore: 'Da tempo attendi il risveglio del Kraken. Confonditi tra i marinai e sabota le spedizioni: ogni fallimento avvicina il dio del mare.' },
  lama:       { name: 'Lama Nera', title: 'Lama Nera', sub: 'Sicario del Culto', art: ['lama'], side: 'cult', short: 'Può eliminare il Veggente',
    desc: 'Puoi rivelarti e colpire un pirata durante la partita, anche prima che si concludano le spedizioni. Se è il Veggente, vince il Culto; altrimenti vince l’Equipaggio. Dopo la terza spedizione riuscita puoi anche rinunciare al colpo.',
    lore: 'Il Veggente è l’ostacolo più pericoloso al rituale. Ti è stato affidato un compito preciso: trovare chi legge le maree e metterlo a tacere.' },
  oracolo:    { name: 'Falso Oracolo', title: 'Falso Oracolo', sub: 'Artefice dell’inganno', art: ['oracolo'], side: 'cult', short: 'Inganna il Cartografo',
    desc: 'Agli occhi del Cartografo, potresti essere il Veggente delle Maree.',
    lore: 'Hai imparato a imitare i presagi del Veggente. Se riuscirai a guadagnarti la fiducia del Cartografo, sarà l’Equipaggio stesso ad aiutarti a sabotare le spedizioni.' },
  araldo:     { name: 'Araldo del Kraken', title: 'Araldo del Kraken', sub: 'Eletto del dio del mare', art: ['araldo'], side: 'cult', short: 'Nascosto al Veggente',
    desc: 'Il Veggente delle Maree non conosce la tua identità.',
    lore: 'Hai consacrato la tua vita al Kraken. Il dio del mare ti sottrae alle visioni del Veggente: sta a te sfruttare questo vantaggio per portare a termine il rituale.' },
  naufrago:   { name: 'Naufrago', title: 'Il Naufrago', sub: 'Sopravvissuto all’abisso', art: ['naufrago'], side: 'cult', short: 'Isolato dagli altri Cultisti',
    desc: 'Non conosci gli altri membri del Culto e loro non conoscono te.',
    lore: 'La ciurma ti ha raccolto tra i resti di un relitto. Nessuno sa che devi la tua vita al Kraken, né che sei salito a bordo per ripagare quel debito.' },
};

/** Ruoli che il tavolo può mettere o togliere dal mazzo (stessa lista di server/rules.js). */
export const OPTIONAL = ['cartografo', 'araldo', 'oracolo', 'naufrago'];
export const CREW_ORDER = ['veggente', 'cartografo', 'marinaio'];
export const CULT_ORDER = ['lama', 'araldo', 'oracolo', 'naufrago', 'cultista'];

/** Durate proposte per la scelta della squadra, in secondi. 0 = senza limite. */
export const TIMERS = [60, 120, 180, 300, 480, 600, 0];
export const fmtTimer = (t) => (t ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : '∞');

/**
 * La spedizione da mostrare nella scena del mare (vedi sea/rowboat.js), uguale su tutti gli schermi.
 * In partita: mentre si giocano le carte la scialuppa aspetta accanto al galeone; a carte scoperte parte, e le
 * carte (riuscite prima, sabotaggi dopo) decidono come va. Fuori da una spedizione vale la prova lanciata dal
 * tavolo (S.preview.trip), se c'è.
 */
export function missionTrip(S) {
  if (S.phase === 'mission') return { island: S.round, crew: S.team.length, cards: null, egg: false };
  if (S.phase === 'missionResult') return { island: S.round, crew: S.team.length, cards: S.lastCards, egg: !!S.missions[S.round].egg };
  return S.preview?.trip || null;
}

/** Il Kraken arriva quando vince il Culto, o quando il tavolo lo prova. */
export const krakenLoose = (S) => (S.winner === 'cult' && !S.strike?.target) || !!S.preview?.kraken; // dopo il colpo della Lama Nera c'è la sua scena, non il Kraken

/** Esiti delle spedizioni già chiuse, una per isola, per colorare i medaglioni. */
export const missionResults = (S) => S.missions.map((m) => m.result);

/** Chi si rivela nel rituale che chiama il Kraken: i Cultisti a fine partita, o quelli scelti per la prova. */
export const cultIds = (S) => (S.winner === 'cult' ? S.players.filter((p) => ROLES[p.role]?.side === 'cult').map((p) => p.id) : S.preview?.cult || []);

/**
 * Ciò che la partita mette sul tavolo oltre alle postazioni (vedi sea/seats.js):
 *  - team: mentre si sceglie e si vota la squadra, i nastri coi nomi dei candidati che partono dalla pergamena del Capospedizione;
 *  - kit: a squadra approvata, chi parte riceve tante monete quanto il numero della spedizione (alla quinta un sacchetto)
 *    e una piccola pergamena: è la carta che giocherà.
 */
export function tableExtras(S) {
  const name = (id) => S.players.find((p) => p.id === id)?.name || '?';
  const picking = ['propose', 'vote', 'voteResult'].includes(S.phase) && S.team.length > 0;
  const away = S.phase === 'mission' || S.phase === 'missionResult';
  return {
    team: picking ? { leaderId: S.leaderId, names: S.team.map(name) } : null,
    kit: away ? { ids: S.team, round: S.round, played: S.players.filter((p) => p.played).map((p) => p.id) } : null,
  };
}

/** Le postazioni da passare a <Sea>: chi siede dove, chi guarda, e ciò che la partita ha messo sul tavolo. */
export function seatsOf(S, meId) {
  return {
    players: S.players.map((p) => ({ id: p.id, name: p.name, away: !p.connected })),
    meId,
    leaderId: S.phase === 'lobby' ? null : S.leaderId,
    cultIds: cultIds(S),
    ...tableExtras(S),
  };
}

/** La frase che il lettore dice ad alta voce a ogni passo del rito d'apertura. intro = S.intro. */
export function introLine(intro) {
  return {
    cards: 'Pirati, aprite le vostre pergamene e scoprite in segreto il vostro ruolo.',
    cult: `I membri del Culto del Kraken scoprono ora l’identità dei propri alleati.${intro.naufrago ? ' Il Naufrago, invece, resta all’oscuro e non viene riconosciuto dagli altri.' : ''}`,
    seer: `Il Veggente delle Maree scopre ora chi serve il Kraken.${intro.araldo ? ' L’Araldo del Kraken rimane nascosto ai suoi occhi.' : ''}`,
    chart: `Il Cartografo scopre ora chi potrebbe essere il Veggente delle Maree.${intro.oracolo ? ' Vedrà due nomi: uno appartiene al Veggente, l’altro al Falso Oracolo.' : ''}`,
  }[intro.step];
}

/** Il lettore ha appena letto il passo del Veggente: va in scena la visione sul mare, per tutti. */
export const seerActs = (S) => S.intro?.step === 'seer' && S.intro.stage === 'act';

/**
 * Per <Sea>, durante il rito d'apertura (ciò che ho scoperto sparisce quando metto Pronto): omen = la visione del Veggente è in scena (per tutti);
 * lore = ciò che io ho scoperto, da stendere in bigliettini davanti a me (fresh: l'ho scoperto proprio a questo passo).
 */
export function visionsOf(S, meId = S.me?.id) {
  // prova lanciata dal tavolo (tasti 1-2-3): ogni schermo "scopre" i due pirati che gli siedono dopo
  const test = S.preview?.vision;
  if (test) {
    const i = Math.max(0, S.players.findIndex((p) => p.id === meId));
    const people = [1, 3].map((k) => S.players[(i + k) % S.players.length]).filter((p, n, all) => p && p.id !== meId && all.indexOf(p) === n);
    return { omen: test.kind === 'seer' ? `seer${test.id}` : '', lore: { kind: test.kind, people, fresh: true, id: test.id } };
  }
  const me = S.me;
  const kind = !me?.knows ? null : me.cult ? 'cult' : me.role === 'veggente' ? 'seer' : 'chart';
  return {
    omen: seerActs(S) ? 'seer' : '',
    lore: kind && me.knows.list.length ? { kind, people: me.knows.list, fresh: true } : null,
  };
}
