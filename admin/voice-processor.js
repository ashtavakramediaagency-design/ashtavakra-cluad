// Real-time dialogue effects. One processor per sounding clip, shared by monitoring and recording.
class StudioVoice extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.source = new Float32Array(2 ** Math.ceil(Math.log2(sampleRate * .08)));
    this.echo = new Float32Array(2 ** Math.ceil(Math.log2(sampleRate * .6)));
    this.fadeLength = Math.round(sampleRate * .007);
    this.stride = Math.max(1, Math.round(sampleRate / 12000));
    this.configure(processorOptions);
    this.port.onmessage = ({ data }) => {
      if (data === 'stop') this.stopped = true;
      else if (typeof data === 'number') {
        if (this.pending) this.pending.mix = data;
        else this.targetMix = data;
      } else if (data.preset) {
        // Ramp back to the dry clip before resetting the pitch and filter state.
        this.pending = data;
        this.targetMix = 0;
      } else if (this.pending) {
        this.pending.mix = data.mix;
        this.pending.clarity = data.clarity;
      } else {
        this.targetMix = data.mix;
        this.targetClarity = data.clarity;
      }
    };
  }

  configure({ preset, mix, clarity = .8 }) {
    this.fx = preset;
    this.targetMix = mix;
    this.mix = 0;
    this.step = 2 ** (preset.pitch / 12);
    this.w = 0;
    this.read = this.step > 1 ? -Math.round(sampleRate * .033) : 0;
    this.fade = 0;
    this.phase = 0;
    this.low = this.high = this.body = 0;
    const coefficient = hz => 1 - Math.exp(-2 * Math.PI * hz / sampleRate);
    this.hiCut = coefficient(preset.high || 15500);
    this.loCut = coefficient(preset.low || 60);
    this.bass = coefficient(260);
    this.tap = Math.round((preset.delay || 0) * sampleRate);
    this.source.fill(0);
    this.echo.fill(0);
    if (preset.crossover) {
      this.clarity = this.targetClarity = clarity;
      this.rumble = this.chest = this.low1 = this.low2 = this.air1 = this.air2 = 0;
      this.level = this.reflection = 0;
      this.hp = coefficient(45);
      this.bass = coefficient(185);
      this.cut = coefficient(preset.crossover);
      this.split = coefficient(preset.crossover * .62);
      this.attack = coefficient(40);
      this.release = coefficient(1.6);
      this.slew = coefficient(12);
      this.lag = Math.round(.026 * sampleRate);
      this.early = Math.round(.013 * preset.space * sampleRate);
      this.late = Math.round(.031 * preset.space * sampleRate);
      this.roomCut = coefficient(1000);
      this.phaseStep = 2 * Math.PI * (18 + 55 * preset.growl) / sampleRate;
    }
  }

  sample(at) {
    const i = Math.floor(at), a = this.source, mask = a.length - 1;
    return a[i & mask] + (a[(i + 1) & mask] - a[i & mask]) * (at - i);
  }

  // Match the waveform over the previous 5 ms before crossing to a new grain.
  // The read head runs at the desired pitch while the write head stays at video speed.
  splice() {
    const a = this.source, mask = a.length - 1, stride = this.stride;
    const from = Math.round(this.read);
    const speech = !!this.fx.crossover;
    const start = this.w - Math.round(sampleRate * (speech ? .018 : this.step > 1 ? .04 : .017));
    const stop = start + Math.round(sampleRate * (speech ? .011 : .014));
    let best = -2, next = start;
    for (let i = start; i < stop; i += stride) {
      let dot = 0, power = 1e-9;
      for (let j = stride; j <= 60 * stride; j += stride) {
        // For downward shifts the overlap is already buffered. Match the samples
        // we will actually crossfade instead of the preceding syllable.
        const offset = speech ? j : -j;
        const x = a[(from + offset) & mask], y = a[(i + offset) & mask];
        dot += x * y;
        power += x * x + y * y;
      }
      const score = 2 * dot / power;
      if (score > best) { best = score; next = i; }
    }
    this.old = this.read;
    this.read = next;
    this.fade = this.fadeLength;
  }

  shifted() {
    let x = this.sample(this.read);
    this.read += this.step;
    if (this.fade) {
      const u = this.fade-- / this.fadeLength;
      x += (this.sample(this.old) - x) * u * u * (3 - 2 * u);
      this.old += this.step;
    }
    return x;
  }

  dialogue(mid, f, mask) {
    this.clarity += (this.targetClarity - this.clarity) * this.slew;
    const clarity = this.clarity;
    // High-pass the untouched speech twice. Even at full effect, the listener
    // hears the real consonants and transients, without pitch splices or echoes.
    this.rumble += this.hp * (mid - this.rumble);
    const clean = mid - this.rumble;
    const split = Math.min(.9, this.split * (1.74 - 1.12 * clarity));
    this.air1 += split * (clean - this.air1);
    const hi = clean - this.air1;
    this.air2 += split * (hi - this.air2);
    const articulation = (hi - this.air2) / (1 - split);

    // Pitch only the body of the voice. Band-limit before resampling.
    const cutoff = this.cut * (1.4 - .72 * clarity);
    this.low1 += cutoff * (clean - this.low1);
    this.low2 += cutoff * (this.low1 - this.low2);
    this.source[this.w & (this.source.length - 1)] = this.low2;
    if (!this.fade && this.w - this.read > this.lag) this.splice();
    let body = this.shifted();
    this.chest += this.bass * (body - this.chest);
    body += this.chest * f.bass;
    // Blend harmonics in parallel rather than distorting the entire recording.
    body += f.grit * (Math.tanh(body * 4) * .42 - body);
    this.phase += this.phaseStep;
    if (this.phase > Math.PI * 2) this.phase -= Math.PI * 2;
    body *= 1 + f.growl * Math.sin(this.phase);
    this.reflection += this.roomCut * (body - this.reflection);
    this.echo[this.w & mask] = this.reflection;
    const room = this.echo[(this.w - this.early) & mask] * .65 + this.echo[(this.w - this.late) & mask] * .35;
    const dark = body + f.room * room * (1.4 - clarity);
    const tone = dark * (1.12 - .37 * clarity) + articulation * f.air * (.85 + .22 * clarity);
    // Short attack, slower release and a soft knee for loud syllables.
    const peak = Math.abs(tone);
    this.level += (peak - this.level) * (peak > this.level ? this.attack : this.release);
    const balanced = tone / (1 + Math.max(0, this.level - .32) * .9);
    const excess = Math.abs(balanced) - .75;
    return excess <= 0 ? balanced : Math.sign(balanced) * (.75 + .22 * Math.tanh(excess / .22));
  }

  process(inputs, outputs) {
    if (this.stopped) return false;
    const [l, r = l] = inputs[0], [left, right] = outputs[0];
    if (!l) return true;
    if (this.pending && this.mix < .001) {
      this.configure(this.pending);
      this.pending = null;
    }
    const f = this.fx, mask = this.echo.length - 1;
    for (let i = 0; i < l.length; i++, this.w++) {
      // Dialogue is usually centred. Keep stereo side information out of the effect.
      const mid = (l[i] + r[i]) * .5, side = (l[i] - r[i]) * .5;
      const x = f.crossover ? this.dialogue(mid, f, mask) : this.legacy(mid, f, mask);
      this.mix += (this.targetMix - this.mix) * .01;
      const wet = mid + (x * (f.gain || 1) - mid) * this.mix;
      left[i] = Math.max(-1, Math.min(1, wet + side));
      right[i] = Math.max(-1, Math.min(1, wet - side));
    }
    return true;
  }

  legacy(mid, f, mask) {
    this.source[this.w & (this.source.length - 1)] = mid;
    let x = mid;
    if (this.step !== 1) {
      const lag = this.w - this.read;
      if (!this.fade && (this.step > 1 ? lag < sampleRate * .010 : lag > sampleRate * .032)) this.splice();
      x = this.shifted();
    }
    this.low += this.loCut * (x - this.low);
    this.high += this.hiCut * (x - this.low - this.high);
    this.body += this.bass * (this.high - this.body);
    x = this.high + this.body * (f.body || 0);
    if (f.drive) x = Math.tanh(x * f.drive) / Math.sqrt(f.drive);
    if (f.rate) {
      this.phase += f.rate / sampleRate;
      if (this.phase >= 1) this.phase -= 1;
      const wave = Math.sin(this.phase * 2 * Math.PI);
      x *= f.ring ? 1 - f.ring + f.ring * wave : 1 - f.depth * (.5 - .5 * wave);
    }
    if (f.steps) x = Math.round(x * f.steps) / f.steps;
    if (this.tap) {
      const delayed = this.echo[(this.w - this.tap) & mask];
      this.echo[this.w & mask] = x + delayed * .27;
      x = (x + delayed * f.echo) / (1 + f.echo * .5);
    }
    return x;
  }
}
registerProcessor('studio-voice', StudioVoice);
