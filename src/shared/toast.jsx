import { useEffect, useState } from 'react';

// Avviso breve a schermo, chiamabile da qualunque punto: toast('testo').
let show = () => {};
export const toast = (msg) => show(msg);

export function Toast() {
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    let timer;
    show = (m) => {
      setMsg(m);
      clearTimeout(timer);
      timer = setTimeout(() => setMsg(null), 3200);
    };
    return () => clearTimeout(timer);
  }, []);
  return msg ? <div className="toast" role="status">{msg}</div> : null;
}
