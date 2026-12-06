/* Ekrany: start, śmierć, pauza w pojeździe. */
import {$, dayOf} from './dom.js';
import {esc} from '../lib/util.js';
import {fmtM} from '../lib/geo.js';

export function showSavedGame(state, now){
  if (!state || state.player.dead) return;
  const p = state.player;
  $('#testBtn').insertAdjacentHTML('afterend', `<p class="small">Masz zapisaną grę: dzień ${dayOf(p, now)}, zabitych ${p.stats.kills}. Wybierz tryb, żeby kontynuować.</p>`);
}
export function showGame(mode){
  $('#start').hidden = true; $('#hud').hidden = false; $('#threat').hidden = false; $('#dock').hidden = false;
  $('#testPad').hidden = mode !== 'test';
}
export function showDead(state, cause, now){
  const p = state.player;
  $('#deadWhy').textContent = cause;
  $('#deadStats').innerHTML = [[dayOf(p, now), 'dni przetrwania'], [p.stats.kills, 'zabitych'], [fmtM(p.stats.dist), 'przebytej drogi'], [p.stats.searches, 'przeszukanych miejsc']]
    .map(([a, b]) => `<div><b>${esc(a)}</b><span>${b}</span></div>`).join('');
  $('#dead').hidden = false;
}
export function showPause(on){
  $('#pause').hidden = !on;
  if (on) $('#pauseWhy').textContent = 'Poruszasz się szybciej niż 25 km/h. Nie grajemy w pojeździe.';
}
