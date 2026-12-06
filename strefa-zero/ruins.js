'use strict';
/* Zniszczone miasto: dekoracje dokładane do mapy MapLibre.
   - zawalone i spalone budynki (wyrażenia w stylu, losowane po id budynku),
   - popękany asfalt,
   - wraki aut ustawione wzdłuż prawdziwych ulic z kafelków,
   - pożary z łuną i dymem na prawdziwych budynkach,
   - leje po wybuchach i plamy sadzy.
   Wszystko jest deterministyczne: te same miejsca wyglądają tak samo przy każdej wizycie. */
window.SZ_RUINS = (() => {
  let map = null, timer = null, flick = null, ok = false;
  const cars = new Map(), fires = new Map(), scars = new Map();
  const MAX_CARS = 450, MAX_FIRES = 60, MAX_SCARS = 220;

  // Prosty, powtarzalny hash z liczb.
  const hash = (...n) => { let h = 2166136261; for (const v of n){ h ^= Math.round(v * 1e5) | 0; h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const fc = m => ({type:'FeatureCollection', features:[...m.values()]});

  function sprite(w, h, draw){
    const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
    const g = c.getContext('2d'); g.scale(2, 2); draw(g, w, h);
    return {width:c.width, height:c.height, data:g.getImageData(0, 0, c.width, c.height).data};
  }
  function carImg(body, burnt){
    return sprite(14, 28, (g, w, h) => {
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(2, 3, w - 2, h - 2);
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 2; g.fillStyle = body; g.beginPath(); if (g.roundRect) g.roundRect(1, 1, w - 3, h - 3, 3); else g.rect(1, 1, w - 3, h - 3); g.fill(); g.shadowBlur = 0;
      g.strokeStyle = burnt ? 'rgba(90,40,20,.7)' : 'rgba(255,255,255,.18)'; g.lineWidth = .8; g.stroke();
      g.fillStyle = burnt ? '#0a0908' : '#1b2224'; g.fillRect(3, 6, w - 7, 5); g.fillRect(3, h - 10, w - 7, 4);
      g.fillStyle = burnt ? '#2b1a12' : 'rgba(0,0,0,.35)'; g.fillRect(3, 12, w - 7, 7);
      if (!burnt){ g.strokeStyle = 'rgba(220,220,210,.5)'; g.lineWidth = .6; g.beginPath(); g.moveTo(4, 7); g.lineTo(8, 10); g.lineTo(6, 8); g.stroke(); }
      if (burnt){ g.fillStyle = 'rgba(120,40,10,.6)'; g.fillRect(2, 2, 3, 3); g.fillRect(w - 6, h - 8, 3, 4); }
    });
  }
  function smokeImg(){
    return sprite(64, 110, (g, w, h) => {
      for (let i = 0; i < 9; i++){
        const y = h - 8 - i * 11, x = w / 2 + Math.sin(i * 1.3) * (4 + i * 1.4), r = 7 + i * 2.6;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgba(105,92,80,${.6 - i * .05})`); gr.addColorStop(1, "rgba(105,92,80,0)");
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
    });
  }

  function addLayers(){
    const before = map.getLayer('building') ? 'building' : undefined;
    const vector = !!map.getSource('omt');
    if (!map.hasImage('car-rust')) map.addImage('car-rust', carImg('#7a4a2c'), {pixelRatio:2});
    if (!map.hasImage('car-grey')) map.addImage('car-grey', carImg('#5d605b'), {pixelRatio:2});
    if (!map.hasImage('car-white')) map.addImage('car-white', carImg('#9a978c'), {pixelRatio:2});
    if (!map.hasImage('car-burnt')) map.addImage('car-burnt', carImg('#211c18', true), {pixelRatio:2});
    if (!map.hasImage('smoke')) map.addImage('smoke', smokeImg(), {pixelRatio:2});

    if (vector){
      // Popękany asfalt i dziury w jezdniach.
      map.addLayer({id:'ruin-cracks', type:'line', source:'omt', 'source-layer':'transportation', minzoom:15,
        filter:['in', ['get', 'class'], ['literal', ['minor', 'tertiary', 'secondary', 'primary', 'trunk']]],
        paint:{'line-color':'#0d0c0a', 'line-width':['interpolate', ['linear'], ['zoom'], 15, .6, 18, 2.2], 'line-dasharray':[.3, 4, .1, 7], 'line-offset':['interpolate', ['linear'], ['zoom'], 15, 1, 18, 3]}}, before);
      // Zniszczone budynki: część zawalona, część wypalona.
      const k = ['%', ['to-number', ['coalesce', ['id'], -1], -1], 9];
      const h = ['coalesce', ['get', 'render_height'], 6];
      if (map.getLayer('building')){
        map.setPaintProperty('building', 'fill-extrusion-height', ['interpolate', ['linear'], ['zoom'], 14, 0, 15.5,
          ['match', k, [0, 4], ['*', h, .28], [7], ['*', h, .6], h]]);
        map.setPaintProperty('building', 'fill-extrusion-color', ['match', k,
          [0, 4], '#26221d', [7], '#151311', [2], '#4a3727', '#3b3832']);
      }
    }
    map.addSource('ruin-scars', {type:'geojson', data:fc(scars)});
    map.addLayer({id:'ruin-scars', type:'circle', source:'ruin-scars', minzoom:13,
      paint:{'circle-color':['match', ['get', 't'], 'crater', '#070605', '#0c0b09'],
        'circle-radius':['interpolate', ['exponential', 2], ['zoom'], 14, ['*', ['get', 'r'], .35], 18, ['*', ['get', 'r'], 5.5]],
        'circle-blur':['match', ['get', 't'], 'crater', .25, 1], 'circle-opacity':['match', ['get', 't'], 'crater', .95, .75],
        'circle-stroke-color':'#4a3f33', 'circle-stroke-width':['interpolate', ['linear'], ['zoom'], 15, ['match', ['get', 't'], 'crater', .5, 0], 18, ['match', ['get', 't'], 'crater', 3, 0]], 'circle-stroke-opacity':.8,
        'circle-pitch-alignment':'map'}}, before);
    map.addSource('ruin-cars', {type:'geojson', data:fc(cars)});
    map.addLayer({id:'ruin-cars', type:'symbol', source:'ruin-cars', minzoom:15.5,
      layout:{'icon-image':['get', 'img'], 'icon-rotate':['get', 'rot'], 'icon-rotation-alignment':'map', 'icon-pitch-alignment':'map',
        'icon-allow-overlap':true, 'icon-ignore-placement':true, 'icon-size':['interpolate', ['exponential', 2], ['zoom'], 15.5, .6, 16.5, 1.1, 18, 2.4, 20, 8]}}, before);
    map.addSource('ruin-fires', {type:'geojson', data:fc(fires)});
    map.addLayer({id:'ruin-fire-glow', type:'circle', source:'ruin-fires', minzoom:13,
      paint:{'circle-color':'#ff6a1e', 'circle-blur':1, 'circle-opacity':.55, 'circle-pitch-alignment':'map',
        'circle-radius':['interpolate', ['exponential', 2], ['zoom'], 13, 6, 16, 45, 18, 160]}});
    map.addLayer({id:'ruin-fire-core', type:'circle', source:'ruin-fires', minzoom:15,
      paint:{'circle-color':'#ffc46a', 'circle-blur':.8, 'circle-opacity':.8, 'circle-pitch-alignment':'map',
        'circle-radius':['interpolate', ['exponential', 2], ['zoom'], 15, 3, 18, 20]}});
    map.addLayer({id:'ruin-smoke', type:'symbol', source:'ruin-fires', minzoom:14.5,
      layout:{'icon-image':'smoke', 'icon-anchor':'bottom', 'icon-allow-overlap':true, 'icon-ignore-placement':true,
        'icon-size':['interpolate', ['linear'], ['zoom'], 14.5, .7, 18, 2.2]},
      paint:{'icon-opacity':.85}});
    ok = true;
  }

  function scan(){
    if (!ok || !map.getSource('ruin-cars')) return;
    try {
      const c = map.getCenter();
      // Leje i sadza: siatka ~120 m wokół środka mapy.
      const step = .0011;
      for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++){
        const gy = Math.round(c.lat / step) + i, gx = Math.round(c.lng / (step * 1.6)) + j, key = gy + ':' + gx;
        if (scars.has(key) || scars.size > MAX_SCARS) continue;
        const r = hash(gy, gx);
        if (r > .22){ scars.set(key, null); continue; }
        const lat = (gy + hash(gx, gy, 1) - .5) * step, lng = (gx + hash(gy, gx, 2) - .5) * step * 1.6;
        scars.set(key, {type:'Feature', properties:{t:r < .07 ? 'crater' : 'soot', r:r < .07 ? 3 + r * 40 : 6 + r * 30}, geometry:{type:'Point', coordinates:[lng, lat]}});
      }
      for (const [k, v] of scars) if (!v) scars.delete(k);

      if (map.getSource('omt')){
        // Wraki wzdłuż prawdziwych ulic.
        const roads = map.querySourceFeatures('omt', {sourceLayer:'transportation', filter:['in', ['get', 'class'], ['literal', ['minor', 'tertiary', 'secondary', 'primary', 'trunk', 'service']]]});
        for (const f of roads){
          if (cars.size >= MAX_CARS) break;
          const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
          for (const ln of lines) for (let i = 0; i + 1 < ln.length; i++){
            const [a, b] = [ln[i], ln[i + 1]], r = hash(a[0], a[1], b[0]);
            if (r > (f.properties.class === 'service' ? .1 : .3)) continue;
            const key = a[0].toFixed(5) + ',' + a[1].toFixed(5);
            if (cars.has(key)) continue;
            const t = .2 + hash(b[1], a[0]) * .6, lng = a[0] + (b[0] - a[0]) * t, lat = a[1] + (b[1] - a[1]) * t;
            const brg = Math.atan2((b[0] - a[0]) * Math.cos(lat * Math.PI / 180), b[1] - a[1]) * 180 / Math.PI;
            const side = hash(lat, lng) < .5 ? -1 : 1, offM = 2.5 + hash(lng, lat) * 2, rad = (brg + 90) * Math.PI / 180;
            const olng = lng + Math.sin(rad) * side * offM / (111320 * Math.cos(lat * Math.PI / 180)), olat = lat + Math.cos(rad) * side * offM / 110540;
            const q = hash(lng, lat, 3), img = q < .3 ? 'car-burnt' : q < .55 ? 'car-rust' : q < .8 ? 'car-grey' : 'car-white';
            cars.set(key, {type:'Feature', properties:{img, rot:brg + (hash(lat, 9) - .5) * (q < .3 ? 120 : 30)}, geometry:{type:'Point', coordinates:[olng, olat]}});
          }
        }
        // Pożary na prawdziwych budynkach.
        const bld = map.querySourceFeatures('omt', {sourceLayer:'building'});
        for (const f of bld){
          if (fires.size >= MAX_FIRES) break;
          const ring = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates[0][0] : null;
          if (!ring || ring.length < 3) continue;
          const p = ring[0], key = p[0].toFixed(5) + ',' + p[1].toFixed(5);
          if (fires.has(key) || hash(p[0], p[1], 7) > .045) continue;
          let x = 0, y = 0; for (const q of ring){ x += q[0]; y += q[1]; } x /= ring.length; y /= ring.length;
          fires.set(key, {type:'Feature', properties:{}, geometry:{type:'Point', coordinates:[x, y]}});
        }
      }
      map.getSource('ruin-scars').setData(fc(scars));
      map.getSource('ruin-cars').setData(fc(cars));
      map.getSource('ruin-fires').setData(fc(fires));
    } catch(e){ console.warn('Ruiny:', e); }
  }

  function flicker(){
    if (!ok || !map.getLayer('ruin-fire-glow') || document.hidden) return;
    const t = performance.now() / 1000;
    map.setPaintProperty('ruin-fire-glow', 'circle-opacity', .42 + Math.sin(t * 7.3) * .06 + Math.sin(t * 13.1) * .05 + Math.random() * .06);
    map.setPaintProperty('ruin-fire-core', 'circle-opacity', .65 + Math.random() * .3);
    map.setPaintProperty('ruin-smoke', 'icon-opacity', .7 + Math.sin(t * .8) * .12);
  }

  return {
    init(m){
      map = m; ok = false;
      try { addLayers(); } catch(e){ console.warn('Ruiny: nie udało się dodać warstw', e); return; }
      const later = () => { clearTimeout(timer); timer = setTimeout(scan, 400); };
      if (!m._szRuins){ m._szRuins = true; m.on('moveend', later); m.on('sourcedata', e => { if (e.sourceId === 'omt' && e.isSourceLoaded) later(); }); }
      clearInterval(flick); flick = setInterval(flicker, 160);
      later();
    },
  };
})();
