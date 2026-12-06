'use strict';
/* Strefa Zero — gra GPS o przetrwaniu apokalipsy zombie.
   Cała logika działa w przeglądarce; stan zapisuje się w localStorage. */
(() => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SAVE = 'strefa-zero-v1';
const HOUR = 3600;

/* ---------- Przedmioty ---------- */
const ITEMS = {
  konserwa:   {n:'Konserwa', w:.5, food:35, d:'Fasola w sosie. Termin minął, ale kto by liczył.'},
  baton:      {n:'Baton energetyczny', w:.1, food:15},
  woda:       {n:'Butelka wody', w:1, water:40},
  napoj:      {n:'Napój izotoniczny', w:.6, water:25, food:5},
  warzywa:    {n:'Warzywa z ogródka', w:.5, food:22, water:6},
  bandaz:     {n:'Bandaż', w:.1, heal:15},
  apteczka:   {n:'Apteczka', w:1, heal:45},
  antybiotyki:{n:'Antybiotyki', w:.1, cure:60, d:'Spowalniają infekcję. Nie leczą ugryzień w całości.'},
  szmaty:     {n:'Szmaty', w:.2},
  deski:      {n:'Deski', w:2},
  gwozdzie:   {n:'Gwoździe', w:.2},
  zlom:       {n:'Złom', w:1.5},
  tasma:      {n:'Taśma klejąca', w:.2},
  elektronika:{n:'Elektronika', w:.4},
  baterie:    {n:'Baterie', w:.1},
  nasiona:    {n:'Nasiona', w:.05},
  paliwo:     {n:'Kanister paliwa', w:3},
  noz:        {n:'Nóż kuchenny', w:.3, wep:{dmg:1, zone:.15, dur:25}},
  kij:        {n:'Kij z gwoździami', w:1.5, wep:{dmg:2, zone:.17, dur:14}},
  lom:        {n:'Łom', w:2, wep:{dmg:2, zone:.19, dur:45}},
  maczeta:    {n:'Maczeta', w:1, wep:{dmg:2, zone:.24, dur:35}},
  siekiera:   {n:'Siekiera strażacka', w:2.2, wep:{dmg:3, zone:.19, dur:40}},
  kurtka:     {n:'Skórzana kurtka', w:2, arm:{v:.25, dur:20}},
  kamizelka:  {n:'Kamizelka taktyczna', w:3, arm:{v:.45, dur:35}},
};
const CAP = 25; // kg

/* Tabele łupów: [id, waga, max ilość] */
const LOOT = {
  food: [['konserwa',5,3],['baton',5,3],['woda',6,2],['napoj',4,2],['szmaty',2,2],['baterie',2,2],['noz',1,1]],
  med:  [['bandaz',6,3],['apteczka',3,1],['antybiotyki',3,2],['woda',2,1],['szmaty',3,2]],
  tools:[['deski',5,3],['gwozdzie',5,3],['zlom',4,2],['tasma',4,2],['lom',2,1],['siekiera',1,1],['nasiona',2,2]],
  fuel: [['paliwo',3,1],['napoj',4,2],['baton',4,2],['tasma',2,1],['zlom',2,1],['baterie',2,2]],
  mil:  [['kamizelka',2,1],['maczeta',3,1],['apteczka',4,1],['antybiotyki',3,2],['konserwa',4,3],['baterie',3,3],['elektronika',3,2]],
  mix:  [['szmaty',4,3],['elektronika',3,1],['baterie',3,2],['konserwa',3,1],['woda',3,1],['kurtka',1,1],['deski',3,2],['zlom',3,1]],
  wreck:[['zlom',5,2],['paliwo',2,1],['elektronika',3,1],['szmaty',3,2],['woda',2,1],['tasma',2,1],['baton',2,1]],
};
const CATS = {
  food:{l:'Sklep spożywczy', s:'S', cls:''}, med:{l:'Apteka / przychodnia', s:'+', cls:'med'},
  tools:{l:'Market budowlany', s:'T', cls:''}, fuel:{l:'Stacja paliw', s:'P', cls:''},
  mil:{l:'Posterunek służb', s:'!', cls:'mil'}, mix:{l:'Sklep', s:'?', cls:''}, wreck:{l:'Porzucone auto', s:'A', cls:''},
};

const RECIPES = [
  {id:'bandaz', n:'Bandaż', need:{szmaty:2}},
  {id:'kij', n:'Kij z gwoździami', need:{deski:1, gwozdzie:2}},
  {id:'maczeta', n:'Maczeta', need:{zlom:3, tasma:1}, ws:true},
  {id:'kurtka', n:'Prowizoryczny pancerz', need:{szmaty:3, tasma:2, zlom:1}, ws:true, gives:'kurtka'},
];
const UPGRADES = {
  bar:   {n:'Barykady', max:3, cost:l=>({deski:2+l*2, gwozdzie:2+l}), d:l=>`Promień bezpiecznej strefy: ${safeR(l+1)} m`},
  tank:  {n:'Zbiornik na deszczówkę', max:1, cost:()=>({zlom:3, deski:2, tasma:1}), d:()=>'1 butelka wody co 90 minut'},
  garden:{n:'Ogródek', max:1, cost:()=>({nasiona:2, deski:2}), d:()=>'Porcja warzyw co 2 godziny'},
  shop:  {n:'Warsztat', max:1, cost:()=>({zlom:4, deski:3, gwozdzie:2}), d:()=>'Odblokowuje maczetę i pancerz'},
  radio: {n:'Radiostacja', max:1, cost:()=>({elektronika:2, baterie:2, zlom:1}), d:()=>'Częstsze i lepsze zrzuty zaopatrzenia'},
};
const safeR = l => 30 + l * 12;

/* ---------- Geometria ---------- */
const MLAT = 110540, mLon = lat => 111320 * Math.cos(lat * Math.PI / 180);
const dxy = (a, b) => [(b.lon - a.lon) * mLon(a.lat), (b.lat - a.lat) * MLAT];
const dist = (a, b) => Math.hypot(...dxy(a, b));
const off = (p, dx, dy) => ({lat: p.lat + dy / MLAT, lon: p.lon + dx / mLon(p.lat)});
const bearing = (a, b) => { const [x, y] = dxy(a, b); return Math.atan2(x, y) * 180 / Math.PI; };
const dirName = b => ['północ','północny wschód','wschód','południowy wschód','południe','południowy zachód','zachód','północny zachód'][Math.round(((b % 360) + 360) % 360 / 45) % 8];
const fmtM = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';

/* ---------- Stan ---------- */
let S = null;
const fresh = () => ({
  v:1, started:Date.now(), last:Date.now(), hp:100, food:80, water:80, inf:0,
  inv:{konserwa:1, woda:1, bandaz:1}, wep:{id:'noz', dur:25}, arm:null,
  shelter:null, looted:{}, kills:0, dist:0, searches:0, mission:null, nextMission:Date.now() + 2*60e3,
  log:[], dead:false, mode:'test', pos:null, gen:{},
});
function load(){ try { const j = JSON.parse(localStorage.getItem(SAVE)); if (j && j.v === 1) return j; } catch(e){} return null; }
function save(){ if (!S) return; S.last = Date.now(); try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch(e){} }

/* ---------- Czas gry ---------- */
let pos = null, zeds = [], pois = [], noise = 0, paused = false, fight = null, searching = null;
let target = null, keys = {}, running = false, lastFetch = null, fetching = false, gpsSpeed = 0, lastGps = null;
let map, meMk, baseMk, baseCircle, missionMk, zid = 0, lastTick = performance.now(), saveT = 0, uiT = 0, audio = null;
const isNight = () => { const h = new Date().getHours(); return h >= 21 || h < 5; };

/* ---------- Dziennik / toast ---------- */
function log(t, bad){ S.log.unshift({t:Date.now(), m:t, b:!!bad}); S.log.length = Math.min(S.log.length, 80); }
let toastT;
function toast(t, bad){ const el = $('#toast'); el.textContent = t; el.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => el.className = '', 3600); }

