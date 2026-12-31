import { useEffect, useRef } from 'react';
import PosterArt from '../shared/PosterArt.jsx';
import { ROLES } from '../shared/roles.js';
import Dagger from './Dagger.jsx';

const THROW_MS = 340; // durata del volo del pugnale: deve combaciare con --throw in table.css
// Come nella foto di riferimento: a metà larghezza, poco sotto il bordo alto, manico verso sinistra.
const DAGGER_AT = { x: '50%', y: '17%', r: -25 };
// Ogni manifesto è appoggiato un po' storto, sempre nello stesso modo.
const TILTS = [-2.1, 1.4, -0.8, 2.3, -1.6, 0.7, 1.9, -2.5];

/**
 * Manifesto di un ruolo appoggiato sul tavolo. inPlay = la carta è nel mazzo: c'è il pugnale che la inchioda.
 * Con onToggle è cliccabile (ruoli facoltativi): il pugnale arriva lanciato o viene tolto.
 * Disegno e scritte: shared/PosterArt.jsx.
 */
export default function Poster({ role, variant = 0, seed = 0, inPlay = true, onToggle, style }) {
  const r = ROLES[role];
  const el = useRef(null);
  const mounted = useRef(false);
  const wasIn = useRef(inPlay);

  // All'impatto del pugnale il manifesto sussulta.
  useEffect(() => {
    if (mounted.current && inPlay && !wasIn.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.current?.animate(
        { translate: ['0 0', '1px 4px', '-1px -2px', '0 1px', '0 0'], scale: [1, 0.96, 1.012, 0.997, 1] },
        { duration: 420, delay: THROW_MS, easing: 'ease-out' },
      );
    }
    wasIn.current = inPlay;
    mounted.current = true;
  }, [inPlay]);

  const Tag = onToggle ? 'button' : 'div';
  return (
    <Tag
      ref={el}
      className={`poster ${r.side} ${inPlay ? 'in' : 'out'}`}
      style={{ '--tilt': `${TILTS[seed % TILTS.length]}deg`, ...style }}
      onClick={onToggle}
      title={onToggle ? `${inPlay ? 'Rimuovi' : 'Aggiungi'} ${r.name} ${inPlay ? 'dal' : 'al'} mazzo` : `${r.name}: ${r.short}`}
    >
      <PosterArt role={role} variant={variant} aged={seed % 3} />
      {inPlay && <Dagger {...DAGGER_AT} thrown={mounted.current} />}
    </Tag>
  );
}
