/* Miejsca z łupami: prawdziwe sklepy, apteki i stacje z OpenStreetMap plus wraki.
   Lista miejsc jest wyliczana tak samo u każdego gracza (te same id z OSM, wraki z ziarna siatki),
   więc w multi wystarczy synchronizować tylko stan przeszukania: world.sites[id]. */
import {SITE_KINDS} from '../config/game-data.js';
import {Rng, seedOf} from '../lib/rng.js';

export function catOf(t){
  const a = t.amenity || '', s = t.shop;
  if (/pharmacy|hospital|clinic|doctors|dentist|veterinary/.test(a) || s === 'chemist' || s === 'medical_supply') return 'med';
  if (/police|fire_station|ranger_station/.test(a) || t.military) return 'mil';
  if (a === 'fuel') return 'fuel';
  if (/supermarket|convenience|grocery|bakery|butcher|kiosk|greengrocer|beverages|deli|alcohol/.test(s || '')) return 'food';
  if (/hardware|doityourself|car_repair|trade|garden_centre|tools|farm|car_parts/.test(s || '')) return 'tools';
  if (s) return 'mix';
  return null;
}

const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
export const FETCH_RADIUS = 900;

/* Pobiera miejsca z Overpass. Zwraca listę albo null, gdy nie ma połączenia. */
export async function fetchOsmSites(p, fetchImpl = globalThis.fetch){
  const q = `[out:json][timeout:20];(nwr["shop"](around:${FETCH_RADIUS},${p.lat},${p.lon});nwr["amenity"~"^(pharmacy|hospital|clinic|doctors|fuel|police|fire_station|veterinary)$"](around:${FETCH_RADIUS},${p.lat},${p.lon}););out center 160;`;
  for (const ep of ENDPOINTS){
    try {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 22000);
      const r = await fetchImpl(ep, {method:'POST', body:'data=' + encodeURIComponent(q), headers:{'Content-Type':'application/x-www-form-urlencoded'}, signal:ctl.signal});
      clearTimeout(tm);
      if (!r.ok) continue;
      return parseOsm((await r.json()).elements);
    } catch(e){ /* następny serwer */ }
  }
  return null;
}
export function parseOsm(els){
  const out = [];
  for (const e of els || []){
    const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon, t = e.tags || {}, cat = catOf(t);
    if (lat == null || !cat) continue;
    out.push({id:e.type[0] + e.id, lat, lon, cat, name:String(t.name || t.brand || SITE_KINDS[cat].l).slice(0, 60)});
  }
  return out;
}

/* Wraki i ruiny w siatce ~500 m, zawsze w tych samych miejscach dla wszystkich. */
const WRECK_NAMES = ['Spalony radiowóz', 'Porzucone kombi', 'Wywrócona ciężarówka', 'Wrak autobusu'];
const RUIN_NAMES = ['Opuszczony garaż', 'Splądrowany kiosk', 'Kontener budowlany', 'Altana na działkach'];
export function wrecks(p, n){
  const out = [], gx = Math.round(p.lat * 200), gy = Math.round(p.lon * 120), cnt = Math.max(1, Math.round(n / 9));
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++){
    const key = (gx + a) + ':' + (gy + b), r = new Rng(seedOf('wreck', key));
    for (let i = 0; i < cnt; i++){
      const lat = (gx + a + r.float() - .5) / 200, lon = (gy + b + r.float() - .5) / 120;
      const cat = r.chance(.7) ? 'wreck' : 'mix';
      out.push({id:'g' + key + ':' + i, lat, lon, cat, name:r.pick(cat === 'wreck' ? WRECK_NAMES : RUIN_NAMES)});
    }
  }
  return out;
}

/* Rejestr znanych miejsc (bez duplikatów). */
export class SiteIndex {
  constructor(){ this.map = new Map(); }
  addAll(list){ const added = []; for (const s of list) if (!this.map.has(s.id)){ this.map.set(s.id, s); added.push(s); } return added; }
  get(id){ return this.map.get(id); }
  get all(){ return [...this.map.values()]; }
}
