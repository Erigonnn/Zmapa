import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Horde} from '../src/world/zombies.js';
import {Fight} from '../src/combat/combat.js';
import {wrecks, parseOsm, catOf} from '../src/world/sites.js';
import {tickMissions} from '../src/world/missions.js';
import {Rng} from '../src/lib/rng.js';
import {offset, dist} from '../src/lib/geo.js';
import {game, ctx, T0} from './helpers.js';

const P = {lat:52.23, lon:21.01};

test('zombie goni najbliższego z kilku graczy', () => {
  const h = new Horde(new Rng(1));
  const z = h.add(offset(P, 0, 40), 'walker');
  const players = [{id:'a', pos:P, noise:0}, {id:'b', pos:offset(P, 0, 70), noise:0}];
  h.step(.2, {players, bases:[], night:false});
  assert.equal(z.st, 'chase'); assert.equal(z.tgt, 'b');
});
test('zombie nie wchodzi do schronienia i nie goni gracza w środku', () => {
  const h = new Horde(new Rng(1)), z = h.add(offset(P, 0, 40), 'runner');
  const bases = [{...P, r:30}];
  for (let i = 0; i < 100; i++) h.step(.2, {players:[{id:'a', pos:P, noise:100}], bases, night:true});
  assert.equal(z.st, 'wander'); assert.ok(dist(z, P) >= 29);
});
test('snapshot zombie da się wysłać przez sieć', () => {
  const h = new Horde(new Rng(3)); h.add(P, 'walker');
  const s = h.snapshot(); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(s.length, 1);
});
test('walka: trafienia zabijają, brak reakcji kończy się ugryzieniem', () => {
  const gear = () => ({wep:{id:'siekiera', dur:10}, arm:null});
  const f = new Fight({type:'walker', hp:4}, gear, new Rng(5));
  let res;
  for (let i = 0; i < 200 && !f.over; i++){ for (const e of f.step(.05)) if (e.t === 'spot') res = f.strike(e.spot.id); }
  assert.equal(f.over, 'won'); assert.ok(res.killed);
  const g = new Fight({type:'runner', hp:3}, gear, new Rng(5)); let bite = null;
  for (let i = 0; i < 100 && !bite; i++) bite = g.step(.05).find(e => e.t === 'bite');
  assert.ok(bite.dmg >= 10 && bite.dmg <= 17);
});
test('wraki są takie same u każdego gracza', () => {
  assert.deepEqual(wrecks(P, 22), wrecks(P, 22));
  assert.equal(wrecks(P, 22).length, 18);
});
test('kategorie OSM', () => {
  assert.equal(catOf({amenity:'pharmacy'}), 'med'); assert.equal(catOf({shop:'supermarket'}), 'food');
  assert.equal(catOf({amenity:'bench'}), null);
  assert.equal(parseOsm([{type:'node', id:5, lat:1, lon:2, tags:{amenity:'fuel'}}])[0].id, 'n5');
});
test('radio nadaje zrzut po czasie i wygasza go', () => {
  const g = game();
  assert.equal(tickMissions(g, ctx(1, T0)).length, 0);
  tickMissions(g, ctx(1, T0 + 3 * 60e3)); assert.ok(g.world.mission);
  tickMissions(g, ctx(1, T0 + 200 * 60e3)); assert.equal(g.world.mission?.exp > T0 + 200 * 60e3, true); // stary wygasł, nadano nowy
});
