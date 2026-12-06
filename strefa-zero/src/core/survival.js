/* Przetrwanie: głód, pragnienie, infekcja, leczenie i produkcja w schronieniu. */
import {BAL, PRODUCTION} from '../config/game-data.js';
import {clamp, HOUR} from '../lib/util.js';
import {dist} from '../lib/geo.js';

export const safeRadius = base => BAL.safeRadius(base.lvl.bar);
export const inBase = (state, pos = state.player.pos) => !!(state.base && pos && dist(pos, state.base) < safeRadius(state.base));

/* Upływ dt sekund. offline: true przy nadrabianiu czasu nieobecności (nie zabija, wolniej w schronieniu).
   Zwraca przyczynę śmierci albo null. */
export function tickSurvival(p, dt, {sheltered = false, offline = false} = {}){
  const slow = offline && sheltered ? .5 : 1;
  p.food = clamp(p.food - dt * slow * 100 / (BAL.foodHours * HOUR), 0, 100);
  p.water = clamp(p.water - dt * slow * 100 / (BAL.waterHours * HOUR), 0, 100);
  if (p.inf > 0) p.inf = clamp(p.inf + dt * 100 / (BAL.infectionHours * HOUR), 0, 100);
  let dh = 0;
  if (p.food <= 0) dh -= BAL.starveHpPerHour / HOUR;
  if (p.water <= 0) dh -= BAL.thirstHpPerHour / HOUR;
  if (p.inf > 60) dh -= BAL.infectionHpPerHour / HOUR;
  if (sheltered && p.food > 20 && p.water > 20 && p.inf < 30) dh += BAL.baseHealPerHour / HOUR;
  else if (p.food > 50 && p.water > 50 && p.inf === 0) dh += BAL.idleHealPerHour / HOUR;
  p.hp = clamp(p.hp + dh * dt, offline ? BAL.offlineMinHp : 0, 100);
  if (offline) return null;
  if (p.inf >= 100) return 'Infekcja zwyciężyła. Wstajesz jako jeden z nich.';
  if (p.hp <= 0) return p.water <= 0 ? 'Odwodnienie.' : p.food <= 0 ? 'Wycieńczenie z głodu.' : 'Rany okazały się zbyt ciężkie.';
  return null;
}

/* Produkcja zbiornika i ogródka od ostatniego sprawdzenia. */
export function produce(base, now){
  if (!base) return;
  for (const [key, cfg] of Object.entries(PRODUCTION)){
    if (!base.lvl[key]) continue;
    const every = cfg.everyMin * 60e3, n = Math.floor((now - base.prod[key]) / every);
    if (n > 0){ base.stash[cfg.item] = Math.min(cfg.max, (base.stash[cfg.item] || 0) + n); base.prod[key] += n * every; }
  }
}
