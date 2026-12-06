/* Losowość. Gra nie woła Math.random bezpośrednio, tylko przez Rng:
   dzięki temu testy (i w przyszłości serwer) mogą użyć ziarna i dostać powtarzalne wyniki. */
export function mulberry32(seed){
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export class Rng {
  constructor(src = Math.random){ this.next = typeof src === 'number' ? mulberry32(src) : src; }
  float(){ return this.next(); }
  range(a, b){ return a + this.next() * (b - a); }
  int(a, b){ return Math.floor(this.range(a, b + 1)); }
  chance(p){ return this.next() < p; }
  pick(arr){ return arr[Math.floor(this.next() * arr.length)]; }
}
/* Powtarzalny hash liczb/tekstów → [0,1). */
export function hash(...vals){
  let h = 2166136261;
  for (const v of vals){
    const s = typeof v === 'number' ? String(Math.round(v * 1e5)) : String(v);
    for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= 0x9e37; h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}
export const seedOf = (...vals) => Math.floor(hash(...vals) * 4294967296);
