// Server di Black Tide: tiene le partite in memoria (una per stanza: rooms.js), le racconta a ogni schermo via
// Server-Sent Events e serve l'interfaccia compilata in dist/ (`npm start`). Le regole stanno in game.js.
//
//   GET  /events?room&token&host   flusso dello stato "visto da me" (tavolo, giocatore o spettatore) di una stanza;
//                                  senza stanza, e se ce n'è più d'una, arriva { landing: true }: va scelto il codice
//   POST /rooms                    crea una stanza → { room, host }: chi la crea ne è il tavolo
//   POST /room  {room}             controlla che un codice esista → { room } oppure { error }
//   POST /join  {room, name} | {room, claim: id}   sale a bordo, o riprende un posto rimasto senza connessione → { token, room }
//   POST /api   {room, token?, host?, type, …}     un'azione di gioco
//
// Il TAVOLO di una stanza è chi l'ha creata (gettone host). La prima stanza nasce col server, e il suo tavolo è
// chi apre la pagina dal computer su cui gira il server (localhost): nessun login.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRooms } from './rooms.js';

const PORT = Number(process.env.PORT) || 3030;
const DEV = !!process.env.BLACK_TIDE_DEV;
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.map': 'application/json', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.otf': 'font/otf', '.glb': 'model/gltf-binary',
};

const rooms = createRooms({ dev: DEV });
const clients = new Set(); // { res, room, token, table }

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.push(i.address);
  }
  return out;
}

/** Vero se la richiesta parte da questo computer (anche attraverso il proxy di Vite). */
function isLocal(req) {
  const mine = new Set(['127.0.0.1', '::1', ...lanAddresses()]);
  const local = (a) => mine.has(String(a).trim().replace(/^::ffff:/, ''));
  if (!local(req.socket.remoteAddress)) return false;
  const fwd = req.headers['x-forwarded-for'];
  return !fwd || String(fwd).split(',').every(local);
}

/**
 * La stanza di una richiesta: quella del codice dato; senza codice (o con un codice che non c'è più), la prima stanza
 * se si è sul computer del server, altrimenti l'unica stanza se ce n'è una sola. → la stanza o null (va scelta).
 */
function roomOf(req, code, forcePlayer) {
  return rooms.get(code) || (isLocal(req) && !forcePlayer ? rooms.first : rooms.only());
}

/** Chi sta parlando in una stanza: il tavolo (chi l'ha creata, o questo computer per la prima), un giocatore, o uno spettatore. */
function actorOf(req, room, { token, host, forcePlayer }) {
  const player = room.game.byToken(token);
  // chi ha creato la stanza ne è il tavolo ovunque si trovi; per la prima stanza lo è anche il computer del server
  const table = !player && ((host && host === room.host) || (!forcePlayer && room === rooms.first && isLocal(req)));
  return { table, player };
}

function broadcast() {
  const lan = lanAddresses(); // l'interfaccia ci aggiunge la porta da cui è servita
  for (const c of clients) {
    const state = c.room
      ? { ...c.room.game.view({ table: c.table, player: c.room.game.byToken(c.token) }), room: c.room.code }
      : { landing: true, now: Date.now() };
    c.res.write(`data: ${JSON.stringify({ ...state, rooms: rooms.count, lan })}\n\n`);
  }
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (d) => {
      body += d;
      if (body.length > 10000) reject(new Error('troppo grande'));
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch (e) {
        reject(e);
      }
    });
  });
}
const sendJson = (res, obj) => {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
};

function serveStatic(pathname, res) {
  const page = pathname === '/';
  const file = path.join(DIST, page ? 'index.html' : decodeURIComponent(pathname));
  const type = MIME[path.extname(file)];
  // Niente uscite da dist/ e solo tipi di file noti.
  if (!type || !file.startsWith(DIST + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end(page ? 'Interfaccia non compilata: esegui "npm start" (oppure "npm run dev").' : 'Non trovato');
  }
  // I file in build/ hanno un hash nel nome e non cambiano mai; il resto va ricontrollato spesso.
  const cache = page ? 'no-store' : pathname.startsWith('/build/') ? 'public, max-age=31536000, immutable' : 'public, max-age=300';
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && url.pathname === '/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      const q = url.searchParams;
      const token = q.get('token') || '';
      const forcePlayer = q.get('as') === 'player';
      const room = roomOf(req, q.get('room'), forcePlayer);
      const c = { res, room, token, table: room ? actorOf(req, room, { token, host: q.get('host'), forcePlayer }).table : false };
      clients.add(c);
      room?.game.connected(token, +1);
      req.on('close', () => {
        clients.delete(c);
        room?.game.connected(token, -1);
        broadcast();
      });
      return broadcast();
    }
    if (req.method === 'POST' && url.pathname === '/rooms') {
      const room = rooms.make();
      sendJson(res, room ? { room: room.code, host: room.host } : { error: 'È stato raggiunto il limite di stanze aperte.' });
      return broadcast();
    }
    if (req.method === 'POST' && url.pathname === '/room') {
      const room = rooms.get((await readJson(req)).room);
      return sendJson(res, room ? { room: room.code } : { error: 'Stanza non trovata. Verifica il codice.' });
    }
    if (req.method === 'POST' && url.pathname === '/join') {
      const m = await readJson(req);
      const room = rooms.get(m.room) || rooms.only();
      sendJson(res, room ? { ...room.game.join(m.name, m.claim), room: room.code } : { error: 'Stanza non trovata. Verifica il codice.' });
      return broadcast();
    }
    if (req.method === 'POST' && url.pathname === '/api') {
      const m = await readJson(req);
      const room = roomOf(req, m.room, false);
      const error = room ? room.game.act(actorOf(req, room, { token: m.token, host: m.host }), m) : 'Stanza non trovata.';
      sendJson(res, error ? { error } : { ok: true });
      return broadcast();
    }
    if (req.method === 'GET') return serveStatic(url.pathname, res);
    res.writeHead(404);
    res.end('Non trovato');
  } catch {
    res.writeHead(400);
    res.end('Richiesta non valida');
  }
});

setInterval(() => {
  for (const c of clients) c.res.write(': ping\n\n');
}, 20000);

// il tempo per scegliere la squadra: quando scade in una stanza, tutti gli schermi vanno aggiornati
setInterval(() => {
  let changed = false;
  for (const room of rooms.all()) changed = room.game.tick() || changed;
  if (changed) broadcast();
}, 1000);

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  🏴‍☠️  Black Tide è in ascolto\n');
  if (DEV) return console.log('  Sviluppo: apri gli indirizzi stampati da Vite qui sotto.\n');
  console.log(`  Tavolo (questo computer):  http://localhost:${PORT}`);
  for (const a of lanAddresses()) console.log(`  Telefoni (stesso Wi-Fi):   http://${a}:${PORT}`);
  console.log('');
});
