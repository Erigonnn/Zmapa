/* Geometria w metrach na małych odległościach (przybliżenie równoodległościowe). */
export const M_PER_DEG_LAT = 110540;
export const mPerDegLon = lat => 111320 * Math.cos(lat * Math.PI / 180);
export const dxy = (a, b) => [(b.lon - a.lon) * mPerDegLon(a.lat), (b.lat - a.lat) * M_PER_DEG_LAT];
export const dist = (a, b) => Math.hypot(...dxy(a, b));
export const offset = (p, dx, dy) => ({lat:p.lat + dy / M_PER_DEG_LAT, lon:p.lon + dx / mPerDegLon(p.lat)});
export const bearing = (a, b) => { const [x, y] = dxy(a, b); return Math.atan2(x, y) * 180 / Math.PI; };
/* Punkt w losowym kierunku, w odległości od min do max metrów. */
export const around = (p, rng, min, max) => { const a = rng.range(0, Math.PI * 2), d = rng.range(min, max); return offset(p, Math.sin(a) * d, Math.cos(a) * d); };
export const toward = (from, to, meters) => { const d = dist(from, to); if (d < 1e-6) return {...from}; const [x, y] = dxy(from, to), s = Math.min(d, meters); return offset(from, x / d * s, y / d * s); };

const DIRS = ['północ', 'północny wschód', 'wschód', 'południowy wschód', 'południe', 'południowy zachód', 'zachód', 'północny zachód'];
export const dirName = b => DIRS[Math.round(((b % 360) + 360) % 360 / 45) % 8];
export const fmtM = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';

/* Okrąg jako wielokąt GeoJSON. */
export function circle(c, r, n = 48){
  const pts = [];
  for (let i = 0; i <= n; i++){ const a = i / n * Math.PI * 2, q = offset(c, Math.sin(a) * r, Math.cos(a) * r); pts.push([q.lon, q.lat]); }
  return {type:'Feature', properties:{}, geometry:{type:'Polygon', coordinates:[pts]}};
}
/* Klucz komórki siatki ~size metrów. Wspólny dla wszystkich graczy, przydatny do dzielenia świata. */
export const cellKey = (p, size = 500) => Math.floor(p.lat * M_PER_DEG_LAT / size) + ':' + Math.floor(p.lon * mPerDegLon(52) / size);
