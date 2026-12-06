/* Gra: łączy rdzeń (stan + reguły), świat (zombie, miejsca, misje), platformę (GPS, dźwięk, zapis),
   sieć i widoki. Sama zawiera tylko „klej”: pętlę czasu, ruch, przeszukiwanie i reakcje na zdarzenia. */
import {BAL, SITE_KINDS, isNight} from './config/game-data.js';
import {newGame} from './core/schema.js';
import {Store} from './core/store.js';
import {log, siteReady} from './core/rules.js';
import {tickSurvival, inBase, safeRadius, produce} from './core/survival.js';
import {Horde} from './world/zombies.js';
import {SiteIndex, fetchOsmSites, wrecks} from './world/sites.js';
import {tickMissions} from './world/missions.js';
import {dist, dxy, offset, around} from './lib/geo.js';
import {Rng} from './lib/rng.js';
import {HOUR} from './lib/util.js';
import {MapView} from './map/map-view.js';
import {CombatView} from './ui/combat-view.js';
import {Sheets} from './ui/sheets.js';
import {renderHud} from './ui/hud.js';
import {$, $$, toast} from './ui/dom.js';
import {showGame, showDead, showPause} from './ui/screens.js';
import {Gps} from './platform/gps.js';
import {vib, hurtFx, keepAwake} from './platform/fx.js';

export class Game {
  constructor({storage, net, sound, clock = () => Date.now(), rng = new Rng()}){
    Object.assign(this, {storage, net, sound, clock, rng});
    this.horde = new Horde(rng);
    this.sites = new SiteIndex();
    this.peers = new Map();
    this.noise = 0; this.paused = false; this.searching = null; this.target = null;
    this.keys = {}; this.running = false; this.fast = false; this.gpsSpeed = 0;
    this.lastFetch = null; this.fetching = false;
    this.acc = {save:0, ui:0, presence:0};
  }
  now(){ return this.clock(); }
  get state(){ return this.store.state; }
  get player(){ return this.state.player; }
  get pos(){ return this.player.pos; }

  /* ---------- start ---------- */
  async begin(mode){
    this.sound.unlock(); keepAwake();
    const saved = this.storage.load(), now = this.now();
    const state = saved && !saved.player.dead ? saved : newGame(now);
    state.meta.mode = this.mode = mode;
    this.store = new Store(state, {rng:this.rng, clock:this.clock, net:this.net});
    this.store.on('events', ev => this.onEvents(ev));

    let p;
    if (mode === 'gps'){
      $('#startMsg').textContent = 'Szukam sygnału GPS…';
      this.gps = new Gps({
        onPos:(q, sp) => { this.gpsSpeed = sp; this.setPos(q); },
        onPause:on => { this.paused = on; showPause(on); },
        onLost:() => toast('Utracono sygnał GPS.', true),
      });
      try { p = await this.gps.start(); } catch(e){ $('#startMsg').textContent = e.message; return; }
    } else p = this.pos || {lat:52.2297, lon:21.0122};

    this.catchUp(saved, now);
    this.player.pos = p;
    await this.net.connect(this.player);
    this.net.on('peers', list => { this.peers = new Map(list.map(x => [x.id, x])); this.map?.setPeers(list); });

    showGame(mode);
    this.map = new MapView('map', p, {
      onMapClick:q => { if (this.mode !== 'test' || this.combat.active || this.paused) return; this.target = q; this.map.follow = true; this.map.setTarget(q); },
      onBase:() => this.sheets.open('shelter'),
      onMission:() => this.sheets.open('radio'),
      onSite:s => this.sheets.open('poi', this.sites.get(s.id)),
    });
    this.sheets = new Sheets(this);
    this.combat = new CombatView({
      gear:() => ({wep:this.player.wep, arm:this.player.arm}),
      hp:() => this.player.hp,
      onHit:() => { vib(40); this.store.dispatch({type:'strikeLanded'}); },
      onBite:ev => { hurtFx(); this.store.dispatch({type:'bitten', dmg:ev.dmg, infected:ev.infected}); return !this.player.dead; },
      onEnd:(outcome, z) => this.endFight(outcome, z),
    });
    this.bindInput();
    this.drawBase(); this.drawMission();
    this.loadSites(p); this.produce(); this.ui(); this.save();
    if (mode === 'test') toast('Tryb testowy: dotknij mapy albo trzymaj strzałki na ekranie. „×5” przyspiesza chodzenie.');
    this.lastTick = performance.now();
    this.timer = setInterval(() => this.tick(), 200);
    if (location.hash === '#debug') window.SZ = {
      zed:(d = 20) => { const z = this.horde.add(offset(this.pos, 0, d), 'walker'); this.map.setZeds(this.horde.zeds); return z; },
      S:() => this.state, map:() => this.map.map, game:this,
    };
  }
  /* Nadrabia czas nieobecności (do 10 h), bez możliwości śmierci. */
  catchUp(saved, now){
    const S = this.state;
    const away = Math.min(BAL.offlineMaxHours * HOUR, (now - S.meta.last) / 1000);
    if (saved && away > 60){
      const sheltered = inBase(S);
      for (let i = 0; i < 60; i++) tickSurvival(S.player, away / 60, {sheltered, offline:true});
      log(S, `Wracasz po ${Math.round(away / 60)} min. ${sheltered ? 'Schronienie przetrwało noc.' : 'Spędziłeś ten czas pod gołym niebem.'}`, false, now);
    } else if (!saved || saved.player.dead) log(S, 'Dzień pierwszy. Radio milczy, w lodówce pleśń. Trzeba wyjść.', false, now);
  }