/* ---------- Ekwipunek ---------- */
const weight = () => Object.entries(S.inv).reduce((s, [k, q]) => s + (ITEMS[k]?.w || 0) * q, 0)
  + (S.wep ? ITEMS[S.wep.id].w : 0) + (S.arm ? ITEMS[S.arm.id].w : 0);
function add(id, q = 1){ let got = 0; for (let i = 0; i < q; i++){ if (weight() + ITEMS[id].w > CAP) break; S.inv[id] = (S.inv[id] || 0) + 1; got++; } return got; }
function take(id, q = 1){ if ((S.inv[id] || 0) < q) return false; S.inv[id] -= q; if (!S.inv[id]) delete S.inv[id]; return true; }
const has = need => Object.entries(need).every(([k, q]) => (S.inv[k] || 0) >= q);
const spend = need => Object.entries(need).forEach(([k, q]) => take(k, q));
function roll(table, n){
  const tot = table.reduce((s, r) => s + r[1], 0), out = {};
  for (let i = 0; i < n; i++){ let r = Math.random() * tot; for (const [id, w, mx] of table){ if ((r -= w) <= 0){ out[id] = Math.min(mx, (out[id] || 0) + 1); break; } } }
  return out;
}
function giveLoot(items, where){
  const got = [], lost = [];
  for (const [id, q] of Object.entries(items)){ const g = add(id, q); if (g) got.push(`${ITEMS[id].n}${g > 1 ? ' ×' + g : ''}`); if (g < q) lost.push(ITEMS[id].n); }
  if (got.length) log(`${where}: ${got.join(', ')}.`); else log(`${where}: pusto. Ktoś był tu przed tobą.`);
  if (lost.length) toast('Plecak pełny. Zostawiasz: ' + lost.join(', '), true);
  return got;
}

/* ---------- Mapa (MapLibre, wektorowa, 3D) ---------- */
let follow = true, styleReady = false, targetMk = null, usedRaster = false;
function Mk(p, html, onClick, z){
  const el = document.createElement('div'); el.className = 'mk'; el.innerHTML = html;
  if (onClick) el.addEventListener('click', e => { e.stopPropagation(); onClick(); }); else el.style.pointerEvents = 'none';
  if (z) el.style.zIndex = z;
  const m = new maplibregl.Marker({element:el, pitchAlignment:'viewport', rotationAlignment:'viewport'}).setLngLat([p.lon, p.lat]).addTo(map);
  return {set:(lat, lon) => m.setLngLat([lon, lat]), html:h => { el.innerHTML = h; }, remove:() => m.remove()};
}
function circle(c, r){ const pts = []; for (let i = 0; i <= 48; i++){ const a = i / 48 * Math.PI * 2, q = off(c, Math.sin(a) * r, Math.cos(a) * r); pts.push([q.lon, q.lat]); } return {type:'Feature', geometry:{type:'Polygon', coordinates:[pts]}}; }
function addOverlays(){
  if (map.getSource('base')) return;
  if (window.SZ_RUINS) window.SZ_RUINS.init(map);
  map.addSource('base', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
  map.addLayer({id:'base-fill', type:'fill', source:'base', paint:{'fill-color':'#7f9f6a', 'fill-opacity':.1}});
  map.addLayer({id:'base-line', type:'line', source:'base', paint:{'line-color':'#7f9f6a', 'line-width':1.5, 'line-dasharray':[2, 3]}});
  map.addSource('route', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
  map.addLayer({id:'route', type:'line', source:'route', paint:{'line-color':'#e3e1d9', 'line-width':2, 'line-opacity':.6, 'line-dasharray':[1, 2]}});
  styleReady = true; drawBase(); drawTarget();
}
function useRaster(why){
  if (usedRaster) return; usedRaster = true; styleReady = false;
  console.warn('Mapa wektorowa niedostępna, przełączam na rastrową:', why);
  map.setStyle(window.SZ_STYLE_RASTER);
}
function initMap(p){
  map = new maplibregl.Map({container:'map', style:window.SZ_STYLE, center:[p.lon, p.lat], zoom:16.6, pitch:48, maxPitch:65,
    attributionControl:{compact:true}});
  let tilesOk = false;
  map.on('style.load', addOverlays);
  map.on('sourcedata', e => { if (e.sourceId === 'omt' && e.isSourceLoaded) tilesOk = true; });
  map.on('error', e => { const m = String(e && e.error && (e.error.url || e.error.message) || ''); console.warn('Błąd mapy:', e && e.sourceId, m); if (!tilesOk && !usedRaster && (e.sourceId === 'omt' || /openfreemap\.org\/planet|\/t\/\d/.test(m)) && !/fonts/.test(m)) useRaster(m); });
  setTimeout(() => { if (!tilesOk && !usedRaster) useRaster('timeout'); }, 10000);
  meMk = Mk(p, '<div class="me"></div>', null, 5);
  map.on('click', e => {
    if (S.mode !== 'test' || fight || paused) return;
    target = {lat:e.lngLat.lat, lon:e.lngLat.lng}; follow = true; drawTarget();
  });
  map.on('dragstart', () => { follow = false; });
  drawMission();
}
function drawTarget(){
  if (!map) return;
  if (targetMk){ targetMk.remove(); targetMk = null; }
  if (styleReady) map.getSource('route').setData(target && pos ? {type:'Feature', geometry:{type:'LineString', coordinates:[[pos.lon, pos.lat], [target.lon, target.lat]]}} : {type:'FeatureCollection', features:[]});
  if (target) targetMk = Mk(target, '<div class="tgt"></div>');
}
function drawBase(){
  if (baseMk){ baseMk.remove(); baseMk = null; }
  if (!map) return;
  if (styleReady) map.getSource('base').setData(S.shelter ? circle(S.shelter, safeR(S.shelter.bar)) : {type:'FeatureCollection', features:[]});
  if (S.shelter) baseMk = Mk(S.shelter, '<div class="base">⌂</div>', () => openSheet('shelter'), 3);
}
function drawMission(){
  if (missionMk){ missionMk.remove(); missionMk = null; }
  if (!S.mission || !map) return;
  missionMk = Mk(S.mission, '<div class="flare"></div>', () => openSheet('radio'), 2);
}
function poiHtml(p){ const c = CATS[p.cat], empty = lootedUntil(p) > Date.now();
  return `<div class="poi ${c.cls}${empty ? ' empty' : ''}">${c.s}</div>`; }
const lootedUntil = p => (S.looted[p.id] || 0) + (p.cat === 'wreck' ? 2 : 1) * 45 * 60e3;

/* ---------- Miejsca z OpenStreetMap ---------- */
function catOf(t){
  const a = t.amenity, s = t.shop;
  if (/pharmacy|hospital|clinic|doctors|dentist|veterinary/.test(a || '') || s === 'chemist' || s === 'medical_supply') return 'med';
  if (/police|fire_station|ranger_station/.test(a || '') || t.military) return 'mil';
  if (a === 'fuel') return 'fuel';
  if (/supermarket|convenience|grocery|bakery|butcher|kiosk|greengrocer|beverages|deli|alcohol/.test(s || '')) return 'food';
  if (/hardware|doityourself|car_repair|trade|garden_centre|tools|farm|car_parts/.test(s || '')) return 'tools';
  if (s) return 'mix';
  return null;
}
async function fetchPois(p){
  if (fetching) return; fetching = true; lastFetch = p;
  const q = `[out:json][timeout:20];(nwr["shop"](around:900,${p.lat},${p.lon});nwr["amenity"~"^(pharmacy|hospital|clinic|doctors|fuel|police|fire_station|veterinary)$"](around:900,${p.lat},${p.lon}););out center 160;`;
  let els = null;
  for (const ep of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']){
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 22000);
      const r = await fetch(ep, {method:'POST', body:'data=' + encodeURIComponent(q), headers:{'Content-Type':'application/x-www-form-urlencoded'}, signal:ctl.signal});
      clearTimeout(tm); if (!r.ok) continue; els = (await r.json()).elements; break;
    } catch(e){}
  }
  const list = [];
  if (els) for (const e of els){
    const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon, t = e.tags || {}, cat = catOf(t);
    if (lat == null || !cat) continue;
    list.push({id:e.type[0] + e.id, lat, lon, cat, name:String(t.name || t.brand || CATS[cat].l).slice(0, 60)});
  }
  list.push(...wrecks(p, els ? 8 : 22));
  if (!els) toast('Brak połączenia z mapą miejsc. Szukasz wśród wraków i ruin.', true);
  const known = new Set(pois.map(x => x.id));
  for (const x of list) if (!known.has(x.id)){ x.mk = Mk(x, poiHtml(x), () => openSheet('poi', x)); pois.push(x); }
  fetching = false;
}
/* Wraki i ruiny generowane deterministycznie w siatce ~500 m, żeby zostawały na miejscu. */
function wrecks(p, n){
  const out = [], gx = Math.round(p.lat * 200), gy = Math.round(p.lon * 120);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++){
    const key = (gx + a) + ':' + (gy + b);
    let seed = [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
    const r = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const cnt = Math.max(1, Math.round(n / 9));
    for (let i = 0; i < cnt; i++){
      const lat = (gx + a + r() - .5) / 200, lon = (gy + b + r() - .5) / 120;
      const kind = r() < .7 ? 'wreck' : 'mix';
      out.push({id:'g' + key + ':' + i, lat, lon, cat:kind, name:kind === 'wreck' ? pickS(r, ['Spalony radiowóz','Porzucone kombi','Wywrócona ciężarówka','Wrak autobusu']) : pickS(r, ['Opuszczony garaż','Splądrowany kiosk','Kontener budowlany','Altana na działkach'])});
    }
  }
  return out;
}
const pickS = (r, a) => a[Math.floor(r() * a.length)];

