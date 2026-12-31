// La disposizione dei posti attorno al tavolo, uguale per tutti: la usano sia la scena 3D (sea/seats.js) sia lo
// schemino del tavolo nella cabina (table/Lobby.jsx).

/** Quanti posti per lato (vicino, destra, di fronte, sinistra) a seconda di quanti giocatori ci sono. */
export const SIDES = { 1: [1, 0, 0, 0], 2: [1, 0, 1, 0], 3: [1, 1, 0, 1], 4: [1, 1, 1, 1], 5: [2, 1, 1, 1], 6: [2, 1, 2, 1], 7: [2, 1, 2, 2], 8: [2, 2, 2, 2], 9: [3, 2, 2, 2], 10: [3, 2, 3, 2] };

/**
 * I posti di n giocatori, nell'ordine in cui vengono occupati (quello di S.players): si parte dal lato vicino e si
 * gira attorno al tavolo verso destra. → [{ c: lato 0-3, j: posizione sul lato nel verso di giro, k: posti su quel lato }]
 */
export function tableSeats(n) {
  const counts = SIDES[Math.min(10, Math.max(1, n))];
  return counts.flatMap((k, c) => Array.from({ length: k }, (_, j) => ({ c, j, k })));
}
