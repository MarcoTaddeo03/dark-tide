import { useEffect, useRef, useState } from 'react';

/**
 * Il tempo che resta al Capospedizione per scegliere la squadra: piccolo, in alto a destra; sotto il minuto diventa
 * più grande, rosso, e pulsa. end = S.timerEnd (ora del server), serverNow = S.now: serve a compensare l'orologio
 * del dispositivo.
 */
export default function Countdown({ end, serverNow }) {
  const offset = useRef(0);
  const [, tick] = useState(0);
  useEffect(() => { offset.current = serverNow - Date.now(); }, [serverNow]);
  useEffect(() => {
    if (!end) return;
    const id = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [end]);
  if (!end) return null;
  const left = Math.max(0, Math.ceil((end - (Date.now() + offset.current)) / 1000));
  return <div className={`countdown${left < 60 ? ' urgent' : ''}`} role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</div>;
}
