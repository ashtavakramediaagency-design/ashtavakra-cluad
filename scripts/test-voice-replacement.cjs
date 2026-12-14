// Run with node scripts/test-voice-replacement.cjs. No microphone or browser required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

for (const sampleRate of [44100, 48000]) {
  let Processor;
  const context = vm.createContext({
    sampleRate, Math, Float32Array,
    AudioWorkletProcessor: class { constructor() { this.port = {}; } },
    registerProcessor: (_, ctor) => { Processor = ctor; },
  });
  for (const file of ['voice-effects.js', 'voice-processor.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../admin', file), 'utf8'), context);
  }
  const fx = vm.runInContext('VoiceEffects', context);
  function amplitude(signal, hz) {
    let x = 0, y = 0;
    for (let i = 0; i < signal.length; i++) {
      const angle = 2 * Math.PI * i * hz / sampleRate;
      x += signal[i] * Math.cos(angle);
      y += signal[i] * Math.sin(angle);
    }
    return Math.hypot(x, y) * 2 / signal.length;
  }

  assert.equal(Object.keys(fx.groups['Dark voices']).length, 10);
  assert.equal(Object.keys(fx.groups['Demon pack']).length, 6);
  const ids = Object.values(fx.groups).flatMap(Object.keys);
  const node = new Processor({ processorOptions: { preset: fx.presetFor({ voicePreset: 'robot' }), mix: 1 } });
  const pitches = new Set();
  for (const id of ids) {
    const clip = { voicePreset: id, voiceMix: 0 };
    const preset = fx.presetFor(clip);
    assert.equal(preset.replace, true, id);
    assert(fx.active(clip));
    // Switching a playing original to a replacement must disconnect it even before the worklet loads.
    const edge = { comp: { connect() {}, disconnect() {} }, direct: false };
    fx.sync(edge, {}, true);
    assert.equal(edge.direct, true);
    fx.sync(edge, clip, true);
    assert.equal(edge.direct, false);

    // Test both the fundamental and the former unshifted articulation band.
    for (const hz of [220, 2100]) {
      const left = new Float32Array(128), right = left.slice(), a = left.slice(), b = left.slice();
      const signal = new Float32Array(sampleRate);
      node.port.onmessage({ data: { preset, mix: 0, clarity: 1 } });
      for (let offset = 0; offset < sampleRate; offset += left.length) {
        for (let i = 0; i < left.length; i++) {
          left[i] = .3 * Math.cos(2 * Math.PI * hz * (i + offset) / sampleRate);
          right[i] = left[i] * .15;
        }
        node.process([[left, right]], [[a, b]]);
        assert.deepEqual(a, b, 'An unprocessed stereo side escaped');
        if (offset === 0) assert(a.every(v => v === 0), 'Original leaked at startup');
        signal.set(a.subarray(0, signal.length - offset), offset);
      }
      const changed = amplitude(signal, hz * 2 ** (preset.pitch / 12));
      assert(changed > .02, 'Converted voice missing');
      assert(amplitude(signal, hz) < .05 * changed, 'Original pitch audible');
    }
    pitches.add(preset.pitch);
    console.log(preset.name, 'replacement passed at', sampleRate, 'Hz');
  }
  assert.equal(pitches.size, ids.length);
}
