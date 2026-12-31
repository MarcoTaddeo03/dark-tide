// Piccoli comandi del tavolo, nello stile dei menu di Sea of Thieves.

/** Il grande stendardo d'azione (il "Play"). */
export function Banner({ children, disabled, onClick }) {
  return (
    <button className="banner" disabled={disabled} onClick={onClick}>
      <span className="banner-label">{children}</span>
    </button>
  );
}

/** Nastro strappato che intitola un gruppo: tone = 'crew' | 'cult'. */
export function Ribbon({ tone, children, note }) {
  return (
    <div className={`ribbon ${tone}`}>
      <span>
        {children}
        {note && <em>{note}</em>}
      </span>
    </div>
  );
}

/** Scelta tra pochi valori: quello attivo è sottolineato a pennello. */
export function Segmented({ label, values, current, onPick, format = String, isDisabled = () => false }) {
  return (
    <div className="seg">
      <span className="seg-label">{label}</span>
      {values.map((v) => (
        <button key={v} className={v === current ? 'on' : ''} disabled={isDisabled(v)} onClick={() => onPick(v)}>
          {format(v)}
        </button>
      ))}
    </div>
  );
}

/** Riga dei tasti in fondo allo schermo. */
export function Hints({ items }) {
  return (
    <footer className="hints">
      {items.map((h) => (
        <span key={h.k} className={h.off ? 'off' : ''}>
          <kbd>{h.k}</kbd>
          {h.label}
        </span>
      ))}
    </footer>
  );
}
