/* Warstwa sieci. Gra rozmawia tylko z tym interfejsem:

   connect(player)        — dołącz do świata (np. kanału okolicy),
   sendPresence(p)        — moja pozycja i stan widoczny dla innych (co kilka sekund),
   sendAction(action)     — akcja z core/rules.js do rozstrzygnięcia / rozgłoszenia,
   on('peers', fn)        — lista innych graczy w pobliżu: [{id, name, lat, lon, hp, t}],
   on('world', fn)        — zmiany wspólnego świata (przeszukane miejsca, zrzuty, zombie),
   disconnect().

   OfflineNet spełnia ten interfejs, ale nic nie wysyła — tryb jednoosobowy.
   Adapter dla multi (np. Supabase Realtime albo własny serwer WebSocket) wystarczy
   napisać obok i podmienić w main.js. */
import {Emitter} from '../lib/util.js';

export class OfflineNet extends Emitter {
  get online(){ return false; }
  async connect(player){ this.me = player.id; }
  sendPresence(_p){}
  sendAction(_a){}
  disconnect(){}
}

/* Pomocnik dla adapterów: wyrzuca graczy, którzy dawno się nie odezwali. */
export function prunePeers(peers, now, maxAgeMs = 30e3){
  for (const [id, p] of peers) if (now - p.t > maxAgeMs) peers.delete(id);
  return peers;
}
