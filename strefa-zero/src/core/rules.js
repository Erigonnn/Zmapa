/* Reguły gry jako akcje.

   Każda zmiana stanu wywołana przez gracza to akcja: zwykły obiekt JSON, np. {type:'craft', recipe:'bandaz'}.
   applyAction(state, action, ctx) sprawdza, czy akcja jest dozwolona, zmienia stan i zwraca zdarzenia
   dla interfejsu (komunikaty, efekty). Nie dotyka ekranu, sieci ani zegara — dostaje je w ctx.

   Dzięki temu w trybie wieloosobowym te same akcje można wysłać na serwer, który uruchomi
   ten sam kod i rozstrzygnie wynik (np. co wypadło z przeszukania). */
import {ITEMS, LOOT, SITE_KINDS, RECIPES, UPGRADES, upgradeCost, BAL} from '../config/game-data.js';
import {add, take, has, spend, hasWith, spendWith, rollLoot, mergeLoot} from './inventory.js';
import {inBase, produce} from './survival.js';
import {newBase} from './schema.js';
import {dist} from '../lib/geo.js';
import {clamp} from '../lib/util.js';

/* ---- pomocnicze ---- */
export function log(state, m, bad = false, t = Date.now()){
  const l = state.player.log;
  l.unshift({t, m, b:!!bad});
  if (l.length > 80) l.length = 80;
}
const fail = reason => ({ok:false, reason, events:[{t:'toast', m:reason, bad:true}]});
const ok = (events = []) => ({ok:true, events});

export const siteLootedUntil = (state, site) => (state.world.sites[site.id]?.lootedAt || 0) + SITE_KINDS[site.cat].respawnMin * 60e3;
export const siteReady = (state, site, now) => siteLootedUntil(state, site) <= now;

/* Wkłada łupy do plecaka, zwraca zdarzenia i listę nazw. */
function giveLoot(state, items, where, now){
  const p = state.player, got = [], lost = [], ev = [];
  for (const [id, q] of Object.entries(items)){
    const g = add(p, id, q);
    if (g) got.push(`${ITEMS[id].n}${g > 1 ? ' ×' + g : ''}`);
    if (g < q) lost.push(ITEMS[id].n);
  }
  log(state, got.length ? `${where}: ${got.join(', ')}.` : `${where}: pusto. Ktoś był tu przed tobą.`, false, now);
  if (lost.length) ev.push({t:'toast', m:'Plecak pełny. Zostawiasz: ' + lost.join(', '), bad:true});
  return {got, ev};
}

