/* Punkt wejścia: składa grę z wymiennych części. Tu podmienia się sieć (OfflineNet → adapter multi)
   albo zapis (localStorage → serwer). */
import {Game} from './game.js';
import {LocalStorageSave} from './platform/storage.js';
import {Sound} from './platform/audio.js';
import {OfflineNet} from './net/net.js';
import {showSavedGame} from './ui/screens.js';
import {$} from './ui/dom.js';

const storage = new LocalStorageSave();
const game = new Game({storage, net:new OfflineNet(), sound:new Sound()});

$('#gpsBtn').onclick = () => game.begin('gps');
$('#testBtn').onclick = () => game.begin('test');
$('#againBtn').onclick = () => game.reset();
showSavedGame(storage.load(), Date.now());
