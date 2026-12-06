/* Arkusze (plecak, schronienie, miejsce, radio, dziennik).
   Rysują stan, a kliknięcia zamieniają na akcje przez game.act() — same niczego nie zmieniają. */
import {$} from './dom.js';
import {hhmm, dayOf} from './dom.js';
import {ITEMS, RECIPES, UPGRADES, SITE_KINDS, BAL, upgradeCost} from '../config/game-data.js';
import {weight, available} from '../core/inventory.js';
import {inBase} from '../core/survival.js';
import {siteLootedUntil} from '../core/rules.js';
import {dist, bearing, dirName, fmtM} from '../lib/geo.js';
import {esc} from '../lib/util.js';

const UP_DESC = {
  bar:l => `Promień bezpiecznej strefy: ${BAL.safeRadius(l + 1)} m`,
  tank:() => '1 butelka wody co 90 minut',
  garden:() => 'Porcja warzyw co 2 godziny',
  shop:() => 'Odblokowuje maczetę i pancerz',
  radio:() => 'Częstsze i lepsze zrzuty zaopatrzenia',
};
const desc = it => it.food || it.water ? `Jedzenie +${it.food || 0} · woda +${it.water || 0}` : it.heal ? `Leczy +${it.heal}` : it.cure ? `Infekcja −${it.cure}`
  : it.wep ? `Obrażenia ${it.wep.dmg} · trafienie ${Math.round(it.wep.zone * 100)}%` : it.arm ? `Ochrona ${Math.round(it.arm.v * 100)}%` : 'Materiał';

export class Sheets {
  constructor(game){
    this.game = game; this.kind = null; this.arg = null;
    $('#sheetX').onclick = () => this.close();
    $('#sheetBody').addEventListener('click', e => this.click(e));
  }
  open(kind, arg){ this.kind = kind; this.arg = arg; $('#sheet').hidden = false; $('#sheet').dataset.open = kind; this.render(); }
  close(){ $('#sheet').hidden = true; delete $('#sheet').dataset.open; this.kind = null; }
  refresh(){ if (this.kind) this.render(); }

