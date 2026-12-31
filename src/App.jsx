import { Suspense, lazy, useEffect, useState } from 'react';
import { useGame } from './net/useGame.js';
import { RoleSheet, RulesSheet } from './shared/sheets.jsx';
import { Toast, toast } from './shared/toast.jsx';
import Table from './table/Table.jsx';
import Phone from './phone/Phone.jsx';
import Landing from './phone/Landing.jsx';

// ?mare = solo il tavolo di cristallo, da qualunque dispositivo, con una ciurma finta (per provarlo senza partita).
// ?mare=kraken prova subito il finale del Culto.
const seaOnly = new URLSearchParams(location.search).has('mare');
const Sea = lazy(() => import('./sea/Sea.jsx'));

/** Due interfacce nella stessa app: il TAVOLO (PC, schermo condiviso) e il TELEFONO (un giocatore). */
export default function App() {
  const game = useGame();
  const { S, lost } = game;
  if (seaOnly) return <Demo />;
  return (
    <>
      {S && (S.landing ? <Landing game={game} /> : S.isTable ? <Table S={S} send={game.send} /> : <Phone S={S} send={game.send} join={game.join} game={game} />)}
      {lost && <div className="conn-lost">Connessione persa. Tentativo di riconnessione…</div>}
      <Toast />
    </>
  );
}

// ?mare&n=10 cambia il numero di pirati finti (da 1 a 10; sette se non detto)
const CREW = ['Marco', 'Anne Bonny', 'Barbanera', 'Mary Read', 'Uncino', 'Calico Jack', 'Morgan', 'Drake', 'Kidd', 'Vane']
  .slice(0, Number(new URLSearchParams(location.search).get('n')) || 7)
  .map((name, i) => ({ id: `demo${i}`, name }));

// Esito della spedizione di prova: ?mare la fa riuscire, ?mare&fallita la fa tornare indietro, ?mare&ospite è l'easter egg
const Q = new URLSearchParams(location.search);
// ?mare&visione=cult|seer|chart prova i poteri del rito d'apertura (due pirati scoperti, in posti diversi)
const VISION_KIND = Q.get('visione');
const VISION = VISION_KIND ? { omen: VISION_KIND === 'seer' ? 'seer' : '', lore: { kind: VISION_KIND, people: [CREW[1], CREW[Math.min(4, CREW.length - 1)]], fresh: true } } : {};
const FAILS = Q.has('ospite') ? 2 : Q.has('fallita') ? 1 : 0;
const demoTrip = (island) => {
  const crew = Math.max(FAILS + 1, 2 + (island % 4));
  return { island, crew, cards: Array.from({ length: crew }, (_, i) => (i < crew - FAILS ? 'success' : 'fail')), egg: Q.has('ospite') };
};

/** Il tavolo con dei pirati finti: "io" sono il primo; cliccando la pergamena grande passa al pirata successivo. */
function Demo() {
  const [leader, setLeader] = useState(Math.min(2, CREW.length - 1));
  // da quale posto si guarda: ?mare&posto=3 per partire da un altro, tasto P per passare al successivo
  const [seat, setSeat] = useState((Number(Q.get('posto')) || 1) - 1);
  const me = CREW[seat % CREW.length];
  useEffect(() => {
    const onKey = (e) => e.key.toLowerCase() === 'p' && setSeat((i) => (i + 1) % CREW.length);
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  const [sheet, setSheet] = useState(null);
  const [trip, setTrip] = useState(null); // la spedizione di prova: toccare un'isola manda lì la scialuppa, ritoccarla la richiama
  return (
    <>
      <Suspense fallback={null}>
        <Sea
          kraken={new URLSearchParams(location.search).get('mare') === 'kraken'}
          seats={{ players: CREW, meId: me.id, leaderId: CREW[leader].id, cultIds: [CREW[1], CREW[4]].filter(Boolean).map((p) => p.id) }}
          expedition={trip}
          {...VISION}
          canPick={(p) => p.kind !== 'role' || p.id === me.id}
          onPick={(p) => {
            if (p.kind === 'leader') setLeader((i) => (i + 1) % CREW.length);
            else if (p.kind === 'island') setTrip((cur) => (cur?.island === p.island ? null : demoTrip(p.island)));
            else setSheet(p.kind);
          }}
        />
      </Suspense>
      {sheet === 'role' && <RoleSheet me={{ id: me.id, role: 'marinaio' }} onClose={() => setSheet(null)} />}
      {sheet === 'rules' && <RulesSheet onClose={() => setSheet(null)} />}
      <Toast />
    </>
  );
}