/* ---------- Zombie ---------- */
function spawnZeds(dt){
  const night = isNight(), want = (night ? 11 : 6) + Math.min(6, Math.floor(S.kills / 15));
  for (const z of zeds) if (dist(z, pos) > 750){ z.mk.remove(); z.dead = true; }
  zeds = zeds.filter(z => !z.dead);
  if (zeds.length < want && Math.random() < dt * .5){
    const a = rnd(0, Math.PI * 2), d = rnd(170, 450), p = off(pos, Math.sin(a) * d, Math.cos(a) * d);
    if (S.shelter && dist(p, S.shelter) < safeR(S.shelter.bar) + 30) return;
    addZed(p, night && Math.random() < .15 ? 'runner' : 'walker');
  }
}
function addZed(p, type){
  const z = {id:++zid, lat:p.lat, lon:p.lon, type, hp:type === 'runner' ? 3 : 3 + (Math.random() < .4 ? 1 : 0) + (S.kills > 20 && Math.random() < .2 ? 1 : 0), st:'wander', hd:rnd(0, 360), stun:0};
  z.mk = Mk(p, zedHtml(z), null, 4);
  zeds.push(z); return z;
}
const zedHtml = z => `<div class="zed ${z.st === 'chase' ? 'chase' : ''} ${z.type}"></div>`;
function moveZeds(dt){
  const night = isNight(), base = S.shelter, sr = base ? safeR(base.bar) : 0;
  const detect = (night ? 90 : 55) + noise * (night ? 2.2 : 1.6);
  for (const z of zeds){
    if (z.stun > 0){ z.stun -= dt; continue; }
    const d = dist(z, pos), was = z.st;
    if (d < detect || (z.st === 'chase' && d < detect * 1.6)) z.st = 'chase'; else z.st = 'wander';
    if (base && dist(pos, base) < sr) z.st = 'wander';
    let sp, hd;
    if (z.st === 'chase'){ sp = z.type === 'runner' ? 2.4 : (night ? 1.25 : .95); hd = bearing(z, pos); }
    else { sp = .3; if (Math.random() < dt * .1) z.hd += rnd(-90, 90); hd = z.hd; }
    const r = hd * Math.PI / 180, np = off(z, Math.sin(r) * sp * dt, Math.cos(r) * sp * dt);
    if (base && dist(np, base) < sr){ z.hd = bearing(base, z); continue; }
    z.lat = np.lat; z.lon = np.lon; z.mk.set(z.lat, z.lon);
    if (was !== z.st){ z.mk.html(zedHtml(z)); if (z.st === 'chase' && d > 25) groan(); }
  }
}

/* ---------- Walka ----------
   Na ciele zombie pojawiają się świecące punkty. Dotknij punktu, zanim zgaśnie, a zadasz cios.
   Punkt na głowie zadaje +1 obrażeń. Każdy cios odpycha zombie. Gdy dojdzie do ciebie, gryzie. */
const SPOTS = [[51,17,true],[46,36],[59,40],[50,52],[26,52],[78,40],[41,72],[61,74],[21,68],[89,46]];
function startFight(z){
  if (fight) return;
  fight = {z, bite:0, biteEvery:z.type === 'runner' ? 2.0 : 2.8, spots:[], next:.35, raf:0, t:performance.now(), mx:z.hp};
  target = null; closeSheet();
  $('#fight').hidden = false; $('#fType').textContent = z.type === 'runner' ? 'Biegacz' : 'Szwendacz';
  $('#fHint').textContent = 'Dotykaj celowników na zombie, zanim znikną';
  $('#zfig').classList.toggle('runner', z.type === 'runner');
  fightUi(); vib([80, 40, 120]); groan(true);
  fight.raf = requestAnimationFrame(fightLoop);
}
const wepStats = () => { const w = S.wep ? ITEMS[S.wep.id].wep : {dmg:1, zone:.11}; return {dmg:w.dmg, size:Math.round(40 + w.zone * 110), life:.7 + w.zone * 1.5}; };
function fightUi(){
  const z = fight.z;
  $('#zHp').innerHTML = Array.from({length:fight.mx}, (_, i) => `<i class="${i < z.hp ? '' : 'off'}"></i>`).join('');
  $('#fMyHp').textContent = Math.max(0, Math.round(S.hp));
  const w = wepStats();
  $('#fWep').textContent = S.wep ? `${ITEMS[S.wep.id].n}: ${w.dmg} ${w.dmg === 1 ? 'obrażenie' : 'obrażenia'} na cios · wytrzymałość ${S.wep.dur}` : 'Gołe ręce: 1 obrażenie na cios. Załóż broń w plecaku, a punkty będą większe.';
}
function spawnSpot(){
  const used = new Set(fight.spots.map(s => s.i));
  const free = SPOTS.map((_, i) => i).filter(i => !used.has(i));
  const i = Math.random() < .25 && !used.has(0) ? 0 : pick(free.filter(x => x) .length ? free.filter(x => x) : free);
  const [x, y, head] = SPOTS[i], w = wepStats(), life = head ? w.life * .8 : w.life;
  const el = document.createElement('button');
  el.className = 'spot' + (head ? ' head' : ''); el.setAttribute('aria-label', head ? 'Cios w głowę' : 'Cios');
  const sz = head ? Math.round(w.size * .85) : w.size;
  el.style.cssText = `width:${sz}px;height:${sz}px;--life:${life}s`;
  const s = {i, el, head, left:life, x, y}; placeSpot(s);
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); strike(s); });
  $('#arena').appendChild(el); fight.spots.push(s);
}
function placeSpot(s){ const a = $('#arena').getBoundingClientRect(), f = $('#zfig').getBoundingClientRect();
  s.el.style.left = (f.left - a.left + f.width * s.x / 100) + 'px'; s.el.style.top = (f.top - a.top + f.height * s.y / 100) + 'px'; }
