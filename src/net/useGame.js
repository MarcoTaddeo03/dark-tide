import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '../shared/toast.jsx';

// ?telefono sul PC = prova la vista del giocatore (senza, dal PC si è sempre il tavolo).
const asPlayer = new URLSearchParams(location.search).has('telefono');
// In prova ogni scheda è un giocatore diverso; sul telefono vero il posto sopravvive alla chiusura.
const store = asPlayer ? sessionStorage : localStorage;
const KEY = 'blacktide_token';
const ROOM = 'blacktide_room';
const HOST = 'blacktide_host';
const post = (url, body) => fetch(url, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.json());
const failed = () => { toast('Impossibile raggiungere il server.'); return false; };

/**
 * Collegamento al server: riceve lo stato via Server-Sent Events e manda le azioni.
 * S è lo stato "visto da me": S.isTable dice se questo schermo è il tavolo della stanza, S.me è il mio giocatore,
 * S.room il codice della stanza, S.rooms quante stanze ci sono. S.landing = true: nessuna stanza scelta (ce n'è più d'una).
 */
export function useGame() {
  const [S, setS] = useState(null);
  const [lost, setLost] = useState(false);
  const tokenRef = useRef(store.getItem(KEY) || '');
  // la stanza: quella del link (?stanza=ABCD, come nel QR) oppure l'ultima in cui si era
  const roomRef = useRef(new URLSearchParams(location.search).get('stanza') || store.getItem(ROOM) || '');
  const hostRef = useRef(store.getItem(HOST) || ''); // gettone di chi ha creato la stanza: lo rende il tavolo
  const esRef = useRef(null);
  const offsetRef = useRef(0); // differenza tra orologio del server e del dispositivo

  // Chiusa e riaperta subito (non in un effect): dopo un cambio (join, stanza) non devono più arrivare
  // messaggi del vecchio flusso.
  const connect = useCallback(() => {
    esRef.current?.close();
    const q = new URLSearchParams({ room: roomRef.current, token: tokenRef.current, host: hostRef.current });
    if (asPlayer) q.set('as', 'player');
    const es = new EventSource('/events?' + q);
    es.onmessage = (e) => {
      const s = JSON.parse(e.data);
      offsetRef.current = s.now - Date.now();
      if (s.room && s.room !== roomRef.current) { roomRef.current = s.room; store.setItem(ROOM, s.room); } // stanza assegnata dal server
      setLost(false);
      setS(s);
    };
    es.onerror = () => setLost(true);
    esRef.current = es;
  }, []);

  useEffect(() => {
    connect();
    return () => esRef.current?.close();
  }, [connect]);

  const remember = useCallback(({ room, token, host }) => {
    if (room !== undefined) { roomRef.current = room; store.setItem(ROOM, room); }
    if (token !== undefined) { tokenRef.current = token; store.setItem(KEY, token); }
    if (host !== undefined) { hostRef.current = host; store.setItem(HOST, host); }
    connect();
  }, [connect]);

  /** Manda un'azione di gioco. Risolve a true se è andata a buon fine. */
  const send = useCallback(
    (type, extra = {}) =>
      post('/api', { room: roomRef.current, token: tokenRef.current, host: hostRef.current, type, ...extra })
        .then((j) => {
          if (j.error) toast(j.error);
          return !j.error;
        })
        .catch(failed),
    [],
  );

  /** Sale a bordo con questo nome; oppure join({ claim: id }) riprende il posto di un pirata scollegato. → true se è andata. */
  const join = useCallback(
    (name) =>
      post('/join', { room: roomRef.current, ...(typeof name === 'string' ? { name } : name) })
        .then((j) => {
          if (j.error) { toast(j.error); return false; }
          remember({ room: j.room, token: j.token });
          return true;
        })
        .catch(failed),
    [remember],
  );

  /** Crea una stanza nuova: questo schermo ne diventa il tavolo. */
  const createRoom = useCallback(
    () => post('/rooms', {})
      .then((j) => {
        if (j.error) { toast(j.error); return false; }
        remember({ room: j.room, host: j.host, token: '' });
        return true;
      })
      .catch(failed),
    [remember],
  );

  /** Entra nella stanza con questo codice (poi si sceglie il nome). */
  const enterRoom = useCallback(
    (code) => post('/room', { room: code })
      .then((j) => {
        if (j.error) { toast(j.error); return false; }
        remember({ room: j.room, token: '' });
        return true;
      })
      .catch(failed),
    [remember],
  );

  /** Esce dalla stanza (senza toccare la partita): si torna a scegliere il codice. */
  const leaveRoom = useCallback(() => remember({ room: '', token: '', host: '' }), [remember]);

  /** Ora corrente secondo l'orologio del server (serve ai timer). */
  const now = useCallback(() => Date.now() + offsetRef.current, []);

  return { S, lost, send, join, createRoom, enterRoom, leaveRoom, now };
}
