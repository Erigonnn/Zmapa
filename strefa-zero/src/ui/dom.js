export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
let toastT;
export function toast(m, bad){
  const el = $('#toast'); el.textContent = m; el.className = 'on' + (bad ? ' bad' : '');
  clearTimeout(toastT); toastT = setTimeout(() => el.className = '', 3600);
}
/* Krótka animacja przez zdjęcie i ponowne dodanie klasy. */
export function replay(el, cls){ el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
export const hhmm = t => new Date(t).toLocaleTimeString('pl-PL', {hour:'2-digit', minute:'2-digit'});
export const dayOf = (p, now) => Math.floor((now - p.createdAt) / 864e5) + 1;
