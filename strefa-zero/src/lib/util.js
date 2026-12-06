export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
export const uid = (p = '') => p + (globalThis.crypto?.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
export const HOUR = 3600, MIN = 60e3, DAY = 864e5;
/* Prosty emiter zdarzeń. */
export class Emitter {
  constructor(){ this.h = {}; }
  on(ev, fn){ (this.h[ev] ||= new Set()).add(fn); return () => this.h[ev].delete(fn); }
  emit(ev, data){ for (const fn of this.h[ev] || []) fn(data); }
}
