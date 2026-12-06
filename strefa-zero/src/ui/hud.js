/* Pasek stanu, wskaźnik zagrożenia i hałasu. Rysuje z danych, niczego nie zmienia. */
import {$, dayOf} from './dom.js';
import {clamp} from '../lib/util.js';
import {bearing, fmtM} from '../lib/geo.js';

function bar(id, v, low){ const el = $(id); el.querySelector('i').style.setProperty('--v', clamp(v, 0, 100) + '%'); el.classList.toggle('low', low); }

/* v: {state, now, night, noise, nearest:{z,d}|null, chasing, sheltered} */
export function renderHud(v){
  const p = v.state.player;
  bar('#bHp', p.hp, p.hp < 30); bar('#bFood', p.food, p.food < 20); bar('#bWater', p.water, p.water < 20);
  bar('#bInf', p.inf, p.inf > 0); $('#bInf').hidden = p.inf <= 0;
  $('#clock').textContent = new Date(v.now).toLocaleTimeString('pl-PL', {hour:'2-digit', minute:'2-digit'});
  document.body.classList.toggle('night', v.night);
  $('#dayInfo').textContent = `Dzień ${dayOf(p, v.now)} · ${v.night ? 'noc' : 'dzień'}`;
  $('#noiseI').style.setProperty('--v', v.noise + '%');
  const {nearest, chasing} = v, arrow = $('#arrow');
  $('#threat').classList.toggle('danger', chasing > 0);
  if (v.sheltered){ $('#threatT').textContent = 'Schronienie'; $('#threatS').textContent = 'Za barykadami jesteś bezpieczny'; arrow.style.transform = ''; arrow.textContent = '⌂'; }
  else if (nearest){
    const nd = nearest.d;
    arrow.textContent = '▲'; arrow.style.transform = `rotate(${bearing(p.pos, nearest.z)}deg)`;
    $('#threatT').textContent = chasing ? `${chasing > 1 ? chasing + ' cię ścigają' : 'Ściga cię'} · ${fmtM(nd)}` : `Najbliższy: ${fmtM(nd)}`;
    $('#threatS').textContent = chasing ? (nd < 40 ? 'Uciekaj albo szykuj broń!' : 'Zgub ich: oddal się lub skręć') : v.night ? 'Noc. Słyszą lepiej niż ty' : 'Nie zauważyli cię';
  } else { $('#threatT').textContent = 'Cisza'; $('#threatS').textContent = 'Zbyt cicho…'; }
  $('[data-sheet=radio]').classList.toggle('alert', !!v.state.world.mission);
}
