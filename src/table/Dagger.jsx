import { useState } from 'react';

/**
 * Coltello da lancio piantato in un manifesto. È un'immagine (public/assets/knife.webp, 350×500) ricavata dal
 * modello 3D "Stylized Pirate Diorama" (crediti in public/assets/models/CREDITS.md): il coltello visto dall'alto,
 * dritto, con la punta al centro in basso, al 96% dell'altezza. Il CSS lo aggancia al punto --x/--y del manifesto
 * e lo inclina di --r attorno alla punta; l'ombra è la stessa immagine annerita.
 * Con thrown arriva in volo e vibra quando si pianta.
 */
export default function Dagger({ x, y, r, thrown }) {
  // Il lancio si vede solo per i coltelli aggiunti dopo: quelli già piantati all'apertura restano fermi.
  const [fly] = useState(thrown);
  return (
    <span className={`dagger${fly ? ' thrown' : ''}`} style={{ '--x': x, '--y': y, '--r': `${r}deg` }} aria-hidden="true">
      <img className="dagger-shadow" src="/assets/knife.webp" alt="" />
      <svg className="dagger-slit" viewBox="-16 -6 32 12">
        {/* taglio nella carta, con i due lembi sollevati */}
        <ellipse cx="0" cy="0" rx="10" ry="2.800" fill="#2a1a12" />
        <path d="M-10 0l-5-2.500 4.500-1zM10 0l5 2-5 1.500z" fill="#f3d9b8" />
      </svg>
      <img className="dagger-art" src="/assets/knife.webp" alt="" />
    </span>
  );
}
