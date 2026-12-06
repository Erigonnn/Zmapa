/* Dźwięk z WebAudio: bicie serca i jęki zombie, generowane w locie (bez plików). */
const rnd = (a, b) => a + Math.random() * (b - a);

export class Sound {
  constructor(){ this.ctx = null; this.rate = 0; this.acc = 0; this.lastGroan = 0; }
  unlock(){
    try { this.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); } catch(e){ return; }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (!this.timer) this.timer = setInterval(() => this.beat(), 100);
  }
  get ok(){ return this.ctx && this.ctx.state === 'running'; }
  heartbeat(rate){ this.rate = rate; }
  beat(){
    if (!this.ok || !this.rate) return;
    this.acc += .1;
    if (this.acc >= 60 / this.rate){ this.acc = 0; const t = this.ctx.currentTime; this.thump(t, 70, .5); this.thump(t + .14, 60, .35); }
  }
  thump(t, f, v){
    const a = this.ctx, o = a.createOscillator(), g = a.createGain();
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(30, t + .15);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .18);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + .2);
  }
  groan(force){
    if (!this.ok || (!force && Date.now() - this.lastGroan < 4000)) return;
    this.lastGroan = Date.now();
    const a = this.ctx, t = a.currentTime, len = rnd(.9, 1.6), buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .5;
    const src = a.createBufferSource(), f = a.createBiquadFilter(), o = a.createOscillator(), og = a.createGain(), g = a.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.Q.value = 6;
    f.frequency.setValueAtTime(rnd(300, 500), t); f.frequency.linearRampToValueAtTime(rnd(150, 250), t + len);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(rnd(70, 95), t); o.frequency.linearRampToValueAtTime(rnd(45, 60), t + len); og.gain.value = .08;
    g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(force ? .5 : .25, t + .2); g.gain.linearRampToValueAtTime(.001, t + len);
    src.connect(f).connect(g); o.connect(og).connect(g); g.connect(a.destination); src.start(t); o.start(t); o.stop(t + len);
  }
}
