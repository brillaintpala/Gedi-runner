/**
 * All sound is made here:
 *  - a procedural Pooram melam (chenda, valanthala, ilathalam, kombu, kuzhal) that speeds up with the run
 *  - synthesized sound effects (elephant trumpet, dung plop, vedikkettu ...)
 *  - pre-recorded Malayalam voice clips
 */
const urls = import.meta.glob('../assets/voices/*.mp3', { eager: true, import: 'default' }) as Record<string, string>;

const SA = 233.08;
const KUZHAL = [466.16, 523.25, 587.33, 698.46, 783.99, 932.33];
// 16 pulses per bar. 2 = accent, 1 = stroke, 0 = ghost
const PAT: number[][] = [
  [2, 0, 0, 2, 0, 0, 2, 0, 2, 0, 0, 2, 0, 0, 2, 1],
  [2, 0, 1, 2, 0, 1, 2, 0, 2, 0, 1, 2, 0, 1, 2, 1],
  [2, 1, 0, 2, 1, 0, 2, 0, 2, 1, 0, 2, 1, 0, 2, 2],
];
const BARS = [0, 0, 1, -1, 2, 2, 1, -2];

export class Sound {
  ctx: AudioContext | null = null;
  muted = false;
  intensity = 0;
  kalasam = false;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private vox!: GainNode;
  private bufs: Record<string, AudioBuffer> = {};
  private voices = new Map<string, AudioBuffer>();
  private timer: number | null = null;
  private nextT = 0;
  private pulse = 0;
  private busyUntil = 0;
  private windG: GainNode | null = null;
  private crowdG: GainNode | null = null;

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC: typeof AudioContext | undefined = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.72;
    this.master.connect(comp);
    this.music = ctx.createGain();
    this.music.gain.value = 0;
    this.music.connect(this.master);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.85;
    this.sfx.connect(this.master);
    this.vox = ctx.createGain();
    this.vox.gain.value = 1.35;
    this.vox.connect(this.master);
    this.makeBuffers();
    for (const [path, url] of Object.entries(urls)) {
      const id = path.split('/').pop()!.replace('.mp3', '');
      fetch(url)
        .then((r) => r.arrayBuffer())
        .then((a) => ctx.decodeAudioData(a))
        .then((b) => this.voices.set(id, b))
        .catch(() => undefined);
    }
    // ambience loops
    const mkLoop = (freq: number, q: number) => {
      const s = ctx.createBufferSource();
      s.buffer = this.bufs.noise;
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      s.connect(f);
      f.connect(g);
      g.connect(this.master);
      s.start();
      return g;
    };
    this.crowdG = mkLoop(850, 0.45);
    this.windG = mkLoop(520, 0.8);
  }

  private render(dur: number, fn: (t: number, sr: number) => number) {
    const ctx = this.ctx!;
    const n = Math.floor(ctx.sampleRate * dur);
    const b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = fn(i / ctx.sampleRate, ctx.sampleRate);
    return b;
  }

  private makeBuffers() {
    const P2 = Math.PI * 2;
    this.bufs.noise = this.render(2, () => Math.random() * 2 - 1);
    let ph = 0;
    // edanthala: the sharp, dry treble stroke of the chenda
    this.bufs.hi = this.render(0.2, (t, sr) => {
      const f = 540 + 640 * Math.exp(-t * 110);
      ph += (P2 * f) / sr;
      const body = Math.sin(ph) * Math.exp(-t * 34) + 0.5 * Math.sin(ph * 1.52) * Math.exp(-t * 48) + 0.3 * Math.sin(ph * 2.26) * Math.exp(-t * 62);
      const click = (Math.random() * 2 - 1) * Math.exp(-t * 260);
      return Math.tanh((body * 0.9 + click * 0.9) * 1.8) * 0.8;
    });
    let ph2 = 0;
    // valanthala: bass side keeping the beat
    this.bufs.lo = this.render(0.42, (t, sr) => {
      const f = 132 + 120 * Math.exp(-t * 46);
      ph2 += (P2 * f) / sr;
      const body = Math.sin(ph2) * Math.exp(-t * 13) + 0.3 * Math.sin(ph2 * 1.5) * Math.exp(-t * 24);
      return Math.tanh((body + (Math.random() * 2 - 1) * Math.exp(-t * 190) * 0.5) * 1.5) * 0.85;
    });
    const parts = [2960, 3740, 4480, 5310, 6630, 7940];
    let prev = 0;
    // ilathalam cymbals
    this.bufs.tha = this.render(0.3, (t) => {
      let s = 0;
      for (let k = 0; k < parts.length; k++) s += Math.sin(P2 * parts[k] * t + k);
      const w = Math.random() * 2 - 1;
      const hp = w - prev;
      prev = w;
      return ((s / 6) * Math.exp(-t * 22) * 0.9 + hp * 0.45 * Math.exp(-t * 55)) * 0.7;
    });
  }

  private hit(name: string, t: number, vol: number, rate = 1, pan = 0, dest: AudioNode = this.music) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.bufs[name];
    s.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = vol;
    s.connect(g);
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      p.connect(dest);
    } else g.connect(dest);
    s.start(t);
  }

  private reed(t: number, f: number, dur: number, vol: number, brass: boolean, dest: AudioNode = this.music) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = brass ? 'sawtooth' : 'square';
    o.frequency.setValueAtTime(f * (brass ? 0.93 : 1.02), t);
    o.frequency.linearRampToValueAtTime(f, t + 0.07);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = brass ? 5.5 : 7;
    const lg = ctx.createGain();
    lg.gain.value = f * (brass ? 0.006 : 0.012);
    lfo.connect(lg);
    lg.connect(o.frequency);
    const flt = ctx.createBiquadFilter();
    if (brass) {
      flt.type = 'lowpass';
      flt.Q.value = 3;
      flt.frequency.setValueAtTime(500, t);
      flt.frequency.linearRampToValueAtTime(2000, t + 0.1);
    } else {
      flt.type = 'bandpass';
      flt.Q.value = 3.5;
      flt.frequency.value = 1500;
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.04);
    g.gain.setValueAtTime(vol, t + Math.max(0.05, dur - 0.06));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(flt);
    flt.connect(g);
    g.connect(dest);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
  }

  private lead(t: number, vol: number) {
    this.hit('hi', t + Math.random() * 0.008, vol * 0.5, 0.97 + Math.random() * 0.05, -0.55);
    this.hit('hi', t + Math.random() * 0.012, vol * 0.5, 1.0 + Math.random() * 0.06, 0.55);
  }

  private playPulse(p: number, t: number, dt: number) {
    const bar = Math.floor(p / 16) % 8;
    const s = p % 16;
    const beat = dt * 4;
    if (s % 4 === 0) this.hit('tha', t, 0.62, 1);
    else if (s % 4 === 2) this.hit('tha', t, 0.3, 1.04);
    if (s === 0 || s === 8 || (bar % 2 === 1 && s === 14)) this.hit('lo', t, 0.75);
    const kind = BARS[bar];
    if (kind >= 0) {
      const v = PAT[kind][s];
      this.lead(t, v === 2 ? 1 : v === 1 ? 0.6 : 0.16);
    } else {
      // urulukkai: rolling crescendo
      const v = 0.3 + (s / 15) * 0.75;
      this.lead(t, v);
      if (kind === -2 && s >= 8) this.lead(t + dt / 2, v * 0.85);
      if (s === 8) this.reed(t, SA * 1.5, beat * 0.45, 0.13, true);
      if (s === 10) this.reed(t, SA * 1.5, beat * 0.45, 0.13, true);
      if (s === 12) this.reed(t, SA * 2, beat * 1.0, 0.16, true);
    }
    if (bar === 7 && s === 0) this.reed(t, SA, beat * 1.8, 0.14, true);
    if (bar === 0 && s === 0) this.hit('tha', t, 0.7, 0.9);
    // kuzhal melody
    if (s % 4 === 0) {
      const b = s / 4;
      const mel: Record<number, number[]> = { 1: [0, 0, 3, 3], 4: [0, 2, 3, 2], 5: [3, 4, 3, 2], 6: [3, 2, 1, 0] };
      const m = mel[bar];
      if (m && !(bar === 1 && b % 2 === 1)) this.reed(t, KUZHAL[m[b]], beat * (bar === 1 ? 1.9 : 0.92), 0.045, false);
    }
  }

  startMusic() {
    const ctx = this.ctx;
    if (!ctx) return;
    this.stopMusic(true);
    this.pulse = 0;
    this.nextT = ctx.currentTime + 0.08;
    this.music.gain.cancelScheduledValues(ctx.currentTime);
    this.music.gain.setTargetAtTime(0.5, ctx.currentTime, 0.2);
    this.crowdG?.gain.setTargetAtTime(0.05, ctx.currentTime, 0.5);
    this.timer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.nextT < ctx.currentTime) this.nextT = ctx.currentTime + 0.05;
      while (this.nextT < ctx.currentTime + 0.22) {
        const bpm = 94 + this.intensity * 44 + (this.kalasam ? 18 : 0);
        const dt = 60 / bpm / 4;
        this.playPulse(this.pulse, this.nextT, dt);
        this.nextT += dt;
        this.pulse++;
      }
    }, 50);
  }

  stopMusic(hard = false) {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx && !hard) {
      this.music.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      this.crowdG?.gain.setTargetAtTime(0.02, this.ctx.currentTime, 0.5);
    }
    this.setWind(false);
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.03);
  }
  suspend() {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }
  setWind(on: boolean) {
    if (this.ctx && this.windG) this.windG.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, 0.3);
  }

  /** Returns the delay (s) until the clip starts, or -1 if the line was dropped because someone is talking. */
  say(id: string, rate: number, maxWait = 1.5): number {
    const now = performance.now() / 1000;
    const wait = Math.max(0, this.busyUntil - now);
    if (wait > maxWait) return -1;
    const buf = this.voices.get(id);
    const dur = buf ? buf.duration / rate : 1.6;
    this.busyUntil = now + wait + dur + 0.15;
    const ctx = this.ctx;
    if (ctx && buf && ctx.state === 'running') {
      const t = ctx.currentTime + wait + 0.02;
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.playbackRate.value = rate;
      s.connect(this.vox);
      s.start(t);
      // duck the melam under the voice
      this.music.gain.setTargetAtTime(0.22, t, 0.05);
      this.music.gain.setTargetAtTime(0.5, t + dur, 0.25);
    }
    return wait;
  }

  // ---------- sound effects ----------
  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.sfx);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  private burst(dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, delay = 0, q = 1) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = this.bufs.noise;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    s.start(t, Math.random());
    s.stop(t + dur + 0.02);
  }

  dung(streak: number) {
    const steps = [0, 2, 4, 7, 9, 12, 14, 16];
    const f = 660 * Math.pow(2, steps[Math.min(streak, 7)] / 12);
    this.tone('sine', 190, 80, 0.07, 0.3);
    this.tone('triangle', f, f * 1.01, 0.12, 0.2, 0.015);
    this.tone('sine', f * 2, f * 2, 0.08, 0.07, 0.02);
  }
  jump() {
    this.tone('sine', 280, 620, 0.16, 0.16);
    this.burst(0.18, 0.12, 'bandpass', 500, 1800);
  }
  slide() {
    this.burst(0.32, 0.2, 'lowpass', 2400, 300);
  }
  lane() {
    this.burst(0.09, 0.07, 'bandpass', 900, 1600);
  }
  snip() {
    this.tone('square', 2400, 1800, 0.03, 0.1);
    this.tone('square', 3000, 2100, 0.03, 0.1, 0.07);
  }
  stumble() {
    this.tone('sine', 150, 50, 0.22, 0.5);
    this.burst(0.16, 0.3, 'lowpass', 1500, 200);
  }
  crash() {
    this.tone('sine', 120, 34, 0.45, 0.7);
    this.burst(0.35, 0.5, 'lowpass', 3000, 150);
    this.trumpet(0.12, 1);
  }
  trumpet(delay = 0, vol = 0.8, pitch = 1) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    const fs: [number, number][] = [[0, 360], [0.12, 780], [0.4, 900], [0.75, 820], [1.0, 500]];
    for (const [dt, f] of fs) {
      o.frequency.linearRampToValueAtTime(f * pitch, t + dt);
      o2.frequency.linearRampToValueAtTime(f * pitch * 1.498, t + dt);
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 31;
    const lg = ctx.createGain();
    lg.gain.value = 55;
    lfo.connect(lg);
    lg.connect(o.frequency);
    lg.connect(o2.frequency);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500;
    bp.Q.value = 1.4;
    const ws = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = i / 128 - 1;
      curve[i] = Math.tanh(x * 3);
    }
    ws.curve = curve;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.32 * vol, t + 0.06);
    g.gain.setValueAtTime(0.32 * vol, t + 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
    const g2 = ctx.createGain();
    g2.gain.value = 0.35;
    o.connect(ws);
    o2.connect(g2);
    g2.connect(ws);
    ws.connect(bp);
    bp.connect(g);
    g.connect(this.sfx);
    for (const n of [o, o2, lfo]) {
      n.start(t);
      n.stop(t + 1.1);
    }
    this.burst(0.9, 0.08 * vol, 'bandpass', 2200, 1600, delay);
  }
  powerup() {
    const ctx = this.ctx;
    if (!ctx) return;
    [0, 4, 7, 12, 16].forEach((st, i) => this.tone('triangle', 523 * Math.pow(2, st / 12), 523 * Math.pow(2, st / 12), 0.22, 0.22, i * 0.06));
    this.hit('tha', ctx.currentTime, 0.5, 1.1, 0, this.sfx);
    this.hit('tha', ctx.currentTime + 0.3, 0.6, 0.9, 0, this.sfx);
  }
  kudaPop() {
    this.burst(0.12, 0.3, 'bandpass', 700, 2600);
    this.tone('sine', 500, 1100, 0.12, 0.16);
  }
  bells() {
    [2093, 2637, 3136, 3951].forEach((f, i) => this.tone('sine', f, f, 0.5, 0.1, i * 0.045));
  }
  boardBreak() {
    this.bells();
    this.burst(0.3, 0.4, 'highpass', 2500, 800);
    this.tone('sine', 200, 60, 0.25, 0.4);
  }
  firework(vol = 0.5) {
    this.tone('sine', 95, 30, 0.6, 0.55 * vol, 0.02);
    this.burst(0.5, 0.25 * vol, 'lowpass', 1800, 200, 0.02);
    this.burst(0.7, 0.07 * vol, 'highpass', 5000, 3000, 0.2);
  }
  horn() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.reed(t, SA * 1.5, 0.16, 0.2, true, this.sfx);
    this.reed(t + 0.18, SA * 2, 0.5, 0.24, true, this.sfx);
  }
  squeak() {
    this.trumpet(0, 0.45, 1.9);
  }
}