function miss(e){ if (!fight || e.target.closest('.spot')) return; fight.bite += .35; $('#fHint').textContent = 'Pudło!'; }
function removeSpot(s){ s.el.remove(); fight.spots = fight.spots.filter(x => x !== s); }
function fightLoop(now){
  if (!fight) return;
  const dt = Math.min(.05, (now - fight.t) / 1000); fight.t = now;
  fight.bite += dt;
  fight.next -= dt;
  if (fight.next <= 0 && fight.spots.length < 2){ spawnSpot(); fight.next = rnd(.55, .95); }
  for (const s of [...fight.spots]){ s.left -= dt; if (s.left <= 0) removeSpot(s); }
  const k = clamp(fight.bite / fight.biteEvery, 0, 1);
  $('#zfig').style.transform = `scale(${(.62 + k * .5).toFixed(3)})`;
  $('.scene .lamp').style.opacity = (1 - k * .5).toFixed(2);
  $('#biteI').style.width = k * 100 + '%';
  for (const s of fight.spots) placeSpot(s);
  if (fight.bite >= fight.biteEvery){ fight.bite = 0; bitten(); if (!fight) return; }
  fight.raf = requestAnimationFrame(fightLoop);
}
function strike(s){
  if (!fight) return;
  const w = wepStats(), dmg = w.dmg + (s.head ? 1 : 0);
  removeSpot(s);
  fight.z.hp -= dmg; fight.bite = Math.max(0, fight.bite - .75); fight.biteEvery = Math.max(fight.biteEvery * .94, 1.5); fight.next = Math.min(fight.next, .3); vib(40);
  $('#fHint').textContent = s.head ? `Cios w głowę! −${dmg}` : `Trafiony! −${dmg}`;
  const f = $('#zfig'); f.classList.remove('flinch'); void f.offsetWidth; f.classList.add('flinch');
  const sp = $('.splat'); sp.classList.remove('on'); void sp.offsetWidth; sp.classList.add('on');
  if (S.wep && --S.wep.dur <= 0){ toast(ITEMS[S.wep.id].n + ' pęka.', true); log(ITEMS[S.wep.id].n + ' pęka w trakcie walki.', true); S.wep = null; }
  if (fight.z.hp <= 0){ endFight(true); return; }
  fightUi();
}
function hit(){ if (fight && fight.spots.length) strike(fight.spots[0]); }
function bitten(){
  const arm = S.arm ? ITEMS[S.arm.id].arm.v : 0;
  const dmg = Math.round(rnd(10, 17) * (1 - arm));
  S.hp -= dmg; hurtFx();
  if (Math.random() < .25 * (1 - arm)){ S.inf = Math.max(S.inf, 8); $('#fHint').textContent = `Ugryzienie! −${dmg}. Rana piecze: to infekcja.`; log('Ugryzienie. Rana zaczyna się jątrzyć.', true); }
  else $('#fHint').textContent = `Zombie cię dopadł! −${dmg} zdrowia`;
  if (S.arm && --S.arm.dur <= 0){ toast(ITEMS[S.arm.id].n + ' rozpada się.', true); S.arm = null; }
  $('.fbox').classList.remove('shake'); void $('.fbox').offsetWidth; $('.fbox').classList.add('shake');
  if (S.hp <= 0) endFight(false, 'Rozszarpany na ulicy.'); else fightUi();
}
function flee(){
  if (!fight) return;
  if (Math.random() < (fight.z.type === 'runner' ? .3 : .5)){
    const z = fight.z, a = bearing(pos, z) * Math.PI / 180, np = off(pos, Math.sin(a) * 30, Math.cos(a) * 30);
    z.lat = np.lat; z.lon = np.lon; z.stun = 6; z.mk.set(z.lat, z.lon);
    log('Wyrywasz się i uciekasz. Masz kilka sekund przewagi.'); noise = 100; endFight(null);
  } else { $('#fHint').textContent = 'Złapał cię za rękaw!'; bitten(); }
}
function endFight(won, why){
  cancelAnimationFrame(fight.raf); const z = fight.z;
  for (const s of fight.spots) s.el.remove();
  fight = null; $('#fight').hidden = true;
  if (won){
    z.mk.remove(); zeds = zeds.filter(x => x !== z); S.kills++;
    log(z.type === 'runner' ? 'Biegacz leży. Serce wali jak młot.' : 'Szwendacz pada na asfalt.');
    toast(z.type === 'runner' ? 'Biegacz pokonany.' : 'Szwendacz pokonany.');
    if (Math.random() < .35){ const it = roll(LOOT.wreck, 1); giveLoot(it, 'Przy ciele'); }
    noise = Math.max(noise, 60);
  }
  if (won === false) die(why);
  save(); ui();
}

/* ---------- Przetrwanie ---------- */
function survive(dt, offline){
  const inBase = S.shelter && pos && dist(pos, S.shelter) < safeR(S.shelter.bar);
  const slow = offline && offline.base ? .5 : 1;
  S.food = clamp(S.food - dt * slow * 100 / (5 * HOUR), 0, 100);
  S.water = clamp(S.water - dt * slow * 100 / (3.5 * HOUR), 0, 100);
  if (S.inf > 0) S.inf = clamp(S.inf + dt * 100 / (6 * HOUR), 0, 100);
  let dh = 0;
  if (S.food <= 0) dh -= 12 / HOUR; if (S.water <= 0) dh -= 18 / HOUR;
  if (S.inf > 60) dh -= 10 / HOUR;
  if ((inBase || (offline && offline.base)) && S.food > 20 && S.water > 20 && S.inf < 30) dh += 25 / HOUR;
  else if (S.food > 50 && S.water > 50 && S.inf === 0) dh += 4 / HOUR;
  S.hp = clamp(S.hp + dh * dt, offline ? 5 : 0, 100);
  if (!offline){
    if (S.inf >= 100) die('Infekcja zwyciężyła. Wstajesz jako jeden z nich.');
    else if (S.hp <= 0) die(S.water <= 0 ? 'Odwodnienie.' : S.food <= 0 ? 'Wycieńczenie z głodu.' : 'Rany okazały się zbyt ciężkie.');
  }
}
function produce(){
  const b = S.shelter; if (!b) return;
  const now = Date.now();
  if (b.tank){ const n = Math.floor((now - b.tankT) / (90 * 60e3)); if (n > 0){ b.stash.woda = Math.min(8, (b.stash.woda || 0) + n); b.tankT += n * 90 * 60e3; } }
  if (b.garden){ const n = Math.floor((now - b.gardenT) / (120 * 60e3)); if (n > 0){ b.stash.warzywa = Math.min(6, (b.stash.warzywa || 0) + n); b.gardenT += n * 120 * 60e3; } }
}
function die(why){
  if (S.dead) return; S.dead = true; save();
  const days = Math.floor((Date.now() - S.started) / 864e5) + 1;
  $('#deadWhy').textContent = why;
  $('#deadStats').innerHTML = [[days, 'dni przetrwania'], [S.kills, 'zabitych'], [fmtM(S.dist), 'przebytej drogi'], [S.searches, 'przeszukanych miejsc']]
    .map(([a, b]) => `<div><b>${esc(a)}</b><span>${b}</span></div>`).join('');
  $('#dead').hidden = false; heartbeat(0);
}

