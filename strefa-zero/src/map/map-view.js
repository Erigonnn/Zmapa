/* Widok mapy: MapLibre + znaczniki. Nie zna reguł gry — dostaje gotowe dane do narysowania.
   Ma osobne warstwy znaczników na: mnie, innych graczy, zombie, miejsca, schronienia i zrzut. */
import {STYLE, STYLE_RASTER} from './style.js';
import {Ruins} from './ruins.js';
import {circle} from '../lib/geo.js';

const EMPTY = {type:'FeatureCollection', features:[]};

class Marker {
  constructor(map, p, html, onClick, z){
    const el = this.el = document.createElement('div');
    el.className = 'mk'; el.innerHTML = html; this.h = html;
    if (onClick) el.addEventListener('click', e => { e.stopPropagation(); onClick(); }); else el.style.pointerEvents = 'none';
    if (z) el.style.zIndex = z;
    this.m = new maplibregl.Marker({element:el, pitchAlignment:'viewport', rotationAlignment:'viewport'}).setLngLat([p.lon, p.lat]).addTo(map);
  }
  set(p){ this.m.setLngLat([p.lon, p.lat]); }
  html(h){ if (h !== this.h){ this.h = h; this.el.innerHTML = h; } }
  remove(){ this.m.remove(); }
}

/* Zbiór znaczników zsynchronizowany z listą obiektów po id. */
class Layer {
  constructor(view, render, onClick, z){ Object.assign(this, {view, render, onClick, z}); this.mk = new Map(); }
  sync(items){
    const seen = new Set();
    for (const it of items){
      seen.add(it.id);
      let m = this.mk.get(it.id);
      if (!m){ m = new Marker(this.view.map, it, this.render(it), this.onClick && (() => this.onClick(it)), this.z); this.mk.set(it.id, m); }
      else { m.set(it); m.html(this.render(it)); }
    }
    for (const [id, m] of this.mk) if (!seen.has(id)){ m.remove(); this.mk.delete(id); }
  }
}

export class MapView {
  constructor(container, center, {onMapClick, onDrag, onBase, onMission, onSite} = {}){
    this.follow = true; this.ready = false; this.usedRaster = false; this.lastEase = 0;
    this.base = null; this.target = null; this.pos = center;
    const map = this.map = new maplibregl.Map({container, style:STYLE, center:[center.lon, center.lat], zoom:16.6, pitch:48, maxPitch:65, attributionControl:{compact:true}});
    let tilesOk = false;
    map.on('style.load', () => this.addOverlays());
    map.on('sourcedata', e => { if (e.sourceId === 'omt' && e.isSourceLoaded) tilesOk = true; });
    map.on('error', e => {
      const m = String(e?.error && (e.error.url || e.error.message) || '');
      console.warn('Błąd mapy:', e?.sourceId, m);
      if (!tilesOk && (e.sourceId === 'omt' || /openfreemap\.org\/planet|\/t\/\d/.test(m)) && !/fonts/.test(m)) this.useRaster(m);
    });
    setTimeout(() => { if (!tilesOk) this.useRaster('timeout'); }, 10000);
    map.on('click', e => onMapClick?.({lat:e.lngLat.lat, lon:e.lngLat.lng}));
    map.on('dragstart', () => { this.follow = false; onDrag?.(); });

    this.me = new Marker(map, center, '<div class="me"></div>', null, 5);
    this.sites = new Layer(this, s => `<div class="poi ${s.cls}${s.empty ? ' empty' : ''}">${s.sym}</div>`, onSite);
    this.zeds = new Layer(this, z => `<div class="zed ${z.st === 'chase' ? 'chase' : ''} ${z.type}"></div>`, null, 4);
    this.peers = new Layer(this, p => `<div class="peer" title="${p.name || ''}"></div>`, null, 4);
    this.bases = new Layer(this, () => '<div class="base">⌂</div>', onBase, 3);
    this.mission = new Layer(this, () => '<div class="flare"></div>', onMission, 2);
    this.targetL = new Layer(this, () => '<div class="tgt"></div>');
  }
  addOverlays(){
    const map = this.map;
    if (map.getSource('base')) return;
    Ruins.init(map);
    map.addSource('base', {type:'geojson', data:EMPTY});
    map.addLayer({id:'base-fill', type:'fill', source:'base', paint:{'fill-color':'#7f9f6a', 'fill-opacity':.1}});
    map.addLayer({id:'base-line', type:'line', source:'base', paint:{'line-color':'#7f9f6a', 'line-width':1.5, 'line-dasharray':[2, 3]}});
    map.addSource('route', {type:'geojson', data:EMPTY});
    map.addLayer({id:'route', type:'line', source:'route', paint:{'line-color':'#e3e1d9', 'line-width':2, 'line-opacity':.6, 'line-dasharray':[1, 2]}});
    this.ready = true;
    this.setBases(this.basesData || []); this.drawRoute();
  }
  useRaster(why){
    if (this.usedRaster) return;
    this.usedRaster = true; this.ready = false;
    console.warn('Mapa wektorowa niedostępna, przełączam na rastrową:', why);
    this.map.setStyle(STYLE_RASTER);
  }

  setMe(p, {camera = true} = {}){
    this.pos = p; this.me.set(p);
    if (camera && this.follow){
      const now = performance.now();
      if (now - this.lastEase > 700){ this.lastEase = now; this.map.easeTo({center:[p.lon, p.lat], duration:650, easing:x => x}); }
    }
    if (this.target) this.drawRoute();
  }
  center(){ this.follow = true; this.map.easeTo({center:[this.pos.lon, this.pos.lat], zoom:Math.max(this.map.getZoom(), 16), duration:500}); }
  setTarget(t){ this.target = t; this.targetL.sync(t ? [{id:'t', ...t}] : []); this.drawRoute(); }
  drawRoute(){
    if (!this.ready) return;
    const t = this.target, p = this.pos;
    this.map.getSource('route').setData(t && p ? {type:'Feature', properties:{}, geometry:{type:'LineString', coordinates:[[p.lon, p.lat], [t.lon, t.lat]]}} : EMPTY);
  }
  /* bases: [{id, lat, lon, r}] — dziś jedno moje schronienie, w multi też drużyny. */
  setBases(bases){
    this.basesData = bases;
    this.bases.sync(bases);
    if (this.ready) this.map.getSource('base').setData({type:'FeatureCollection', features:bases.map(b => circle(b, b.r))});
  }
  setSites(list){ this.sites.sync(list); }
  setZeds(list){ this.zeds.sync(list); }
  setPeers(list){ this.peers.sync(list); }
  setMission(m){ this.mission.sync(m ? [m] : []); }
}
