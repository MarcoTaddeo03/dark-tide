import { useEffect, useRef, useState } from 'react';
import { CultWinSheet } from '../shared/sheets.jsx';
import { createSea } from './scene.js';

/**
 * Il tavolo di cristallo col mare dentro, a tutto schermo: è il tabellone di gioco.
 * Lo usano sia il tavolo (PC) sia il telefono; va caricato con lazy() perché three.js pesa.
 *  - kraken: true scatena il finale del Culto; quando il galeone è a fondo e il mare è tornato calmo compare la
 *    pergamena della vittoria del Culto, con il testo verdict.
 *  - seats: { players: [{id, name}], meId, leaderId } → le postazioni sul bordo.
 *  - expedition: { island: 0-4, crew, cards, egg } la spedizione in corso (cards null = carte non ancora giocate);
 *    null se non ce n'è una. results: esiti delle spedizioni chiuse, per colorare i medaglioni delle isole.
 *  - omen: cambia valore (non vuoto) quando parte la visione del Veggente; lore: { kind, people, fresh } ciò che ho
 *    scoperto nel rito d'apertura (fresh = appena adesso: va in scena la rivelazione).
 *  - strike: { by, target } il colpo della Lama Nera (mare nero, nebbia, pergamene sospese; a bersaglio scelto, dopo
 *    la scena, lo schermo si fa buio).
 *  - canPick(pick) / onPick(pick): clic su pergamene e libro (vedi scene.js).
 * La visuale si gira col mouse o con due dita; il tasto in basso a destra la riporta com'era.
 */