/* ---------- Misje radiowe ---------- */
function missions(){
  const now = Date.now();
  if (S.mission && now > S.mission.exp){ log('Sygnał zrzutu ucichł. Ktoś inny go znalazł.', true); S.mission = null; drawMission(); }
  if (!S.mission && now > S.nextMission && pos){
    const radio = S.shelter?.radio, a = rnd(0, Math.PI * 2), d = radio ? rnd(450, 1100) : rnd(300, 800), p = off(pos, Math.sin(a) * d, Math.cos(a) * d);
    const kind = pick([['Zrzut zaopatrzenia','Trzaski w eterze… „…zrzut… powtarzam, zrzut…”'],['Skrytka ocalałego','Nagranie na pętli: „Zostawiłem zapasy. Mnie już nie będzie”.'],['Rozbity konwój','Wojskowy kod, a potem cisza. Ciężarówka mogła przetrwać.']]);
    S.mission = {lat:p.lat, lon:p.lon, n:kind[0], d:kind[1], exp:now + 90 * 60e3, big:!!radio};
    log(`Radio: ${kind[0]}, ${fmtM(d)} na ${dirName(bearing(pos, p))}.`); toast('Nowy sygnał radiowy. Sprawdź Radio.'); vib([30, 60, 30]);
    drawMission();
  }
}

/* ---------- Pętla ---------- */
function tick(){
  const now = performance.now(), dt = Math.min(2, (now - lastTick) / 1000); lastTick = now;
  if (!S || S.dead || !pos) return;
  if (S.mode === 'test') movePlayer(dt);
  if (S.mode === 'gps') noise = Math.max(noise - 12 * dt, gpsSpeed > 2.6 ? 70 : gpsSpeed > .6 ? 18 : 4);
  if (searching) noise = 100;
  if (paused || fight) { ui(); return; }
  survive(dt); if (S.dead) return;
  spawnZeds(dt); moveZeds(dt);
  const near = zeds.find(z => z.stun <= 0 && dist(z, pos) < 9);
  if (near){ if (searching) cancelSearch('Atak przerwał przeszukiwanie!'); startFight(near); }
  if (S.mission && !S.mission.seen && dist(pos, S.mission) < 30){ S.mission.seen = true; openSheet('mission'); }
  if (lastFetch && dist(pos, lastFetch) > 600) fetchPois(pos);
  if ((saveT += dt) > 5){ saveT = 0; save(); produce(); missions(); }
  if ((uiT += dt) > .5){ uiT = 0; ui(); }
}
function movePlayer(dt){
  const sp = (running ? 3.2 : 1.4) * (fast ? 5 : 1); let dx = 0, dy = 0;
  if (keys.ArrowUp || keys.w) dy += 1; if (keys.ArrowDown || keys.s) dy -= 1;
  if (keys.ArrowLeft || keys.a) dx -= 1; if (keys.ArrowRight || keys.d) dx += 1;
  if (dx || dy){ if (target){ target = null; drawTarget(); } follow = true; const l = Math.hypot(dx, dy); setPos(off(pos, dx / l * sp * dt, dy / l * sp * dt), sp); }
  else if (target){ const d = dist(pos, target); if (d < 1){ target = null; drawTarget(); } else { const [x, y] = dxy(pos, target), s = Math.min(d, sp * dt); setPos(off(pos, x / d * s, y / d * s), sp); } }
  const moving = dx || dy || target;
  noise = Math.max(noise - 12 * dt, moving ? (running ? 70 : 18) : 4);
}
function setPos(p, speed){
  if (pos){ const d = dist(pos, p); if (d < 200) S.dist += d; }
  pos = p; S.pos = p;
  if (searching && dist(pos, searching.p) > 45) cancelSearch('Oddaliłeś się. Przeszukiwanie przerwane.');
  if (meMk) meMk.set(p.lat, p.lon);
  if (map && follow && !fight){ const now = performance.now(); if (now - (setPos.t || 0) > 700){ setPos.t = now; map.easeTo({center:[p.lon, p.lat], duration:650, easing:x => x}); } }
  if (target && S.mode === 'test' && styleReady) map.getSource('route').setData({type:'Feature', geometry:{type:'LineString', coordinates:[[p.lon, p.lat], [target.lon, target.lat]]}});
}

/* ---------- GPS ---------- */
let watchId = null, fast = false, fastHits = 0, slowHits = 0;
function startGps(){
  return new Promise((res, rej) => {
    if (!('geolocation' in navigator)) return rej(new Error('Ta przeglądarka nie obsługuje GPS.'));
    let first = true;
    watchId = navigator.geolocation.watchPosition(g => {
      const p = {lat:g.coords.latitude, lon:g.coords.longitude}, acc = g.coords.accuracy, t = g.timestamp;
      // Prędkość liczymy tylko z dokładnych odczytów. W budynku GPS skacze o dziesiątki metrów,
      // więc pojedynczy skok nie może zatrzymać gry.
      const good = acc <= 30;
      let sp = good && g.coords.speed != null && !isNaN(g.coords.speed) ? g.coords.speed : null;
      if (sp == null && good && lastGps && lastGps.acc <= 30){ const dts = (t - lastGps.t) / 1000; sp = dts >= 3 ? dist(lastGps, p) / dts : null; }
      if (sp != null) gpsSpeed = sp; else if (!good) gpsSpeed = 0;
      if (gpsSpeed > 7){ fastHits++; slowHits = 0; } else { slowHits++; fastHits = 0; }
      if (!paused && fastHits >= 4) paused = true;
      if (paused && slowHits >= 2) paused = false;
      $('#pause').hidden = !paused; if (paused) $('#pauseWhy').textContent = 'Poruszasz się szybciej niż 25 km/h. Nie grajemy w pojeździe.';
      if (first){ first = false; lastGps = {...p, t, acc}; res(p); return; }
      if (acc > 60) return; // zbyt niedokładny odczyt
      if (pos && dist(pos, p) < Math.max(4, acc * .6)) return; // drżenie GPS w miejscu
      lastGps = {...p, t, acc}; setPos(p, gpsSpeed);
    }, e => { if (first) rej(new Error(e.code === 1 ? 'Brak zgody na lokalizację. Zezwól w ustawieniach przeglądarki albo wybierz tryb testowy.' : 'Nie udało się ustalić pozycji. Wyjdź na otwarty teren i spróbuj ponownie.')); else toast('Utracono sygnał GPS.', true); },
    {enableHighAccuracy:true, maximumAge:2000, timeout:20000});
  });
}

