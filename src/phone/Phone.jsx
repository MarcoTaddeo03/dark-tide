import { Suspense, lazy, useEffect, useState } from 'react';
import { krakenLoose, missionResults, missionTrip, seatsOf, visionsOf } from '../shared/roles.js';
import Play from './Play.jsx';
import { ConfirmSheet, RoleSheet, RulesSheet } from '../shared/sheets.jsx';
import { RoomLinks } from './Landing.jsx';

const Sea = lazy(() => import('../sea/Sea.jsx'));

/**
 * Vista del telefono (un giocatore). Per ora solo l'essenziale: scegliere il nome e salire a bordo.
 * Le schermate della partita (ruolo segreto, voto, carte) verranno aggiunte qui.
 */
export default function Phone({ S, send, join, game }) {
  const me = S.me;
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState(null); // foglio aperto sopra il tavolo: 'role' | 'rules'
  const inLobby = S.phase === 'lobby';
  // ho già aperto la mia pergamena in questa partita? (finché no, al primo passo del rito ha un alone azzurro)
  const [sawRole, setSawRole] = useState(false);
  const [poke, setPoke] = useState(0);
  useEffect(() => { if (S.intro?.step === 'warn') setSawRole(false); }, [S.intro?.step]);
  // i posti rimasti senza connessione, con il loro numero al tavolo
  const away = S.players.map((p, i) => ({ p, seat: i + 1 })).filter(({ p }) => !p.connected);

  async function submit(e) {
    e.preventDefault();
    if (me ? await send('rename', { name }) : await join(name)) setEditing(false);
  }

  const form = (
    <form onSubmit={submit}>
      <input
        type="text"
        maxLength={16}
        placeholder="Nome da pirata"
        autoComplete="off"
        autoFocus
        enterKeyHint="go"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button className="phone-btn">{me ? 'Cambia nome' : 'Sali a bordo'}</button>
    </form>
  );

  // Appena a bordo, il telefono mostra lo stesso tavolo di cristallo del PC (stessa sessione: ciò che succede lì si
  // vede anche qui). Il mio posto è davanti, e la mia pergamena si apre con un tocco.
  if (me && !editing) {
    return (
      <>
        <Suspense fallback={null}>
          <Sea
            kraken={krakenLoose(S)}
            verdict={S.endReason}
            seats={{ ...seatsOf(S, me.id), hint: S.intro?.step === 'cards' && S.intro.stage === 'act' && !sawRole }}
            expedition={missionTrip(S)}
            {...visionsOf(S)}
            strike={S.strike || S.preview.strike}
            results={missionResults(S)}
            canPick={(p) => p.kind === 'rules' || (p.kind === 'role' && p.id === me.id) || (p.kind === 'leader' && S.phase === 'propose' && S.leaderId === me.id)}
            onPick={(p) => {
              if (p.kind === 'leader') return setPoke((n) => n + 1); // il rotolo del Capospedizione riapre la pergamena della squadra
              setSheet(p.kind);
              if (p.kind === 'role') setSawRole(true);
            }}
          />
        </Suspense>
        {inLobby && (
          // in attesa che il tavolo distribuisca le carte: una striscia discreta in alto
          <div className="phone-wait">
            <span>In attesa della ciurma · {S.players.length} di {S.settings.count}</span>
            <button onClick={() => { setName(me.name); setEditing(true); }}>Cambia nome</button>
            <button onClick={() => setSheet('leave')}>Sbarca</button>
          </div>
        )}
        {!inLobby && <Play S={S} send={send} poke={poke} />}
        {sheet === 'role' && (
          <RoleSheet me={me} onClose={() => setSheet(null)}
            onStrike={me.role === 'lama' && ['propose', 'vote', 'voteResult', 'mission', 'missionResult'].includes(S.phase) ? () => setSheet('strike') : undefined} />
        )}
        {sheet === 'strike' && (
          <ConfirmSheet title="Vuoi rivelarti?" confirm="Rivela la tua identità" onCancel={() => setSheet(null)} onConfirm={() => { send('strikeStart'); setSheet(null); }}>
            Tutti scopriranno chi sei e dovrai scegliere chi colpire. La partita si decide con questo colpo: se trovi il Veggente, vince il Culto. Se sbagli, vince l’Equipaggio.
          </ConfirmSheet>
        )}
        {sheet === 'rules' && <RulesSheet onClose={() => setSheet(null)} />}
        {sheet === 'leave' && (
          <ConfirmSheet title="Vuoi lasciare la nave?" confirm="Sbarca" onCancel={() => setSheet(null)} onConfirm={() => { send('leave'); setSheet(null); }}>
            Libererai il tuo posto. Potrai rientrare finché la partita non sarà iniziata.
          </ConfirmSheet>
        )}
      </>
    );
  }

  return (
    <main className="phone">
      <img className="phone-logo" src="/assets/logo.png" alt="" />
      <h1>Black Tide</h1>
      {S.rooms > 1 && <p className="phone-room">Stanza {S.room}</p>}
      {!me ? (
        <>
          {inLobby && (
            <>
              <p className="phone-lead">Il galeone è pronto a salpare. Scegli il tuo nome.</p>
              {form}
            </>
          )}
          {/* chi ha perso la connessione e non viene riconosciuto da solo riprende il suo posto scegliendolo qui */}
          {away.length > 0 ? (
            <div className="phone-claim">
              <p className="phone-lead">{inLobby ? 'Eri già a bordo? Recupera il tuo posto.' : 'La partita è in corso. Seleziona il tuo nome per rientrare.'}</p>
              {away.map(({ p, seat }) => (
                <button key={p.id} className="phone-seat" onClick={() => join({ claim: p.id })}>
                  <b>{p.name}</b>
                  <span>Posto {seat}</span>
                </button>
              ))}
            </div>
          ) : (
            !inLobby && <p className="phone-lead">La partita è in corso e tutti i pirati sono collegati. Non ci sono posti liberi.</p>
          )}
          {/* non ancora a bordo: si può anche aprire una stanza propria, o passare a un'altra */}
          <RoomLinks game={game} canLeave={S.rooms > 1} />
        </>
      ) : (
        form
      )}
    </main>
  );
}
