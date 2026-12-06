/* Efekty urządzenia: wibracje, czerwony błysk przy ranie, blokada wygaszania ekranu. */
export const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch(e){} };
export function hurtFx(){ document.body.classList.add('hurt'); vib(150); setTimeout(() => document.body.classList.remove('hurt'), 500); }
export async function keepAwake(){ try { await navigator.wakeLock?.request('screen'); } catch(e){} }