/* ---------- Dźwięk ---------- */
function initAudio(){ try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){} }
function thump(t, f, v){ const o = audio.createOscillator(), g = audio.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(30, t + .15); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .2); }
let hbT = 0, hbRate = 0;
function heartbeat(rate){ hbRate = rate; }
setInterval(() => { if (!audio || !hbRate || audio.state !== 'running') return; hbT += .1; if (hbT >= 60 / hbRate){ hbT = 0; const t = audio.currentTime; thump(t, 70, .5); thump(t + .14, 60, .35); } }, 100);
let lastGroan = 0;
function groan(force){
  if (!audio || audio.state !== 'running' || (!force && Date.now() - lastGroan < 4000)) return; lastGroan = Date.now();
  const t = audio.currentTime, len = rnd(.9, 1.6), buf = audio.createBuffer(1, audio.sampleRate * len, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .5;
  const src = audio.createBufferSource(), f = audio.createBiquadFilter(), o = audio.createOscillator(), og = audio.createGain(), g = audio.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.Q.value = 6; f.frequency.setValueAtTime(rnd(300, 500), t); f.frequency.linearRampToValueAtTime(rnd(150, 250), t + len);
  o.type = 'sawtooth'; o.frequency.setValueAtTime(rnd(70, 95), t); o.frequency.linearRampToValueAtTime(rnd(45, 60), t + len); og.gain.value = .08;
  g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(force ? .5 : .25, t + .2); g.gain.linearRampToValueAtTime(.001, t + len);
  src.connect(f).connect(g); o.connect(og).connect(g); g.connect(audio.destination); src.start(t); o.start(t); o.stop(t + len);
}
const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch(e){} };
function hurtFx(){ document.body.classList.add('hurt'); vib(150); setTimeout(() => document.body.classList.remove('hurt'), 500); }

/* ---------- Interfejs ---------- */
function setBar(id, v, low){ const el = $(id); el.querySelector('i').style.setProperty('--v', clamp(v, 0, 100) + '%'); el.classList.toggle('low', low); }
function ui(){
  if (!S || !pos) return;
  setBar('#bHp', S.hp, S.hp < 30); setBar('#bFood', S.food, S.food < 20); setBar('#bWater', S.water, S.water < 20);
  setBar('#bInf', S.inf, S.inf > 0); $('#bInf').hidden = S.inf <= 0;
  const now = new Date(); $('#clock').textContent = now.toLocaleTimeString('pl-PL', {hour:'2-digit', minute:'2-digit'});
  const night = isNight(); document.body.classList.toggle('night', night);
  $('#dayInfo').textContent = `Dzień ${Math.floor((Date.now() - S.started) / 864e5) + 1} · ${night ? 'noc' : 'dzień'}`;
  $('#noiseI').style.setProperty('--v', noise + '%');
  let near = null, nd = 1e9;
  for (const z of zeds){ const d = dist(z, pos); if (d < nd){ nd = d; near = z; } }
  const inBase = S.shelter && dist(pos, S.shelter) < safeR(S.shelter.bar);
  const chasing = zeds.filter(z => z.st === 'chase').length;
  const th = $('#threat'); th.classList.toggle('danger', chasing > 0);
  if (inBase){ $('#threatT').textContent = 'Schronienie'; $('#threatS').textContent = 'Za barykadami jesteś bezpieczny'; $('#arrow').style.transform = ''; $('#arrow').textContent = '⌂'; }
  else if (near){
    $('#arrow').textContent = '▲'; $('#arrow').style.transform = `rotate(${bearing(pos, near)}deg)`;
    $('#threatT').textContent = chasing ? `${chasing > 1 ? chasing + ' cię ścigają' : 'Ściga cię'} · ${fmtM(nd)}` : `Najbliższy: ${fmtM(nd)}`;
    $('#threatS').textContent = chasing ? (nd < 40 ? 'Uciekaj albo szykuj broń!' : 'Zgub ich: oddal się lub skręć') : night ? 'Noc. Słyszą lepiej niż ty' : 'Nie zauważyli cię';
  } else { $('#threatT').textContent = 'Cisza'; $('#threatS').textContent = 'Zbyt cicho…'; }
  heartbeat(chasing && nd < 80 ? (nd < 30 ? 140 : 95) : 0);
  if (chasing && nd < 25) vib(60);
  $('[data-sheet=radio]').classList.toggle('alert', !!S.mission);
  for (const p of pois) { const e = lootedUntil(p) > Date.now(); if (p.e !== e){ p.e = e; p.mk.html(poiHtml(p)); } }
}

