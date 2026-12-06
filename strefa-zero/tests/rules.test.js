import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAction} from '../src/core/rules.js';
import {weight} from '../src/core/inventory.js';
import {BAL} from '../src/config/game-data.js';
import {offset} from '../src/lib/geo.js';
import {game, ctx, T0} from './helpers.js';

test('jedzenie podnosi pasek i znika z plecaka', () => {
  const g = game(); g.player.food = 10;
  const r = applyAction(g, {type:'use', item:'konserwa'}, ctx());
  assert.ok(r.ok); assert.equal(g.player.food, 45); assert.equal(g.player.inv.konserwa, undefined);
});
test('nie można użyć czegoś, czego nie ma', () => {
  const r = applyAction(game(), {type:'use', item:'apteczka'}, ctx());
  assert.equal(r.ok, false);
});
test('zakładanie broni oddaje starą do plecaka', () => {
  const g = game(); g.player.inv.lom = 1;
  applyAction(g, {type:'equip', item:'lom'}, ctx());
  assert.equal(g.player.wep.id, 'lom'); assert.equal(g.player.inv.noz, 1);
});
test('warsztat jest wymagany do maczety', () => {
  const g = game(); Object.assign(g.player.inv, {zlom:3, tasma:1});
  assert.equal(applyAction(g, {type:'craft', recipe:'maczeta'}, ctx()).ok, false);
  applyAction(g, {type:'foundBase'}, ctx()); g.base.lvl.shop = 1;
  assert.ok(applyAction(g, {type:'craft', recipe:'maczeta'}, ctx()).ok);
  assert.equal(g.player.inv.maczeta, 1); assert.equal(g.player.inv.zlom, undefined);
});
test('rozbudowa bierze materiały z plecaka i magazynu', () => {
  const g = game(); applyAction(g, {type:'foundBase'}, ctx());
  g.player.inv.deski = 1; g.base.stash = {deski:1, gwozdzie:2};
  assert.ok(applyAction(g, {type:'upgrade', key:'bar'}, ctx()).ok);
  assert.equal(g.base.lvl.bar, 1); assert.deepEqual(g.base.stash, {}); assert.equal(g.player.inv.deski, undefined);
});
test('rozbudowa poza schronieniem jest zabroniona', () => {
  const g = game(); applyAction(g, {type:'foundBase'}, ctx());
  g.player.pos = offset(g.player.pos, 500, 0);
  assert.equal(applyAction(g, {type:'upgrade', key:'bar'}, ctx()).ok, false);
});
test('przeszukanie: łupy są powtarzalne dla tego samego ziarna, a miejsce ma cooldown', () => {
  const site = {id:'n1', cat:'food', name:'Sklep', lat:52.23, lon:21.01};
  const a = game(), b = game();
  applyAction(a, {type:'lootSite', site}, ctx(7)); applyAction(b, {type:'lootSite', site}, ctx(7));
  assert.deepEqual(a.player.inv, b.player.inv);
  assert.equal(a.world.sites.n1.by, 'p1');
  assert.equal(applyAction(a, {type:'lootSite', site}, ctx(7, T0 + 60e3)).ok, false);
  assert.ok(applyAction(a, {type:'lootSite', site}, ctx(7, T0 + 46 * 60e3)).ok);
});
test('przeszukanie z daleka jest odrzucone', () => {
  const g = game(), site = {id:'n1', cat:'food', name:'S', ...offset(g.player.pos, 200, 0)};
  assert.equal(applyAction(g, {type:'lootSite', site}, ctx()).ok, false);
});
test('plecak nie przekracza udźwigu', () => {
  const g = game(); g.player.inv.paliwo = 7;
  const site = {id:'n2', cat:'tools', name:'Market', lat:52.23, lon:21.01};
  for (let i = 0; i < 20; i++){ g.world.sites = {}; applyAction(g, {type:'lootSite', site}, ctx(i)); }
  assert.ok(weight(g.player) <= BAL.capacityKg + 1e-9);
});
test('ugryzienie rani, a śmiertelne kończy grę', () => {
  const g = game(); g.player.hp = 12;
  applyAction(g, {type:'bitten', dmg:5, infected:true}, ctx());
  assert.equal(g.player.hp, 7); assert.ok(g.player.inf > 0);
  const r = applyAction(g, {type:'bitten', dmg:10, infected:false}, ctx());
  assert.ok(g.player.dead); assert.equal(r.events.at(-1).t, 'died');
  assert.equal(applyAction(g, {type:'use', item:'woda'}, ctx()).ok, false);
});
test('broń pęka po wyczerpaniu wytrzymałości', () => {
  const g = game(); g.player.wep.dur = 1;
  applyAction(g, {type:'strikeLanded'}, ctx());
  assert.equal(g.player.wep, null);
});
test('akcje są czystym JSON-em', () => {
  const a = {type:'craft', recipe:'bandaz'};
  assert.deepEqual(JSON.parse(JSON.stringify(a)), a);
  assert.equal(applyAction(game(), {type:'hack'}, ctx()).ok, false);
});
