// A tiny, self-contained Christmas band: a music-box "Jingle Bells", soft strings,
// a double bass and sleigh bells, all synthesized with the Web Audio API.
// No audio files, no extra network requests, and it only makes sound after a tap or click.
export function createMusic() {
  const BPM = 104;
  const BEAT = 60 / BPM;
  const LOOP_BEATS = 68;
  const LOOKAHEAD = 1.6;
  const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let sessionGain = null;
  let timer = null;
  let suspendTimer = null;
  let on = true;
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
    master.gain.value = 0.9;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.22;
    master.connect(compressor);
    compressor.connect(ctx.destination);

    // A short noise burst for sleigh bells and breathy whistle texture.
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
    if (!sessionGain) return;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), time + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(attack + 0.05, duration));
    osc.connect(env);
    env.connect(sessionGain);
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
    if (!noiseBuffer || !sessionGain) return;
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
    env.connect(sessionGain);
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
    if (!sessionGain || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (nextBeatTime < now - 0.35) {
      // We fell behind (timers were throttled): skip ahead instead of restarting the loop.
      const missed = Math.ceil((now - nextBeatTime) / BEAT);
      beatCursor += missed;
      nextBeatTime += missed * BEAT;
    }
    let guard = 0;
    while (nextBeatTime < now + LOOKAHEAD && guard < 24) {
      scheduleBeat(beatCursor % LOOP_BEATS, nextBeatTime);
      beatCursor++;
      nextBeatTime += BEAT;
      guard++;
    }
  }

  async function start() {
    on = true;
    if (!buildContext()) return;
    if (sessionGain) return;
    if (suspendTimer) {
      clearTimeout(suspendTimer);
      suspendTimer = null;
    }
    try {
      if (ctx.state !== 'running') await ctx.resume();
    } catch (error) {
      return;
    }
    if (!on || sessionGain) return;
    // Each playback gets a fresh output bus. Stopping disconnects it, so old notes
    // can never come back after resuming and pile up on top of the new loop.
    sessionGain = ctx.createGain();
    sessionGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    sessionGain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.9);
    sessionGain.connect(master);
    beatCursor = 0;
    nextBeatTime = ctx.currentTime + 0.15;
    timer = setInterval(scheduler, 140);
    scheduler();
  }

  function stop() {
    on = false;
    if (timer) clearInterval(timer);
    timer = null;
    if (sessionGain) {
      const bus = sessionGain;
      sessionGain = null;
      const now = ctx.currentTime;
      try {
        bus.gain.cancelScheduledValues(now);
        bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), now);
        bus.gain.linearRampToValueAtTime(0.0001, now + 0.22);
      } catch (error) { /* ignore */ }
      setTimeout(() => {
        try { bus.disconnect(); } catch (error) { /* already gone */ }
      }, 300);
    }
    if (ctx && !suspendTimer) {
      suspendTimer = setTimeout(() => {
        suspendTimer = null;
        if (!sessionGain && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
      }, 1400);
    }
  }

  // A little two-toot steam whistle for the train; rides on the current playback bus.
  function whistle(kind = 'depart') {
    if (!ctx || !sessionGain || ctx.state !== 'running') return;
    const bus = sessionGain;
    const startTime = ctx.currentTime + 0.02;
    const toot = (at, duration) => {
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, at);
      env.gain.exponentialRampToValueAtTime(0.055, at + 0.035);
      env.gain.setValueAtTime(0.055, at + duration * 0.68);
      env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1700, at);
      filter.frequency.exponentialRampToValueAtTime(900, at + duration);
      env.connect(filter);
      filter.connect(bus);
      for (const f of [311.13, 392.0, 466.16]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f * 1.012, at);
        osc.frequency.linearRampToValueAtTime(f * 0.985, at + duration);
        const level = ctx.createGain();
        level.gain.value = 0.34;
        osc.connect(level);
        level.connect(env);
        osc.start(at);
        osc.stop(at + duration + 0.06);
      }
      if (noiseBuffer) {
        const source = ctx.createBufferSource();
        source.buffer = noiseBuffer;
        const nf = ctx.createBiquadFilter();
        nf.type = 'bandpass';
        nf.frequency.value = 1200;
        nf.Q.value = 0.6;
        const ng = ctx.createGain();
        ng.gain.value = 0.12;
        source.connect(nf);
        nf.connect(ng);
        ng.connect(env);
        source.start(at);
        source.stop(at + Math.min(0.22, duration));
      }
    };
    if (kind === 'santa') {
      // Sleigh-bell jingle for Santa's night flight: three bright high bells.
      const bell = (at, freq, dur) => {
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, at);
        env.gain.exponentialRampToValueAtTime(0.05, at + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const level = ctx.createGain();
        level.gain.value = 0.8;
        osc.connect(level);
        level.connect(env);
        env.connect(bus);
        osc.start(at);
        osc.stop(at + dur + 0.05);
      };
      bell(startTime, 2093.0, 0.5);
      bell(startTime + 0.12, 2637.0, 0.42);
      bell(startTime + 0.26, 3135.96, 0.9);
      bell(startTime + 0.5, 2637.0, 0.4);
    } else if (kind === 'arrive') {
      toot(startTime, 0.8);
    } else {
      toot(startTime, 0.26);
      toot(startTime + 0.34, 0.48);
    }
  }

  return {
    get available() { return Boolean(AudioCtx); },
    get on() { return on; },
    get playing() { return Boolean(sessionGain); },
    start,
    stop,
    whistle,
    setOn(value) {
      if (value) start();
      else stop();
    },
  };
}
