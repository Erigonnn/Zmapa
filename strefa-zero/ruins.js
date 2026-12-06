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
  const cars = new Map(), fires = new Map(), scars = new Map(), smoulder = new Map();
  const MAX_CARS = 450, MAX_FIRES = 80, MAX_SCARS = 220;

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
  /* ---- Animowany ogień i dym: klatki rysowane raz, potem podmieniane w atlasie mapy ---- */
  const FN = 10, SN = 14, TAU = Math.PI * 2;
  let flameF = null, smokeF = null, smallF = null;
  function frames(n, w, h, draw){ const out = []; for (let i = 0; i < n; i++) out.push(sprite(w, h, (g, W, H) => draw(g, W, H, i / n))); return out; }
  function flame(g, W, H, t){
    g.globalCompositeOperation = 'lighter';
    const base = H - 16;
    // Szeroka, czerwona poświata u podstawy.
    let gr = g.createRadialGradient(W / 2, base, 1, W / 2, base, W * .55);
    gr.addColorStop(0, 'rgba(255,120,30,.55)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // Języki ognia: każdy faluje z inną fazą, pętla jest bezszwowa.
    if ('filter' in g) g.filter = 'blur(1.1px)';
    const tongues = 9;
    for (let k = 0; k < tongues; k++){
      const ph = k * 1.7, x = W / 2 + (k - (tongues - 1) / 2) * W * .07;
      const ht = H * (.38 + .22 * (Math.sin(TAU * t * 2 + ph) * .5 + .5) + .12 * Math.sin(TAU * t + ph * 2)) * (1 - Math.abs(k - (tongues - 1) / 2) * .1);
      const sway = Math.sin(TAU * t * 3 + ph) * W * .07, wd = W * (.13 + .03 * Math.sin(TAU * t * 2 + k));
      const tipX = x + sway, tipY = base - ht;
      gr = g.createLinearGradient(0, base, 0, tipY);
      gr.addColorStop(0, 'rgba(255,245,200,.95)'); gr.addColorStop(.25, 'rgba(255,190,70,.85)');
      gr.addColorStop(.6, 'rgba(235,85,15,.55)'); gr.addColorStop(1, 'rgba(150,25,0,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - wd, base);
      g.bezierCurveTo(x - wd * 1.1, base - ht * .45, tipX - wd * .4, tipY + ht * .25, tipX, tipY);
      g.bezierCurveTo(tipX + wd * .4, tipY + ht * .25, x + wd * 1.1, base - ht * .45, x + wd, base);
      g.closePath(); g.fill();
    }
    // Rozżarzony środek.
    gr = g.createRadialGradient(W / 2, base - H * .08, 0, W / 2, base - H * .08, W * .2);
    gr.addColorStop(0, 'rgba(255,250,220,.6)'); gr.addColorStop(1, 'rgba(255,200,90,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(W / 2, base - H * .08, W * .2, H * .1, 0, 0, TAU); g.fill();
    if ('filter' in g) g.filter = 'none';
    // Miękkie wygaszenie dołu, żeby płomień nie miał prostej, uciętej podstawy.
    g.globalCompositeOperation = 'destination-out';
    const fade = g.createLinearGradient(0, base - 10, 0, H);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(.55, 'rgba(0,0,0,.7)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = fade; g.fillRect(0, base - 10, W, H - base + 10);
    g.globalCompositeOperation = 'lighter';
    // Iskry unoszące się w górę.
    for (let i = 0; i < 9; i++){
      const p = (t * 2 + i / 9) % 1, sx = W / 2 + Math.sin(i * 2.3 + p * 6) * W * .3 * p, sy = base - H * .25 - p * H * .7;
      g.fillStyle = `rgba(255,${200 - p * 120 | 0},80,${(1 - p) * .9})`; g.fillRect(sx, sy, 1.2, 1.2);
    }
  }
  function smoke(g, W, H, t, dense){
    const M = dense ? 16 : 10;
    for (let i = 0; i < M; i++){
      const p = (i / M + t) % 1, y = H - 6 - p * (H - 20);
      const x = W * .4 + Math.pow(p, 1.6) * W * .2 + Math.sin(p * 7 + i * 1.9) * W * .05;
      const r = W * (.1 + p * .36), a = +((p < .08 ? p / .08 : 1) * Math.pow(1 - p, .6) * (dense ? 1 : .75)).toFixed(3);
      // Dół kłębów podświetlony ogniem, góra zimna i szara.
      const c = p < .25 ? [185 - p * 300, 118 - p * 60, 70 - p * 10] : [128, 121, 112];
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
      gr.addColorStop(.6, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a * .5})`);
      gr.addColorStop(1, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
  }
  function buildFrames(){
    if (flameF) return;
    flameF = frames(FN, 40, 80, flame);
    smokeF = frames(SN, 110, 230, (g, W, H, t) => smoke(g, W, H, t, true));
    smallF = frames(SN, 70, 150, (g, W, H, t) => smoke(g, W, H, t, false));
  }

  function addLayers(){
    const before = map.getLayer('building') ? 'building' : undefined;
    const vector = !!map.getSource('omt');
    if (!map.hasImage('car-rust')) map.addImage('car-rust', carImg('#7a4a2c'), {pixelRatio:2});
    if (!map.hasImage('car-grey')) map.addImage('car-grey', carImg('#5d605b'), {pixelRatio:2});
    if (!map.hasImage('car-white')) map.addImage('car-white', carImg('#9a978c'), {pixelRatio:2});
    if (!map.hasImage('car-burnt')) map.addImage('car-burnt', carImg('#211c18', true), {pixelRatio:2});
    buildFrames();
    for (let j = 0; j < 3; j++){
      if (!map.hasImage('flame-' + j)) map.addImage('flame-' + j, flameF[j * 3 % FN], {pixelRatio:2});
      if (!map.hasImage('smoke-' + j)) map.addImage('smoke-' + j, smokeF[j * 5 % SN], {pixelRatio:2});
    }
    if (!map.hasImage('smoke-s')) map.addImage('smoke-s', smallF[0], {pixelRatio:2});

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
    // Dymiące się leje (bez ognia).
    map.addSource('ruin-smoulder', {type:'geojson', data:fc(smoulder)});
    // Ciemna łuna dymu nad okolicą pożaru, potem jasna łuna ognia na ziemi.
    map.addLayer({id:'ruin-haze', type:'circle', source:'ruin-fires', minzoom:13,
      paint:{'circle-color':'#2a2420', 'circle-blur':1, 'circle-opacity':.35, 'circle-pitch-alignment':'map',
        'circle-radius':['interpolate', ['exponential', 2], ['zoom'], 13, 14, 16, 110, 18, 440]}});
    map.addLayer({id:'ruin-fire-glow', type:'circle', source:'ruin-fires', minzoom:13,
      paint:{'circle-color':'#ff6a1e', 'circle-blur':1, 'circle-opacity':.5, 'circle-pitch-alignment':'map',
        'circle-radius':['interpolate', ['exponential', 2], ['zoom'], 13, 6, 16, 50, 18, 190]}});
    const lift = ['interpolate', ['exponential', 2], ['zoom'], 15, ['literal', [0, -3]], 17, ['literal', [0, -12]], 19, ['literal', [0, -48]]];
    const v3 = ['to-string', ['%', ['get', 'v'], 3]];
    map.addLayer({id:'ruin-smoulder', type:'symbol', source:'ruin-smoulder', minzoom:15,
      layout:{'icon-image':'smoke-s', 'icon-anchor':'bottom', 'icon-allow-overlap':true, 'icon-ignore-placement':true,
        'icon-size':['interpolate', ['linear'], ['zoom'], 15, .5, 18, 1.6]}, paint:{'icon-opacity':.75}});
    map.addLayer({id:'ruin-smoke', type:'symbol', source:'ruin-fires', minzoom:14,
      layout:{'icon-image':['concat', 'smoke-', v3], 'icon-anchor':'bottom', 'icon-allow-overlap':true, 'icon-ignore-placement':true,
        'icon-size':['interpolate', ['linear'], ['zoom'], 14, .6, 16, 1.2, 18, 2.6, 19, 3.6]},
      paint:{'icon-opacity':1, 'icon-translate':lift, 'icon-translate-anchor':'viewport'}});
    // Druga, szersza smuga dymu nad każdym pożarem: dym się rozlewa i ciągnie z wiatrem.
    map.addLayer({id:'ruin-smoke2', type:'symbol', source:'ruin-fires', minzoom:14,
      layout:{'icon-image':['concat', 'smoke-', ['to-string', ['%', ['+', ['get', 'v'], 1], 3]]], 'icon-anchor':'bottom-left', 'icon-allow-overlap':true, 'icon-ignore-placement':true,
        'icon-size':['interpolate', ['linear'], ['zoom'], 14, .9, 16, 1.8, 18, 3.8, 19, 5], 'icon-rotate':12, 'icon-offset':[-30, -40]},
      paint:{'icon-opacity':.6, 'icon-translate':lift, 'icon-translate-anchor':'viewport'}}, 'ruin-smoke');
    map.addLayer({id:'ruin-flames', type:'symbol', source:'ruin-fires', minzoom:15,
      layout:{'icon-image':['concat', 'flame-', v3], 'icon-anchor':'bottom', 'icon-allow-overlap':true, 'icon-ignore-placement':true,
        'icon-size':['interpolate', ['exponential', 1.6], ['zoom'], 15, .45, 16, .75, 17, 1.2, 18, 2, 19, 3.2]},
      paint:{'icon-opacity':1, 'icon-translate':lift, 'icon-translate-anchor':'viewport'}});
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
        if (r < .045 && !smoulder.has(key)) smoulder.set(key, {type:'Feature', properties:{}, geometry:{type:'Point', coordinates:[lng, lat]}});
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
          if (fires.has(key) || hash(p[0], p[1], 7) > .055) continue;
          let x = 0, y = 0; for (const q of ring){ x += q[0]; y += q[1]; } x /= ring.length; y /= ring.length;
          fires.set(key, {type:'Feature', properties:{v:Math.floor(hash(x, y, 5) * 999)}, geometry:{type:'Point', coordinates:[x, y]}});
        }
      }
      map.getSource('ruin-scars').setData(fc(scars));
      map.getSource('ruin-cars').setData(fc(cars));
      map.getSource('ruin-fires').setData(fc(fires));
      map.getSource('ruin-smoulder').setData(fc(smoulder));
    } catch(e){ console.warn('Ruiny:', e); }
  }

  let fi = 0, si = 0, lastF = 0, lastS = 0, raf = 0;
  function animate(now){
    raf = requestAnimationFrame(animate);
    if (!ok || document.hidden || !map.getLayer('ruin-flames') || map.getZoom() < 14) return;
    if (now - lastF > 75){
      lastF = now; fi = (fi + 1) % FN;
      for (let j = 0; j < 3; j++) map.updateImage('flame-' + j, flameF[(fi + j * 3) % FN]);
      const t = now / 1000;
      map.setPaintProperty('ruin-fire-glow', 'circle-opacity', .4 + Math.sin(t * 7.3) * .07 + Math.sin(t * 13.1) * .05 + Math.random() * .08);
    }
    if (now - lastS > 120){
      lastS = now; si = (si + 1) % SN;
      for (let j = 0; j < 3; j++) map.updateImage('smoke-' + j, smokeF[(si + j * 5) % SN]);
      map.updateImage('smoke-s', smallF[si]);
    }
  }

  return {
    _frames:() => ({flameF, smokeF}),
    init(m){
      map = m; ok = false;
      try { addLayers(); } catch(e){ console.warn('Ruiny: nie udało się dodać warstw', e); return; }
      const later = () => { clearTimeout(timer); timer = setTimeout(scan, 400); };
      if (!m._szRuins){ m._szRuins = true; m.on('moveend', later); m.on('sourcedata', e => { if (e.sourceId === 'omt' && e.isSourceLoaded) later(); }); }
      cancelAnimationFrame(raf); raf = requestAnimationFrame(animate);
      later();
    },
  };
})();
