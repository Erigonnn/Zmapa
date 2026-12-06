/* Misje radiowe (zrzuty zaopatrzenia). Stan w world.mission, więc w multi zrzut może być wspólny:
   kto pierwszy otworzy skrzynię, ten bierze łupy. */
import {BAL, MISSION_KINDS} from '../config/game-data.js';
import {around, dist, bearing, dirName, fmtM} from '../lib/geo.js';
import {log} from '../core/rules.js';

/* Wygasza stary sygnał i nadaje nowy. Zwraca zdarzenia dla interfejsu. */
export function tickMissions(state, {now, rng}){
  const w = state.world, pos = state.player.pos, ev = [];
  if (w.mission && now > w.mission.exp){
    log(state, 'Sygnał zrzutu ucichł. Ktoś inny go znalazł.', true, now);
    w.mission = null; ev.push({t:'mission'});
  }
  if (!w.mission && now > w.nextMission && pos){
    const radio = !!state.base?.lvl.radio, M = BAL.mission;
    const p = around(pos, rng, ...(radio ? M.distRadio : M.dist)), [n, d] = rng.pick(MISSION_KINDS);
    w.mission = {id:'m' + now, lat:p.lat, lon:p.lon, n, d, exp:now + M.expireMin * 60e3, big:radio};
    log(state, `Radio: ${n}, ${fmtM(dist(pos, p))} na ${dirName(bearing(pos, p))}.`, false, now);
    ev.push({t:'mission'}, {t:'toast', m:'Nowy sygnał radiowy. Sprawdź Radio.'}, {t:'vib', p:[30, 60, 30]});
  }
  return ev;
}