/* ---------- Arkusze ---------- */
let sheetKind = null, sheetArg = null;
function openSheet(kind, arg){ sheetKind = kind; sheetArg = arg; $('#sheet').hidden = false; $('#sheet').dataset.open = kind; renderSheet(); }
function closeSheet(){ $('#sheet').hidden = true; delete $('#sheet').dataset.open; sheetKind = null; }
function renderSheet(){
  const B = $('#sheetBody'); let h = '';
  if (sheetKind === 'bag'){
    const w = weight();
    h = `<h2>Plecak</h2><p class="small">Ciężar ${w.toFixed(1).replace('.', ',')} / ${CAP} kg</p>`;
    h += `<div class="row"><div class="n">${S.wep ? esc(ITEMS[S.wep.id].n) : 'Gołe ręce'}<small>Broń${S.wep ? ' · wytrzymałość ' + S.wep.dur : ''}</small></div>${S.wep ? '<button data-a="unequip" data-k="wep">Zdejmij</button>' : ''}</div>`;
    h += `<div class="row"><div class="n">${S.arm ? esc(ITEMS[S.arm.id].n) : 'Brak pancerza'}<small>Ochrona${S.arm ? ' · wytrzymałość ' + S.arm.dur : ''}</small></div>${S.arm ? '<button data-a="unequip" data-k="arm">Zdejmij</button>' : ''}</div>`;
    const ent = Object.entries(S.inv);
    h += '<h3>Zawartość</h3>' + (ent.length ? ent.map(([k, q]) => { const it = ITEMS[k];
      const act = it.food || it.water || it.heal || it.cure ? `<button data-a="use" data-k="${k}">Użyj</button>` : it.wep || it.arm ? `<button data-a="equip" data-k="${k}">Załóż</button>` : '';
      return `<div class="row"><div class="n">${esc(it.n)}<small>${esc(it.d || desc(it))}</small></div><span class="q">×${q}</span>${act}<button data-a="drop" data-k="${k}" aria-label="Wyrzuć">✕</button></div>`; }).join('') : '<p class="muted">Pusto.</p>');
    h += '<h3>Wytwarzanie</h3>' + RECIPES.map(r => { const ok = has(r.need) && (!r.ws || S.shelter?.shop);
      return `<div class="row"><div class="n">${esc(r.n)}<small>${needPills(r.need)}${r.ws ? ' · wymaga warsztatu' : ''}</small></div><button data-a="craft" data-k="${r.id}" ${ok ? '' : 'disabled'}>Zrób</button></div>`; }).join('');
  }
  else if (sheetKind === 'shelter'){
    const b = S.shelter;
    if (!b){ h = `<h2>Schronienie</h2><p>Nie masz jeszcze bezpiecznego miejsca. Wybierz punkt, do którego łatwo wracasz, np. dom albo ulubiony park. Tu zombie nie wejdą, rany się goją, a zapasy przetrwają.</p><div class="btns"><button class="big" data-a="found">Zajmij schronienie tutaj</button></div><p class="small">Schronienie można później przenieść, ale stracisz rozbudowę.</p>`; }
    else {
      const d = dist(pos, b), inside = d < safeR(b.bar); produce();
      h = `<h2>Schronienie</h2><p class="muted">${inside ? 'Jesteś w środku. Zombie nie przekroczą barykad, a ty odzyskujesz siły.' : `Jest ${fmtM(d)} stąd, na ${dirName(bearing(pos, b))}.`}</p>`;
      if (inside){
        const st = Object.entries(b.stash).filter(([, q]) => q > 0);
        h += `<h3>Magazyn</h3>` + (st.length ? st.map(([k, q]) => `<div class="row"><div class="n">${esc(ITEMS[k].n)}</div><span class="q">×${q}</span><button data-a="takeS" data-k="${k}">Weź</button></div>`).join('') : '<p class="muted">Pusto.</p>');
        h += `<div class="btns"><button data-a="stashAll">Odłóż materiały</button></div>`;
        h += '<h3>Rozbudowa</h3>' + Object.entries(UPGRADES).map(([k, u]) => { const l = b[k] || 0, max = l >= u.max, c = u.cost(l), ok = !max && hasAll(c);
          return `<div class="row"><div class="n">${u.n}${u.max > 1 ? ` · poziom ${l}/${u.max}` : l ? ' · gotowe' : ''}<small>${max ? 'Ukończone' : u.d(l) + '<br>' + needPills(c, true)}</small></div>${max ? '' : `<button data-a="up" data-k="${k}" ${ok ? '' : 'disabled'}>Buduj</button>`}</div>`; }).join('');
        h += '<p class="small">Do budowy liczą się zasoby z plecaka i magazynu.</p>';
      }
      h += `<div class="btns"><button data-a="refound">Przenieś schronienie tutaj</button></div>`;
    }
  }
  else if (sheetKind === 'poi'){
    const p = sheetArg, d = dist(pos, p), empty = lootedUntil(p) > Date.now();
    h = `<h2>${esc(p.name)}</h2><p class="muted">${esc(CATS[p.cat].l)} · ${fmtM(d)} na ${dirName(bearing(pos, p))}</p>`;
    if (empty) h += `<p>Przeszukane. Może coś się pojawi za ${Math.ceil((lootedUntil(p) - Date.now()) / 60e3)} min.</p>`;
    else if (d > 40) h += `<p>Za daleko. Podejdź na 40 m, żeby przeszukać.</p>`;
    else h += `<p>Przeszukiwanie robi hałas i przyciąga wszystko w okolicy.</p>${searching ? '<div class="prog"><i id="sProg"></i></div>' : `<div class="btns"><button class="big" data-a="search">Przeszukaj (5 s)</button></div>`}`;
  }
  else if (sheetKind === 'radio' || sheetKind === 'mission'){
    const m = S.mission;
    h = `<h2>Radio</h2>`;
    if (!m){ const left = Math.max(0, S.nextMission - Date.now()); h += `<p class="muted">Tylko szum. ${left ? `Kolejny sygnał za około ${Math.ceil(left / 60e3)} min.` : 'Zaraz coś złapiesz.'}</p>${S.shelter?.radio ? '<p class="small">Radiostacja wzmacnia odbiór: sygnały są częstsze, a zrzuty bogatsze.</p>' : '<p class="small">Zbuduj radiostację w schronieniu, żeby łapać lepsze sygnały.</p>'}`; }
    else { const d = dist(pos, m);
      h += `<h3>${esc(m.n)}</h3><p><i>${esc(m.d)}</i></p><p>${fmtM(d)} na ${dirName(bearing(pos, m))} · sygnał zniknie za ${Math.ceil((m.exp - Date.now()) / 60e3)} min</p>`;
      h += d < 30 ? (searching ? '<div class="prog"><i id="sProg"></i></div>' : '<p>Skrzynia jest zamknięta na kłódkę. Otwieranie potrwa i narobi hałasu, a coś już nadchodzi.</p><div class="btns"><button class="big" data-a="openDrop">Otwórz skrzynię (8 s)</button></div>') : '<p class="small">Podejdź na 30 m. Sygnał oznacza migająca flara na mapie.</p>';
    }
  }
  else if (sheetKind === 'log'){
    const d = Math.floor((Date.now() - S.started) / 864e5) + 1;
    h = `<h2>Dziennik</h2><p class="small">Dzień ${d} · zabitych ${S.kills} · przebyta droga ${fmtM(S.dist)} · przeszukane ${S.searches}</p><div class="log">${S.log.map(e => `<p class="${e.b ? 'bad' : ''}"><time>${new Date(e.t).toLocaleTimeString('pl-PL', {hour:'2-digit', minute:'2-digit'})}</time>${esc(e.m)}</p>`).join('') || '<p>Pusta kartka.</p>'}</div>
      <div class="btns"><button data-a="reset">Porzuć tę grę</button></div>`;
  }
  B.innerHTML = h;
}
const desc = it => it.food || it.water ? `Jedzenie +${it.food || 0} · woda +${it.water || 0}` : it.heal ? `Leczy +${it.heal}` : it.cure ? `Infekcja −${it.cure}` : it.wep ? `Obrażenia ${it.wep.dmg} · trafienie ${Math.round(it.wep.zone * 100)}%` : it.arm ? `Ochrona ${Math.round(it.arm.v * 100)}%` : 'Materiał';
const avail = k => (S.inv[k] || 0) + (S.shelter && pos && dist(pos, S.shelter) < safeR(S.shelter.bar) ? (S.shelter.stash[k] || 0) : 0);
const hasAll = need => Object.entries(need).every(([k, q]) => avail(k) >= q);
function spendAll(need){ for (const [k, q] of Object.entries(need)){ const a = Math.min(q, S.inv[k] || 0); take(k, a); S.shelter.stash[k] -= q - a; } }
const needPills = (need, both) => Object.entries(need).map(([k, q]) => `<span class="pill ${(both ? avail(k) : S.inv[k] || 0) >= q ? 'have' : 'miss'}">${esc(ITEMS[k].n)} ${q}</span>`).join('');

