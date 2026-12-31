import { useState } from 'react';

/**
 * Nessuna stanza scelta, e ce n'è più d'una: si scrive il codice della stanza (quello mostrato sullo schermo del
 * suo tavolo) oppure se ne crea una nuova, di cui questo schermo diventa il tavolo.
 */
export default function Landing({ game }) {
  const [code, setCode] = useState('');
  return (
    <main className="phone">
      <img className="phone-logo" src="/assets/logo.png" alt="" />
      <h1>Black Tide</h1>
      <p className="phone-lead">Ci sono più stanze attive. Inserisci il codice che trovi sullo schermo del tavolo.</p>
      <form onSubmit={(e) => { e.preventDefault(); game.enterRoom(code); }}>
        <input
          className="phone-code"
          type="text"
          maxLength={4}
          placeholder="Codice della stanza"
          autoComplete="off"
          autoCapitalize="characters"
          autoFocus
          enterKeyHint="go"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
        <button className="phone-btn">Entra</button>
      </form>
      <RoomLinks game={game} />
    </main>
  );
}

/** Le due scorciatoie sulle stanze: crearne una nuova (questo schermo ne diventa il tavolo) o cambiare stanza. */
export function RoomLinks({ game, canLeave = false }) {
  return (
    <p className="phone-rooms">
      <button className="phone-link" onClick={game.createRoom}>Crea una stanza</button>
      {canLeave && <button className="phone-link" onClick={game.leaveRoom}>Cambia stanza</button>}
    </p>
  );
}
