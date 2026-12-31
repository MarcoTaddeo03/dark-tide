// Numeri e composizione della partita. Nessuno stato qui: solo tabelle e funzioni pure.

/** Pirati in scialuppa per ciascuna delle 5 spedizioni, in base al numero di giocatori. */
export const MISSION_SIZES = {
  5: [2, 3, 2, 3, 3],
  6: [2, 3, 4, 3, 4],
  7: [2, 3, 3, 4, 4],
  8: [3, 4, 4, 5, 5],
  9: [3, 4, 4, 5, 5],
  10: [3, 4, 4, 5, 5],
};

/** Quanti membri del Culto ci sono a bordo. */
export const CULT_COUNT = { 5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 4 };

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 10;
export const MAX_REJECTS = 5; // proposte bocciate di fila che consegnano la nave al Culto
export const MISSIONS_TO_WIN = 3;

export const CULT_ROLES = ['lama', 'araldo', 'oracolo', 'naufrago', 'cultista'];
/** Ruoli che il tavolo può mettere o togliere dal mazzo. */
export const OPTIONAL_ROLES = ['cartografo', 'araldo', 'oracolo', 'naufrago'];

export const isCult = (role) => CULT_ROLES.includes(role);

/** Sabotaggi necessari per far fallire la spedizione: 2 alla quarta, da 7 giocatori in su. */
export const failsNeeded = (players, round) => (players >= 7 && round === 3 ? 2 : 1);

/**
 * Ruoli facoltativi di default per n giocatori: sempre Cartografo e Falso Oracolo; l'Araldo del Kraken da 8 in su;
 * il Naufrago (non conosce il Culto e il Culto non conosce lui) a 7 e a 10.
 */
export const recommendedRoles = (n) => ({ cartografo: true, oracolo: true, araldo: n >= 8, naufrago: n === 7 || n === 10 });

/** I numeri di default del tavolo per n giocatori: quanti nel Culto, quanti in scialuppa e quanti sabotaggi servono, per spedizione. */
export const defaultTrips = (n) => ({ cult: CULT_COUNT[n], sizes: [...MISSION_SIZES[n]], fails: MISSION_SIZES[n].map((_, i) => failsNeeded(n, i)) });
/** Il Culto può essere al massimo una minoranza. */
export const maxCult = (n) => Math.floor((n - 1) / 2);

/**
 * Rende coerenti i ruoli facoltativi: il Falso Oracolo ha senso solo col Cartografo, e i ruoli
 * speciali del Culto non possono superare i posti disponibili (uno è sempre della Lama Nera).
 * lastToggled dice quale ruolo tenere quando due si contendono un posto.
 */
export function normalizeRoles(n, roles, lastToggled, cultSeats = CULT_COUNT[n]) {
  const r = { ...roles };
  if (!r.cartografo) r.oracolo = false;
  // troppi ruoli speciali per i posti del Culto: si toglie prima il Naufrago, poi l'Araldo, poi l'Oracolo, ma mai l'ultimo scelto
  for (const drop of ['naufrago', 'araldo', 'oracolo', 'naufrago', 'araldo', 'oracolo']) {
    if (1 + !!r.araldo + !!r.oracolo + !!r.naufrago <= cultSeats) break;
    if (drop !== lastToggled) r[drop] = false;
  }
  return r;
}

/** Il mazzo dei ruoli per n giocatori: prima l'Equipaggio, poi il Culto. */
export function composition(n, roles, cultSeats = CULT_COUNT[n]) {
  const crew = ['veggente'];
  if (roles.cartografo) crew.push('cartografo');
  const cult = ['lama'];
  if (roles.araldo && cult.length < cultSeats) cult.push('araldo');
  if (roles.oracolo && roles.cartografo && cult.length < cultSeats) cult.push('oracolo');
  if (roles.naufrago && cult.length < cultSeats) cult.push('naufrago');
  while (cult.length < cultSeats) cult.push('cultista');
  while (crew.length < n - cultSeats) crew.push('marinaio');
  return crew.concat(cult);
}
