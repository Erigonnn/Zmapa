/* Dane gry: przedmioty, łupy, przepisy, rozbudowa i balans.
   Same dane, bez logiki — ten plik może wczytać zarówno przeglądarka, jak i przyszły serwer. */

export const ITEMS = {
  konserwa:   {n:'Konserwa', w:.5, food:35, d:'Fasola w sosie. Termin minął, ale kto by liczył.'},
  baton:      {n:'Baton energetyczny', w:.1, food:15},
  woda:       {n:'Butelka wody', w:1, water:40},
  napoj:      {n:'Napój izotoniczny', w:.6, water:25, food:5},
  warzywa:    {n:'Warzywa z ogródka', w:.5, food:22, water:6},
  bandaz:     {n:'Bandaż', w:.1, heal:15},
  apteczka:   {n:'Apteczka', w:1, heal:45},
  antybiotyki:{n:'Antybiotyki', w:.1, cure:60, d:'Spowalniają infekcję. Nie leczą ugryzień w całości.'},
  szmaty:     {n:'Szmaty', w:.2, mat:true},
  deski:      {n:'Deski', w:2, mat:true},
  gwozdzie:   {n:'Gwoździe', w:.2, mat:true},
  zlom:       {n:'Złom', w:1.5, mat:true},
  tasma:      {n:'Taśma klejąca', w:.2, mat:true},
  elektronika:{n:'Elektronika', w:.4, mat:true},
  baterie:    {n:'Baterie', w:.1, mat:true},
  nasiona:    {n:'Nasiona', w:.05, mat:true},
  paliwo:     {n:'Kanister paliwa', w:3, mat:true},
  noz:        {n:'Nóż kuchenny', w:.3, wep:{dmg:1, zone:.15, dur:25}},
  kij:        {n:'Kij z gwoździami', w:1.5, wep:{dmg:2, zone:.17, dur:14}},
  lom:        {n:'Łom', w:2, wep:{dmg:2, zone:.19, dur:45}},
  maczeta:    {n:'Maczeta', w:1, wep:{dmg:2, zone:.24, dur:35}},
  siekiera:   {n:'Siekiera strażacka', w:2.2, wep:{dmg:3, zone:.19, dur:40}},
  kurtka:     {n:'Skórzana kurtka', w:2, arm:{v:.25, dur:20}},
  kamizelka:  {n:'Kamizelka taktyczna', w:3, arm:{v:.45, dur:35}},
};
export const FISTS = {dmg:1, zone:.11};

/* Tabele łupów: [id przedmiotu, waga losowania, maks. sztuk w jednym przeszukaniu] */
export const LOOT = {
  food: [['konserwa',5,3],['baton',5,3],['woda',6,2],['napoj',4,2],['szmaty',2,2],['baterie',2,2],['noz',1,1]],
  med:  [['bandaz',6,3],['apteczka',3,1],['antybiotyki',3,2],['woda',2,1],['szmaty',3,2]],
  tools:[['deski',5,3],['gwozdzie',5,3],['zlom',4,2],['tasma',4,2],['lom',2,1],['siekiera',1,1],['nasiona',2,2]],
  fuel: [['paliwo',3,1],['napoj',4,2],['baton',4,2],['tasma',2,1],['zlom',2,1],['baterie',2,2]],
  mil:  [['kamizelka',2,1],['maczeta',3,1],['apteczka',4,1],['antybiotyki',3,2],['konserwa',4,3],['baterie',3,3],['elektronika',3,2]],
  mix:  [['szmaty',4,3],['elektronika',3,1],['baterie',3,2],['konserwa',3,1],['woda',3,1],['kurtka',1,1],['deski',3,2],['zlom',3,1]],
  wreck:[['zlom',5,2],['paliwo',2,1],['elektronika',3,1],['szmaty',3,2],['woda',2,1],['tasma',2,1],['baton',2,1]],
};

/* Rodzaje miejsc z łupami. respawnMin: po ilu minutach miejsce znów ma łupy. */
export const SITE_KINDS = {
  food: {l:'Sklep spożywczy', s:'S', cls:'', rolls:3, respawnMin:45},
  med:  {l:'Apteka / przychodnia', s:'+', cls:'med', rolls:3, respawnMin:45},
  tools:{l:'Market budowlany', s:'T', cls:'', rolls:3, respawnMin:45},
  fuel: {l:'Stacja paliw', s:'P', cls:'', rolls:3, respawnMin:45},
  mil:  {l:'Posterunek służb', s:'!', cls:'mil', rolls:3, respawnMin:45},
  mix:  {l:'Sklep', s:'?', cls:'', rolls:3, respawnMin:45},
  wreck:{l:'Porzucone auto', s:'A', cls:'', rolls:2, respawnMin:90},
};