  /* ---------- akcje i zdarzenia ---------- */
  act(action){ const r = this.store.dispatch(action); this.save(); this.ui(); return r; }
  onEvents(events){
    for (const e of events){
      if (e.t === 'toast') toast(e.m, e.bad);
      else if (e.t === 'vib') vib(e.p);
      else if (e.t === 'base'){ this.horde.removeNear(this.pos, 80); this.map?.setZeds(this.horde.zeds); this.drawBase(); }
      else if (e.t === 'mission') this.drawMission();
      else if (e.t === 'sites') this.drawSites();
      else if (e.t === 'died') this.onDied(e.cause);
    }
  }
  onDied(cause){
    this.save(); this.sound.heartbeat(0);
    showDead(this.state, cause, this.now());
  }
  produce(){ produce(this.state.base, this.now()); }
  save(){ if (!this.store) return; this.state.meta.last = this.now(); this.storage.save(this.state); }
  reset(){ this.storage.clear(); location.reload(); }

  /* ---------- pętla ---------- */
  tick(){
    const t = performance.now(), dt = Math.min(2, (t - this.lastTick) / 1000); this.lastTick = t;
    const S = this.state, p = this.player;
    if (p.dead || !p.pos) return;
    if (this.mode === 'test') this.movePlayer(dt);
    else this.noise = Math.max(this.noise - 12 * dt, this.gpsSpeed > 2.6 ? 70 : this.gpsSpeed > .6 ? 18 : 4);
    if (this.searching) this.noise = 100;
    if (this.paused || this.combat.active){ this.ui(); return; }

    const cause = tickSurvival(p, dt, {sheltered:inBase(S)});
    if (cause){ this.store.dispatch({type:'die', cause}); return; }

    const night = isNight(this.now()), world = this.worldView();
    this.horde.spawn(dt, {...world, night, kills:p.stats.kills});
    for (const e of this.horde.step(dt, {...world, night})) if (e.t === 'aggro' && e.d > 25) this.sound.groan();
    this.map.setZeds(this.horde.zeds);

    const z = this.horde.engaging(p.pos);
    if (z){ if (this.searching) this.cancelSearch('Atak przerwał przeszukiwanie!'); this.startFight(z); }
    const m = S.world.mission;
    if (m && !m.seen && dist(p.pos, m) < BAL.dropRangeM){ m.seen = true; this.sheets.open('mission'); }
    if (this.lastFetch && dist(p.pos, this.lastFetch) > 600) this.loadSites(p.pos);

    if ((this.acc.save += dt) > 5){
      this.acc.save = 0; this.produce();
      this.store.publish(tickMissions(S, this.store.ctx()));
      this.save();
    }
    if ((this.acc.presence += dt) > 3){ this.acc.presence = 0; this.net.sendPresence({id:p.id, name:p.name, lat:p.pos.lat, lon:p.pos.lon, hp:p.hp, t:this.now()}); }
    if ((this.acc.ui += dt) > .5){ this.acc.ui = 0; this.ui(); }
  }
  /* Gracze i schronienia widziane przez symulację zombie. W multi dochodzą tu inni gracze. */
  worldView(){
    const p = this.player, b = this.state.base;
    const players = [{id:p.id, pos:p.pos, noise:this.noise}];
    for (const q of this.peers.values()) if (q.lat != null) players.push({id:q.id, pos:{lat:q.lat, lon:q.lon}, noise:q.noise || 10});
    return {players, bases:b ? [{lat:b.lat, lon:b.lon, r:safeRadius(b)}] : []};
  }