/* ---- akcje ---- */
const handlers = {
  use(state, {item}, ctx){
    const p = state.player, it = ITEMS[item];
    if (!it || !(it.food || it.water || it.heal || it.cure)) return fail('Tego nie da się użyć.');
    if (!take(p, item)) return fail('Nie masz tego w plecaku.');
    if (it.food) p.food = clamp(p.food + it.food, 0, 100);
    if (it.water) p.water = clamp(p.water + it.water, 0, 100);
    if (it.heal) p.hp = clamp(p.hp + it.heal, 0, 100);
    if (it.cure){ p.inf = Math.max(0, p.inf - it.cure); if (!p.inf) log(state, 'Gorączka spada. Tym razem się udało.', false, ctx.now); }
    return ok([{t:'toast', m:it.n + ': użyto'}]);
  },
  equip(state, {item}){
    const p = state.player, it = ITEMS[item];
    if (!it || !(it.wep || it.arm)) return fail('Tego nie da się założyć.');
    if (!take(p, item)) return fail('Nie masz tego w plecaku.');
    const slot = it.wep ? 'wep' : 'arm';
    if (p[slot]) p.inv[p[slot].id] = (p.inv[p[slot].id] || 0) + 1;
    p[slot] = {id:item, dur:(it.wep || it.arm).dur};
    return ok([{t:'toast', m:'Założono: ' + it.n}]);
  },
  unequip(state, {slot}){
    const p = state.player;
    if (!['wep', 'arm'].includes(slot) || !p[slot]) return fail('Nic tam nie masz.');
    p.inv[p[slot].id] = (p.inv[p[slot].id] || 0) + 1; p[slot] = null;
    return ok();
  },
  drop(state, {item}){
    return take(state.player, item) ? ok() : fail('Nie masz tego w plecaku.');
  },
  craft(state, {recipe}, ctx){
    const r = RECIPES.find(x => x.id === recipe), p = state.player;
    if (!r) return fail('Nieznany przepis.');
    if (r.workshop && !state.base?.lvl.shop) return fail('Do tego potrzebny jest warsztat w schronieniu.');
    if (!has(p, r.need)) return fail('Brakuje materiałów.');
    spend(p, r.need);
    if (!add(p, r.gives || r.id)) return fail('Plecak pełny.');
    log(state, 'Zrobiono: ' + r.n + '.', false, ctx.now);
    return ok([{t:'toast', m:'Zrobiono: ' + r.n}]);
  },
  foundBase(state, _a, ctx){
    const pos = state.player.pos;
    if (!pos) return fail('Brak pozycji.');
    state.base = newBase(pos, state.player.id, ctx.now);
    log(state, 'Zajmujesz schronienie. Pierwsza noc za zamkniętymi drzwiami.', false, ctx.now);
    return ok([{t:'base'}]);
  },
  stashMaterials(state){
    if (!inBase(state)) return fail('Musisz być w schronieniu.');
    const p = state.player, s = state.base.stash;
    for (const [k, q] of Object.entries(p.inv)) if (ITEMS[k].mat){ s[k] = (s[k] || 0) + q; delete p.inv[k]; }
    return ok([{t:'toast', m:'Materiały w magazynie.'}]);
  },
  takeFromStash(state, {item}){
    if (!inBase(state)) return fail('Musisz być w schronieniu.');
    const s = state.base.stash;
    if (!(s[item] > 0)) return fail('Tego nie ma w magazynie.');
    if (!add(state.player, item)) return fail('Plecak pełny.');
    if (--s[item] <= 0) delete s[item];
    return ok();
  },
  upgrade(state, {key}, ctx){
    const u = UPGRADES[key];
    if (!u) return fail('Nieznana rozbudowa.');
    if (!inBase(state)) return fail('Musisz być w schronieniu.');
    const b = state.base, l = b.lvl[key] || 0;
    if (l >= u.max) return fail('To jest już ukończone.');
    const cost = upgradeCost(key, l);
    if (!hasWith(state.player, b.stash, cost)) return fail('Brakuje materiałów.');
    produce(b, ctx.now);
    spendWith(state.player, b.stash, cost);
    b.lvl[key] = l + 1;
    if (b.prod[key] !== undefined) b.prod[key] = ctx.now;
    log(state, `Zbudowano: ${u.n}${u.max > 1 ? ' (poziom ' + (l + 1) + ')' : ''}.`, false, ctx.now);
    return ok([{t:'base'}]);
  },
  /* Przeszukanie miejsca. Wynik losuje ten, kto wykonuje akcję (dziś przeglądarka, w multi serwer). */
  lootSite(state, {site}, ctx){
    const kind = SITE_KINDS[site?.cat];
    if (!kind) return fail('Nieznane miejsce.');
    if (!state.player.pos || dist(state.player.pos, site) > BAL.searchRangeM + 5) return fail('Za daleko, podejdź bliżej.');
    if (!siteReady(state, site, ctx.now)) return fail('Ktoś już to przeszukał.');
    state.world.sites[site.id] = {lootedAt:ctx.now, by:state.player.id};
    state.player.stats.searches++;
    const items = rollLoot(LOOT[site.cat], kind.rolls + (ctx.rng.chance(.3) ? 1 : 0), ctx.rng);
    const {got, ev} = giveLoot(state, items, site.name, ctx.now);
    return ok([...ev, {t:'toast', m:got.length ? 'Znaleziono: ' + got.join(', ') : 'Pusto.'}, {t:'sites'}]);
  },
  openDrop(state, _a, ctx){
    const m = state.world.mission;
    if (!m) return fail('Sygnał zniknął.');
    if (!state.player.pos || dist(state.player.pos, m) > BAL.dropRangeM + 5) return fail('Za daleko od skrzyni.');
    state.player.stats.searches++;
    const items = mergeLoot(rollLoot(LOOT.mil, m.big ? 5 : 3, ctx.rng), rollLoot(LOOT.food, 2, ctx.rng));
    const {got, ev} = giveLoot(state, items, m.n, ctx.now);
    state.world.mission = null;
    state.world.nextMission = ctx.now + (state.base?.lvl.radio ? BAL.mission.cooldownRadioMin : BAL.mission.cooldownMin) * 60e3;
    return ok([...ev, {t:'toast', m:'Zdobyto: ' + got.join(', ')}, {t:'mission'}]);
  },
  /* Wyniki walki. Same rzuty kośćmi odbywają się w module walki, tu tylko skutki dla gracza. */
  strikeLanded(state, _a, ctx){
    const p = state.player, ev = [];
    if (p.wep && --p.wep.dur <= 0){
      const n = ITEMS[p.wep.id].n; p.wep = null;
      log(state, n + ' pęka w trakcie walki.', true, ctx.now); ev.push({t:'toast', m:n + ' pęka.', bad:true});
    }
    return ok(ev);
  },
  bitten(state, {dmg, infected}, ctx){
    const p = state.player, ev = [];
    p.hp -= dmg;
    if (infected){ p.inf = Math.max(p.inf, 8); log(state, 'Ugryzienie. Rana zaczyna się jątrzyć.', true, ctx.now); }
    if (p.arm && --p.arm.dur <= 0){ ev.push({t:'toast', m:ITEMS[p.arm.id].n + ' rozpada się.', bad:true}); p.arm = null; }
    if (p.hp <= 0) return handlers.die(state, {cause:'Rozszarpany na ulicy.'}, ctx);
    return ok(ev);
  },
  killed(state, {zombie}, ctx){
    state.player.stats.kills++;
    log(state, zombie === 'runner' ? 'Biegacz leży. Serce wali jak młot.' : 'Szwendacz pada na asfalt.', false, ctx.now);
    const ev = [{t:'toast', m:zombie === 'runner' ? 'Biegacz pokonany.' : 'Szwendacz pokonany.'}];
    if (ctx.rng.chance(BAL.combat.dropChance)) ev.push(...giveLoot(state, rollLoot(LOOT.wreck, 1, ctx.rng), 'Przy ciele', ctx.now).ev);
    return ok(ev);
  },
  fled(state, _a, ctx){ log(state, 'Wyrywasz się i uciekasz. Masz kilka sekund przewagi.', false, ctx.now); return ok(); },
  die(state, {cause}, ctx){
    const p = state.player;
    if (p.dead) return ok();
    p.dead = true; p.deathCause = cause; p.diedAt = ctx.now;
    return ok([{t:'died', cause}]);
  },
};

export const ACTIONS = Object.keys(handlers);

export function applyAction(state, action, ctx){
  const h = handlers[action?.type];
  if (!h) return fail('Nieznana akcja: ' + action?.type);
  if (state.player.dead && action.type !== 'die') return {ok:false, reason:'dead', events:[]};
  return h(state, action, ctx);
}
