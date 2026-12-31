import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import Tabletop, { Light } from './Tabletop.jsx';
import Props from './Props.jsx';
import Lobby from './Lobby.jsx';
import Rules from './Rules.jsx';
import { introLine, seerActs, visionsOf, krakenLoose, missionResults, missionTrip, seatsOf } from '../shared/roles.js';
import Countdown from '../shared/Countdown.jsx';
import { ConfirmSheet } from '../shared/sheets.jsx';
import { toast } from '../shared/toast.jsx';
import { Hints } from './controls.jsx';

const Sea = lazy(() => import('../sea/Sea.jsx'));

// Il tavolo è disegnato su un palco fisso di 1600×900 e poi scalato per riempire lo schermo:
// tutte le misure in table.css sono pixel di questo palco.
const STAGE_W = 1600;
const STAGE_H = 900;

function useStageScale() {
  useEffect(() => {
    const fit = () => {
      const s = Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H);
      document.documentElement.style.setProperty('--s', s);
    };
    fit();
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);
}

/** Vista del PC: schermo condiviso che tutti guardano. Non mostra mai segreti. */
export default function Table({ S, send }) {
  useStageScale();
  const [rules, setRules] = useState(false);
  const [testMode, setTestMode] = useState(false); // tasti di prova (T): nascosti finché non servono
  const [ask, setAsk] = useState(null); // azione delicata in attesa di conferma: 'abort' | { kick: giocatore }
  const [peek, setPeek] = useState(false); // in cabina: dare un'occhiata al mare
  const [seat, setSeat] = useState(-1); // prova (tasto P): guardare il tavolo dal posto di un giocatore; -1 = vista del tavolo
  const viewer = S.players[seat] || null;
  const inLobby = S.phase === 'lobby';
  const kraken = krakenLoose(S); // ha vinto il Culto (o il tavolo lo sta provando): arriva il Kraken
  const trip = missionTrip(S);   // la spedizione in corso, vera o di prova
  const canStart = inLobby && S.players.length === S.settings.count;
  const nextIsland = useRef(0);

  // ── la partita va avanti da sola dal tavolo, con le pause giuste; il tasto ↵ salta l'attesa ──
  const [tripOver, setTripOver] = useState(-1); // la scena della spedizione di questo turno è finita
  const flow = {
    end: { label: 'Chiudi la partita e torna in cabina', action: 'newGame' },
    // quando qualcuno non può fare la sua parte, il tavolo sblocca la fase (con conferma)
    ...Object.fromEntries(['intro', 'pickLeader', 'propose', 'vote', 'mission', 'assassin'].map((ph) => [ph, { label: 'Sblocca se qualcuno è fermo', ask: 'force' }])),
    voteResult: { label: 'Avanti', action: 'next', after: 6500 },
    missionResult: { label: 'Avanti', action: 'next', after: tripOver === S.round ? 3500 : 45000 },
  }[S.phase];
  const flowKey = `${S.phase}|${S.round}|${S.missions[S.round]?.proposals.length}|${tripOver}`;
  useEffect(() => {
    if (!flow?.after) return;
    const id = setTimeout(() => send(flow.action), flow.after);
    return () => clearTimeout(id);
  }, [flowKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const leaderName = S.players.find((p) => p.id === S.leaderId)?.name;
  const status = {
    intro: S.intro && (S.intro.stage === 'read' ? `${S.players.find((p) => p.id === S.intro.readerId)?.name} legge il rito` : `${S.intro.step === 'warn' ? 'Preparativi · ' : ''}In attesa di: ${S.intro.waiting.map((id) => S.players.find((p) => p.id === id)?.name).join(', ')}`),
    propose: `${leaderName} forma la squadra · ${S.team.length} di ${S.missions[S.round]?.size}`,
    vote: `Voto sulla squadra di ${leaderName} · Mancano ${S.players.filter((p) => !p.voted).length}`,
    voteResult: S.missions[S.round]?.proposals.at(-1)?.approved ? 'Squadra approvata' : `Squadra respinta · ${S.rejects + 1} di 5`,
    mission: `Carte della spedizione · Mancano ${S.team.filter((id) => !S.players.find((p) => p.id === id)?.played).length}`,
    missionResult: 'Spedizione in corso',
    assassin: `${S.players.find((p) => p.id === S.strike?.by)?.name || 'La Lama Nera'} è la Lama Nera · Sta scegliendo il bersaglio`,
    end: `${S.winner === 'crew' ? 'L’Equipaggio ha vinto' : 'Il Culto del Kraken ha vinto'} · Rivincita: ${S.players.filter((p) => p.again !== undefined).length} di ${S.players.length} hanno risposto`,
    pickLeader: `${S.players.find((p) => p.id === S.chooserId)?.name} affida il primo comando`,
  }[S.phase];
  /** Prova la scialuppa su tutti gli schermi: se è già in mare la richiama, altrimenti la manda all'isola successiva. */
  const tryBoat = (fails, egg = false) => {
    if (S.preview.trip) return send('preview', { trip: null });
    const island = nextIsland.current++ % 5;
    send('preview', { trip: { island, crew: Math.max(fails + 1, 2 + (island % 4)), fails, egg } });
  };
  const atSea = !inLobby || peek; // a partita iniziata il tavolo è il mare

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'r') setRules((v) => !v);
      else if (k === 'm' && inLobby) setPeek((v) => !v);
      // prove: passano dal server, così le vedono tutti gli schermi collegati
      else if (k === 't') setTestMode((v) => !v);
      else if (!testMode && 'p12345ksxz'.includes(k)) return; // i tasti di prova funzionano solo in modalità prova
      else if (k === 'p') setSeat((i) => (i + 1 >= S.players.length ? -1 : i + 1));
      else if (k === 'k') send('preview', { kraken: !S.preview.kraken });
      else if (k === '5') send('preview', { strike: true });
      else if ('1234'.includes(k)) send('preview', { vision: [null, 'cult', 'seer', 'chart', null][k] });
      else if (k === 's') tryBoat(0);
      else if (k === 'x') tryBoat(1);
      else if (k === 'z') tryBoat(2, true);
      else if (k === 'escape') setRules(false);
      else if (k === 'enter' && canStart && !rules && !peek) send('start');
      else if (k === 'enter' && flow) (flow.ask ? setAsk(flow.ask) : send(flow.action));
      else if (k === 'f' && S.dev && inLobby) send('addBot');
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [canStart, rules, peek, inLobby, S.dev, S.preview, S.players.length, S.phase, testMode, send]); // eslint-disable-line react-hooks/exhaustive-deps

  const hints = [
    inLobby && !peek && { k: '↵', label: 'Distribuisci le carte', off: !canStart },
    flow && { k: '↵', label: flow.label },
    inLobby && { k: 'M', label: peek ? 'Torna in cabina' : 'Guarda il mare' },
    { k: 'R', label: 'Regole' },
    atSea && S.players.length > 0 && testMode && { k: 'P', label: viewer ? `Posto di ${viewer.name}` : 'Cambia posto' },
    atSea && testMode && { k: '1 2 3', label: 'Culto · Veggente · Cartografo' },
    atSea && S.preview.vision && testMode && { k: '4', label: 'Nascondi i bigliettini' },
    atSea && testMode && { k: '5', label: !S.preview.strike ? 'Lama Nera' : S.preview.strike.target ? 'Concludi il colpo' : 'Scegli il bersaglio' },
    atSea && testMode && { k: 'K', label: S.preview.kraken ? 'Calma il mare' : 'Prova il Kraken' },
    atSea && testMode && { k: 'S', label: S.preview.trip ? 'Richiama la scialuppa' : 'Prova la scialuppa' },
    atSea && !S.preview.trip && testMode && { k: 'X', label: 'Prova con sabotaggio' },
    atSea && !S.preview.trip && testMode && { k: 'Z', label: 'Easter egg' },
    inLobby && !peek && S.dev && { k: 'F', label: 'Pirata di prova (solo sviluppo)' },
  ].filter(Boolean);

  return (
    <div className="table-view">
      {atSea && (
        <Suspense fallback={null}>
          <Sea
            kraken={kraken}
            verdict={S.endReason}
            seats={seatsOf(S, viewer?.id ?? null)}
            onMissionEnd={() => setTripOver(S.round)}
            expedition={trip}
            strike={S.strike || S.preview.strike}
            {...(S.preview.vision ? visionsOf(S, viewer?.id ?? null) : { omen: seerActs(S) ? 'seer' : '' })}
            results={missionResults(S)}
            canPick={(p) => p.kind === 'rules' || p.kind === 'role'}
            onPick={(p) => (p.kind === 'rules' ? setRules(true) : toast('Apri la tua pergamena dal tuo telefono.'))}
          />
        </Suspense>
      )}
      <div className={`stage${atSea ? ' over-sea' : ''}`}>
        {!atSea && (
          <>
            <Tabletop />
            <Props onRules={() => setRules(true)} />
            <Lobby S={S} send={send} onKick={(p) => setAsk({ kick: p })} />
            <Light />
          </>
        )}
        {!inLobby && status && <div className="table-status">{status}</div>}
        <Countdown end={S.timerEnd} serverNow={S.now} />
        {S.intro?.stage === 'read' && <div className="table-status big">«{introLine(S.intro)}»</div>}
        {S.phase === 'end' && (S.winner === 'crew' || S.strike?.target) && <div className="table-status big over-gloom">{S.endReason}</div>}
        {!inLobby && <button className="link back-to-cabin" onClick={() => setAsk('abort')}>Interrompi e torna in cabina</button>}
        <header className="nav">
          <div className="brand">
            <img src="/assets/logo.png" alt="" />
            Black Tide
          </div>
          <nav>
            {inLobby && <button className={!rules && !peek ? 'on' : ''} onClick={() => { setRules(false); setPeek(false); }}>Ciurma</button>}
            <button className={!rules && atSea ? 'on' : ''} onClick={() => { setRules(false); setPeek(true); }}>Mare</button>
            <button className={rules ? 'on' : ''} onClick={() => setRules(true)}>Regole</button>
          </nav>
          <div className="nav-right">{S.players.length} {S.players.length === 1 ? 'pirata' : 'pirati'} a bordo</div>
        </header>
        <Hints items={hints} />
        {rules && <Rules onClose={() => setRules(false)} />}
      </div>
      {ask === 'abort' && (
        <ConfirmSheet title="Vuoi interrompere la partita?" confirm="Interrompi" onCancel={() => setAsk(null)} onConfirm={() => { send('abort'); setAsk(null); }}>
          Tutti torneranno in cabina. La partita in corso verrà annullata e ruoli, spedizioni e voti andranno persi.
        </ConfirmSheet>
      )}
      {ask === 'force' && (
        <ConfirmSheet title="Sbloccare la partita?" confirm="Sblocca" onCancel={() => setAsk(null)} onConfirm={() => { send('force'); setAsk(null); }}>
          Usalo solo se un pirata non può fare la sua parte: il tavolo completerà questa fase al posto di chi manca.
        </ConfirmSheet>
      )}
      {ask?.kick && (
        <ConfirmSheet title={`Vuoi far sbarcare ${ask.kick.name}?`} confirm="Sbarca" onCancel={() => setAsk(null)} onConfirm={() => { send('kick', { id: ask.kick.id }); setAsk(null); }}>
          Il suo posto verrà liberato. Potrà rientrare con lo stesso nome.
        </ConfirmSheet>
      )}
    </div>
  );
}
