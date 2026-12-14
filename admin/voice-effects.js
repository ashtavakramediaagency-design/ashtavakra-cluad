// Clip settings use stable preset IDs. Only retired effects can blend with the original.
const VoiceEffects = (() => {
  // Pitch in semitones. Tone controls shape only the converted signal.
  const voice = (name, pitch, bass, grit, air) => ({ name, pitch, bass, grit, air, replace: true });
  // Eleven-band EQ offsets (dB) from the supplied MP3s relative to shifted speech.
  // Keep the source words and timing. Pulse and rasp follow the reference envelopes.
  const reference = (name, pitch, bass, grit, air, eq, pulse, rasp, depth) => ({
    ...voice(name, pitch, bass, grit, air), eq, pulse, rasp, depth,
  });
  const groups = {
    'Dark voices': {
      demon:   voice('Demon King', -6.5, .22, .88, 1.02),
      devil:   voice('Devil',      -5,   .11, 1,   1),
      reaper:  voice('Reaper',     -5.7, .03, .45, 1.22),
      inferno: voice('Inferno',    -3.6, .04, 1.7, 1.16),
      monster: voice('Monster',    -7.4, .18, 1.5, 1.09),
      giant:   voice('Giant',      -8,   .27, .18, 1.01),
      warlord: voice('Warlord',    -4.4, .16, .72, 1.04),
      wraith:  voice('Wraith',     -3.2, -.1, .25, 1.28),
      abyss:   voice('Abyss',      -7,   .28, .36, .92),
      shadow:  voice('Shadow',     -2.5, .12, .08, .85),
    },
    'Demon pack': {
      mercy: reference('No Mercy', -6.1, .17, 1.22, 1,
        [.7, 1.5, 1.2, -.2, -1.9, -1.1, 3.8, 1.2, -1.6, 1.8, 5.5], 3.2, 41.5, .045),
      running: reference('No More Running', -7.7, .23, 1.04, 1.02,
        [2.2, .8, .8, -.6, -3.2, -.6, 2.2, .9, -2.6, 2.2, 5.5], 3, 18.75, .055),
      growl: reference('Demon Growl', -7.2, .21, 1.95, .94,
        [2.3, .3, 1.3, -1.9, -1.8, -.7, 4.4, 2.4, 2.1, 2.3, 5.5], 4.8, 22.6, .12),
      oni1: reference('Oni Laugh 1', -2.9, .04, .64, 1.09,
        [.6, .1, 2.5, -1, -.7, -.3, 2.4, 4.4, -1.6, -2.6, -1.4], 4.1, 29.1, .30),
      oni2: reference('Oni Laugh 2', -5.3, .08, 1.15, 1,
        [-.8, -.5, .8, .4, 3.2, -1.6, 2, 2.2, .5, -1.6, 2.9], 5.2, 19.75, .35),
      oni3: reference('Oni Laugh 3', -3.9, .12, .49, .96,
        [.8, .1, 3.1, 1, -.8, -2.1, -2.6, -.1, -.3, -2.6, -1], 5.05, 19.6, .26),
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
  const presets = new Map([...Object.entries(legacy), ...Object.values(groups).flatMap(Object.entries)]);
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
