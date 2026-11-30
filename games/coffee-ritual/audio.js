/** Quiet, locally synthesized sounds. No recording or network is involved. */
export class CoffeeAudio {
  constructor() {
    this.enabled = false;
    this.context = null;
    this.master = null;
    this.voices = new Set();
    this.loops = new Map();
    this.noiseBuffer = null;
    this.available = true;
  }

  async unlock() {
    if (!this.enabled || !this.available) return false;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) { this.available = false; return false; }
      if (!this.context || this.context.state === 'closed') {
        this.context = new AudioContextClass();
        this.master = this.context.createGain();
        this.master.gain.value = 0.65;
        this.master.connect(this.context.destination);
        this.noiseBuffer = null;
      }
      if (this.context.state === 'suspended') await this.context.resume();
      return this.context.state === 'running';
    } catch (_) { return false; }
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
    if (!this.enabled) this.stopAll();
  }

  _ready() { return this.enabled && this.context?.state === 'running'; }

  _duration(seconds, fallback) {
    return Math.min(30, Math.max(0.1, Number(seconds) || fallback));
  }

  _envelope(source, nodes, duration, volume, delay = 0, attack = 0.02, release = 0.1) {
    if (!this._ready()) return;
    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const end = start + duration;
    const gain = ctx.createGain();
    const chain = [source, ...nodes, gain];
    for (let i = 0; i < chain.length - 1; i++) chain[i].connect(chain[i + 1]);
    gain.connect(this.master);
    attack = Math.min(attack, duration * 0.3);
    release = Math.min(release, duration * 0.45);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + attack);
    gain.gain.setValueAtTime(volume, Math.max(start + attack, end - release));
    gain.gain.linearRampToValueAtTime(0, end);
    const voice = { source, gain, chain };
    this.voices.add(voice);
    source.onended = () => {
      for (const node of chain) { try { node.disconnect(); } catch (_) {} }
      this.voices.delete(voice);
    };
    source.start(start);
    source.stop(end + 0.025);
  }

  _tone(frequency, duration, volume, type = 'sine', delay = 0, finish = frequency) {
    if (!this._ready()) return;
    const osc = this.context.createOscillator();
    const start = this.context.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, finish), start + duration);
    this._envelope(osc, [], duration, volume, delay, 0.008, Math.min(0.16, duration * 0.7));
  }

  _noise(duration, volume, frequency, type = 'bandpass', delay = 0, q = 0.7) {
    if (!this._ready()) return;
    const ctx = this.context;
    if (!this.noiseBuffer) {
      this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    this._envelope(source, [filter], duration, volume, delay, 0.045, 0.14);
  }

  click() {
    this._tone(630, 0.045, 0.06, 'sine', 0, 230);
    this._noise(0.035, 0.055, 1800, 'highpass');
  }

  radioOn() {
    this._tone(440, 0.28, 0.14, 'triangle');
    this._tone(660, 0.34, 0.10, 'sine', 0.15);
  }

  power() {
    this.click();
    this._tone(330, 0.22, 0.035, 'sine', 0.08, 440);
    this._tone(660, 0.2, 0.019, 'sine', 0.2);
  }

  grind(seconds = 3) {
    const duration = this._duration(seconds, 3);
    this._noise(duration, 0.12, 760, 'bandpass', 0, 0.8);
    this._noise(duration, 0.032, 2200, 'highpass');
    this._tone(92, duration, 0.027, 'sawtooth', 0, 88);
    this._tone(181, duration, 0.012, 'sine', 0, 178);
  }

  pour(seconds = 6) {
    const duration = this._duration(seconds, 6);
    this._tone(51, duration, 0.028, 'triangle', 0, 49);
    this._noise(duration, 0.045, 210, 'lowpass');
    this._noise(duration, 0.052, 1200, 'bandpass', 0, 0.45);
    const drops = Math.min(36, Math.floor(duration * 4));
    for (let i = 0; i < drops; i++) {
      const at = Math.min(duration - 0.1, 0.13 + i * duration / drops);
      this._tone(720 + (i % 5) * 103, 0.075, 0.009, 'sine', at, 280 + (i % 3) * 48);
    }
  }

  tamp() {
    this._tone(104, 0.14, 0.08, 'sine', 0, 46);
    this._noise(0.115, 0.065, 430, 'lowpass');
    this._tone(660, 0.07, 0.015, 'sine', 0.03, 520);
  }

  lock() {
    this._noise(0.24, 0.055, 940, 'bandpass');
    this._tone(620, 0.08, 0.043, 'triangle', 0.2, 460);
    this._noise(0.04, 0.05, 1800, 'highpass', 0.22);
  }

  success() {
    [523.25, 659.25, 783.99].forEach((frequency, i) => {
      this._tone(frequency, 0.6, 0.028, 'sine', i * 0.14);
      this._tone(frequency * 2, 0.35, 0.005, 'sine', i * 0.14);
    });
  }

  /** Continuous, quiet machinery; explicitly stopped by the matching physical control. */
  startLoop(kind) {
    if (!this._ready() || !['grind','pour','steam'].includes(kind)) return false;
    if (this.loops.has(kind)) return true;
    const ctx=this.context, now=ctx.currentTime;
    if (!this.noiseBuffer) {
      this.noiseBuffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
      const data=this.noiseBuffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    }
    const noise=ctx.createBufferSource();noise.buffer=this.noiseBuffer;noise.loop=true;
    const filter=ctx.createBiquadFilter();filter.type=kind==='steam'?'highpass':'bandpass';filter.frequency.value=kind==='steam'?2100:kind==='grind'?850:1150;filter.Q.value=kind==='grind'?.8:.45;
    const noiseGain=ctx.createGain();noiseGain.gain.setValueAtTime(0,now);noiseGain.gain.linearRampToValueAtTime(kind==='steam'?.027:kind==='grind'?.04:.025,now+.12);
    noise.connect(filter);filter.connect(noiseGain);noiseGain.connect(this.master);
    const motor=ctx.createOscillator();motor.type=kind==='grind'?'sawtooth':'triangle';motor.frequency.value=kind==='grind'?91:51;
    const motorFilter=ctx.createBiquadFilter();motorFilter.type='lowpass';motorFilter.frequency.value=kind==='grind'?370:170;
    const motorGain=ctx.createGain();motorGain.gain.setValueAtTime(0,now);motorGain.gain.linearRampToValueAtTime(kind==='steam'?0:kind==='grind'?.016:.012,now+.12);
    motor.connect(motorFilter);motorFilter.connect(motorGain);motorGain.connect(this.master);
    const nodes=[noise,filter,noiseGain,motor,motorFilter,motorGain];
    const voice={sources:[noise,motor],gains:[noiseGain,motorGain],nodes};
    noise.onended=()=>{for(const node of nodes){try{node.disconnect();}catch(_){}}};
    this.loops.set(kind,voice);noise.start(now);motor.start(now);
    return true;
  }

  stopLoop(kind) {
    const voice=this.loops.get(kind);if(!voice)return;
    this.loops.delete(kind);
    const now=this.context?.currentTime||0;
    for(const gain of voice.gains){try{gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(gain.gain.value,now);gain.gain.linearRampToValueAtTime(0,now+.12);}catch(_){}}
    for(const source of voice.sources){try{source.stop(now+.13);}catch(_){}}
  }

  stopAll() {
    for(const kind of [...this.loops.keys()])this.stopLoop(kind);
    if (!this.context) return;
    const now = this.context.currentTime;
    for (const voice of this.voices) {
      try {
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
        voice.gain.gain.linearRampToValueAtTime(0, now + 0.025);
        voice.source.stop(now + 0.035);
      } catch (_) {}
    }
  }
}
