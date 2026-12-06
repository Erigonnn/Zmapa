/* Magazyn stanu: jedyne miejsce, przez które przechodzą akcje gracza.

   dispatch(akcja) → reguły (core/rules.js) → zdarzenia dla UI → powiadomienie sieci.
   Dziś sieć to OfflineNet (nic nie wysyła). W multi adapter sieci prześle akcję na serwer,
   a odpowiedź serwera (np. wylosowane łupy) zastąpi lokalny wynik. */
import {applyAction} from './rules.js';
import {Emitter} from '../lib/util.js';

export class Store extends Emitter {
  constructor(state, {rng, clock = () => Date.now(), net = null} = {}){
    super();
    this.state = state; this.rng = rng; this.clock = clock; this.net = net;
  }
  ctx(){ return {now:this.clock(), rng:this.rng}; }
  dispatch(action){
    const r = applyAction(this.state, action, this.ctx());
    if (r.ok && this.net) this.net.sendAction(action);
    this.publish(r.events);
    return r;
  }
  /* Zdarzenia z innych źródeł (symulacja świata, misje) idą tą samą drogą do UI. */
  publish(events){ if (events?.length) this.emit('events', events); this.emit('change'); }
}
