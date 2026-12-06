/* Model stanu gry i migracje zapisów.

   Stan jest zwykłym obiektem JSON podzielonym na części o różnym „właścicielu”:
   - player: prywatne dane jednego gracza (zdrowie, plecak, statystyki, dziennik),
   - base:   schronienie gracza (w trybie wieloosobowym może być wspólne dla drużyny),
   - world:  wspólny świat (stan miejsc z łupami, zrzuty radiowe) — w multi zarządza nim serwer,
   - meta:   dane techniczne tej instalacji (tryb, czas zapisu).
   Każda część da się wysłać przez sieć bez przeróbek. */
import {uid} from '../lib/util.js';
import {BAL} from '../config/game-data.js';

export const VERSION = 2;

export function newPlayer(now, {id = uid('p_'), name = 'Ocalały'} = {}){
  return {
    id, name, createdAt:now,
    hp:100, food:80, water:80, inf:0,
    inv:{konserwa:1, woda:1, bandaz:1}, wep:{id:'noz', dur:25}, arm:null,
    pos:null, dead:false, deathCause:null,
    stats:{kills:0, dist:0, searches:0},
    log:[],
  };
}
export function newGame(now, opts){
  return {
    v:VERSION,
    player:newPlayer(now, opts),
    base:null,
    world:{sites:{}, mission:null, nextMission:now + BAL.mission.firstAfterMin * 60e3},
    meta:{last:now, mode:'test'},
  };
}
export function newBase(pos, owner, now){
  return {id:uid('b_'), owner, lat:pos.lat, lon:pos.lon,
    lvl:{bar:0, tank:0, garden:0, shop:0, radio:0}, stash:{}, prod:{tank:now, garden:now}};
}

/* Zapis z pierwszej wersji gry (płaski obiekt v:1) → v2. */
function fromV1(o){
  const now = Date.now();
  const g = newGame(o.started || now);
  Object.assign(g.player, {
    createdAt:o.started || now, hp:o.hp, food:o.food, water:o.water, inf:o.inf || 0,
    inv:o.inv || {}, wep:o.wep || null, arm:o.arm || null, pos:o.pos || null, dead:!!o.dead,
    stats:{kills:o.kills || 0, dist:o.dist || 0, searches:o.searches || 0}, log:o.log || [],
  });
  if (o.shelter){
    const s = o.shelter;
    g.base = {id:uid('b_'), owner:g.player.id, lat:s.lat, lon:s.lon,
      lvl:{bar:s.bar || 0, tank:s.tank || 0, garden:s.garden || 0, shop:s.shop || 0, radio:s.radio || 0},
      stash:s.stash || {}, prod:{tank:s.tankT || now, garden:s.gardenT || now}};
  }
  for (const [id, t] of Object.entries(o.looted || {})) g.world.sites[id] = {lootedAt:t};
  g.world.mission = o.mission || null; g.world.nextMission = o.nextMission || now;
  g.meta = {last:o.last || now, mode:o.mode || 'test'};
  return g;
}
export function migrate(raw){
  if (!raw || typeof raw !== 'object') return null;
  if (raw.v === 1) raw = fromV1(raw);
  if (raw.v !== VERSION || !raw.player) return null;
  return raw;
}