$('#sheetBody').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, k = b.dataset.k;
  if (a === 'use'){ const it = ITEMS[k]; if (!take(k)) return;
    if (it.food) S.food = clamp(S.food + it.food, 0, 100); if (it.water) S.water = clamp(S.water + it.water, 0, 100);
    if (it.heal) S.hp = clamp(S.hp + it.heal, 0, 100); if (it.cure){ S.inf = Math.max(0, S.inf - it.cure); if (!S.inf) log('Gorączka spada. Tym razem się udało.'); }
    toast(it.n + ': użyto'); }
  if (a === 'equip'){ const it = ITEMS[k], slot = it.wep ? 'wep' : 'arm'; if (!take(k)) return; if (S[slot]) S.inv[S[slot].id] = (S.inv[S[slot].id] || 0) + 1; S[slot] = {id:k, dur:(it.wep || it.arm).dur}; toast('Założono: ' + it.n); }
  if (a === 'unequip'){ const s = S[k]; if (s){ S.inv[s.id] = (S.inv[s.id] || 0) + 1; S[k] = null; } }
  if (a === 'drop'){ take(k); }
  if (a === 'craft'){ const r = RECIPES.find(x => x.id === k); if (r && has(r.need)){ spend(r.need); add(r.gives || r.id); log('Zrobiono: ' + r.n + '.'); } }
  if (a === 'found' || a === 'refound'){
    if (a === 'refound' && !b.dataset.sure){ b.dataset.sure = 1; b.textContent = 'Na pewno? Stracisz rozbudowę i magazyn'; return; }
    S.shelter = {lat:pos.lat, lon:pos.lon, bar:0, tank:0, garden:0, shop:0, radio:0, stash:{}, tankT:Date.now(), gardenT:Date.now()};
    for (const z of zeds) if (dist(z, pos) < 80){ z.mk.remove(); z.dead = true; } zeds = zeds.filter(z => !z.dead);
    log('Zajmujesz schronienie. Pierwsza noc za zamkniętymi drzwiami.'); drawBase(); }
  if (a === 'stashAll'){ const mats = ['deski','gwozdzie','zlom','tasma','elektronika','baterie','nasiona','paliwo','szmaty'];
    for (const m of mats) if (S.inv[m]){ S.shelter.stash[m] = (S.shelter.stash[m] || 0) + S.inv[m]; delete S.inv[m]; } toast('Materiały w magazynie.'); }
  if (a === 'takeS'){ if (add(k)) { S.shelter.stash[k]--; } else toast('Plecak pełny.', true); }
  if (a === 'up'){ const u = UPGRADES[k], l = S.shelter[k] || 0, c = u.cost(l); if (l < u.max && hasAll(c)){ spendAll(c); S.shelter[k] = l + 1; if (k === 'tank') S.shelter.tankT = Date.now(); if (k === 'garden') S.shelter.gardenT = Date.now(); log(`Zbudowano: ${u.n}${u.max > 1 ? ' (poziom ' + (l + 1) + ')' : ''}.`); drawBase(); } }
  if (a === 'search') beginSearch(sheetArg, 5, () => { const p = sheetArg; S.looted[p.id] = Date.now(); S.searches++; const n = p.cat === 'wreck' ? 2 : 3; const got = giveLoot(roll(LOOT[p.cat], n + (Math.random() < .3 ? 1 : 0)), p.name); toast(got.length ? 'Znaleziono: ' + got.join(', ') : 'Pusto.'); });
  if (a === 'openDrop') beginSearch(S.mission, 8, () => { const m = S.mission; S.searches++; const got = giveLoot({...roll(LOOT.mil, m.big ? 5 : 3), ...roll(LOOT.food, 2)}, m.n); toast('Zdobyto: ' + got.join(', ')); S.mission = null; S.nextMission = Date.now() + (S.shelter?.radio ? 20 : 45) * 60e3; drawMission(); }, true);
  if (a === 'reset'){ if (!b.dataset.sure){ b.dataset.sure = 1; b.textContent = 'Na pewno? Postęp przepadnie'; return; } localStorage.removeItem(SAVE); location.reload(); return; }
  save(); ui(); if (sheetKind) renderSheet();
});
function beginSearch(p, secs, done, horde){
  if (searching) return;
  searching = {p, t0:Date.now(), secs, done};
  if (horde || Math.random() < .5){ const n = horde ? 3 : 1; for (let i = 0; i < n; i++){ const a = rnd(0, Math.PI * 2), d = rnd(90, 160); const z = addZed(off(pos, Math.sin(a) * d, Math.cos(a) * d), isNight() && Math.random() < .3 ? 'runner' : 'walker'); z.st = 'chase'; } toast(horde ? 'Zgrzyt metalu niesie się po okolicy. Nadchodzą!' : 'Coś usłyszało hałas…', true); }
  renderSheet();
  const step = () => { if (!searching) return; const f = (Date.now() - searching.t0) / (secs * 1000); const el = $('#sProg'); if (el) el.style.width = Math.min(100, f * 100) + '%';
    if (f >= 1){ const d = searching.done; searching = null; d(); save(); ui(); if (sheetKind) renderSheet(); } else requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function cancelSearch(msg){ searching = null; toast(msg, true); if (sheetKind) renderSheet(); }

/* ---------- Start ---------- */
async function begin(mode){
  initAudio(); if (audio && audio.state === 'suspended') audio.resume();
  try { await navigator.wakeLock?.request('screen'); } catch(e){}
  const msg = $('#startMsg');
  let saved = load(); S = saved && !saved.dead ? saved : fresh(); S.mode = mode;
  let p;
  if (mode === 'gps'){
    msg.textContent = 'Szukam sygnału GPS…';
    try { p = await startGps(); } catch(e){ msg.textContent = e.message; return; }
  } else p = S.pos || {lat:52.2297, lon:21.0122};
  // Upływ czasu od ostatniej wizyty
  const away = Math.min(10 * HOUR, (Date.now() - S.last) / 1000);
  if (saved && away > 60){ const base = S.shelter && S.pos && dist(S.pos, S.shelter) < safeR(S.shelter.bar); for (let i = 0; i < 60; i++) survive(away / 60, {base}); log(`Wracasz po ${Math.round(away / 60)} min. ${base ? 'Schronienie przetrwało noc.' : 'Spędziłeś ten czas pod gołym niebem.'}`); }
  else if (!saved || saved.dead) log('Dzień pierwszy. Radio milczy, w lodówce pleśń. Trzeba wyjść.');
  pos = p; S.pos = p;
  $('#start').hidden = true; $('#hud').hidden = false; $('#threat').hidden = false; $('#dock').hidden = false; $('#testPad').hidden = mode !== 'test';
  initMap(p); fetchPois(p); produce(); ui(); save();
  if (mode === 'test') toast('Tryb testowy: dotknij mapy albo trzymaj strzałki na ekranie. „×5” przyspiesza chodzenie.');
  setInterval(tick, 200);
  if (location.hash === '#debug') window.SZ = {zed:(d = 20) => addZed(off(pos, 0, d), 'walker'), S:() => S, map:() => map};
}
$('#gpsBtn').onclick = () => begin('gps');
$('#testBtn').onclick = () => begin('test');
$('#againBtn').onclick = () => { localStorage.removeItem(SAVE); location.reload(); };
$('#fleeBtn').onclick = flee;
$('#arena').addEventListener('pointerdown', miss);
$('#sheetX').onclick = closeSheet;
$('#centerBtn').onclick = () => { if (!map || !pos) return; follow = true; map.easeTo({center:[pos.lon, pos.lat], zoom:Math.max(map.getZoom(), 16), duration:500}); };
$('#runBtn').onclick = e => { running = !running; e.currentTarget.setAttribute('aria-pressed', running); };
$('#fastBtn').onclick = e => { fast = !fast; e.currentTarget.setAttribute('aria-pressed', fast); };
document.querySelectorAll('#pad [data-d]').forEach(b => { const k = b.dataset.d; const on = e => { e.preventDefault(); keys[k] = true; }, offk = () => { keys[k] = false; }; b.addEventListener('pointerdown', on); b.addEventListener('pointerup', offk); b.addEventListener('pointerleave', offk); b.addEventListener('pointercancel', offk); });
document.querySelectorAll('[data-sheet]').forEach(b => b.onclick = () => openSheet(b.dataset.sheet));
addEventListener('keydown', e => { if (fight && (e.key === ' ' || e.key === 'Enter')){ e.preventDefault(); hit(); return; } if (e.key === 'Escape') closeSheet(); keys[e.key] = true; if (e.key === 'Shift') running = true; });
addEventListener('keyup', e => { keys[e.key] = false; if (e.key === 'Shift') running = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else { lastTick = performance.now(); if (audio?.state === 'suspended') audio.resume(); } });
addEventListener('pagehide', save);
const ex = load(); if (ex && !ex.dead) $('#testBtn').insertAdjacentHTML('afterend', `<p class="small">Masz zapisaną grę: dzień ${Math.floor((Date.now() - ex.started) / 864e5) + 1}, zabitych ${ex.kills}. Wybierz tryb, żeby kontynuować.</p>`);
})();