export default function Sea({ kraken = false, verdict, seats, expedition = null, results, omen, lore, strike = null, canPick, onPick, onMissionEnd }) {
  const canvas = useRef(null);
  const sea = useRef(null);
  const hooks = useRef({});
  const [sunk, setSunk] = useState(false); // il Kraken ha finito: si annuncia la vittoria del Culto
  // il colpo della Lama Nera: scelto il bersaglio, la sua pergamena si consuma (7 s), poi lo schermo si fa buio
  const [eye, setEye] = useState(0); // > 0: l'occhio della visione è in scena
  const [mission, setMission] = useState(null);
  // la scena della spedizione è finita (rientrati o saltati in aria): chi vuole può far proseguire la partita
  const ended = mission?.status === 'success' || mission?.status === 'fail';
  useEffect(() => { if (ended) onMissionEnd?.(); }, [ended]); // eslint-disable-line react-hooks/exhaustive-deps // { total, cards, status }: le carte della spedizione scoperte fin qui
  hooks.current = { canPick, onPick };
  useEffect(() => {
    sea.current = createSea(canvas.current, {
      canPick: (p) => hooks.current.canPick?.(p),
      onPick: (p) => hooks.current.onPick?.(p),
      onMission: setMission,
      onKrakenEnd: setSunk,
    });
    return () => sea.current.dispose();
  }, []);
  useEffect(() => { sea.current?.expedition(expedition); }, [expedition?.island, expedition?.crew, expedition?.cards?.join(), expedition?.egg, expedition?.id]);
  const key = seats ? `${seats.hint ? 'h' : ''}${seats.meId}|${seats.leaderId}|${(seats.cultIds || []).join()}|${seats.team ? seats.team.leaderId + seats.team.names.join() : ''}|${seats.kit ? seats.kit.round + seats.kit.ids.join() + '/' + seats.kit.played.join() : ''}|${seats.players.map((p) => p.id + p.name + (p.away ? '-' : '')).join()}` : '';
  useEffect(() => { if (seats) sea.current?.setSeats(seats); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [blackout, setBlackout] = useState(false);
  const strikeKey = strike ? `${strike.by}|${strike.target || ''}|${key}` : '';
  useEffect(() => {
    sea.current?.strike(strike);
    setBlackout(false);
    if (!strike?.target) return;
    const id = setTimeout(() => setBlackout(true), 7600);
    return () => clearTimeout(id);
  }, [strikeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { sea.current?.setResults(results); }, [results?.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  // la visione del Veggente (per tutti) e, dopo le postazioni, ciò che io ho scoperto (solo sul mio schermo)
  // (tutto parte un secondo dopo che il lettore è andato avanti)
  useEffect(() => {
    if (!omen) return;
    const id = setTimeout(() => { sea.current?.omen(); setEye((n) => n + 1); }, 1000);
    const off = setTimeout(() => setEye(0), 5200);
    return () => { clearTimeout(id); clearTimeout(off); };
  }, [omen]);
  const loreKey = lore ? `${lore.id || ''}|${lore.kind}|${lore.people.map((p) => p.id).join()}|${key}` : '';
  useEffect(() => { sea.current?.setLore(lore, !!lore?.fresh, lore?.kind === 'seer' ? 3.3 : 1); }, [loreKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // dopo le postazioni: il rituale che apre l'attacco deve già sapere chi sono i Cultisti
  useEffect(() => { sea.current?.kraken(kraken); if (!kraken) setSunk(false); }, [kraken]);
  return (
    <>
      <canvas ref={canvas} className="sea" />
      <RotateHint />
      {eye > 0 && <OmenEye key={eye} />}
      {strike && <div className={`gloom${blackout ? ' black' : ''}`} aria-hidden="true"><i /></div>}
      {sunk && <CultWinSheet reason={verdict} onClose={() => setSunk(false)} />}
      {mission && (
        // una pergamenina per ogni carta giocata, anonima: arrotolata finché non tocca a lei, poi si srotola e mostra
        // una spunta o una croce (dello stesso rosso sangue: a dirle diverse è solo il segno)
        <div className={`mission-cards ${mission.status}`} aria-label="Carte della spedizione">
          {Array.from({ length: mission.total }, (_, i) => (
            <span key={i} className={`mission-card ${mission.cards[i] || (mission.status === 'run' && i === mission.cards.length ? 'next' : '')}`}>
              <b />
              <i>{mission.cards[i] === 'fail' ? <Cross /> : <Tick />}</i>
            </span>
          ))}
        </div>
      )}
      {/* rosa dei venti: riporta la visuale all'inquadratura di partenza */}
      <button className="sea-reset" onPointerDown={(e) => e.stopPropagation()} onClick={() => sea.current?.resetView()} aria-label="Ricentra la visuale" title="Ricentra la visuale">
        <svg viewBox="-12 -12 24 24" aria-hidden="true">
          <circle r="8.200" fill="none" stroke="currentColor" strokeWidth="1.300" />
          <path d="M0-11.500L2.300-2.300 11.500 0 2.300 2.300 0 11.500-2.300 2.300-11.500 0-2.300-2.300Z" fill="currentColor" />
          <path d="M0-11.500L2.300-2.300 0 0ZM11.500 0L2.300 2.300 0 0ZM0 11.500L-2.300 2.300 0 0ZM-11.500 0L-2.300-2.300 0 0Z" fill="#10302f" opacity=".55" />
          <circle r="1.300" fill="#10302f" />
        </svg>
      </button>
    </>
  );
}

/**
 * Sul telefono tenuto in verticale il tavolo si vede piccolo: un telefonino che si gira invita a metterlo in
 * orizzontale. Si vede solo in verticale su schermi a tocco (lo decide il CSS); un tocco lo manda via, e torna
 * se si rigira il telefono in verticale.
 */
function RotateHint() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const q = matchMedia('(orientation: portrait)');
    const again = () => setHidden(false);
    q.addEventListener('change', again);
    return () => q.removeEventListener('change', again);
  }, []);
  if (hidden) return null;
  return (
    <button className="rotate-hint" onClick={() => setHidden(true)}>
      <svg viewBox="-30 -30 60 60" aria-hidden="true">
        <g className="rotate-phone">
          <rect x="-11" y="-20" width="22" height="40" rx="4" fill="none" stroke="currentColor" strokeWidth="2.600" />
          <circle cy="15" r="1.700" fill="currentColor" />
        </g>
        <path className="rotate-arrow" d="M17-17a24 24 0 0 1 7 17m0 0l-4.500-4m4.500 4l4-4.500" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <b>Ruota il telefono</b>
      <span>Tienilo in orizzontale per vedere l’intero tavolo.</span>
    </button>
  );
}

/**
 * L'occhio del Veggente: uno solo, quasi trasparente, come un riflesso nell'aria. Le palpebre si schiudono, l'iride
 * (aloni sfumati e un anello di rune che gira piano) si accende, poi l'occhio si stringe appena e si dilata fino a
 * dissolversi. Solo sfumature e trasformazioni, niente filtri: pesa poco anche sui telefoni.
 */
function OmenEye() {
  return (
    <div className="omen-eye" aria-hidden="true">
      <svg viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid meet">
        <defs>
          <radialGradient id="omen-white" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#dff8ff" stopOpacity=".05" /><stop offset=".7" stopColor="#9be4ff" stopOpacity=".16" /><stop offset="1" stopColor="#4cc4ff" stopOpacity=".34" />
          </radialGradient>
          <radialGradient id="omen-iris" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#ffffff" stopOpacity=".0" /><stop offset=".22" stopColor="#e8fbff" stopOpacity=".05" /><stop offset=".55" stopColor="#59d0ff" stopOpacity=".42" />
            <stop offset=".82" stopColor="#2a8dff" stopOpacity=".3" /><stop offset="1" stopColor="#2a8dff" stopOpacity="0" />
          </radialGradient>
          <clipPath id="omen-lids"><path d="M40 280 Q500 -40 960 280 Q500 600 40 280Z" /></clipPath>
        </defs>
        <g className="lids">
          <path d="M40 280 Q500 -40 960 280 Q500 600 40 280Z" fill="url(#omen-white)" stroke="#bdefff" strokeOpacity=".5" strokeWidth="3" />
          <g clipPath="url(#omen-lids)">
            <g className="iris">
              <circle cx="500" cy="280" r="215" fill="url(#omen-iris)" />
              <circle className="runes" cx="500" cy="280" r="150" fill="none" stroke="#d6f6ff" strokeOpacity=".55" strokeWidth="5" strokeDasharray="3 21 34 21" />
              <circle className="runes back" cx="500" cy="280" r="182" fill="none" stroke="#8fe0ff" strokeOpacity=".4" strokeWidth="2" strokeDasharray="60 14 6 14" />
              <ellipse cx="500" cy="280" rx="22" ry="92" fill="#eafcff" fillOpacity=".5" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}

const Tick = () => (
  <svg viewBox="0 0 24 24" aria-label="Riuscita"><path d="M5 12.500l4.500 4.500L19 7.500" fill="none" stroke="currentColor" strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
const Cross = () => (
  <svg viewBox="0 0 24 24" aria-label="Sabotaggio"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="3.200" strokeLinecap="round" /></svg>
);
