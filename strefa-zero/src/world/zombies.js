/* Symulacja zombie. Działa na liście graczy, a nie na jednym „ja”:
   każdy zombie goni najbliższego gracza, którego wykrył, i omija wszystkie schronienia.

   Dziś symulację liczy przeglądarka dla jednego gracza. W multi jedna instancja (serwer
   albo „gospodarz” okolicy) liczy ją dla wszystkich, a reszta dostaje snapshot(). */
import {BAL} from '../config/game-data.js';
import {dist, offset, bearing, around} from '../lib/geo.js';

export function newZombie(id, p, type, rng, kills = 0){
  const hp = type === 'runner' ? 3 : 3 + (rng.chance(.4) ? 1 : 0) + (kills > 20 && rng.chance(.2) ? 1 : 0);
  return {id, lat:p.lat, lon:p.lon, type, hp, st:'wander', hd:rng.range(0, 360), stun:0};
}

export class Horde {
  constructor(rng, prefix = 'z'){ this.rng = rng; this.zeds = []; this.seq = 0; this.prefix = prefix; }
  get(id){ return this.zeds.find(z => z.id === id); }
  add(p, type, kills = 0){ const z = newZombie(this.prefix + ++this.seq, p, type, this.rng, kills); this.zeds.push(z); return z; }
  remove(id){ this.zeds = this.zeds.filter(z => z.id !== id); }
  removeNear(p, r){ this.zeds = this.zeds.filter(z => dist(z, p) >= r); }

  /* players: [{id, pos, noise}], bases: [{lat, lon, r}] (r = promień bezpiecznej strefy). */
  spawn(dt, {players, bases, night, kills}){
    const C = BAL.zombieCount, rng = this.rng;
    const want = (night ? C.night : C.day) + Math.min(C.maxExtra, Math.floor(kills / C.perKills));
    this.zeds = this.zeds.filter(z => players.some(pl => dist(z, pl.pos) <= BAL.zombieDespawn));
    if (!players.length || this.zeds.length >= want * players.length || !rng.chance(dt * .5)) return null;
    const p = around(rng.pick(players).pos, rng, BAL.zombieSpawnMin, BAL.zombieSpawnMax);
    if (bases.some(b => dist(p, b) < b.r + 30)) return null;
    return this.add(p, night && rng.chance(BAL.runnerNightChance) ? 'runner' : 'walker', kills);
  }

  /* Ruch. Zwraca zdarzenia {t:'aggro', z, player, d} gdy zombie zaczyna kogoś gonić. */
  step(dt, {players, bases, night}){
    const D = BAL.detect, V = BAL.speed, rng = this.rng, ev = [];
    const safe = p => bases.find(b => dist(p, b) < b.r);
    for (const z of this.zeds){
      if (z.stun > 0){ z.stun -= dt; continue; }
      let tgt = null, td = Infinity;
      for (const pl of players){
        if (safe(pl.pos)) continue;
        const d = dist(z, pl.pos), det = (night ? D.night : D.day) + pl.noise * (night ? D.noiseNight : D.noiseDay);
        if ((d < det || (z.st === 'chase' && z.tgt === pl.id && d < det * 1.6)) && d < td){ tgt = pl; td = d; }
      }
      const was = z.st;
      z.st = tgt ? 'chase' : 'wander'; z.tgt = tgt?.id ?? null;
      let sp, hd;
      if (tgt){ sp = z.type === 'runner' ? V.runner : (night ? V.walkerNight : V.walkerDay); hd = bearing(z, tgt.pos); }
      else { sp = V.wander; if (rng.chance(dt * .1)) z.hd += rng.range(-90, 90); hd = z.hd; }
      const r = hd * Math.PI / 180, np = offset(z, Math.sin(r) * sp * dt, Math.cos(r) * sp * dt);
      const b = safe(np);
      if (b){ z.hd = bearing(b, z); }
      else { z.lat = np.lat; z.lon = np.lon; }
      if (was !== z.st) ev.push({t:z.st === 'chase' ? 'aggro' : 'lost', z, player:tgt?.id, d:td});
    }
    return ev;
  }
  /* Zombie wystarczająco blisko gracza, żeby zacząć walkę. */
  engaging(pos){ return this.zeds.find(z => z.stun <= 0 && dist(z, pos) < BAL.engageM); }
  nearest(pos){ let best = null, bd = Infinity; for (const z of this.zeds){ const d = dist(z, pos); if (d < bd){ bd = d; best = z; } } return best ? {z:best, d:bd} : null; }
  chasing(playerId){ return this.zeds.filter(z => z.st === 'chase' && (!playerId || z.tgt === playerId)); }
  /* Odrzuca zombie od gracza (udana ucieczka). */
  knockBack(z, from, meters, stun){ const a = bearing(from, z) * Math.PI / 180, np = offset(from, Math.sin(a) * meters, Math.cos(a) * meters); z.lat = np.lat; z.lon = np.lon; z.stun = stun; }

  snapshot(){ return this.zeds.map(({id, lat, lon, type, hp, st}) => ({id, lat, lon, type, hp, st})); }
}
