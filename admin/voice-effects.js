// Clip settings are stored as a stable preset ID and a wet/dry percentage.
const VoiceEffects = (() => {
  const groups = {
    'Dark & horror': {
      devil:       { name: 'Devil', pitch: -7, body: .55, high: 5000, drive: 3.2, rate: 29, depth: .31, delay: .078, echo: .26 },
      demon:       { name: 'Demon King', pitch: -10, body: .45, high: 3200, drive: 4, rate: 17, ring: .28, delay: .155, echo: .46 },
      inferno:     { name: 'Inferno', pitch: -4, low: 110, high: 3900, drive: 7, rate: 51, ring: .48, delay: .036, echo: .39 },
      monster:     { name: 'Monster', pitch: -8, body: .7, drive: 5, rate: 9, depth: .58, high: 2600 },
      giant:       { name: 'Giant', pitch: -12, body: .5, low: 32, high: 4700, delay: .052, echo: .23 },
      ghost:       { name: 'Ghost', pitch: 3, low: 420, rate: 4, depth: .68, delay: .29, echo: .78, gain: 1.45 },
    },
    'Sci-fi': {
      robot:       { name: 'Robot', pitch: 0, rate: 74, ring: .92, low: 150, high: 4800, drive: 2.4 },
      android:     { name: 'Android', pitch: -2, rate: 112, ring: .6, delay: .019, echo: .55, drive: 2 },
      alien:       { name: 'Alien', pitch: 6, rate: 37, ring: .58, high: 6500, delay: .092, echo: .38, gain: 1.3 },
      cyborg:      { name: 'Cyborg', pitch: -5, rate: 55, ring: .48, steps: 48, drive: 3, low: 190 },
      glitch:      { name: 'Glitch', pitch: 2, rate: 14, depth: .97, steps: 20, drive: 4, delay: .065, echo: .63 },
      pilot:       { name: 'Space Pilot', pitch: 0, low: 550, high: 2300, drive: 5, steps: 80, delay: .027, echo: .44 },
    },
    'Fun & fantasy': {
      chipmunk:    { name: 'Chipmunk', pitch: 9, low: 220, high: 11000, gain: 1.26 },
      pixie:       { name: 'Pixie', pitch: 7, low: 360, delay: .124, echo: .49, rate: 6, depth: .25, gain: 1.4 },
      cartoon:     { name: 'Cartoon', pitch: 4, high: 7200, body: .22, drive: 1.8 },
      goblin:      { name: 'Goblin', pitch: -3, low: 330, high: 4200, drive: 4, rate: 19, depth: .35 },
      helium:      { name: 'Helium', pitch: 12, low: 300, gain: 1.22 },
      toy:         { name: 'Talking Toy', pitch: 5, high: 2850, low: 480, steps: 44, drive: 4 },
    },
    'Studio & spaces': {
      narrator:    { name: 'Deep Narrator', pitch: -3, body: .45, high: 10500, low: 55 },
      radio:       { name: 'Radio Host', pitch: -1, low: 90, high: 6800, body: .32, drive: 1.8 },
      phone:       { name: 'Telephone', pitch: 0, low: 620, high: 2700, gain: 1.6 },
      megaphone:   { name: 'Megaphone', pitch: 0, low: 460, high: 3550, drive: 9, delay: .082, echo: .35 },
      cave:        { name: 'Cavern', pitch: -2, high: 4300, body: .25, delay: .38, echo: .83 },
      stadium:     { name: 'Stadium', pitch: 0, low: 170, delay: .215, echo: .7, drive: 2.2 },
    },
  };
  const presets = new Map(Object.values(groups).flatMap(group => Object.entries(group)));
  const presetFor = c => presets.get(c.voicePreset);
  let ready = false, loading = null;
  function prepare(ac) {
    if (!ac.audioWorklet) return Promise.reject(new Error('Voice effects need HTTPS and a current browser.'));
    if (!loading) {
      loading = ac.audioWorklet.addModule('/admin/voice-processor.js').then(() => { ready = true; })
        .catch(() => { loading = null; throw new Error('Could not load voice effects. Check your connection and retry.'); });
    }
    return loading;
  }

  function bypass(r) {
    if (!r.effect) return;
    r.comp.disconnect(r.effect);
    r.effect.disconnect();
    r.effect.port.postMessage('stop');
    r.effect.port.close();
    r.effect = null;
    r.comp.connect(r.gain);
  }
  function sync(r, c, running, failed) {
    const preset = presetFor(c);
    if (!running || !preset || !ready || c.voiceMix === 0) return bypass(r);
    const mix = (c.voiceMix ?? 100) / 100;
    if (!r.effect) {
      const node = new AudioWorkletNode(r.comp.context, 'studio-voice', {
        outputChannelCount: [2], processorOptions: { preset, mix },
      });
      node.onprocessorerror = failed;
      r.comp.disconnect(r.gain);
      r.comp.connect(node);
      node.connect(r.gain);
      r.effect = node;
    } else if (r.preset !== preset) {
      r.effect.port.postMessage({ preset, mix });
    } else if (r.mix !== mix) r.effect.port.postMessage(mix);
    r.preset = preset;
    r.mix = mix;
  }
  return { groups, presetFor, prepare, sync, bypass, get ready() { return ready; } };
})();