  render(){
    const g = this.game, S = g.state, p = S.player, now = g.now(), pos = p.pos;
    const stash = inBase(S) ? S.base.stash : null;
    const pills = (need, both) => Object.entries(need).map(([k, q]) => `<span class="pill ${(both ? available(p, stash, k) : p.inv[k] || 0) >= q ? 'have' : 'miss'}">${esc(ITEMS[k].n)} ${q}</span>`).join('');
    const prog = '<div class="prog"><i id="sProg"></i></div>';
    let h = '';
    if (this.kind === 'bag'){
      h = `<h2>Plecak</h2><p class="small">Ciężar ${weight(p).toFixed(1).replace('.', ',')} / ${BAL.capacityKg} kg</p>`;
      h += `<div class="row"><div class="n">${p.wep ? esc(ITEMS[p.wep.id].n) : 'Gołe ręce'}<small>Broń${p.wep ? ' · wytrzymałość ' + p.wep.dur : ''}</small></div>${p.wep ? '<button data-a="unequip" data-k="wep">Zdejmij</button>' : ''}</div>`;
      h += `<div class="row"><div class="n">${p.arm ? esc(ITEMS[p.arm.id].n) : 'Brak pancerza'}<small>Ochrona${p.arm ? ' · wytrzymałość ' + p.arm.dur : ''}</small></div>${p.arm ? '<button data-a="unequip" data-k="arm">Zdejmij</button>' : ''}</div>`;
      const ent = Object.entries(p.inv);
      h += '<h3>Zawartość</h3>' + (ent.length ? ent.map(([k, q]) => {
        const it = ITEMS[k];
        const act = it.food || it.water || it.heal || it.cure ? `<button data-a="use" data-k="${k}">Użyj</button>` : it.wep || it.arm ? `<button data-a="equip" data-k="${k}">Załóż</button>` : '';
        return `<div class="row"><div class="n">${esc(it.n)}<small>${esc(it.d || desc(it))}</small></div><span class="q">×${q}</span>${act}<button data-a="drop" data-k="${k}" aria-label="Wyrzuć">✕</button></div>`;
      }).join('') : '<p class="muted">Pusto.</p>');
      h += '<h3>Wytwarzanie</h3>' + RECIPES.map(r => {
        const ok = Object.entries(r.need).every(([k, q]) => (p.inv[k] || 0) >= q) && (!r.workshop || S.base?.lvl.shop);
        return `<div class="row"><div class="n">${esc(r.n)}<small>${pills(r.need)}${r.workshop ? ' · wymaga warsztatu' : ''}</small></div><button data-a="craft" data-k="${r.id}" ${ok ? '' : 'disabled'}>Zrób</button></div>`;
      }).join('');
    }
    else if (this.kind === 'shelter'){
      const b = S.base;
      if (!b) h = `<h2>Schronienie</h2><p>Nie masz jeszcze bezpiecznego miejsca. Wybierz punkt, do którego łatwo wracasz, np. dom albo ulubiony park. Tu zombie nie wejdą, rany się goją, a zapasy przetrwają.</p><div class="btns"><button class="big" data-a="found">Zajmij schronienie tutaj</button></div><p class="small">Schronienie można później przenieść, ale stracisz rozbudowę.</p>`;
      else {
        g.produce();
        const d = dist(pos, b), inside = !!stash;
        h = `<h2>Schronienie</h2><p class="muted">${inside ? 'Jesteś w środku. Zombie nie przekroczą barykad, a ty odzyskujesz siły.' : `Jest ${fmtM(d)} stąd, na ${dirName(bearing(pos, b))}.`}</p>`;
        if (inside){
          const st = Object.entries(b.stash).filter(([, q]) => q > 0);
          h += '<h3>Magazyn</h3>' + (st.length ? st.map(([k, q]) => `<div class="row"><div class="n">${esc(ITEMS[k].n)}</div><span class="q">×${q}</span><button data-a="takeS" data-k="${k}">Weź</button></div>`).join('') : '<p class="muted">Pusto.</p>');
          h += '<div class="btns"><button data-a="stashAll">Odłóż materiały</button></div>';
          h += '<h3>Rozbudowa</h3>' + Object.entries(UPGRADES).map(([k, u]) => {
            const l = b.lvl[k] || 0, max = l >= u.max, c = max ? {} : upgradeCost(k, l);
            const ok = !max && Object.entries(c).every(([i, q]) => available(p, stash, i) >= q);
            return `<div class="row"><div class="n">${u.n}${u.max > 1 ? ` · poziom ${l}/${u.max}` : l ? ' · gotowe' : ''}<small>${max ? 'Ukończone' : UP_DESC[k](l) + '<br>' + pills(c, true)}</small></div>${max ? '' : `<button data-a="up" data-k="${k}" ${ok ? '' : 'disabled'}>Buduj</button>`}</div>`;
          }).join('');
          h += '<p class="small">Do budowy liczą się zasoby z plecaka i magazynu.</p>';
        }
        h += '<div class="btns"><button data-a="refound">Przenieś schronienie tutaj</button></div>';
      }
    }
    else if (this.kind === 'poi'){
      const s = this.arg, d = dist(pos, s), until = siteLootedUntil(S, s), empty = until > now;
      h = `<h2>${esc(s.name)}</h2><p class="muted">${esc(SITE_KINDS[s.cat].l)} · ${fmtM(d)} na ${dirName(bearing(pos, s))}</p>`;
      if (empty) h += `<p>Przeszukane. Może coś się pojawi za ${Math.ceil((until - now) / 60e3)} min.</p>`;
      else if (d > BAL.searchRangeM) h += `<p>Za daleko. Podejdź na ${BAL.searchRangeM} m, żeby przeszukać.</p>`;
      else h += `<p>Przeszukiwanie robi hałas i przyciąga wszystko w okolicy.</p>${g.searching ? prog : `<div class="btns"><button class="big" data-a="search">Przeszukaj (${BAL.searchSecs} s)</button></div>`}`;
    }
    else if (this.kind === 'radio' || this.kind === 'mission'){
      const m = S.world.mission;
      h = '<h2>Radio</h2>';
      if (!m){
        const left = Math.max(0, S.world.nextMission - now);
        h += `<p class="muted">Tylko szum. ${left ? `Kolejny sygnał za około ${Math.ceil(left / 60e3)} min.` : 'Zaraz coś złapiesz.'}</p>${S.base?.lvl.radio ? '<p class="small">Radiostacja wzmacnia odbiór: sygnały są częstsze, a zrzuty bogatsze.</p>' : '<p class="small">Zbuduj radiostację w schronieniu, żeby łapać lepsze sygnały.</p>'}`;
      } else {
        const d = dist(pos, m);
        h += `<h3>${esc(m.n)}</h3><p><i>${esc(m.d)}</i></p><p>${fmtM(d)} na ${dirName(bearing(pos, m))} · sygnał zniknie za ${Math.ceil((m.exp - now) / 60e3)} min</p>`;
        h += d < BAL.dropRangeM ? (g.searching ? prog : `<p>Skrzynia jest zamknięta na kłódkę. Otwieranie potrwa i narobi hałasu, a coś już nadchodzi.</p><div class="btns"><button class="big" data-a="openDrop">Otwórz skrzynię (${BAL.dropSecs} s)</button></div>`)
          : `<p class="small">Podejdź na ${BAL.dropRangeM} m. Sygnał oznacza migająca flara na mapie.</p>`;
      }
    }
    else if (this.kind === 'log'){
      h = `<h2>Dziennik</h2><p class="small">Dzień ${dayOf(p, now)} · zabitych ${p.stats.kills} · przebyta droga ${fmtM(p.stats.dist)} · przeszukane ${p.stats.searches}</p><div class="log">${p.log.map(e => `<p class="${e.b ? 'bad' : ''}"><time>${hhmm(e.t)}</time>${esc(e.m)}</p>`).join('') || '<p>Pusta kartka.</p>'}</div>
        <div class="btns"><button data-a="reset">Porzuć tę grę</button></div>`;
    }
    $('#sheetBody').innerHTML = h;
  }

  click(e){
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, k = b.dataset.k, g = this.game;
    const sure = msg => { if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = msg; return false; };
    switch (a){
      case 'use': g.act({type:'use', item:k}); break;
      case 'equip': g.act({type:'equip', item:k}); break;
      case 'unequip': g.act({type:'unequip', slot:k}); break;
      case 'drop': g.act({type:'drop', item:k}); break;
      case 'craft': g.act({type:'craft', recipe:k}); break;
      case 'refound': if (!sure('Na pewno? Stracisz rozbudowę i magazyn')) return; // dalej jak found
      case 'found': g.act({type:'foundBase'}); break;
      case 'stashAll': g.act({type:'stashMaterials'}); break;
      case 'takeS': g.act({type:'takeFromStash', item:k}); break;
      case 'up': g.act({type:'upgrade', key:k}); break;
      case 'search': g.beginSearch('site', this.arg); break;
      case 'openDrop': g.beginSearch('drop', g.state.world.mission); break;
      case 'reset': if (!sure('Na pewno? Postęp przepadnie')) return; g.reset(); return;
    }
    this.refresh();
  }
}
