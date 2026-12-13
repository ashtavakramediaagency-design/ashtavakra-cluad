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
      else if (typeof data === 'number') this.targetMix = data;
      else this.configure(data);
    };
  }

  configure({ preset, mix }) {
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
    const start = this.w - Math.round(sampleRate * (this.step > 1 ? .04 : .017));
    const stop = start + Math.round(sampleRate * .014);
    let best = -2, next = start;
    for (let i = start; i < stop; i += stride) {
      let dot = 0, power = 1e-9;
      for (let j = stride; j <= 60 * stride; j += stride) {
        const x = a[(from - j) & mask], y = a[(i - j) & mask];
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

  process(inputs, outputs) {
    if (this.stopped) return false;
    const [l, r = l] = inputs[0], [left, right] = outputs[0];
    if (!l) return true;
    const f = this.fx, mask = this.echo.length - 1;
    for (let i = 0; i < l.length; i++, this.w++) {
      // Dialogue is usually centred. Keep stereo side information out of the effect.
      const mid = (l[i] + r[i]) * .5, side = (l[i] - r[i]) * .5;
      this.source[this.w & (this.source.length - 1)] = mid;
      let x = mid;
      if (this.step !== 1) {
        const lag = this.w - this.read;
        if (!this.fade && (this.step > 1 ? lag < sampleRate * .010 : lag > sampleRate * .032)) this.splice();
        x = this.sample(this.read);
        this.read += this.step;
        if (this.fade) {
          const u = this.fade-- / this.fadeLength;
          x += (this.sample(this.old) - x) * u * u * (3 - 2 * u);
          this.old += this.step;
        }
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
      this.mix += (this.targetMix - this.mix) * .01;
      x = mid + (x * (f.gain || 1) - mid) * this.mix;
      left[i] = Math.max(-1, Math.min(1, x + side));
      right[i] = Math.max(-1, Math.min(1, x - side));
    }
    return true;
  }
}
registerProcessor('studio-voice', StudioVoice);
