/* Zapis gry w localStorage, z migracją starego formatu. Wymienny: w multi stan gracza
   może trzymać serwer, a lokalny zapis zostaje jako kopia offline. */
import {migrate} from '../core/schema.js';

const KEY = 'strefa-zero-v2', OLD = 'strefa-zero-v1';

export class LocalStorageSave {
  constructor(ls = globalThis.localStorage){ this.ls = ls; }
  load(){
    for (const k of [KEY, OLD]){
      try { const g = migrate(JSON.parse(this.ls.getItem(k))); if (g) return g; } catch(e){}
    }
    return null;
  }
  save(state){ try { this.ls.setItem(KEY, JSON.stringify(state)); this.ls.removeItem(OLD); } catch(e){} }
  clear(){ try { this.ls.removeItem(KEY); this.ls.removeItem(OLD); } catch(e){} }
}
