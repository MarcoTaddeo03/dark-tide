import { useLayoutEffect, useRef, useState } from 'react';
import { ROLES } from './roles.js';

const MOTTO = 'Il mare non perdona.';

/** Riga di testo del manifesto: se supera lo spazio disponibile viene stretta in larghezza quanto basta. */
function Line({ children, max, ...rest }) {
  const el = useRef(null);
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    let alive = true;
    const measure = () => {
      if (!alive || !el.current) return;
      const w = el.current.getComputedTextLength();
      setK(w > max ? max / w : 1);
    };
    measure();
    document.fonts?.ready.then(measure);
    return () => { alive = false; };
  }, [children, max]);
  // la scala orizzontale lascia fermo il centro (x = 561)
  return <text ref={el} x="561" transform={k < 1 ? `translate(${561 * (1 - k)} 0) scale(${k} 1)` : undefined} {...rest}>{children}</text>;
}

/**
 * Il manifesto di un ruolo con le sue scritte. L'illustrazione (public/assets/posters) non ha testo: motto, nome e
 * didascalia sono testo vero, nelle coordinate dell'immagine originale 1122×1402. Lo usano i manifesti della
 * cabina e la carta che il giocatore apre in partita.
 * aged = 0-2 applica la carta macchiata (i filtri stanno in table/Props.jsx: solo dove c'è la cabina).
 */
export default function PosterArt({ role, variant = 0, aged, className = 'poster-art' }) {
  const r = ROLES[role];
  return (
    <svg className={className} viewBox="116 26 876 1358" role="img" aria-label={`${r.title}, ${r.sub}`}>
      <g filter={aged === undefined ? undefined : `url(#aged-${aged})`}>
        <image href={`/assets/posters/${r.art[variant % r.art.length]}.webp`} width="1122" height="1402" />
        <Line y="122" fontSize="55" strokeWidth=".6" max={470}>{MOTTO}</Line>
        <Line y="1277" fontSize="132" strokeWidth="3" max={690}>{r.title}</Line>
        <Line y="1331" fontSize="53" strokeWidth="1.2" max={400}>{r.sub}</Line>
      </g>
    </svg>
  );
}
