// Le stanze: ogni stanza è una partita a sé, con il suo codice e il suo tavolo.
// La prima nasce con il server ed è quella del computer su cui gira; le altre le crea chi preme "Crea stanza"
// da un altro schermo, che ne diventa il tavolo grazie a un gettone (host) che solo lui conosce.
import { randomBytes, randomInt } from 'node:crypto';
import { createGame } from './game.js';

const LETTERS = 'ABCDEFGHJKLMNPRSTUVZ'; // senza le lettere che si confondono a voce o a occhio
const MAX_ROOMS = 30;

export function createRooms({ dev = false, rand = randomInt } = {}) {
  const rooms = new Map(); // codice → { code, game, host }

  /** Crea una stanza nuova. → la stanza, oppure null se ce ne sono già troppe. */
  function make() {
    if (rooms.size >= MAX_ROOMS) return null;
    let code;
    do code = Array.from({ length: 4 }, () => LETTERS[rand(LETTERS.length)]).join('');
    while (rooms.has(code));
    const room = { code, game: createGame({ dev }), host: randomBytes(16).toString('hex') };
    rooms.set(code, room);
    return room;
  }
  const first = make();

  /** La stanza con questo codice (maiuscole e spazi non contano), oppure undefined. */
  const get = (code) => rooms.get(String(code || '').trim().toUpperCase());
  /** La stanza da usare quando non è stato detto un codice: l'unica che c'è; con più stanze non si può sapere. */
  const only = () => (rooms.size === 1 ? first : null);

  return { first, make, get, only, get count() { return rooms.size; }, all: () => [...rooms.values()] };
}
