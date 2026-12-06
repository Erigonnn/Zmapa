import {newGame} from '../src/core/schema.js';
import {Rng} from '../src/lib/rng.js';
export const T0 = Date.UTC(2026, 5, 1, 12);
export const ctx = (seed = 1, now = T0) => ({now, rng:new Rng(seed)});
export function game(){ const g = newGame(T0, {id:'p1'}); g.player.pos = {lat:52.23, lon:21.01}; return g; }
