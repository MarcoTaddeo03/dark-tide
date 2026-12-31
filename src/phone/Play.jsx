import { useEffect, useState } from 'react';
import { ROLES, introLine } from '../shared/roles.js';
import Countdown from '../shared/Countdown.jsx';
import { Sheet } from '../shared/sheets.jsx';

// Le schermate di partita del telefono: pergamene che si aprono sopra il tavolo quando tocca a me fare qualcosa
// (scegliere la squadra, votarla, giocare la carta della spedizione, colpire da Lama Nera). Ognuna si può arrotolare
// un momento per guardare il tavolo e riaprire dal tasto in basso. In alto, una riga dice sempre a che punto siamo.

const nameOf = (S, id) => S.players.find((p) => p.id === id)?.name || '?';

export default function Play({ S, send, poke = 0 }) {
  const me = S.me;
  const mission = S.missions[S.round];
  const leader = S.leaderId === me.id;
  const onTeam = S.team.includes(me.id);
  const mine = S.players.find((p) => p.id === me.id);

  // cosa mi tocca adesso: decide quale pergamena aprire
  const task =
    S.phase === 'propose' && leader ? 'team'
    : S.phase === 'vote' && me.myVote === undefined ? 'vote'
    : S.phase === 'voteResult' ? 'tally'
    : S.phase === 'mission' && onTeam && !mine.played ? 'card'
    : S.phase === 'assassin' && me.role === 'lama' ? 'strike'
    : S.phase === 'end' && mine.again === undefined ? 'replay'
    : S.phase === 'pickLeader' && S.chooserId === me.id ? 'leader'
    : null;
  // la pergamena si apre da sola ogni volta che cambia il compito (o la proposta su cui votare)
  const stamp = `${task}|${S.round}|${mission?.proposals.length}|${S.leaderId}|${S.intro?.step}`;
  const [open, setOpen] = useState(true);
  useEffect(() => { if (poke) setOpen(true); }, [poke]); // toccato il rotolo sul tavolo: si riapre
  useEffect(() => {
    setOpen(true);
    // ha vinto il Culto: prima si guarda il Kraken; la domanda sulla rivincita si apre da sola a spettacolo finito
    // e dopo il colpo della Lama Nera, la sua scena
    const show = S.strike?.target ? 9000 : S.winner === 'cult' ? 30000 : 0;
    if (task !== 'replay' || !show) return;
    setOpen(false);
    const id = setTimeout(() => setOpen(true), show);
    return () => clearTimeout(id);
  }, [stamp]); // eslint-disable-line react-hooks/exhaustive-deps

  // riga di stato, in basso a sinistra: poche parole
  const left = (list) => list.length;
  const status = {
    intro: S.intro?.step === 'warn' ? 'Si salpa' : S.intro?.stage === 'read' ? `${nameOf(S, S.intro.readerId)} sta leggendo` : { cards: 'Scopri il tuo ruolo', cult: 'Il Culto si riconosce', seer: 'Il Veggente scruta le maree', chart: 'Il Cartografo cerca il Veggente' }[S.intro?.step],
    propose: leader ? 'Scegli la squadra' : `${nameOf(S, S.leaderId)} sceglie · ${S.team.length}/${mission.size}`,
    vote: me.myVote === undefined ? 'Vota la proposta' : `Voto inviato · mancano ${left(S.players.filter((p) => !p.voted))}`,
    voteResult: mission?.proposals.at(-1)?.approved ? 'Squadra approvata' : 'Squadra respinta',
    mission: onTeam && !mine.played ? 'Gioca la tua carta' : `Carte in attesa: ${left(S.team.filter((id) => !S.players.find((p) => p.id === id).played))}`,
    missionResult: 'Spedizione in corso',
    assassin: me.role === 'lama' ? 'Scegli il bersaglio' : `${nameOf(S, S.strike?.by)} si rivela: è la Lama Nera`,
    end: mine.again === undefined ? (S.winner === 'crew' ? 'L’Equipaggio ha vinto' : 'Il Culto ha vinto') : `Rivincita · mancano ${left(S.players.filter((p) => p.again === undefined))}`,
    pickLeader: S.chooserId === me.id ? 'Affida il comando' : `${nameOf(S, S.chooserId)} affida il comando`,
  }[S.phase];
  const reopen = { team: 'Scegli la squadra', vote: 'Vota la proposta', card: 'Gioca la carta', strike: 'Scegli il bersaglio', tally: 'Consulta i voti', replay: 'Rivincita?', leader: 'Affida il comando' }[task];

  const peek = () => setOpen(false);
  return (
    <>
      <div className="play-status">{status}</div>
      <Countdown end={S.timerEnd} serverNow={S.now} />
      {task && !open && reopen && <button className="play-reopen" onClick={() => setOpen(true)}>{reopen}</button>}
      {open && task === 'team' && <TeamSheet S={S} send={send} onPeek={peek} />}
      {open && task === 'vote' && <VoteSheet S={S} send={send} onPeek={peek} />}
      {open && task === 'tally' && <TallySheet S={S} onClose={peek} />}
      {open && task === 'card' && <CardSheet S={S} send={send} onPeek={peek} />}
      {open && task === 'strike' && <StrikeSheet S={S} send={send} onPeek={peek} />}
      {S.phase === 'intro' && <Intro S={S} send={send} />}
      {open && task === 'replay' && <ReplaySheet S={S} send={send} onPeek={peek} />}
      {open && task === 'leader' && (
        <PickSheet S={S} onPeek={peek} lead="La sorte ha scelto te" title="A chi affidi il primo comando?" confirm="Nomina" everyone onPick={(id) => send('chooseLeader', { id })} />
      )}
    </>
  );
}