export const RECIPES = [
  {id:'bandaz', n:'Bandaż', need:{szmaty:2}},
  {id:'kij', n:'Kij z gwoździami', need:{deski:1, gwozdzie:2}},
  {id:'maczeta', n:'Maczeta', need:{zlom:3, tasma:1}, workshop:true},
  {id:'pancerz', n:'Prowizoryczny pancerz', need:{szmaty:3, tasma:2, zlom:1}, workshop:true, gives:'kurtka'},
];

/* Rozbudowa schronienia. Koszt poziomu l (od 0) = base + per * l. */
export const UPGRADES = {
  bar:   {n:'Barykady', max:3, cost:{deski:[2, 2], gwozdzie:[2, 1]}},
  tank:  {n:'Zbiornik na deszczówkę', max:1, cost:{zlom:[3, 0], deski:[2, 0], tasma:[1, 0]}},
  garden:{n:'Ogródek', max:1, cost:{nasiona:[2, 0], deski:[2, 0]}},
  shop:  {n:'Warsztat', max:1, cost:{zlom:[4, 0], deski:[3, 0], gwozdzie:[2, 0]}},
  radio: {n:'Radiostacja', max:1, cost:{elektronika:[2, 0], baterie:[2, 0], zlom:[1, 0]}},
};
export const upgradeCost = (key, level) => Object.fromEntries(Object.entries(UPGRADES[key].cost).map(([k, [b, p]]) => [k, b + p * level]));

/* Produkcja w schronieniu: co ile minut i ile maksymalnie leży w magazynie. */
export const PRODUCTION = {
  tank:  {item:'woda', everyMin:90, max:8},
  garden:{item:'warzywa', everyMin:120, max:6},
};

export const MISSION_KINDS = [
  ['Zrzut zaopatrzenia', 'Trzaski w eterze… „…zrzut… powtarzam, zrzut…”'],
  ['Skrytka ocalałego', 'Nagranie na pętli: „Zostawiłem zapasy. Mnie już nie będzie”.'],
  ['Rozbity konwój', 'Wojskowy kod, a potem cisza. Ciężarówka mogła przetrwać.'],
];

/* Balans. Wszystkie liczby, które kiedyś trzeba będzie stroić, są tutaj. */
export const BAL = {
  capacityKg: 25,
  // przetrwanie: po ilu godzinach pasek spada od 100 do 0
  foodHours: 5, waterHours: 3.5, infectionHours: 6,
  starveHpPerHour: 12, thirstHpPerHour: 18, infectionHpPerHour: 10,
  baseHealPerHour: 25, idleHealPerHour: 4,
  offlineMaxHours: 10, offlineMinHp: 5,
  // schronienie
  safeRadius: lvl => 30 + lvl * 12,
  // przeszukiwanie
  searchRangeM: 40, searchSecs: 5, dropRangeM: 30, dropSecs: 8, searchAttractChance: .5,
  // zombie
  zombieCount: {day:6, night:11, perKills:15, maxExtra:6},
  zombieSpawnMin: 170, zombieSpawnMax: 450, zombieDespawn: 750,
  detect: {day:55, night:90, noiseDay:1.6, noiseNight:2.2},
  speed: {wander:.3, walkerDay:.95, walkerNight:1.25, runner:2.4},
  runnerNightChance: .15,
  engageM: 9,
  // walka
  combat: {biteEveryWalker:2.8, biteEveryRunner:2.0, enrage:.94, minBite:1.5, hitPushback:.75, missPenalty:.35,
    biteDmg:[10, 17], infectChance:.25, fleeWalker:.5, fleeRunner:.3, spotGap:[.55, .95], maxSpots:2,
    headChance:.25, dropChance:.35},
  // misje radiowe
  mission: {firstAfterMin:2, expireMin:90, cooldownMin:45, cooldownRadioMin:20, dist:[300, 800], distRadio:[450, 1100]},
  // ruch w trybie testowym (m/s)
  walk: 1.4, run: 3.2,
  // GPS
  gps: {goodAcc:30, maxAcc:60, vehicleSpeed:7, vehicleHits:4, resumeHits:2},
};

export const isNight = t => { const h = new Date(t).getHours(); return h >= 21 || h < 5; };
