/**
 * Sound, made in the browser with Web Audio: no audio files.
 *
 *  - tick():    the film advancing a frame (a short mechanical click and rasp)
 *  - shutter(): a leaf-shutter press, two quick clicks
 *  - step():    a soft footstep as she walks
 *  - hover():   a very faint tick when pointing at something you can press
 *  - motion(v): a soft projector whir that rises with scrolling speed
 *
 * Off until the visitor turns it on; the choice is remembered. Browsers only
 * allow audio after a gesture, so a remembered "on" starts at the first click or key.
 */
const KEY = 'anvi-sound';

export class Sound {
  on = false;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private whir!: GainNode;
  private noise!: AudioBuffer;
  private lastHover = 0;
  onChange: (on: boolean) => void = () => {};

  constructor() {
    let saved = false;
    try { saved = localStorage.getItem(KEY) === '1'; } catch { /* private mode */ }
    if (saved) {
      this.on = true; // shown as on; audio starts at the first gesture
      const wake = () => { if (this.on) this.start(); };
      addEventListener('pointerdown', wake, { once: true });
      addEventListener('keydown', wake, { once: true });
    }
  }

  toggle(): void {
    this.set(!this.on);
  }

  set(on: boolean): void {
    this.on = on;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* ignore */ }
    if (on) this.start();
    else if (this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    this.onChange(on);
  }

  private start(): void {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(ctx.destination);

      // one second of noise, reused by everything
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      let b = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        b = (b + 0.02 * w) / 1.02; // brown-ish, for the whir
        d[i] = i % 2 ? w : b * 3.5;
      }

      // projector whir: low, filtered, with a 24 fps flutter
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 520;
      this.whir = ctx.createGain();
      this.whir.gain.value = 0.012;
      const flutter = ctx.createOscillator();
      flutter.frequency.value = 24;
      const depth = ctx.createGain();
      depth.gain.value = 0.006;
      flutter.connect(depth).connect(this.whir.gain);
      src.connect(lp).connect(this.whir).connect(this.master);
      src.start();
      flutter.start();
    }
    void this.ctx.resume();
    this.master.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.08);
  }

  private get live(): AudioContext | null {
    return this.on && this.ctx && this.ctx.state === 'running' ? this.ctx : null;
  }

  /** a short filtered noise burst */
  private burst(at: number, dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'bandpass'): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(at, Math.random() * 0.8, dur + 0.02);
  }

  /** a damped low thump */
  private thump(at: number, freq: number, gain: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(freq, at);
    o.frequency.exponentialRampToValueAtTime(freq * 0.5, at + 0.05);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
    o.connect(g).connect(this.master);
    o.start(at);
    o.stop(at + 0.08);
  }

  tick(): void {
    const ctx = this.live;
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    this.burst(t, 0.035, 2600, 1.4, 0.22);
    this.thump(t, 140, 0.12);
    this.burst(t + 0.045, 0.06, 1200, 0.8, 0.06); // the rasp of the film settling
  }

  /** a soft footstep */
  step(): void {
    const ctx = this.live;
    if (!ctx) return;
    const t = ctx.currentTime + 0.002;
    this.burst(t, 0.03, 700 + Math.random() * 250, 0.9, 0.05);
    this.thump(t, 95, 0.035);
  }

  shutter(): void {
    const ctx = this.live;
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    this.burst(t, 0.03, 3200, 1.2, 0.28, 'highpass');
    this.thump(t, 220, 0.1);
    this.burst(t + 0.07, 0.035, 2200, 1.2, 0.2, 'highpass');
  }

  hover(): void {
    const ctx = this.live;
    if (!ctx) return;
    const now = performance.now();
    if (now - this.lastHover < 70) return;
    this.lastHover = now;
    this.burst(ctx.currentTime + 0.002, 0.012, 4200, 2, 0.035);
  }

  /** v: 0 (still) … 1 (fast scroll) */
  motion(v: number): void {
    const ctx = this.live;
    if (!ctx) return;
    this.whir.gain.setTargetAtTime(0.012 + Math.min(1, v) * 0.05, ctx.currentTime, 0.12);
  }
}