  /* ---------- ruch ---------- */
  movePlayer(dt){
    const k = this.keys, sp = (this.running ? BAL.run : BAL.walk) * (this.fast ? 5 : 1);
    let dx = 0, dy = 0;
    if (k.ArrowUp || k.w) dy += 1; if (k.ArrowDown || k.s) dy -= 1;
    if (k.ArrowLeft || k.a) dx -= 1; if (k.ArrowRight || k.d) dx += 1;
    const pos = this.pos;
    if (dx || dy){
      if (this.target){ this.target = null; this.map.setTarget(null); }
      this.map.follow = true;
      const l = Math.hypot(dx, dy); this.setPos(offset(pos, dx / l * sp * dt, dy / l * sp * dt));
    } else if (this.target){
      const d = dist(pos, this.target);
      if (d < 1){ this.target = null; this.map.setTarget(null); }
      else { const [x, y] = dxy(pos, this.target), s = Math.min(d, sp * dt); this.setPos(offset(pos, x / d * s, y / d * s)); }
    }
    const moving = dx || dy || this.target;
    this.noise = Math.max(this.noise - 12 * dt, moving ? (this.running ? 70 : 18) : 4);
  }
  setPos(q){
    const p = this.player;
    if (p.pos){ const d = dist(p.pos, q); if (d < 200) p.stats.dist += d; }
    p.pos = q;
    if (this.searching && dist(q, this.searching.at) > BAL.searchRangeM + 5) this.cancelSearch('Oddaliłeś się. Przeszukiwanie przerwane.');
    this.map?.setMe(q, {camera:!this.combat?.active});
  }

  /* ---------- miejsca ---------- */
  async loadSites(p){
    if (this.fetching) return;
    this.fetching = true; this.lastFetch = p;
    const osm = await fetchOsmSites(p);
    this.sites.addAll([...(osm || []), ...wrecks(p, osm ? 8 : 22)]);
    if (!osm) toast('Brak połączenia z mapą miejsc. Szukasz wśród wraków i ruin.', true);
    this.fetching = false; this.drawSites();
  }
  drawSites(){
    const now = this.now();
    this.map?.setSites(this.sites.all.map(s => ({id:s.id, lat:s.lat, lon:s.lon, sym:SITE_KINDS[s.cat].s, cls:SITE_KINDS[s.cat].cls, empty:!siteReady(this.state, s, now)})));
  }
  drawBase(){
    const b = this.state.base;
    this.map?.setBases(b ? [{id:b.id, lat:b.lat, lon:b.lon, r:safeRadius(b)}] : []);
  }
  drawMission(){ const m = this.state.world.mission; this.map?.setMission(m && {...m, id:m.id || 'mission'}); }

