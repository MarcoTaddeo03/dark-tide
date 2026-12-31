// Fogli che si aprono sopra il tavolo di cristallo quando si clicca un oggetto: la propria carta e le regole.
// Sono HTML semplice e si adattano a qualunque schermo (telefono compreso).
import PosterArt from './PosterArt.jsx';
import { ROLES } from './roles.js';
import RulesText from './RulesText.jsx';

/**
 * Pergamena a doppio rotolo che si srotola: i due bastoni partono uniti al centro e si allontanano
 * scoprendo il foglio, come la pergamena chiusa che sta sul tavolo.
 * decision = true per le pergamene in cui il giocatore deve scegliere qualcosa (voto, carta da giocare…): non si
 * chiudono con un tocco a vuoto; con onPeek hanno però un tasto per arrotolarle un momento e guardare il tavolo.
 */
export function Sheet({ onClose, children, className = '', decision = false, onPeek }) {
  // Le pergamene da leggere si chiudono toccando un punto qualunque dello schermo (anche il foglio).
  // Quelle in cui c'è da decidere qualcosa (decision) si chiudono solo scegliendo: un tocco a vuoto non fa nulla.
  return (
    // (quelle con onPeek si arrotolano anche toccando fuori dal foglio: si riaprono dal tasto in basso o dal rotolo)
    <div className="sheet-overlay" onClick={decision ? (e) => { if (onPeek && e.target === e.currentTarget) onPeek(); } : onClose}>
      <div className="unroll">
        <div className={`sheet ${className}`}>
          {children}
          {!decision && <p className="sheet-hint">Tocca per chiudere</p>}
          {onPeek && <button className="sheet-peek" onClick={onPeek}>Torna al tavolo</button>}
        </div>
        <span className="unroll-rod left" aria-hidden="true" />
        <span className="unroll-rod right" aria-hidden="true" />
      </div>
    </div>
  );
}

/**
 * La mia pergamena srotolata: chi sono e cosa devo fare. Ciò che il ruolo permette di sapere sugli altri non sta qui:
 * si scopre una volta sola, durante il rito d'apertura (phone/Play.jsx), come al tavolo vero.
 */
/* onStrike: solo per la Lama Nera, a partita in corso: il tasto "Colpisci" con cui si rivela. */
export function RoleSheet({ me, onClose, onStrike }) {
  const r = ROLES[me.role];
  if (!r) {
    return (
      <Sheet onClose={onClose}>
        <h2>La tua pergamena</h2>
        <p>Scoprirai il tuo ruolo quando verranno distribuite le carte.</p>
      </Sheet>
    );
  }
  return (
    <Sheet onClose={onClose} className={`role-sheet ${r.side}`}>
      {/* il manifesto completo, con nome e didascalia; chi ha più illustrazioni (i Marinai) ne riceve una fissa */}
      <PosterArt role={me.role} variant={[...(me.id || '')].reduce((n, ch) => n + ch.charCodeAt(0), 0)} className="sheet-poster" />
      <div>
        <p className="sheet-faction">{r.side === 'crew' ? 'Equipaggio' : 'Culto del Kraken'}</p>
        <h2>{r.title}</h2>
        <p className="sheet-sub">{r.sub}</p>
        <p>{r.desc}</p>
        <p className="sheet-lore">{r.lore}</p>
        {onStrike && <button className="sheet-btn danger strike-btn" onClick={(e) => { e.stopPropagation(); onStrike(); }}>Colpisci</button>}
      </div>
    </Sheet>
  );
}

export function RulesSheet({ onClose }) {
  return (
    <Sheet onClose={onClose} className="rules-sheet">
      <h2>Come si gioca</h2>
      <RulesText />
    </Sheet>
  );
}

/** Il verdetto dopo l'attacco del Kraken: hanno vinto i Cultisti. Si chiude con un tocco e si resta sul mare. */
export function CultWinSheet({ reason, onClose }) {
  return (
    <Sheet onClose={onClose} className="win-sheet cult">
      <p className="sheet-faction">Il rituale è completo. Il Kraken si è risvegliato.</p>
      <h2>Il Culto del Kraken ha vinto</h2>
      <p>{reason || 'Il Kraken ha trascinato il galeone negli abissi. In superficie, il mare è tornato quieto.'}</p>
    </Sheet>
  );
}

/**
 * Conferma di un'azione delicata (interrompere la partita, sbarcare qualcuno…): una pergamena che non si chiude
 * con un tocco a vuoto. confirm = testo del tasto che procede.
 */
export function ConfirmSheet({ title, children, confirm, onConfirm, onCancel }) {
  return (
    <Sheet onClose={onCancel} className="win-sheet confirm-sheet" decision>
      <h2>{title}</h2>
      <p>{children}</p>
      <div className="sheet-actions">
        <button className="sheet-btn" onClick={onCancel}>Annulla</button>
        <button className="sheet-btn danger" onClick={onConfirm}>{confirm}</button>
      </div>
    </Sheet>
  );
}
