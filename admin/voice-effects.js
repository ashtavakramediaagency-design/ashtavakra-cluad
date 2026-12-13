// Clip settings are stored as a stable preset ID and a wet/dry percentage.
const VoiceEffects = (() => {
  // Pitch in semitones. The crossover sets how much of the voice gets pitched.
  // Keep effects on the lower register, leaving the articulation band intact.
  const groups = {
    'Dark voices': {
      demon:    { name: 'Demon King', pitch: -6.5, crossover: 940,  bass: .22, grit: .20, growl: .04, room: .14, space: 1,    air: 1.05 },
      devil:    { name: 'Devil',      pitch: -5,   replace: true },
      reaper:   { name: 'Reaper',     pitch: -5.7, crossover: 760,  bass: .03, grit: .11, growl: .02, room: .18, space: 1.3,  air: 1.22 },
      inferno:  { name: 'Inferno',    pitch: -3.6, crossover: 1240, bass: .04, grit: .55, growl: .10, room: .07, space: .58,  air: 1.16 },
      monster:  { name: 'Monster',    pitch: -7.4, crossover: 1020, bass: .18, grit: .37, growl: .12, room: .06, space: .83,  air: 1.09 },
      giant:    { name: 'Giant',      pitch: -8,   crossover: 810,  bass: .27, grit: .04, growl: 0,   room: .13, space: 1.24, air: 1.01 },
      warlord:  { name: 'Warlord',    pitch: -4.4, crossover: 1020, bass: .16, grit: .22, growl: 0,   room: 0,   space: 1,    air: 1.04 },
      wraith:   { name: 'Wraith',     pitch: -3.2, crossover: 670,  bass: -.1, grit: .05, growl: .05, room: .20, space: 1.4,  air: 1.23 },
      abyss:    { name: 'Abyss',      pitch: -7,   crossover: 710,  bass: .28, grit: .07, growl: .06, room: .20, space: 1.14, air: 1.04 },
      shadow:   { name: 'Shadow',     pitch: -2.5, crossover: 850,  bass: .12, grit: .02, growl: 0,   room: .03, space: .65,  air: 1.02 },
    },
  };
  // Hidden from the picker. Existing projects still play and export their original effects.
  const legacy = {
    ghost:       { name: 'Ghost', pitch: 3, low: 420, rate: 4, depth: .68, delay: .29, echo: .78, gain: 1.45 },
    robot:       { name: 'Robot', pitch: 0, rate: 74, ring: .92, low: 150, high: 4800, drive: 2.4 },
    android:     { name: 'Android', pitch: -2, rate: 112, ring: .6, delay: .019, echo: .55, drive: 2 },
    alien:       { name: 'Alien', pitch: 6, rate: 37, ring: .58, high: 6500, delay: .092, echo: .38, gain: 1.3 },
    cyborg:      { name: 'Cyborg', pitch: -5, rate: 55, ring: .48, steps: 48, drive: 3, low: 190 },
    glitch:      { name: 'Glitch', pitch: 2, rate: 14, depth: .97, steps: 20, drive: 4, delay: .065, echo: .63 },
    pilot:       { name: 'Space Pilot', pitch: 0, low: 550, high: 2300, drive: 5, steps: 80, delay: .027, echo: .44 },
    chipmunk:    { name: 'Chipmunk', pitch: 9, low: 220, high: 11000, gain: 1.26 },
    pixie:       { name: 'Pixie', pitch: 7, low: 360, delay: .124, echo: .49, rate: 6, depth: .25, gain: 1.4 },
    cartoon:     { name: 'Cartoon', pitch: 4, high: 7200, body: .22, drive: 1.8 },
    goblin:      { name: 'Goblin', pitch: -3, low: 330, high: 4200, drive: 4, rate: 19, depth: .35 },
    helium:      { name: 'Helium', pitch: 12, low: 300, gain: 1.22 },
    toy:         { name: 'Talking Toy', pitch: 5, high: 2850, low: 480, steps: 44, drive: 4 },
    narrator:    { name: 'Deep Narrator', pitch: -3, body: .45, high: 10500, low: 55 },
    radio:       { name: 'Radio Host', pitch: -1, low: 90, high: 6800, body: .32, drive: 1.8 },
    phone:       { name: 'Telephone', pitch: 0, low: 620, high: 2700, gain: 1.6 },
    megaphone:   { name: 'Megaphone', pitch: 0, low: 460, high: 3550, drive: 9, delay: .082, echo: .35 },
    cave:        { name: 'Cavern', pitch: -2, high: 4300, body: .25, delay: .38, echo: .83 },
    stadium:     { name: 'Stadium', pitch: 0, low: 170, delay: .215, echo: .7, drive: 2.2 },
  };
  const presets = new Map([...Object.entries(legacy), ...Object.entries(groups['Dark voices'])]);
  const isLegacy = id => Object.hasOwn(legacy, id);
  const presetFor = c => presets.get(c.voicePreset);
  // A saved blend (including 0%) must never play through a replacement preset.
  const active = c => !!presetFor(c) && (presetFor(c).replace || c.voiceMix !== 0);
  let ready = false, loading = null;
  function prepare(ac) {
    if (!ac.audioWorklet) return Promise.reject(new Error('Voice effects need HTTPS and a current browser.'));
    if (!loading) {
      loading = ac.audioWorklet.addModule('/admin/voice-processor.js').then(() => { ready = true; })
        .catch(() => { loading = null; throw new Error('Could not load voice effects. Check your connection and retry.'); });
    }
    return loading;
  }

  function bypass(r, allowOriginal = false) {
    if (r.effect) {
      r.comp.disconnect(r.effect);
      r.effect.disconnect();
      r.effect.port.postMessage('stop');
      r.effect.port.close();
      r.effect = null;
    }
    // Leave the graph disconnected during pause, seek and worklet loading.
    if (allowOriginal && !r.direct) r.comp.connect(r.gain);
    if (!allowOriginal && r.direct !== false) r.comp.disconnect(r.gain);
    r.direct = allowOriginal;
  }
  function sync(r, c, running, failed) {
    const preset = presetFor(c);
    if (!running || !active(c)) return bypass(r, running);
    if (!ready) return bypass(r);
    const mix = preset.replace ? 1 : (c.voiceMix ?? 100) / 100;
    const clarity = (c.voiceClarity ?? 80) / 100;
    if (!r.effect) {
      bypass(r);
      const node = new AudioWorkletNode(r.comp.context, 'studio-voice', {
        outputChannelCount: [2], processorOptions: { preset, mix, clarity },
      });
      node.onprocessorerror = failed;
      r.comp.connect(node);
      node.connect(r.gain);
      r.effect = node;
    } else if (r.preset !== preset) {
      r.effect.port.postMessage({ preset, mix, clarity });
    } else if (r.mix !== mix || r.clarity !== clarity) {
      r.effect.port.postMessage({ mix, clarity });
    }
    r.clarity = clarity;
    r.preset = preset;
    r.mix = mix;
  }
  return { groups, isLegacy, presetFor, active, prepare, sync, bypass, get ready() { return ready; } };
})();