/**
 * Il rito d'apertura.
 *  - Avviso: a tutti una pergamena chiede di non mostrare il telefono; si chiude con "Iniziamo".
 *  - A ogni passo il lettore estratto ha la frase a tutto schermo: la legge ad alta voce e preme Avanti. Solo allora
 *    succede ciò che la frase dice, e tutti hanno in basso a destra "Pronto", con sopra i nomi di chi manca.
 */
function Intro({ S, send }) {
  const { intro, me } = S;
  const waiting = intro.waiting.map((id) => nameOf(S, id));
  const ready = !intro.waiting.includes(me.id);
  // il Pronto si sblocca dopo 5 secondi: prima va vista l'animazione del passo
  const [left, setLeft] = useState(5);
  useEffect(() => {
    setLeft(5);
    if (intro.stage !== 'act' || intro.step === 'warn') return;
    const id = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(id);
  }, [intro.step, intro.stage]);
  if (intro.step === 'warn' && !ready) {
    return (
      <Sheet decision className="play-sheet">
        <p className="sheet-faction">Prima di salpare</p>
        <h2>Tieni il tuo ruolo segreto</h2>
        <p>Durante il rito, tieni lo schermo rivolto verso di te. Le informazioni che riceverai non devono essere viste dagli altri.</p>
        <div className="sheet-actions"><button className="sheet-btn danger" onClick={() => send('ready')}>Inizia</button></div>
      </Sheet>
    );
  }
  if (intro.stage === 'read') {
    if (intro.readerId !== me.id) return null;
    return (
      <Sheet decision className="play-sheet intro-sheet">
        <p className="sheet-faction">Leggi ad alta voce</p>
        <h2>{introLine(intro)}</h2>
        <div className="sheet-actions"><button className="sheet-btn danger" onClick={() => send('readOn')}>Avanti</button></div>
      </Sheet>
    );
  }
  const wait = left > 0 && intro.step !== 'warn';
  return (
    <div className="ready-box">
      <ul>{waiting.map((n) => <li key={n}>{n}</li>)}</ul>
      <button className={ready || wait ? 'done' : ''} disabled={ready || wait} onClick={() => send('ready')}>{ready ? 'Pronto ✓' : wait ? `Pronto · ${left}` : 'Pronto'}</button>
    </div>
  );
}

