/* Ekran walki: rysuje stan Fight (combat/combat.js) i przekazuje dotknięcia.
   Skutki dla gracza (rany, pęknięta broń, łup) rozstrzyga gra przez akcje. */
import {$, replay} from './dom.js';
import {Fight, weaponStats} from '../combat/combat.js';
import {ITEMS} from '../config/game-data.js';

export class CombatView {
  /* hooks: gear(), onHit(res), onBite(ev) → true jeśli gracz żyje, onEnd(outcome) */
  constructor(hooks){
    this.h = hooks; this.fight = null; this.els = new Map();
    $('#fleeBtn').onclick = () => this.flee();
    $('#arena').addEventListener('pointerdown', e => { if (this.fight && !e.target.closest('.spot')){ this.fight.miss(); $('#fHint').textContent = 'Pudło!'; } });
  }
  get active(){ return !!this.fight; }

  start(zombie, rng){
    if (this.fight) return;
    this.fight = new Fight(zombie, this.h.gear, rng);
    this.t = performance.now();
    $('#fight').hidden = false;
    $('#fType').textContent = zombie.type === 'runner' ? 'Biegacz' : 'Szwendacz';
    $('#fHint').textContent = 'Dotykaj celowników na zombie, zanim znikną';
    $('#zfig').classList.toggle('runner', zombie.type === 'runner');
    this.render();
    this.raf = requestAnimationFrame(t => this.loop(t));
  }
  loop(now){
    const f = this.fight; if (!f) return;
    const dt = Math.min(.05, (now - this.t) / 1000); this.t = now;
    for (const ev of f.step(dt)){
      if (ev.t === 'spot') this.addSpot(ev.spot);
      else if (ev.t === 'expire') this.dropSpot(ev.id);
      else if (ev.t === 'bite' && !this.bite(ev)) return;
    }
    const k = f.threat;
    $('#zfig').style.transform = `scale(${(.62 + k * .5).toFixed(3)})`;
    $('.scene .lamp').style.opacity = (1 - k * .5).toFixed(2);
    $('#biteI').style.width = k * 100 + '%';
    for (const s of f.spots) this.place(s);
    this.raf = requestAnimationFrame(t => this.loop(t));
  }
  addSpot(s){
    const el = document.createElement('button');
    el.className = 'spot' + (s.head ? ' head' : ''); el.setAttribute('aria-label', s.head ? 'Cios w głowę' : 'Cios');
    el.style.cssText = `width:${s.size}px;height:${s.size}px;--life:${s.life}s`;
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.strike(s.id); });
    $('#arena').appendChild(el); this.els.set(s.id, el); this.place(s);
  }
  dropSpot(id){ this.els.get(id)?.remove(); this.els.delete(id); }
  place(s){
    const el = this.els.get(s.id); if (!el) return;
    const a = $('#arena').getBoundingClientRect(), f = $('#zfig').getBoundingClientRect();
    el.style.left = (f.left - a.left + f.width * s.x / 100) + 'px'; el.style.top = (f.top - a.top + f.height * s.y / 100) + 'px';
  }
  strike(id){
    const f = this.fight; if (!f) return;
    const r = f.strike(id); if (!r) return;
    this.dropSpot(id);
    $('#fHint').textContent = r.head ? `Cios w głowę! −${r.dmg}` : `Trafiony! −${r.dmg}`;
    replay($('#zfig'), 'flinch'); replay($('.splat'), 'on');
    this.h.onHit(r);
    if (r.killed) this.end('won'); else this.render();
  }
  /* Klawiatura: cios w pierwszy widoczny celownik. */
  hitFirst(){ if (this.fight?.spots.length) this.strike(this.fight.spots[0].id); }
  bite(ev){
    $('#fHint').textContent = ev.infected ? `Ugryzienie! −${ev.dmg}. Rana piecze: to infekcja.` : `Zombie cię dopadł! −${ev.dmg} zdrowia`;
    replay($('.fbox'), 'shake');
    if (!this.h.onBite(ev)){ this.end('lost'); return false; }
    this.render(); return true;
  }
  flee(){
    const f = this.fight; if (!f) return;
    const r = f.flee();
    if (r.fled) this.end('fled');
    else { $('#fHint').textContent = 'Złapał cię za rękaw!'; this.bite(r.bite); }
  }
  end(outcome){
    cancelAnimationFrame(this.raf);
    for (const el of this.els.values()) el.remove(); this.els.clear();
    const z = this.fight.z; this.fight = null;
    $('#fight').hidden = true;
    this.h.onEnd(outcome, z);
  }
  render(){
    const f = this.fight, {wep} = this.h.gear(), hp = this.h.hp();
    $('#zHp').innerHTML = Array.from({length:f.maxHp}, (_, i) => `<i class="${i < f.z.hp ? '' : 'off'}"></i>`).join('');
    $('#fMyHp').textContent = Math.max(0, Math.round(hp));
    const w = weaponStats(wep);
    $('#fWep').textContent = wep ? `${ITEMS[wep.id].n}: ${w.dmg} ${w.dmg === 1 ? 'obrażenie' : 'obrażenia'} na cios · wytrzymałość ${wep.dur}`
      : 'Gołe ręce: 1 obrażenie na cios. Załóż broń w plecaku, a punkty będą większe.';
  }
}