  /* ---------- przeszukiwanie ---------- */
  beginSearch(kind, what){
    if (this.searching || !what) return;
    const drop = kind === 'drop', secs = drop ? BAL.dropSecs : BAL.searchSecs;
    this.searching = {kind, what, at:{lat:what.lat, lon:what.lon}, t0:this.now(), secs};
    if (drop || this.rng.chance(BAL.searchAttractChance)){
      const night = isNight(this.now());
      for (let i = 0; i < (drop ? 3 : 1); i++){
        const z = this.horde.add(around(this.pos, this.rng, 90, 160), night && this.rng.chance(.3) ? 'runner' : 'walker', this.player.stats.kills);
        z.st = 'chase'; z.tgt = this.player.id;
      }
      toast(drop ? 'Zgrzyt metalu niesie się po okolicy. Nadchodzą!' : 'Coś usłyszało hałas…', true);
    }
    this.sheets.refresh();
    const step = () => {
      const s = this.searching; if (!s) return;
      const f = (this.now() - s.t0) / (s.secs * 1000), el = $('#sProg');
      if (el) el.style.width = Math.min(100, f * 100) + '%';
      if (f < 1) return requestAnimationFrame(step);
      this.searching = null;
      this.act(drop ? {type:'openDrop'} : {type:'lootSite', site:s.what});
      this.sheets.refresh();
    };
    requestAnimationFrame(step);
  }
  cancelSearch(msg){ this.searching = null; toast(msg, true); this.sheets.refresh(); }

  /* ---------- walka ---------- */
  startFight(z){
    if (this.combat.active) return;
    this.target = null; this.map.setTarget(null); this.sheets.close();
    vib([80, 40, 120]); this.sound.groan(true);
    this.combat.start(z, this.rng);
  }
  endFight(outcome, z){
    if (outcome === 'won'){
      this.horde.remove(z.id);
      this.store.dispatch({type:'killed', zombie:z.type});
      this.noise = Math.max(this.noise, 60);
    } else if (outcome === 'fled'){
      this.horde.knockBack(z, this.pos, 30, 6);
      this.store.dispatch({type:'fled'});
      this.noise = 100;
    }
    this.map.setZeds(this.horde.zeds);
    this.save(); this.ui();
  }

  /* ---------- interfejs ---------- */
  ui(){
    const S = this.state, p = this.player; if (!p.pos) return;
    const now = this.now(), night = isNight(now), nearest = this.horde.nearest(p.pos), sheltered = inBase(S);
    const chasing = this.horde.chasing(p.id).length;
    renderHud({state:S, now, night, noise:this.noise, nearest, chasing, sheltered});
    const nd = nearest?.d ?? Infinity;
    this.sound.heartbeat(chasing && nd < 80 ? (nd < 30 ? 140 : 95) : 0);
    if (chasing && nd < 25) vib(60);
    this.drawSites();
  }
  bindInput(){
    $('#centerBtn').onclick = () => this.map.center();
    $('#runBtn').onclick = e => { this.running = !this.running; e.currentTarget.setAttribute('aria-pressed', this.running); };
    $('#fastBtn').onclick = e => { this.fast = !this.fast; e.currentTarget.setAttribute('aria-pressed', this.fast); };
    for (const b of $$('#pad [data-d]')){
      const k = b.dataset.d, on = e => { e.preventDefault(); this.keys[k] = true; }, off = () => { this.keys[k] = false; };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
    }
    for (const b of $$('[data-sheet]')) b.onclick = () => this.sheets.open(b.dataset.sheet);
    addEventListener('keydown', e => {
      if (this.combat.active && (e.key === ' ' || e.key === 'Enter')){ e.preventDefault(); this.combat.hitFirst(); return; }
      if (e.key === 'Escape') this.sheets.close();
      this.keys[e.key] = true; if (e.key === 'Shift') this.running = true;
    });
    addEventListener('keyup', e => { this.keys[e.key] = false; if (e.key === 'Shift') this.running = false; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); else { this.lastTick = performance.now(); this.sound.unlock(); } });
    addEventListener('pagehide', () => this.save());
  }
}
