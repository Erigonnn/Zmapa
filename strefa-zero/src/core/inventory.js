/* Plecak, magazyn i losowanie łupów. Czyste funkcje na danych gracza. */
import {ITEMS, BAL} from '../config/game-data.js';

export const itemWeight = id => ITEMS[id]?.w || 0;
export function weight(p){
  let w = 0;
  for (const [k, q] of Object.entries(p.inv)) w += itemWeight(k) * q;
  if (p.wep) w += itemWeight(p.wep.id);
  if (p.arm) w += itemWeight(p.arm.id);
  return w;
}
/* Dodaje do plecaka tyle sztuk, ile się zmieści. Zwraca liczbę dodanych. */
export function add(p, id, q = 1){
  let got = 0;
  while (got < q && weight(p) + itemWeight(id) <= BAL.capacityKg + 1e-9){ p.inv[id] = (p.inv[id] || 0) + 1; got++; }
  return got;
}
export function take(p, id, q = 1){
  if ((p.inv[id] || 0) < q) return false;
  p.inv[id] -= q; if (!p.inv[id]) delete p.inv[id];
  return true;
}
export const has = (p, need) => Object.entries(need).every(([k, q]) => (p.inv[k] || 0) >= q);
export function spend(p, need){ for (const [k, q] of Object.entries(need)) take(p, k, q); }

/* Dostępność z plecaka + magazynu (gdy gracz jest w schronieniu). */
export const available = (p, stash, k) => (p.inv[k] || 0) + (stash ? stash[k] || 0 : 0);
export const hasWith = (p, stash, need) => Object.entries(need).every(([k, q]) => available(p, stash, k) >= q);
export function spendWith(p, stash, need){
  for (const [k, q] of Object.entries(need)){
    const fromBag = Math.min(q, p.inv[k] || 0);
    take(p, k, fromBag);
    if (q > fromBag){ stash[k] -= q - fromBag; if (stash[k] <= 0) delete stash[k]; }
  }
}

/* Losuje n razy z tabeli [id, waga, max]. Zwraca {id: ilość}. */
export function rollLoot(table, n, rng){
  const tot = table.reduce((s, r) => s + r[1], 0), out = {};
  for (let i = 0; i < n; i++){
    let r = rng.float() * tot;
    for (const [id, w, mx] of table){ if ((r -= w) <= 0){ out[id] = Math.min(mx, (out[id] || 0) + 1); break; } }
  }
  return out;
}
export const mergeLoot = (...ls) => { const o = {}; for (const l of ls) for (const [k, q] of Object.entries(l)) o[k] = (o[k] || 0) + q; return o; };
