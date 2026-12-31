import test from 'node:test';
import assert from 'node:assert/strict';
import { createRooms } from './rooms.js';

test('una stanza sola si trova senza codice; con due serve il codice', () => {
  const rooms = createRooms();
  assert.equal(rooms.only(), rooms.first);
  const second = rooms.make();
  assert.notEqual(second.code, rooms.first.code);
  assert.match(second.code, /^[A-Z]{4}$/);
  assert.equal(rooms.only(), null);
  assert.equal(rooms.get(` ${second.code.toLowerCase()} `), second);
  assert.equal(rooms.get('????'), undefined);
});

test('ogni stanza è una partita separata, con il suo tavolo', () => {
  const rooms = createRooms();
  const second = rooms.make();
  rooms.first.game.join('Anne');
  assert.equal(rooms.first.game.state.players.length, 1);
  assert.equal(second.game.state.players.length, 0);
  assert.notEqual(second.host, rooms.first.host);
});
