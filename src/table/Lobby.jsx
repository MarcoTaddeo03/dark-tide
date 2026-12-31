import { useMemo, useState } from 'react';
import { tableSeats } from '../shared/seating.js';
import { Sheet } from '../shared/sheets.jsx';
import qrcode from 'qrcode-generator';
import { CREW_ORDER, CULT_ORDER, OPTIONAL, TIMERS, fmtTimer } from '../shared/roles.js';
import Poster from './Poster.jsx';
import Scroll from './Scroll.jsx';
import { Banner, Ribbon, Segmented } from './controls.jsx';

const POSTER_W = 150; // larghezza di un manifesto (table.css: .poster)
const ROW_W = 880; // larghezza della fila di manifesti
const GAP = 18;

/** La cabina prima di salpare: ruolo di bordo sulla pergamena, manifesti dei ruoli in gioco sul tavolo. */
export default function Lobby({ S, send, onKick }) {
  const s = S.settings;
  const [trips, setTrips] = useState(false); // la pergamena dei numeri del tavolo
  const n = S.players.length;
  const missing = s.count - n;
  // l'indirizzo per i telefoni: l'IP di questo computer in rete locale, sulla porta di questa pagina
  const base = S.lan[0] ? `http://${S.lan[0]}${location.port ? ':' + location.port : ''}` : location.origin;
  // il QR porta dritto in questa stanza; chi scrive l'indirizzo a mano, se le stanze sono più d'una, mette il codice
  const url = `${base}/?stanza=${S.room}`;

  const inDeck = {};
  S.setup.forEach((r) => (inDeck[r] = (inDeck[r] || 0) + 1));

  // Un manifesto per ogni carta in gioco; i ruoli facoltativi esclusi restano sul tavolo, senza pugnale.
  const row = (roles) => {
    const cards = roles.flatMap((r) => {
      const k = inDeck[r] || 0;
      const optional = OPTIONAL.includes(r);
      return Array.from({ length: k || (optional ? 1 : 0) }, (_, i) => ({ r, i, inPlay: k > 0, optional }));
    });
    // Se non ci stanno affiancati si sovrappongono, come fogli sparsi: i primi restano sopra.
    const step = Math.min(POSTER_W + GAP, (ROW_W - POSTER_W) / Math.max(1, cards.length - 1));
    return cards.map((c, idx) => (
      <Poster
        key={`${c.r}-${c.i}`}
        role={c.r}
        variant={c.i}
        seed={idx + (roles === CULT_ORDER ? 3 : 0)}
        inPlay={c.inPlay}
        onToggle={c.optional ? () => send('settings', { toggle: c.r }) : undefined}
        style={{ left: idx * step, zIndex: cards.length - idx }}
      />
    ));
  };

  return (
    <>
      <div className="lobby-side">
        <Scroll className="crew-scroll">
          <header className="crew-head">
            <h2>La ciurma</h2>
            <span>{n} di {s.count}</span>
          </header>
          <div className="boarding">
            <QR text={url} />
            <p>
              Collegati alla stessa rete Wi‑Fi. Inquadra il codice oppure apri
              <b>{base.replace(/^https?:\/\//, '')}</b>
              <span className="room-code">Stanza <b>{S.room}</b></span>
            </p>
          </div>
          <ol className="crew-list">
            {Array.from({ length: s.count }, (_, i) => {
              const p = S.players[i];
              return p ? (
                // la chiave è il giocatore: un nome nuovo viene "scritto" con l'inchiostro
                <li key={p.id} className={p.connected ? '' : 'off'}>
                  <span className="nm">{p.name}</span>
                  {!p.connected && <span className="badge">Disconnesso</span>}
                  <button className="kick" onClick={() => onKick(p)} title={`Sbarca ${p.name}`} aria-label={`Sbarca ${p.name}`}>✕</button>
                </li>
              ) : (
                <li key={i} className="empty"><span className="nm">Posto libero</span></li>
              );
            })}
          </ol>
          {n > 1 && <Seating players={S.players} onSwap={(a, b) => send('swapSeats', { a, b })} />}
        </Scroll>

        <div className="lobby-controls">
          <div className="orders">
          <Segmented
            label="Numero di pirati"
            values={[5, 6, 7, 8, 9, 10]}
            current={s.count}
            isDisabled={(v) => v < n}
            onPick={(v) => send('settings', { count: v })}
          />
          <Segmented
            label="Tempo di scelta"
            values={TIMERS}
            current={s.timerSec}
            format={fmtTimer}
            onPick={(v) => send('settings', { timerSec: v })}
          />
          <p className="seg-note">Tempo a disposizione del Capospedizione per formare la squadra.</p>
          <button className="link trips-link" onClick={() => setTrips(true)}>Culto, scialuppe e sabotaggi{s.customTrips ? ' · personalizzati' : ''}</button>
          </div>
          <Banner disabled={missing !== 0} onClick={() => send('start')}>
            {missing > 0 ? (missing === 1 ? 'Manca 1 pirata' : `Pirati mancanti: ${missing}`) : 'Distribuisci le carte'}
          </Banner>
        </div>
      </div>

      <div className="lobby-deck">
        <section className="faction">
          <Ribbon tone="crew" note={`${s.count - S.cultCount} a bordo`}>Equipaggio</Ribbon>
          <div className="poster-row">{row(CREW_ORDER)}</div>
        </section>
        <section className="faction">
          <Ribbon tone="cult" note={`${S.cultCount} a bordo`}>Culto del Kraken</Ribbon>
          {s.custom && (
            <button className="link reset" onClick={() => send('settings', { reset: true })}>Ripristina i ruoli consigliati</button>
          )}
          <div className="poster-row">{row(CULT_ORDER)}</div>
        </section>
      </div>
      {trips && <TripsSheet s={s} send={send} onClose={() => setTrips(false)} />}
    </>
  );
}

/** Un numero con meno e più. */
function Stepper({ value, min, max, onChange }) {
  return (
    <span className="stepper">
      <button disabled={value <= min} onClick={() => onChange(value - 1)} aria-label="meno">−</button>
      <b>{value}</b>
      <button disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="più">+</button>
    </span>
  );
}

/**
 * I numeri del tavolo: quanti nel Culto e, per ogni spedizione, quanti salgono in scialuppa e quanti Sabotaggi
 * servono a farla fallire. Partono dai valori di default per il numero di giocatori; si possono cambiare a piacere.
 */
function TripsSheet({ s, send, onClose }) {
  return (
    <Sheet decision className="play-sheet trips-sheet">
      <p className="sheet-faction">{s.count} pirati · {s.customTrips ? 'Configurazione personalizzata' : 'Configurazione standard'}</p>
      <h2>Culto, scialuppe e sabotaggi</h2>
      <table>
        <thead><tr><th />{['I', 'II', 'III', 'IV', 'V'].map((n) => <th key={n}>{n}</th>)}</tr></thead>
        <tbody>
          <tr><th>Pirati in scialuppa</th>{s.sizes.map((v, i) => <td key={i}><Stepper value={v} min={1} max={Math.min(5, s.count)} onChange={(size) => send('settings', { trip: { i, size } })} /></td>)}</tr>
          <tr><th>Sabotaggi necessari</th>{s.fails.map((v, i) => <td key={i}><Stepper value={v} min={1} max={s.sizes[i]} onChange={(fails) => send('settings', { trip: { i, fails } })} /></td>)}</tr>
        </tbody>
      </table>
      <p className="trips-cult">Membri del Culto <Stepper value={s.cult} min={1} max={Math.floor((s.count - 1) / 2)} onChange={(cult) => send('settings', { cult })} /> <em>su {s.count}</em></p>
      <div className="sheet-actions">
        <button className="sheet-btn" disabled={!s.customTrips} onClick={() => send('settings', { resetTrips: true })}>Ripristina i valori standard</button>
        <button className="sheet-btn danger" onClick={onClose}>Conferma</button>
      </div>
    </Sheet>
  );
}

/**
 * Lo schemino del tavolo: chi siede dove, visto dall'alto con il lato vicino in basso. I posti vengono assegnati
 * in ordine d'arrivo; per cambiarli si trascina un nome sopra un altro e i due si scambiano.
 */
function Seating({ players, onSwap }) {
  const [drag, setDrag] = useState(null); // id di chi si sta trascinando
  const [over, setOver] = useState(null); // id del posto su cui si sta passando
  const seats = tableSeats(players.length);
  // centro del cartellino di ogni posto, in px dentro il riquadro 278×112 (il tavolo sta al centro)
  const place = ({ c, j, k }) => {
    const w = ((j + 0.5) / k) * 2 - 1;
    return [[139 + w * 95, 97], [243, 56 - w * 26], [139 - w * 95, 15], [35, 56 + w * 26]][c];
  };
  return (
    <div className="seating">
      <p>Posti al tavolo <em>· Trascina un nome per spostarlo</em></p>
      <div className="seating-map">
        <div className="seating-table" />
        {players.map((p, i) => {
          const [x, y] = place(seats[i]);
          return (
            <span
              key={p.id}
              className={`seat-chip${drag === p.id ? ' dragging' : ''}${over === p.id && drag && drag !== p.id ? ' over' : ''}`}
              style={{ left: x, top: y }}
              draggable
              onDragStart={(e) => { setDrag(p.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.id); }}
              onDragEnd={() => { setDrag(null); setOver(null); }}
              onDragOver={(e) => { e.preventDefault(); setOver(p.id); }}
              onDragLeave={() => setOver((o) => (o === p.id ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                const from = e.dataTransfer.getData('text/plain') || drag; // chi è stato trascinato fin qui
                if (from && from !== p.id) onSwap(from, p.id);
                setDrag(null); setOver(null);
              }}
            >
              {p.name}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Codice QR dell'indirizzo, disegnato a inchiostro sulla pergamena. */
function QR({ text }) {
  const { size, d } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const size = qr.getModuleCount();
    let d = '';
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { size, d };
  }, [text]);
  return (
    <svg className="qr" viewBox={`-1 -1 ${size + 2} ${size + 2}`} role="img" aria-label="Codice QR per salire a bordo" shapeRendering="crispEdges">
      <path d={d} />
    </svg>
  );
}
