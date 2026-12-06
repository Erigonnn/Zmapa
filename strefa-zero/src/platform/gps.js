/* GPS z filtrem: odrzuca niedokładne odczyty i drżenie w miejscu, wykrywa jazdę pojazdem.
   W budynku GPS potrafi skakać o dziesiątki metrów, więc pojedynczy skok nie zatrzymuje gry. */
import {BAL} from '../config/game-data.js';
import {dist} from '../lib/geo.js';

export class Gps {
  /* onPos(p, speed), onPause(bool), onLost() */
  constructor({onPos, onPause, onLost}){
    Object.assign(this, {onPos, onPause, onLost});
    this.speed = 0; this.last = null; this.paused = false; this.fast = 0; this.slow = 0; this.cur = null;
  }
  start(){
    const G = BAL.gps;
    return new Promise((res, rej) => {
      if (!('geolocation' in navigator)) return rej(new Error('Ta przeglądarka nie obsługuje GPS.'));
      let first = true;
      this.watch = navigator.geolocation.watchPosition(g => {
        const p = {lat:g.coords.latitude, lon:g.coords.longitude}, acc = g.coords.accuracy, t = g.timestamp;
        const good = acc <= G.goodAcc;
        let sp = good && g.coords.speed != null && !isNaN(g.coords.speed) ? g.coords.speed : null;
        if (sp == null && good && this.last && this.last.acc <= G.goodAcc){ const s = (t - this.last.t) / 1000; sp = s >= 3 ? dist(this.last, p) / s : null; }
        if (sp != null) this.speed = sp; else if (!good) this.speed = 0;
        if (this.speed > G.vehicleSpeed){ this.fast++; this.slow = 0; } else { this.slow++; this.fast = 0; }
        if (!this.paused && this.fast >= G.vehicleHits){ this.paused = true; this.onPause(true); }
        if (this.paused && this.slow >= G.resumeHits){ this.paused = false; this.onPause(false); }
        if (first){ first = false; this.last = {...p, t, acc}; this.cur = p; res(p); return; }
        if (acc > G.maxAcc) return;
        if (this.cur && dist(this.cur, p) < Math.max(4, acc * .6)) return;
        this.last = {...p, t, acc}; this.cur = p; this.onPos(p, this.speed);
      }, e => {
        if (first) rej(new Error(e.code === 1 ? 'Brak zgody na lokalizację. Zezwól w ustawieniach przeglądarki albo wybierz tryb testowy.' : 'Nie udało się ustalić pozycji. Wyjdź na otwarty teren i spróbuj ponownie.'));
        else this.onLost();
      }, {enableHighAccuracy:true, maximumAge:2000, timeout:20000});
    });
  }
  stop(){ if (this.watch != null) navigator.geolocation.clearWatch(this.watch); }
}
