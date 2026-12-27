// A tiny, self-contained Christmas band: a music-box "Jingle Bells", soft strings,
// a double bass and sleigh bells, all synthesized with the Web Audio API.
// No audio files, no extra network requests, and it only makes sound after a tap or click.
export function createMusic() {
  const BPM = 104;
  const BEAT = 60 / BPM;
  const LOOP_BEATS = 68;
  const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  let ctx = null;
  let master = null;
  let timer = null;
  let noiseBuffer = null;
  let on = true;
  let started = false;
  let nextBeatTime = 0;
  let beatCursor = 0;

  const freq = midi => 440 * Math.pow(2, (midi - 69) / 12);

  // Jingle Bells (chorus), C major. Each entry is [beat, midi, beats].
  const melody = [
    [0, 64, 1], [1, 64, 1], [2, 64, 2],
    [4, 64, 1], [5, 64, 1], [6, 64, 2],
    [8, 64, 1], [9, 67, 1], [10, 60, 1], [11, 62, 1],
    [12, 64, 3],
    [16, 65, 1], [17, 65, 1], [18, 65, 1], [19, 65, 1],
    [20, 65, 1], [21, 64, 1], [22, 64, 1.7],
    [24, 64, 1], [25, 62, 1], [26, 62, 1], [27, 64, 1],
    [28, 62, 2], [30, 67, 1.6],
    [32, 64, 1], [33, 64, 1], [34, 64, 2],
    [36, 64, 1], [37, 64, 1], [38, 64, 2],
    [40, 64, 1], [41, 67, 1], [42, 60, 1], [43, 62, 1],
    [44, 64, 3],
    [48, 65, 1], [49, 65, 1], [50, 65, 1], [51, 65, 1],
    [52, 65, 1], [53, 64, 1], [54, 64, 1.7],
    [56, 67, 1], [57, 67, 1], [58, 65, 1], [59, 62, 1],
    [60, 60, 3.2],
  ];
  const melodyAt = new Map();
  for (const note of melody) {
    const beat = note[0];
    if (!melodyAt.has(beat)) melodyAt.set(beat, []);
    melodyAt.get(beat).push(note);
  }

  // One chord per bar: [beats, chord tones, bass note].
  const harmony = [
    [0, [60, 64, 67], 48], [4, [60, 64, 67], 48],
    [8, [60, 64, 67], 48], [12, [60, 64, 67], 48],
    [16, [65, 69, 72], 53], [20, [60, 64, 67], 48],
    [24, [67, 71, 74], 43], [28, [67, 71, 74], 43],
    [32, [60, 64, 67], 48], [36, [60, 64, 67], 48],
    [40, [60, 64, 67], 48], [44, [60, 64, 67], 48],
    [48, [65, 69, 72], 53], [52, [60, 64, 67], 48],
    [56, [67, 71, 74], 43], [60, [60, 64, 67], 48],
  ];
  const chordAt = new Map(harmony.map(item => [item[0], item]));

  function buildContext() {
    if (!AudioCtx) return false;
    if (ctx) return true;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.22;
    master.connect(compressor);
    compressor.connect(ctx.destination);

    // A short noise burst for sleigh bells.
    const length = Math.floor(ctx.sampleRate * 0.22);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const fade = 1 - i / length;
      data[i] = (Math.random() * 2 - 1) * fade * fade;
    }
    return true;
  }

  function tone(time, frequency, duration, gain, type = 'sine', attack = 0.012) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), time + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(attack + 0.05, duration));
    osc.connect(env);
    env.connect(master);
    osc.start(time);
    osc.stop(time + Math.max(attack + 0.08, duration) + 0.05);
  }

  function playMusicBox(time, midi, beats, gain = 0.068) {
    const f = freq(midi);
    const hold = Math.max(0.28, beats * BEAT * 1.35);
    tone(time, f, hold, gain, 'triangle', 0.008);
    tone(time, f * 2, hold * 0.7, gain * 0.24, 'sine', 0.006);
    tone(time, f * 3.01, hold * 0.42, gain * 0.07, 'sine', 0.005);
  }

  function playPad(time, midis, beats) {
    const hold = beats * BEAT * 0.96;
    for (const midi of midis) {
      tone(time, freq(midi), hold, 0.018, 'triangle', 0.38);
      tone(time, freq(midi - 12), hold, 0.011, 'sine', 0.32);
    }
  }

  function playBass(time, midi, beats) {
    const hold = beats * BEAT * 0.86;
    tone(time, freq(midi), hold, 0.062, 'sine', 0.05);
    tone(time, freq(midi) * 2, hold * 0.5, 0.014, 'triangle', 0.03);
  }

  function playJingle(time, gain = 0.014) {
    if (!noiseBuffer) return;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 5600;
    filter.Q.value = 0.75;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(gain, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
    source.connect(filter);
    filter.connect(env);
    env.connect(master);
    source.start(time);
    source.stop(time + 0.2);
  }

  function scheduleBeat(loopBeat, time) {
    const notes = melodyAt.get(loopBeat);
    if (notes) {
      for (const [, midi, beats] of notes) playMusicBox(time, midi, beats);
    }
    const chord = chordAt.get(loopBeat);
    if (chord) {
      playPad(time, chord[1], 4);
      playBass(time, chord[2], 4);
    }
    // Outro chimes in the little rest before the loop begins again.
    if (loopBeat === 64) {
      [72, 76, 79, 84].forEach((midi, index) => playMusicBox(time + index * BEAT * 0.34, midi, 1.3, 0.032));
      playPad(time, [60, 64, 67], 4);
      playBass(time, 36, 4);
    }
    // Sleigh bells on the beat and a lighter jingle on the off-beat.
    if (loopBeat < 64) {
      playJingle(time, 0.011);
      if (loopBeat % 4 === 3) playJingle(time + BEAT * 0.5, 0.016);
      else if (loopBeat % 2 === 1) playJingle(time + BEAT * 0.5, 0.007);
    }
  }

  function scheduler() {
    if (!ctx || !started || ctx.state !== 'running') return;
    if (nextBeatTime < ctx.currentTime - 0.4) {
      nextBeatTime = ctx.currentTime + 0.08;
      beatCursor = 0;
    }
    let guard = 0;
    while (nextBeatTime < ctx.currentTime + 0.28 && guard < 24) {
      scheduleBeat(beatCursor % LOOP_BEATS, nextBeatTime);
      beatCursor++;
      nextBeatTime += BEAT;
      guard++;
    }
  }

  async function start() {
    on = true;
    if (!buildContext()) return;
    try {
      if (ctx.state !== 'running') await ctx.resume();
    } catch (error) {
      return;
    }
    if (!on || started) return;
    started = true;
    beatCursor = 0;
    nextBeatTime = ctx.currentTime + 0.12;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
    master.gain.linearRampToValueAtTime(0.92, now + 1.1);
    timer = setInterval(scheduler, 70);
    scheduler();
  }

  function stop() {
    on = false;
    started = false;
    if (timer) clearInterval(timer);
    timer = null;
    if (ctx && master) {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.28);
      setTimeout(() => {
        if (!started && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
      }, 420);
    }
  }

  return {
    get available() { return Boolean(AudioCtx); },
    get on() { return on; },
    get playing() { return started; },
    start,
    stop,
    setOn(value) {
      if (value) start();
      else stop();
    },
  };
}
