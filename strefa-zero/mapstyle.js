'use strict';
/* Styl mapy „Strefa Zero”: wektorowe dane OpenStreetMap (OpenFreeMap, schemat OpenMapTiles),
   przerobione na zrujnowane miasto — popiół, rdza, zgniła zieleń, mętna woda, budynki 3D. */
window.SZ_STYLE = (() => {
  const F = ['Noto Sans Regular'], FB = ['Noto Sans Bold'];
  const roadW = (a, b) => ['interpolate', ['exponential', 1.6], ['zoom'], 12, a, 18, b];
  const road = (id, classes, color, w, casing) => [
    {id:id + '-case', type:'line', source:'omt', 'source-layer':'transportation', minzoom:12,
      filter:['in', ['get', 'class'], ['literal', classes]],
      layout:{'line-cap':'round', 'line-join':'round'},
      paint:{'line-color':casing || '#0a0a08', 'line-width':roadW(w[0] + 1.2, w[1] + 4)}},
    {id, type:'line', source:'omt', 'source-layer':'transportation',
      filter:['in', ['get', 'class'], ['literal', classes]],
      layout:{'line-cap':'round', 'line-join':'round'},
      paint:{'line-color':color, 'line-width':roadW(w[0], w[1])}},
  ];
  return {
    version:8,
    name:'Strefa Zero',
    glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources:{omt:{type:'vector', url:'https://tiles.openfreemap.org/planet',
      attribution:'© <a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}},
    sky:{'sky-color':'#2a1c16', 'horizon-color':'#5a3322', 'fog-color':'#1e1915', 'fog-ground-blend':.6, 'horizon-fog-blend':.7, 'sky-horizon-blend':.6, 'atmosphere-blend':0},
    light:{anchor:'map', color:'#ffd9b0', intensity:.35, position:[1.3, 210, 40]},
    layers:[
      {id:'bg', type:'background', paint:{'background-color':'#1b1c18'}},
      {id:'landuse', type:'fill', source:'omt', 'source-layer':'landuse',
        paint:{'fill-color':['match', ['get', 'class'],
          'residential', '#201f1b', 'industrial', '#25211b', 'commercial', '#24201c', 'retail', '#24201c',
          'cemetery', '#1c2219', 'hospital', '#2a1d1c', 'school', '#221f1b', 'railway', '#1f1e1b', '#1e1f1a'], 'fill-opacity':.9}},
      {id:'landcover', type:'fill', source:'omt', 'source-layer':'landcover',
        paint:{'fill-color':['match', ['get', 'class'],
          'wood', '#18221a', 'grass', '#1f271b', 'farmland', '#22251a', 'wetland', '#17211f', 'sand', '#2b2820', 'ice', '#2b2f30', '#1e241b'], 'fill-opacity':.95}},
      {id:'park', type:'fill', source:'omt', 'source-layer':'park', paint:{'fill-color':'#1a2418', 'fill-opacity':.8}},
      {id:'park-edge', type:'line', source:'omt', 'source-layer':'park', minzoom:13, paint:{'line-color':'#2c3a24', 'line-width':1, 'line-dasharray':[3, 3]}},
      {id:'water', type:'fill', source:'omt', 'source-layer':'water', paint:{'fill-color':'#0e1719'}},
      {id:'water-edge', type:'line', source:'omt', 'source-layer':'water', minzoom:13, paint:{'line-color':'#23343a', 'line-width':1}},
      {id:'waterway', type:'line', source:'omt', 'source-layer':'waterway', paint:{'line-color':'#13242a', 'line-width':['interpolate', ['linear'], ['zoom'], 12, 1, 18, 5]}},
      {id:'path', type:'line', source:'omt', 'source-layer':'transportation', minzoom:14,
        filter:['in', ['get', 'class'], ['literal', ['path', 'track']]],
        paint:{'line-color':'#4a4337', 'line-width':['interpolate', ['linear'], ['zoom'], 14, .6, 18, 2], 'line-dasharray':[2, 2]}},
      {id:'rail', type:'line', source:'omt', 'source-layer':'transportation', minzoom:12,
        filter:['in', ['get', 'class'], ['literal', ['rail', 'transit']]],
        paint:{'line-color':'#3b3630', 'line-width':['interpolate', ['linear'], ['zoom'], 12, 1, 18, 3], 'line-dasharray':[4, 2]}},
      ...road('r-service', ['service'], '#2e2c27', [.4, 6]),
      ...road('r-minor', ['minor'], '#3a3731', [.6, 11]),
      ...road('r-tertiary', ['tertiary'], '#4a4237', [1, 14]),
      ...road('r-secondary', ['secondary'], '#5a4a36', [1.2, 16]),
      ...road('r-primary', ['primary', 'trunk'], '#6b4a30', [1.4, 18]),
      ...road('r-motorway', ['motorway'], '#7a3d2a', [1.6, 20], '#120806'),
      {id:'building', type:'fill-extrusion', source:'omt', 'source-layer':'building', minzoom:14,
        paint:{
          'fill-extrusion-color':['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#2a2925', 15, '#2f2d28', 40, '#36332d'],
          'fill-extrusion-height':['interpolate', ['linear'], ['zoom'], 14, 0, 15.5, ['coalesce', ['get', 'render_height'], 6]],
          'fill-extrusion-base':['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity':.92}},
      {id:'road-label', type:'symbol', source:'omt', 'source-layer':'transportation_name', minzoom:14,
        layout:{'symbol-placement':'line', 'text-field':['coalesce', ['get', 'name'], ['get', 'name:latin']], 'text-font':F,
          'text-size':['interpolate', ['linear'], ['zoom'], 14, 10, 18, 13], 'text-max-angle':30},
        paint:{'text-color':'#a09a8c', 'text-halo-color':'#0b0b09', 'text-halo-width':1.6}},
      {id:'water-label', type:'symbol', source:'omt', 'source-layer':'water_name', minzoom:12,
        layout:{'text-field':['get', 'name'], 'text-font':F, 'text-size':12},
        paint:{'text-color':'#4f6f78', 'text-halo-color':'#0b0b09', 'text-halo-width':1.2}},
      {id:'place-small', type:'symbol', source:'omt', 'source-layer':'place', minzoom:12,
        filter:['in', ['get', 'class'], ['literal', ['suburb', 'neighbourhood', 'quarter', 'hamlet', 'village']]],
        layout:{'text-field':['get', 'name'], 'text-font':FB, 'text-size':13, 'text-transform':'uppercase', 'text-letter-spacing':.15},
        paint:{'text-color':'#8a7f6c', 'text-halo-color':'#0b0b09', 'text-halo-width':1.5}},
      {id:'place-big', type:'symbol', source:'omt', 'source-layer':'place',
        filter:['in', ['get', 'class'], ['literal', ['city', 'town']]],
        layout:{'text-field':['get', 'name'], 'text-font':FB, 'text-size':['interpolate', ['linear'], ['zoom'], 8, 13, 14, 20], 'text-transform':'uppercase', 'text-letter-spacing':.2},
        paint:{'text-color':'#b3261e', 'text-halo-color':'#0b0b09', 'text-halo-width':2}},
    ],
  };
})();

/* Zapasowy styl rastrowy, gdy kafelki wektorowe nie odpowiadają. */
window.SZ_STYLE_RASTER = {
  version:8,
  sources:{r:{type:'raster', tiles:['https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png', 'https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png'],
    tileSize:256, maxzoom:19, attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/">CARTO</a>'}},
  layers:[{id:'bg', type:'background', paint:{'background-color':'#1b1c18'}},
    {id:'r', type:'raster', source:'r', paint:{'raster-saturation':-.75, 'raster-brightness-max':.62, 'raster-contrast':.15, 'raster-hue-rotate':10}}],
};
