import { useEffect, useRef } from 'react';
import { paintTable } from './paintTable.js';

// Risoluzione del dipinto rispetto al palco 1600×900 (2 = nitido anche su schermi grandi).
const RES = 2;

/** Il tavolo visto dall'alto, dipinto una volta sola all'avvio (paintTable.js). */
export default function Tabletop() {
  const ref = useRef(null);
  useEffect(() => {
    const ctx = ref.current.getContext('2d');
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    paintTable(ctx);
  }, []);
  return <canvas ref={ref} className="tabletop" width={1600 * RES} height={900 * RES} aria-hidden="true" />;
}

/**
 * La luce della scena, sopra a tavolo, oggetti e fogli: un livello che moltiplica (caldo al centro,
 * blu-notte ai bordi) e uno che schiarisce attorno alle fiamme. È questo che tiene tutto insieme.
 */
export function Light() {
  return (
    <>
      <div className="light-ambient" aria-hidden="true" />
      <div className="light-glow" aria-hidden="true" />
    </>
  );
}
