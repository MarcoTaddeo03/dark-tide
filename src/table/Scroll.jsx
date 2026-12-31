/**
 * Pergamena con due bastoni: all'ingresso i rotoli partono uniti al centro e si allontanano
 * srotolando il foglio (animazione in table.css, .scroll). delay in ms per sfalsare più pergamene.
 */
export default function Scroll({ children, className = '', delay = 0 }) {
  return (
    <section className={`scroll ${className}`} style={{ '--delay': `${delay}ms` }}>
      <div className="scroll-sheet">
        <div className="scroll-paper" />
        <div className="scroll-body">{children}</div>
      </div>
      <Roller side="top" />
      <Roller side="bottom" />
    </section>
  );
}

function Roller({ side }) {
  return (
    <div className={`roller ${side}`} aria-hidden="true">
      <Finial />
      <div className="roll" />
      <Finial flip />
    </div>
  );
}

/** Pomello tornito in legno con ghiera d'ottone: piani di colore, niente contorni. */
function Finial({ flip }) {
  return (
    <svg className={`finial${flip ? ' flip' : ''}`} viewBox="0 0 44 34">
      <rect x="26" y="10" width="18" height="14" fill="#6b3d1f" />
      <rect x="26" y="10" width="18" height="5" fill="#8a5229" />
      <path d="M20 5l8-1v26l-8-1z" fill="#b98a3e" />
      <path d="M20 5l8-1v9h-8z" fill="#e0b860" />
      <path d="M21 7C12 4 6 10 6 17s6 13 15 10z" fill="#5a2f17" />
      <path d="M21 7C12 4 6 10 6 15h15z" fill="#7c4522" />
      <path d="M8 12.500l-5 1.500v6l5 1.500z" fill="#6b3d1f" />
    </svg>
  );
}
