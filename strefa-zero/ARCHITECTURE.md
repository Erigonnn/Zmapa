# Strefa Zero — architektura

Gra jest podzielona na warstwy tak, żeby dało się z niej zrobić tryb wieloosobowy
bez przepisywania logiki. Zasada: **reguły gry nie wiedzą nic o ekranie, sieci ani zegarze.**

```
src/
  config/game-data.js   dane: przedmioty, łupy, przepisy, rozbudowa, BALANS (wszystkie liczby)
  lib/                  geo (metry, kierunki), rng (losowość z ziarnem), util
  core/                 RDZEŃ — czysty JavaScript, działa w przeglądarce i w Node
    schema.js           kształt stanu, wersja zapisu, migracje (v1 → v2)
    rules.js            akcje gracza: applyAction(stan, {type,…}, {now, rng})
    inventory.js        plecak, magazyn, losowanie łupów
    survival.js         głód, pragnienie, infekcja, leczenie, produkcja w schronieniu
    store.js            dispatch akcji → zdarzenia dla UI → sieć
  world/                ŚWIAT wspólny dla graczy
    zombies.js          symulacja zombie dla LISTY graczy i schronień, snapshot()
    sites.js            miejsca z OSM + deterministyczne wraki (te same u wszystkich)
    missions.js         zrzuty radiowe
  combat/combat.js      walka jako maszyna stanów (bez DOM)
  map/                  MapLibre: styl, ruiny, MapView (warstwy znaczników: ja, gracze, zombie…)
  platform/             GPS, dźwięk, wibracje, zapis w localStorage
  net/net.js            interfejs sieci + OfflineNet (tryb jednoosobowy)
  ui/                   HUD, arkusze, ekran walki, ekrany startu/śmierci
  game.js               klej: pętla czasu, ruch, przeszukiwanie, reakcje na zdarzenia
  main.js               składanie części (tu podmienia się sieć i zapis)
tests/                  testy rdzenia i świata: npm test
```

## Stan

Jeden obiekt JSON, podzielony według tego, kto będzie nim zarządzał w multi:

| część    | zawartość                                    | w multi należy do |
|----------|----------------------------------------------|-------------------|
| `player` | zdrowie, plecak, broń, pozycja, statystyki   | gracza (serwer weryfikuje) |
| `base`   | schronienie, poziomy rozbudowy, magazyn      | gracza / drużyny |
| `world`  | stan przeszukanych miejsc, zrzut radiowy     | serwera |
| `meta`   | tryb, czas zapisu                            | urządzenia |

Zapis ma numer wersji (`v`). Stare zapisy (`strefa-zero-v1`) są automatycznie migrowane.

## Akcje

Każda zmiana wywołana przez gracza to akcja JSON, np.:

```js
{type:'lootSite', site:{id:'n123', cat:'med', …}}
{type:'upgrade', key:'bar'}
{type:'bitten', dmg:12, infected:false}
```

`applyAction` sprawdza warunki (odległość, materiały, czy żyjesz), zmienia stan i zwraca
zdarzenia (`toast`, `base`, `mission`, `died`…). Losowość i czas przychodzą z zewnątrz
(`ctx.rng`, `ctx.now`), więc serwer może uruchomić **ten sam kod** i rozstrzygnąć wynik.

## Plan trybu wieloosobowego

1. **Obecność** — adapter sieci (np. Supabase Realtime: kanał na komórkę siatki `cellKey()`)
   rozsyła `sendPresence()` co 3 s. Inni gracze trafiają do `game.peers`, rysują się na mapie
   (`MapView.setPeers`) i **już teraz** są brani pod uwagę przez symulację zombie (`worldView()`).
2. **Wspólne łupy** — `lootSite` wysyłany na serwer; serwer pilnuje `world.sites`, więc
   przeszukany sklep jest pusty dla wszystkich. Id miejsc są wspólne (OSM + ziarno siatki).
3. **Wspólne zombie** — symulację `Horde` liczy jedna strona (serwer lub „gospodarz” komórki),
   pozostali dostają `snapshot()`.
4. **Zrzuty radiowe** — jeden zrzut dla okolicy, kto pierwszy, ten lepszy.
5. **Drużyny i schronienia** — `base.owner` → lista członków; `bases` w symulacji to już lista.

Wystarczy napisać nowy adapter obok `OfflineNet` (te same metody) i podmienić go w `main.js`.

## Uruchamianie

```
npm run serve     # http://localhost:8765
npm test          # testy (Node 20+)
```
Adres z `#debug` udostępnia w konsoli `SZ.game`, `SZ.S()`, `SZ.map()`, `SZ.zed(metry)`.