/** Gli slot della squadra: tanti quanti ne servono; ognuno si riempie con una croce d'inchiostro. */
function Slots({ filled, size }) {
  return (
    <div className="team-slots" aria-label={`${filled} di ${size} scelti`}>
      {Array.from({ length: size }, (_, i) => <span key={i} className={i < filled ? 'on' : ''}><Cross /></span>)}
    </div>
  );
}

/** Il Capospedizione sceglie la squadra: in alto gli slot da riempire, sotto la ciurma con una casella da crociare. */
function TeamSheet({ S, send, onPeek }) {
  const size = S.missions[S.round].size;
  const full = S.team.length === size;
  return (
    <Sheet decision onPeek={onPeek} className="play-sheet">
      <p className="sheet-faction">Spedizione {['I', 'II', 'III', 'IV', 'V'][S.round]} · Sei al comando</p>
      <h2>Chi sale in scialuppa?</h2>
      <Slots filled={S.team.length} size={size} />
      <ul className="pick-list">
        {S.players.map((p) => {
          const on = S.team.includes(p.id);
          return (
            <li key={p.id}>
              <button className={on ? 'on' : ''} disabled={!on && full} onClick={() => send('toggleTeam', { id: p.id })}>
                <span className="pick-box"><Cross /></span>
                {p.name}{p.id === S.me.id && <em> (tu)</em>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="sheet-actions">
        <button className="sheet-btn danger" disabled={!full} onClick={() => send('submitTeam')}>
          {full ? 'Proponi la squadra' : `Scegli ancora ${size - S.team.length}`}
        </button>
      </div>
    </Sheet>
  );
}

/** Tutti votano la squadra proposta: tenerla o cambiarla. */
function VoteSheet({ S, send, onPeek }) {
  return (
    <Sheet decision onPeek={onPeek} className="play-sheet">
      <p className="sheet-faction">Proposta di {nameOf(S, S.leaderId)} · {S.rejects} di 5 rifiuti</p>
      <h2>Approvi la squadra?</h2>
      <ul className="team-names">{S.team.map((id) => <li key={id}>{nameOf(S, id)}</li>)}</ul>
      <div className="sheet-actions">
        <button className="sheet-btn" onClick={() => send('vote', { approve: true })}>Approva</button>
        <button className="sheet-btn" onClick={() => send('vote', { approve: false })}>Respingi</button>
      </div>
    </Sheet>
  );
}

/** A voti scoperti: chi ha detto cosa. */
function TallySheet({ S, onClose }) {
  const last = S.missions[S.round].proposals.at(-1);
  const keep = S.players.filter((p) => last.votes[p.id]), change = S.players.filter((p) => !last.votes[p.id]);
  return (
    <Sheet onClose={onClose} className="play-sheet">
      <p className="sheet-faction">{keep.length} a favore · {change.length} contrari</p>
      <h2>{last.approved ? 'Squadra approvata' : 'Squadra respinta'}</h2>
      <div className="tally">
        <div><h4>Favorevoli</h4><ul>{keep.map((p) => <li key={p.id}>{p.name}</li>)}</ul></div>
        <div><h4>Contrari</h4><ul>{change.map((p) => <li key={p.id}>{p.name}</li>)}</ul></div>
      </div>
      <p>{last.approved ? 'La squadra può salire a bordo della scialuppa.' : 'Il comando passa al pirata successivo.'}</p>
    </Sheet>
  );
}

/**
 * Chi è in scialuppa gioca la sua carta. Due tasti identici, senza colori; quale dei due sia Riuscita e quale
 * Sabotaggio cambia a ogni spedizione e da pirata a pirata, così chi guarda la mano non capisce cosa è stato scelto.
 */
function CardSheet({ S, send, onPeek }) {
  const flip = [...S.me.id].reduce((n, ch) => n + ch.charCodeAt(0), S.round * 7 + S.missions[S.round].proposals.length) % 2 === 1;
  const options = [['success', 'Riuscita', <Tick key="t" />], ['fail', 'Sabotaggio', <Cross key="c" />]];
  if (flip) options.reverse();
  return (
    <Sheet decision onPeek={onPeek} className="play-sheet">
      <p className="sheet-faction">Spedizione {['I', 'II', 'III', 'IV', 'V'][S.round]} · Sei in scialuppa</p>
      <h2>Gioca la tua carta</h2>
      <p>La tua scelta resta segreta. Solo i membri del Culto possono sabotare la spedizione.</p>
      <div className="card-choice">
        {options.map(([card, label, icon]) => (
          <button key={card} onClick={() => send('play', { card })}>{icon}<span>{label}</span></button>
        ))}
      </div>
    </Sheet>
  );
}

/** A partita finita: com'è andata, chi era chi, e la domanda: si rigioca? Se nessuno esce si riparte subito. */
function ReplaySheet({ S, send, onPeek }) {
  const crew = S.winner === 'crew';
  // dopo il colpo della Lama Nera: a ognuno se ha vinto o perso, e se il colpo ha trovato il Veggente
  const won = (ROLES[S.me.role]?.side === 'crew') === crew;
  const lead = S.strike?.target ? (S.strike.hit ? 'Il Veggente è stato eliminato' : 'Il Veggente è ancora in vita') : crew ? 'Il galeone è salvo' : 'La nave è perduta';
  const title = S.strike?.target ? (won ? 'Hai vinto' : 'Hai perso') : crew ? 'L’Equipaggio ha vinto' : 'Il Culto del Kraken ha vinto';
  return (
    <Sheet decision onPeek={onPeek} className="play-sheet">
      <p className="sheet-faction">{lead}</p>
      <h2>{title}</h2>
      <p>{S.endReason}</p>
      <ul className="team-names roles">{S.players.map((p) => <li key={p.id}>{p.name} <em>{ROLES[p.role]?.name}</em></li>)}</ul>
      <div className="sheet-actions">
        <button className="sheet-btn" onClick={() => send('replay', { again: false })}>Esci</button>
        <button className="sheet-btn danger" onClick={() => send('replay', { again: true })}>Rigioca</button>
      </div>
    </Sheet>
  );
}

/** Scegliere un pirata da una lista e confermare. everyone = posso scegliere anche me stesso. */
function PickSheet({ S, onPeek, lead, title, confirm, everyone = false, onPick, extra }) {
  const [pick, setPick] = useState(null);
  return (
    <Sheet decision onPeek={onPeek} className="play-sheet">
      <p className="sheet-faction">{lead}</p>
      <h2>{title}</h2>
      <ul className="pick-list">
        {S.players.filter((p) => everyone || p.id !== S.me.id).map((p) => (
          <li key={p.id}><button className={pick === p.id ? 'on' : ''} onClick={() => setPick(p.id)}><span className="pick-box"><Cross /></span>{p.name}{p.id === S.me.id && <em> (tu)</em>}</button></li>
        ))}
      </ul>
      <div className="sheet-actions">{extra}<button className="sheet-btn danger" disabled={!pick} onClick={() => onPick(pick)}>{confirm}</button></div>
    </Sheet>
  );
}

/** Tre spedizioni riuscite: la Lama Nera indica chi crede sia il Veggente delle Maree. */
function StrikeSheet({ S, send, onPeek }) {
  // a spedizioni vinte dall'Equipaggio può anche rinunciare; se è uscita allo scoperto da sola, deve colpire
  const late = !S.strike?.early;
  return (
    <PickSheet S={S} onPeek={onPeek} lead={late ? 'Tre spedizioni riuscite · Ti resta un colpo' : 'La tua identità è svelata · Un solo colpo'}
      title="Chi credi sia il Veggente?" confirm="Colpisci" onPick={(id) => send('assassinate', { id })}
      extra={late && <button className="sheet-btn" onClick={() => send('strikeDecline')}>Rinuncia</button>} />
  );
}

const Cross = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.500c4 3.500 9 8.500 14 13M19 5c-4.500 4-9.500 9-14 14" fill="none" stroke="currentColor" strokeWidth="2.800" strokeLinecap="round" /></svg>;
const Tick = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 12.500l5 5L19.500 7" fill="none" stroke="currentColor" strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round" /></svg>;
