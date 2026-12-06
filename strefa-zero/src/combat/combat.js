/* Walka jako czysta maszyna stanów, bez DOM.

   Na ciele zombie pojawiają się punkty (celowniki). Gracz trafia punkt, zanim zgaśnie → cios.
   Punkt na głowie zadaje +1 obrażeń. Każdy cios odpycha zombie i przyspiesza jego wściekłość.
   Gdy pasek zbliżania się zapełni, zombie gryzie.

   Widok (ui/combat-view.js) tylko rysuje ten stan i przekazuje dotknięcia.
   W multi ten sam kod może liczyć walkę po stronie serwera albo u gracza z weryfikacją. */
import {ITEMS, FISTS, BAL} from '../config/game-data.js';
import {clamp} from '../lib/util.js';

/* Miejsca na sylwetce w procentach [x, y, czy głowa]. Indeks 0 to głowa. */
export const SPOTS = [[51, 17, true], [46, 36], [59, 40], [50, 52], [26, 52], [78, 40], [41, 72], [61, 74], [21, 68], [89, 46]];

export function weaponStats(wep){
  const w = wep ? ITEMS[wep.id].wep : FISTS;
  return {dmg:w.dmg, size:Math.round(40 + w.zone * 110), life:.7 + w.zone * 1.5};
}
export const armorValue = arm => arm ? ITEMS[arm.id].arm.v : 0;

export class Fight {
  /* zombie: {type, hp}; gear(): {wep, arm} aktualnego gracza (broń może pęknąć w trakcie). */
  constructor(zombie, gear, rng){
    const C = BAL.combat;
    this.z = zombie; this.gear = gear; this.rng = rng;
    this.maxHp = zombie.hp;
    this.bite = 0;
    this.biteEvery = zombie.type === 'runner' ? C.biteEveryRunner : C.biteEveryWalker;
    this.spots = []; this.next = .35; this.spotId = 0;
    this.over = null; // 'won' | 'fled' | 'lost'
  }
  get threat(){ return clamp(this.bite / this.biteEvery, 0, 1); }

  /* Upływ czasu. Zwraca zdarzenia: spot (nowy celownik), expire (zgasł), bite (ugryzienie). */
  step(dt){
    if (this.over) return [];
    const C = BAL.combat, ev = [];
    this.bite += dt; this.next -= dt;
    if (this.next <= 0 && this.spots.length < C.maxSpots){
      const s = this.spawnSpot(); ev.push({t:'spot', spot:s});
      this.next = this.rng.range(...C.spotGap);
    }
    for (const s of [...this.spots]){ s.left -= dt; if (s.left <= 0){ this.removeSpot(s.id); ev.push({t:'expire', id:s.id}); } }
    if (this.bite >= this.biteEvery){ this.bite = 0; ev.push(this.rollBite()); }
    return ev;
  }
  spawnSpot(){
    const used = new Set(this.spots.map(s => s.i));
    const free = SPOTS.map((_, i) => i).filter(i => !used.has(i));
    const body = free.filter(i => i);
    const i = this.rng.chance(BAL.combat.headChance) && !used.has(0) ? 0 : this.rng.pick(body.length ? body : free);
    const [x, y, head] = SPOTS[i], w = weaponStats(this.gear().wep);
    const s = {id:++this.spotId, i, x, y, head:!!head, life:head ? w.life * .8 : w.life, size:head ? Math.round(w.size * .85) : w.size};
    s.left = s.life;
    this.spots.push(s);
    return s;
  }
  removeSpot(id){ this.spots = this.spots.filter(s => s.id !== id); }

  /* Trafienie w celownik. Zwraca {dmg, head, killed} albo null, gdy celownik już zgasł. */
  strike(id){
    const s = this.spots.find(x => x.id === id);
    if (!s || this.over) return null;
    const C = BAL.combat, dmg = weaponStats(this.gear().wep).dmg + (s.head ? 1 : 0);
    this.removeSpot(id);
    this.z.hp -= dmg;
    this.bite = Math.max(0, this.bite - C.hitPushback);
    this.biteEvery = Math.max(this.biteEvery * C.enrage, C.minBite);
    this.next = Math.min(this.next, .3);
    const killed = this.z.hp <= 0;
    if (killed) this.over = 'won';
    return {dmg, head:s.head, killed};
  }
  miss(){ if (!this.over) this.bite += BAL.combat.missPenalty; }

  rollBite(){
    const C = BAL.combat, arm = armorValue(this.gear().arm);
    const dmg = Math.round(this.rng.range(...C.biteDmg) * (1 - arm));
    return {t:'bite', dmg, infected:this.rng.chance(C.infectChance * (1 - arm))};
  }
  /* Próba ucieczki. Udana kończy walkę, nieudana kończy się ugryzieniem. */
  flee(){
    if (this.over) return null;
    const C = BAL.combat;
    if (this.rng.chance(this.z.type === 'runner' ? C.fleeRunner : C.fleeWalker)){ this.over = 'fled'; return {fled:true}; }
    return {fled:false, bite:this.rollBite()};
  }
}
