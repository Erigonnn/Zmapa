import {test} from 'node:test';
import assert from 'node:assert/strict';
import {migrate, VERSION} from '../src/core/schema.js';
import {tickSurvival, produce} from '../src/core/survival.js';
import {newPlayer, newBase} from '../src/core/schema.js';
import {Rng, hash} from '../src/lib/rng.js';
import {dist, offset, bearing} from '../src/lib/geo.js';
import {T0} from './helpers.js';

test('migracja zapisu v1 zachowuje postęp', () => {
  const v1 = {v:1, started:T0, last:T0, hp:70, food:50, water:40, inf:3, inv:{deski:2}, wep:{id:'lom', dur:9}, arm:null,
    shelter:{lat:52, lon:21, bar:2, tank:1, garden:0, shop:1, radio:0, stash:{woda:3}, tankT:T0, gardenT:T0},
    looted:{n5:T0}, kills:12, dist:3400, searches:8, mission:null, nextMission:T0, log:[{t:T0, m:'x'}], dead:false, mode:'gps', pos:{lat:52, lon:21}};
  const g = migrate(JSON.parse(JSON.stringify(v1)));
  assert.equal(g.v, VERSION);
  assert.equal(g.player.hp, 70); assert.equal(g.player.stats.kills, 12); assert.equal(g.player.wep.id, 'lom');
  assert.equal(g.base.lvl.bar, 2); assert.equal(g.base.lvl.shop, 1); assert.equal(g.base.stash.woda, 3);
  assert.equal(g.world.sites.n5.lootedAt, T0); assert.equal(g.base.owner, g.player.id);
  assert.equal(migrate({v:99}), null); assert.equal(migrate(null), null);
});
test('głód zabija tylko w grze, nie podczas nieobecności', () => {
  const p = newPlayer(T0); p.food = 0; p.water = 0; p.hp = 1;
  assert.equal(tickSurvival(p, 3600, {offline:true}), null); assert.ok(p.hp >= 5);
  p.hp = 1; assert.match(tickSurvival(p, 3600), /Odwodnienie/);
});
test('schronienie leczy', () => {
  const p = newPlayer(T0); p.hp = 50;
  tickSurvival(p, 3600, {sheltered:true}); assert.ok(p.hp > 70);
});
test('zbiornik produkuje wodę do limitu', () => {
  const b = newBase({lat:52, lon:21}, 'p', T0); b.lvl.tank = 1;
  produce(b, T0 + 3 * 90 * 60e3 + 1); assert.equal(b.stash.woda, 3);
  produce(b, T0 + 100 * 3600e3); assert.equal(b.stash.woda, 8);
});
test('Rng z ziarnem jest powtarzalne', () => {
  const a = new Rng(42), b = new Rng(42);
  for (let i = 0; i < 5; i++) assert.equal(a.float(), b.float());
  assert.equal(hash('a', 1), hash('a', 1)); assert.notEqual(hash('a', 1), hash('a', 2));
});
test('geometria: przesunięcie o 100 m na wschód', () => {
  const p = {lat:52.23, lon:21.01}, q = offset(p, 100, 0);
  assert.ok(Math.abs(dist(p, q) - 100) < .01); assert.ok(Math.abs(bearing(p, q) - 90) < .01);
});
